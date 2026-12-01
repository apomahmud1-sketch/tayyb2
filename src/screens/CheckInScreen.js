// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Daily Check-in (REAL).
// - Claim today's check-in once per day (tayyb2_check_in RPC).
// - Streak: consecutive days, Day 1-30. Reward: 10 coins on day 1,
//   +5 per streak day, capped at 100 — all settled server-side.
// - The 30-day grid shows claimed days from real check-in rows.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

function rewardForDay(day) {
  return Math.min(10 + (day - 1) * 5, 100);
}

export default function CheckInScreen() {
  const { profile, refreshProfile, showToast } = useApp();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claiming, setClaiming] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('tayyb2_checkins')
      .select('checkin_date, day_number, coins_awarded')
      .eq('user_id', profile.id)
      .order('checkin_date', { ascending: false })
      .limit(30);
    if (data) setRows(data);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  const today = new Date().toISOString().slice(0, 10);
  const claimedToday = rows.some((r) => r.checkin_date === today);
  const claimedDays = new Set(rows.map((r) => r.day_number));
  const latest = rows[0];
  const streak =
    latest && (latest.checkin_date === today ||
      latest.checkin_date ===
        new Date(Date.now() - 86400000).toISOString().slice(0, 10))
      ? latest.day_number
      : 0;
  const nextDay = claimedToday ? streak : streak + 1;
  const nextReward = rewardForDay(Math.max(1, Math.min(nextDay, 30)));

  const claim = async () => {
    if (claiming || claimedToday) return;
    setClaiming(true);
    const { data, error } = await supabase.rpc('tayyb2_check_in');
    setClaiming(false);
    if (error) {
      showToast('Check-in failed — please try again.');
      return;
    }
    if (data && data.already_claimed) {
      showToast('Already checked in today.');
      load();
      return;
    }
    if (data && data.ok) {
      showToast(`Checked in! Day ${data.day} — +${data.coins} coins.`);
      refreshProfile();
      load();
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.purple} />
      </View>
    );
  }

  const days = Array.from({ length: 30 }, (_, i) => i + 1);

  return (
    <View style={styles.bg}>
      <Text style={styles.title}>Daily Check-in</Text>
      <Text style={styles.sub}>
        Check in every day to keep your streak. Day 1 gives 10 coins, and
        the reward grows by 5 coins each day, up to 100.
      </Text>

      <View style={styles.streakBox}>
        <Text style={styles.streakLabel}>Current streak</Text>
        <Text style={styles.streakValue}>
          🔥 {streak} day{streak === 1 ? '' : 's'}
        </Text>
        <Text style={styles.streakNext}>
          {claimedToday
            ? 'Checked in today — come back tomorrow!'
            : `Today is Day ${Math.max(1, Math.min(nextDay, 30))} — claim ${nextReward} coins`}
        </Text>
      </View>

      <View style={styles.grid}>
        {days.map((d) => {
          const claimed = claimedDays.has(d);
          const isToday = !claimedToday && d === Math.max(1, Math.min(nextDay, 30));
          return (
            <View
              key={d}
              style={[
                styles.cell,
                claimed && styles.cellClaimed,
                isToday && styles.cellToday,
              ]}
            >
              <Text style={[styles.cellDay, claimed && styles.cellDayClaimed]}>
                Day {d}
              </Text>
              <Text style={[styles.cellCoins, claimed && styles.cellCoinsClaimed]}>
                {claimed ? '✓' : `+${rewardForDay(d)}`}
              </Text>
            </View>
          );
        })}
      </View>

      <TouchableOpacity
        style={[styles.claimBtn, claimedToday && styles.claimBtnDone]}
        onPress={claim}
        disabled={claiming || claimedToday}
      >
        {claiming ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.claimText}>
            {claimedToday ? '✓ Checked in today' : `Claim Day ${Math.max(1, Math.min(nextDay, 30))} — +${nextReward} coins`}
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bg: { backgroundColor: COLORS.lavender, flex: 1, padding: 20, paddingTop: 60 },
  cell: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 10,
    margin: 3,
    paddingVertical: 10,
    width: '30%',
  },
  cellClaimed: { backgroundColor: COLORS.green },
  cellCoins: { color: COLORS.grey, fontSize: 12, marginTop: 2 },
  cellCoinsClaimed: { color: '#fff' },
  cellDay: { fontSize: 12, fontWeight: 'bold' },
  cellDayClaimed: { color: '#fff' },
  cellToday: { borderColor: COLORS.purple, borderWidth: 2 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  claimBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 28,
    marginTop: 20,
    paddingVertical: 15,
  },
  claimBtnDone: { backgroundColor: COLORS.green },
  claimText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginTop: 16,
  },
  streakBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 16,
    padding: 16,
  },
  streakLabel: { color: COLORS.grey, fontSize: 13 },
  streakNext: { color: COLORS.grey, fontSize: 13, marginTop: 6 },
  streakValue: { fontSize: 24, fontWeight: 'bold', marginTop: 4 },
  sub: { color: COLORS.grey, fontSize: 13, lineHeight: 19, marginTop: 6 },
  title: { fontSize: 24, fontWeight: 'bold' },
});
