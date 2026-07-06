import { createClient } from '@supabase/supabase-js';

const URL  = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const SRK  = process.env.SUPABASE_SERVICE_ROLE_KEY!;

/** Browser client — used on the frontend for auth (login/signup/logout) */
export const supabaseBrowser = () => createClient(URL, ANON);

/**
 * Admin client — server-side only.
 * Uses service_role key → bypasses RLS → can read/write any user's data.
 * NEVER expose this to the browser.
 */
export const supabaseAdmin = () =>
  createClient(URL, SRK, { auth: { autoRefreshToken: false, persistSession: false } });
