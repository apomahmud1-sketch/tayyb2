// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Home (REAL data).
// Voice rooms come from tayyb2_rooms (status = 'live') joined to
// tayyb2_profiles. When nobody is live, the screen says so honestly
// — no fake rooms. Mine = rooms of hosts you follow, Popular = all
// live rooms, Posts = Dynamic Posts (coming in the next update).
// Country chips filter the list. Top Room shows the 3 busiest rooms;
// the CP card opens couple pairing. Check-in lives here too.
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
import { COLORS, vipColor } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

const TABS = ['Mine', 'Popular', 'Posts'];
const COUNTRY_CHIPS = ['Popular', 'UAE', 'Jordan', 'Bahrain'];

export default function HomeScreen({ navigation }) {
  const [tab, setTab] = useState('Popular');
  const [country, setCountry] = useState('Popular');
  const [rooms, setRooms] = useState([]);
  const [suggested, setSuggested] = useState([]);
  const [cpPair, setCpPair] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { coins, following, profile, toggleFollow } = useApp();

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

  useEffect(() => {
    load();
  }, [load]);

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
    });
    return unsub;
  }, [navigation, load, loadSuggested, loadCp]);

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

  const topRooms = useMemo(() => [...rooms].sort((a, b) => (b.listener_count || 0) - (a.listener_count || 0)).slice(0, 3), [rooms]);

  const renderRoom = ({ item }) => {
    const h = item.host || {};
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => navigation.navigate('VoiceRoom', { room: item, host: h })}
      >
        <LinearGradient
          colors={[h.avatar_color || '#009179', '#006b57']}
          style={styles.photo}
        >
          <Text style={styles.coverEmoji}>{item.cover_emoji || '🎤'}</Text>
          <View style={styles.liveBadge}>
            <Text style={styles.liveText}>● LIVE</Text>
          </View>
        </LinearGradient>
        <View style={styles.cardBody}>
          <Text style={styles.name} numberOfLines={1}>
            {item.title || 'Voice Room'}
          </Text>
          <Text style={styles.status} numberOfLines={1}>
            {h.display_name || 'Tayyb 2 Host'}
          </Text>
          <View style={styles.cardChips}>
            {h.country ? <Text style={styles.cardChip}>{h.country}</Text> : null}
            {(h.vip_level || 0) > 0 ? (
              <Text style={[styles.cardChip, styles.vip]}>👑 VIP {h.vip_level}</Text>
            ) : null}
            <Text style={[styles.cardChip, styles.lv]}>Lv{h.level || 1}</Text>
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
              {c === 'Popular' ? '🔥 Popular' : `📍 ${c}`}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {tab === 'Posts' ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>Dynamic Posts are coming soon</Text>
          <Text style={styles.emptyText}>
            Share updates with text and photos — the Posts feed arrives in
            the next update. Voice rooms are live now.
          </Text>
        </View>
      ) : loading ? (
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
              }}
            />
          }
          ListHeaderComponent={
            <>
              {topRooms.length > 0 ? (
                <View style={styles.topWrap}>
                  <Text style={styles.topTitle}>⭐ Top Room</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {topRooms.map((r, i) => {
                      const h = r.host || {};
                      return (
                        <TouchableOpacity
                          key={r.id}
                          style={styles.topCard}
                          onPress={() => navigation.navigate('VoiceRoom', { room: r, host: h })}
                        >
                          <Text style={styles.topMedal}>
                            {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
                          </Text>
                          <Text style={styles.topName} numberOfLines={1}>
                            {r.title || 'Voice Room'}
                          </Text>
                          <Text style={styles.topMeta} numberOfLines={1}>
                            {h.display_name || 'Host'} · 🎧 {r.listener_count || 0}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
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
          }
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
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  bg: { flex: 1, paddingTop: 48 },
  card: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 14,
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
  cardChips: { flexDirection: 'row', marginTop: 6 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  checkinPill: {
    backgroundColor: '#fff',
    borderRadius: 20,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  checkinText: { fontWeight: 'bold' },
  chip: {
    backgroundColor: 'rgba(0,0,0,0.55)',
    borderRadius: 8,
    color: '#fff',
    fontSize: 10,
    marginRight: 4,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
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
  chips: { bottom: 8, flexDirection: 'row', left: 8, position: 'absolute' },
  coinPill: {
    backgroundColor: '#fff',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  coinText: { fontWeight: 'bold' },
  coverEmoji: { fontSize: 44 },
  cpCard: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginBottom: 16,
    padding: 14,
  },
  cpGo: { color: COLORS.purple, fontWeight: 'bold', marginTop: 6 },
  cpText: { color: COLORS.grey, fontSize: 13, lineHeight: 18, marginTop: 4 },
  cpTitle: { fontSize: 16, fontWeight: 'bold' },
  emptyText: { color: COLORS.grey, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  headerRight: { flexDirection: 'row' },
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
  lv: { backgroundColor: COLORS.purple },
  name: { fontSize: 15, fontWeight: 'bold' },
  photo: {
    alignItems: 'center',
    borderRadius: 10,
    height: 96,
    justifyContent: 'center',
    width: 96,
  },
  rankLink: { marginLeft: 'auto' },
  rankLinkText: { color: COLORS.goldDark, fontWeight: 'bold' },
  row: { justifyContent: 'space-between' },
  status: { color: COLORS.grey, fontSize: 11, marginTop: 2 },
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
  topCard: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 12,
    borderWidth: 2,
    marginRight: 10,
    padding: 12,
    width: 150,
  },
  topMedal: { fontSize: 22 },
  topMeta: { color: COLORS.grey, fontSize: 11, marginTop: 4 },
  topName: { fontSize: 13, fontWeight: 'bold', marginTop: 6 },
  topTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 10 },
  topWrap: { marginBottom: 16 },
  viewers: { color: COLORS.grey, fontSize: 12, fontWeight: 'bold' },
  vip: { backgroundColor: COLORS.goldDark, color: '#fff' },
});
