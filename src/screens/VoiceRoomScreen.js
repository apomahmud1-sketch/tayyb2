// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Voice Room (REAL).
// - 8 mic seats are REAL rows in tayyb2_room_seats: seat 1 is the
//   host, guests take seats 2–8 by tapping (tayyb2_room_seat RPC).
//   Tapping your own seat leaves it. Muting is your own mic.
// - Voice is real Agora audio-only (VoiceAudio component) — no
//   camera is ever used. Speaking seats light up from Agora volume.
// - Chat is real (tayyb2_room_messages) and gifts settle through
//   the tayyb2_send_gift RPC.
// - PK: the host can start a room-vs-room PK battle (tayyb2_start_pk);
//   gift scores update live; either host ends it (tayyb2_end_pk)
//   and the result banner shows win / lose / draw.
// - Listener count is the real counter, bumped on join / leave.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, vipColor } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';
import { numericUid } from '../agora/token';
import VoiceAudio from '../agora/VoiceAudio';
import RoomChat from '../components/RoomChat';
import GiftBar from '../components/GiftBar';
import GiftAnimation from '../components/GiftAnimation';
import RoomGames from '../components/RoomGames';

const SEATS = [1, 2, 3, 4, 5, 6, 7, 8];
const PK_MINUTES = 5;

export default function VoiceRoomScreen({ route, navigation }) {
  const room = (route.params && route.params.room) || null;
  const host = (route.params && route.params.host) || {};
  const isHost = Boolean(route.params && route.params.isHost);
  const { profile, coins, gifts, showToast, refreshProfile, claimLucky } = useApp();
  const [seats, setSeats] = useState([]);
  const [listenerCount, setListenerCount] = useState(
    (room && room.listener_count) || 0
  );
  const [giftOpen, setGiftOpen] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speakingUids, setSpeakingUids] = useState([]);
  const [pk, setPk] = useState(null);
  const [pkRooms, setPkRooms] = useState([]);
  const [pkPicking, setPkPicking] = useState(false);
  const [pkResult, setPkResult] = useState(null);
  const [pkSecondsLeft, setPkSecondsLeft] = useState(0);
  const [giftFx, setGiftFx] = useState(null); // {gift, fromName} — full-screen burst
  const [gamesOpen, setGamesOpen] = useState(false);
  const [guardId, setGuardId] = useState((room && room.guard_user_id) || null);
  const audioRef = useRef(null);
  const joinedNotice = useRef(false);
  const lastFxRef = useRef({ giftId: null, at: 0 });

  const roomId = room ? room.id : null;
  const mySeat = profile
    ? seats.find((s) => s.user_id === profile.id)
    : null;
  const isSeated = Boolean(mySeat);
  const amHost = isHost || (profile && room && profile.id === room.host_id);

  const loadSeats = useCallback(async () => {
    if (!roomId) return;
    const { data } = await supabase
      .from('tayyb2_room_seats')
      .select('*')
      .eq('room_id', roomId)
      .order('seat_no');
    if (data) {
      setSeats(data);
      // Host-mute enforcement: if the host muted my mic, mute locally.
      if (profile) {
        const mine = data.find((s) => s.user_id === profile.id);
        if (mine && mine.muted && !muted) {
          setMuted(true);
          if (audioRef.current) audioRef.current.setMuted(true);
          showToast('The host muted your mic 🔇');
        }
      }
    }
    // Keep the room guard in sync.
    const { data: roomRow } = await supabase
      .from('tayyb2_rooms')
      .select('guard_user_id')
      .eq('id', roomId)
      .maybeSingle();
    if (roomRow) setGuardId(roomRow.guard_user_id || null);
  }, [roomId, profile, muted, showToast]);

  const loadPk = useCallback(async () => {
    if (!roomId) return;
    const { data } = await supabase
      .from('tayyb2_pk_battles')
      .select('*')
      .eq('status', 'live')
      .or(`room_a_id.eq.${roomId},room_b_id.eq.${roomId}`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    setPk(data || null);
    if (data) {
      setPkSecondsLeft(
        Math.max(0, Math.floor((new Date(data.ends_at) - Date.now()) / 1000))
      );
    }
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return undefined;
    loadSeats();
    loadPk();
    supabase.rpc('tayyb2_room_listener', { p_room_id: roomId, p_delta: 1 }).then(({ data }) => {
      if (typeof data === 'number') setListenerCount(data);
    });
    // Join notice: "X enters the room" (a real chat row, once per visit).
    if (profile && !joinedNotice.current) {
      joinedNotice.current = true;
      supabase.from('tayyb2_room_messages').insert({
        room_id: roomId,
        user_id: profile.id,
        user_name: '📣 System',
        text: `${profile.display_name || 'A user'} enters the room 🎉`,
      });
    }
    const channel = supabase
      .channel(`tayyb2-seats-${roomId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tayyb2_room_seats', filter: `room_id=eq.${roomId}` },
        () => loadSeats()
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tayyb2_pk_battles' },
        () => loadPk()
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'tayyb2_transactions',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          // Gift burst when anyone's gift lands in this room.
          // (The sender's own screen animates instantly on send; this
          // handler covers the host + other viewers. Dedupe by gift +
          // time so the sender does not see the burst twice.)
          const row = payload.new || {};
          if (row.type !== 'gift_received' || !row.gift_id) return;
          const now = Date.now();
          if (
            lastFxRef.current.giftId === row.gift_id &&
            now - lastFxRef.current.at < 6000
          ) {
            return;
          }
          const g = gifts.find((x) => x.id === row.gift_id);
          if (g) {
            lastFxRef.current = { giftId: row.gift_id, at: now };
            setGiftFx({ gift: g, fromName: '' });
          }
        }
      )
      .subscribe();
    const poll = setInterval(async () => {
      const { data } = await supabase
        .from('tayyb2_rooms')
        .select('listener_count,status')
        .eq('id', roomId)
        .maybeSingle();
      if (data) {
        setListenerCount(data.listener_count || 0);
        if (data.status === 'ended') setEnded(true);
      }
      loadSeats();
      loadPk();
    }, 8000);
    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
      supabase.rpc('tayyb2_room_listener', { p_room_id: roomId, p_delta: -1 });
      if (mySeat) {
        supabase.rpc('tayyb2_room_seat', {
          p_room_id: roomId,
          p_seat_no: mySeat.seat_no,
          p_action: 'leave',
        });
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // PK countdown + auto-end when the timer hits zero.
  useEffect(() => {
    if (!pk) return undefined;
    const t = setInterval(() => {
      const left = Math.max(
        0,
        Math.floor((new Date(pk.ends_at) - Date.now()) / 1000)
      );
      setPkSecondsLeft(left);
      if (left <= 0) {
        clearInterval(t);
        endPk(true);
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pk && pk.id]);

  const takeSeat = async (seatNo) => {
    if (!profile || !roomId) return;
    if (mySeat) {
      // Leave the current seat first.
      await supabase.rpc('tayyb2_room_seat', {
        p_room_id: roomId,
        p_seat_no: mySeat.seat_no,
        p_action: 'leave',
      });
      if (mySeat.seat_no === seatNo) {
        loadSeats();
        return;
      }
    }
    const { error } = await supabase.rpc('tayyb2_room_seat', {
      p_room_id: roomId,
      p_seat_no: seatNo,
      p_action: 'take',
    });
    if (error) {
      const msg = String((error && error.message) || '');
      if (msg.includes('seat-taken')) {
        showToast('That seat is taken — try another one.');
      } else if (msg.includes('seat-1-host-only')) {
        showToast('Seat 1 is the host seat.');
      } else {
        showToast('Could not take the seat — please try again.');
      }
    } else {
      showToast(`You joined mic seat ${seatNo} 🎤`);
    }
    loadSeats();
  };

  const toggleMute = async () => {
    if (!mySeat) return;
    const next = !muted;
    setMuted(next);
    if (audioRef.current) audioRef.current.setMuted(next);
    await supabase
      .from('tayyb2_room_seats')
      .update({ muted: next })
      .eq('room_id', roomId)
      .eq('user_id', profile.id);
    loadSeats();
  };

  const canModerate = amHost || (profile && guardId === profile.id);

  // Host / guard moderation: mute, unmute, kick, or set room guard.
  const moderate = async (target, action) => {
    if (!target || !profile) return;
    const { error } = await supabase.rpc('tayyb2_room_moderate', {
      p_room_id: roomId,
      p_target_id: target.user_id,
      p_action: action,
    });
    if (error) {
      const msg = String((error && error.message) || '');
      if (msg.includes('not-moderator')) {
        showToast('Only the host or room guard can do that.');
      } else if (msg.includes('host-only')) {
        showToast('Only the host can set a guard.');
      } else {
        showToast('Could not do that — please try again.');
      }
      return;
    }
    if (action === 'kick') showToast(`${target.user_name} was kicked from the room.`);
    else if (action === 'mute') showToast(`${target.user_name} was muted 🔇`);
    else if (action === 'unmute') showToast(`${target.user_name} was unmuted 🔊`);
    else if (action === 'guard') showToast(`${target.user_name} is now the room guard 🛡️`);
    else if (action === 'unguard') showToast('Room guard removed.');
    loadSeats();
  };

  const onSeatLongPress = (taken, seatNo) => {
    if (!canModerate || !taken || seatNo === 1) return;
    if (profile && taken.user_id === profile.id) return;
    const isGuard = guardId === taken.user_id;
    Alert.alert(
      `Moderate ${taken.user_name}`,
      'Host / guard actions for this seat.',
      [
        taken.muted
          ? { text: '🔊 Unmute', onPress: () => moderate(taken, 'unmute') }
          : { text: '🔇 Mute', onPress: () => moderate(taken, 'mute') },
        { text: '🚫 Kick from room', onPress: () => moderate(taken, 'kick') },
        amHost
          ? isGuard
            ? { text: 'Remove guard', onPress: () => moderate(taken, 'unguard') }
            : { text: '🛡️ Make room guard', onPress: () => moderate(taken, 'guard') }
          : null,
        { text: 'Cancel', style: 'cancel' },
      ].filter(Boolean)
    );
  };

  const openChest = async () => {
    const res = await claimLucky('chest', roomId);
    if (res) {
      setGiftFx({
        gift: { emoji: '🎁', name: 'Treasure Chest', price: res.coins_awarded },
        fromName: '',
      });
      showToast(`🎁 Treasure Chest! +${res.coins_awarded} coins`);
      refreshProfile();
    }
  };

  const onGiftSent = (gift) => {
    lastFxRef.current = { giftId: gift.id, at: Date.now() };
    setGiftFx({ gift, fromName: profile ? profile.display_name : '' });
  };

  const endRoom = async () => {
    if (!roomId) return;
    await supabase
      .from('tayyb2_rooms')
      .update({ status: 'ended', ended_at: new Date().toISOString() })
      .eq('id', roomId);
    navigation.goBack();
  };

  const openPkPicker = async () => {
    const { data } = await supabase
      .from('tayyb2_rooms')
      .select('*, host:tayyb2_profiles!tayyb2_rooms_host_id_fkey(*)')
      .eq('status', 'live')
      .neq('id', roomId)
      .order('listener_count', { ascending: false })
      .limit(10);
    setPkRooms(data || []);
    setPkPicking(true);
  };

  const startPk = async (otherRoom) => {
    setPkPicking(false);
    const { data, error } = await supabase.rpc('tayyb2_start_pk', {
      p_room_a_id: roomId,
      p_room_b_id: otherRoom.id,
      p_minutes: PK_MINUTES,
    });
    if (error) {
      showToast('Could not start the PK — please try again.');
      return;
    }
    showToast(`PK started vs ${otherRoom.title || 'room'}! ⚔️`);
    loadPk();
  };

  const endPk = async (auto) => {
    if (!pk) return;
    const { data, error } = await supabase.rpc('tayyb2_end_pk', {
      p_battle_id: pk.id,
    });
    if (error && !auto) {
      showToast('Could not end the PK — please try again.');
      return;
    }
    if (data) {
      const iWon =
        data.winner_room_id === roomId;
      const draw = !data.winner_room_id;
      setPkResult({
        text: draw
          ? `🤝 Draw! ${data.score_a} – ${data.score_b}`
          : iWon
            ? `🏆 You won the PK! ${data.score_a} – ${data.score_b}`
            : `😢 You lost the PK. ${data.score_a} – ${data.score_b}`,
      });
    }
    setPk(null);
    loadPk();
  };

  if (!room) {
    return (
      <View style={styles.bg}>
        <Text style={styles.endedTitle}>This room is not available.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backLink}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (ended) {
    return (
      <View style={styles.bg}>
        <Text style={styles.endedTitle}>This room has ended.</Text>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backLink}>← Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const pkIsA = pk && pk.room_a_id === roomId;
  const myScore = pk ? (pkIsA ? pk.score_a : pk.score_b) : 0;
  const otherScore = pk ? (pkIsA ? pk.score_b : pk.score_a) : 0;
  const pkMinutes = Math.floor(pkSecondsLeft / 60);
  const pkSeconds = pkSecondsLeft % 60;

  return (
    <View style={styles.bg}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.topBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1}>
          {room.cover_emoji || '🎤'} {room.title || 'Voice Room'}
        </Text>
        <Text style={styles.topBtn}>🎧 {listenerCount}</Text>
      </View>
      <Text style={styles.hostLine} numberOfLines={1}>
        Host: {host.display_name || 'Host'}
        {(host.vip_level || 0) > 0 ? `  👑 VIP ${host.vip_level}` : ''}
        {`  ·  ID: ${host.tayyb2_id || ''}`}
      </Text>

      <VoiceAudio
        key={isSeated ? 'broadcaster' : 'audience'}
        ref={audioRef}
        channel={room.agora_channel || `tayyb2-room-${room.id}`}
        role={isSeated ? 'broadcaster' : 'audience'}
        muted={muted}
        style={styles.voice}
        onSpeaking={setSpeakingUids}
      />

      {pkResult ? (
        <View style={styles.pkResult}>
          <Text style={styles.pkResultText}>{pkResult.text}</Text>
          <TouchableOpacity onPress={() => setPkResult(null)}>
            <Text style={styles.pkDismiss}>Dismiss ✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {pk ? (
        <View style={styles.pkBar}>
          <View style={styles.pkSide}>
            <Text style={styles.pkScore}>{myScore}</Text>
            <Text style={styles.pkLabel}>You</Text>
          </View>
          <View style={styles.pkMid}>
            <Text style={styles.pkVs}>⚔️ PK</Text>
            <Text style={styles.pkTimer}>
              {pkMinutes}:{String(pkSeconds).padStart(2, '0')}
            </Text>
            {amHost ? (
              <TouchableOpacity onPress={() => endPk(false)}>
                <Text style={styles.pkEnd}>End PK</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <View style={styles.pkSide}>
            <Text style={styles.pkScore}>{otherScore}</Text>
            <Text style={styles.pkLabel}>Rival room</Text>
          </View>
        </View>
      ) : null}

      <Text style={styles.seatTitle}>
        Mic seats — tap an empty seat to speak (seat 1 is the host)
      </Text>
      <View style={styles.seats}>
        {SEATS.map((s) => {
          const taken =
            s === 1
              ? { user_id: room.host_id, user_name: host.display_name || 'Host' }
              : seats.find((x) => x.seat_no === s);
          const isMine = mySeat && mySeat.seat_no === s;
          const speaking =
            taken && speakingUids.includes(numericUid(taken.user_id || ''));
          const isCpPartner =
            profile &&
            profile.cp_partner_id &&
            taken &&
            taken.user_id === profile.cp_partner_id &&
            isSeated;
          const isGuard = taken && guardId === taken.user_id;
          return (
            <TouchableOpacity
              key={s}
              style={[
                styles.seat,
                isMine && styles.mySeat,
                speaking && styles.speakingSeat,
              ]}
              disabled={s === 1 && !amHost}
              onPress={() => takeSeat(s)}
              onLongPress={() => taken && onSeatLongPress(taken, s)}
              delayLongPress={400}
            >
              <Text style={styles.seatEmoji}>
                {s === 1 ? '👑' : taken ? (taken.muted ? '🔇' : speaking ? '🔊' : '🎙️') : '🪑'}
              </Text>
              <Text style={styles.seatText} numberOfLines={1}>
                {s === 1
                  ? 'Host'
                  : taken
                    ? isMine
                      ? 'You'
                      : taken.user_name
                    : `Seat ${s}`}
              </Text>
              {isCpPartner ? <Text style={styles.cpHeart}>💕</Text> : null}
              {isGuard ? <Text style={styles.guardBadge}>🛡️ Guard</Text> : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {isSeated ? (
        <View style={styles.micRow}>
          <TouchableOpacity
            style={[styles.micBtn, muted && styles.micOff]}
            onPress={toggleMute}
          >
            <Text style={styles.micBtnText}>
              {muted ? '🔇 Mic off — tap to unmute' : '🎙️ Mic on — tap to mute'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {amHost && !pk ? (
        <TouchableOpacity style={styles.pkBtn} onPress={openPkPicker}>
          <Text style={styles.pkBtnText}>⚔️ Start PK battle</Text>
        </TouchableOpacity>
      ) : null}

      {pkPicking ? (
        <View style={styles.pkPicker}>
          <Text style={styles.pkPickerTitle}>Pick a rival room for the PK</Text>
          <ScrollView style={{ maxHeight: 180 }}>
            {pkRooms.length === 0 ? (
              <Text style={styles.pkPickerEmpty}>
                No other rooms are live right now.
              </Text>
            ) : (
              pkRooms.map((r) => (
                <TouchableOpacity
                  key={r.id}
                  style={styles.pkPickRow}
                  onPress={() => startPk(r)}
                >
                  <Text style={styles.pkPickName} numberOfLines={1}>
                    {r.cover_emoji || '🎤'} {r.title || 'Voice Room'}
                  </Text>
                  <Text style={styles.pkPickMeta}>
                    {(r.host && r.host.display_name) || ''} · 🎧 {r.listener_count || 0}
                  </Text>
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
          <TouchableOpacity onPress={() => setPkPicking(false)}>
            <Text style={styles.pkDismiss}>Cancel ✕</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      <RoomChat roomId={room.id} dark />

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.giftBtn]}
          onPress={() => setGiftOpen(!giftOpen)}
        >
          <Text style={styles.giftBtnText}>
            🎁 Gift · 🪙 {coins.toLocaleString()}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.gameBtn]}
          onPress={() => setGamesOpen(!gamesOpen)}
        >
          <Text style={styles.gameBtnText}>🎮 Games</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.chestBtn]}
          onPress={openChest}
        >
          <Text style={styles.chestBtnText}>🎁 Chest</Text>
        </TouchableOpacity>
        {amHost ? (
          <TouchableOpacity style={[styles.actionBtn, styles.endBtn]} onPress={endRoom}>
            <Text style={styles.endBtnText}>End room</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {gamesOpen ? (
        <RoomGames onClose={() => setGamesOpen(false)} />
      ) : null}
      {giftOpen ? (
        <View style={styles.giftWrap}>
          <GiftBar roomId={room.id} dark onSent={onGiftSent} />
        </View>
      ) : null}
      <GiftAnimation
        gift={giftFx ? giftFx.gift : null}
        fromName={giftFx ? giftFx.fromName : ''}
        visible={Boolean(giftFx)}
        onDone={() => setGiftFx(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actionBtn: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 12 },
  backLink: { color: COLORS.pink, fontWeight: 'bold', marginTop: 16, textAlign: 'center' },
  bg: { backgroundColor: '#0b3d3a', flex: 1, paddingTop: 48 },
  cpHeart: { fontSize: 12, marginTop: 2 },
  gameBtn: { backgroundColor: '#7c3aed' },
  gameBtnText: { color: '#fff', fontWeight: 'bold' },
  chestBtn: { backgroundColor: COLORS.gold },
  chestBtnText: { color: '#111827', fontWeight: 'bold' },
  guardBadge: { color: '#34d399', fontSize: 10, fontWeight: 'bold', marginTop: 2 },
  endBtn: { backgroundColor: '#ef4444' },
  endBtnText: { color: '#fff', fontWeight: 'bold' },
  endedTitle: { color: '#fff', fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  giftBtn: { backgroundColor: COLORS.pink },
  giftBtnText: { color: '#fff', fontWeight: 'bold' },
  giftWrap: { backgroundColor: '#111827', borderTopColor: '#374151', borderTopWidth: 1 },
  hostLine: { color: '#a7f3d0', fontSize: 12, marginTop: 6, paddingHorizontal: 16 },
  micBtn: {
    backgroundColor: COLORS.purple,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  micBtnText: { color: '#fff', fontWeight: 'bold' },
  micOff: { backgroundColor: '#6b7280' },
  micRow: { alignItems: 'center', marginTop: 10, paddingHorizontal: 16 },
  mySeat: { borderColor: COLORS.gold, borderWidth: 2 },
  pkBar: {
    alignItems: 'center',
    backgroundColor: '#7f1d1d',
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  pkBtn: {
    alignSelf: 'center',
    backgroundColor: COLORS.gold,
    borderRadius: 20,
    marginTop: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  pkBtnText: { color: '#111827', fontWeight: 'bold' },
  pkDismiss: { color: '#fbbf24', fontWeight: 'bold', marginTop: 8, textAlign: 'center' },
  pkEnd: { color: '#fbbf24', fontWeight: 'bold', marginTop: 4 },
  pkLabel: { color: '#fecaca', fontSize: 11 },
  pkMid: { alignItems: 'center' },
  pkPickEmpty: { color: '#9ca3af', padding: 10, textAlign: 'center' },
  pkPickMeta: { color: '#9ca3af', fontSize: 11 },
  pkPickName: { color: '#fff', fontWeight: 'bold' },
  pkPickRow: {
    borderBottomColor: '#374151',
    borderBottomWidth: 1,
    paddingVertical: 10,
  },
  pkPicker: {
    backgroundColor: '#111827',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  pkPickerTitle: { color: '#fff', fontWeight: 'bold', marginBottom: 6 },
  pkResult: {
    backgroundColor: '#78350f',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  pkResultText: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  pkScore: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  pkSide: { alignItems: 'center', flex: 1 },
  pkTimer: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  pkVs: { color: '#fbbf24', fontSize: 16, fontWeight: 'bold' },
  seat: {
    alignItems: 'center',
    backgroundColor: '#134e4a',
    borderRadius: 12,
    marginBottom: 8,
    padding: 10,
    width: '23%',
  },
  seatEmoji: { fontSize: 24 },
  seatText: { color: '#fff', fontSize: 11, marginTop: 4, textAlign: 'center' },
  seatTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
    marginTop: 14,
    paddingHorizontal: 16,
  },
  seats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    marginTop: 10,
    paddingHorizontal: 16,
  },
  speakingSeat: { borderColor: '#34d399', borderWidth: 2 },
  title: { color: '#fff', flex: 1, fontWeight: 'bold', textAlign: 'center' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
  },
  topBtn: { color: '#fff', fontWeight: 'bold' },
  voice: { marginHorizontal: 16, marginTop: 12 },
});
