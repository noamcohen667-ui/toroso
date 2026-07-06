/**
 * Supabase-backed portfolio store.
 * Replaces portfolio-store.ts — all data is per-user in the DB.
 * API routes import from here instead of portfolio-store.ts.
 */
import { supabaseAdmin } from './supabase';

export interface Holding {
  symbol: string; shares: number; avgPrice: number;
}

export interface Transaction {
  id: string; action: 'buy' | 'sell'; symbol: string;
  shares: number; price: number; total: number; executedAt: string;
}

export interface UserState {
  balance: number; xp: number; level: number;
  holdings: Record<string, Holding>;
  transactions: Transaction[];
  lessonsCompleted: string[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

async function getProfile(userId: string) {
  const db = supabaseAdmin();
  const { data, error } = await db
    .from('profiles')
    .select('virtual_balance, xp, level')
    .eq('id', userId)
    .single();

  // Profile missing (user registered before trigger, or trigger unavailable) — create it now
  if (error?.code === 'PGRST116' || (!data && error)) {
    const { data: authUser } = await db.auth.admin.getUserById(userId);
    const inviteCode = Math.random().toString(36).slice(2, 12);
    const { data: created, error: createErr } = await db
      .from('profiles')
      .insert({
        id: userId,
        email: authUser?.user?.email ?? null,
        username: authUser?.user?.user_metadata?.username ?? null,
        invite_code: inviteCode,
      })
      .select('virtual_balance, xp, level')
      .single();
    if (createErr) throw new Error(`profile_create_failed: ${createErr.message}`);
    return created;
  }

  if (error) throw new Error(`profile_not_found: ${(error as any).message ?? JSON.stringify(error)}`);
  return data;
}

async function getHoldings(userId: string): Promise<Record<string, Holding>> {
  const db = supabaseAdmin();
  const { data } = await db.from('holdings').select('*').eq('user_id', userId);
  const out: Record<string, Holding> = {};
  for (const row of data ?? []) {
    out[row.symbol] = { symbol: row.symbol, shares: row.shares, avgPrice: row.avg_price };
  }
  return out;
}

async function getTransactions(userId: string): Promise<Transaction[]> {
  const db = supabaseAdmin();
  const { data } = await db
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('executed_at', { ascending: false })
    .limit(50);
  return (data ?? []).map(r => ({
    id: r.id, action: r.action, symbol: r.symbol,
    shares: r.shares, price: r.price, total: r.total,
    executedAt: r.executed_at,
  }));
}

async function getLessons(userId: string): Promise<string[]> {
  const db = supabaseAdmin();
  const { data } = await db.from('lesson_progress').select('lesson_id').eq('user_id', userId);
  return (data ?? []).map(r => r.lesson_id);
}

// ── Public API ─────────────────────────────────────────────────────────────

export async function getState(userId: string): Promise<UserState> {
  const [profile, holdings, transactions, lessonsCompleted] = await Promise.all([
    getProfile(userId),
    getHoldings(userId),
    getTransactions(userId),
    getLessons(userId),
  ]);
  return {
    balance: profile.virtual_balance,
    xp: profile.xp,
    level: profile.level,
    holdings,
    transactions,
    lessonsCompleted,
  };
}

export async function executeBuy(
  userId: string, symbol: string, shares: number, price: number
): Promise<{ ok: true; state: UserState } | { ok: false; error: string }> {
  const db = supabaseAdmin();
  const total = parseFloat((shares * price).toFixed(2));

  // 1. Check balance
  const profile = await getProfile(userId);
  if (profile.virtual_balance < total) return { ok: false, error: 'insufficient_balance' };

  // 2. Debit balance
  const newBalance = parseFloat((profile.virtual_balance - total).toFixed(2));
  await db.from('profiles').update({ virtual_balance: newBalance, xp: profile.xp + 10, level: Math.floor((profile.xp + 10) / 500) + 1 }).eq('id', userId);

  // 3. Upsert holding (weighted avg cost basis)
  const { data: existing } = await db.from('holdings').select('*').eq('user_id', userId).eq('symbol', symbol).maybeSingle();
  if (existing) {
    const newShares = parseFloat((existing.shares + shares).toFixed(6));
    const newAvg    = parseFloat(((existing.shares * existing.avg_price + shares * price) / newShares).toFixed(4));
    await db.from('holdings').update({ shares: newShares, avg_price: newAvg, updated_at: new Date().toISOString() })
      .eq('user_id', userId).eq('symbol', symbol);
  } else {
    await db.from('holdings').insert({ user_id: userId, symbol, shares: parseFloat(shares.toFixed(6)), avg_price: parseFloat(price.toFixed(4)) });
  }

  // 4. Log transaction
  await db.from('transactions').insert({ user_id: userId, symbol, action: 'buy', shares, price, total });

  const state = await getState(userId);
  return { ok: true, state };
}

export async function executeSell(
  userId: string, symbol: string, shares: number, price: number
): Promise<{ ok: true; state: UserState; realizedPnl: number } | { ok: false; error: string }> {
  const db = supabaseAdmin();

  // 1. Check holding
  const { data: holding } = await db.from('holdings').select('*').eq('user_id', userId).eq('symbol', symbol).maybeSingle();
  if (!holding || holding.shares < shares) return { ok: false, error: 'insufficient_shares' };

  const total       = parseFloat((shares * price).toFixed(2));
  const realizedPnl = parseFloat(((price - holding.avg_price) * shares).toFixed(2));

  // 2. Credit balance
  const profile    = await getProfile(userId);
  const newBalance = parseFloat((profile.virtual_balance + total).toFixed(2));
  await db.from('profiles').update({ virtual_balance: newBalance, xp: profile.xp + 5, level: Math.floor((profile.xp + 5) / 500) + 1 }).eq('id', userId);

  // 3. Update or remove holding
  const remaining = parseFloat((holding.shares - shares).toFixed(6));
  if (remaining < 0.0001) {
    await db.from('holdings').delete().eq('user_id', userId).eq('symbol', symbol);
  } else {
    await db.from('holdings').update({ shares: remaining, updated_at: new Date().toISOString() })
      .eq('user_id', userId).eq('symbol', symbol);
  }

  // 4. Log transaction
  await db.from('transactions').insert({ user_id: userId, symbol, action: 'sell', shares, price, total });

  const state = await getState(userId);
  return { ok: true, state, realizedPnl };
}

export async function completeLesson(userId: string, lessonId: string): Promise<UserState> {
  const db      = supabaseAdmin();
  const profile = await getProfile(userId);

  await db.from('lesson_progress').upsert({ user_id: userId, lesson_id: lessonId }, { onConflict: 'user_id,lesson_id' });
  await db.from('profiles').update({ xp: profile.xp + 50, level: Math.floor((profile.xp + 50) / 500) + 1 }).eq('id', userId);

  return getState(userId);
}

// ── Auth helper for API routes ─────────────────────────────────────────────

/**
 * Extract the authenticated user ID from an Authorization: Bearer <token> header.
 * Returns null if the token is missing or invalid.
 */
export async function getUserIdFromRequest(req: Request): Promise<string | null> {
  const auth  = req.headers.get('Authorization') ?? '';
  const token = auth.replace('Bearer ', '').trim();
  if (!token) return null;

  const db = supabaseAdmin();
  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) return null;
  return user.id;
}
