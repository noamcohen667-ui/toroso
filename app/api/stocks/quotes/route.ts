import { NextRequest, NextResponse } from 'next/server';
import { getQuotes, SYMBOLS } from '@/lib/yahoo-finance';

// Cache quotes for 15 seconds to avoid hammering Yahoo
let cache: { data: unknown; ts: number } | null = null;
const CACHE_TTL = 30_000; // 30 seconds

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbolsParam = searchParams.get('symbols');
  const symbols = symbolsParam ? symbolsParam.split(',') : SYMBOLS;

  // Serve cache if fresh
  if (cache && Date.now() - cache.ts < CACHE_TTL && !symbolsParam) {
    return NextResponse.json(cache.data, {
      headers: { 'X-Cache': 'HIT', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const quotes = await getQuotes(symbols);
    if (!symbolsParam) {
      cache = { data: quotes, ts: Date.now() };
    }
    return NextResponse.json(quotes);
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to fetch quotes', detail: err?.message },
      { status: 502 }
    );
  }
}
