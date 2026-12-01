// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — gold banner carousel for Home (own design).
// Rotates between: the golden Tayyb 2 emblem banner, Top Room and
// Wealth — like the real app's rotating banner row, drawn with
// gradients + emoji (no copied images).
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { COLORS } from '../config';

const SLIDES = [
  {
    key: 'id',
    title: '👑  Tayyb 2',
    sub: 'Voice rooms • PK battles • CP • Family',
    colors: ['#b8860b', '#d4af37', '#8b6508'],
    big: '🪽',
  },
  {
    key: 'top',
    title: '⭐  Top Room',
    sub: 'The busiest voice rooms right now',
    colors: ['#006b57', '#009179', '#004d40'],
    big: '🏆',
  },
  {
    key: 'wealth',
    title: '💎  Wealth',
    sub: 'Top gifters climb the Wealth board',
    colors: ['#1d873b', '#34d399', '#065f46'],
    big: '💰',
  },
];

export default function BannerCarousel({ onPress }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % SLIDES.length), 4000);
    return () => clearInterval(t);
  }, []);

  const slide = SLIDES[idx];

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onPress && onPress(slide.key)}
    >
      <LinearGradient
        colors={slide.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.banner}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{slide.title}</Text>
          <Text style={styles.sub}>{slide.sub}</Text>
          <View style={styles.dots}>
            {SLIDES.map((s, i) => (
              <View
                key={s.key}
                style={[styles.dot, i === idx && styles.dotOn]}
              />
            ))}
          </View>
        </View>
        <Text style={styles.big}>{slide.big}</Text>
      </LinearGradient>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  banner: {
    alignItems: 'center',
    borderColor: COLORS.gold,
    borderRadius: 16,
    borderWidth: 2,
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    padding: 16,
  },
  big: { fontSize: 44 },
  dot: {
    backgroundColor: 'rgba(255,255,255,0.5)',
    borderRadius: 3,
    height: 6,
    marginRight: 4,
    width: 6,
  },
  dotOn: { backgroundColor: '#fff', width: 14 },
  dots: { flexDirection: 'row', marginTop: 10 },
  sub: { color: '#fef3c7', fontSize: 12, marginTop: 4 },
  title: { color: '#fff', fontSize: 20, fontWeight: 'bold' },
});
