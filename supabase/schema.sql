-- ================================================================
-- StockQuest — Supabase Schema
-- הרץ את כל הקובץ הזה ב: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- ── Profiles ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS profiles (
  id            UUID REFERENCES auth.users PRIMARY KEY,
  username      TEXT,
  virtual_balance DECIMAL(12,2) DEFAULT 10000.00 NOT NULL,
  xp            INTEGER DEFAULT 60 NOT NULL,
  level         INTEGER DEFAULT 1 NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- ── Holdings ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS holdings (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  symbol     TEXT NOT NULL,
  shares     DECIMAL(12,4) NOT NULL,
  avg_price  DECIMAL(10,4) NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, symbol)
);

-- ── Transactions ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS transactions (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  symbol      TEXT NOT NULL,
  action      TEXT NOT NULL CHECK (action IN ('buy', 'sell')),
  shares      DECIMAL(12,4) NOT NULL,
  price       DECIMAL(10,4) NOT NULL,
  total       DECIMAL(12,2) NOT NULL,
  executed_at TIMESTAMPTZ DEFAULT NOW()
);

-- ── Lesson Progress ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS lesson_progress (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      UUID REFERENCES profiles(id) ON DELETE CASCADE NOT NULL,
  lesson_id    TEXT NOT NULL,
  completed_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, lesson_id)
);

-- ================================================================
-- Auto-create profile when a new user signs up
-- ================================================================
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO profiles (id, username)
  VALUES (NEW.id, NEW.raw_user_meta_data->>'username')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE handle_new_user();

-- ================================================================
-- Row Level Security
-- ================================================================
ALTER TABLE profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE holdings        ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE lesson_progress ENABLE ROW LEVEL SECURITY;

-- Drop existing policies first (safe to re-run)
DROP POLICY IF EXISTS "read own profile"           ON profiles;
DROP POLICY IF EXISTS "update own profile"         ON profiles;
DROP POLICY IF EXISTS "manage own holdings"        ON holdings;
DROP POLICY IF EXISTS "manage own transactions"    ON transactions;
DROP POLICY IF EXISTS "manage own lessons"         ON lesson_progress;

-- Profiles
CREATE POLICY "read own profile"   ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);

-- Holdings
CREATE POLICY "manage own holdings" ON holdings
  FOR ALL USING (auth.uid() = user_id);

-- Transactions
CREATE POLICY "manage own transactions" ON transactions
  FOR ALL USING (auth.uid() = user_id);

-- Lesson progress
CREATE POLICY "manage own lessons" ON lesson_progress
  FOR ALL USING (auth.uid() = user_id);
