// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — floating Lucky Chest (own design).
// A gold treasure chest floats on Home with a live countdown to
// midnight. Tap to open the daily Lucky Bag (server-side, once per
// day, random 10–100 coins). The chest is hidden after claiming.
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../config';
import { useApp } from '../store';

function msToMidnight() {
  const now = new Date();
  const mid = new Date(now);
  mid.setHours(24, 0, 0, 0);
  return mid - now;
}

function fmt(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function LuckyChest() {
  const { claimLucky, showToast } = useApp();
  const [left, setLeft] = useState(msToMidnight());
  const [claimed, setClaimed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setLeft(msToMidnight()), 1000);
    return () => clearInterval(t);
  }, []);

  if (claimed) return null;

  const open = async () => {
    if (busy) return;
    setBusy(true);
    const res = await claimLucky('bag', null);
    setBusy(false);
    if (res) {
      setClaimed(true);
      showToast(`🍀 Lucky Bag! You got ${res.coins_awarded} coins!`);
    }
  };

  return (
    <TouchableOpacity style={styles.chest} onPress={open} disabled={busy}>
      <Text style={styles.emoji}>🎁</Text>
      <View style={styles.timer}>
        <Text style={styles.timerText}>{busy ? '…' : fmt(left)}</Text>
      </View>
      <Text style={styles.label}>Lucky Bag</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chest: {
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderColor: COLORS.gold,
    borderRadius: 40,
    borderWidth: 2,
    bottom: 110,
    elevation: 6,
    padding: 6,
    position: 'absolute',
    right: 14,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    width: 76,
    zIndex: 20,
  },
  emoji: { fontSize: 30 },
  label: { color: COLORS.goldDark, fontSize: 10, fontWeight: 'bold' },
  timer: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    marginTop: 2,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  timerText: { color: '#fff', fontSize: 10, fontWeight: 'bold' },
});
