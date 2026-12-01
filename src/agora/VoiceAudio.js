// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — real voice audio (Agora), and ONLY here.
//
// Voice-only: no video is ever enabled. The engine joins the room
// channel in Communication profile; broadcasters speak, listeners
// only hear. Speaking users are reported through onSpeaking so the
// room screen can light up the mic seat that is talking.
//
// Errors are shown honestly — including err 110 (invalid token),
// which means the token server's certificate does not match the
// Agora project and needs fixing on the server side. We NEVER
// pretend voice is connected when it is not.
// In Expo Go the native module is missing: we say so plainly.
// ─────────────────────────────────────────────────────────────────
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AGORA_APP_ID, AGORA_APP_ID_IS_PLACEHOLDER, COLORS } from '../config';
import { fetchAgoraToken, numericUid } from './token';
import { useApp } from '../store';

function friendlyError(err) {
  const msg = String((err && err.message) || err || '');
  if (/110/.test(msg) || /invalid token/i.test(msg)) {
    return 'Voice could not connect (invalid token). The voice service is being fixed — please try again later.';
  }
  if (/timed out|abort|network|fetch/i.test(msg)) {
    return 'Could not reach the voice server. Check your connection and tap Retry.';
  }
  return msg || 'Voice could not start.';
}

const VoiceAudio = forwardRef(function VoiceAudio(
  { channel = 'tayyb2-room-1', role = 'audience', muted = false, style, onJoined, onLeft, onSpeaking },
  ref
) {
  const { profile } = useApp();
  const [phase, setPhase] = useState('idle'); // idle | joining | joined | error
  const [error, setError] = useState('');
  const [remoteUids, setRemoteUids] = useState([]);
  const [speaking, setSpeaking] = useState([]);
  const [Agora, setAgora] = useState(null);
  const engineRef = useRef(null);
  const joinedRef = useRef(false);
  const channelRef = useRef(channel);
  channelRef.current = channel;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  // Lazy-load the native module so the app still runs in Expo Go
  // (where the module does not exist) with a clear message.
  useEffect(() => {
    let mounted = true;
    try {
      // eslint-disable-next-line global-require
      const mod = require('react-native-agora');
      if (mounted) setAgora(mod);
    } catch (e) {
      if (mounted) {
        setError(
          'Voice needs a dev build or APK — it does not work in Expo Go.'
        );
        setPhase('error');
      }
    }
    return () => {
      mounted = false;
    };
  }, []);

  const leave = useCallback(async () => {
    const engine = engineRef.current;
    if (engine && joinedRef.current) {
      try {
        await engine.leaveChannel();
      } catch (e) {
        // ignore — we are leaving anyway
      }
      joinedRef.current = false;
    }
    if (engine) {
      try {
        engine.release();
      } catch (e) {
        // ignore
      }
      engineRef.current = null;
    }
    if (onLeft) onLeft();
  }, [onLeft]);

  useEffect(() => () => {
    leave();
  }, [leave]);

  const join = useCallback(async () => {
    if (!Agora || AGORA_APP_ID_IS_PLACEHOLDER) return;
    if (joinedRef.current || phase === 'joining') return;
    setError('');
    setPhase('joining');
    let engine = engineRef.current;
    try {
      const uid = profile ? numericUid(profile.id) : Math.floor(Math.random() * 2000000000) + 1;
      const token = await fetchAgoraToken(
        channelRef.current,
        uid,
        role === 'broadcaster' ? 'broadcaster' : 'audience'
      );
      if (!engine) {
        engine = Agora.createAgoraRtcEngine();
        engineRef.current = engine;
        engine.initialize({
          appId: AGORA_APP_ID,
          channelProfile:
            Agora.ChannelProfileType.ChannelProfileCommunication,
        });
        engine.registerEventHandler({
          onJoinChannelSuccess: () => {
            joinedRef.current = true;
            setPhase('joined');
            if (onJoined) onJoined();
          },
          onUserJoined: (_connection, uid2) => {
            setRemoteUids((u) => (u.includes(uid2) ? u : [...u, uid2]));
          },
          onUserOffline: (_connection, uid2) => {
            setRemoteUids((u) => u.filter((x) => x !== uid2));
          },
          onAudioVolumeIndication: (_connection, speakers) => {
            const talking = (speakers || [])
              .filter((s) => (s.volume || 0) > 5)
              .map((s) => s.uid);
            setSpeaking(talking);
          },
          onError: (err, msg) => {
            setError(friendlyError(`${err} ${msg || ''}`));
            setPhase('error');
          },
          onLeaveChannel: () => {
            joinedRef.current = false;
            setRemoteUids([]);
            setSpeaking([]);
          },
        });
        // Voice-only: never enable video.
        engine.enableAudio();
        engine.enableAudioVolumeIndication(500, 3, true);
        if (role === 'broadcaster') {
          engine.setClientRole(
            Agora.ClientRoleType.ClientRoleBroadcaster
          );
        } else {
          engine.setClientRole(Agora.ClientRoleType.ClientRoleAudience);
        }
        if (mutedRef.current) {
          engine.muteLocalAudioStream(true);
        }
      }
      await engine.joinChannel(token, channelRef.current, uid, {
        clientRoleType:
          role === 'broadcaster'
            ? Agora.ClientRoleType.ClientRoleBroadcaster
            : Agora.ClientRoleType.ClientRoleAudience,
      });
    } catch (e) {
      setError(friendlyError(e));
      setPhase('error');
      try {
        if (engine) engine.release();
      } catch (_e) {
        // ignore
      }
      engineRef.current = null;
    }
  }, [Agora, role, profile, phase, onJoined]);

  // Tell the parent which uids are speaking (seat indicators).
  useEffect(() => {
    if (onSpeaking) onSpeaking(speaking);
  }, [speaking, onSpeaking]);

  // Auto-join once the native module is ready.
  const autoJoined = useRef(false);
  useEffect(() => {
    if (Agora && !AGORA_APP_ID_IS_PLACEHOLDER && !autoJoined.current) {
      autoJoined.current = true;
      join();
    }
  }, [Agora, join]);

  useImperativeHandle(ref, () => ({
    setMuted: (m) => {
      try {
        if (engineRef.current) engineRef.current.muteLocalAudioStream(m);
      } catch (e) {
        // ignore
      }
    },
    leave,
    retry: () => {
      setError('');
      setPhase('idle');
      autoJoined.current = true;
      join();
    },
  }));

  if (AGORA_APP_ID_IS_PLACEHOLDER) {
    return (
      <View style={[styles.box, style]}>
        <Text style={styles.emoji}>🎙️</Text>
        <Text style={styles.title}>Voice is not configured</Text>
        <Text style={styles.text}>
          The Agora App ID is missing. Add it in app.json → extra → AGORA_APP_ID.
        </Text>
      </View>
    );
  }

  if (phase === 'error') {
    return (
      <View style={[styles.box, style]}>
        <Text style={styles.emoji}>⚠️</Text>
        <Text style={styles.title}>Voice could not start</Text>
        <Text style={styles.text}>{error}</Text>
        <TouchableOpacity
          style={styles.btn}
          onPress={() => {
            setError('');
            setPhase('idle');
            autoJoined.current = true;
            join();
          }}
        >
          <Text style={styles.btnText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (phase === 'joining' || phase === 'idle' || !Agora) {
    return (
      <View style={[styles.box, style]}>
        <ActivityIndicator size="large" color={COLORS.gold} />
        <Text style={[styles.text, styles.waiting]}>
          {phase === 'joining' ? 'Connecting to voice…' : 'Starting voice…'}
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.box, style]}>
      <Text style={styles.emoji}>🎙️</Text>
      <Text style={styles.title}>
        {role === 'broadcaster' ? 'You are live on mic' : 'Listening live'}
      </Text>
      <Text style={styles.text}>
        Voice connected
        {remoteUids.length > 0 ? ` · ${remoteUids.length} speaking` : ' · waiting for speakers…'}
      </Text>
    </View>
  );
});

export default VoiceAudio;

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    backgroundColor: '#0b3d3a',
    borderRadius: 12,
    justifyContent: 'center',
    padding: 16,
  },
  btn: {
    backgroundColor: COLORS.purple,
    borderRadius: 20,
    marginTop: 14,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  btnText: { color: '#fff', fontWeight: 'bold' },
  emoji: { fontSize: 32, marginBottom: 6 },
  text: { color: '#d1d5db', fontSize: 13, lineHeight: 20, textAlign: 'center' },
  title: { color: '#fff', fontSize: 15, fontWeight: 'bold', marginBottom: 4, textAlign: 'center' },
  waiting: { marginTop: 10 },
});
