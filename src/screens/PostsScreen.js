// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Dynamic Posts (REAL).
// Featured Topics (hashtags) on top, then the feed: real rows from
// tayyb2_posts with author, likes and comments. Create a post with
// text + topic + cover emoji. Like toggles via the server RPC;
// comments insert real rows. Message button opens a DM thread.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, POST_COVERS, POST_TOPICS } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

export default function PostsScreen({ navigation }) {
  const { profile, showToast } = useApp();
  const [posts, setPosts] = useState([]);
  const [likes, setLikes] = useState({}); // post_id -> {count, liked}
  const [comments, setComments] = useState({}); // post_id -> [{...}]
  const [openComments, setOpenComments] = useState(null);
  const [draft, setDraft] = useState('');
  const [commentDraft, setCommentDraft] = useState('');
  const [topic, setTopic] = useState('Voice Room');
  const [cover, setCover] = useState('💬');
  const [composerOpen, setComposerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posting, setPosting] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('tayyb2_posts')
      .select('*, author:tayyb2_profiles!tayyb2_posts_user_id_fkey(id, display_name, avatar_color, vip_level, level)')
      .order('created_at', { ascending: false })
      .limit(50);
    if (!error && data) {
      setPosts(data);
      const ids = data.map((p) => p.id);
      if (ids.length > 0) {
        const [{ data: likeRows }, { data: commentRows }] = await Promise.all([
          supabase.from('tayyb2_post_likes').select('post_id, user_id').in('post_id', ids),
          supabase
            .from('tayyb2_post_comments')
            .select('*')
            .in('post_id', ids)
            .order('created_at', { ascending: true }),
        ]);
        const likeMap = {};
        (likeRows || []).forEach((r) => {
          if (!likeMap[r.post_id]) likeMap[r.post_id] = { count: 0, liked: false };
          likeMap[r.post_id].count += 1;
          if (profile && r.user_id === profile.id) likeMap[r.post_id].liked = true;
        });
        setLikes(likeMap);
        const commentMap = {};
        (commentRows || []).forEach((c) => {
          if (!commentMap[c.post_id]) commentMap[c.post_id] = [];
          commentMap[c.post_id].push(c);
        });
        setComments(commentMap);
      }
    }
    setLoading(false);
    setRefreshing(false);
  }, [profile]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const channel = supabase
      .channel('tayyb2-posts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'tayyb2_posts' },
        () => load()
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [load]);

  const createPost = async () => {
    const text = draft.trim();
    if (!text || !profile || posting) return;
    setPosting(true);
    const { error } = await supabase.rpc('tayyb2_create_post', {
      p_text: text,
      p_topic: topic,
      p_emoji: cover,
    });
    setPosting(false);
    if (error) {
      showToast('Could not post — please try again.');
      return;
    }
    setDraft('');
    setComposerOpen(false);
    showToast('Posted! 🎉');
    load();
  };

  const toggleLike = async (postId) => {
    const { data, error } = await supabase.rpc('tayyb2_toggle_post_like', {
      p_post_id: postId,
    });
    if (error) return;
    setLikes((m) => ({
      ...m,
      [postId]: { count: data.likes, liked: data.liked },
    }));
  };

  const sendComment = async (postId) => {
    const text = commentDraft.trim();
    if (!text || !profile) return;
    setCommentDraft('');
    const { error } = await supabase.rpc('tayyb2_comment_post', {
      p_post_id: postId,
      p_text: text,
    });
    if (error) {
      showToast('Comment failed — please try again.');
      return;
    }
    load();
  };

  const openDm = (author) => {
    if (!author || !profile || author.id === profile.id) return;
    navigation.navigate('MessagesTab', {
      openUser: {
        userId: author.id,
        name: author.display_name || 'Tayyb 2 User',
        color: author.avatar_color || COLORS.purple,
      },
    });
  };

  const renderPost = ({ item }) => {
    const a = item.author || {};
    const like = likes[item.id] || { count: 0, liked: false };
    const list = comments[item.id] || [];
    const isOpen = openComments === item.id;
    return (
      <View style={styles.card}>
        <View style={styles.head}>
          <View
            style={[styles.avatar, { backgroundColor: a.avatar_color || COLORS.purple }]}
          >
            <Text style={styles.avatarText}>
              {(a.display_name || 'T')[0].toUpperCase()}
            </Text>
          </View>
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.name} numberOfLines={1}>
              {a.display_name || 'Tayyb 2 User'}
              {(a.vip_level || 0) > 0 ? `  👑 VIP ${a.vip_level}` : ''}
            </Text>
            <Text style={styles.meta}>
              #{item.topic} · Lv{a.level || 1} ·{' '}
              {new Date(item.created_at).toLocaleDateString([], {
                day: 'numeric',
                month: 'short',
              })}
            </Text>
          </View>
          <Text style={styles.cover}>{item.cover_emoji}</Text>
        </View>
        <Text style={styles.text}>{item.text}</Text>
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.action}
            onPress={() => toggleLike(item.id)}
          >
            <Text style={[styles.actionText, like.liked && styles.actionOn]}>
              {like.liked ? '❤️' : '🤍'} {like.count}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.action}
            onPress={() => setOpenComments(isOpen ? null : item.id)}
          >
            <Text style={styles.actionText}>💬 {list.length}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => openDm(a)}>
            <Text style={styles.actionText}>✉️ Message</Text>
          </TouchableOpacity>
        </View>
        {isOpen ? (
          <View style={styles.comments}>
            {list.length === 0 ? (
              <Text style={styles.noComments}>No comments yet — be the first!</Text>
            ) : (
              list.map((c) => (
                <Text key={c.id} style={styles.comment}>
                  <Text style={styles.commentUser}>{c.user_name}: </Text>
                  {c.text}
                </Text>
              ))
            )}
            <View style={styles.commentRow}>
              <TextInput
                style={styles.commentInput}
                placeholder="Write a comment…"
                value={commentDraft}
                onChangeText={setCommentDraft}
                maxLength={300}
              />
              <TouchableOpacity
                style={styles.commentSend}
                onPress={() => sendComment(item.id)}
              >
                <Text style={styles.commentSendText}>Send</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.bg}>
      <View style={styles.header}>
        <Text style={styles.logo}>Posts</Text>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => setComposerOpen(!composerOpen)}
        >
          <Text style={styles.newBtnText}>
            {composerOpen ? '✕ Close' : '✏️ New Post'}
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.topicScroll}
        contentContainerStyle={styles.topicRow}
      >
        {POST_TOPICS.map((t) => (
          <View key={t} style={styles.topicChip}>
            <Text style={styles.topicText}>#{t}</Text>
          </View>
        ))}
      </ScrollView>

      {composerOpen ? (
        <View style={styles.composer}>
          <TextInput
            style={styles.composerInput}
            placeholder="Share something with the community…"
            value={draft}
            onChangeText={setDraft}
            multiline
            maxLength={500}
          />
          <View style={styles.composerRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {POST_COVERS.map((e) => (
                <TouchableOpacity
                  key={e}
                  style={[styles.coverPick, cover === e && styles.coverPickOn]}
                  onPress={() => setCover(e)}
                >
                  <Text style={styles.coverPickText}>{e}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
          <View style={styles.composerRow}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {POST_TOPICS.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[styles.topicPick, topic === t && styles.topicPickOn]}
                  onPress={() => setTopic(t)}
                >
                  <Text
                    style={[styles.topicPickText, topic === t && styles.topicPickTextOn]}
                  >
                    {t}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
            <TouchableOpacity
              style={styles.postBtn}
              onPress={createPost}
              disabled={posting || !draft.trim()}
            >
              <Text style={styles.postBtnText}>
                {posting ? 'Posting…' : 'Post'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.purple} />
          <Text style={styles.loadingText}>Loading posts…</Text>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(p) => p.id}
          renderItem={renderPost}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No posts yet</Text>
              <Text style={styles.emptyText}>
                Be the first to share something — tap "New Post" above.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  action: { marginRight: 18 },
  actionOn: { color: '#ef4444' },
  actionText: { color: COLORS.grey, fontWeight: 'bold' },
  actions: { flexDirection: 'row', marginTop: 10 },
  avatar: {
    alignItems: 'center',
    borderRadius: 20,
    height: 40,
    justifyContent: 'center',
    width: 40,
  },
  avatarText: { color: '#fff', fontSize: 17, fontWeight: 'bold' },
  bg: { backgroundColor: COLORS.lavender, flex: 1, paddingTop: 48 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginBottom: 12,
    padding: 14,
  },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  comment: { color: '#374151', fontSize: 13, marginTop: 6 },
  commentInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  commentRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  commentSend: {
    backgroundColor: COLORS.purple,
    borderRadius: 16,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  commentSendText: { color: '#fff', fontWeight: 'bold' },
  commentUser: { fontWeight: 'bold' },
  comments: { borderTopColor: '#f3f4f6', borderTopWidth: 1, marginTop: 10, paddingTop: 6 },
  composer: {
    backgroundColor: '#fff',
    borderRadius: 14,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
  },
  composerInput: {
    backgroundColor: '#f3f4f6',
    borderRadius: 10,
    minHeight: 64,
    padding: 10,
    textAlignVertical: 'top',
  },
  composerRow: { alignItems: 'center', flexDirection: 'row', marginTop: 10 },
  cover: { fontSize: 28 },
  coverPick: {
    backgroundColor: '#f3f4f6',
    borderRadius: 18,
    marginRight: 6,
    padding: 6,
  },
  coverPickOn: { backgroundColor: COLORS.gold },
  coverPickText: { fontSize: 18 },
  emptyText: { color: COLORS.grey, fontSize: 13, lineHeight: 19, textAlign: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', marginBottom: 6, textAlign: 'center' },
  emptyWrap: { alignItems: 'center', marginTop: 60, paddingHorizontal: 32 },
  head: { alignItems: 'center', flexDirection: 'row' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  list: { padding: 16 },
  loadingText: { color: COLORS.grey, marginTop: 10 },
  logo: { color: COLORS.purpleDark, fontSize: 26, fontWeight: 'bold' },
  meta: { color: COLORS.grey, fontSize: 11, marginTop: 2 },
  name: { fontSize: 15, fontWeight: 'bold' },
  newBtn: {
    backgroundColor: COLORS.purple,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  newBtnText: { color: '#fff', fontWeight: 'bold' },
  noComments: { color: COLORS.grey, fontSize: 12, marginTop: 6 },
  postBtn: {
    backgroundColor: COLORS.gold,
    borderRadius: 16,
    marginLeft: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  postBtnText: { color: '#111827', fontWeight: 'bold' },
  text: { color: '#111827', fontSize: 14, lineHeight: 20, marginTop: 10 },
  topicChip: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 16,
    borderWidth: 1,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  topicPick: {
    backgroundColor: '#f3f4f6',
    borderRadius: 14,
    marginRight: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  topicPickOn: { backgroundColor: COLORS.purple },
  topicPickText: { fontSize: 12, fontWeight: 'bold' },
  topicPickTextOn: { color: '#fff' },
  topicRow: { alignItems: 'center', paddingHorizontal: 16 },
  topicScroll: { flexGrow: 0, marginTop: 12 },
  topicText: { color: COLORS.goldDark, fontWeight: 'bold' },
});
