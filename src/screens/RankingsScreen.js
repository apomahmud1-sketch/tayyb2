// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Honor Rankings (REAL).
// 4 boards (Room / Wealth / Charm / CP) × 3 periods (Daily /
// Weekly / Monthly), all from the tayyb2_rankings RPC over real
// Supabase data. Room ranks live rooms by listeners; Wealth by
// diamonds received; Charm by gifts received; CP by pair gift total.
// With no activity in a period, the board says so honestly.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, vipColor } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

const BOARDS = [
  { key: 'room', label: 'Room' },
  { key: 'wealth', label: 'Wealth' },
  { key: 'charm', label: 'Charm' },
  { key: 'cp', label: 'CP' },
];
const PERIODS = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
];

function fmtAmount(n) {
  const v = Number(n) || 0;
  if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
  if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
  return v.toLocaleString();
}

export default function RankingsScreen({ navigation }) {
  const [board, setBoard] = useState('wealth');
  const [period, setPeriod] = useState('daily');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const { profile } = useApp();

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase.rpc('tayyb2_rankings', {
      p_board: board,
      p_period: period,
    });
    if (!error && data) setRows(data);
    else setRows([]);
    setLoading(false);
  }, [board, period]);

  useEffect(() => {
    load();
  }, [load]);

  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);

  const renderRow = ({ item }) => {
    const isMe = profile && item.user_id === profile.id;
    return (
      <View style={[styles.row, isMe && styles.myRow]}>
        <Text style={styles.rank}>{item.rank_no}</Text>
        <View
          style={[
            styles.avatar,
            { backgroundColor: item.avatar_color || COLORS.purple },
            (item.vip_level || 0) > 0 && {
              borderColor: vipColor(item.vip_level),
              borderWidth: 2,
            },
          ]}
        >
          <Text style={styles.avatarText}>
            {(item.display_name || 'T')[0].toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={1}>
            {item.display_name}
            {isMe ? ' (you)' : ''}
          </Text>
          <Text style={styles.meta}>
            Lv{item.level || 1}
            {(item.vip_level || 0) > 0 ? ` · 👑 VIP ${item.vip_level}` : ''}
          </Text>
        </View>
        <Text style={styles.amount}>
          {board === 'room' ? `🎧 ${fmtAmount(item.amount)}` : `${fmtAmount(item.amount)} 🪙`}
        </Text>
      </View>
    );
  };

  return (
    <View style={styles.bg}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>🏆 Honor Rankings</Text>
        <Text style={styles.back}> </Text>
      </View>

      <View style={styles.boardTabs}>
        {BOARDS.map((b) => (
          <TouchableOpacity
            key={b.key}
            style={[styles.boardTab, board === b.key && styles.boardTabOn]}
            onPress={() => setBoard(b.key)}
          >
            <Text style={[styles.boardText, board === b.key && styles.boardTextOn]}>
              {b.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.periodTabs}>
        {PERIODS.map((p) => (
          <TouchableOpacity
            key={p.key}
            style={[styles.periodTab, period === p.key && styles.periodTabOn]}
            onPress={() => setPeriod(p.key)}
          >
            <Text style={[styles.periodText, period === p.key && styles.periodTextOn]}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.purple} />
          <Text style={styles.loadingText}>Loading rankings…</Text>
        </View>
      ) : rows.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No rankings yet</Text>
          <Text style={styles.emptyText}>
            {board === 'room'
              ? 'No rooms are live right now.'
              : 'Nobody has earned on this board in this period yet. Send a gift in a voice room to get on the board.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={rest}
          keyExtractor={(r) => `${r.rank_no}-${r.user_id}`}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            top3.length > 0 ? (
              <View style={styles.top3}>
                {top3.map((r, i) => (
                  <View key={`${r.rank_no}-${r.user_id}`} style={styles.topCard}>
                    <Text style={styles.topMedal}>
                      {i === 0 ? '👑' : i === 1 ? '🥈' : '🥉'}
                    </Text>
                    <Text style={styles.topPlace}>TOP {r.rank_no}</Text>
                    <View
                      style={[
                        styles.topAvatar,
                        { backgroundColor: r.avatar_color || COLORS.purple },
                        (r.vip_level || 0) > 0 && {
                          borderColor: vipColor(r.vip_level),
                          borderWidth: 3,
                        },
                      ]}
                    >
                      <Text style={styles.topAvatarText}>
                        {(r.display_name || 'T')[0].toUpperCase()}
                      </Text>
                    </View>
                    <Text style={styles.topName} numberOfLines={1}>
                      {r.display_name}
                    </Text>
                    <Text style={styles.topAmount}>
                      {board === 'room' ? `🎧 ${fmtAmount(r.amount)}` : `${fmtAmount(r.amount)} 🪙`}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null
          }
          renderItem={renderRow}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  amount: { color: COLORS.goldDark, fontWeight: 'bold' },
  avatar: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    marginRight: 12,
    width: 44,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  back: { color: COLORS.purple, fontWeight: 'bold' },
  bg: { backgroundColor: '#fff', flex: 1, paddingTop: 56 },
  boardTab: {
    backgroundColor: '#f3f4f6',
    borderRadius: 18,
    flex: 1,
    paddingVertical: 9,
  },
  boardTabOn: { backgroundColor: COLORS.purple },
  boardTabs: { flexDirection: 'row', gap: 8, marginTop: 14, paddingHorizontal: 16 },
  boardText: { fontWeight: 'bold', textAlign: 'center' },
  boardTextOn: { color: '#fff' },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  emptyText: { color: COLORS.grey, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  list: { padding: 16 },
  loadingText: { color: COLORS.grey, marginTop: 10 },
  meta: { color: COLORS.grey, fontSize: 11, marginTop: 2 },
  myRow: { backgroundColor: '#fef9c3' },
  name: { fontWeight: 'bold' },
  periodTab: {
    borderColor: COLORS.lightGrey,
    borderRadius: 16,
    borderWidth: 1,
    flex: 1,
    paddingVertical: 8,
  },
  periodTabOn: { backgroundColor: COLORS.gold, borderColor: COLORS.gold },
  periodTabs: { flexDirection: 'row', gap: 8, marginTop: 10, paddingHorizontal: 16 },
  periodText: { fontWeight: 'bold', textAlign: 'center' },
  periodTextOn: { color: '#fff' },
  rank: { color: COLORS.grey, fontSize: 16, fontWeight: 'bold', width: 26 },
  row: {
    alignItems: 'center',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingVertical: 10,
  },
  title: { fontSize: 20, fontWeight: 'bold' },
  top3: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  topAmount: { color: COLORS.goldDark, fontSize: 12, fontWeight: 'bold', marginTop: 4 },
  topAvatar: {
    alignItems: 'center',
    borderRadius: 32,
    height: 64,
    justifyContent: 'center',
    marginTop: 8,
    width: 64,
  },
  topAvatarText: { color: '#fff', fontSize: 26, fontWeight: 'bold' },
  topCard: { alignItems: 'center', flex: 1 },
  topMedal: { fontSize: 28 },
  topName: { fontSize: 12, fontWeight: 'bold', marginTop: 6, textAlign: 'center' },
  topPlace: { color: COLORS.goldDark, fontSize: 11, fontWeight: 'bold', marginTop: 2 },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
});
