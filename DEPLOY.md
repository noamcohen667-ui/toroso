# StockQuest — Deploy Guide

## Run locally (5 minutes)

```bash
cd stockquest-app
npm install
npm run dev
# → open http://localhost:3000
```

No environment variables needed — Yahoo Finance is fetched server-side with no API key.
Portfolio data is stored locally in `.data/portfolio.json` (auto-created, git-ignored).

---

## Deploy to Vercel (free, ~2 minutes)

### Option A — Vercel CLI
```bash
npm i -g vercel
cd stockquest-app
vercel
# Follow the prompts → done
```

### Option B — GitHub + Vercel dashboard
1. Push the `stockquest-app` folder to a GitHub repo
2. Go to https://vercel.com/new → Import that repo
3. No env vars required → click **Deploy**

> ⚠️ Note: Vercel's serverless functions are stateless.
> The file-based portfolio (`.data/portfolio.json`) resets on each deploy.
> To persist data across deploys, upgrade to Supabase (see below).

---

## Upgrade to Supabase (persistent, multi-user)

### 1. Create a free Supabase project at https://supabase.com

### 2. Run this SQL in the Supabase SQL editor:

```sql
create table profiles (
  id uuid primary key default gen_random_uuid(),
  username text unique,
  virtual_balance decimal(12,2) default 10000,
  xp integer default 0,
  level integer default 1,
  created_at timestamptz default now()
);

create table holdings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  symbol text not null,
  shares decimal(12,4) not null,
  avg_price decimal(10,4) not null,
  updated_at timestamptz default now(),
  unique(user_id, symbol)
);

create table transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  symbol text not null,
  action text check (action in ('buy','sell')),
  shares decimal(12,4) not null,
  price decimal(10,4) not null,
  total decimal(12,2) not null,
  executed_at timestamptz default now()
);

create table lesson_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references profiles(id) on delete cascade,
  lesson_id text not null,
  completed_at timestamptz default now(),
  unique(user_id, lesson_id)
);
```

### 3. Add env vars to Vercel:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### 4. Replace `lib/portfolio-store.ts` with the Supabase version
(swap the file — all API routes stay unchanged)

---

## Architecture overview

```
Browser
  └── /api/stocks/quotes    ← Yahoo Finance (server-side, no CORS)
  └── /api/stocks/chart     ← Yahoo Finance chart data
  └── /api/trades           ← buy/sell execution (fetches live price at execution)
  └── /api/portfolio        ← holdings + unrealized P&L enriched with live prices
```

### Trade flow (buy example):
1. User taps Buy → POST /api/trades { action:'buy', symbol:'AAPL', shares:2 }
2. Server fetches live AAPL price from Yahoo Finance
3. Server validates balance (portfolio-store.ts)
4. Server debits balance, updates holding with weighted avg cost
5. Returns { ok, price, total, newBalance, xp }
6. Frontend refreshes portfolio state

### P&L calculation:
- **Cost basis**: avgPrice (weighted average, updated on each buy)
- **Market value**: shares × livePrice (fetched from Yahoo Finance)
- **Unrealized P&L**: marketValue - cost
- **Total return**: (balance + totalMarketValue - 10000) / 10000
