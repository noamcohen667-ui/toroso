import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

// GET /api/watchlist — the current user's watched symbols
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const db = supabaseAdmin();
  const { data, error } = await db.from('watchlist_items').select('symbol').eq('user_id', userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ symbols: (data ?? []).map(r => r.symbol) });
}

// POST /api/watchlist — add one or more symbols
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const symbols: string[] = Array.isArray(body.symbols) ? body.symbols : [];
  if (!symbols.length) return NextResponse.json({ error: 'symbols required' }, { status: 400 });

  const db = supabaseAdmin();
  const { error } = await db
    .from('watchlist_items')
    .upsert(symbols.map(symbol => ({ user_id: userId, symbol })), { onConflict: 'user_id,symbol', ignoreDuplicates: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = await db.from('watchlist_items').select('symbol').eq('user_id', userId);
  return NextResponse.json({ symbols: (data ?? []).map(r => r.symbol) });
}

// DELETE /api/watchlist — remove one symbol
export async function DELETE(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const symbol: string | undefined = body.symbol;
  if (!symbol) return NextResponse.json({ error: 'symbol required' }, { status: 400 });

  const db = supabaseAdmin();
  const { error } = await db.from('watchlist_items').delete().eq('user_id', userId).eq('symbol', symbol);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = await db.from('watchlist_items').select('symbol').eq('user_id', userId);
  return NextResponse.json({ symbols: (data ?? []).map(r => r.symbol) });
}
