import { NextRequest, NextResponse } from 'next/server';
import { getChart } from '@/lib/yahoo-finance';

// Per-symbol+period cache, 60 second TTL
const chartCache = new Map<string, { data: number[]; ts: number }>();
const CACHE_TTL = 60_000;

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const symbol = searchParams.get('symbol');
  const period = (searchParams.get('period') ?? '1D') as '1D' | '1W' | '1M' | '3M';

  if (!symbol) {
    return NextResponse.json({ error: 'symbol required' }, { status: 400 });
  }

  const key = `${symbol}-${period}`;
  const cached = chartCache.get(key);
  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return NextResponse.json(cached.data, {
      headers: { 'X-Cache': 'HIT' },
    });
  }

  try {
    const closes = await getChart(symbol, period);
    chartCache.set(key, { data: closes, ts: Date.now() });
    return NextResponse.json(closes);
  } catch (err: any) {
    return NextResponse.json(
      { error: 'Failed to fetch chart data', detail: err?.message },
      { status: 502 }
    );
  }
}
