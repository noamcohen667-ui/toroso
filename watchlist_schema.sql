-- ================================================================
-- TOROSO — Watchlist Schema
-- הרץ את כל הקובץ הזה ב: Supabase Dashboard → SQL Editor → Run
-- ================================================================

CREATE TABLE IF NOT EXISTS watchlist_items (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  symbol     TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, symbol)
);

CREATE INDEX IF NOT EXISTS watchlist_items_user_idx ON watchlist_items(user_id);

-- ================================================================
-- Row Level Security
-- ================================================================
ALTER TABLE watchlist_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read own watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "insert own watchlist" ON watchlist_items;
DROP POLICY IF EXISTS "delete own watchlist" ON watchlist_items;

CREATE POLICY "read own watchlist" ON watchlist_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "insert own watchlist" ON watchlist_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "delete own watchlist" ON watchlist_items
  FOR DELETE USING (auth.uid() = user_id);
