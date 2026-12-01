// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Apply to Become a Host (REAL).
// Submitting writes a REAL tayyb2_host_applications row and sets the
// profile host_status to 'pending'. The pending screen shows the
// REAL status from the database. Approval happens in the admin
// panel — there is no "simulate approval" button anywhere: a user
// cannot approve themselves.
// Withdrawing deletes the application and returns the user to viewer.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function HostApplyScreen({ navigation }) {
  const { profile, hostStatus, refreshProfile, showToast } = useApp();
  const [stageName, setStageName] = useState('');
  const [language, setLanguage] = useState('');
  const [talent, setTalent] = useState('');
  const [about, setAbout] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);

  // If the admin approved while this screen is open, pick it up.
  const checkStatus = useCallback(async () => {
    if (!profile) return;
    setChecking(true);
    await refreshProfile();
    setChecking(false);
  }, [profile, refreshProfile]);

  useEffect(() => {
    const unsub = navigation.addListener('focus', checkStatus);
    return unsub;
  }, [navigation, checkStatus]);

  const submit = async () => {
    if (!stageName.trim()) {
      showToast('Please enter a stage name.');
      return;
    }
    if (!profile) return;
    setBusy(true);
    const { error: appError } = await supabase
      .from('tayyb2_host_applications')
      .insert({
        profile_id: profile.id,
        stage_name: stageName.trim(),
        language: language.trim() || 'English',
        talent_category: talent.trim() || null,
        about: about.trim() || null,
        status: 'pending',
      });
    if (appError) {
      setBusy(false);
      showToast('Could not submit — please try again.');
      return;
    }
    const ok = await (async () => {
      const { error } = await supabase
        .from('tayyb2_profiles')
        .update({ host_status: 'pending' })
        .eq('id', profile.id);
      return !error;
    })();
    setBusy(false);
    if (ok) {
      await refreshProfile();
      showToast('Application submitted — under review.');
    } else {
      showToast('Application saved, but status did not update — please try again.');
    }
  };

  const withdraw = async () => {
    if (!profile) return;
    setBusy(true);
    await supabase
      .from('tayyb2_host_applications')
      .delete()
      .eq('profile_id', profile.id)
      .eq('status', 'pending');
    await supabase
      .from('tayyb2_profiles')
      .update({ host_status: 'viewer' })
      .eq('id', profile.id);
    await refreshProfile();
    setBusy(false);
  };

  if (hostStatus === 'approved') {
    return (
      <View style={styles.bg}>
        <Text style={styles.title}>You are an Approved Host ✓</Text>
        <Text style={styles.text}>
          Tap the + button on the bottom bar to go live.
        </Text>
        <TouchableOpacity style={styles.btn} onPress={() => navigation.goBack()}>
          <Text style={styles.btnText}>Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (hostStatus === 'pending') {
    return (
      <View style={styles.bg}>
        <Text style={styles.title}>Application Sent ✓</Text>
        <Text style={styles.text}>Your host application is under review.</Text>
        <Text style={styles.steps}>
          ① Submitted ✓{'\n'}② Admin review — in progress{'\n'}③ Approved → Go
          Live unlocks
        </Text>
        <TouchableOpacity
          style={[styles.btn, styles.btnSecondary]}
          onPress={checkStatus}
          disabled={checking}
        >
          {checking ? (
            <ActivityIndicator color={COLORS.purple} />
          ) : (
            <Text style={styles.btnTextSecondary}>Check status</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.linkBtn}
          onPress={withdraw}
          disabled={busy}
        >
          <Text style={styles.link}>Withdraw application</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.bg}>
      <Text style={styles.title}>Apply to Become a Host</Text>
      <Text style={styles.text}>
        Only approved hosts can go live. Fill in the form — an admin will
        review it.
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Stage name"
        value={stageName}
        onChangeText={setStageName}
      />
      <TextInput
        style={styles.input}
        placeholder="Language (e.g. Bengali, English)"
        value={language}
        onChangeText={setLanguage}
      />
      <TextInput
        style={styles.input}
        placeholder="Talent (singing, chatting, dance…)"
        value={talent}
        onChangeText={setTalent}
      />
      <TextInput
        style={[styles.input, styles.about]}
        placeholder="About yourself"
        multiline
        value={about}
        onChangeText={setAbout}
      />
      <Text style={styles.agree}>
        By applying you agree to the Tayyb 2 host agreement and confirm you
        are over 18.
      </Text>
      <TouchableOpacity style={styles.btn} onPress={submit} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>Submit Application</Text>
        )}
      </TouchableOpacity>
      <TouchableOpacity style={styles.linkBtn} onPress={() => navigation.goBack()}>
        <Text style={styles.link}>← Back</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  about: { height: 90, textAlignVertical: 'top' },
  agree: { color: COLORS.grey, fontSize: 12, marginTop: 12 },
  bg: { backgroundColor: '#fff', flex: 1, padding: 20, paddingTop: 60 },
  btn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 24,
    marginTop: 20,
    paddingVertical: 14,
  },
  btnSecondary: { backgroundColor: '#ede9fe' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: 'bold' },
  btnTextSecondary: { color: COLORS.purple, fontSize: 16, fontWeight: 'bold' },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    marginTop: 12,
    padding: 13,
  },
  link: { color: COLORS.purple, fontWeight: 'bold' },
  linkBtn: { alignItems: 'center', marginTop: 16 },
  steps: { fontSize: 15, lineHeight: 28, marginTop: 20 },
  text: { color: COLORS.grey, fontSize: 14, lineHeight: 20, marginTop: 8 },
  title: { fontSize: 24, fontWeight: 'bold' },
});
