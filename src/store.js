// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — real app state, backed by Supabase.
//
// - Auth: Supabase Auth session (Google). Profile row is created on
//   first sign-in (tayyb2_profiles) and loaded on every launch.
// - Money: coins / diamonds / earnings come from the profile row.
//   Gifts go through the tayyb2_send_gift RPC — the client never
//   moves money itself. Recharge has NO fake credit: payments are
//   not wired yet, so the Wallet shows an honest "coming soon" state.
// - Following: tayyb2_follows rows.
// - hostStatus: profile.host_status — 'viewer' | 'pending' | 'approved'.
//   Only 'approved' unlocks creating a voice room. There is no demo
//   override. Tayyb 2 is voice-only: no 1-to-1 video calls.
// ─────────────────────────────────────────────────────────────────
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { supabase } from './supabase/client';
import { AVATAR_COLORS, GIFTS as FALLBACK_GIFTS } from './config';

const AppCtx = createContext(null);

function randomAvatarColor() {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}

// One in-flight profile-ensure per user, so two concurrent calls
// (getSession + onAuthStateChange) never double-insert.
const profilePromises = {};

async function ensureProfileRow(user) {
  if (!profilePromises[user.id]) {
    profilePromises[user.id] = (async () => {
      const { data } = await supabase
        .from('tayyb2_profiles')
        .select('*')
        .eq('id', user.id)
        .maybeSingle();
      if (data) return data;
      const meta = user.user_metadata || {};
      const base = {
        id: user.id,
        display_name: meta.full_name || meta.name || 'Tayyb 2 User',
        avatar_url: meta.avatar_url || meta.picture || null,
        avatar_color: randomAvatarColor(),
        language: 'English',
      };
      for (let attempt = 0; attempt < 3; attempt++) {
        const row =
          attempt === 0
            ? base
            : {
                ...base,
                tayyb2_id: String(
                  10000000 + Math.floor(Math.random() * 90000000)
                ),
              };
        const { data: created, error } = await supabase
          .from('tayyb2_profiles')
          .insert(row)
          .select()
          .single();
        if (!error && created) return created;
        // 23505 = unique violation (rare tayyb2_id collision, or a
        // concurrent insert of the same id) — retry with a fresh id.
        if (!error || error.code !== '23505') break;
        const { data: existing } = await supabase
          .from('tayyb2_profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle();
        if (existing) return existing;
      }
      return null;
    })();
  }
  return profilePromises[user.id];
}

export function AppProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [gifts, setGifts] = useState(FALLBACK_GIFTS);
  const [following, setFollowing] = useState([]);
  const [toast, setToast] = useState('');
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 3000);
  }, []);

  const loadGifts = useCallback(async () => {
    const { data, error } = await supabase
      .from('tayyb2_gifts')
      .select('*')
      .order('price_coins');
    if (!error && data && data.length > 0) {
      setGifts(
        data.map((g) => ({
          id: g.id,
          name: g.name,
          emoji: g.emoji,
          price: g.price_coins,
        }))
      );
    }
  }, []);

  const loadFollowing = useCallback(async (uid) => {
    const { data } = await supabase
      .from('tayyb2_follows')
      .select('host_id')
      .eq('follower_id', uid);
    setFollowing((data || []).map((r) => r.host_id));
  }, []);

  const refreshProfile = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setProfile(null);
      return null;
    }
    const p = await ensureProfileRow(user);
    setProfile(p);
    return p;
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session || null);
      setAuthLoading(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (_event, s) => {
      if (!mounted) return;
      setSession(s);
      if (s && s.user) {
        const p = await ensureProfileRow(s.user);
        if (mounted) setProfile(p);
        loadFollowing(s.user.id);
      } else {
        setProfile(null);
        setFollowing([]);
      }
    });
    loadGifts();
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, [loadGifts, loadFollowing]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setProfile(null);
    setFollowing([]);
  }, []);

  const updateProfile = useCallback(
    async (patch) => {
      if (!profile) return false;
      const { data, error } = await supabase
        .from('tayyb2_profiles')
        .update(patch)
        .eq('id', profile.id)
        .select()
        .single();
      if (error) {
        showToast('Could not save — please try again.');
        return false;
      }
      setProfile(data);
      return true;
    },
    [profile, showToast]
  );

  const toggleFollow = useCallback(
    async (hostId) => {
      if (!profile) return;
      if (following.includes(hostId)) {
        await supabase
          .from('tayyb2_follows')
          .delete()
          .eq('follower_id', profile.id)
          .eq('host_id', hostId);
        setFollowing((f) => f.filter((x) => x !== hostId));
      } else {
        const { error } = await supabase
          .from('tayyb2_follows')
          .insert({ follower_id: profile.id, host_id: hostId });
        if (!error) setFollowing((f) => [...f, hostId]);
      }
    },
    [profile, following]
  );

  // Real gift: server-side settlement (also adds the gift price to
  // the room's live PK score, when a PK battle is running).
  // Returns true on success.
  const sendGift = useCallback(
    async (gift, roomId) => {
      if (!profile) return false;
      const { data, error } = await supabase.rpc('tayyb2_send_gift', {
        p_gift_id: gift.id,
        p_room_id: roomId || null,
      });
      if (error) {
        const msg = String((error && error.message) || '');
        if (msg.includes('insufficient-coins')) {
          showToast('Not enough coins — please recharge first.');
        } else if (msg.includes('self-gift')) {
          showToast('You cannot send a gift to yourself.');
        } else {
          showToast('Gift failed — please try again.');
        }
        return false;
      }
      if (data && typeof data.coins === 'number') {
        setProfile((p) => (p ? { ...p, coins: data.coins } : p));
      } else {
        refreshProfile();
      }
      showToast(`Sent ${gift.emoji} ${gift.name} (-${gift.price} coins)`);
      return true;
    },
    [profile, showToast, refreshProfile]
  );

  // Real game: server-side randomness settles the bet (RPS / Dice).
  // Returns the RPC result ({result, user_move, bot_move, payout, coins}).
  const playGame = useCallback(
    async (game, bet, move) => {
      if (!profile) return null;
      const { data, error } = await supabase.rpc('tayyb2_play_game', {
        p_game: game,
        p_bet: bet,
        p_move: move == null ? null : move,
      });
      if (error) {
        const msg = String((error && error.message) || '');
        if (msg.includes('insufficient-coins')) {
          showToast('Not enough coins — please recharge first.');
        } else {
          showToast('Game failed — please try again.');
        }
        return null;
      }
      if (data && typeof data.coins === 'number') {
        setProfile((p) => (p ? { ...p, coins: data.coins } : p));
      } else {
        refreshProfile();
      }
      return data;
    },
    [profile, showToast, refreshProfile]
  );

  // Ludo win bonus (20 coins, once per day, server-enforced).
  const claimLudoBonus = useCallback(async () => {
    if (!profile) return null;
    const { data, error } = await supabase.rpc('tayyb2_ludo_bonus');
    if (error) return null;
    if (data && data.awarded && typeof data.coins === 'number') {
      setProfile((p) => (p ? { ...p, coins: data.coins } : p));
      showToast('Ludo win! +20 coins 🎉');
    }
    return data;
  }, [profile, showToast]);

  // Lucky Bag (daily, from Home) / Treasure Chest (in a live room).
  const claimLucky = useCallback(
    async (kind, roomId) => {
      if (!profile) return null;
      const { data, error } = await supabase.rpc('tayyb2_lucky_bag', {
        p_kind: kind,
        p_room_id: roomId || null,
      });
      if (error) {
        const msg = String((error && error.message) || '');
        if (msg.includes('already-claimed')) {
          showToast(
            kind === 'chest'
              ? 'Chest already opened today — come back tomorrow.'
              : 'Lucky Bag already claimed today — come back tomorrow.'
          );
        } else {
          showToast('Could not open — please try again.');
        }
        return null;
      }
      if (data && typeof data.coins === 'number') {
        setProfile((p) => (p ? { ...p, coins: data.coins } : p));
      } else {
        refreshProfile();
      }
      return data;
    },
    [profile, showToast, refreshProfile]
  );

  const value = useMemo(
    () => ({
      session,
      authLoading,
      profile,
      hostStatus: (profile && profile.host_status) || 'viewer',
      coins: (profile && profile.coins) || 0,
      diamonds: (profile && profile.diamonds) || 0,
      earnings: (profile && profile.earnings) || 0,
      vipLevel: (profile && profile.vip_level) || 0,
      gifts,
      following,
      toggleFollow,
      sendGift,
      updateProfile,
      refreshProfile,
      signOut,
      toast,
      showToast,
      playGame,
      claimLudoBonus,
      claimLucky,
    }),
    [
      session,
      authLoading,
      profile,
      gifts,
      following,
      toggleFollow,
      sendGift,
      updateProfile,
      refreshProfile,
      signOut,
      toast,
      showToast,
      playGame,
      claimLudoBonus,
      claimLucky,
    ]
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}

export function useApp() {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error('useApp must be used inside <AppProvider>');
  return ctx;
}
