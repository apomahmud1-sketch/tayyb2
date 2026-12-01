// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Game Center (REAL).
// Games hub like the real app: Ludo, Rock-Paper-Scissors, Dice Duel
// are playable; Carrom, Lucky77, Poker and Slot show an honest
// "coming soon". Player counts are real 24h plays from
// tayyb2_game_plays — never faked.
// ─────────────────────────────────────────────────────────────────
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, GAMES } from '../config';
import { supabase } from '../supabase/client';
import { useApp } from '../store';

const PLAYABLE = ['ludo', 'rps', 'dice'];

export default function GameCenterScreen({ navigation }) {
  const { showToast } = useApp();
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    const { data } = await supabase
      .from('tayyb2_game_plays')
      .select('game, user_id')
      .gte('created_at', since);
    const map = {};
    const seen = {};
    (data || []).forEach((r) => {
      if (!seen[r.game]) seen[r.game] = new Set();
      seen[r.game].add(r.user_id);
    });
    Object.keys(seen).forEach((g) => {
      map[g] = seen[g].size;
    });
    setCounts(map);
    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openGame = (game) => {
    if (PLAYABLE.includes(game.id)) {
      navigation.navigate('GamePlay', { game: game.id });
    } else {
      showToast(`${game.name} is coming soon — Ludo, RPS and Dice are live now.`);
    }
  };

  const renderGame = ({ item }) => {
    const playable = PLAYABLE.includes(item.id);
    const players = counts[item.id] || 0;
    return (
      <TouchableOpacity style={styles.card} onPress={() => openGame(item)}>
        <View style={styles.emojiWrap}>
          <Text style={styles.emoji}>{item.emoji}</Text>
          {item.tag === 'HOT' ? (
            <Text style={styles.hot}>HOT</Text>
          ) : item.tag === 'NEW' ? (
            <Text style={styles.new}>NEW</Text>
          ) : (
            <Text style={styles.soon}>SOON</Text>
          )}
        </View>
        <Text style={styles.name}>{item.name}</Text>
        <Text style={styles.desc} numberOfLines={2}>
          {item.desc}
        </Text>
        <Text style={styles.players}>
          {players > 0
            ? `👥 ${players} player${players === 1 ? '' : 's'} today`
            : playable
              ? '👥 Be the first to play today'
              : '👥 Coming soon'}
        </Text>
        <View style={[styles.playBtn, !playable && styles.playBtnOff]}>
          <Text style={[styles.playBtnText, !playable && styles.playBtnTextOff]}>
            {playable ? '▶ Play' : 'Coming soon'}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.bg}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>🎮 Game Center</Text>
        <View style={{ width: 48 }} />
      </View>
      <Text style={styles.sub}>
        Play for coins — RPS and Dice pay 2× your bet, Ludo winners get a
        daily 20-coin bonus.
      </Text>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.purple} />
          <Text style={styles.loadingText}>Loading games…</Text>
        </View>
      ) : (
        <FlatList
          data={GAMES}
          keyExtractor={(g) => g.id}
          renderItem={renderGame}
          numColumns={2}
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.row}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { color: COLORS.purple, fontWeight: 'bold', width: 48 },
  bg: { backgroundColor: COLORS.lavender, flex: 1, paddingTop: 48 },
  card: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 1,
    flex: 1,
    marginBottom: 12,
    padding: 14,
  },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  desc: { color: COLORS.grey, fontSize: 12, lineHeight: 16, marginTop: 6 },
  emoji: { fontSize: 40 },
  emojiWrap: { alignItems: 'center', position: 'relative' },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  hot: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  list: { padding: 16 },
  loadingText: { color: COLORS.grey, marginTop: 10 },
  logo: { color: COLORS.purpleDark, fontSize: 22, fontWeight: 'bold' },
  name: { fontSize: 16, fontWeight: 'bold', marginTop: 10, textAlign: 'center' },
  new: {
    backgroundColor: COLORS.green,
    borderRadius: 8,
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  playBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.purple,
    borderRadius: 18,
    marginTop: 10,
    paddingVertical: 9,
  },
  playBtnOff: { backgroundColor: '#e5e7eb' },
  playBtnText: { color: '#fff', fontWeight: 'bold' },
  playBtnTextOff: { color: COLORS.grey },
  players: { color: COLORS.grey, fontSize: 11, marginTop: 6, textAlign: 'center' },
  row: { gap: 12 },
  soon: {
    backgroundColor: '#9ca3af',
    borderRadius: 8,
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    paddingHorizontal: 6,
    paddingVertical: 2,
    position: 'absolute',
    right: 0,
    top: 0,
  },
  sub: { color: COLORS.grey, fontSize: 12, lineHeight: 17, paddingHorizontal: 16, paddingTop: 10 },
});
