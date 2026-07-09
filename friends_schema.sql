-- ================================================================
-- TOROSO — Friends System Schema
-- הרץ את כל הקובץ הזה ב: Supabase Dashboard → SQL Editor → Run
-- ================================================================

-- ── Extra profile columns needed for friend search / invite links ──
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS invite_code TEXT;

-- Backfill email from auth.users for existing rows
UPDATE profiles p SET email = u.email
FROM auth.users u
WHERE p.id = u.id AND p.email IS NULL;

-- Backfill invite_code for existing rows
UPDATE profiles SET invite_code = substr(md5(random()::text || id::text), 1, 10)
WHERE invite_code IS NULL;

ALTER TABLE profiles ALTER COLUMN invite_code SET NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS profiles_invite_code_key ON profiles(invite_code);
CREATE UNIQUE INDEX IF NOT EXISTS profiles_email_key ON profiles(email);

-- ── Friend requests / friendships ──
-- A row with status='pending' is a pending request from requester_id to addressee_id.
-- A row with status='accepted' means the two users are friends (direction no longer matters).
CREATE TABLE IF NOT EXISTS friend_requests (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  requester_id  UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  addressee_id  UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted')),
  created_at    TIMESTAMPTZ DEFAULT NOW(),
  updated_at    TIMESTAMPTZ DEFAULT NOW(),
  CHECK (requester_id <> addressee_id),
  UNIQUE(requester_id, addressee_id)
);

CREATE INDEX IF NOT EXISTS friend_requests_addressee_idx ON friend_requests(addressee_id, status);
CREATE INDEX IF NOT EXISTS friend_requests_requester_idx ON friend_requests(requester_id, status);

-- Update the new-user trigger to also populate email + invite_code
--
-- SET search_path = public is required here: this function is SECURITY DEFINER
-- and fires from a trigger on auth.users, invoked by the supabase_auth_admin role
-- whose session search_path is just "auth" (not "public"). Without pinning the
-- search_path, the unqualified `profiles` reference fails to resolve and every
-- signup fails with a generic "Database error saving new user" from GoTrue —
-- found broken in production on 2026-07-08 and fixed by adding this clause.
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, username, email, invite_code)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'username',
    NEW.email,
    substr(md5(random()::text || NEW.id::text), 1, 10)
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Re-assert the trigger exists (found missing on production — new signups
-- had no profile row at all, which broke buying/selling for those accounts
-- until lib/portfolio-store-supabase.ts's lazy-create fallback ran).
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE handle_new_user();

-- ================================================================
-- Row Level Security
-- ================================================================
ALTER TABLE friend_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read own friend requests" ON friend_requests;
DROP POLICY IF EXISTS "create own friend requests" ON friend_requests;
DROP POLICY IF EXISTS "respond to own friend requests" ON friend_requests;
DROP POLICY IF EXISTS "delete own friend requests" ON friend_requests;

CREATE POLICY "read own friend requests" ON friend_requests
  FOR SELECT USING (auth.uid() = requester_id OR auth.uid() = addressee_id);

CREATE POLICY "create own friend requests" ON friend_requests
  FOR INSERT WITH CHECK (auth.uid() = requester_id);

CREATE POLICY "respond to own friend requests" ON friend_requests
  FOR UPDATE USING (auth.uid() = addressee_id);

CREATE POLICY "delete own friend requests" ON friend_requests
  FOR DELETE USING (auth.uid() = requester_id OR auth.uid() = addressee_id);
