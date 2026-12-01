// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — CP (couple pairing).
// - Request a CP by Tayyb 2 ID: courting. The other side accepts or
//   declines (tayyb2_cp_request / tayyb2_cp_respond RPCs).
// - Paired users see their partner here, sit together on CP seats
//   in rooms (💕), and climb the CP ranking with joint gifts.
// - Breaking up clears the pair for both sides (tayyb2_cp_break).
// Everything here is real Supabase data — no demo couples.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function CpScreen({ navigation }) {
  const { profile, refreshProfile, showToast } = useApp();
  const [partner, setPartner] = useState(null);
  const [pair, setPair] = useState(null);
  const [incoming, setIncoming] = useState([]);
  const [outgoing, setOutgoing] = useState([]);
  const [targetId, setTargetId] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!profile) return;
    // My pair + partner.
    if (profile.cp_partner_id) {
      const [{ data: pr }, { data: pa }] = await Promise.all([
        supabase
          .from('tayyb2_profiles')
          .select('id, display_name, avatar_color, level, vip_level, tayyb2_id')
          .eq('id', profile.cp_partner_id)
          .maybeSingle(),
        supabase
          .from('tayyb2_cp_pairs')
          .select('*')
          .or(
            `user_a_id.eq.${profile.id},user_b_id.eq.${profile.id}`
          )
          .maybeSingle(),
      ]);
      setPartner(pr || null);
      setPair(pa || null);
    } else {
      setPartner(null);
      setPair(null);
    }
    // Pending requests to me / from me.
    const [{ data: inc }, { data: out }] = await Promise.all([
      supabase
        .from('tayyb2_cp_requests')
        .select('*, from:tayyb2_profiles!tayyb2_cp_requests_from_id_fkey(id, display_name, avatar_color, level, vip_level, tayyb2_id)')
        .eq('to_id', profile.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
      supabase
        .from('tayyb2_cp_requests')
        .select('*, to:tayyb2_profiles!tayyb2_cp_requests_to_id_fkey(id, display_name, avatar_color, level, vip_level, tayyb2_id)')
        .eq('from_id', profile.id)
        .eq('status', 'pending')
        .order('created_at', { ascending: false }),
    ]);
    setIncoming(inc || []);
    setOutgoing(out || []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', load);
    return unsub;
  }, [navigation, load]);

  const sendRequest = async () => {
    const id = targetId.trim();
    if (!id || !profile) return;
    if (id === profile.tayyb2_id) {
      showToast('You cannot court yourself.');
      return;
    }
    setBusy(true);
    const { data: target } = await supabase
      .from('tayyb2_profiles')
      .select('id, display_name')
      .eq('tayyb2_id', id)
      .maybeSingle();
    if (!target) {
      setBusy(false);
      showToast('No user with that Tayyb 2 ID.');
      return;
    }
    const { error } = await supabase.rpc('tayyb2_cp_request', {
      p_to_id: target.id,
    });
    setBusy(false);
    if (error) {
      const msg = String((error && error.message) || '');
      if (msg.includes('already-paired')) {
        showToast('One of you is already paired.');
      } else if (msg.includes('request-pending')) {
        showToast('A request to this person is already waiting.');
      } else {
        showToast('Could not send the request — please try again.');
      }
      return;
    }
    setTargetId('');
    showToast(`Courtship sent to ${target.display_name} 💕`);
    load();
  };

  const respond = async (req, accept) => {
    const { error } = await supabase.rpc('tayyb2_cp_respond', {
      p_request_id: req.id,
      p_accept: accept,
    });
    if (error) {
      showToast('Could not answer — please try again.');
      return;
    }
    showToast(
      accept ? `You are now CP with ${req.from.display_name}! 💕` : 'Request declined.'
    );
    await refreshProfile();
    load();
  };

  const breakUp = () => {
    Alert.alert(
      'Break up?',
      'This ends the CP pair for both of you.',
      [
        { text: 'Cancel' },
        {
          text: 'Break Up',
          onPress: async () => {
            const { error } = await supabase.rpc('tayyb2_cp_break');
            if (error) {
              showToast('Could not break up — please try again.');
              return;
            }
            showToast('CP pair ended.');
            await refreshProfile();
            load();
          },
        },
      ]
    );
  };

  if (loading || !profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.purple} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.wrap}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>💕 CP — Couple Pairing</Text>
        <Text style={styles.back}> </Text>
      </View>

      {partner ? (
        <View style={styles.pairCard}>
          <Text style={styles.pairTitle}>You are paired ❤️</Text>
          <View
            style={[
              styles.avatar,
              { backgroundColor: partner.avatar_color || COLORS.purple },
            ]}
          >
            <Text style={styles.avatarText}>
              {(partner.display_name || 'T')[0].toUpperCase()}
            </Text>
          </View>
          <Text style={styles.partnerName}>{partner.display_name}</Text>
          <Text style={styles.partnerMeta}>
            ID: {partner.tayyb2_id} · Lv{partner.level || 1}
            {(partner.vip_level || 0) > 0 ? ` · 👑 VIP ${partner.vip_level}` : ''}
          </Text>
          <Text style={styles.pairMeta}>
            CP level {pair ? pair.level : 1} · {pair ? pair.total_gifts : 0} coins gifted
            together
          </Text>
          <TouchableOpacity style={styles.breakBtn} onPress={breakUp}>
            <Text style={styles.breakText}>Break up</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <Text style={styles.section}>Court someone by Tayyb 2 ID</Text>
          <View style={styles.reqRow}>
            <TextInput
              style={styles.input}
              placeholder="Enter their 8-digit ID"
              keyboardType="numeric"
              value={targetId}
              onChangeText={setTargetId}
              maxLength={8}
            />
            <TouchableOpacity
              style={styles.sendBtn}
              onPress={sendRequest}
              disabled={busy}
            >
              <Text style={styles.sendText}>Court 💕</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.hint}>
            Your own ID is {profile.tayyb2_id} — share it so someone can court you.
          </Text>
        </>
      )}

      {incoming.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.section}>Courting you 💌</Text>
          {incoming.map((r) => (
            <View key={r.id} style={styles.reqCard}>
              <Text style={styles.reqName}>
                {r.from.display_name} (ID: {r.from.tayyb2_id})
              </Text>
              <Text style={styles.reqMeta}>Lv{r.from.level || 1} wants to be your CP.</Text>
              <View style={styles.reqBtns}>
                <TouchableOpacity
                  style={[styles.reqBtn, styles.acceptBtn]}
                  onPress={() => respond(r, true)}
                >
                  <Text style={styles.reqBtnText}>Accept ❤️</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.reqBtn, styles.declineBtn]}
                  onPress={() => respond(r, false)}
                >
                  <Text style={styles.reqBtnText}>Decline</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      ) : null}

      {outgoing.length > 0 ? (
        <View style={styles.block}>
          <Text style={styles.section}>Waiting for an answer</Text>
          {outgoing.map((r) => (
            <View key={r.id} style={styles.reqCard}>
              <Text style={styles.reqName}>
                {r.to.display_name} (ID: {r.to.tayyb2_id})
              </Text>
              <Text style={styles.reqMeta}>Request sent — waiting for them to accept.</Text>
            </View>
          ))}
        </View>
      ) : null}

      {!partner && incoming.length === 0 && outgoing.length === 0 ? (
        <View style={styles.emptyWrap}>
          <Text style={styles.emptyTitle}>No CP yet</Text>
          <Text style={styles.emptyText}>
            Court someone by their Tayyb 2 ID, or wait for someone to court
            you. When you pair up, you sit together in rooms and climb the
            CP ranking.
          </Text>
        </View>
      ) : null}

      <TouchableOpacity
        style={styles.rankLink}
        onPress={() => navigation.navigate('Rankings')}
      >
        <Text style={styles.rankLinkText}>🏆 See the CP ranking ›</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  acceptBtn: { backgroundColor: COLORS.purple },
  avatar: {
    alignItems: 'center',
    borderRadius: 36,
    height: 72,
    justifyContent: 'center',
    marginTop: 12,
    width: 72,
  },
  avatarText: { color: '#fff', fontSize: 30, fontWeight: 'bold' },
  back: { color: COLORS.purple, fontWeight: 'bold' },
  bg: { backgroundColor: '#fff', flex: 1 },
  block: { marginTop: 20 },
  breakBtn: {
    backgroundColor: '#fee2e2',
    borderRadius: 18,
    marginTop: 14,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  breakText: { color: '#ef4444', fontWeight: 'bold' },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  declineBtn: { backgroundColor: '#9ca3af' },
  emptyText: { color: COLORS.grey, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', marginTop: 40, paddingHorizontal: 24 },
  hint: { color: COLORS.grey, fontSize: 12, marginTop: 8 },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    flex: 1,
    padding: 13,
  },
  pairCard: {
    alignItems: 'center',
    backgroundColor: '#fef3c7',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginTop: 16,
    padding: 16,
  },
  pairMeta: { color: COLORS.grey, fontSize: 12, marginTop: 6 },
  pairTitle: { fontSize: 17, fontWeight: 'bold' },
  partnerMeta: { color: COLORS.grey, marginTop: 6 },
  partnerName: { fontSize: 18, fontWeight: 'bold', marginTop: 8 },
  rankLink: { alignItems: 'center', marginTop: 24 },
  rankLinkText: { color: COLORS.purple, fontWeight: 'bold' },
  reqBtn: { borderRadius: 18, flex: 1, paddingVertical: 10 },
  reqBtnText: { color: '#fff', fontWeight: 'bold', textAlign: 'center' },
  reqBtns: { flexDirection: 'row', gap: 10, marginTop: 10 },
  reqCard: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    marginTop: 10,
    padding: 14,
  },
  reqMeta: { color: COLORS.grey, fontSize: 12, marginTop: 4 },
  reqName: { fontWeight: 'bold' },
  reqRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  section: { fontSize: 16, fontWeight: 'bold', marginTop: 20 },
  sendBtn: {
    backgroundColor: COLORS.purple,
    borderRadius: 10,
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  sendText: { color: '#fff', fontWeight: 'bold' },
  title: { fontSize: 18, fontWeight: 'bold' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  wrap: { padding: 20, paddingTop: 60 },
});
