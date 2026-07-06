# TOROSO — Claude Code Context

## מה זה הפרויקט
אפליקציית מסחר במניות גיימיפיקטיבית לבני נוער ישראלים בגילאי 13-18.
שם: **TOROSO** (Toro 🐂 / Oso 🐻 — bull/bear).
URL פרודקשן: **https://project-1usf4.vercel.app**

## Tech Stack
- **Framework**: Next.js 14 (App Router, TypeScript)
- **DB + Auth**: Supabase (PostgreSQL, RLS, Auth)
- **Market Data**: Finnhub REST API (free tier)
- **Deploy**: Vercel CLI (`npx vercel --prod` מהתיקייה הזו)
- **Styling**: CSS variables (dark theme, RTL-ready, mobile-first)

## Credentials & Keys
- Finnhub API Key: `d92mr0hr01qpou37176gd92mr0hr01qpou371770`
- Supabase URL + keys: מוגדרים ב-Vercel environment variables (לא ב-.env.local)
- Vercel project: `project-1usf4`

## מבנה הקבצים החשוב

```
app/
  page.tsx              ← כל ה-UI (טאב ביתי, שוק, למידה, קהילה, פרופיל)
  globals.css           ← CSS variables + כל ה-styles
  components/
    AvatarSVG.tsx       ← מערכת אווטאר SVG מלאה (bull/bear עם לבוש)
  api/
    quote/route.ts      ← מחירי מניות מ-Finnhub
    portfolio/route.ts  ← תיק השקעות (buy/sell/balance)
    avatar/route.ts     ← avatar setup/equip/award
    predictions/route.ts← תחזיות יומיות + ניקוד
    community/          ← פוסטים, לייקים, תגובות
lib/
  supabase.ts           ← supabaseBrowser() + supabaseAdmin()
  portfolio-store-supabase.ts ← getUserIdFromRequest() + פונקציות portfolio
```

## Supabase Schema (טבלאות קיימות)
- `profiles` — username, created_at
- `portfolios` — balance, xp, level, lessonsCompleted
- `transactions` — buy/sell history
- `community_posts` + `post_likes` + `post_comments`
- `avatar_items` — קטלוג 40 פריטים (hat/jacket/accessory/background/shoes × common/rare/epic/legendary)
- `user_avatar` — equipped items per user (equipped_hat, equipped_jacket, etc.)
- `user_avatar_items` — פריטים שבבעלות המשתמש
- `daily_predictions` — תחזיות יומיות UP/DOWN
- `weekly_prediction_scores` — ניקוד שבועי + ליידרבורד

## מה כבר בנוי

### אווטאר SVG (app/components/AvatarSVG.tsx)
- דמויות Bull/Bear מצוירות במלואן ב-SVG
- 8 שכבות לבוש: background → legs → shoes → torso → jacket → head → accessory → hat
- כל 40 פריטים מרונדרים כ-SVG אמיתי על הגוף
- פריטי Legendary: ניצוצות זהב מונפשים + גלו + מסגרת נוצצת
- Tap-to-expand: לחיצה על אווטאר → מודל fullscreen (280px)

### מסחר
- קניה/מכירה אמיתית עם מחירים מ-Finnhub
- P&L מחושב נכון (unrealized + realized)
- גרף מחיר (1D/1W/1M/3M/1Y)
- 12 מניות: AAPL, MSFT, NVDA, GOOGL, TSLA, AMZN, META, AMD, NFLX, DIS, SPY, VOO

### גיימיפיקציה
- XP + Levels
- 8 שיעורים עם TTS בעברית (Maya)
- Daily Predictions: 3 מניות → UP/DOWN → 10-15 נקודות
- Avatar items: unboxing animation כשמקבלים פריטים

### פריטי Starter (מקבלים בהרשמה)
- hat-c-1 (Baseball Cap), jkt-c-1 (T-Shirt), acc-c-1 (Sunglasses), sho-c-1 (Sneakers)
- **hat-l-1 (Gold Crown — Legendary)** — מצויד אוטומטית!

## Deploy
```bash
npx vercel --prod
```

## בעיות ידועות / TODO
- [ ] משתמשים קיימים לא מקבלים פריטי starter חדשים (רק הרשמה חדשה)
- [ ] Weekly Predictions Leaderboard (בנוי ב-DB, לא מוצג ב-UI)
- [ ] Item awarding logic: lesson completed → Common item, 5% return → Rare item
- [ ] אנימציית TTS (Maya) — פה זז אבל אווטאר ה-AI נפרד מהאווטאר הראשי

## איך להתחיל session חדש ב-Claude Code
```bash
cd ~/Desktop/stockquest-app-svg
claude
```
Claude Code יקרא את הקובץ הזה אוטומטית ויהיה לו הקשר מלא.

<!-- vercel git integration test -->
