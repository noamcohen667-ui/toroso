// ─────────────────────────────────────────────────────────────────────────
// TOROSO — Avatar mood tiers
// Maps portfolio total return % to an emotional state for the home avatar.
// ─────────────────────────────────────────────────────────────────────────

// Asset key groups the 13 fine-grained tiers into the 4 mood buckets that
// actually have produced avatar clips (`{gender}-{assetKey}.mp4`). The label/
// sub/color/progress-bar text still use the fine-grained tier for nuance —
// only the video/art asset is coarser.
export type MoodAssetKey = 'down' | 'calm' | 'happy' | 'peak';

export interface MoodTier {
  key: string;
  label: string;
  sub: string;
  min: number; // inclusive
  max: number; // exclusive (Infinity for the top tier)
  color: string;
  assetKey: MoodAssetKey;
}

export const MOOD_TIERS: MoodTier[] = [
  { key: 'crash',        label: 'קריסה',        sub: 'ירידה חדה מאוד — בוא נבנה מחדש', min: -Infinity, max: -60,  color: '#791F1F', assetKey: 'down'  },
  { key: 'bed',           label: 'במיטה',         sub: 'תיק בירידה כבדה',                 min: -60,       max: -40,  color: '#A32D2D', assetKey: 'down'  },
  { key: 'sick',          label: 'חולה',          sub: 'תיק בירידה משמעותית',             min: -40,       max: -25,  color: '#C0392E', assetKey: 'down'  },
  { key: 'exhausted',     label: 'מותש',          sub: 'תיק בירידה ניכרת',                 min: -25,       max: -15,  color: '#D9534F', assetKey: 'down'  },
  { key: 'tired',         label: 'עייף',          sub: 'תיק בירידה קלה',                   min: -15,       max: -5,   color: '#E8746E', assetKey: 'down'  },
  { key: 'disappointed',  label: 'קצת מאוכזב',    sub: 'תיק בירידה זעירה',                 min: -5,        max: -0.5, color: '#E8927A', assetKey: 'down'  },
  { key: 'calm',          label: 'רגוע',          sub: 'תיק ניטרלי',                       min: -0.5,      max: 0.5,  color: '#9090A8', assetKey: 'calm'  },
  { key: 'content',       label: 'מרוצה',         sub: 'תיק בעלייה קלה',                   min: 0.5,       max: 5,    color: '#9FD97A', assetKey: 'happy' },
  { key: 'happy',         label: 'שמח',           sub: 'תיק בתשואה חיובית',                min: 5,         max: 15,   color: '#7EF658', assetKey: 'happy' },
  { key: 'glowing',       label: 'קורן',          sub: 'תשואה יפה — ממשיכים!',             min: 15,        max: 30,   color: '#5FDB3D', assetKey: 'happy' },
  { key: 'ecstatic',      label: 'באקסטזה',       sub: 'ביצועים מעולים',                   min: 30,        max: 50,   color: '#3FBF2A', assetKey: 'peak'  },
  { key: 'celebrating',   label: 'חוגג',          sub: 'תשואה חריגה',                      min: 50,        max: 80,   color: '#FFD700', assetKey: 'peak'  },
  { key: 'legendary',     label: 'בשיא',          sub: 'שיא כל הזמנים — כל הכבוד!',        min: 80,        max: Infinity, color: '#FFC400', assetKey: 'peak'  },
];

export function getMoodTier(returnPct: number): MoodTier {
  const found = MOOD_TIERS.find(t => returnPct >= t.min && returnPct < t.max);
  return found ?? MOOD_TIERS[Math.floor(MOOD_TIERS.length / 2)];
}

export function getMoodProgress(returnPct: number, tier: MoodTier): {
  pct: number;
  nextTier: MoodTier | null;
  remaining: number;
} {
  const idx = MOOD_TIERS.findIndex(t => t.key === tier.key);
  const nextTier = idx >= 0 && idx < MOOD_TIERS.length - 1 ? MOOD_TIERS[idx + 1] : null;

  if (!nextTier) {
    return { pct: 100, nextTier: null, remaining: 0 };
  }

  const lo = Number.isFinite(tier.min) ? tier.min : tier.max - 20;
  const hi = tier.max;
  const span = hi - lo;
  const pct = Math.min(100, Math.max(0, ((returnPct - lo) / span) * 100));
  const remaining = Math.max(0, hi - returnPct);

  return { pct, nextTier, remaining };
}

// Asset keys that currently have real produced art in /public/avatar-moods/
// (filename convention: `{gender}-{assetKey}.jpg`, e.g. `bull-happy.jpg`).
// Add a key here only once both bull and bear images for it are in place —
// otherwise MoodAvatar falls back to the existing SVG avatar for that bucket.
export const AVAILABLE_MOOD_ASSET_KEYS: Set<MoodAssetKey> = new Set<MoodAssetKey>(['calm', 'down', 'happy', 'peak']);
