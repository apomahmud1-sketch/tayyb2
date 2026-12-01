// ─────────────────────────────────────────────────────────────────
// Tayyb 2 — app-wide constants.
// AGORA_APP_ID comes from app.json > extra.AGORA_APP_ID (the Livo
// Agora project, shared with Tayyb 2). Live video tokens come from the
// token server — the app never ships a certificate.
// GIFTS below is the FALLBACK catalogue: the app loads the real
// catalogue from the tayyb2_gifts table and only uses this list if
// the backend cannot be reached.
// ─────────────────────────────────────────────────────────────────
import Constants from 'expo-constants';

export const AGORA_APP_ID =
  (Constants.expoConfig && Constants.expoConfig.extra && Constants.expoConfig.extra.AGORA_APP_ID) ||
  process.env.EXPO_PUBLIC_AGORA_APP_ID ||
  'YOUR_AGORA_APP_ID_HERE';

export const AGORA_APP_ID_IS_PLACEHOLDER =
  !AGORA_APP_ID || AGORA_APP_ID === 'YOUR_AGORA_APP_ID_HERE';

// Token server (shared with Livo — same Agora project).
export const TOKEN_SERVER_URL =
  process.env.EXPO_PUBLIC_TOKEN_SERVER_URL ||
  'https://livo-token-server.onrender.com';

// 1 gift coin = 1 diamond for the host.
export const COIN_TO_DIAMOND_RATE = 1;

// Tayyb 2 has no 1-to-1 video calls (voice rooms only), so there are
// no Match price caps. VIP levels run 1–15 (see vipColor above).

export const COLORS = {
  // Tayyb 2 theme — emerald green + gold (own design, inspired by the
  // green+gold voice-room look; no Tayyb assets or branding copied).
  // The old Tayyb 2 key names are kept so existing screens restyle
  // automatically: purple = emerald, pink = gold.
  goldTop: '#eafaf3',
  goldMid: '#d6f3e6',
  goldBottom: '#bde8d6',
  purple: '#009179',
  purpleDark: '#006b57',
  pink: '#d4af37',
  pinkLight: '#f0d878',
  teal: '#0b3d3a',
  gold: '#d4af37',
  goldDark: '#b8860b',
  emerald: '#009179',
  emeraldDark: '#006b57',
  leaf: '#1d873b',
  lightGreen: '#a1ee88',
  mint: '#eafaf3',
  white: '#ffffff',
  dark: '#111827',
  grey: '#6b7280',
  lightGrey: '#e5e7eb',
  lavender: '#eafaf3',
  green: '#1d873b',
  red: '#ef4444',
  amber: '#d97706',
};

// VIP level → frame/border colour (own design, gold grows with level).
export function vipColor(vipLevel) {
  const v = Number(vipLevel) || 0;
  if (v >= 11) return '#b8860b'; // deep gold
  if (v >= 6) return '#d4af37'; // gold
  if (v >= 1) return '#1d873b'; // leaf green
  return '#9ca3af'; // no VIP
}

export const AVATAR_COLORS = [
  '#f472b6',
  '#a78bfa',
  '#60a5fa',
  '#fbbf24',
  '#34d399',
  '#fb7185',
  '#7c3aed',
  '#ec4899',
];

export const GIFTS = [
  { id: 'rose', name: 'Rose', emoji: '🌹', price: 10 },
  { id: 'heart', name: 'Heart', emoji: '❤️', price: 20 },
  { id: 'teddy', name: 'Teddy', emoji: '🧸', price: 99 },
  { id: 'crown', name: 'Crown', emoji: '👑', price: 499 },
  { id: 'ring', name: 'Diamond Ring', emoji: '💍', price: 999 },
  { id: 'car', name: 'Sports Car', emoji: '🏎️', price: 2999 },
  { id: 'rocket', name: 'Rocket', emoji: '🚀', price: 4999 },
  { id: 'castle', name: 'Castle', emoji: '🏰', price: 9999 },
];

export const RECHARGE_PACKS = [
  { coins: 100, price: '$0.99' },
  { coins: 500, price: '$4.99' },
  { coins: 1000, price: '$9.99' },
  { coins: 5000, price: '$49.99' },
];

export const WITHDRAW_METHODS = ['bKash', 'Nagad', 'Bank', 'USDT'];

export const LANGUAGES = ['English', 'Bengali'];

// Country → flag emoji (room cards + country chips, like the real app).
export const COUNTRY_FLAGS = {
  UAE: '🇦🇪',
  Jordan: '🇯🇴',
  Bahrain: '🇧🇭',
  Bangladesh: '🇧🇩',
  India: '🇮🇳',
  Pakistan: '🇵🇰',
  Turkey: '🇹🇷',
  Malaysia: '🇲🇾',
  Morocco: '🇲🇦',
  Egypt: '🇪🇬',
  Yemen: '🇾🇪',
  Saudi: '🇸🇦',
};
export const COUNTRY_CHIPS = [
  'Popular',
  'UAE',
  'Jordan',
  'Bahrain',
  'Bangladesh',
  'India',
  'Pakistan',
];

export const POST_TOPICS = [
  'Voice Room',
  'PK Battle',
  'CP Love',
  'Music',
  'Games',
  'Daily Life',
];

export const POST_COVERS = ['💬', '🎤', '❤️', '🎵', '🎮', '🌹', '👑', '🎉'];

// Game Center catalogue (own games; player counts are real 24h plays).
export const GAMES = [
  { id: 'ludo', name: 'Ludo', emoji: '🎲', tag: 'HOT', desc: 'Classic board race — you vs the house bot.' },
  { id: 'rps', name: 'Rock Paper Scissors', emoji: '✊', tag: 'NEW', desc: 'Best of luck — win 2× your bet.' },
  { id: 'dice', name: 'Dice Duel', emoji: '🎲', tag: 'NEW', desc: 'Higher roll wins — win 2× your bet.' },
  { id: 'carrom', name: 'Carrom Pool', emoji: '🎯', tag: 'SOON', desc: 'Flick-and-pocket table game.' },
  { id: 'lucky77', name: 'Lucky 77', emoji: '🍀', tag: 'SOON', desc: 'Lucky-number slots.' },
  { id: 'poker', name: 'Poker Ace', emoji: '🃏', tag: 'SOON', desc: 'Classic poker table.' },
  { id: 'slot', name: 'Slot', emoji: '🎰', tag: 'SOON', desc: 'Spin the reels.' },
];

export const GAME_BETS = [10, 50, 100, 500];

// Truth-or-dare prompts for in-room face games (own wording).
export const TRUTH_PROMPTS = [
  'Truth: what is your favourite song right now?',
  'Truth: what is the funniest thing that happened to you this week?',
  'Truth: if you could visit any country, which one?',
  'Dare: sing the chorus of your favourite song on the mic.',
  'Dare: say hello in three different languages.',
  'Truth: what is your dream job?',
  'Dare: tell the room a joke — if nobody laughs, you lose.',
  'Truth: what is your favourite food?',
  'Dare: imitate a famous singer for 10 seconds.',
  'Truth: what is one thing you are proud of?',
];

// Family level from members + gift total (own formula, max level 5).
export function familyLevel(members, totalGifts) {
  const score = (members || 0) * 2 + Math.floor((totalGifts || 0) / 500);
  return Math.min(5, 1 + Math.floor(score / 4));
}

// Heartbeat level from XP (own formula, max level 10).
export function heartbeatLevel(xp) {
  return Math.min(10, 1 + Math.floor((xp || 0) / 100));
}
