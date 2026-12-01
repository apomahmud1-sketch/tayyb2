// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — full-screen gift animation overlay (own animation).
// When a gift lands in a room, coins burst across the screen with a
// glowing gold frame and a floating "+coins" banner — celebratory
// like the real app, built only from Animated + emoji (no copied
// assets). Auto-dismisses after ~3.5s.
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../config';

const COINS = ['🪙', '✨', '💰', '🪙', '✨', '💎', '🪙', '✨', '💰', '🪙', '✨', '💎'];

export default function GiftAnimation({ gift, fromName, visible, onDone }) {
  const fade = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.5)).current;
  const rise = useRef(new Animated.Value(0)).current;

  const coins = useMemo(
    () =>
      COINS.map((c, i) => ({
        c,
        left: 8 + ((i * 37) % 84),
        delay: (i % 4) * 120,
        size: 22 + ((i * 7) % 18),
      })),
    []
  );

  useEffect(() => {
    if (!visible) return undefined;
    fade.setValue(0);
    scale.setValue(0.5);
    rise.setValue(0);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 300, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, friction: 5, useNativeDriver: true }),
      Animated.timing(rise, { toValue: 1, duration: 3200, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => {
      if (onDone) onDone();
    }, 3500);
    return () => clearTimeout(t);
  }, [visible, gift, fade, scale, rise, onDone]);

  if (!visible || !gift) return null;

  const riseY = rise.interpolate({ inputRange: [0, 1], outputRange: [40, -260] });

  return (
    <View style={styles.wrap} pointerEvents="none">
      <Animated.View style={[styles.frame, { opacity: fade }]}>
        <Animated.Text style={[styles.big, { transform: [{ scale }] }]}>
          {gift.emoji}
        </Animated.Text>
        <Text style={styles.name}>{gift.name}</Text>
        {fromName ? <Text style={styles.from}>from {fromName}</Text> : null}
        <Animated.Text style={[styles.coins, { transform: [{ translateY: riseY }] }]}>
          +{gift.price} 🪙
        </Animated.Text>
      </Animated.View>
      {coins.map((coin, i) => (
        <Animated.Text
          key={i}
          style={[
            styles.coin,
            {
              left: `${coin.left}%`,
              fontSize: coin.size,
              opacity: fade,
              transform: [{ translateY: rise }],
            },
          ]}
        >
          {coin.c}
        </Animated.Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  big: { fontSize: 96, textAlign: 'center' },
  coin: { position: 'absolute', top: '62%' },
  coins: {
    color: COLORS.gold,
    fontSize: 30,
    fontWeight: 'bold',
    marginTop: 8,
    textAlign: 'center',
    textShadowColor: '#000',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 4,
  },
  frame: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderColor: COLORS.gold,
    borderRadius: 24,
    borderWidth: 3,
    marginHorizontal: 48,
    paddingVertical: 24,
  },
  from: { color: '#fde68a', fontSize: 13, marginTop: 2 },
  name: { color: '#fff', fontSize: 20, fontWeight: 'bold', marginTop: 6 },
  wrap: {
    alignItems: 'center',
    bottom: 0,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0,
    zIndex: 50,
  },
});
