// ─────────────────────────────────────────────────────────────────
// Agora token helper — fetches a short-lived RTC token from the
// token server (shared with Livo, same Agora project).
// The token server can take 30–60s to wake up (free tier sleeps),
// so fetchAgoraToken retries a few times before giving up.
// The uid must be the SAME number passed to joinChannel, or Agora
// rejects the token (err 110).
// ─────────────────────────────────────────────────────────────────
import { TOKEN_SERVER_URL } from '../config';

export function numericUid(uuid) {
  // Stable 31-bit integer derived from a uuid string.
  let h = 0;
  for (let i = 0; i < uuid.length; i++) {
    h = ((h << 5) - h + uuid.charCodeAt(i)) | 0;
  }
  return (Math.abs(h) % 2000000000) + 1;
}

async function fetchOnce(url, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Token server error (${res.status})`);
    }
    if (!data.token) throw new Error('Token server returned no token.');
    return data.token;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAgoraToken(channel, uid, role) {
  const url =
    `${TOKEN_SERVER_URL}/token?channel=${encodeURIComponent(channel)}` +
    `&uid=${uid}&role=${role === 'broadcaster' ? 'publisher' : 'subscriber'}`;
  let lastErr = null;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await fetchOnce(url, 15000);
    } catch (e) {
      lastErr = e;
      if (attempt < 3) await new Promise((r) => setTimeout(r, 4000));
    }
  }
  throw lastErr || new Error('Could not reach the token server.');
}
