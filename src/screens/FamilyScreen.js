// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Family system (REAL).
// Create a family (name + motto) or join one by family ID. Levels
// run 1–5 and grow with members + gifts the family earns. The leader
// is shown with a crown; leaving as leader promotes the oldest
// member. All writes go through the server RPCs.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, familyLevel } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function FamilyScreen({ navigation }) {
  const { profile, showToast, refreshProfile } = useApp();
  const [family, setFamily] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [motto, setMotto] = useState('');
  const [joinId, setJoinId] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!profile) return;
    const { data: mem } = await supabase
      .from('tayyb2_family_members')
      .select('family_id, role')
      .eq('user_id', profile.id)
      .maybeSingle();
    if (!mem) {
      setFamily(null);
      setMembers([]);
      setLoading(false);
      return;
    }
    const { data: fam } = await supabase
      .from('tayyb2_families')
      .select('*')
      .eq('id', mem.family_id)
      .maybeSingle();
    const { data: list } = await supabase
      .from('tayyb2_family_members')
      .select('*, member:tayyb2_profiles!tayyb2_family_members_user_id_fkey(id, display_name, avatar_color, level, vip_level)')
      .eq('family_id', mem.family_id)
      .order('joined_at');
    setFamily(fam || null);
    setMembers(list || []);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  const createFamily = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('tayyb2_create_family', {
      p_name: name.trim(),
      p_motto: motto.trim(),
    });
    setBusy(false);
    if (error) {
      const msg = String((error && error.message) || '');
      if (msg.includes('name-taken')) {
        showToast('That family name is taken — pick another one.');
      } else if (msg.includes('already-in-family')) {
        showToast('You are already in a family.');
      } else if (msg.includes('bad-name')) {
        showToast('Family name must be 2–20 characters.');
      } else {
        showToast('Could not create the family — please try again.');
      }
      return;
    }
    showToast('Family created! 🎉');
    setName('');
    setMotto('');
    load();
  };

  const joinFamily = async () => {
    const id = joinId.trim();
    if (!id || busy) return;
    setBusy(true);
    const { error } = await supabase.rpc('tayyb2_join_family', {
      p_family_id: id,
    });
    setBusy(false);
    if (error) {
      const msg = String((error && error.message) || '');
      if (msg.includes('no-family')) {
        showToast('No family with that ID — check the code.');
      } else if (msg.includes('already-in-family')) {
        showToast('You are already in a family.');
      } else {
        showToast('Could not join — please try again.');
      }
      return;
    }
    showToast('Welcome to the family! ❤️');
    setJoinId('');
    load();
  };

  const leaveFamily = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('tayyb2_leave_family');
    setBusy(false);
    if (error) {
      showToast('Could not leave — please try again.');
      return;
    }
    showToast('You left the family.');
    load();
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.purple} />
      </View>
    );
  }

  const level = family ? familyLevel(members.length, family.total_gifts) : 1;

  return (
    <View style={styles.bg}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>👨‍👩‍👧 Family</Text>
        <View style={{ width: 48 }} />
      </View>

      {family ? (
        <View style={styles.wrap}>
          <View style={styles.card}>
            <Text style={styles.familyName}>{family.name}</Text>
            <Text style={styles.motto}>
              {family.motto || 'No motto yet.'}
            </Text>
            <View style={styles.levelRow}>
              <Text style={styles.levelBadge}>Family Level {level} / 5</Text>
              <Text style={styles.levelMeta}>
                👥 {members.length} members · 🎁 {family.total_gifts} gifts
              </Text>
            </View>
            <Text style={styles.familyId}>
              Family ID: {family.id.slice(0, 8)}… (share the full ID to invite)
            </Text>
            <TouchableOpacity
              onPress={() => {
                // Copy full id via clipboard is handled by the parent app;
                // here we just show it — keep simple and honest.
                showToast(`Family ID: ${family.id}`);
              }}
            >
              <Text style={styles.showId}>Show full Family ID</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.section}>Members</Text>
          <FlatList
            data={members}
            keyExtractor={(m) => m.user_id}
            renderItem={({ item }) => {
              const p = item.member || {};
              return (
                <View style={styles.memberRow}>
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: p.avatar_color || COLORS.purple },
                    ]}
                  >
                    <Text style={styles.avatarText}>
                      {(p.display_name || 'M')[0].toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: 10 }}>
                    <Text style={styles.memberName}>
                      {p.display_name || 'Member'}
                      {item.role === 'leader' ? '  👑 Leader' : ''}
                    </Text>
                    <Text style={styles.memberMeta}>
                      Lv{p.level || 1}
                      {(p.vip_level || 0) > 0 ? ` · 👑 VIP ${p.vip_level}` : ''}
                    </Text>
                  </View>
                </View>
              );
            }}
          />
          <TouchableOpacity
            style={styles.leaveBtn}
            onPress={leaveFamily}
            disabled={busy}
          >
            <Text style={styles.leaveText}>Leave family</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.wrap}>
          <Text style={styles.intro}>
            Families grow together — members' gifts raise the family level
            (1–5). Create your own or join one with its Family ID.
          </Text>
          <View style={styles.card}>
            <Text style={styles.section}>Create a family</Text>
            <TextInput
              style={styles.input}
              placeholder="Family name (2–20 characters)"
              value={name}
              onChangeText={setName}
              maxLength={20}
            />
            <TextInput
              style={styles.input}
              placeholder="Motto (optional)"
              value={motto}
              onChangeText={setMotto}
              maxLength={60}
            />
            <TouchableOpacity
              style={styles.btn}
              onPress={createFamily}
              disabled={busy || !name.trim()}
            >
              <Text style={styles.btnText}>
                {busy ? 'Creating…' : '🎉 Create family'}
              </Text>
            </TouchableOpacity>
          </View>
          <View style={styles.card}>
            <Text style={styles.section}>Join a family</Text>
            <TextInput
              style={styles.input}
              placeholder="Paste the Family ID"
              value={joinId}
              onChangeText={setJoinId}
              autoCapitalize="none"
            />
            <TouchableOpacity
              style={[styles.btn, styles.joinBtn]}
              onPress={joinFamily}
              disabled={busy || !joinId.trim()}
            >
              <Text style={styles.btnText}>
                {busy ? 'Joining…' : 'Join family'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    borderRadius: 22,
    height: 44,
    justifyContent: 'center',
    width: 44,
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  back: { color: COLORS.purple, fontWeight: 'bold', width: 48 },
  bg: { backgroundColor: COLORS.lavender, flex: 1, paddingTop: 48 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 20,
    marginTop: 12,
    paddingVertical: 12,
  },
  btnText: { color: '#fff', fontWeight: 'bold' },
  card: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 14,
    padding: 14,
  },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  familyId: { color: COLORS.grey, fontSize: 12, marginTop: 8 },
  familyName: { fontSize: 20, fontWeight: 'bold' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    marginTop: 10,
    padding: 12,
  },
  intro: {
    color: COLORS.grey,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 14,
  },
  joinBtn: { backgroundColor: COLORS.gold },
  leaveBtn: { alignItems: 'center', marginTop: 16 },
  leaveText: { color: '#ef4444', fontWeight: 'bold' },
  levelBadge: {
    backgroundColor: COLORS.gold,
    borderRadius: 12,
    color: '#111827',
    fontWeight: 'bold',
    overflow: 'hidden',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  levelMeta: { color: COLORS.grey, fontSize: 12 },
  levelRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  logo: { color: COLORS.purpleDark, fontSize: 22, fontWeight: 'bold' },
  memberMeta: { color: COLORS.grey, fontSize: 12, marginTop: 2 },
  memberName: { fontWeight: 'bold' },
  memberRow: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderRadius: 12,
    flexDirection: 'row',
    marginBottom: 8,
    padding: 12,
  },
  motto: { color: COLORS.grey, fontStyle: 'italic', marginTop: 4 },
  section: { fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  showId: { color: COLORS.purple, fontWeight: 'bold', marginTop: 8 },
  wrap: { flex: 1, padding: 16 },
});
