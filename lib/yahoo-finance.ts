/**
 * Finnhub stock data fetcher (replaces Yahoo Finance).
 * Free tier: 60 API calls/minute — plenty for this app.
 */

export const SYMBOLS = ['AAPL','MSFT','NVDA','GOOGL','TSLA','AMZN','META','AMD','NFLX','DIS','SPY','VOO'];

const NAMES: Record<string, string> = {
  AAPL: 'Apple Inc.',         MSFT: 'Microsoft Corp.',      NVDA: 'NVIDIA Corp.',
  GOOGL: 'Alphabet Inc.',     TSLA: 'Tesla Inc.',           AMZN: 'Amazon.com Inc.',
  META: 'Meta Platforms',     AMD: 'AMD Inc.',              NFLX: 'Netflix Inc.',
  DIS: 'Walt Disney Co.',     SPY: 'SPDR S&P 500 ETF',     VOO: 'Vanguard S&P 500 ETF',
};

export interface StockQuote {
  symbol: string; name: string; price: number; change: number; changePct: number;
  prevClose: number; open: number; high: number; low: number;
  volume: number; avgVolume: number; marketCap: number;
  pe: number|null; eps: number|null; beta: number|null;
  high52w: number; low52w: number; dividend: number|null;
  dividendYield: number|null; sharesOut: number|null; bookValue: number|null;
}

const KEY  = process.env.FINNHUB_API_KEY ?? '';
const BASE = 'https://finnhub.io/api/v1';

async function finnhubGet(path: string): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'X-Finnhub-Token': KEY },
    next: { revalidate: 0 },
  });
  if (!res.ok) throw new Error(`Finnhub HTTP ${res.status}`);
  return res.json();
}

async function fetchQuote(symbol: string): Promise<StockQuote> {
  const q = await finnhubGet(`/quote?symbol=${symbol}`);
  return {
    symbol,
    name:          NAMES[symbol] ?? symbol,
    price:         q.c  ?? 0,
    change:        q.d  ?? 0,
    changePct:     q.dp ?? 0,
    prevClose:     q.pc ?? 0,
    open:          q.o  ?? 0,
    high:          q.h  ?? 0,
    low:           q.l  ?? 0,
    volume:        0,
    avgVolume:     0,
    marketCap:     0,
    pe:            null,
    eps:           null,
    beta:          null,
    high52w:       0,
    low52w:        0,
    dividend:      null,
    dividendYield: null,
    sharesOut:     null,
    bookValue:     null,
  };
}

export async function getQuotes(symbols: string[] = SYMBOLS): Promise<StockQuote[]> {
  const results = await Promise.all(
    symbols.map(s => fetchQuote(s).catch(() => null))
  );
  return results.filter((q): q is StockQuote => q !== null);
}

export async function getChart(
  symbol: string,
  period: '1D' | '1W' | '1M' | '3M'
): Promise<number[]> {
  const now = Math.floor(Date.now() / 1000);
  const cfg: Record<string, { res: string; from: number }> = {
    '1D': { res: '60', from: now - 5 * 86400  }, // 5-day window ensures we catch data over weekends
    '1W': { res: 'D',  from: now - 7 * 86400  },
    '1M': { res: 'D',  from: now - 30 * 86400 },
    '3M': { res: 'D',  from: now - 90 * 86400 },
  };
  const { res, from } = cfg[period] ?? cfg['1D'];
  const data = await finnhubGet(
    `/stock/candle?symbol=${symbol}&resolution=${res}&from=${from}&to=${now}`
  );
  if (data.s === 'ok' && Array.isArray(data.c) && data.c.length >= 2) {
    return (data.c as (number | null)[]).filter((c): c is number => c !== null);
  }
  // Fallback: try daily resolution with 30-day window
  if (res !== 'D') {
    const fallback = await finnhubGet(
      `/stock/candle?symbol=${symbol}&resolution=D&from=${now - 30 * 86400}&to=${now}`
    );
    if (fallback.s === 'ok' && Array.isArray(fallback.c) && fallback.c.length >= 2) {
      return (fallback.c as (number | null)[]).filter((c): c is number => c !== null);
    }
  }
  return [];
}
