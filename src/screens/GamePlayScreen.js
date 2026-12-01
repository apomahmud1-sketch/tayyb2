// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — Game Play (REAL).
// Rock-Paper-Scissors and Dice Duel settle through the server-side
// tayyb2_play_game RPC (server randomness, 2× payout on win).
// Ludo is a real 2-player race (you vs the bot) with 2 tokens each,
// captures and exact-finish rules; the winner gets a 20-coin bonus
// once per day through tayyb2_ludo_bonus (server-capped).
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { COLORS, GAME_BETS } from '../config';
import { useApp } from '../store';

const RPS = [
  { move: 0, emoji: '✊', name: 'Rock' },
  { move: 1, emoji: '✋', name: 'Paper' },
  { move: 2, emoji: '✌️', name: 'Scissors' },
];

const TRACK = 24;
const SAFE = [0, 6, 12, 18];
const START = { you: 0, bot: 12 };

function cellOf(who, progress) {
  if (progress < 0 || progress >= TRACK) return -1;
  return (START[who] + progress) % TRACK;
}

export default function GamePlayScreen({ route, navigation }) {
  const game = (route.params && route.params.game) || 'rps';
  const { playGame, claimLudoBonus, showToast } = useApp();
  const [bet, setBet] = useState(10);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);

  // Ludo state: progress per token (-1 base, 0..23 track, 24 finished)
  const [tokens, setTokens] = useState({ you: [-1, -1], bot: [-1, -1] });
  const [dice, setDice] = useState(null);
  const [turn, setTurn] = useState('you');
  const [ludoOver, setLudoOver] = useState(null);
  const [ludoLog, setLudoLog] = useState('Roll the dice to start!');
  const botTimer = useRef(null);

  useEffect(() => () => {
    if (botTimer.current) clearTimeout(botTimer.current);
  }, []);

  const title =
    game === 'rps'
      ? '✊ Rock Paper Scissors'
      : game === 'dice'
        ? '🎲 Dice Duel'
        : '🎲 Ludo';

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
              : '😢 You lose',
        detail: `You ${RPS[res.user_move].emoji} ${RPS[res.user_move].name}  vs  Bot ${RPS[res.bot_move].emoji} ${RPS[res.bot_move].name}`,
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
              : '😢 You lose',
        detail: `You rolled ${res.user_move} 🎲  vs  Bot ${res.bot_move} 🎲`,
      });
    }
  };

  // ── Ludo ──
  const movable = (who, d) => {
    const list = [];
    tokens[who].forEach((p, i) => {
      if (p === -1 && d === 6) list.push(i);
      else if (p >= 0 && p + d <= TRACK) list.push(i);
    });
    return list;
  };

  const applyMove = (who, tokenIdx, d, current) => {
    const next = { you: [...current.you], bot: [...current.bot] };
    let p = next[who][tokenIdx];
    p = p === -1 ? 0 : p + d;
    const myCell = cellOf(who, p);
    // Capture: land on an opponent token on a non-safe cell.
    const opp = who === 'you' ? 'bot' : 'you';
    next[opp] = next[opp].map((op) => {
      if (op >= 0 && op < TRACK && cellOf(opp, op) === myCell && !SAFE.includes(myCell)) {
        return -1;
      }
      return op;
    });
    next[who][tokenIdx] = p;
    return next;
  };

  const checkWin = (next) => {
    if (next.you.every((p) => p === TRACK)) return 'you';
    if (next.bot.every((p) => p === TRACK)) return 'bot';
    return null;
  };

  const botMove = (current, d) => {
    const options = movable('bot', d);
    // Bot prefers: finish a token, then capture, then move the furthest.
    let pick = options[0];
    if (pick == null) return current;
    let best = -1;
    options.forEach((i) => {
      const p = current.bot[i];
      const np = p === -1 ? 0 : p + d;
      let score = np;
      if (np === TRACK) score += 100;
      const cell = cellOf('bot', np);
      if (!SAFE.includes(cell)) {
        current.you.forEach((yp) => {
          if (yp >= 0 && yp < TRACK && cellOf('you', yp) === cell) score += 50;
        });
      }
      if (score > best) {
        best = score;
        pick = i;
      }
    });
    return applyMove('bot', pick, d, current);
  };

  const finishLudo = async (winner) => {
    setLudoOver(winner);
    if (winner === 'you') {
      setLudoLog('🏆 You won the Ludo match!');
      const res = await claimLudoBonus();
      if (res && res.awarded) {
        showToast('Ludo win! +20 coins 🎉');
      }
    } else {
      setLudoLog('😢 Bot won — try again!');
    }
  };

  const rollLudo = () => {
    if (busy || turn !== 'you' || ludoOver) return;
    const d = 1 + Math.floor(Math.random() * 6);
    setDice(d);
    const options = movable('you', d);
    if (options.length === 0) {
      setLudoLog(`You rolled ${d} — no move possible. Bot's turn.`);
      setTurn('bot');
      scheduleBot();
      return;
    }
    if (options.length === 1) {
      doYourMove(options[0], d);
    } else {
      setLudoLog(`You rolled ${d} — tap one of your 🟢 tokens to move it.`);
      setDice(d);
    }
  };

  const doYourMove = (tokenIdx, d) => {
    const next = applyMove('you', tokenIdx, d, tokens);
    setTokens(next);
    const winner = checkWin(next);
    if (winner) {
      finishLudo(winner);
      return;
    }
    if (d === 6) {
      setLudoLog(`You rolled a 6 — roll again!`);
      setTurn('you');
    } else {
      setLudoLog(`You moved. Bot's turn…`);
      setTurn('bot');
      scheduleBot();
    }
  };

  const scheduleBot = () => {
    botTimer.current = setTimeout(() => {
      setTokens((current) => {
        const d = 1 + Math.floor(Math.random() * 6);
        setDice(d);
        const options = movable('bot', d);
        if (options.length === 0) {
          setLudoLog(`Bot rolled ${d} — no move. Your turn!`);
          setTurn('you');
          return current;
        }
        const next = botMove(current, d);
        const winner = checkWin(next);
        if (winner) {
          finishLudo(winner);
        } else if (d === 6) {
          setLudoLog(`Bot rolled a 6 — bot rolls again…`);
          botTimer.current = setTimeout(() => {
            setTokens((c2) => {
              const d2 = 1 + Math.floor(Math.random() * 6);
              setDice(d2);
              const n2 = botMove(c2, d2);
              const w2 = checkWin(n2);
              if (w2) finishLudo(w2);
              else {
                setLudoLog(`Bot moved. Your turn!`);
                setTurn('you');
              }
              return n2;
            });
          }, 900);
        } else {
          setLudoLog(`Bot rolled ${d} and moved. Your turn!`);
          setTurn('you');
        }
        return next;
      });
    }, 900);
  };

  const resetLudo = () => {
    setTokens({ you: [-1, -1], bot: [-1, -1] });
    setDice(null);
    setTurn('you');
    setLudoOver(null);
    setLudoLog('Roll the dice to start!');
  };

  const renderCell = (cell) => {
    const occupants = [];
    ['you', 'bot'].forEach((who) => {
      tokens[who].forEach((p, i) => {
        if (p >= 0 && p < TRACK && cellOf(who, p) === cell) {
          occupants.push(who === 'you' ? '🟢' : '🟡');
        }
      });
    });
    const isSafe = SAFE.includes(cell);
    return (
      <View
        key={cell}
        style={[styles.cell, isSafe && styles.safeCell]}
      >
        <Text style={styles.cellText}>{occupants.join('')}</Text>
      </View>
    );
  };

  const yourMovable =
    game === 'ludo' && turn === 'you' && dice != null && !ludoOver
      ? movable('you', dice)
      : [];

  return (
    <View style={styles.bg}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.logo}>{title}</Text>
        <View style={{ width: 48 }} />
      </View>

      {game !== 'ludo' ? (
        <>
          <Text style={styles.label}>Bet (coins) — win pays 2×</Text>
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
          ) : (
            <TouchableOpacity
              style={styles.rollBtn}
              onPress={playDice}
              disabled={busy}
            >
              <Text style={styles.rollText}>
                {busy ? 'Rolling…' : '🎲 Roll the dice!'}
              </Text>
            </TouchableOpacity>
          )}
          {busy ? (
            <ActivityIndicator style={{ marginTop: 20 }} color={COLORS.purple} />
          ) : null}
          {result ? (
            <View style={styles.result}>
              <Text style={styles.resultText}>{result.text}</Text>
              <Text style={styles.resultDetail}>{result.detail}</Text>
            </View>
          ) : null}
          <Text style={styles.hint}>
            {game === 'rps'
              ? 'Rock beats Scissors, Scissors beats Paper, Paper beats Rock. The bot move is drawn on the server — fair for everyone.'
              : 'Higher roll wins. Draw refunds your bet. The dice are rolled on the server.'}
          </Text>
        </>
      ) : (
        <>
          <View style={styles.ludoTop}>
            <Text style={styles.ludoScore}>🟢 You</Text>
            <Text style={styles.ludoVs}>VS</Text>
            <Text style={styles.ludoScore}>🟡 Bot</Text>
          </View>
          <Text style={styles.log}>{ludoLog}</Text>
          <View style={styles.board}>
            {Array.from({ length: TRACK }, (_, i) => renderCell(i))}
          </View>
          <View style={styles.baseRow}>
            <View style={styles.base}>
              <Text style={styles.baseTitle}>🟢 Your tokens</Text>
              <Text style={styles.baseText}>
                {tokens.you.map((p) => (p === -1 ? '🏠' : p === TRACK ? '🏁' : `•${p + 1}`)).join('  ')}
              </Text>
            </View>
            <View style={styles.base}>
              <Text style={styles.baseTitle}>🟡 Bot tokens</Text>
              <Text style={styles.baseText}>
                {tokens.bot.map((p) => (p === -1 ? '🏠' : p === TRACK ? '🏁' : `•${p + 1}`)).join('  ')}
              </Text>
            </View>
          </View>
          {ludoOver ? (
            <View>
              <Text style={styles.resultText}>
                {ludoOver === 'you' ? '🏆 You won!' : '😢 Bot won'}
              </Text>
              <TouchableOpacity style={styles.rollBtn} onPress={resetLudo}>
                <Text style={styles.rollText}>🔄 Play again</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.rollBtn, turn !== 'you' && styles.rollBtnOff]}
              onPress={rollLudo}
              disabled={turn !== 'you' || busy}
            >
              <Text style={styles.rollText}>
                {dice ? `🎲 Rolled ${dice} — ` : '🎲 '}
                {turn === 'you'
                  ? yourMovable.length > 1
                    ? 'tap a 🟢 token to move'
                    : 'Roll the dice!'
                  : 'Bot is playing…'}
              </Text>
            </TouchableOpacity>
          )}
          {yourMovable.length > 1 ? (
            <View style={styles.tokenRow}>
              {yourMovable.map((i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.tokenBtn}
                  onPress={() => doYourMove(i, dice)}
                >
                  <Text style={styles.tokenBtnText}>
                    Move token {i + 1} (at {tokens.you[i] === -1 ? 'base' : `cell ${tokens.you[i] + 1}`})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
          <Text style={styles.hint}>
            Roll a 6 to bring a token out. Land on the bot to send it home.
            First to bring both tokens home wins (+20 coin bonus once a day).
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  back: { color: COLORS.purple, fontWeight: 'bold', width: 48 },
  base: {
    backgroundColor: '#fff',
    borderRadius: 10,
    flex: 1,
    padding: 10,
  },
  baseRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  baseText: { fontSize: 16, marginTop: 4 },
  baseTitle: { fontWeight: 'bold' },
  bet: {
    backgroundColor: '#fff',
    borderRadius: 16,
    marginRight: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  betOn: { backgroundColor: COLORS.purple },
  betText: { fontWeight: 'bold' },
  betTextOn: { color: '#fff' },
  bets: { flexDirection: 'row', marginTop: 8 },
  bg: { backgroundColor: COLORS.lavender, flex: 1, padding: 16, paddingTop: 48 },
  board: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'center',
    marginTop: 14,
  },
  cell: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: COLORS.lightGrey,
    borderRadius: 8,
    borderWidth: 1,
    height: 46,
    justifyContent: 'center',
    width: '15%',
  },
  cellText: { fontSize: 14 },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  hint: {
    color: COLORS.grey,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 16,
    textAlign: 'center',
  },
  label: { color: COLORS.grey, fontSize: 12, marginTop: 18 },
  log: { fontSize: 14, fontWeight: 'bold', marginTop: 10, textAlign: 'center' },
  logo: { color: COLORS.purpleDark, fontSize: 19, fontWeight: 'bold' },
  ludoScore: { fontSize: 16, fontWeight: 'bold' },
  ludoTop: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
  },
  ludoVs: { color: COLORS.goldDark, fontSize: 16, fontWeight: 'bold' },
  move: {
    alignItems: 'center',
    backgroundColor: '#fff',
    borderColor: COLORS.gold,
    borderRadius: 14,
    borderWidth: 2,
    flex: 1,
    paddingVertical: 18,
  },
  moveEmoji: { fontSize: 40 },
  moveName: { fontWeight: 'bold', marginTop: 6 },
  moves: { flexDirection: 'row', gap: 10, marginTop: 20 },
  result: { marginTop: 20 },
  resultDetail: { color: COLORS.grey, marginTop: 6, textAlign: 'center' },
  resultText: { fontSize: 18, fontWeight: 'bold', textAlign: 'center' },
  rollBtn: {
    alignItems: 'center',
    backgroundColor: COLORS.gold,
    borderRadius: 22,
    marginTop: 20,
    paddingVertical: 14,
  },
  rollBtnOff: { backgroundColor: '#d1d5db' },
  rollText: { color: '#111827', fontWeight: 'bold' },
  safeCell: { backgroundColor: '#fef3c7' },
  tokenBtn: {
    backgroundColor: COLORS.purple,
    borderRadius: 16,
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  tokenBtnText: { color: '#fff', fontWeight: 'bold' },
  tokenRow: { alignItems: 'center' },
});
