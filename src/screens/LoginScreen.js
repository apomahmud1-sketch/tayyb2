// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Login (REAL auth).
// Google sign-in goes through Supabase Auth (web OAuth flow). The
// 18+ agreement starts UNCHECKED — the user must tick it. The
// background is the real login video (assets/login-bg.mp4) with the
// poster image as fallback. No demo login: the button does nothing
// until Google returns a real session.
// ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Video } from 'expo-av';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen({ navigation }) {
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { showToast } = useApp();

  const signInWithGoogle = async () => {
    if (!agreed) {
      setError(
        'Please tick "Agree to User Agreement & Privacy Policy and confirm I\'m over 18" to continue.'
      );
      return;
    }
    setBusy(true);
    setError('');
    try {
      const redirectTo = Linking.createURL('auth-callback');
      const { data, error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo },
      });
      if (oauthError) throw oauthError;
      if (!data || !data.url) throw new Error('Could not start Google sign-in.');
      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (result.type !== 'success' || !result.url) {
        if (result.type === 'cancel' || result.type === 'dismiss') {
          setBusy(false);
          return;
        }
        throw new Error('Google sign-in did not complete.');
      }
      const url = result.url;
      const codeMatch = url.match(/[?&]code=([^&]+)/);
      if (codeMatch) {
        const { error: exError } = await supabase.auth.exchangeCodeForSession(
          decodeURIComponent(codeMatch[1])
        );
        if (exError) throw exError;
      } else {
        const hash = url.split('#')[1] || '';
        const params = new URLSearchParams(hash);
        const accessToken = params.get('access_token');
        const refreshToken = params.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error: sessError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessError) throw sessError;
        } else {
          throw new Error('Google sign-in returned no session.');
        }
      }
      // onAuthStateChange in the store picks the session up and
      // navigates to Main automatically.
    } catch (e) {
      setError(
        'Google sign-in failed — please check your connection and try again.'
      );
      showToast('Sign-in failed. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.bg}>
      <Video
        source={require('../../assets/login-bg.mp4')}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
        shouldPlay
        isLooping
        isMuted
        usePoster
        posterSource={require('../../assets/login-poster.jpg')}
        posterStyle={{ resizeMode: 'cover' }}
      />
      <LinearGradient
        colors={[
          'rgba(30,27,75,0.55)',
          'rgba(124,58,237,0.35)',
          'rgba(236,72,153,0.55)',
        ]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.content}>
        <Text style={styles.title}>Tayyb 2</Text>
        <Text style={styles.subtitle}>Live video • Party rooms • PK battles</Text>

        <View style={styles.bottom}>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <TouchableOpacity
            style={[styles.btn, styles.btnPink, busy && styles.btnBusy]}
            onPress={signInWithGoogle}
            disabled={busy}
          >
            {busy ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.btnWhiteText}>G&nbsp;&nbsp;Continue with Google</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.agreeRow}
            onPress={() => setAgreed(!agreed)}
          >
            <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
              {agreed && <Text style={styles.check}>✓</Text>}
            </View>
            <Text style={styles.agreeText}>
              Agree to{' '}
              <Text
                style={styles.link}
                onPress={() => navigation.navigate('Terms')}
              >
                User Agreement
              </Text>{' '}
              &amp;{' '}
              <Text
                style={styles.link}
                onPress={() => navigation.navigate('Privacy')}
              >
                Privacy Policy
              </Text>{' '}
              and confirm I'm over 18
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  agreeRow: { alignItems: 'center', flexDirection: 'row', marginTop: 16 },
  agreeText: { color: '#e5e7eb', flex: 1, fontSize: 12, lineHeight: 17 },
  bg: { flex: 1 },
  bottom: { marginTop: 'auto' },
  btn: {
    alignItems: 'center',
    borderRadius: 30,
    marginTop: 12,
    paddingVertical: 15,
  },
  btnBusy: { opacity: 0.7 },
  btnPink: { backgroundColor: '#ec4899' },
  btnWhiteText: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  check: { color: '#fff', fontWeight: 'bold' },
  checkbox: {
    alignItems: 'center',
    borderColor: '#fff',
    borderRadius: 4,
    borderWidth: 2,
    height: 22,
    justifyContent: 'center',
    marginRight: 10,
    width: 22,
  },
  checkboxOn: { backgroundColor: COLORS.pink },
  content: { flex: 1, padding: 24 },
  error: {
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 8,
    color: '#fca5a5',
    fontSize: 13,
    marginBottom: 8,
    padding: 10,
    textAlign: 'center',
  },
  link: { textDecorationLine: 'underline' },
  subtitle: { color: '#e5e7eb', fontSize: 15, marginTop: 8, textAlign: 'center' },
  title: { color: '#fff', fontSize: 52, fontWeight: 'bold', marginTop: 90, textAlign: 'center' },
});
