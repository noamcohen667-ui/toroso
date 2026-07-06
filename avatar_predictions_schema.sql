-- ============================================================
-- TOROSO — Avatar & Predictions Schema
-- Run this in the Supabase SQL Editor (once, after community_schema.sql)
-- ============================================================

-- ────────────────────────────────────────────────────────────
-- 1. AVATAR ITEMS CATALOG  (read-only, seeded below)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS avatar_items (
  id          TEXT PRIMARY KEY,          -- e.g. 'hat-c-1'
  name        TEXT NOT NULL,
  name_he     TEXT NOT NULL,             -- Hebrew label shown in UI
  category    TEXT NOT NULL CHECK (category IN ('hat','jacket','accessory','background','shoes')),
  rarity      TEXT NOT NULL CHECK (rarity IN ('common','rare','epic','legendary')),
  emoji       TEXT NOT NULL,
  sort_order  INT  DEFAULT 0
);

-- Seed 40 items (5 categories × 4 rarities × 2 items)
INSERT INTO avatar_items (id, name, name_he, category, rarity, emoji, sort_order) VALUES
-- ── Hats ────────────────────────────────────────────────────
('hat-c-1', 'Baseball Cap',   'כובע בייסבול', 'hat', 'common',    '🧢', 1),
('hat-c-2', 'Snapback',       'סנאפבק',        'hat', 'common',    '⚾', 2),
('hat-r-1', 'Cowboy Hat',     'כובע קאובוי',   'hat', 'rare',      '🤠', 3),
('hat-r-2', 'Academic Cap',   'כובע אקדמי',    'hat', 'rare',      '🎓', 4),
('hat-e-1', 'Crown',          'כתר',           'hat', 'epic',      '👑', 5),
('hat-e-2', 'Top Hat',        'כובע גבוה',     'hat', 'epic',      '🎩', 6),
('hat-l-1', 'Gold Crown',     'כתר זהב',       'hat', 'legendary', '✨', 7),
('hat-l-2', 'Diamond Tiara',  'כתר יהלום',     'hat', 'legendary', '💎', 8),
-- ── Jackets ─────────────────────────────────────────────────
('jkt-c-1', 'T-Shirt',        'חולצה',         'jacket', 'common',    '👕', 1),
('jkt-c-2', 'Casual Shirt',   'חולצת ספורט',   'jacket', 'common',    '🩱', 2),
('jkt-r-1', 'Hoodie',         'הודי',          'jacket', 'rare',      '🧥', 3),
('jkt-r-2', 'Blazer',         'בלייזר',        'jacket', 'rare',      '👔', 4),
('jkt-e-1', 'Business Suit',  'חליפה',         'jacket', 'epic',      '🤵', 5),
('jkt-e-2', 'Pilot Jacket',   'ג׳קט טייסים',  'jacket', 'epic',      '🫡', 6),
('jkt-l-1', 'Armani Suit',    'חליפת ארמאני',  'jacket', 'legendary', '💫', 7),
('jkt-l-2', 'Gold Blazer',    'בלייזר זהב',    'jacket', 'legendary', '🌟', 8),
-- ── Accessories ─────────────────────────────────────────────
('acc-c-1', 'Sunglasses',     'משקפי שמש',     'accessory', 'common',    '😎', 1),
('acc-c-2', 'Watch',          'שעון',          'accessory', 'common',    '⌚', 2),
('acc-r-1', 'Designer Shades','משקפי מעצב',    'accessory', 'rare',      '🕶️', 3),
('acc-r-2', 'Chain',          'שרשרת',         'accessory', 'rare',      '🔗', 4),
('acc-e-1', 'Gold Ring',      'טבעת זהב',      'accessory', 'epic',      '💍', 5),
('acc-e-2', 'Medal',          'מדליה',         'accessory', 'epic',      '🎖️', 6),
('acc-l-1', 'Trophy',         'גביע',          'accessory', 'legendary', '🏆', 7),
('acc-l-2', 'Diamond Pin',    'סיכת יהלום',    'accessory', 'legendary', '💎', 8),
-- ── Backgrounds ─────────────────────────────────────────────
('bg-c-1',  'Nature',         'טבע',           'background', 'common',    '🌿', 1),
('bg-c-2',  'Sky',            'שמיים',         'background', 'common',    '☁️', 2),
('bg-r-1',  'City',           'עיר',           'background', 'rare',      '🌆', 3),
('bg-r-2',  'Night City',     'עיר לילה',      'background', 'rare',      '🌃', 4),
('bg-e-1',  'Wall Street',    'וול סטריט',     'background', 'epic',      '🏙️', 5),
('bg-e-2',  'Trading Floor',  'רצפת מסחר',     'background', 'epic',      '📈', 6),
('bg-l-1',  'Private Jet',    'מטוס פרטי',     'background', 'legendary', '✈️', 7),
('bg-l-2',  'Penthouse',      'פנטהאוס',       'background', 'legendary', '🏢', 8),
-- ── Shoes ───────────────────────────────────────────────────
('sho-c-1', 'Sneakers',       'סניקרס',        'shoes', 'common',    '👟', 1),
('sho-c-2', 'Sandals',        'סנדלים',        'shoes', 'common',    '🩴', 2),
('sho-r-1', 'Air Jordan',     'אייר ג׳ורדן',   'shoes', 'rare',      '🏀', 3),
('sho-r-2', 'Boots',          'מגפיים',        'shoes', 'rare',      '👢', 4),
('sho-e-1', 'Oxford',         'נעלי עור',      'shoes', 'epic',      '👞', 5),
('sho-e-2', 'High Platform',  'פלטפורמה',      'shoes', 'epic',      '🔝', 6),
('sho-l-1', 'Gold Sneakers',  'סניקרס זהב',    'shoes', 'legendary', '✨', 7),
('sho-l-2', 'Diamond Kicks',  'נעלי יהלום',    'shoes', 'legendary', '🌟', 8)
ON CONFLICT (id) DO NOTHING;

-- ────────────────────────────────────────────────────────────
-- 2. USER AVATAR CONFIG  (one row per user)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_avatar (
  user_id            UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  gender             TEXT NOT NULL DEFAULT 'bull' CHECK (gender IN ('bull','bear')),
  setup_done         BOOLEAN DEFAULT FALSE,
  equipped_hat       TEXT REFERENCES avatar_items(id),
  equipped_jacket    TEXT REFERENCES avatar_items(id),
  equipped_accessory TEXT REFERENCES avatar_items(id),
  equipped_background TEXT REFERENCES avatar_items(id),
  equipped_shoes     TEXT REFERENCES avatar_items(id),
  updated_at         TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE user_avatar ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users read own avatar"   ON user_avatar;
DROP POLICY IF EXISTS "users insert own avatar" ON user_avatar;
DROP POLICY IF EXISTS "users update own avatar" ON user_avatar;
CREATE POLICY "users read own avatar"   ON user_avatar FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own avatar" ON user_avatar FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "users update own avatar" ON user_avatar FOR UPDATE USING (auth.uid() = user_id);

-- ────────────────────────────────────────────────────────────
-- 3. USER AVATAR ITEMS  (items owned by each user)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS user_avatar_items (
  id        UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id   UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  item_id   TEXT REFERENCES avatar_items(id) ON DELETE CASCADE NOT NULL,
  source    TEXT NOT NULL DEFAULT 'system',  -- 'starter','lesson','trade','streak','prediction_win','milestone'
  earned_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, item_id)
);

ALTER TABLE user_avatar_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users read own items"   ON user_avatar_items;
DROP POLICY IF EXISTS "users insert own items" ON user_avatar_items;
CREATE POLICY "users read own items"   ON user_avatar_items FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own items" ON user_avatar_items FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ────────────────────────────────────────────────────────────
-- 4. DAILY PREDICTIONS
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_predictions (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id             UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  prediction_date     DATE NOT NULL DEFAULT CURRENT_DATE,
  symbol              TEXT NOT NULL,
  direction           TEXT NOT NULL CHECK (direction IN ('up','down')),
  price_at_prediction NUMERIC,
  result              TEXT CHECK (result IN ('correct','incorrect')),  -- NULL = pending
  points_earned       INT DEFAULT 0,
  change_pct          NUMERIC,
  resolved_at         TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, prediction_date, symbol)
);

ALTER TABLE daily_predictions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "users read own predictions"   ON daily_predictions;
DROP POLICY IF EXISTS "users insert own predictions" ON daily_predictions;
CREATE POLICY "users read own predictions"   ON daily_predictions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "users insert own predictions" ON daily_predictions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ────────────────────────────────────────────────────────────
-- 5. WEEKLY PREDICTION SCORES  (aggregated, updated on resolve)
-- ────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS weekly_prediction_scores (
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start        DATE NOT NULL,  -- Monday of the week
  username          TEXT NOT NULL DEFAULT 'שחקן',
  total_points      INT DEFAULT 0,
  correct_count     INT DEFAULT 0,
  total_count       INT DEFAULT 0,
  legendary_awarded BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (user_id, week_start)
);

ALTER TABLE weekly_prediction_scores ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "anyone reads weekly scores"    ON weekly_prediction_scores;
DROP POLICY IF EXISTS "users manage own weekly score" ON weekly_prediction_scores;
CREATE POLICY "anyone reads weekly scores"    ON weekly_prediction_scores FOR SELECT USING (true);
CREATE POLICY "users manage own weekly score" ON weekly_prediction_scores FOR ALL  USING (auth.uid() = user_id);
