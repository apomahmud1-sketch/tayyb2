// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Wallet (REAL).
// - Balances come from the profile row (coins / diamonds / earnings).
// - Recharge is NOT wired to a payment provider yet: the packs are
//   shown but disabled, with an honest note — the app never pretends
//   to add coins. (Play Billing setup is a store-console job.)
// - Withdraw is REAL: a request is written to tayyb2_withdrawals
//   (status pending) and the diamonds are held by the request.
//   An admin reviews and pays manually — the app never claims the
//   money was sent.
// - History is the real withdrawals table, with an honest empty state.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, RECHARGE_PACKS, WITHDRAW_METHODS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function WalletScreen() {
  const { coins, diamonds, earnings, profile, refreshProfile, showToast } =
    useApp();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('bKash');
  const [account, setAccount] = useState('');
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!profile) return;
    const { data } = await supabase
      .from('tayyb2_withdrawals')
      .select('*')
      .eq('user_id', profile.id)
      .order('created_at', { ascending: false });
    if (data) setHistory(data);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const submitWithdraw = async () => {
    const n = Number(amount);
    if (!n || n <= 0) {
      showToast('Enter a valid amount.');
      return;
    }
    if (!account.trim()) {
      showToast('Enter your account number.');
      return;
    }
    if (!profile) return;
    if (n > diamonds) {
      showToast('Not enough diamonds for this amount.');
      return;
    }
    setBusy(true);
    const { error } = await supabase.from('tayyb2_withdrawals').insert({
      user_id: profile.id,
      amount_diamonds: n,
      method,
      account_details: account.trim(),
      status: 'pending',
    });
    setBusy(false);
    if (error) {
      showToast('Could not submit — please try again.');
      return;
    }
    setAmount('');
    setAccount('');
    showToast('Withdraw request submitted — admin will review it.');
    loadHistory();
  };

  return (
    <ScrollView
      style={styles.bg}
      contentContainerStyle={styles.wrap}
      refreshControl={
        <RefreshControl
          refreshing={false}
          onRefresh={() => {
            refreshProfile();
            loadHistory();
          }}
        />
      }
    >
      <Text style={styles.title}>My Wallet</Text>
      <View style={styles.row}>
        <View style={[styles.card, styles.coins]}>
          <Text style={styles.cardLabel}>🪙 Coins</Text>
          <Text style={styles.cardValue}>{coins.toLocaleString()}</Text>
        </View>
        <View style={[styles.card, styles.diamonds]}>
          <Text style={styles.cardLabel}>💎 Diamonds</Text>
          <Text style={styles.cardValue}>{diamonds.toLocaleString()}</Text>
        </View>
      </View>
      <View style={styles.card}>
        <Text style={styles.cardLabel}>💰 Earnings (withdrawable)</Text>
        <Text style={styles.cardValue}>
          {earnings.toLocaleString()} diamonds
        </Text>
      </View>

      <Text style={styles.section}>Recharge coins</Text>
      <View style={styles.row}>
        {RECHARGE_PACKS.map((p) => (
          <View key={p.coins} style={[styles.pack, styles.packDisabled]}>
            <Text style={styles.packCoins}>{p.coins} 🪙</Text>
            <Text>{p.price}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.note}>
        Recharge is coming soon — in-app payments are being set up in the
        store. Coins cannot be bought in the app yet.
      </Text>

      <Text style={styles.section}>Withdraw</Text>
      <View style={styles.row}>
        {WITHDRAW_METHODS.map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.method, method === m && styles.methodOn]}
            onPress={() => setMethod(m)}
          >
            <Text style={method === m ? styles.methodTextOn : styles.methodText}>
              {m}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      <TextInput
        style={styles.input}
        placeholder="Amount (diamonds)"
        keyboardType="numeric"
        value={amount}
        onChangeText={setAmount}
      />
      <TextInput
        style={styles.input}
        placeholder={`${method} account number`}
        value={account}
        onChangeText={setAccount}
      />
      <TouchableOpacity
        style={styles.btn}
        onPress={submitWithdraw}
        disabled={busy}
      >
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>Submit Withdraw Request</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.section}>Withdraw history</Text>
      {loading ? (
        <ActivityIndicator color={COLORS.purple} style={{ marginTop: 16 }} />
      ) : history.length === 0 ? (
        <Text style={styles.empty}>No withdrawal requests yet.</Text>
      ) : (
        history.map((h) => (
          <View key={h.id} style={styles.historyRow}>
            <Text>
              {h.amount_diamonds} 💎 via {h.method}
            </Text>
            <Text
              style={[
                styles.status,
                h.status === 'paid' || h.status === 'approved'
                  ? styles.ok
                  : h.status === 'rejected'
                    ? styles.bad
                    : styles.pending,
              ]}
            >
              {h.status === 'paid'
                ? 'Paid'
                : h.status === 'approved'
                  ? 'Approved'
                  : h.status === 'rejected'
                    ? 'Rejected'
                    : 'Pending'}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  bad: { color: '#dc2626', fontWeight: 'bold' },
  bg: { backgroundColor: '#fff', flex: 1 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 24,
    marginTop: 14,
    paddingVertical: 14,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  card: { backgroundColor: '#f3f4f6', borderRadius: 12, flex: 1, padding: 16 },
  cardLabel: { color: COLORS.grey, fontSize: 13 },
  cardValue: { fontSize: 22, fontWeight: 'bold', marginTop: 6 },
  coins: { marginRight: 8 },
  diamonds: { marginLeft: 8 },
  empty: { color: COLORS.grey, marginTop: 12 },
  historyRow: {
    borderBottomColor: '#e5e7eb',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    marginTop: 10,
    padding: 13,
  },
  method: {
    borderColor: COLORS.lightGrey,
    borderRadius: 18,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  methodOn: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  methodText: { fontWeight: 'bold' },
  methodTextOn: { color: '#fff', fontWeight: 'bold' },
  note: { color: COLORS.grey, fontSize: 12, marginTop: 8 },
  ok: { color: '#16a34a', fontWeight: 'bold' },
  pack: {
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    flex: 1,
    marginRight: 8,
    padding: 12,
  },
  packCoins: { fontWeight: 'bold' },
  packDisabled: { opacity: 0.55 },
  pending: { color: '#d97706', fontWeight: 'bold' },
  row: { flexDirection: 'row', marginTop: 12 },
  section: { fontSize: 17, fontWeight: 'bold', marginTop: 24 },
  status: { fontWeight: 'bold' },
  title: { fontSize: 24, fontWeight: 'bold' },
  wrap: { padding: 20, paddingTop: 60 },
});
