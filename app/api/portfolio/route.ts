import { NextRequest, NextResponse } from 'next/server';
import { getState, completeLesson, getUserIdFromRequest } from '@/lib/portfolio-store-supabase';
import { getQuotes } from '@/lib/yahoo-finance';

export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const state   = await getState(userId);
  const symbols = Object.keys(state.holdings);

  let holdingsWithPnl: Record<string, unknown> = {};
  let totalInvestedValue = 0;
  let totalMarketValue   = 0;

  if (symbols.length > 0) {
    try {
      const quotes    = await getQuotes(symbols);
      const priceMap  = Object.fromEntries(quotes.map(q => [q.symbol, q.price]));

      for (const [sym, h] of Object.entries(state.holdings)) {
        const livePrice    = priceMap[sym] ?? h.avgPrice;
        const cost         = h.shares * h.avgPrice;
        const marketValue  = h.shares * livePrice;
        const unrealizedPnl = marketValue - cost;

        totalInvestedValue += cost;
        totalMarketValue   += marketValue;

        holdingsWithPnl[sym] = {
          ...h, livePrice,
          cost:          parseFloat(cost.toFixed(2)),
          marketValue:   parseFloat(marketValue.toFixed(2)),
          unrealizedPnl: parseFloat(unrealizedPnl.toFixed(2)),
          unrealizedPct: parseFloat((cost > 0 ? (unrealizedPnl / cost) * 100 : 0).toFixed(2)),
        };
      }
    } catch {
      for (const [sym, h] of Object.entries(state.holdings)) {
        holdingsWithPnl[sym] = { ...h, livePrice: h.avgPrice, unrealizedPnl: 0, unrealizedPct: 0 };
      }
    }
  }

  const totalValue     = state.balance + totalMarketValue;
  const totalReturn    = totalValue - 10000;
  const totalReturnPct = (totalReturn / 10000) * 100;

  return NextResponse.json({
    balance: state.balance,
    xp:      state.xp,
    level:   state.level,
    holdings:         holdingsWithPnl,
    transactions:     state.transactions,
    lessonsCompleted: state.lessonsCompleted,
    summary: {
      totalValue:       parseFloat(totalValue.toFixed(2)),
      totalInvested:    parseFloat(totalInvestedValue.toFixed(2)),
      totalMarketValue: parseFloat(totalMarketValue.toFixed(2)),
      totalReturn:      parseFloat(totalReturn.toFixed(2)),
      totalReturnPct:   parseFloat(totalReturnPct.toFixed(2)),
    },
  });
}

export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const { lessonId } = await req.json();
  if (!lessonId) return NextResponse.json({ error: 'lessonId required' }, { status: 400 });

  const state = await completeLesson(userId, lessonId);
  return NextResponse.json({ ok: true, xp: state.xp, level: state.level });
}
