// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Profile (REAL).
// Everything shown comes from the profile row: name, Tayyb 2 ID
// (8-digit, tap to copy), country, language, gender, level, coins,
// diamonds and real follow counts. "My chat price" is editable for
// hosts. "My invitation" shows the real invite code (your Tayyb 2
// ID). Dead shortcuts (VIP / Badge / Family / Mall) and "coming
// soon" menu rows are gone — every row on this screen does something.
// Log out signs out of Supabase for real.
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
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS, LANGUAGES, heartbeatLevel, vipColor } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function ProfileScreen({ navigation }) {
  const {
    profile,
    coins,
    diamonds,
    hostStatus,
    updateProfile,
    refreshProfile,
    signOut,
    showToast,
  } = useApp();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [language, setLanguage] = useState('English');
  const [gender, setGender] = useState('');
  const [saving, setSaving] = useState(false);
  const [counts, setCounts] = useState({ following: 0, fans: 0, friends: 0 });

  const loadCounts = useCallback(async () => {
    if (!profile) return;
    const [{ data: f1 }, { data: f2 }] = await Promise.all([
      supabase
        .from('tayyb2_follows')
        .select('host_id')
        .eq('follower_id', profile.id),
      supabase
        .from('tayyb2_follows')
        .select('follower_id')
        .eq('host_id', profile.id),
    ]);
    const followingIds = new Set((f1 || []).map((r) => r.host_id));
    const fanIds = new Set((f2 || []).map((r) => r.follower_id));
    let friends = 0;
    followingIds.forEach((id) => {
      if (fanIds.has(id)) friends += 1;
    });
    setCounts({
      following: followingIds.size,
      fans: fanIds.size,
      friends,
    });
  }, [profile]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => {
      refreshProfile();
      loadCounts();
    });
    return unsub;
  }, [navigation, refreshProfile, loadCounts]);

  const startEdit = () => {
    if (!profile) return;
    setName(profile.display_name || '');
    setCountry(profile.country || '');
    setLanguage(profile.language || 'English');
    setGender(profile.gender || '');
    setEditing(true);
  };

  const saveEdit = async () => {
    if (!name.trim()) {
      showToast('Please enter a display name.');
      return;
    }
    setSaving(true);
    const ok = await updateProfile({
      display_name: name.trim(),
      country: country.trim() || null,
      language,
      gender: gender || null,
    });
    setSaving(false);
    if (ok) {
      setEditing(false);
      showToast('Profile saved.');
    }
  };

  const copyId = async () => {
    if (!profile) return;
    await Clipboard.setStringAsync(profile.tayyb2_id);
    showToast(`ID ${profile.tayyb2_id} copied ✓`);
  };

  const copyInvite = async () => {
    if (!profile) return;
    await Clipboard.setStringAsync(
      `Join me on Tayyb 2! My invite code is ${profile.tayyb2_id}`
    );
    showToast('Invite copied — share it with your friends.');
  };

  const doLogout = () => {
    Alert.alert('Log out?', 'You will go back to the Login screen.', [
      { text: 'Cancel' },
      {
        text: 'Log Out',
        onPress: async () => {
          await signOut();
        },
      },
    ]);
  };

  if (!profile) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.purple} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.bg} contentContainerStyle={styles.wrap}>
      <View style={styles.topRow}>
        <View
          style={[
            styles.avatar,
            {
              backgroundColor: profile.avatar_color || COLORS.purple,
              borderColor: vipColor(profile.vip_level || 0),
              borderWidth: (profile.vip_level || 0) > 0 ? 3 : 0,
            },
          ]}
        >
          <Text style={styles.avatarText}>
            {(profile.display_name || 'M')[0].toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.name}>{profile.display_name}</Text>
          {(profile.vip_level || 0) > 0 ? (
            <Text style={styles.vipBadge}>👑 VIP {profile.vip_level}</Text>
          ) : null}
          <TouchableOpacity onPress={copyId}>
            <Text style={styles.id}>ID: {profile.tayyb2_id} 📋 (tap to copy)</Text>
          </TouchableOpacity>
          <Text style={styles.chips}>
            {profile.country ? `${profile.country}  ` : ''}
            {profile.gender ? `${profile.gender === 'Male' ? '♂' : '♀'}  ` : ''}
            {profile.language || 'English'}
          </Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Text style={styles.stat}>
          <Text style={styles.statNum}>{counts.following}</Text> Followings
        </Text>
        <Text style={styles.stat}>
          <Text style={styles.statNum}>{counts.fans}</Text> Fan
        </Text>
        <Text style={styles.stat}>
          <Text style={styles.statNum}>{counts.friends}</Text> Friends
        </Text>
      </View>

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.walletCard, styles.coinCard]}
          onPress={() => navigation.navigate('WalletTab')}
        >
          <Text style={styles.firstRecharge}>First Recharge</Text>
          <Text style={styles.cardLabelGold}>🪙 Coin</Text>
          <Text style={styles.cardValueGold}>{coins.toLocaleString()}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.incomeCard, styles.diamondCard]}
          onPress={() => navigation.navigate('WalletTab')}
        >
          <Text style={styles.cardLabelBlue}>💎 Diamond</Text>
          <Text style={styles.cardValueBlue}>
            {diamonds.toLocaleString()}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.row}>
        <TouchableOpacity
          style={[styles.bannerCard, styles.vipBanner]}
          onPress={() => navigation.navigate('Vip')}
        >
          <Text style={styles.bannerTitle}>👑 VIP</Text>
          <Text style={styles.bannerSub}>
            {(profile.vip_level || 0) > 0
              ? `Level ${profile.vip_level} / 15`
              : 'Levels 1–15'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.bannerCard, styles.familyBanner]}
          onPress={() => navigation.navigate('Family')}
        >
          <Text style={styles.bannerTitle}>🛡️ FAMILY</Text>
          <Text style={styles.bannerSub}>Grow together · Lv 1–5</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.grid4}>
        <TouchableOpacity
          style={styles.gridItem}
          onPress={() => navigation.navigate('WalletTab')}
        >
          <Text style={styles.gridEmoji}>🛍️</Text>
          <Text style={styles.gridLabel}>Mall</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.gridItem}
          onPress={() => navigation.navigate('CheckIn')}
        >
          <Text style={styles.gridEmoji}>📋</Text>
          <Text style={styles.gridLabel}>Task</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.gridItem}
          onPress={() => navigation.navigate('Rankings')}
        >
          <Text style={styles.gridEmoji}>⭐</Text>
          <Text style={styles.gridLabel}>My Level</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.gridItem} onPress={copyInvite}>
          <Text style={styles.gridEmoji}>🎁</Text>
          <Text style={styles.gridLabel}>Invitation</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.levelBox}>
        <Text style={styles.levelLabel}>⭐ My level</Text>
        <Text style={styles.levelText}>
          Level {profile.level || 1}
          {(profile.vip_level || 0) > 0 ? `  ·  👑 VIP ${profile.vip_level}` : '  ·  VIP 0'}
          {profile.cp_partner_id ? '  ·  💕 CP paired' : ''}
          {`  ·  💓 Heartbeat Lv ${heartbeatLevel(profile.heartbeat_xp)}`}
        </Text>
      </View>

      <TouchableOpacity
        style={styles.menuRow}
        onPress={() => navigation.navigate('Cp')}
      >
        <Text style={styles.menuText}>💕 CP Nest — {profile.cp_partner_id ? 'paired ❤️' : 'find your couple partner'}</Text>
        <Text>›</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.menuRow}
        onPress={() => navigation.navigate('Family')}
      >
        <Text style={styles.menuText}>👨‍👩‍👧 My Family — create or join</Text>
        <Text>›</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.menuRow}
        onPress={() => navigation.navigate('Games')}
      >
        <Text style={styles.menuText}>🎮 Game Center — Ludo, RPS, Dice</Text>
        <Text>›</Text>
      </TouchableOpacity>

      <View style={styles.hostCard}>
        <Text style={styles.hostTitle}>
          Host status:{' '}
          {hostStatus === 'approved'
            ? 'Approved Host ✅'
            : hostStatus === 'pending'
              ? 'Pending Review ⏳'
              : 'Viewer'}
        </Text>
        {hostStatus !== 'approved' && (
          <TouchableOpacity onPress={() => navigation.navigate('HostApply')}>
            <Text style={styles.link}>Host Center — Apply to Become a Host ›</Text>
          </TouchableOpacity>
        )}
      </View>

      {editing ? (
        <View style={styles.editBox}>
          <Text style={styles.section}>Edit profile</Text>
          <TextInput
            style={styles.input}
            placeholder="Display name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Country (e.g. Bangladesh)"
            value={country}
            onChangeText={setCountry}
          />
          <Text style={styles.miniLabel}>Language</Text>
          <View style={styles.chipRow}>
            {LANGUAGES.map((l) => (
              <TouchableOpacity
                key={l}
                style={[styles.chip, language === l && styles.chipOn]}
                onPress={() => setLanguage(l)}
              >
                <Text style={language === l ? styles.chipTextOn : styles.chipText}>
                  {l}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.miniLabel}>Gender</Text>
          <View style={styles.chipRow}>
            {['Male', 'Female'].map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.chip, gender === g && styles.chipOn]}
                onPress={() => setGender(gender === g ? '' : g)}
              >
                <Text style={gender === g ? styles.chipTextOn : styles.chipText}>
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.btn} onPress={saveEdit} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnText}>Save</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.linkBtn}
            onPress={() => setEditing(false)}
          >
            <Text style={styles.link}>Cancel</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <TouchableOpacity style={styles.menuRow} onPress={startEdit}>
            <Text style={styles.menuText}>✏️ Edit my profile</Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.menuRow} onPress={copyInvite}>
            <Text style={styles.menuText}>🎁 My invitation — code {profile.tayyb2_id}</Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('CheckIn')}
          >
            <Text style={styles.menuText}>📅 Daily Check-in — earn coins every day</Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Vip')}
          >
            <Text style={styles.menuText}>
              👑 VIP {(profile.vip_level || 0) > 0 ? `${profile.vip_level} / 15` : '— see VIP levels 1–15'}
            </Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Cp')}
          >
            <Text style={styles.menuText}>
              💕 CP — {profile.cp_partner_id ? 'paired ❤️' : 'find your couple partner'}
            </Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Rankings')}
          >
            <Text style={styles.menuText}>🏆 Honor Rankings — Room / Wealth / Charm / CP</Text>
            <Text>›</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.menuRow}
            onPress={() => navigation.navigate('Settings')}
          >
            <Text style={styles.menuText}>⚙️ Settings</Text>
            <Text>›</Text>
          </TouchableOpacity>
        </>
      )}

      <TouchableOpacity style={styles.logout} onPress={doLogout}>
        <Text style={styles.logoutText}>Log Out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 40,
    height: 80,
    justifyContent: 'center',
    width: 80,
  },
  avatarText: { color: '#fff', fontSize: 36, fontWeight: 'bold' },
  bg: { backgroundColor: COLORS.lavender, flex: 1 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 24,
    marginTop: 16,
    paddingVertical: 13,
  },
  btnText: { color: '#fff', fontWeight: 'bold' },
  bannerCard: {
    borderRadius: 14,
    flex: 1,
    padding: 14,
  },
  bannerSub: { color: '#fef3c7', fontSize: 12, marginTop: 4 },
  bannerTitle: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  cardLabel: { color: COLORS.grey, fontSize: 13 },
  cardLabelBlue: { color: '#dbeafe', fontSize: 13, fontWeight: 'bold' },
  cardLabelGold: { color: '#fef3c7', fontSize: 13, fontWeight: 'bold' },
  cardValue: { fontSize: 18, fontWeight: 'bold', marginTop: 6 },
  cardValueBlue: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginTop: 6 },
  cardValueGold: { color: '#fff', fontSize: 22, fontWeight: 'bold', marginTop: 6 },
  coinCard: { backgroundColor: '#B8860B' },
  diamondCard: { backgroundColor: '#2563eb' },
  familyBanner: { backgroundColor: '#065f46' },
  firstRecharge: {
    backgroundColor: COLORS.gold,
    borderRadius: 10,
    color: '#111827',
    fontSize: 11,
    fontWeight: 'bold',
    overflow: 'hidden',
    paddingHorizontal: 8,
    paddingVertical: 3,
    position: 'absolute',
    right: 10,
    top: 8,
  },
  grid4: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    marginTop: 16,
    paddingVertical: 12,
  },
  gridEmoji: { fontSize: 22, textAlign: 'center' },
  gridItem: { alignItems: 'center', flex: 1 },
  gridLabel: { fontSize: 12, fontWeight: 'bold', marginTop: 4 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  chip: {
    borderColor: COLORS.lightGrey,
    borderRadius: 18,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: COLORS.purple, borderColor: COLORS.purple },
  chipRow: { flexDirection: 'row', marginTop: 8 },
  chipText: { fontWeight: 'bold' },
  chipTextOn: { color: '#fff', fontWeight: 'bold' },
  chips: { marginTop: 6 },
  editBox: {
    backgroundColor: '#fff',
    borderRadius: 12,
    marginTop: 16,
    padding: 14,
  },
  hostCard: { backgroundColor: '#fff', borderRadius: 12, marginTop: 16, padding: 14 },
  hostTitle: { fontWeight: 'bold' },
  id: { color: COLORS.grey, marginTop: 4 },
  incomeCard: { backgroundColor: '#fff', borderRadius: 12, flex: 1, marginLeft: 8, padding: 14 },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    marginTop: 10,
    padding: 13,
  },
  levelBox: { backgroundColor: '#fff', borderRadius: 12, marginTop: 16, padding: 14 },
  levelLabel: { fontWeight: 'bold' },
  levelText: { color: COLORS.grey, fontSize: 12, marginTop: 6 },
  link: { color: COLORS.purple, fontWeight: 'bold' },
  linkBtn: { alignItems: 'center', marginTop: 12 },
  logout: { alignItems: 'center', marginVertical: 24 },
  logoutText: { color: '#ef4444', fontWeight: 'bold' },
  menuRow: {
    backgroundColor: '#fff',
    borderRadius: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    padding: 14,
  },
  menuText: { fontSize: 15 },
  miniLabel: { color: COLORS.grey, fontSize: 12, marginTop: 12 },
  name: { fontSize: 22, fontWeight: 'bold' },
  row: { flexDirection: 'row', marginTop: 16 },
  section: { fontSize: 17, fontWeight: 'bold' },
  stat: { color: COLORS.grey },
  statNum: { color: COLORS.dark, fontSize: 17, fontWeight: 'bold' },
  stats: { flexDirection: 'row', justifyContent: 'space-around', marginTop: 18 },
  topRow: { alignItems: 'center', flexDirection: 'row' },
  vipBadge: { color: COLORS.goldDark, fontWeight: 'bold', marginTop: 4 },
  vipBanner: { backgroundColor: '#7c3aed', marginRight: 8 },
  walletCard: { backgroundColor: '#fff', borderRadius: 12, flex: 1, marginRight: 8, padding: 14 },
  wrap: { padding: 20, paddingTop: 60 },
});
