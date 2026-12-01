// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — in-room face games panel (own games).
// Rock-Paper-Scissors + Dice Duel against the house bot (server-side
// randomness settles the bet through tayyb2_play_game) and a
// Truth-or-Dare prompt picker for the mic. Rewards are real coins.
// ─────────────────────────────────────────────────────────────────
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, GAME_BETS, TRUTH_PROMPTS } from '../config';
import { useApp } from '../store';

const RPS = [
  { move: 0, emoji: '✊', name: 'Rock' },
  { move: 1, emoji: '✋', name: 'Paper' },
  { move: 2, emoji: '✌️', name: 'Scissors' },
];

export default function RoomGames({ onClose }) {
  const { playGame, showToast } = useApp();
  const [game, setGame] = useState('rps');
  const [bet, setBet] = useState(10);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [prompt, setPrompt] = useState('');

  const playRps = async (move) => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    const res = await playGame('rps', bet, move);
    setBusy(false);
    if (res) {
      setResult({
        text:
          res.result === 'win'
            ? `🎉 You win! +${res.payout} coins`
            : res.result === 'draw'
              ? '🤝 Draw — bet refunded'
              : '😢 You lose — better luck next time',
        detail: `You ${RPS[res.user_move].emoji} vs Bot ${RPS[res.bot_move].emoji}`,
      });
    }
  };

  const playDice = async () => {
    if (busy) return;
    setBusy(true);
    setResult(null);
    const res = await playGame('dice', bet, null);
    setBusy(false);
    if (res) {
      setResult({
        text:
          res.result === 'win'
            ? `🎉 You win! +${res.payout} coins`
            : res.result === 'draw'
              ? '🤝 Draw — bet refunded'
              : '😢 You lose — better luck next time',
        detail: `You rolled ${res.user_move} 🎲 vs Bot ${res.bot_move} 🎲`,
      });
    }
  };

  const drawPrompt = () => {
    const p = TRUTH_PROMPTS[Math.floor(Math.random() * TRUTH_PROMPTS.length)];
    setPrompt(p);
    showToast('Truth or Dare — read it out on the mic!');
  };

  return (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Text style={styles.title}>🎮 Room Games</Text>
        <TouchableOpacity onPress={onClose}>
          <Text style={styles.close}>✕</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {[
          ['rps', '✊ RPS'],
          ['dice', '🎲 Dice'],
          ['truth', '🎭 Truth/Dare'],
        ].map(([id, label]) => (
          <TouchableOpacity
            key={id}
            style={[styles.tab, game === id && styles.tabOn]}
            onPress={() => {
              setGame(id);
              setResult(null);
            }}
          >
            <Text style={[styles.tabText, game === id && styles.tabTextOn]}>
              {label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {game !== 'truth' ? (
        <>
          <Text style={styles.label}>Bet (coins)</Text>
          <View style={styles.bets}>
            {GAME_BETS.map((b) => (
              <TouchableOpacity
                key={b}
                style={[styles.bet, bet === b && styles.betOn]}
                onPress={() => setBet(b)}
              >
                <Text style={[styles.betText, bet === b && styles.betTextOn]}>
                  {b} 🪙
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </>
      ) : null}

      {game === 'rps' ? (
        <View style={styles.moves}>
          {RPS.map((r) => (
            <TouchableOpacity
              key={r.move}
              style={styles.move}
              onPress={() => playRps(r.move)}
              disabled={busy}
            >
              <Text style={styles.moveEmoji}>{r.emoji}</Text>
              <Text style={styles.moveName}>{r.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {game === 'dice' ? (
        <TouchableOpacity
          style={styles.rollBtn}
          onPress={playDice}
          disabled={busy}
        >
          <Text style={styles.rollText}>
            {busy ? 'Rolling…' : '🎲 Roll the dice!'}
          </Text>
        </TouchableOpacity>
      ) : null}

      {game === 'truth' ? (
        <View>
          <TouchableOpacity style={styles.rollBtn} onPress={drawPrompt}>
            <Text style={styles.rollText}>🎭 Draw a Truth or Dare</Text>
          </TouchableOpacity>
          {prompt ? <Text style={styles.prompt}>{prompt}</Text> : null}
        </View>
      ) : null}

      {result ? (
        <View style={styles.result}>
          <Text style={styles.resultText}>{result.text}</Text>
          <Text style={styles.resultDetail}>{result.detail}</Text>
        </View>
      ) : null}
      {busy ? <Text style={styles.busy}>Playing…</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bet: {
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  betOn: { backgroundColor: COLORS.purple },
  betText: { fontWeight: 'bold' },
  betTextOn: { color: '#fff' },
  bets: { flexDirection: 'row', marginTop: 6 },
  busy: { color: COLORS.grey, marginTop: 10, textAlign: 'center' },
  close: { color: COLORS.grey, fontSize: 16, fontWeight: 'bold' },
  head: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: { color: COLORS.grey, fontSize: 12, marginTop: 12 },
  move: {
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    flex: 1,
    paddingVertical: 12,
  },
  moveEmoji: { fontSize: 32 },
  moveName: { fontSize: 12, fontWeight: 'bold', marginTop: 4 },
  moves: { flexDirection: 'row', gap: 8, marginTop: 12 },
  panel: {
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    marginHorizontal: 16,
    marginTop: 10,
    padding: 14,
  },
  prompt: {
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    color: '#78350f',
    fontSize: 14,
    lineHeight: 20,
    marginTop: 12,
    padding: 12,
  },
  result: { marginTop: 12 },
  resultDetail: { color: COLORS.grey, marginTop: 4, textAlign: 'center' },
  resultText: { fontSize: 16, fontWeight: 'bold', textAlign: 'center' },
  rollBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.gold,
    borderRadius: 20,
    marginTop: 12,
    paddingVertical: 12,
  },
  rollText: { color: '#111827', fontWeight: 'bold' },
  tab: {
    backgroundColor: '#f3f4f6',
    borderRadius: 16,
    marginRight: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  tabOn: { backgroundColor: COLORS.purple },
  tabText: { fontWeight: 'bold' },
  tabTextOn: { color: '#fff' },
  tabs: { flexDirection: 'row', marginTop: 12 },
  title: { fontSize: 16, fontWeight: 'bold' },
});
