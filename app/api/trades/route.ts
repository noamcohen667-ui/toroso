import { NextRequest, NextResponse } from 'next/server';
import { executeBuy, executeSell, getUserIdFromRequest } from '@/lib/portfolio-store-supabase';
import { getQuotes } from '@/lib/yahoo-finance';

export async function POST(req: NextRequest) {
  // ── Auth ───────────────────────────────────────────────────────
  const userId = await getUserIdFromRequest(req);
  if (!userId) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  // ── Body validation ────────────────────────────────────────────
  let body: unknown;
  try { body = await req.json(); }
  catch { return NextResponse.json({ error: 'invalid_json' }, { status: 400 }); }

  const { action, symbol, shares } = body as { action: string; symbol: string; shares: number };
  if (!action || !symbol || !shares || shares <= 0) {
    return NextResponse.json({ error: 'action, symbol, shares required' }, { status: 400 });
  }

  // ── Fetch live price at execution time ─────────────────────────
  let price: number;
  try {
    const [quote] = await getQuotes([symbol]);
    if (!quote?.price) throw new Error();
    price = quote.price;
  } catch {
    return NextResponse.json({ error: 'could_not_fetch_price' }, { status: 502 });
  }

  // ── Execute ────────────────────────────────────────────────────
  if (action === 'buy') {
    const result = await executeBuy(userId, symbol, shares, price);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 });
    return NextResponse.json({
      ok: true, action: 'buy', symbol, shares, price,
      total: parseFloat((shares * price).toFixed(2)),
      newBalance: result.state.balance,
      xp: result.state.xp,
      level: result.state.level,
    });
  }

  if (action === 'sell') {
    const result = await executeSell(userId, symbol, shares, price);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 422 });
    return NextResponse.json({
      ok: true, action: 'sell', symbol, shares, price,
      total: parseFloat((shares * price).toFixed(2)),
      realizedPnl: result.realizedPnl,
      newBalance: result.state.balance,
      xp: result.state.xp,
      level: result.state.level,
    });
  }

  return NextResponse.json({ error: 'action must be buy or sell' }, { status: 400 });
}
