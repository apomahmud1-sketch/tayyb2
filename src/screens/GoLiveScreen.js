// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Create Voice Room (REAL).
// Only reachable by approved hosts (the + button routes viewers to
// HostApply instead). "Open room" creates a REAL tayyb2_rooms row
// (status = live) and opens it as the host on mic seat 1. The cover
// is a simple emoji picked by the host — cosmetic only. Voice-only:
// no camera is ever used in Tayyb 2.
// ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

const COVERS = ['🎤', '🎵', '🌙', '🌸'];
const COUNTRIES = ['UAE', 'Jordan', 'Bahrain', 'Saudi Arabia', 'Egypt', 'Other'];

export default function GoLiveScreen({ navigation }) {
  const [title, setTitle] = useState('');
  const [country, setCountry] = useState('UAE');
  const [cover, setCover] = useState(0);
  const [busy, setBusy] = useState(false);
  const { profile, showToast } = useApp();

  const startLive = async () => {
    if (!title.trim()) {
      showToast('Please write a room title first.');
      return;
    }
    if (!profile) {
      showToast('Please sign in first.');
      return;
    }
    setBusy(true);
    const { data, error } = await supabase
      .from('tayyb2_rooms')
      .insert({
        host_id: profile.id,
        title: title.trim().slice(0, 30),
        country,
        cover_emoji: COVERS[cover],
        status: 'live',
      })
      .select('*, host:tayyb2_profiles!tayyb2_rooms_host_id_fkey(*)')
      .single();
    setBusy(false);
    if (error || !data) {
      showToast('Could not open the room — please try again.');
      return;
    }
    // Update the channel name now that we have the room id.
    await supabase
      .from('tayyb2_rooms')
      .update({ agora_channel: `tayyb2-room-${data.id}` })
      .eq('id', data.id);
    // Host takes mic seat 1.
    await supabase.rpc('tayyb2_room_seat', {
      p_room_id: data.id,
      p_seat_no: 1,
      p_action: 'take',
    });
    navigation.replace('VoiceRoom', {
      room: { ...data, agora_channel: `tayyb2-room-${data.id}` },
      host: profile,
      isHost: true,
    });
  };

  return (
    <LinearGradient colors={['#009179', '#006b57', '#0b3d3a']} style={styles.bg}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.topBtn}>✕</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Voice Room</Text>
        <Text style={styles.topBtn}> </Text>
      </View>

      <TouchableOpacity
        style={styles.cover}
        onPress={() => setCover((cover + 1) % COVERS.length)}
      >
        <Text style={styles.coverEmoji}>{COVERS[cover]}</Text>
        <Text style={styles.changeCover}>change cover</Text>
      </TouchableOpacity>

      <Text style={styles.label}>Room title</Text>
      <TextInput
        style={styles.input}
        placeholder="Write a room title"
        placeholderTextColor="#a7f3d0"
        value={title}
        onChangeText={(t) => setTitle(t.slice(0, 30))}
        maxLength={30}
      />
      <Text style={styles.counter}>{title.length}/30</Text>

      <Text style={styles.label}>Country</Text>
      <View style={styles.chipRow}>
        {COUNTRIES.map((c) => (
          <TouchableOpacity
            key={c}
            style={[styles.chip, country === c && styles.chipOn]}
            onPress={() => setCountry(c)}
          >
            <Text style={country === c ? styles.chipTextOn : styles.chipText}>
              {c}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.themeCard}>
        <Text style={styles.themeText}>🎙️ Voice room — 8 mic seats</Text>
        <Text style={styles.eq}>▂▄▆█ ▂▄▆█ ▂▄▆█</Text>
        <Text style={styles.themeSub}>
          You sit on mic seat 1. Guests tap an empty seat to speak.
        </Text>
      </View>

      <TouchableOpacity onPress={startLive} disabled={busy}>
        <LinearGradient
          colors={['#d4af37', '#b8860b']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.startBtn}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.startText}>Open voice room</Text>
          )}
        </LinearGradient>
      </TouchableOpacity>
      <Text style={styles.agree}>
        Opening a room means you agree to the Tayyb 2 host agreement.
      </Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  agree: { color: '#a7f3d0', fontSize: 12, marginTop: 10, textAlign: 'center' },
  bg: { flex: 1, padding: 20, paddingTop: 48 },
  changeCover: { color: '#fff', fontSize: 12, marginTop: 4, textDecorationLine: 'underline' },
  chip: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 16,
    marginRight: 8,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipOn: { backgroundColor: '#fff' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 4 },
  chipText: { color: '#fff', fontWeight: 'bold' },
  chipTextOn: { color: COLORS.purple, fontWeight: 'bold' },
  counter: { color: '#a7f3d0', textAlign: 'right' },
  cover: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 60,
    height: 120,
    justifyContent: 'center',
    marginTop: 20,
    width: 120,
  },
  coverEmoji: { fontSize: 48 },
  eq: { color: '#fbbf24', fontSize: 18, marginTop: 6 },
  input: {
    borderBottomColor: 'rgba(255,255,255,0.5)',
    borderBottomWidth: 1,
    color: '#fff',
    fontSize: 17,
    paddingVertical: 8,
  },
  label: { color: '#fff', fontSize: 15, fontWeight: 'bold', marginTop: 24 },
  startBtn: { alignItems: 'center', borderRadius: 30, marginTop: 24, paddingVertical: 15 },
  startText: { color: '#fff', fontSize: 18, fontWeight: 'bold' },
  themeCard: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 12,
    marginTop: 16,
    padding: 14,
  },
  themeSub: { color: '#d1fae5', fontSize: 12, lineHeight: 18, marginTop: 6 },
  themeText: { color: '#fff', fontWeight: 'bold' },
  title: { color: '#fff', fontSize: 22, fontWeight: 'bold' },
  topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  topBtn: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
});
