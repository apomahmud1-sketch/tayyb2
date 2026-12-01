// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Messages (REAL).
// Conversations are real tayyb2_messages rows. The list shows one
// row per person you have exchanged messages with, with the latest
// message and time. Opening a thread loads the real history; sending
// inserts a real row. With no messages, the screen says so honestly.
// (There is no 1-to-1 call screen in Tayyb 2 — and no call summary
// anywhere. If calls are added later, the incoming-call screen must
// show only photo + name + Decline / Accept.)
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
import { COLORS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

function timeAgo(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

export default function MessagesScreen({ route }) {
  const { profile, showToast } = useApp();
  const [threads, setThreads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(null); // { userId, name, color }
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [notices, setNotices] = useState([]);

  // Open a thread directly (e.g. from a post's Message button).
  useEffect(() => {
    const openUser = route && route.params && route.params.openUser;
    if (openUser) {
      setOpen({
        userId: openUser.id,
        name: openUser.name || 'Tayyb 2 User',
        color: openUser.color || '#7c3aed',
      });
    }
  }, [route]);

  const loadThreads = useCallback(async () => {
    if (!profile) return;
    const { data, error } = await supabase
      .from('tayyb2_messages')
      .select('*')
      .or(`from_id.eq.${profile.id},to_id.eq.${profile.id}`)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) {
      setLoading(false);
      return;
    }
    const byOther = new Map();
    (data || []).forEach((m) => {
      const otherId = m.from_id === profile.id ? m.to_id : m.from_id;
      if (!byOther.has(otherId)) byOther.set(otherId, m);
    });
    const otherIds = Array.from(byOther.keys());
    let profilesById = {};
    if (otherIds.length > 0) {
      const { data: profs } = await supabase
        .from('tayyb2_profiles')
        .select('id,display_name,avatar_color')
        .in('id', otherIds);
      (profs || []).forEach((p) => {
        profilesById[p.id] = p;
      });
    }
    setThreads(
      otherIds.map((id) => ({
        userId: id,
        name: (profilesById[id] && profilesById[id].display_name) || 'Tayyb 2 User',
        color: (profilesById[id] && profilesById[id].avatar_color) || '#7c3aed',
        last: byOther.get(id),
      }))
    );
    setLoading(false);
  }, [profile]);

  const loadNotices = useCallback(async () => {
    const { data } = await supabase
      .from('tayyb2_notices')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(5);
    if (data) setNotices(data);
  }, []);

  useEffect(() => {
    loadThreads();
    loadNotices();
    const poll = setInterval(loadThreads, 8000);
    return () => clearInterval(poll);
  }, [loadThreads, loadNotices]);

  const loadThread = useCallback(async () => {
    if (!profile || !open) return;
    const { data } = await supabase
      .from('tayyb2_messages')
      .select('*')
      .or(
        `and(from_id.eq.${profile.id},to_id.eq.${open.userId}),and(from_id.eq.${open.userId},to_id.eq.${profile.id})`
      )
      .order('created_at', { ascending: true })
      .limit(200);
    if (data) setMessages(data);
  }, [profile, open]);

  useEffect(() => {
    if (!open) return undefined;
    loadThread();
    const poll = setInterval(loadThread, 5000);
    return () => clearInterval(poll);
  }, [open, loadThread]);

  const send = async () => {
    const text = draft.trim();
    if (!text || !profile || !open || sending) return;
    setSending(true);
    setDraft('');
    const { error } = await supabase.from('tayyb2_messages').insert({
      from_id: profile.id,
      to_id: open.userId,
      text: text.slice(0, 500),
    });
    setSending(false);
    if (error) {
      showToast('Message failed to send — please try again.');
      setDraft(text);
    } else {
      loadThread();
      loadThreads();
    }
  };

  if (open) {
    return (
      <View style={styles.bg}>
        <TouchableOpacity onPress={() => { setOpen(null); setMessages([]); loadThreads(); }}>
          <Text style={styles.back}>← {open.name}</Text>
        </TouchableOpacity>
        <FlatList
          data={messages}
          keyExtractor={(m) => m.id}
          ListEmptyComponent={
            <Text style={styles.empty}>No messages yet — say hello!</Text>
          }
          renderItem={({ item }) => (
            <View
              style={[
                styles.bubble,
                item.from_id === profile.id ? styles.bubbleMine : styles.bubbleTheirs,
              ]}
            >
              <Text
                style={
                  item.from_id === profile.id ? styles.bubbleTextMine : styles.bubbleTextTheirs
                }
              >
                {item.text}
              </Text>
            </View>
          )}
        />
        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Write a message…"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={send}
            maxLength={500}
          />
          <TouchableOpacity style={styles.send} onPress={send} disabled={sending}>
            <Text style={styles.sendText}>Send</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={COLORS.purple} />
        <Text style={styles.loadingText}>Loading messages…</Text>
      </View>
    );
  }

  return (
    <View style={styles.bg}>
      <Text style={styles.title}>Messages 💬</Text>
      {notices.length > 0 ? (
        <View style={styles.noticeBox}>
          <Text style={styles.noticeTitle}>📢 Notices</Text>
          {notices.map((n) => (
            <View key={n.id} style={styles.noticeRow}>
              <Text style={styles.noticeIcon}>{n.kind === 'reward' ? '🎁' : '📣'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.noticeName}>
                  {n.kind === 'reward' ? 'Reward Assistant' : n.title || 'Notice'}
                </Text>
                <Text style={styles.noticeText} numberOfLines={2}>
                  {n.body}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <FlatList
        data={threads}
        keyExtractor={(t) => t.userId}
        ListEmptyComponent={
          <Text style={styles.empty}>
            No chats yet. When someone messages you, it will appear here.
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => setOpen(item)}
          >
            <View style={[styles.avatar, { backgroundColor: item.color }]}>
              <Text style={styles.avatarText}>
                {(item.name || 'M')[0].toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item.name}</Text>
              <Text style={styles.text} numberOfLines={1}>
                {item.last ? item.last.text : ''}
              </Text>
            </View>
            <Text style={styles.time}>
              {item.last ? timeAgo(item.last.created_at) : ''}
            </Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    borderRadius: 24,
    height: 48,
    justifyContent: 'center',
    marginRight: 12,
    width: 48,
  },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
  back: { color: COLORS.purple, fontSize: 17, fontWeight: 'bold', marginBottom: 12 },
  bg: { backgroundColor: '#fff', flex: 1, padding: 20, paddingTop: 60 },
  bubble: { borderRadius: 14, marginTop: 8, maxWidth: '80%', padding: 10 },
  bubbleMine: { alignSelf: 'flex-end', backgroundColor: '#ede9fe' },
  bubbleTextMine: { color: '#111827' },
  bubbleTextTheirs: { color: '#111827' },
  bubbleTheirs: { alignSelf: 'flex-start', backgroundColor: '#f3f4f6' },
  center: { alignItems: 'center', backgroundColor: '#fff', flex: 1, justifyContent: 'center' },
  empty: { color: COLORS.grey, marginTop: 40, textAlign: 'center' },
  input: {
    backgroundColor: '#f3f4f6',
    borderRadius: 20,
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  inputRow: { flexDirection: 'row', gap: 8 },
  loadingText: { color: COLORS.grey, marginTop: 10 },
  name: { fontWeight: 'bold' },
  noticeBox: {
    backgroundColor: '#fffbeb',
    borderColor: COLORS.gold,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 10,
    padding: 12,
  },
  noticeIcon: { fontSize: 18, marginRight: 8 },
  noticeName: { fontWeight: 'bold' },
  noticeRow: { flexDirection: 'row', marginTop: 8 },
  noticeText: { color: COLORS.grey, fontSize: 12, marginTop: 2 },
  noticeTitle: { fontSize: 15, fontWeight: 'bold' },
  row: {
    alignItems: 'center',
    borderBottomColor: '#f3f4f6',
    borderBottomWidth: 1,
    flexDirection: 'row',
    paddingVertical: 12,
  },
  send: {
    backgroundColor: COLORS.purple,
    borderRadius: 20,
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  sendText: { color: '#fff', fontWeight: 'bold' },
  text: { color: COLORS.grey, marginTop: 2 },
  time: { color: COLORS.grey, fontSize: 11 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 12 },
});
