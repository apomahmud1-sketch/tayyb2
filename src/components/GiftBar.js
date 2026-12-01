// ─────────────────────────────────────────────────────────────────
// Shared gift sheet — used in voice rooms.
// Gifts are the real catalogue from tayyb2_gifts (loaded in the
// store). Sending goes through the tayyb2_send_gift RPC: the server
// debits coins and credits the host. No fake balances anywhere.
// ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../config';
import { useApp } from '../store';

export default function GiftBar({ roomId, dark, onSent }) {
  const { gifts, coins, sendGift } = useApp();
  const [sending, setSending] = useState(null);

  const onSend = async (gift) => {
    if (sending) return;
    if (coins < gift.price) {
      // sendGift also checks server-side; this is the fast local hint.
      return;
    }
    setSending(gift.id);
    const ok = await sendGift(gift, roomId);
    setSending(null);
    if (ok && onSent) onSent(gift);
  };

  return (
    <View style={[styles.sheet, dark && styles.sheetDark]}>
      <View style={styles.header}>
        <Text style={[styles.headerText, dark && styles.headerTextDark]}>
          Send a gift · 🪙 {coins.toLocaleString()} coins
        </Text>
      </View>
      <View style={styles.grid}>
        {gifts.map((g) => {
          const afford = coins >= g.price;
          return (
            <TouchableOpacity
              key={g.id}
              style={[styles.gift, !afford && styles.giftDisabled]}
              disabled={!afford || sending === g.id}
              onPress={() => onSend(g)}
            >
              <Text style={styles.giftEmoji}>{g.emoji}</Text>
              <Text style={[styles.giftName, dark && styles.giftNameDark]} numberOfLines={1}>
                {g.name}
              </Text>
              <Text style={styles.giftPrice}>
                {sending === g.id ? 'Sending…' : `${g.price} 🪙`}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {coins <= 0 && (
        <Text style={styles.noCoins}>
          You have 0 coins. Recharge is coming soon — gifts need coins.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  gift: {
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    padding: 8,
    width: '23%',
  },
  giftDisabled: { opacity: 0.45 },
  giftEmoji: { fontSize: 26 },
  giftName: { color: '#111827', fontSize: 10, marginTop: 2, textAlign: 'center' },
  giftNameDark: { color: '#fff' },
  giftPrice: { color: '#d97706', fontSize: 10, fontWeight: 'bold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  header: { marginBottom: 10 },
  headerText: { color: '#111827', fontWeight: 'bold' },
  headerTextDark: { color: '#fff' },
  noCoins: { color: '#d97706', fontSize: 12, marginTop: 10, textAlign: 'center' },
  sheet: { padding: 12 },
  sheetDark: {},
});
