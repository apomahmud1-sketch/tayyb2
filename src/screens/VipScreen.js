// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — VIP 1–15 (REAL level, honest purchase state).
// Your VIP level comes from your profile row. Each level lists what
// it gives (avatar frame, entry effect, badge). VIP upgrades are
// bought with recharge — recharge is not wired yet (no Play Billing),
// so the screen says so honestly instead of taking money.
// ─────────────────────────────────────────────────────────────────
import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, vipColor } from '../config';
import { useApp } from '../store';

const VIP_PERKS = [
  { level: 1, perks: 'Green avatar frame · VIP badge' },
  { level: 2, perks: 'Green avatar frame · VIP badge' },
  { level: 3, perks: 'Green avatar frame · VIP badge · Room join notice' },
  { level: 4, perks: 'Green avatar frame · VIP badge · Room join notice' },
  { level: 5, perks: 'Green avatar frame · VIP badge · Room join notice' },
  { level: 6, perks: 'Gold avatar frame · Golden name · VIP badge' },
  { level: 7, perks: 'Gold avatar frame · Golden name · VIP badge' },
  { level: 8, perks: 'Gold avatar frame · Golden name · VIP badge · Golden entry effect' },
  { level: 9, perks: 'Gold avatar frame · Golden name · VIP badge · Golden entry effect' },
  { level: 10, perks: 'Gold avatar frame · Golden name · VIP badge · Golden entry effect' },
  { level: 11, perks: 'Deep-gold frame · Winged badge · Golden entry effect · Priority seats' },
  { level: 12, perks: 'Deep-gold frame · Winged badge · Golden entry effect · Priority seats' },
  { level: 13, perks: 'Deep-gold frame · Winged badge · Golden entry effect · Priority seats' },
  { level: 14, perks: 'Deep-gold frame · Winged badge · Golden entry effect · Priority seats' },
  { level: 15, perks: 'Deep-gold frame · Winged badge · Golden entry effect · Priority seats · Top VIP crown' },
];

export default function VipScreen({ navigation }) {
  const { profile } = useApp();
  const myVip = (profile && profile.vip_level) || 0;

  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.wrap}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>👑 VIP</Text>
        <Text style={styles.back}> </Text>
      </View>

      <View style={styles.myCard}>
        <Text style={styles.myTitle}>
          {myVip > 0 ? `You are VIP ${myVip}` : 'You are not VIP yet'}
        </Text>
        <Text style={styles.myText}>
          {myVip > 0
            ? 'Your VIP frame and badge show in rooms and on the rankings.'
            : 'VIP 1–15 gives you frames, golden names, entry effects and priority seats.'}
        </Text>
      </View>

      <Text style={styles.note}>
        VIP upgrades open with recharge, which is coming soon — no payment
        is taken here yet.
      </Text>

      {VIP_PERKS.map((v) => {
        const mine = v.level === myVip;
        const unlocked = v.level <= myVip;
        return (
          <View
            key={v.level}
            style={[
              styles.levelRow,
              mine && styles.myLevelRow,
              !unlocked && styles.lockedRow,
            ]}
          >
            <View
              style={[
                styles.levelBadge,
                { backgroundColor: vipColor(v.level) },
              ]}
            >
              <Text style={styles.levelBadgeText}>VIP {v.level}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.perks}>{v.perks}</Text>
              {mine ? <Text style={styles.mineTag}>★ Your level</Text> : null}
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  back: { color: COLORS.purple, fontWeight: 'bold' },
  bg: { backgroundColor: '#fff', flex: 1 },
  levelBadge: {
    borderRadius: 16,
    marginRight: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  levelBadgeText: { color: '#fff', fontWeight: 'bold' },
  levelRow: {
    alignItems: 'center',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingVertical: 12,
  },
  lockedRow: { opacity: 0.75 },
  mineTag: { color: COLORS.goldDark, fontSize: 12, fontWeight: 'bold', marginTop: 2 },
  myCard: {
    backgroundColor: '#fef9c3',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginTop: 16,
    padding: 16,
  },
  myLevelRow: { backgroundColor: '#fef9c3' },
  myText: { color: COLORS.grey, lineHeight: 19, marginTop: 6 },
  myTitle: { fontSize: 17, fontWeight: 'bold' },
  note: { color: COLORS.grey, fontSize: 12, lineHeight: 18, marginTop: 12 },
  perks: { fontSize: 13, lineHeight: 19 },
  title: { fontSize: 20, fontWeight: 'bold' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  wrap: { padding: 20, paddingTop: 60 },
});
