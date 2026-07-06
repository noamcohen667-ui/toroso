-- ──────────────────────────────────────────────────────────
-- StockQuest — Community tables
-- Run this in Supabase → SQL Editor
-- ──────────────────────────────────────────────────────────

-- 1. Posts
CREATE TABLE IF NOT EXISTS community_posts (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id      UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  username     TEXT NOT NULL DEFAULT 'שחקן',
  content      TEXT NOT NULL,
  post_type    TEXT NOT NULL DEFAULT 'text',   -- 'text' | 'trade' | 'idea'
  symbol       TEXT,
  trade_action TEXT,                           -- 'buy' | 'sell'
  shares       NUMERIC,
  price        NUMERIC,
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Likes  (unique per user + post)
CREATE TABLE IF NOT EXISTS community_likes (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  post_id    UUID REFERENCES community_posts(id) ON DELETE CASCADE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, post_id)
);

-- 3. Comments
CREATE TABLE IF NOT EXISTS community_comments (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  post_id    UUID REFERENCES community_posts(id) ON DELETE CASCADE NOT NULL,
  username   TEXT NOT NULL DEFAULT 'שחקן',
  content    TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE community_posts    ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_likes    ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_comments ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (safe to re-run)
DROP POLICY IF EXISTS "posts_read"        ON community_posts;
DROP POLICY IF EXISTS "posts_insert"      ON community_posts;
DROP POLICY IF EXISTS "posts_delete"      ON community_posts;
DROP POLICY IF EXISTS "likes_read"        ON community_likes;
DROP POLICY IF EXISTS "likes_insert"      ON community_likes;
DROP POLICY IF EXISTS "likes_delete"      ON community_likes;
DROP POLICY IF EXISTS "comments_read"     ON community_comments;
DROP POLICY IF EXISTS "comments_insert"   ON community_comments;
DROP POLICY IF EXISTS "comments_delete"   ON community_comments;

-- Posts: everyone reads, auth users insert/delete own
CREATE POLICY "posts_read"    ON community_posts    FOR SELECT USING (true);
CREATE POLICY "posts_insert"  ON community_posts    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "posts_delete"  ON community_posts    FOR DELETE USING (auth.uid() = user_id);

-- Likes
CREATE POLICY "likes_read"    ON community_likes    FOR SELECT USING (true);
CREATE POLICY "likes_insert"  ON community_likes    FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "likes_delete"  ON community_likes    FOR DELETE USING (auth.uid() = user_id);

-- Comments
CREATE POLICY "comments_read"   ON community_comments FOR SELECT USING (true);
CREATE POLICY "comments_insert" ON community_comments FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "comments_delete" ON community_comments FOR DELETE USING (auth.uid() = user_id);
