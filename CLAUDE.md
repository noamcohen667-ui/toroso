# TOROSO — Claude Code Context

## מה זה הפרויקט
אפליקציית מסחר במניות גיימיפיקטיבית לבני נוער ישראלים בגילאי 13-18.
שם: **TOROSO** (Toro 🐂 / Oso 🐻 — bull/bear).
URL פרודקשן: **https://project-1usf4.vercel.app**

## Tech Stack
- **Framework**: Next.js 14 (App Router, TypeScript)
- **DB + Auth**: Supabase (PostgreSQL, RLS, Auth)
- **Market Data**: Finnhub REST API (free tier)
- **Deploy**: Vercel ⟷ GitHub auto-deploy — כל `git push` ל-`main` מדפלוי אוטומטית לפרודקשן (בלי צורך ב-`vercel --prod` ידני)
- **Styling**: CSS variables (dark theme, RTL-ready, mobile-first)
- **פרויקט נמצא ב:** `~/toroso` (הועבר מ-`~/Desktop/stockquest-app-svg`)

## Git / Deploy / Infra
- **GitHub repo**: `git@github.com:noamcohen667-ui/toroso.git` (חשבון: noamcohen667-ui, SSH מוגדר במחשב הזה)
- **Vercel project**: `project-1usf4` (team: `noamcohen667-gmailcoms-projects`, תוכנית Hobby — חינמית, ללא Team Members)
- **Supabase project**: ref `talihmrjcmkruacikacu`, org `ndncwcnsqgpyrgaktnpp`
- Vercel CLI מחובר במחשב הזה (`npx vercel ...` עובד בלי login נוסף)
- Supabase CLI מחובר במחשב הזה עם Personal Access Token (`npx supabase ...` + Management API דרך `api.supabase.com/v1/projects/<ref>/...`) — מאפשר גם להריץ SQL ישירות מול ה-DB בלי לצאת מה-CLI
- `.env.local` נמשך מ-Vercel דרך `vercel env pull` בעת הצורך (לא checked-in)

## Credentials & Keys
- Finnhub API Key: `d92mr0hr01qpou37176gd92mr0hr01qpou371770`
- Supabase URL + keys: מוגדרים ב-Vercel environment variables (לא ב-.env.local)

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
- `profiles` — username, **email** (unique), **invite_code** (unique, NOT NULL), virtual_balance, xp, level, created_at
- `holdings`, `transactions` — תיק ועסקאות
- `lesson_progress` — התקדמות שיעורים
- `community_posts` + `community_likes` + `community_comments` — פיד מוגבל לחברים בלבד (ראה למטה)
- `friend_requests` — requester_id, addressee_id, status (`pending`/`accepted`) — ראה `friends_schema.sql`
- `avatar_items` — קטלוג 40 פריטים (hat/jacket/accessory/background/shoes × common/rare/epic/legendary)
- `user_avatar` — equipped items per user (equipped_hat, equipped_jacket, etc.)
- `user_avatar_items` — פריטים שבבעלות המשתמש
- `daily_predictions` — תחזיות יומיות UP/DOWN
- `weekly_prediction_scores` — ניקוד שבועי + ליידרבורד

**חשוב:** ה-trigger `on_auth_user_created` (יוצר שורת profile אוטומטית בהרשמה) חייב להיות קיים על `auth.users`.
הוא נמצא חסר בעבר (2026-07-07) וגרם לכשלי buy/sell למשתמשים חדשים — תוקן, ומוגדר מחדש גם ב-`friends_schema.sql`.
אם מריצים migration חדשה שנוגעת ב-`handle_new_user()`, לוודא שה-trigger עדיין מחובר.
**נוסף (2026-07-08):** הפונקציה `handle_new_user()` חייבת `SET search_path = public` — בלעדיו כל הרשמה נכשלת עם
"Database error saving new user", כי ה-trigger רץ תחת role `supabase_auth_admin` שה-search_path שלו הוא `auth` בלבד,
וההפניה הלא-מוסמכת ל-`profiles` לא נפתרת. תוקן ב-`friends_schema.sql`.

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

### מערכת חברים (טאב קהילה)
- אייקון "הוסף חבר" ליד כפתור "שתף משהו" → פותח מסך: הפרופיל שלי (username/email/avatar), כפתור העתקת invite link (`/?invite=CODE`), חיפוש חבר לפי מייל, בקשות נכנסות (✓/✗), רשימת חברים
- בקשה לפי מייל דורשת אישור; לינק הזמנה מוסיף כחבר אוטומטית עם פתיחה כשמחוברים
- פיד הקהילה מסונן: כל אחד רואה רק את הפוסטים שלו + של חבריו
- קוד: `app/api/friends/*`, `lib/friends.ts`, סכימה ב-`friends_schema.sql`

### עיצוב
- צבע ראשי (brand accent, `--primary`): ירוק ניאון (`#7EF658`) — **לא** כחול ולא סגול. נוסה כחול ב-2026-07-07 והוחזר; נוסה סגול (`#8B7FFF`) ב-2026-07-09 (redesign-market-purple-theme) והוחזר גם הוא ב-2026-07-13 לפי בקשת המשתמש. `--primary` ו-`--green` כרגע אותו צבע בפועל — אל תציג סגול בשום מקום באפליקציה (כולל פרומפטים/אמנות לאוואטר).
- סדר סקשנים בעמוד הבית: ברכה+סטטוס שוק ← נתוני תיק (שווי/תשואה/יתרה) ← XP ← אוואטר מצב-רוח ← תחזית יומית

## Deploy
`git push origin main` — Vercel מדפלה אוטומטית דרך ה-Git integration.
(הפקודה הישנה `npx vercel --prod` עדיין עובדת אם צריך דיפלוי ידני, אבל לא נחוצה בשוטף.)

## בעיות ידועות / TODO
- [ ] לוח המובילים (Leaderboard) בטאב קהילה עדיין **הארד-קודד עם שמות פיקטיביים** — לא נתונים אמיתיים
- [ ] Weekly Predictions Leaderboard (בנוי ב-DB, לא מוצג ב-UI)
- [ ] Item awarding logic: lesson completed → Common item, 5% return → Rare item
- [ ] אנימציית TTS (Maya) — פה זז אבל אווטאר ה-AI נפרד מהאווטאר הראשי
- [ ] **הזמנת Bardachbash5@gmail.com כשותף** (בתהליך, 2026-07-07): GitHub (Write) ו-Supabase (Developer) — המשתמש מבצע ידנית דרך ה-dashboards. Vercel דורש שדרוג לתוכנית Pro ($20/seat/חודש) כדי להוסיף Team Members — **טרם הוחלט** אם לשדרג או לדלג (הריפו כבר משוכפל ל-Vercel דרך GitHub אז Write access ב-GitHub מספיק כדי לתרום קוד גם בלי Vercel access ישיר)

## איך להתחיל session חדש ב-Claude Code
```bash
cd ~/toroso
claude
```
Claude Code יקרא את הקובץ הזה אוטומטית ויהיה לו הקשר מלא.
