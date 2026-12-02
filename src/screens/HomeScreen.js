// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Home (REAL data, richer like the real app).
// Gold banner carousel on top, Top Room podium (ranked 1/2/3) +
// Charm card, country chips (Popular/UAE/Jordan/Bahrain/Bangladesh/
// India/Pakistan), room rows with cover, flag, VIP/Lv badges, medals
// and listener counts, CP card, Game Center card, Suggested Follows
// and a floating Lucky Chest. Mine = rooms of hosts you follow,
// Popular = all live rooms, Posts = the real Dynamic Posts feed.
// When nobody is live, the screen says so honestly — no fake rooms.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, COUNTRY_CHIPS, COUNTRY_FLAGS, vipColor } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';
import BannerCarousel from '../components/BannerCarousel';
import LuckyChest from '../components/LuckyChest';
import PostsScreen from './PostsScreen';

const TABS = ['Mine', 'Popular', 'Posts'];

function medalsFor(level) {
  if ((level || 1) >= 10) return '🏅🏅🏅';
  if ((level || 1) >= 5) return '🏅🏅';
  return '🏅';
}

export default function HomeScreen({ navigation }) {
  const [tab, setTab] = useState('Popular');
  const [country, setCountry] = useState('Popular');
  const [rooms, setRooms] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [cpPair, setCpPair] = useState(null);
  const [charm, setCharm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { coins, following, profile, toggleFollow, hostStatus } = useApp();

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tayyb2_rooms')
      .select('*, host:tayyb2_profiles!tayyb2_rooms_host_id_fkey(*)')
      .eq('status', 'live')
      .order('listener_count', { ascending: false });
    if (!error && data) setRooms(data);
    setLoading(false);
    setRefreshing(false);
  }, []);

  const loadSuggested = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('tayyb2_profiles')
      .select('id, display_name, avatar_color, level, vip_level, country')
      .eq('host_status', 'approved')
      .neq('id', profile.id)
      .order('level', { ascending: false })
      .limit(10);
    if (data) {
      setSuggested(data.filter((h) => !following.includes(h.id)));
    }
  }, [profile, following]);

  const loadCp = useCallback(async () => {
    if (!profile || !profile.cp_partner_id) {
      setCpPair(null);
      return;
    }
    const { data } = await supabase
      .from('tayyb2_profiles')
      .select('id, display_name, avatar_color, level, vip_level')
      .eq('id', profile.cp_partner_id)
      .maybeSingle();
    setCpPair(data || null);
  }, [profile]);

  const loadCharm = useCallback(async () => {
    const { data } = await supabase.rpc('tayyb2_rankings', {
      p_board: 'charm',
      p_period: 'weekly',
    });
    if (data && data.length > 0) setCharm(data[0]);
  }, []);

  useEffect(() => {
    load();
    loadCharm();
  }, [load, loadCharm]);

  useEffect(() => {
    loadSuggested();
    loadCp();
  }, [loadSuggested, loadCp]);

  // Refresh when the screen is focused again (e.g. after leaving a room).
  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      load();
      loadSuggested();
      loadCp();
      loadCharm();
    });
    return unsub;
  }, [navigation, load, loadSuggested, loadCp, loadCharm]);

  const countries = useMemo(() => {
    const set = new Set(COUNTRY_CHIPS);
    rooms.forEach((r) => {
      if (r.country) set.add(r.country);
      if (r.host && r.host.country) set.add(r.host.country);
    });
    return Array.from(set);
  }, [rooms]);

  const visible = rooms.filter((r) => {
    const h = r.host || {};
    if (tab === 'Mine' && !following.includes(r.host_id)) return false;
    if (country !== 'Popular' && r.country !== country && h.country !== country)
      return false;
    return true;
  });

  const topRooms = useMemo(
    () =>
      [...rooms]
        .sort((a, b) => (b.listener_count || 0) - (a.listener_count || 0))
        .slice(0, 3),
    [rooms]
  );

  const isNew = (room) => {
    if (!room.started_at) return false;
    return Date.now() - new Date(room.started_at).getTime() < 24 * 60 * 60 * 1000;
  };

  const renderRoom = ({ item }) => {
    const h = item.host || {};
    const flag = COUNTRY_FLAGS[h.country] || COUNTRY_FLAGS[item.country] || '🌍';
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('VoiceRoom', { room: item, host: h })}
      >
        <LinearGradient
          colors={[h.avatar_color || '#009179', '#006b57']}
          style={styles.photo}
        >
          <Text style={styles.coverInitial}>
            {(h.display_name || 'T')[0].toUpperCase()}
          </Text>
          <Text style={styles.coverMic}>{item.cover_emoji || '🎤'}</Text>
          <View style={styles.coverTitleStrip}>
            <Text style={styles.coverTitle} numberOfLines={1}>
              {item.title || 'Voice Room'}
            </Text>
          </View>
          <View style={styles.liveBadge}>
            <Text style={styles.liveText}>● LIVE</Text>
          </View>
          {isNew(item) ? (
            <View style={styles.newBadge}>
              <Text style={styles.newText}>NEW</Text>
            </View>
          ) : null}
        </LinearGradient>
        <View style={styles.cardBody}>
          <Text style={styles.name} numberOfLines={1}>
            {item.title || 'Voice Room'}
          </Text>
          <View style={styles.hostRow}>
            <Text style={styles.flag}>{flag}</Text>
            <Text style={styles.status} numberOfLines={1}>
              {h.display_name || 'Tayyb 2 Host'}
            </Text>
            {(h.vip_level || 0) > 0 ? (
              <Text style={styles.vipBadge}>👑 VIP {h.vip_level}</Text>
            ) : null}
          </View>
          <View style={styles.cardChips}>
            <Text style={[styles.cardChip, styles.lv]}>Lv{h.level || 1}</Text>
            <Text style={styles.medals}>{medalsFor(h.level)}</Text>
            {h.country ? (
              <Text style={styles.cardChip}>{h.country}</Text>
            ) : null}
          </View>
        </View>
        <Text style={styles.viewers}>
          🎧 {(item.listener_count || 0).toLocaleString()}
        </Text>
      </TouchableOpacity>
    );
  };

  const renderSuggested = ({ item }) => (
    <View style={styles.suggestCard}>
      <View
        style={[
          styles.suggestAvatar,
          { backgroundColor: item.avatar_color || COLORS.purple },
          (item.vip_level || 0) > 0 && {
            borderColor: vipColor(item.vip_level),
            borderWidth: 2,
          },
        ]}
      >
        <Text style={styles.suggestAvatarText}>
          {(item.display_name || 'T')[0].toUpperCase()}
        </Text>
      </View>
      <Text style={styles.suggestName} numberOfLines={1}>
        {item.display_name}
      </Text>
      <Text style={styles.suggestMeta}>
        Lv{item.level || 1}
        {(item.vip_level || 0) > 0 ? ` · 👑${item.vip_level}` : ''}
      </Text>
      <TouchableOpacity
        style={styles.suggestFollow}
        onPress={() => toggleFollow(item.id)}
      >
        <Text style={styles.suggestFollowText}>+ Follow</Text>
      </TouchableOpacity>
    </View>
  );

  const podium = [topRooms[1], topRooms[0], topRooms[2]].filter(Boolean);

  const listHeader = (
    <>
      <BannerCarousel
        onPress={(key) => {
          if (key === 'top') navigation.navigate('Rankings');
          else if (key === 'wealth') navigation.navigate('Rankings');
        }}
      />
      <View style={styles.topRow}>
        <View style={styles.topRoomCard}>
          <Text style={styles.topTitle}>⭐ Top Room</Text>
          {topRooms.length > 0 ? (
            <View style={styles.podium}>
              {podium.map((r, i) => {
                const h = r.host || {};
                const rank = topRooms.indexOf(r) + 1;
                return (
                  <TouchableOpacity
                    key={r.id}
                    style={[styles.podiumSeat, rank === 1 && styles.podiumFirst]}
                    onPress={() =>
                      navigation.navigate('VoiceRoom', { room: r, host: h })
                    }
                  >
                    <View
                      style={[
                        styles.podiumAvatar,
                        {
                          backgroundColor: h.avatar_color || COLORS.purple,
                          borderColor: rank === 1 ? COLORS.gold : '#fff',
                        },
                      ]}
                    >
                      <Text style={styles.podiumAvatarText}>
                        {(h.display_name || 'T')[0].toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.podiumMedal}>
                      {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
                    </Text>
                    <Text style={styles.podiumName} numberOfLines={1}>
                      {h.display_name || 'Host'}
                    </Text>
                    <Text style={styles.podiumMeta}>
                      🎧 {r.listener_count || 0}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ) : (
            <>
              <View style={styles.podium}>
                {[2, 1, 3].map((rank) => (
                  <View
                    key={rank}
                    style={[styles.podiumSeat, rank === 1 && styles.podiumFirst]}
                  >
                    <View
                      style={[styles.podiumAvatar, styles.podiumAvatarEmpty]}
                    >
                      <Text style={styles.podiumAvatarEmptyText}>?</Text>
                    </View>
                    <Text style={styles.podiumMedal}>
                      {rank === 1 ? '🥇' : rank === 2 ? '🥈' : '🥉'}
                    </Text>
                    <Text style={styles.podiumName}>Empty</Text>
                    <Text style={styles.podiumMeta}>—</Text>
                  </View>
                ))}
              </View>
              <Text style={styles.topEmpty}>
                No rooms live yet — be the first to go live
              </Text>
              <TouchableOpacity
                style={styles.goLiveBtn}
                onPress={() =>
                  navigation.navigate(
                    hostStatus === 'approved' ? 'GoLive' : 'HostApply'
                  )
                }
              >
                <Text style={styles.goLiveBtnText}>🎙️ Go Live</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
        <TouchableOpacity
          style={styles.charmCard}
          onPress={() => navigation.navigate('Rankings')}
        >
          <Text style={styles.charmTitle}>💜 Charm</Text>
          {charm ? (
            <>
              <View
                style={[
                  styles.charmAvatar,
                  { backgroundColor: charm.avatar_color || '#7c3aed' },
                ]}
              >
                <Text style={styles.charmAvatarText}>
                  {(charm.display_name || 'C')[0].toUpperCase()}
                </Text>
              </View>
              <Text style={styles.charmName} numberOfLines={1}>
                {charm.display_name}
              </Text>
              <Text style={styles.charmMeta}>
                {charm.amount} gifts this week
              </Text>
            </>
          ) : (
            <Text style={styles.charmEmpty}>
              No charmer yet this week — send a gift to crown one!
            </Text>
          )}
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        style={styles.cpCard}
        onPress={() => navigation.navigate('Cp')}
      >
        <Text style={styles.cpTitle}>💕 CP</Text>
        <Text style={styles.cpText}>
          {cpPair
            ? `You & ${cpPair.display_name} are paired ❤️`
            : 'Find your couple partner — court, pair up, climb the CP ranking.'}
        </Text>
        <Text style={styles.cpGo}>Open CP ›</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.gameCard}
        onPress={() => navigation.navigate('Games')}
      >
        <Text style={styles.gameTitle}>🎮 Game Center</Text>
        <Text style={styles.gameText}>
          Ludo, Rock-Paper-Scissors & Dice Duel — play for coins.
        </Text>
        <Text style={styles.cpGo}>Play now ›</Text>
      </TouchableOpacity>
      {suggested.length > 0 ? (
        <View style={styles.suggestWrap}>
          <Text style={styles.suggestTitle}>Suggested Follows</Text>
          <FlatList
            data={suggested}
            keyExtractor={(h) => h.id}
            horizontal
            showsHorizontalScrollIndicator={false}
            renderItem={renderSuggested}
          />
        </View>
      ) : null}
    </>
  );

  return (
    <LinearGradient
      colors={[COLORS.goldTop, COLORS.goldMid, COLORS.goldBottom]}
      style={styles.bg}
    >
      <View style={styles.header}>
        <Text style={styles.logo}>Tayyb 2</Text>
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.checkinPill}
            onPress={() => navigation.navigate('CheckIn')}
          >
            <Text style={styles.checkinText}>🎁 Check-in</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.coinPill}
            onPress={() => navigation.navigate('WalletTab')}
          >
            <Text style={styles.coinText}>🪙 {coins.toLocaleString()}</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.tabs}>
        {TABS.map((t) => (
          <TouchableOpacity key={t} onPress={() => setTab(t)}>
            <Text style={[styles.tab, tab === t && styles.tabActive]}>{t}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          style={styles.rankLink}
          onPress={() => navigation.navigate('Rankings')}
        >
          <Text style={styles.rankLinkText}>🏆 Rankings</Text>
        </TouchableOpacity>
      </View>

      {tab === 'Posts' ? (
        <PostsScreen navigation={navigation} />
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
          >
            {countries.map((c) => (
              <TouchableOpacity
                key={c}
                style={[styles.chipBtn, country === c && styles.chipBtnOn]}
                onPress={() => setCountry(c)}
              >
                <Text style={[styles.chipBtnText, country === c && styles.chipBtnTextOn]}>
                  {c === 'Popular'
                    ? '🔥 Popular'
                    : `${COUNTRY_FLAGS[c] || '📍'} ${c}`}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {loading ? (
            <View style={styles.center}>
              <ActivityIndicator size="large" color={COLORS.purple} />
              <Text style={styles.loadingText}>Loading voice rooms…</Text>
            </View>
          ) : (
            <FlatList
              data={visible}
              keyExtractor={(r) => r.id}
              renderItem={renderRoom}
              contentContainerStyle={styles.list}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={() => {
                    setRefreshing(true);
                    load();
                    loadSuggested();
                    loadCp();
                    loadCharm();
                  }}
                />
              }
              ListHeaderComponent={listHeader}
              ListEmptyComponent={
                <View style={styles.emptyWrap}>
                  <Text style={styles.emptyTitle}>No voice rooms are live right now</Text>
                  <Text style={styles.emptyText}>
                    {tab === 'Mine'
                      ? 'Rooms of hosts you follow will appear here when they go live.'
                      : 'When an approved host opens a voice room, it will appear here. Pull down to refresh.'}
                  </Text>
                </View>
              }
            />
          )}
        </>
      )}
      <LuckyChest />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, paddingTop: 48 },
  card: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    marginBottom: 12,
    padding: 10,
  },
  cardBody: { flex: 1, marginLeft: 12 },
  cardChip: {
    backgroundColor: '#f3f4f6',
    borderRadius: 8,
    color: '#374151',
    fontSize: 10,
    marginRight: 4,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  cardChips: { alignItems: 'center', flexDirection: 'row', marginTop: 6 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  charmAvatar: {
    alignItems: 'center',
    borderColor: COLORS.gold,
    borderRadius: 26,
    borderWidth: 2,
    height: 52,
    justifyContent: 'center',
    marginTop: 8,
    width: 52,
  },
  charmAvatarText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  charmCard: {
    alignItems: 'center',
    backgroundColor: '#7c3aed',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    flex: 1,
    marginLeft: 10,
    padding: 12,
  },
  charmEmpty: { color: '#e9d5ff', fontSize: 11, marginTop: 8, textAlign: 'center' },
  charmMeta: { color: '#e9d5ff', fontSize: 11, marginTop: 2, textAlign: 'center' },
  charmName: { color: '#fff', fontSize: 12, fontWeight: 'bold', marginTop: 6 },
  charmTitle: { color: '#fff', fontSize: 15, fontWeight: 'bold' },
  checkinPill: {
    backgroundColor: '#fff',
    borderRadius: 20,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  checkinText: { fontWeight: 'bold' },
  chipBtn: {
    backgroundColor: '#fff',
    borderRadius: 20,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipBtnOn: { backgroundColor: COLORS.purple },
  chipBtnText: { fontWeight: 'bold' },
  chipBtnTextOn: { color: '#fff' },
  chipRow: { alignItems: 'center', paddingHorizontal: 16 },
  chipScroll: { flexGrow: 0, marginTop: 10 },
  coinPill: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  coinText: { fontWeight: 'bold' },
  coverInitial: { color: '#fff', fontSize: 38, fontWeight: 'bold' },
  coverMic: { fontSize: 16, marginTop: 2 },
  coverTitle: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 4,
    textAlign: 'center',
  },
  coverTitleStrip: {
    backgroundColor: 'rgba(0,0,0,0.35)',
    bottom: 0,
    left: 0,
    paddingVertical: 3,
    position: 'absolute',
    right: 0,
  },
  cpCard: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 12,
    padding: 14,
  },
  cpGo: { color: COLORS.purple, fontWeight: 'bold', marginTop: 6 },
  cpText: { color: COLORS.grey, fontSize: 13, lineHeight: 18, marginTop: 4 },
  cpTitle: { fontSize: 16, fontWeight: 'bold' },
  emptyText: { color: COLORS.grey, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  flag: { fontSize: 14, marginRight: 4 },
  goLiveBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 20,
    marginTop: 8,
    paddingVertical: 8,
  },
  goLiveBtnText: { color: '#fff', fontWeight: 'bold' },
  gameCard: {
    backgroundColor: '#0b3d3a',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 12,
    padding: 14,
  },
  gameText: { color: '#a7f3d0', fontSize: 13, lineHeight: 18, marginTop: 4 },
  gameTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  headerRight: { flexDirection: 'row' },
  hostRow: { alignItems: 'center', flexDirection: 'row', marginTop: 2 },
  list: { padding: 16 },
  liveBadge: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
    right: 8,
    top: 8,
  },
  liveText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  loadingText: { color: COLORS.grey, marginTop: 10 },
  logo: { color: COLORS.purpleDark, fontSize: 26, fontWeight: 'bold' },
  lv: { backgroundColor: COLORS.purple, color: '#fff' },
  medals: { fontSize: 11, marginLeft: 2 },
  name: { fontSize: 15, fontWeight: 'bold' },
  newBadge: {
    backgroundColor: COLORS.green,
    borderRadius: 8,
    left: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
    top: 8,
  },
  newText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
  photo: {
    alignItems: 'center',
    borderRadius: 10,
    height: 96,
    justifyContent: 'center',
    overflow: 'hidden',
    width: 96,
  },
  podium: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 10 },
  podiumAvatar: {
    alignItems: 'center',
    borderRadius: 26,
    borderWidth: 2,
    height: 52,
    justifyContent: 'center',
    width: 52,
  },
  podiumAvatarEmpty: { backgroundColor: '#e5e7eb', borderColor: '#d1d5db' },
  podiumAvatarEmptyText: { color: '#9ca3af', fontSize: 20, fontWeight: 'bold' },
  podiumAvatarText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  podiumFirst: { marginTop: -8 },
  podiumMedal: { fontSize: 16, marginTop: 4, textAlign: 'center' },
  podiumMeta: { color: COLORS.grey, fontSize: 10, textAlign: 'center' },
  podiumName: { fontSize: 11, fontWeight: 'bold', marginTop: 2, textAlign: 'center' },
  podiumSeat: { alignItems: 'center', flex: 1 },
  rankLink: { marginLeft: 'auto' },
  rankLinkText: { color: COLORS.goldDark, fontWeight: 'bold' },
  status: { color: COLORS.grey, fontSize: 11 },
  suggestAvatar: {
    alignItems: 'center',
    borderRadius: 28,
    height: 56,
    justifyContent: 'center',
    width: 56,
  },
  suggestAvatarText: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  suggestCard: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    marginRight: 10,
    padding: 10,
    width: 104,
  },
  suggestFollow: {
    backgroundColor: COLORS.pink,
    borderRadius: 14,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestFollowText: { color: '#fff', fontSize: 12, fontWeight: 'bold' },
  suggestMeta: { color: COLORS.grey, fontSize: 11, marginTop: 2 },
  suggestName: { fontSize: 13, fontWeight: 'bold', marginTop: 6 },
  suggestTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
  suggestWrap: { marginBottom: 16 },
  tab: { color: COLORS.grey, fontSize: 17, marginRight: 22 },
  tabActive: { color: COLORS.purple, fontWeight: 'bold' },
  tabs: { alignItems: 'center', flexDirection: 'row', marginTop: 14, paddingHorizontal: 16 },
  topEmpty: {
    color: COLORS.grey,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 8,
    textAlign: 'center',
  },
  topRoomCard: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    flex: 2,
    padding: 12,
  },
  topRow: { flexDirection: 'row', marginBottom: 12 },
  topTitle: { fontSize: 15, fontWeight: 'bold' },
  viewers: { color: COLORS.grey, fontSize: 12, fontWeight: 'bold' },
  vipBadge: { color: COLORS.goldDark, fontSize: 11, fontWeight: 'bold', marginLeft: 4 },
});
