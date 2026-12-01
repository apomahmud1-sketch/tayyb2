// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Settings.
// Language is stored on the profile (real). The screen also links
// the real Terms / Privacy Policy and shows the app version.
// ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Constants from 'expo-constants';
import { COLORS, LANGUAGES } from '../config';
import { useApp } from '../store';

export default function SettingsScreen({ navigation }) {
  const { profile, updateProfile, showToast } = useApp();
  const [saving, setSaving] = useState(false);
  const version =
    (Constants.expoConfig && Constants.expoConfig.version) || '1.0.0';

  const setLanguage = async (lang) => {
    if (!profile || profile.language === lang || saving) return;
    setSaving(true);
    const ok = await updateProfile({ language: lang });
    setSaving(false);
    if (ok) showToast(`Language set to ${lang}.`);
  };

  return (
    <View style={styles.bg}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.spacer}> </Text>
      </View>

      <Text style={styles.section}>Language</Text>
      <View style={styles.card}>
        {LANGUAGES.map((l) => (
          <TouchableOpacity
            key={l}
            style={styles.row}
            onPress={() => setLanguage(l)}
          >
            <Text style={styles.rowText}>{l}</Text>
            <Text style={styles.rowCheck}>
              {profile && profile.language === l ? '✓' : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.section}>Legal</Text>
      <View style={styles.card}>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Terms')}
        >
          <Text style={styles.rowText}>User Agreement</Text>
          <Text>›</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.row}
          onPress={() => navigation.navigate('Privacy')}
        >
          <Text style={styles.rowText}>Privacy Policy</Text>
          <Text>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.section}>About</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Text style={styles.rowText}>Tayyb 2 version</Text>
          <Text style={styles.muted}>{version}</Text>
        </View>
        <View style={styles.row}>
          <Text style={styles.rowText}>Support</Text>
          <Text style={styles.muted}>apomahmud1@gmail.com</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { color: COLORS.purple, fontSize: 16, fontWeight: 'bold' },
  bg: { backgroundColor: COLORS.lavender, flex: 1, padding: 20, paddingTop: 56 },
  card: { backgroundColor: '#fff', borderRadius: 12, marginTop: 8, paddingHorizontal: 14 },
  muted: { color: COLORS.grey },
  row: {
    alignItems: 'center',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 13,
  },
  rowCheck: { color: COLORS.purple, fontWeight: 'bold' },
  rowText: { fontSize: 15 },
  section: { fontSize: 15, fontWeight: 'bold', marginTop: 20 },
  spacer: { width: 60 },
  title: { fontSize: 17, fontWeight: 'bold' },
  topBar: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
});
