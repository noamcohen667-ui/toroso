/**
 * File-based portfolio store — works immediately with zero config.
 * To upgrade to Supabase/Postgres, swap this module only;
 * the API routes stay identical.
 *
 * Stored in: ./.data/portfolio.json  (git-ignored)
 */
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.join(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'portfolio.json');

export interface Holding {
  symbol: string;
  shares: number;
  avgPrice: number; // weighted average cost basis
}

export interface Transaction {
  id: string;
  action: 'buy' | 'sell';
  symbol: string;
  shares: number;
  price: number;        // execution price (real-time)
  total: number;        // shares * price
  executedAt: string;   // ISO
}

export interface UserState {
  balance: number;       // virtual cash
  xp: number;
  level: number;
  holdings: Record<string, Holding>;   // keyed by symbol
  transactions: Transaction[];
  lessonsCompleted: string[];
}

function defaultState(): UserState {
  return {
    balance: 10000,
    xp: 60,
    level: 1,
    holdings: {},
    transactions: [],
    lessonsCompleted: [],
  };
}

function load(): UserState {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DB_FILE)) return defaultState();
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(raw) as UserState;
  } catch {
    return defaultState();
  }
}

function save(state: UserState): void {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf8');
}

/** Read the current state */
export function getState(): UserState {
  return load();
}

/** Execute a BUY trade */
export function executeBuy(
  symbol: string,
  shares: number,
  price: number
): { ok: true; state: UserState } | { ok: false; error: string } {
  const state = load();
  const total = parseFloat((shares * price).toFixed(2));

  if (total > state.balance) {
    return { ok: false, error: 'insufficient_balance' };
  }

  // Deduct cash
  state.balance = parseFloat((state.balance - total).toFixed(2));

  // Update holding (weighted average cost basis)
  const existing = state.holdings[symbol];
  if (existing) {
    const newShares = existing.shares + shares;
    const newAvg = (existing.shares * existing.avgPrice + shares * price) / newShares;
    state.holdings[symbol] = {
      symbol,
      shares: parseFloat(newShares.toFixed(6)),
      avgPrice: parseFloat(newAvg.toFixed(4)),
    };
  } else {
    state.holdings[symbol] = {
      symbol,
      shares: parseFloat(shares.toFixed(6)),
      avgPrice: parseFloat(price.toFixed(4)),
    };
  }

  // Log transaction
  state.transactions.unshift({
    id: `${Date.now()}-buy-${symbol}`,
    action: 'buy',
    symbol,
    shares,
    price,
    total,
    executedAt: new Date().toISOString(),
  });

  // XP reward
  state.xp += 10;
  state.level = Math.floor(state.xp / 500) + 1;

  save(state);
  return { ok: true, state };
}

/** Execute a SELL trade */
export function executeSell(
  symbol: string,
  shares: number,
  price: number
): { ok: true; state: UserState; realizedPnl: number } | { ok: false; error: string } {
  const state = load();
  const holding = state.holdings[symbol];

  if (!holding || holding.shares < shares) {
    return { ok: false, error: 'insufficient_shares' };
  }

  const total = parseFloat((shares * price).toFixed(2));
  const realizedPnl = parseFloat(((price - holding.avgPrice) * shares).toFixed(2));

  // Credit cash
  state.balance = parseFloat((state.balance + total).toFixed(2));

  // Update holding
  const remaining = parseFloat((holding.shares - shares).toFixed(6));
  if (remaining < 0.00001) {
    delete state.holdings[symbol];
  } else {
    state.holdings[symbol] = { ...holding, shares: remaining };
  }

  // Log transaction
  state.transactions.unshift({
    id: `${Date.now()}-sell-${symbol}`,
    action: 'sell',
    symbol,
    shares,
    price,
    total,
    executedAt: new Date().toISOString(),
  });

  // XP reward
  state.xp += 5;
  state.level = Math.floor(state.xp / 500) + 1;

  save(state);
  return { ok: true, state, realizedPnl };
}

/** Mark a lesson as completed */
export function completeLesson(lessonId: string): UserState {
  const state = load();
  if (!state.lessonsCompleted.includes(lessonId)) {
    state.lessonsCompleted.push(lessonId);
    state.xp += 50;
    state.level = Math.floor(state.xp / 500) + 1;
    save(state);
  }
  return state;
}
