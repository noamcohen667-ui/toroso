import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

const FINNHUB_KEY = process.env.FINNHUB_API_KEY ?? 'd92mr0hr01qpou37176gd92mr0hr01qpou371770';

// ── GET /api/predictions ─────────────────────────────────────
// Returns today's predictions for the user + resolves any pending ones if market is closed
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const today = todayDate();
  const db = supabaseAdmin();

  // Fetch today's predictions
  const { data: preds, error } = await db
    .from('daily_predictions')
    .select('*')
    .eq('user_id', userId)
    .eq('prediction_date', today);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const predictions = preds ?? [];

  // Try to resolve pending predictions if market is closed
  const pending = predictions.filter(p => p.result === null || p.result === undefined);
  if (pending.length > 0 && isMarketClosed()) {
    await resolvePredictions(pending, userId, db);
    // Re-fetch with results
    const { data: fresh } = await db
      .from('daily_predictions')
      .select('*')
      .eq('user_id', userId)
      .eq('prediction_date', today);
    return NextResponse.json({ predictions: fresh ?? [] });
  }

  return NextResponse.json({ predictions });
}

// ── POST /api/predictions ────────────────────────────────────
// Body: { predictions: [{ symbol, direction, price }] }
// One POST per day — replaces previous (upsert)
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { predictions } = body;

  if (!Array.isArray(predictions) || predictions.length === 0) {
    return NextResponse.json({ error: 'predictions array required' }, { status: 400 });
  }

  const today = todayDate();
  const db = supabaseAdmin();

  const rows = predictions
    .filter(p => p.symbol && ['up','down'].includes(p.direction))
    .map(p => ({
      user_id: userId,
      prediction_date: today,
      symbol: p.symbol,
      direction: p.direction,
      price_at_prediction: p.price ?? null,
      result: null,
      points_earned: 0,
    }));

  if (rows.length === 0) {
    return NextResponse.json({ error: 'no valid predictions' }, { status: 400 });
  }

  const { data, error } = await db
    .from('daily_predictions')
    .upsert(rows, { onConflict: 'user_id,prediction_date,symbol' })
    .select();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ predictions: data }, { status: 201 });
}

// ── Helpers ───────────────────────────────────────────────────

function todayDate(): string {
  return new Date().toISOString().slice(0, 10);
}

/** True when NYSE is closed (market hours = 9:30–16:00 ET) */
function isMarketClosed(): boolean {
  const now = new Date();
  const utcH = now.getUTCHours();
  const utcM = now.getUTCMinutes();
  const utcMinutes = utcH * 60 + utcM;
  const day = now.getUTCDay();
  if (day === 0 || day === 6) return true; // weekend

  // DST approximation: Mar–Oct EDT (UTC-4), rest EST (UTC-5)
  const month = now.getUTCMonth() + 1;
  const isDST = month >= 3 && month <= 10;
  const openUTC  = isDST ? 13 * 60 + 30 : 14 * 60 + 30;
  const closeUTC = isDST ? 20 * 60       : 21 * 60;
  return utcMinutes < openUTC || utcMinutes >= closeUTC;
}

async function resolvePredictions(
  pending: any[],
  userId: string,
  db: ReturnType<typeof supabaseAdmin>
) {
  // Fetch current quotes for each symbol
  const symbolSet = new Set<string>(pending.map((p: any) => p.symbol));
  const symbols = Array.from(symbolSet);
  const quotes: Record<string, { c: number; pc: number; dp: number }> = {};

  await Promise.all(symbols.map(async sym => {
    try {
      const res = await fetch(
        `https://finnhub.io/api/v1/quote?symbol=${sym}&token=${FINNHUB_KEY}`
      );
      const data = await res.json();
      if (data && typeof data.c === 'number') {
        quotes[sym] = { c: data.c, pc: data.pc, dp: data.dp };
      }
    } catch { /* ignore */ }
  }));

  for (const pred of pending) {
    const q = quotes[pred.symbol];
    if (!q) continue;

    // Determine direction: compare today's close (c) to yesterday's close (pc)
    const changePct = q.dp ?? ((q.c - q.pc) / q.pc * 100);
    const stockWentUp = changePct > 0;
    const correct =
      (pred.direction === 'up' && stockWentUp) ||
      (pred.direction === 'down' && !stockWentUp);

    const points = correct ? (Math.abs(changePct) >= 2 ? 15 : 10) : 0;

    await db.from('daily_predictions').update({
      result: correct ? 'correct' : 'incorrect',
      points_earned: points,
      change_pct: changePct,
      resolved_at: new Date().toISOString(),
    }).eq('id', pred.id);

    // Accumulate weekly score
    if (points > 0) {
      const weekStart = getWeekStart();
      // Simple upsert — increment via read-then-write (good enough for low volume)
      try {
        const { data: existing } = await db
          .from('weekly_prediction_scores')
          .select('total_points,correct_count,total_count')
          .eq('user_id', userId)
          .eq('week_start', weekStart)
          .maybeSingle();
        await db.from('weekly_prediction_scores').upsert({
          user_id: userId,
          week_start: weekStart,
          total_points:  (existing?.total_points  ?? 0) + points,
          correct_count: (existing?.correct_count ?? 0) + (correct ? 1 : 0),
          total_count:   (existing?.total_count   ?? 0) + 1,
        }, { onConflict: 'user_id,week_start' });
      } catch { /* silent */ }
    }
  }
}

function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}
