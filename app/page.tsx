'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { supabaseBrowser } from '@/lib/supabase';
import type { Session } from '@supabase/supabase-js';
import { AvatarDisplay, TorOsoSVG, RARITY_COLOR, RARITY_BG } from './components/AvatarSVG';
import type { AvatarItem, OwnedItem, UserAvatar } from './components/AvatarSVG';

// ─── Types ─────────────────────────────────────────────────────────────────
interface Quote {
  symbol: string; name: string; price: number; change: number; changePct: number;
  prevClose: number; open: number; high: number; low: number;
  volume: number; avgVolume: number; marketCap: number;
  pe: number|null; eps: number|null; beta: number|null;
  high52w: number; low52w: number; dividend: number|null;
  dividendYield: number|null; sharesOut: number|null; bookValue: number|null;
}

interface Holding {
  symbol: string; shares: number; avgPrice: number;
  livePrice?: number; cost?: number; marketValue?: number;
  unrealizedPnl?: number; unrealizedPct?: number;
}

interface Transaction {
  id: string; action: 'buy'|'sell'; symbol: string;
  shares: number; price: number; total: number; executedAt: string;
}

interface PortfolioSummary {
  totalValue: number; totalInvested: number; totalMarketValue: number;
  totalReturn: number; totalReturnPct: number;
}

interface Portfolio {
  balance: number; xp: number; level: number;
  holdings: Record<string, Holding>;
  transactions: Transaction[];
  lessonsCompleted: string[];
  summary: PortfolioSummary;
}

interface CommunityPost {
  id: string; user_id: string; username: string; content: string;
  post_type: 'text' | 'trade' | 'idea';
  symbol?: string; trade_action?: string; shares?: number; price?: number;
  created_at: string; likeCount: number; commentCount: number; liked: boolean;
}

interface CommunityComment {
  id: string; user_id: string; post_id: string;
  username: string; content: string; created_at: string;
}

interface DailyPrediction {
  id: string; symbol: string; direction: 'up'|'down';
  price_at_prediction?: number;
  result?: 'correct'|'incorrect'|null;
  points_earned: number; prediction_date: string;
}

interface FriendProfile {
  id: string; username: string | null; email: string; gender: 'bull'|'bear'|null;
}

interface IncomingFriendRequest extends FriendProfile {
  requestId: string;
}

interface FriendsData {
  inviteCode: string | null;
  me: { username: string | null; email: string | null };
  friends: FriendProfile[];
  incoming: IncomingFriendRequest[];
}

// ─── Constants ────────────────────────────────────────────────────────────
const LOGOS: Record<string,string> = {
  AAPL:'🍎', MSFT:'🪟', NVDA:'🟢', GOOGL:'🔍', TSLA:'⚡',
  AMZN:'📦', META:'🔵', AMD:'🔴', NFLX:'🎬', DIS:'🏰', SPY:'🇺🇸', VOO:'📊'
};

const LOGO_DOMAINS: Record<string,string> = {
  AAPL:'apple.com', MSFT:'microsoft.com', NVDA:'nvidia.com', GOOGL:'abc.xyz', TSLA:'tesla.com',
  AMZN:'amazon.com', META:'meta.com', AMD:'amd.com', NFLX:'netflix.com', DIS:'disney.com',
  SPY:'ssga.com', VOO:'vanguard.com'
};

// Sector groupings — real-world GICS-style split of the app's 12 tradable symbols
const SECTORS: Record<string,string> = {
  AAPL:'tech', MSFT:'tech', NVDA:'tech', GOOGL:'tech', AMD:'tech',
  TSLA:'consumer', AMZN:'consumer', META:'media', NFLX:'media',
  DIS:'media', SPY:'etf', VOO:'etf'
};

const SECTOR_META: { key: string; label: string; emoji: string }[] = [
  { key:'tech',     label:'טכנולוגיה',    emoji:'💻' },
  { key:'media',    label:'מדיה ותקשורת', emoji:'🎬' },
  { key:'consumer', label:'צריכה ורכב',   emoji:'🛒' },
  { key:'etf',      label:'קרנות סל',     emoji:'📊' },
];

const LESSONS = [
  { id:'l1', icon:'📈', title:'מהו שוק המניות?', xp:50, time:'5 דק׳' },
  { id:'l2', icon:'🏢', title:'מה זה מנייה?', xp:50, time:'4 דק׳' },
  { id:'l3', icon:'💰', title:'P/E Ratio הסבר', xp:75, time:'7 דק׳' },
  { id:'l4', icon:'📊', title:'ניתוח טכני בסיסי', xp:100, time:'10 דק׳' },
  { id:'l5', icon:'⚖️', title:'פיזור סיכונים', xp:75, time:'6 דק׳' },
  { id:'l6', icon:'🔢', title:'EPS ו-Revenue', xp:100, time:'8 דק׳' },
  { id:'l7', icon:'🧠', title:'פסיכולוגיה של שוק', xp:125, time:'12 דק׳' },
  { id:'l8', icon:'🌍', title:'אינדקסים גלובליים', xp:75, time:'6 דק׳' },
];

const MISSIONS = [
  { id:'m1', icon:'📚', text:'השלם שיעור ראשון', xp:50, tab:'learn' as const, done:false },
  { id:'m2', icon:'💰', text:'בצע עסקה ראשונה', xp:30, tab:'market' as const, done:false },
  { id:'m3', icon:'📊', text:'עקוב אחר 3 מניות', xp:20, tab:'market' as const, done:false },
];

// ─── Lesson Scripts (Hebrew TTS) ─────────────────────────────────────────
const LESSON_SCRIPTS: Record<string, string[]> = {
  l1: [
    'שלום! אני מאיה, המדריכה שלך לעולם שוק המניות.',
    'שוק המניות הוא מקום שבו אנשים קונים ומוכרים חלקים קטנים של חברות.',
    'כל חלק קטן כזה נקרא מנייה.',
    'כשאתה קונה מנייה של חברה, אתה הופך לשותף קטן שלה.',
    'אם החברה מצליחה וגדלה, שווי המנייה שלך עולה.',
    'שוק המניות בישראל נקרא הבורסה לניירות ערך, ובארה\'ב יש את Wall Street המפורסם.',
    'ועכשיו אתה יודע מה זה שוק המניות. מוכן להמשיך?',
  ],
  l2: [
    'היי! אני מאיה. היום נדבר על מניות.',
    'מנייה היא חלק בבעלות של חברה.',
    'כשחברה רוצה לגייס כסף, היא מוכרת חלקים קטנים ממנה לציבור.',
    'כל חלק כזה הוא מנייה אחת.',
    'אם חברה שווה מיליארד דולר, ויש לה מיליון מניות, כל מנייה שווה אלף דולר.',
    'כבעל מניות, אתה זכאי לחלק מהרווחים, הנקרא דיבידנד.',
    'עכשיו אתה יודע מה זה מנייה!',
  ],
  l3: [
    'שלום! אני מאיה. היום נדבר על P/E Ratio.',
    'P/E Ratio הוא יחס מחיר-רווח, כלי חשוב לבדיקת מנייה.',
    'P הוא מחיר המנייה, ו-E הוא הרווח למנייה.',
    'לדוגמה, אם מנייה עולה מאה דולר, והחברה מרוויחה חמישה דולר למנייה, ה-P/E הוא עשרים.',
    'ככל שה-P/E נמוך יותר, המנייה נחשבת יותר זולה ביחס לרווחים.',
    'P/E גבוה אומר שהמשקיעים מצפים לצמיחה גדולה בעתיד.',
    'תמיד כדאי להשוות P/E בין חברות מאותו ענף!',
  ],
  l4: [
    'היי! אני מאיה. היום נדבר על ניתוח טכני.',
    'ניתוח טכני הוא שיטה לחיזוי מחירי מניות על פי גרפים.',
    'בניגוד לניתוח פונדמנטלי, הטכני מסתכל על תנועות המחיר עצמן.',
    'אחד הכלים הנפוצים הם ממוצעים נעים, שמחליקים תנודות מחיר.',
    'גרפים מראים תמיכה והתנגדות, רמות מחיר קשות למנייה לחצות.',
    'ניתוח טכני הוא כלי עזר, לא נבואה. תמיד ישתמש בו לצד ניתוח נוסף.',
    'עכשיו אתה מכיר את הבסיס של ניתוח טכני!',
  ],
  l5: [
    'שלום! אני מאיה. היום נדבר על פיזור סיכונים.',
    'פיזור סיכונים הוא אחד העקרונות החשובים ביותר בהשקעות.',
    'הרעיון פשוט: אל תשים את כל הביצים בסל אחד!',
    'אם תשקיע הכל במנייה אחת, וסתם תרד, תפסיד הרבה.',
    'אבל אם תחלק את הכסף בין עשר מניות שונות, ירידה באחת לא תפגע קשה.',
    'קרנות מחקות, כמו ETF על מדד S&P 500, מפזרות אוטומטית בין חמש מאות חברות!',
    'זכור: פיזור הוא הגנה בחינם נגד סיכון.',
  ],
  l6: [
    'היי! אני מאיה. היום נדבר על EPS ו-Revenue.',
    'Revenue, או הכנסות, הוא הסכום הכולל שחברה מרוויחה מהמכירות שלה.',
    'זה הכסף שנכנס לפני שמורידים הוצאות.',
    'EPS, או רווח למנייה, הוא הרווח נקי לכל מנייה.',
    'חברה יכולה להיות עם הכנסות גבוהות אבל הפסד, אם ההוצאות גבוהות יותר.',
    'כשחברה מפרסמת תוצאות, השוק משווה אותן לציפיות האנליסטים.',
    'EPS גבוה מהציפיות לרוב מוביל לעלייה במחיר המנייה!',
  ],
  l7: [
    'שלום! אני מאיה. היום נדבר על פסיכולוגיה של שוק המניות.',
    'השוק לא רק מספרים, הוא גם רגשות של מיליוני משקיעים.',
    'שני רגשות עיקריים מניעים את השוק: פחד וחמדנות.',
    'כשהשוק עולה, כולם חמדנים ורוצים לקנות.',
    'כשהשוק יורד, הפחד מתפשט ואנשים מוכרים בפאניקה.',
    'WarrenBuffett אמר: היה חמדן כשאחרים פוחדים.',
    'המפתח: קבע אסטרטגיה מראש ודבוק בה, גם בתנודות.',
  ],
  l8: [
    'היי! אני מאיה. היום נדבר על אינדקסים גלובליים.',
    'אינדקס מניות הוא סל של מניות שמייצג את ביצועי השוק.',
    'S&P 500 כולל חמש מאות חברות הגדולות בארה\'ב.',
    'NASDAQ מתמקד בחברות טכנולוגיה כמו Apple ו-Google.',
    'בישראל יש את מדד ת\'א 125, שכולל מאה ועשרים וחמש חברות.',
    'אחד הדרכים הפשוטות להשקיע הוא לקנות ETF שעוקב אחרי אינדקס.',
    'כך תקבל חשיפה לכלל השוק בעלות נמוכה!',
  ],
};

// ─── Helpers ──────────────────────────────────────────────────────────────
const fmt = (n:number, dec=2) => n.toLocaleString('en-US', { minimumFractionDigits:dec, maximumFractionDigits:dec });
const fmtBig = (n:number) => {
  if (n >= 1e12) return `$${(n/1e12).toFixed(2)}T`;
  if (n >= 1e9)  return `$${(n/1e9).toFixed(2)}B`;
  if (n >= 1e6)  return `$${(n/1e6).toFixed(2)}M`;
  return `$${n.toLocaleString()}`;
};

// ─── Auth Screen ──────────────────────────────────────────────────────────
function AuthScreen({ onAuth }: { onAuth: (s: Session) => void }) {
  const [mode, setMode]         = useState<'login'|'signup'>('login');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [name, setName]         = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState('');

  const supabase = supabaseBrowser();

  const submit = async () => {
    setLoading(true); setError('');
    try {
      if (mode === 'signup') {
        const { data, error: e } = await supabase.auth.signUp({
          email, password,
          options: { data: { username: name } },
        });
        if (e) {
          // "User already registered" → just log them in
          if (e.message?.toLowerCase().includes('already registered') || e.message?.toLowerCase().includes('already exists')) {
            const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
            if (loginErr) throw loginErr;
            if (loginData.session) { onAuth(loginData.session); return; }
          }
          throw e;
        }
        if (data.session) onAuth(data.session);
        else if (data.user) {
          // Email confirmation is off but no session — log in directly
          const { data: loginData, error: loginErr } = await supabase.auth.signInWithPassword({ email, password });
          if (loginErr) throw loginErr;
          if (loginData.session) onAuth(loginData.session);
        } else {
          setError('בדוק את תיבת הדואר לאישור');
        }
      } else {
        const { data, error: e } = await supabase.auth.signInWithPassword({ email, password });
        if (e) throw e;
        if (data.session) onAuth(data.session);
      }
    } catch (e: any) {
      const msg = e?.message || e?.error_description || e?.msg
        || (typeof e === 'string' ? e : null)
        || JSON.stringify(e, Object.getOwnPropertyNames(e))
        || 'שגיאה, נסה שוב';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight:'100dvh', background:'var(--bg)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', padding:'24px' }}>
      <div style={{ fontSize:48, marginBottom:8 }}>📈</div>
      <h1 style={{ fontSize:28, fontWeight:800, color:'var(--primary)', marginBottom:4 }}>TOROSO</h1>
      <p style={{ color:'var(--sub)', marginBottom:32, textAlign:'center' }}>תרגל השקעות בכסף וירטואלי</p>

      <div style={{ width:'100%', maxWidth:360 }}>
        <div className="row" style={{ gap:8, marginBottom:20 }}>
          {(['login','signup'] as const).map(m => (
            <button key={m} onClick={() => setMode(m)}
              className={`btn ${mode===m?'btn-primary':'btn-ghost'}`} style={{ flex:1 }}>
              {m === 'login' ? 'התחבר' : 'הרשם'}
            </button>
          ))}
        </div>

        {mode === 'signup' && (
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:12, color:'var(--sub)', marginBottom:6 }}>שם (לדירוג)</div>
            <input type="text" placeholder="הכנס שם" value={name} onChange={e => setName(e.target.value)}/>
          </div>
        )}

        <div style={{ marginBottom:12 }}>
          <div style={{ fontSize:12, color:'var(--sub)', marginBottom:6 }}>אימייל</div>
          <input type="text" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)}/>
        </div>

        <div style={{ marginBottom:20 }}>
          <div style={{ fontSize:12, color:'var(--sub)', marginBottom:6 }}>סיסמה</div>
          <input type="password" placeholder="לפחות 6 תווים" value={password} onChange={e => setPassword(e.target.value)}/>
        </div>

        {error && <div style={{ color:'var(--red)', fontSize:13, marginBottom:12, textAlign:'center' }}>{error}</div>}

        <button className="btn btn-primary" style={{ width:'100%', padding:14, fontSize:16 }}
          onClick={submit} disabled={loading || !email || !password}>
          {loading ? '⏳...' : mode === 'login' ? 'התחבר' : 'צור חשבון'}
        </button>

        <p style={{ textAlign:'center', marginTop:16, fontSize:12, color:'var(--sub)' }}>
          מקבל $10,000 וירטואלי להתחיל ✨
        </p>
      </div>
    </div>
  );
}

// ─── Market status + greeting helpers ────────────────────────────────────
function getMarketStatus(): { isOpen: boolean; isWeekend: boolean; nextTime: Date; nextLabel: string } {
  const now     = new Date();
  const day     = now.getUTCDay();                               // 0=Sun … 6=Sat
  const utcMin  = now.getUTCHours() * 60 + now.getUTCMinutes();
  const m       = now.getUTCMonth();                             // 0-based
  const dst     = m >= 2 && m <= 9;                             // rough US DST: Mar–Oct
  const openUTC = dst ? 13 * 60 + 30 : 14 * 60 + 30;           // 9:30 ET
  const clsUTC  = dst ? 20 * 60       : 21 * 60;                // 4:00 PM ET

  const buildTime = (utcM: number, daysOffset = 0) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + daysOffset);
    d.setUTCHours(Math.floor(utcM / 60), utcM % 60, 0, 0);
    return d;
  };

  // Weekend
  if (day === 0 || day === 6) {
    const toMon = day === 6 ? 2 : 1;
    return { isOpen: false, isWeekend: true, nextTime: buildTime(openUTC, toMon), nextLabel: 'פותח ביום ב׳' };
  }

  if (utcMin < openUTC) {
    return { isOpen: false, isWeekend: false, nextTime: buildTime(openUTC), nextLabel: 'נפתח' };
  }
  if (utcMin < clsUTC) {
    return { isOpen: true, isWeekend: false, nextTime: buildTime(clsUTC), nextLabel: 'נסגר' };
  }
  // After close — next weekday open
  const daysAhead = day === 5 ? 3 : 1; // Fri→Mon
  return {
    isOpen: false, isWeekend: false,
    nextTime: buildTime(openUTC, daysAhead),
    nextLabel: day === 5 ? 'פותח ביום ב׳' : 'נפתח מחר',
  };
}

function getGreeting() {
  const h    = new Date().getHours();
  const days = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
  const day  = days[new Date().getDay()];
  if (h >= 5 && h < 12)  return { text: 'בוקר טוב',     emoji: '🌅', day };
  if (h >= 12 && h < 17) return { text: 'צהריים טובים', emoji: '☀️', day };
  if (h >= 17 && h < 21) return { text: 'ערב טוב',      emoji: '🌆', day };
  return { text: 'לילה טוב', emoji: '🌙', day };
}

// ─── Feed post component (outside App — uses own hooks) ──────────────────
function FeedPost({ post, token }: { post: CommunityPost; token: string }) {
  const [likeCount,     setLikeCount]     = useState(post.likeCount);
  const [liked,         setLiked]         = useState(post.liked);
  const [commentCount,  setCommentCount]  = useState(post.commentCount);
  const [showComments,  setShowComments]  = useState(false);
  const [comments,      setComments]      = useState<CommunityComment[]>([]);
  const [commentsLoaded,setCommentsLoaded]= useState(false);
  const [commentText,   setCommentText]   = useState('');
  const [commentLoading,setCommentLoading]= useState(false);

  const h = (): HeadersInit => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

  const handleLike = async () => {
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount(p => wasLiked ? p - 1 : p + 1);
    await fetch('/api/community/likes', { method: 'POST', headers: h(), body: JSON.stringify({ post_id: post.id }) });
  };

  const loadComments = async () => {
    if (!commentsLoaded) {
      const res = await fetch(`/api/community/comments?post_id=${post.id}`, { headers: h() });
      if (res.ok) setComments(await res.json());
      setCommentsLoaded(true);
    }
    setShowComments(p => !p);
  };

  const submitComment = async () => {
    if (!commentText.trim() || commentLoading) return;
    setCommentLoading(true);
    const res = await fetch('/api/community/comments', { method: 'POST', headers: h(), body: JSON.stringify({ post_id: post.id, content: commentText }) });
    if (res.ok) {
      const c = await res.json();
      setComments(p => [...p, c]);
      setCommentCount(p => p + 1);
      setCommentText('');
    }
    setCommentLoading(false);
  };

  const fmtTime = (iso: string) => {
    const diff = Date.now() - new Date(iso).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'עכשיו';
    if (m < 60) return `לפני ${m} דק׳`;
    const hh = Math.floor(m / 60);
    if (hh < 24) return `לפני ${hh} שע׳`;
    return `לפני ${Math.floor(hh / 24)} ימים`;
  };

  const avatarEmoji = ['🦁','🦊','🐯','🦋','🐻','🦅','🐬','🦄'][post.username.charCodeAt(0) % 8];
  const typeLabel   = post.post_type === 'trade'
    ? `${post.trade_action === 'buy' ? '📈 קנה' : '📉 מכר'}${post.symbol ? ' ' + post.symbol : ''}`
    : post.post_type === 'idea' ? '💡 טיפ' : null;
  const typeBadge   = post.post_type === 'trade' && post.trade_action === 'sell' ? 'badge-red'
    : post.post_type === 'idea' ? 'badge-gold' : 'badge-green';

  return (
    <div className="feed-post">
      <div className="post-header">
        <div className="post-avatar">{avatarEmoji}</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{post.username}</div>
          <div style={{ fontSize: 11, color: 'var(--sub)' }}>{fmtTime(post.created_at)}</div>
        </div>
        {typeLabel && <span className={`badge ${typeBadge}`}>{typeLabel}</span>}
      </div>

      <div style={{ fontSize: 14, lineHeight: 1.65, direction: 'rtl', marginBottom: 6 }}>{post.content}</div>

      <div className="post-actions">
        <button className={`post-action-btn ${liked ? 'liked' : ''}`} onClick={handleLike}>
          {liked ? '❤️' : '🤍'} {likeCount > 0 ? likeCount : 'לייק'}
        </button>
        <button className="post-action-btn" onClick={loadComments}>
          💬 {commentCount > 0 ? commentCount : 'תגובה'}
        </button>
      </div>

      {showComments && (
        <div style={{ marginTop: 8, paddingTop: 10, borderTop: '1px solid var(--bdr)' }}>
          {commentsLoaded && comments.length === 0 && (
            <div style={{ fontSize: 12, color: 'var(--sub)', textAlign: 'center', padding: '4px 0 10px' }}>
              עדיין אין תגובות — היה הראשון!
            </div>
          )}
          {comments.map(c => (
            <div key={c.id} style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--card2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0 }}>
                {['🦁','🦊','🐯','🦋','🐻','🦅','🐬','🦄'][c.username.charCodeAt(0) % 8]}
              </div>
              <div style={{ flex: 1, background: 'var(--card2)', borderRadius: 8, padding: '6px 10px' }}>
                <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 2 }}>{c.username}</div>
                <div style={{ fontSize: 13, direction: 'rtl', lineHeight: 1.5 }}>{c.content}</div>
              </div>
            </div>
          ))}
          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <input type="text" placeholder="כתוב תגובה..." value={commentText}
              onChange={e => setCommentText(e.target.value)} dir="rtl"
              style={{ flex: 1, fontSize: 13, padding: '8px 12px' }}
              onKeyDown={e => { if (e.key === 'Enter') submitComment(); }}
            />
            <button className="btn btn-primary" style={{ padding: '8px 14px', fontSize: 13 }}
              onClick={submitComment} disabled={!commentText.trim() || commentLoading}>
              {commentLoading ? '⏳' : '→'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── AI Avatar Character — realistic illustrated face ─────────────────────
function AvatarCharacter({ speaking, blink, mouthOpenAmount }: {
  speaking: boolean; blink: boolean; mouthOpenAmount: number; // 0–1
}) {
  const mo = mouthOpenAmount;
  return (
    <svg viewBox="0 0 300 320" xmlns="http://www.w3.org/2000/svg" style={{ width:'100%', height:'100%' }}>
      <defs>
        <radialGradient id="sg" cx="45%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFE5C8"/>
          <stop offset="55%" stopColor="#FFCB9A"/>
          <stop offset="100%" stopColor="#E8A878"/>
        </radialGradient>
        <radialGradient id="hg" cx="50%" cy="20%" r="70%">
          <stop offset="0%" stopColor="#7B4A20"/>
          <stop offset="100%" stopColor="#2E1204"/>
        </radialGradient>
        <radialGradient id="ig" cx="35%" cy="30%" r="65%">
          <stop offset="0%" stopColor="#8B6340"/>
          <stop offset="100%" stopColor="#2C1000"/>
        </radialGradient>
        <radialGradient id="bg" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="rgba(139,127,255,0.18)"/>
          <stop offset="100%" stopColor="rgba(139,127,255,0)"/>
        </radialGradient>
      </defs>

      {/* Glow ring */}
      <circle cx="150" cy="155" r="148" fill="url(#bg)" stroke="rgba(139,127,255,0.35)" strokeWidth="1.5"/>

      {/* Shirt */}
      <ellipse cx="150" cy="304" rx="115" ry="44" fill="#3A8EC0"/>
      <path d="M 128 260 L 104 304 L 196 304 L 172 260 Z" fill="white" opacity="0.85"/>

      {/* Neck */}
      <path d="M 130 248 Q 130 272 128 282 Q 150 290 172 282 Q 170 272 170 248 Z" fill="url(#sg)"/>

      {/* Hair — back sides (drawn first so head overlaps) */}
      <ellipse cx="68" cy="162" rx="31" ry="82" fill="url(#hg)"/>
      <ellipse cx="232" cy="162" rx="31" ry="82" fill="url(#hg)"/>

      {/* Head */}
      <ellipse cx="152" cy="172" rx="89" ry="93" fill="#D4976A" opacity="0.2"/>
      <ellipse cx="150" cy="163" rx="88" ry="93" fill="url(#sg)"/>

      {/* Hair — front */}
      <path d="M 62 130 Q 80 54 150 46 Q 220 54 238 130 Q 210 72 150 70 Q 90 72 62 130 Z" fill="url(#hg)"/>
      <path d="M 62 130 Q 57 88 76 68 Q 68 96 68 134 Z" fill="url(#hg)"/>
      <path d="M 238 130 Q 243 88 224 68 Q 232 96 232 134 Z" fill="url(#hg)"/>
      {/* Hair highlights */}
      <path d="M 90 58 Q 130 43 170 52" stroke="#9B6A3F" strokeWidth="3" fill="none" opacity="0.65" strokeLinecap="round"/>
      <path d="M 80 77 Q 100 58 124 64" stroke="#9B6A3F" strokeWidth="2" fill="none" opacity="0.4" strokeLinecap="round"/>

      {/* Ears */}
      <ellipse cx="62" cy="164" rx="14" ry="20" fill="#FFCB9A"/>
      <ellipse cx="238" cy="164" rx="14" ry="20" fill="#FFCB9A"/>
      <ellipse cx="62" cy="164" rx="7" ry="11" fill="#E8A060" opacity="0.5"/>
      <ellipse cx="238" cy="164" rx="7" ry="11" fill="#E8A060" opacity="0.5"/>

      {/* Eyebrows */}
      <path d="M 86 118 Q 110 107 134 115" stroke="#3D1C00" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <path d="M 166 115 Q 190 107 214 118" stroke="#3D1C00" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <path d="M 86 118 Q 110 107 134 115" stroke="#7B4A20" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.5"/>
      <path d="M 166 115 Q 190 107 214 118" stroke="#7B4A20" strokeWidth="2.5" fill="none" strokeLinecap="round" opacity="0.5"/>

      {/* Eye sockets (shadow) */}
      <ellipse cx="110" cy="144" rx="25" ry={blink ? 3 : 20} fill="#D4906A" opacity="0.22"/>
      <ellipse cx="190" cy="144" rx="25" ry={blink ? 3 : 20} fill="#D4906A" opacity="0.22"/>

      {/* Eye whites */}
      <ellipse cx="110" cy="143" rx="22" ry={blink ? 2 : 19} fill="white"/>
      <ellipse cx="190" cy="143" rx="22" ry={blink ? 2 : 19} fill="white"/>

      {!blink && <>
        <circle cx="110" cy="145" r="14" fill="url(#ig)"/>
        <circle cx="190" cy="145" r="14" fill="url(#ig)"/>
        <circle cx="111" cy="146" r="8"  fill="#0D0500"/>
        <circle cx="191" cy="146" r="8"  fill="#0D0500"/>
        <circle cx="115" cy="141" r="5.5" fill="white" opacity="0.95"/>
        <circle cx="195" cy="141" r="5.5" fill="white" opacity="0.95"/>
        <circle cx="107" cy="150" r="2"   fill="white" opacity="0.4"/>
        <circle cx="187" cy="150" r="2"   fill="white" opacity="0.4"/>
        {/* Eyeliner */}
        <path d="M 88 128 Q 110 120 132 128" stroke="#1A0800" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        <path d="M 168 128 Q 190 120 212 128" stroke="#1A0800" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
        {/* Lashes */}
        {[93,101,110,120,129].map((x, i) => (
          <line key={i} x1={x} y1="129" x2={x - 2 + i} y2="119" stroke="#1A0800" strokeWidth="1.5"/>
        ))}
        {[171,180,190,200,208].map((x, i) => (
          <line key={i} x1={x} y1="129" x2={x - 1 + i} y2="119" stroke="#1A0800" strokeWidth="1.5"/>
        ))}
        {/* Lower lash line */}
        <path d="M 89 161 Q 110 165 131 161" stroke="#C08050" strokeWidth="1.2" fill="none" opacity="0.38"/>
        <path d="M 169 161 Q 190 165 211 161" stroke="#C08050" strokeWidth="1.2" fill="none" opacity="0.38"/>
      </>}

      {/* Nose */}
      <path d="M 150 156 Q 143 175 139 184 Q 150 188 161 184 Q 157 175 150 156" fill="#D4906A" opacity="0.28"/>
      <ellipse cx="150" cy="181" rx="12" ry="9" fill="#E8A060" opacity="0.42"/>
      <ellipse cx="141" cy="185" rx="7"  ry="5" fill="#C07840" opacity="0.32"/>
      <ellipse cx="159" cy="185" rx="7"  ry="5" fill="#C07840" opacity="0.32"/>
      <ellipse cx="150" cy="175" rx="4"  ry="5" fill="white"   opacity="0.18"/>

      {/* Cheek blush */}
      <ellipse cx="85"  cy="184" rx="30" ry="16" fill="#FF9090" opacity="0.14"/>
      <ellipse cx="215" cy="184" rx="30" ry="16" fill="#FF9090" opacity="0.14"/>

      {/* Mouth — variable open amount */}
      {mo < 0.08 ? (
        <>
          <path d="M 121 202 Q 150 222 179 202" stroke="#C8506A" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
          <path d="M 121 202 Q 135 193 150 195 Q 165 193 179 202" fill="#D87890" opacity="0.6"/>
        </>
      ) : (
        <g>
          <ellipse cx="150" cy={205 + mo * 10} rx={27 + mo * 5} ry={2 + mo * 18} fill="#5A0018"/>
          <path d="M 121 200 Q 135 191 150 193 Q 165 191 179 200" fill="#D06878"/>
          <rect x="124" y="197" width="52" height={Math.max(0, mo * 12)} rx="3" fill="white"/>
          <ellipse cx="150" cy={203 + mo * 22} rx="28" ry="5" fill="#C04060" opacity="0.72"/>
          {mo > 0.55 && (
            <ellipse cx="150" cy={209 + mo * 11} rx="14" ry={mo * 9} fill="#FF7088"/>
          )}
        </g>
      )}

      {/* Forehead soft highlight */}
      <ellipse cx="148" cy="112" rx="44" ry="26" fill="white" opacity="0.06"/>

      {/* Sound waves */}
      {speaking && (
        <g>
          <circle cx="252" cy="100" r="10" fill="none" stroke="#8B7FFF" strokeWidth="2.5" opacity="0.9">
            <animate attributeName="r" values="10;24;10" dur="0.85s" repeatCount="indefinite"/>
            <animate attributeName="opacity" values="0.9;0;0.9" dur="0.85s" repeatCount="indefinite"/>
          </circle>
          <circle cx="252" cy="100" r="20" fill="none" stroke="#8B7FFF" strokeWidth="1.8" opacity="0.5">
            <animate attributeName="r" values="20;36;20" dur="0.85s" repeatCount="indefinite" begin="0.22s"/>
            <animate attributeName="opacity" values="0.5;0;0.5" dur="0.85s" repeatCount="indefinite" begin="0.22s"/>
          </circle>
          <circle cx="252" cy="100" r="30" fill="none" stroke="#8B7FFF" strokeWidth="1" opacity="0.22">
            <animate attributeName="r" values="30;46;30" dur="0.85s" repeatCount="indefinite" begin="0.44s"/>
            <animate attributeName="opacity" values="0.22;0;0.22" dur="0.85s" repeatCount="indefinite" begin="0.44s"/>
          </circle>
        </g>
      )}
    </svg>
  );
}

// ─── AI Lesson Player ─────────────────────────────────────────────────────
function LessonPlayer({
  lesson, onComplete, onClose,
}: {
  lesson: typeof LESSONS[0]; onComplete: () => void; onClose: () => void;
}) {
  const [speaking,        setSpeaking]        = useState(false);
  const [started,         setStarted]         = useState(false);
  const [audioLoading,    setAudioLoading]    = useState(false);
  const [done,            setDone]            = useState(false);
  const [lineIdx,         setLineIdx]         = useState(-1);
  const [mouthOpenAmount, setMouthOpenAmount] = useState(0);
  const [blink,           setBlink]           = useState(false);

  const audioRef     = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef  = useRef<AudioContext | null>(null);
  const animFrameRef = useRef<number>(0);

  const script = LESSON_SCRIPTS[lesson.id] ?? ['תוכן השיעור יהיה זמין בקרוב.'];

  // Blink every ~3s
  useEffect(() => {
    const id = setInterval(() => {
      setBlink(true);
      setTimeout(() => setBlink(false), 140);
    }, 2800 + Math.random() * 1800);
    return () => clearInterval(id);
  }, []);

  // Cleanup on unmount
  useEffect(() => () => {
    cancelAnimationFrame(animFrameRef.current);
    audioRef.current?.pause();
    try { audioCtxRef.current?.close(); } catch { /* ignore */ }
    window.speechSynthesis?.cancel();
  }, []);

  // ── Web Audio API lip-sync (reads amplitude in real time) ──
  const setupLipSync = (audio: HTMLAudioElement) => {
    try {
      const ACtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!ACtx) return;
      const ctx = new ACtx() as AudioContext;
      audioCtxRef.current = ctx;
      const src      = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize               = 256;
      analyser.smoothingTimeConstant = 0.65;
      src.connect(analyser);
      analyser.connect(ctx.destination);
      const data = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = 2; i < 18; i++) sum += data[i]; // speech-range bins
        setMouthOpenAmount(Math.min(1, (sum / 16) / 55));
        animFrameRef.current = requestAnimationFrame(loop);
      };
      loop();
    } catch { /* Web Audio not available — mouth stays closed */ }
  };

  // ── Fallback: browser Web Speech API ──
  const fallbackTTS = (text: string) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utter    = new SpeechSynthesisUtterance(text);
    const heVoice  = synth.getVoices().find(v => v.lang.startsWith('he')) ?? null;
    if (heVoice) utter.voice = heVoice;
    utter.lang = 'he-IL'; utter.rate = 0.88; utter.pitch = 1.05;

    const offsets = script.reduce<number[]>((acc, line, i) =>
      [...acc, i === 0 ? 0 : acc[i-1] + script[i-1].length + 1], []);
    utter.onboundary = (e) => {
      if (e.name === 'word' || e.name === 'sentence') {
        const idx = offsets.findLastIndex((o: number) => e.charIndex >= o);
        if (idx >= 0) setLineIdx(idx);
      }
    };
    // Fake lip-sync via interval
    const mId = setInterval(() => setMouthOpenAmount(p => p > 0.3 ? 0 : 0.6), 210);
    const finish = () => { clearInterval(mId); setMouthOpenAmount(0); setSpeaking(false); setDone(true); setLineIdx(script.length - 1); };
    utter.onend   = finish;
    utter.onerror = finish;
    setSpeaking(true);
    synth.speak(utter);
  };

  // ── Main: try OpenAI TTS, fallback to Web Speech ──
  const startLesson = async () => {
    setStarted(true);
    setAudioLoading(true);
    setLineIdx(0);

    const fullText = script.join(' ');

    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: fullText }),
      });
      if (!res.ok) throw new Error('TTS error');

      const blob  = await res.blob();
      const url   = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audioRef.current = audio;

      audio.oncanplay = async () => {
        setAudioLoading(false);
        setSpeaking(true);
        setupLipSync(audio);
        try { await audio.play(); } catch { /* autoplay blocked — user taps play */ }
      };

      // Time-proportional line highlighting
      audio.ontimeupdate = () => {
        if (audio.duration > 0) {
          const pct = audio.currentTime / audio.duration;
          setLineIdx(Math.min(Math.floor(pct * script.length), script.length - 1));
        }
      };

      audio.onended = () => {
        cancelAnimationFrame(animFrameRef.current);
        setMouthOpenAmount(0);
        setSpeaking(false);
        setDone(true);
        setLineIdx(script.length - 1);
        try { audioCtxRef.current?.close(); } catch { /* ignore */ }
        URL.revokeObjectURL(url);
      };
      audio.onerror = () => { setAudioLoading(false); setSpeaking(false); setDone(true); };

    } catch {
      // OpenAI key not set or network error → fall back to Web Speech
      setAudioLoading(false);
      fallbackTTS(fullText);
    }
  };

  const handlePauseResume = () => {
    if (audioRef.current) {
      if (audioRef.current.paused) { audioRef.current.play(); setSpeaking(true); }
      else { audioRef.current.pause(); setSpeaking(false); setMouthOpenAmount(0); }
    } else {
      if (speaking) window.speechSynthesis.pause();
      else          window.speechSynthesis.resume();
      setSpeaking(p => !p);
    }
  };

  const handleSkip = () => {
    audioRef.current?.pause();
    window.speechSynthesis.cancel();
    cancelAnimationFrame(animFrameRef.current);
    setMouthOpenAmount(0);
    setSpeaking(false);
    setDone(true);
    setLineIdx(script.length - 1);
  };

  const handleClose = () => {
    audioRef.current?.pause();
    window.speechSynthesis.cancel();
    onClose();
  };

  const replay = () => {
    audioRef.current?.pause();
    window.speechSynthesis.cancel();
    setStarted(false); setDone(false); setSpeaking(false);
    setLineIdx(-1); setMouthOpenAmount(0); setAudioLoading(false);
  };

  return (
    <div className="detail-overlay fade-in">
      {/* Header */}
      <div className="header">
        <button onClick={handleClose} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:16 }}>✕</button>
        <div style={{ textAlign:'center' }}>
          <div style={{ fontWeight:700 }}>{lesson.icon} {lesson.title}</div>
          <div style={{ fontSize:12, color:'var(--sub)' }}>+{lesson.xp} XP</div>
        </div>
        <div style={{ width:42 }}/>
      </div>

      <div style={{ flex:1, display:'flex', flexDirection:'column', alignItems:'center', padding:'0 20px 24px' }}>
        {/* Avatar */}
        <div style={{ width:186, height:186, marginTop:4, marginBottom:6, position:'relative' }}>
          <AvatarCharacter speaking={speaking} blink={blink} mouthOpenAmount={mouthOpenAmount}/>
          {audioLoading && (
            <div style={{
              position:'absolute', inset:0, background:'rgba(11,11,15,0.72)',
              borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center',
              fontSize:13, color:'var(--primary)', fontWeight:700, letterSpacing:'0.02em',
            }} className="pulse">מכינה שיעור...</div>
          )}
        </div>
        <div style={{ fontSize:12, color:'var(--sub)', marginBottom:12, fontWeight:600, letterSpacing:'0.03em' }}>
          מאיה • מורה לשוק המניות 👩‍🏫
        </div>

        {/* Script display */}
        <div className="card" style={{ width:'100%', padding:16, marginBottom:14, flex:1, overflow:'hidden auto' }}>
          {!started ? (
            <div style={{ textAlign:'center', color:'var(--sub)', fontSize:14, lineHeight:2.2, paddingTop:18 }}>
              לחץ על <strong style={{ color:'var(--primary)' }}>▶ התחל שיעור</strong><br/>ומאיה תלמד אותך!
            </div>
          ) : (
            <div dir="rtl" style={{ display:'flex', flexDirection:'column', gap:6 }}>
              {script.map((line, i) => (
                <div key={i} style={{
                  fontSize:13, lineHeight:1.65,
                  color:      i === lineIdx ? 'var(--text)' : i < lineIdx ? 'var(--sub)' : 'var(--bdr)',
                  fontWeight: i === lineIdx ? 700 : 400,
                  borderRight: i === lineIdx ? '3px solid var(--primary)' : '3px solid transparent',
                  paddingRight: 10,
                  transition: 'color 0.35s, border-color 0.35s',
                }}>{line}</div>
              ))}
            </div>
          )}
        </div>

        {/* Controls */}
        {!started ? (
          <button className="btn btn-primary" style={{ width:'100%', padding:16, fontSize:16 }} onClick={startLesson}>
            ▶&nbsp;&nbsp;התחל שיעור
          </button>
        ) : done ? (
          <div style={{ width:'100%', display:'flex', flexDirection:'column', gap:10 }}>
            <button className="btn btn-primary" style={{ width:'100%', padding:15, fontSize:15 }}
              onClick={() => { onComplete(); handleClose(); }}>
              ✅&nbsp;&nbsp;סיים וקבל {lesson.xp} XP
            </button>
            <button className="btn btn-ghost" style={{ width:'100%', padding:12 }} onClick={replay}>
              🔁&nbsp;&nbsp;נגן מחדש
            </button>
          </div>
        ) : (
          <div style={{ display:'flex', gap:10, width:'100%' }}>
            <button className="btn btn-ghost" style={{ flex:1, padding:14 }} onClick={handlePauseResume}>
              {speaking ? '⏸ השהה' : '▶ המשך'}
            </button>
            <button className="btn btn-ghost" style={{ padding:14 }} onClick={handleSkip}>
              ⏭ דלג
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Sparkline — small weekly price-trend line, own fetch/cache per symbol ──
function Sparkline({ symbol }: { symbol: string }) {
  const [data, setData] = useState<number[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/stocks/chart?symbol=${symbol}&period=1W`);
        if (!res.ok) return;
        const closes: number[] = await res.json();
        if (!cancelled) setData(closes);
      } catch { /* silent */ }
    })();
    return () => { cancelled = true; };
  }, [symbol]);

  if (!data || data.length < 2) {
    return <div className="sparkline" />;
  }
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const W = 56, H = 28;
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * W},${H - ((v - min) / range) * H}`).join(' ');
  const isUp = data[data.length - 1] >= data[0];
  return (
    <svg className="sparkline" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <polyline points={pts} fill="none" stroke={isUp ? 'var(--green)' : 'var(--red)'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// ─── Stock logo — real company logo with emoji fallback on load failure ────
function StockLogo({ symbol }: { symbol: string }) {
  const domain = LOGO_DOMAINS[symbol];
  return (
    <div className="stock-logo">
      {domain && (
        <img
          src={`https://logo.clearbit.com/${domain}?size=80`}
          alt=""
          onError={e => {
            e.currentTarget.style.display = 'none';
            const fb = e.currentTarget.nextElementSibling as HTMLElement | null;
            if (fb) fb.style.display = 'flex';
          }}
        />
      )}
      <span className="stock-logo-fallback" style={{ display: domain ? 'none' : 'flex' }}>
        {LOGOS[symbol] ?? '📈'}
      </span>
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────
export default function App() {
  // Auth
  const [session, setSession] = useState<Session | null | undefined>(undefined); // undefined = loading
  // IMPORTANT: useRef prevents creating a new Supabase client on every render (memory leak)
  const supabaseRef = useRef(supabaseBrowser());
  const supabase = supabaseRef.current;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auth token for API calls
  const token = session?.access_token ?? '';
  const authHeaders = useCallback((): HeadersInit =>
    token ? { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' } : { 'Content-Type': 'application/json' }
  , [token]);
  const tokenRef = useRef(token);
  useEffect(() => { tokenRef.current = token; }, [token]);

  // Core state
  const [tab, setTab] = useState<'home'|'market'|'learn'|'community'>('home');
  const [theme, setTheme] = useState<'dark'|'light'>('dark');
  const [lang, setLang] = useState<'he'|'en'>('he');
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [portfolio, setPortfolio] = useState<Portfolio | null>(null);
  const [loadingQuotes, setLoadingQuotes] = useState(true);
  const [selectedStock, setSelectedStock] = useState<Quote | null>(null);
  const [toast, setToast] = useState<{ msg:string; type:'success'|'error' } | null>(null);
  const [searchQ, setSearchQ] = useState('');
  const [showProfile, setShowProfile] = useState(false);

  // Sector browsing + watchlist
  const [selectedSector, setSelectedSector] = useState<string | null>(null);
  const [showWatchlist, setShowWatchlist] = useState(false);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [watchlistLoading, setWatchlistLoading] = useState(false);
  const [pendingWatchSel, setPendingWatchSel] = useState<Record<string, boolean>>({});

  // Trade panel
  const [tradeMode, setTradeMode] = useState<'buy'|'sell'>('buy');
  const [tradeShares, setTradeShares] = useState('1');
  const [tradingLoading, setTradingLoading] = useState(false);

  // Chart
  const [chartPeriod, setChartPeriod] = useState<'1D'|'1W'|'1M'|'3M'>('1D');
  const [chartData, setChartData] = useState<number[]>([]);
  const [chartLoading, setChartLoading] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Trade success confirmation
  const [tradeSuccess, setTradeSuccess] = useState<{ action: 'buy'|'sell'; symbol: string; shares: number; total: number } | null>(null);

  // Active lesson
  const [activeLesson, setActiveLesson] = useState<typeof LESSONS[0] | null>(null);

  // Community
  const [communityPosts,  setCommunityPosts]  = useState<CommunityPost[]>([]);
  const [communityLoading,setCommunityLoading]= useState(false);
  const [showComposePost, setShowComposePost] = useState(false);
  const [newPostContent,  setNewPostContent]  = useState('');
  const [newPostType,     setNewPostType]     = useState<'text'|'idea'|'trade'>('text');

  // Friends
  const [showFriends,        setShowFriends]        = useState(false);
  const [friendsData,        setFriendsData]        = useState<FriendsData | null>(null);
  const [friendsLoading,     setFriendsLoading]     = useState(false);
  const [friendEmailInput,   setFriendEmailInput]   = useState('');
  const [friendRequestLoading, setFriendRequestLoading] = useState(false);
  const [friendRequestMsg,   setFriendRequestMsg]   = useState('');

  // Avatar + predictions
  const [userAvatar,        setUserAvatar]        = useState<UserAvatar | null>(null);
  const [ownedItems,        setOwnedItems]        = useState<OwnedItem[]>([]);
  const [showAvatarSetup,   setShowAvatarSetup]   = useState(false);
  const [setupGender,       setSetupGender]       = useState<'bull'|'bear'|null>(null);
  const [avatarSetupLoading,setAvatarSetupLoading]= useState(false);
  const [showWardrobe,      setShowWardrobe]      = useState(false);
  const [wardrobeCat,       setWardrobeCat]       = useState<'hat'|'jacket'|'accessory'|'background'|'shoes'>('hat');
  const [showAvatarModal,   setShowAvatarModal]   = useState(false);
  const [unboxingItems,     setUnboxingItems]     = useState<AvatarItem[]>([]);
  const [todayPredictions,  setTodayPredictions]  = useState<Record<string,'up'|'down'>>({});
  const [predictionSubmitted,setPredictionSubmitted]= useState(false);
  const [resolvedPredictions,setResolvedPredictions]= useState<DailyPrediction[]>([]);

  // i18n
  const T: Record<string, Record<string, string>> = {
    he: {
      home:'בית', market:'שוק', learn:'למידה', community:'קהילה',
      balance:'יתרה', portfolio:'תיק', totalReturn:'תשואה כוללת',
      buy:'קנה', sell:'מכור', shares:'מניות', execute:'בצע עסקה',
      noBalance:'אין מספיק יתרה', noShares:'אין מספיק מניות',
      lessons:'שיעורים', leaderboard:'דירוג', feed:'פיד',
      marketCap:'שווי שוק', volume:'מחזור', pe:'P/E',
      eps:'EPS', beta:'Beta', dividend:'דיבידנד',
      high52:'שיא 52ש', low52:'שפל 52ש',
      settings:'הגדרות', theme:'מצב תצוגה', language:'שפה',
      successBuy:'✅ קנייה בוצעה!', successSell:'✅ מכירה בוצעה!',
    },
    en: {
      home:'Home', market:'Market', learn:'Learn', community:'Community',
      balance:'Balance', portfolio:'Portfolio', totalReturn:'Total Return',
      buy:'Buy', sell:'Sell', shares:'Shares', execute:'Execute Trade',
      noBalance:'Insufficient balance', noShares:'Insufficient shares',
      lessons:'Lessons', leaderboard:'Leaderboard', feed:'Feed',
      marketCap:'Market Cap', volume:'Volume', pe:'P/E',
      eps:'EPS', beta:'Beta', dividend:'Dividend',
      high52:'52W High', low52:'52W Low',
      settings:'Settings', theme:'Theme', language:'Language',
      successBuy:'✅ Buy executed!', successSell:'✅ Sell executed!',
    },
  };
  const t = (k: string) => T[lang][k] ?? k;

  // ── Data fetching ────────────────────────────────────────────────────────
  const fetchQuotes = useCallback(async () => {
    try {
      const res = await fetch('/api/stocks/quotes');
      if (!res.ok) throw new Error();
      const data: Quote[] = await res.json();
      setQuotes(data);
    } catch { /* keep previous data */ }
    finally { setLoadingQuotes(false); }
  }, []);

  const fetchPortfolio = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    try {
      const res = await fetch('/api/portfolio', {
        headers: { 'Authorization': `Bearer ${t}`, 'Content-Type': 'application/json' },
      });
      if (!res.ok) throw new Error();
      const data: Portfolio = await res.json();
      setPortfolio(data);
    } catch { /* silent */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // stable — reads token via ref, no re-creation on token change

  const fetchChart = useCallback(async (sym: string, period: string) => {
    setChartLoading(true);
    try {
      const res = await fetch(`/api/stocks/chart?symbol=${sym}&period=${period}`);
      if (!res.ok) throw new Error();
      const closes: number[] = await res.json();
      setChartData(closes);
    } catch {
      setChartData([]);
    } finally {
      setChartLoading(false);
    }
  }, []);

  const fetchAvatar = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    try {
      const res = await fetch('/api/avatar', { headers: { 'Authorization': `Bearer ${t}` } });
      if (!res.ok) return;
      const data = await res.json();
      setUserAvatar(data.avatar);
      setOwnedItems(data.ownedItems ?? []);
      if (!data.avatar || !data.avatar.setup_done) setShowAvatarSetup(true);
    } catch { /* silent */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchTodayPredictions = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    try {
      const res = await fetch('/api/predictions', { headers: { 'Authorization': `Bearer ${t}` } });
      if (!res.ok) return;
      const data = await res.json();
      const preds: DailyPrediction[] = data.predictions ?? [];
      if (preds.length > 0) {
        setPredictionSubmitted(true);
        setResolvedPredictions(preds);
        // Pre-fill selections from submitted predictions
        const selections: Record<string,'up'|'down'> = {};
        preds.forEach(p => { selections[p.symbol] = p.direction; });
        setTodayPredictions(selections);
      }
    } catch { /* silent */ }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleAvatarSetup = async (gender: 'bull'|'bear') => {
    setAvatarSetupLoading(true);
    try {
      const res = await fetch('/api/avatar', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ action: 'setup', gender }),
      });
      if (!res.ok) return;
      const data = await res.json();
      setUserAvatar(data.avatar);
      setOwnedItems(data.ownedItems ?? []);
      setShowAvatarSetup(false);
      if (data.newItems?.length) setUnboxingItems(data.newItems);
    } catch { /* silent */ }
    finally { setAvatarSetupLoading(false); }
  };

  const handleEquip = async (category: string, itemId: string | null) => {
    try {
      await fetch('/api/avatar', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ action: 'equip', category, item_id: itemId }),
      });
      setUserAvatar(prev => prev ? {
        ...prev, [`equipped_${category}`]: itemId
      } : prev);
    } catch { /* silent */ }
  };

  const handleSubmitPredictions = async () => {
    const predsArr = Object.entries(todayPredictions).map(([symbol, direction]) => {
      const q = quotes.find(x => x.symbol === symbol);
      return { symbol, direction, price: q?.price };
    });
    if (!predsArr.length) return;
    try {
      const res = await fetch('/api/predictions', {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ predictions: predsArr }),
      });
      if (res.ok) {
        const data = await res.json();
        setPredictionSubmitted(true);
        setResolvedPredictions(data.predictions ?? []);
      }
    } catch { /* silent */ }
  };

  // Initial load + poll (stable — fetchQuotes and fetchPortfolio have no deps now)
  useEffect(() => {
    fetchQuotes();
    const id = setInterval(fetchQuotes, 60_000); // 60s to be gentle on Yahoo Finance
    return () => clearInterval(id);
  }, [fetchQuotes]);

  // Load portfolio once token is available
  useEffect(() => {
    if (token) fetchPortfolio();
  }, [token, fetchPortfolio]);

  // Load avatar + predictions once token is available
  useEffect(() => {
    if (token) {
      fetchAvatar();
      fetchTodayPredictions();
    }
  }, [token, fetchAvatar, fetchTodayPredictions]);

  // Chart when stock selected
  useEffect(() => {
    if (selectedStock) fetchChart(selectedStock.symbol, chartPeriod);
  }, [selectedStock, chartPeriod, fetchChart]);

  // Draw chart on canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || chartData.length < 2) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth;
    const H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, W, H);
    const min = Math.min(...chartData);
    const max = Math.max(...chartData);
    const range = max - min || 1;
    const pad = 20;
    const isUp = chartData[chartData.length - 1] >= chartData[0];
    const color = isUp ? '#7EF658' : '#FF4D6D';

    const xOf = (i: number) => pad + (i / (chartData.length - 1)) * (W - pad * 2);
    const yOf = (v: number) => H - pad - ((v - min) / range) * (H - pad * 2);

    // Gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, color + '33');
    grad.addColorStop(1, color + '00');
    ctx.beginPath();
    chartData.forEach((v, i) => i === 0 ? ctx.moveTo(xOf(i), yOf(v)) : ctx.lineTo(xOf(i), yOf(v)));
    ctx.lineTo(xOf(chartData.length - 1), H);
    ctx.lineTo(xOf(0), H);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    chartData.forEach((v, i) => i === 0 ? ctx.moveTo(xOf(i), yOf(v)) : ctx.lineTo(xOf(i), yOf(v)));
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, [chartData]);

  // Theme
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Lang / RTL
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);

  // ── Toast helper ──────────────────────────────────────────────────────────
  const showToast = (msg: string, type: 'success'|'error' = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 5000);
  };

  // ── Trade execution ────────────────────────────────────────────────────────
  const executeTrade = async () => {
    if (!selectedStock) return;
    const shares = parseFloat(tradeShares);
    if (!shares || shares <= 0) { showToast('הכנס מספר מניות תקין', 'error'); return; }

    setTradingLoading(true);
    try {
      const res = await fetch('/api/trades', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: tradeMode, symbol: selectedStock.symbol, shares }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error === 'insufficient_balance' ? t('noBalance')
          : data.error === 'insufficient_shares' ? t('noShares')
          : data.error;
        showToast(errMsg, 'error');
        return;
      }
      const confirmedShares = parseFloat(tradeShares);
      const confirmedTotal  = selectedStock ? confirmedShares * selectedStock.price : 0;
      setTradeSuccess({ action: tradeMode, symbol: selectedStock.symbol, shares: confirmedShares, total: confirmedTotal });
      await fetchPortfolio();
      setTradeShares('1');
      setTimeout(() => {
        setTradeSuccess(null);
        setSelectedStock(null);
        setTab('home');
      }, 3000);
    } catch {
      showToast('שגיאה בביצוע עסקה', 'error');
    } finally {
      setTradingLoading(false);
    }
  };

  // ── Derived ────────────────────────────────────────────────────────────────
  const filteredQuotes = quotes.filter(q => {
    if (!searchQ) return false;
    const s = searchQ.toLowerCase();
    return q.symbol.toLowerCase().includes(s) || q.name.toLowerCase().includes(s);
  });

  const xpInLevel = portfolio ? portfolio.xp % 500 : 0;
  const xpPct = (xpInLevel / 500) * 100;
  const holding = selectedStock ? portfolio?.holdings[selectedStock.symbol] : null;

  // ─── Views ──────────────────────────────────────────────────────────────

  // HOME TAB
  const HomeTab = () => {
    const ms       = getMarketStatus();
    const gr       = getGreeting();
    const username = session?.user?.user_metadata?.username ?? 'שחקן';
    const timeStr  = ms.nextTime.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });

    // Rotate 3 stocks to predict daily
    const predStocks = (() => {
      if (quotes.length < 3) return quotes.slice(0, 3);
      const dayIdx = Math.floor(Date.now() / 86400000);
      const sorted = [...quotes].sort((a, b) => a.symbol.localeCompare(b.symbol));
      const start  = dayIdx % (sorted.length - 2);
      return sorted.slice(start, start + 3);
    })();

    return (
    <div className="fade-in">
      {/* Greeting + market status */}
      <div style={{ padding:'12px 16px 0' }}>
        <div className="card" style={{ padding:'13px 16px', borderColor: ms.isOpen ? 'rgba(139,127,255,0.35)' : 'var(--bdr)', background: ms.isOpen ? 'rgba(139,127,255,0.05)' : 'var(--card)' }}>
          <div className="row" style={{ marginBottom:6 }}>
            <span style={{ fontSize:14, fontWeight:600 }}>{gr.emoji} {gr.text}, {username}!</span>
            <span className="spacer"/>
            <span style={{ fontSize:12, color:'var(--sub)' }}>יום {gr.day}</span>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:7 }}>
            <span style={{ width:7, height:7, borderRadius:'50%', background: ms.isOpen ? 'var(--primary)' : 'var(--sub)', flexShrink:0, display:'inline-block' }}/>
            <span style={{ fontSize:12, color: ms.isOpen ? 'var(--primary)' : 'var(--sub)' }}>
              {ms.isWeekend
                ? `שוק סגור · ${ms.nextLabel} ${timeStr}`
                : ms.isOpen
                ? `שוק פתוח · ${ms.nextLabel} ${timeStr}`
                : `שוק סגור · ${ms.nextLabel} ${timeStr}`}
            </span>
          </div>
        </div>
      </div>

      {/* Portfolio summary card */}
      <div style={{ padding:'12px 16px 8px' }}>
        <div className="card" style={{ padding:'20px' }}>
          <div className="row" style={{ marginBottom:'8px' }}>
            <span style={{ fontSize:12, color:'var(--sub)' }}>
              {portfolio && Object.keys(portfolio.holdings).length > 0 ? 'שווי מניות בתיק' : 'יתרה זמינה'}
            </span>
          </div>
          <div style={{ fontSize:32, fontWeight:800, marginBottom:4 }}>
            ${fmt(
              portfolio
                ? (Object.keys(portfolio.holdings).length > 0 ? portfolio.summary.totalMarketValue : portfolio.balance)
                : 10000
            )}
          </div>
          {portfolio && Object.keys(portfolio.holdings).length > 0 ? (
            <span className={`badge ${portfolio.summary.totalReturn >= 0 ? 'badge-green' : 'badge-red'}`}>
              {portfolio.summary.totalReturn >= 0 ? '▲' : '▼'}
              ${Math.abs(portfolio.summary.totalReturn).toFixed(2)} ({portfolio.summary.totalReturnPct.toFixed(2)}%)
            </span>
          ) : (
            <span style={{ fontSize:12, color:'var(--sub)' }}>מוכן להשקיע! ↓</span>
          )}
          <div style={{ marginTop:16, marginBottom:6 }}>
            <div className="row" style={{ marginBottom:4 }}>
              <span style={{ fontSize:12, color:'var(--sub)' }}>Level {portfolio?.level ?? 1} • {xpInLevel}/500 XP</span>
              <span className="spacer"/>
              <span style={{ fontSize:12, color:'var(--primary)' }}>{portfolio?.xp ?? 60} XP</span>
            </div>
            <div className="xp-bar-track">
              <div className="xp-bar-fill" style={{ width:`${xpPct}%` }}/>
            </div>
          </div>
        </div>
      </div>

      {/* 🎯 Daily Predictions widget */}
      {!ms.isWeekend && (
        <div style={{ padding:'10px 16px 0' }}>
          <div className="card" style={{
            padding:16,
            borderColor: predictionSubmitted ? 'rgba(139,127,255,0.3)' : 'var(--bdr)',
          }}>
            <div className="row" style={{ marginBottom:10 }}>
              <span style={{ fontWeight:700, fontSize:14 }}>🎯 תחזית יומית</span>
              <span className="spacer"/>
              {predictionSubmitted
                ? <span className="badge badge-primary">✓ הוגש</span>
                : <span style={{ fontSize:11, color:'var(--sub)' }}>+10–15 נקודות</span>
              }
            </div>

            {predictionSubmitted && resolvedPredictions.length > 0 ? (
              resolvedPredictions.map(p => (
                <div key={p.id} className="row" style={{ marginBottom:8, gap:8 }}>
                  <span style={{ fontWeight:700, fontSize:13, minWidth:46 }}>{p.symbol}</span>
                  <span style={{ fontSize:12, color:'var(--sub)', flex:1 }}>
                    {p.direction === 'up' ? '🐂 עלה' : '🐻 ירד'}
                  </span>
                  {p.result
                    ? <span className={`badge ${p.result === 'correct' ? 'badge-green' : 'badge-red'}`}>
                        {p.result === 'correct' ? `✓ +${p.points_earned}` : '✗'}
                      </span>
                    : <span style={{ fontSize:11, color:'var(--sub)' }}>ממתין לסגירה</span>
                  }
                </div>
              ))
            ) : predictionSubmitted ? (
              <div style={{ textAlign:'center', padding:'6px 0', color:'var(--sub)', fontSize:13 }}>
                ✅ תחזיות נשלחו — תוצאות יוצגו בסוף יום המסחר
              </div>
            ) : quotes.length > 0 ? (
              <>
                {predStocks.map(q => (
                  <div key={q.symbol} className="row" style={{ marginBottom:10, gap:6 }}>
                    <div style={{ flex:1 }}>
                      <div style={{ fontSize:13, fontWeight:700 }}>{q.symbol}</div>
                      <div style={{ fontSize:11, color:'var(--sub)' }}>${fmt(q.price)}</div>
                    </div>
                    <button
                      style={{
                        padding:'6px 10px', fontSize:12, borderRadius:8, cursor:'pointer',
                        background: todayPredictions[q.symbol] === 'up' ? '#7EF658' : 'var(--card2)',
                        color:      todayPredictions[q.symbol] === 'up' ? '#000'    : 'var(--text)',
                        border:     `1px solid ${todayPredictions[q.symbol] === 'up' ? '#7EF658' : 'var(--bdr)'}`,
                        fontWeight: 700, transition:'all 0.15s',
                      }}
                      onClick={() => setTodayPredictions(p => ({ ...p, [q.symbol]: 'up' }))}>
                      🐂 עלה
                    </button>
                    <button
                      style={{
                        padding:'6px 10px', fontSize:12, borderRadius:8, cursor:'pointer',
                        background: todayPredictions[q.symbol] === 'down' ? '#FF4D6D' : 'var(--card2)',
                        color:      todayPredictions[q.symbol] === 'down' ? '#fff'    : 'var(--text)',
                        border:     `1px solid ${todayPredictions[q.symbol] === 'down' ? '#FF4D6D' : 'var(--bdr)'}`,
                        fontWeight: 700, transition:'all 0.15s',
                      }}
                      onClick={() => setTodayPredictions(p => ({ ...p, [q.symbol]: 'down' }))}>
                      🐻 ירד
                    </button>
                  </div>
                ))}
                <button
                  className="btn btn-primary"
                  style={{ width:'100%', marginTop:4, fontSize:14 }}
                  onClick={handleSubmitPredictions}
                  disabled={Object.keys(todayPredictions).length === 0}>
                  שלח תחזית
                </button>
              </>
            ) : (
              <div className="pulse" style={{ textAlign:'center', color:'var(--sub)', fontSize:13, padding:'6px 0' }}>
                טוען נתונים...
              </div>
            )}
          </div>
        </div>
      )}

      {/* Holdings (prominent) or first-buy CTA */}
      {portfolio && Object.keys(portfolio.holdings).length > 0 ? (
        <>
          <div className="section-label">התיק שלי 💼</div>
          <div className="card" style={{ margin:'0 16px', padding:0 }}>
            {Object.values(portfolio.holdings).map(h => {
              const q = quotes.find(x => x.symbol === h.symbol);
              const pnl = h.unrealizedPnl ?? 0;
              const pct = h.unrealizedPct ?? 0;
              return (
                <div key={h.symbol} className="stock-row" onClick={() => q && openDetail(q)}>
                  <StockLogo symbol={h.symbol} />
                  <div className="stock-info">
                    <div className="stock-sym">{h.symbol}</div>
                    <div className="stock-name">{h.shares} מניות • קניתי ב-${fmt(h.avgPrice)}</div>
                  </div>
                  <div className="stock-price-col">
                    <div className="stock-price">${fmt(h.marketValue ?? 0)}</div>
                    <div className={pnl >= 0 ? 'pct-up' : 'pct-down'} style={{ fontSize:12, fontWeight:600 }}>
                      {pnl >= 0 ? '+' : ''}{fmt(pnl)} ({pct >= 0 ? '+' : ''}{pct.toFixed(1)}%)
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div style={{ padding:'8px 16px 0' }}>
            <div className="card" style={{ padding:'12px 16px' }}>
              <div className="row">
                <div>
                  <div style={{ fontSize:11, color:'var(--sub)', marginBottom:2 }}>יתרה זמינה לקנייה</div>
                  <div style={{ fontSize:17, fontWeight:700 }}>${fmt(portfolio.balance)}</div>
                </div>
                <span className="spacer"/>
                <button className="btn btn-primary" style={{ padding:'8px 16px', fontSize:13 }}
                  onClick={() => setTab('market')}>קנה עוד ›</button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div style={{ padding:'0 16px 8px', display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
          <div className="card" style={{ padding:'14px' }}>
            <div style={{ fontSize:11, color:'var(--sub)', marginBottom:4 }}>יתרה</div>
            <div style={{ fontSize:18, fontWeight:700 }}>${fmt(portfolio?.balance ?? 10000)}</div>
          </div>
          <button className="card" style={{ padding:'14px', background:'rgba(139,127,255,.1)', border:'1px solid var(--primary)', cursor:'pointer', textAlign:'center' }}
            onClick={() => setTab('market')}>
            <div style={{ fontSize:20, marginBottom:4 }}>📈</div>
            <div style={{ fontSize:12, fontWeight:700, color:'var(--primary)' }}>קנה מנייה ראשונה</div>
          </button>
        </div>
      )}

      {/* Daily missions */}
      <div className="section-label">משימות יומיות</div>
      <div className="card" style={{ margin:'0 16px', padding:'8px 0' }}>
        {MISSIONS.map(m => {
          const done = m.id === 'm1'
            ? (portfolio?.lessonsCompleted.length ?? 0) > 0
            : m.id === 'm2'
            ? (portfolio?.transactions.length ?? 0) > 0
            : Object.keys(portfolio?.holdings ?? {}).length >= 3;
          return (
            <div key={m.id} className="row" style={{ padding:'12px 16px', borderBottom:'1px solid var(--bdr)', cursor:'pointer' }}
              onClick={() => setTab(m.tab)}>
              <span style={{ fontSize:20, marginInlineEnd:12 }}>{m.icon}</span>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:13, fontWeight:600 }}>{m.text}</div>
                <div style={{ fontSize:11, color:'var(--sub)' }}>+{m.xp} XP</div>
              </div>
              {done
                ? <span style={{ fontSize:18 }}>✅</span>
                : <span className="badge badge-gold">{m.xp} XP</span>
              }
            </div>
          );
        })}
      </div>

      {/* Top movers */}
      {quotes.length > 0 && (
        <>
          <div className="section-label">מניות מובילות</div>
          <div className="card" style={{ margin:'0 16px', padding:0 }}>
            {[...quotes].sort((a,b) => Math.abs(b.changePct) - Math.abs(a.changePct)).slice(0,4).map(q => (
              <div key={q.symbol}>{StockRow({ q })}</div>
            ))}
          </div>
        </>
      )}

    </div>
    );
  };

  // MARKET TAB
  const MarketTab = () => (
    <div className="fade-in">
      <div style={{ padding:'12px 16px 0' }}>
        <input
          type="text"
          placeholder="חפש מנייה..."
          value={searchQ}
          onChange={e => setSearchQ(e.target.value)}
          style={{ marginBottom:10 }}
        />
      </div>

      {searchQ ? (
        <div className="card" style={{ margin:'0 16px', padding:0 }}>
          {loadingQuotes
            ? Array.from({length:6}).map((_,i) => (
                <div key={i} className="stock-row" style={{ opacity:.4 }}>
                  <div className="stock-logo pulse" style={{ background:'var(--bdr)' }}/>
                  <div className="stock-info">
                    <div style={{ height:13, width:40, background:'var(--bdr)', borderRadius:4, marginBottom:6 }} className="pulse"/>
                    <div style={{ height:11, width:90, background:'var(--bdr)', borderRadius:4 }} className="pulse"/>
                  </div>
                </div>
              ))
            : filteredQuotes.length > 0
              ? filteredQuotes.map(q => <StockRow key={q.symbol} q={q} />)
              : <div style={{ padding:'28px', textAlign:'center', color:'var(--sub)', fontSize:13 }}>לא נמצאו תוצאות</div>
          }
        </div>
      ) : (
        <>
          <div style={{ padding:'0 16px' }}>
            <button className="card" style={{ width:'100%', padding:'14px 16px', cursor:'pointer', display:'flex', alignItems:'center', gap:12, background:'rgba(139,127,255,.08)', border:'1px solid var(--primary)' }}
              onClick={() => setShowWatchlist(true)}>
              <span style={{ fontSize:22 }}>⭐</span>
              <span style={{ flex:1, textAlign:'right' }}>
                <div style={{ fontWeight:700, fontSize:14 }}>הרשימה שלי</div>
                <div style={{ fontSize:12, color:'var(--sub)' }}>{watchlist.length} מניות במעקב</div>
              </span>
              <span style={{ color:'var(--sub)' }}>›</span>
            </button>
          </div>

          <div className="section-label">סקטורים</div>
          <div className="card" style={{ margin:'0 16px', padding:0 }}>
            {SECTOR_META.map(s => {
              const count = quotes.filter(q => SECTORS[q.symbol] === s.key).length;
              return (
                <div key={s.key} className="sector-card" onClick={() => openSector(s.key)}>
                  <div className="sector-emoji">{s.emoji}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ fontWeight:700, fontSize:14 }}>{s.label}</div>
                    <div style={{ fontSize:12, color:'var(--sub)' }}>{count} מניות</div>
                  </div>
                  <span style={{ color:'var(--sub)' }}>›</span>
                </div>
              );
            })}
          </div>
        </>
      )}
      <div style={{ height:16 }}/>
    </div>
  );

  // LEARN TAB
  const LearnTab = () => (
    <div className="fade-in">
      <div style={{ padding:'16px' }}>
        <div className="card" style={{ padding:'14px 16px', marginBottom:16 }}>
          <div style={{ fontSize:13, color:'var(--sub)', marginBottom:4 }}>{t('lessons')} הושלמו</div>
          <div className="row" style={{ gap:8 }}>
            <div style={{ fontSize:24, fontWeight:800 }}>
              {portfolio?.lessonsCompleted.length ?? 0}/{LESSONS.length}
            </div>
            <div className="xp-bar-track" style={{ flex:1 }}>
              <div className="xp-bar-fill"
                style={{ width:`${((portfolio?.lessonsCompleted.length ?? 0)/LESSONS.length)*100}%` }}/>
            </div>
          </div>
        </div>
      </div>
      <div className="card" style={{ margin:'0 16px', padding:0 }}>
        {LESSONS.map((l, i) => {
          const done = portfolio?.lessonsCompleted.includes(l.id) ?? false;
          const locked = !done && i > 0 && !(portfolio?.lessonsCompleted.includes(LESSONS[i-1].id) ?? false);
          return (
            <div key={l.id} className="lesson-card" onClick={() => !locked && setActiveLesson(l)}>
              <div className={`lesson-icon-wrap ${done?'done':locked?'locked':'open'}`}>
                {locked ? '🔒' : l.icon}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontSize:14, fontWeight:600, marginBottom:2 }}>{l.title}</div>
                <div style={{ fontSize:12, color:'var(--sub)' }}>{l.time} • +{l.xp} XP</div>
              </div>
              {done ? <span>✅</span>
                : locked ? <span style={{ fontSize:12, color:'var(--sub)' }}>נעול</span>
                : <span className="badge badge-blue">▶ צפה</span>
              }
            </div>
          );
        })}
      </div>
      <div style={{ height:16 }}/>
    </div>
  );

  // COMMUNITY TAB
  const CommunityTab = () => {
    const myName = session?.user?.user_metadata?.username ?? 'אתה';
    const top5 = [
      { name:'אלי לוי', emoji:'🦁', ret:24.7 },
      { name:'מאיה כהן', emoji:'🦊', ret:18.2 },
      { name:'רון ברק', emoji:'🐯', ret:12.9 },
      { name:'שירה דוד', emoji:'🦋', ret:9.4 },
      { name: myName, emoji:'🧑‍💼', ret: portfolio?.summary.totalReturnPct ?? 0 },
    ].sort((a,b) => b.ret - a.ret);

    return (
      <div className="fade-in">
        {/* Compose button + add friend */}
        <div className="row" style={{ padding:'12px 16px 8px', gap:8 }}>
          <button className="card" style={{ flex:1, padding:'12px 14px', cursor:'pointer', display:'flex', alignItems:'center', gap:10, background:'var(--card)' }}
            onClick={() => setShowComposePost(true)}>
            <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--card2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>
              🧑‍💼
            </div>
            <span style={{ fontSize:13, color:'var(--sub)', flex:1, textAlign:'right' }}>שתף משהו עם הקהילה...</span>
            <span style={{ fontSize:18 }}>✏️</span>
          </button>
          <button className="card" style={{ width:48, height:48, padding:0, cursor:'pointer', display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0, background:'var(--card)' }}
            onClick={() => setShowFriends(true)} aria-label="הוסף חברים">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <circle cx="10" cy="7.5" r="3.5" fill="var(--sub)"/>
              <path d="M3.5 19c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" stroke="var(--sub)" strokeWidth="1.8" strokeLinecap="round" fill="none"/>
              <circle cx="18" cy="17" r="4.2" fill="var(--card2)" stroke="var(--primary)" strokeWidth="1.5"/>
              <path d="M18 15v4M16 17h4" stroke="var(--primary)" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </button>
        </div>

        {/* Leaderboard */}
        <div className="section-label">{t('leaderboard')}</div>
        <div className="card" style={{ margin:'0 16px 4px', padding:0 }}>
          {top5.map((u, i) => (
            <div key={u.name} className="row" style={{ padding:'12px 16px', borderBottom:'1px solid var(--bdr)' }}>
              <div style={{ fontSize:18, fontWeight:800, width:28, color: i===0 ? 'var(--gold)' : 'var(--sub)' }}>
                {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}
              </div>
              <div style={{ fontSize:20, marginInline:'8px' }}>{u.emoji}</div>
              <div style={{ flex:1, fontSize:14, fontWeight:600 }}>{u.name}</div>
              <span className={`badge ${u.ret >= 0 ? 'badge-green' : 'badge-red'}`}>
                {u.ret >= 0 ? '+' : ''}{u.ret.toFixed(1)}%
              </span>
            </div>
          ))}
        </div>

        {/* Social feed */}
        <div className="section-label">{t('feed')}</div>
        {communityLoading ? (
          <div style={{ padding:'28px', textAlign:'center', color:'var(--sub)' }} className="pulse">טוען פיד...</div>
        ) : communityPosts.length === 0 ? (
          <div style={{ padding:'36px 24px', textAlign:'center' }}>
            <div style={{ fontSize:40, marginBottom:10 }}>💬</div>
            <div style={{ fontSize:14, color:'var(--sub)', marginBottom:6 }}>הפיד עדיין ריק</div>
            <div style={{ fontSize:12, color:'var(--sub)' }}>לחץ על ✏️ למעלה והיה הראשון לשתף!</div>
          </div>
        ) : (
          communityPosts.map(post => (
            <FeedPost key={post.id} post={post} token={token} />
          ))
        )}
        <div style={{ height:16 }}/>
      </div>
    );
  };

  // ── Stock row component ──────────────────────────────────────────────────
  const StockRow = ({ q }: { q: Quote }) => (
    <div className="stock-row" onClick={() => openDetail(q)}>
      <StockLogo symbol={q.symbol} />
      <div className="stock-info">
        <div className="stock-sym">{q.symbol}</div>
        <div className="stock-name">{q.name}</div>
      </div>
      <div className="stock-price-col">
        <div className="stock-price">${fmt(q.price)}</div>
        <div className={`badge ${q.changePct >= 0 ? 'badge-green' : 'badge-red'}`} style={{ marginTop:3 }}>
          {q.changePct >= 0 ? '+' : ''}{q.changePct.toFixed(2)}%
        </div>
      </div>
    </div>
  );

  // ── Open stock detail ────────────────────────────────────────────────────
  const openDetail = (q: Quote) => {
    setSelectedStock(q);
    setChartPeriod('1D');
    setTradeShares('1');
    setTradeMode('buy');
    setTradeSuccess(null);
  };

  // ── Complete lesson ─────────────────────────────────────────────────────
  const completeLesson = async (lessonId: string) => {
    try {
      await fetch('/api/portfolio', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ lessonId }),
      });
      await fetchPortfolio();
      showToast('🎓 שיעור הושלם! +50 XP');
    } catch { /* silent */ }
  };

  // ── Community ────────────────────────────────────────────────────────────
  const fetchCommunityPosts = useCallback(async () => {
    setCommunityLoading(true);
    try {
      const res = await fetch('/api/community/posts', {
        headers: { Authorization: `Bearer ${tokenRef.current}` },
      });
      if (res.ok) setCommunityPosts(await res.json());
    } catch { /* silent */ }
    finally { setCommunityLoading(false); }
  }, []);

  const submitPost = async () => {
    if (!newPostContent.trim()) return;
    const username = session?.user?.user_metadata?.username ?? 'שחקן';
    const res = await fetch('/api/community/posts', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({ content: newPostContent, post_type: newPostType, username }),
    });
    if (res.ok) {
      const post = await res.json();
      setCommunityPosts(p => [post, ...p]);
      setNewPostContent('');
      setShowComposePost(false);
    }
  };

  // Fetch community feed whenever the community tab becomes active
  useEffect(() => {
    if (tab === 'community' && token) fetchCommunityPosts();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, token]);

  // ── Friends ──────────────────────────────────────────────────────────────
  const fetchFriends = useCallback(async () => {
    setFriendsLoading(true);
    try {
      const res = await fetch('/api/friends', { headers: { Authorization: `Bearer ${tokenRef.current}` } });
      if (res.ok) setFriendsData(await res.json());
    } catch { /* silent */ }
    finally { setFriendsLoading(false); }
  }, []);

  useEffect(() => {
    if (showFriends && token) fetchFriends();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showFriends, token]);

  const sendFriendRequest = async () => {
    const email = friendEmailInput.trim();
    if (!email) return;
    setFriendRequestLoading(true);
    setFriendRequestMsg('');
    try {
      const res = await fetch('/api/friends', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFriendRequestMsg(data.error ?? 'שגיאה, נסה שוב');
      } else if (data.status === 'accepted') {
        setFriendRequestMsg('🎉 עכשיו אתם חברים!');
        setFriendEmailInput('');
        fetchFriends();
      } else if (data.status === 'already_friends') {
        setFriendRequestMsg('כבר חברים 🙂');
      } else if (data.status === 'already_pending') {
        setFriendRequestMsg('כבר שלחת בקשה למשתמש הזה');
      } else {
        setFriendRequestMsg('✅ בקשת חברות נשלחה!');
        setFriendEmailInput('');
      }
    } catch { setFriendRequestMsg('שגיאה, נסה שוב'); }
    finally { setFriendRequestLoading(false); }
  };

  const respondToFriendRequest = async (requestId: string, action: 'accept'|'reject') => {
    setFriendsData(d => d ? { ...d, incoming: d.incoming.filter(r => r.requestId !== requestId) } : d);
    try {
      await fetch('/api/friends/respond', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ requestId, action }) });
    } finally { fetchFriends(); }
  };

  const copyInviteLink = async () => {
    if (!friendsData?.inviteCode) return;
    const url = `${window.location.origin}/?invite=${friendsData.inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast('🔗 הלינק הועתק! שלח אותו לחבר', 'success');
    } catch {
      showToast('לא הצלחנו להעתיק את הלינק', 'error');
    }
  };

  // Redeem an invite code found in the URL (?invite=CODE) once we have a session
  useEffect(() => {
    if (!token) return;
    const url = new URL(window.location.href);
    const code = url.searchParams.get('invite');
    if (!code) return;

    (async () => {
      try {
        const res = await fetch('/api/friends/invite', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ code }) });
        const data = await res.json().catch(() => ({}));
        if (res.ok) {
          if (data.status === 'accepted') showToast(`🎉 עכשיו אתה חבר של ${data.friendUsername ?? 'המשתמש'}!`, 'success');
          else if (data.status === 'already_friends') showToast('כבר חברים 🙂', 'success');
        } else {
          showToast(data.error ?? 'לינק ההזמנה לא תקין', 'error');
        }
      } catch { /* silent */ }
      finally {
        url.searchParams.delete('invite');
        window.history.replaceState({}, '', url.toString());
      }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // ── Watchlist ────────────────────────────────────────────────────────────
  const fetchWatchlist = useCallback(async () => {
    setWatchlistLoading(true);
    try {
      const res = await fetch('/api/watchlist', { headers: { Authorization: `Bearer ${tokenRef.current}` } });
      if (res.ok) {
        const data = await res.json();
        setWatchlist(data.symbols ?? []);
      }
    } catch { /* silent */ }
    finally { setWatchlistLoading(false); }
  }, []);

  useEffect(() => {
    if (token) fetchWatchlist();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openSector = (key: string) => {
    const symbols = quotes.filter(q => SECTORS[q.symbol] === key).map(q => q.symbol);
    const sel: Record<string, boolean> = {};
    symbols.forEach(s => { sel[s] = watchlist.includes(s); });
    setPendingWatchSel(sel);
    setSelectedSector(key);
  };

  const toggleWatchPick = (symbol: string) => {
    setPendingWatchSel(p => ({ ...p, [symbol]: !p[symbol] }));
  };

  const submitWatchlistAdditions = async () => {
    const toAdd = Object.entries(pendingWatchSel).filter(([,v]) => v).map(([s]) => s);
    if (!toAdd.length) { setSelectedSector(null); return; }
    try {
      const res = await fetch('/api/watchlist', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ symbols: toAdd }) });
      if (res.ok) {
        const data = await res.json();
        setWatchlist(data.symbols ?? []);
        showToast('⭐ נוסף לרשימת המעקב', 'success');
      } else {
        showToast('שגיאה בהוספה לרשימת המעקב', 'error');
      }
    } catch { showToast('שגיאה בהוספה לרשימת המעקב', 'error'); }
    finally { setSelectedSector(null); }
  };

  const removeFromWatchlist = async (symbol: string) => {
    setWatchlist(w => w.filter(s => s !== symbol));
    try {
      await fetch('/api/watchlist', { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ symbol }) });
    } finally { fetchWatchlist(); }
  };

  const shareSector = async (key: string) => {
    const meta = SECTOR_META.find(s => s.key === key);
    const symbols = quotes.filter(q => SECTORS[q.symbol] === key);
    const summary = `${meta?.label ?? key}\n` + symbols.map(q => `${q.symbol}: $${fmt(q.price)} (${q.changePct >= 0 ? '+' : ''}${q.changePct.toFixed(2)}%)`).join('\n');
    try {
      await navigator.clipboard.writeText(summary);
      showToast('📋 הסיכום הועתק', 'success');
    } catch {
      showToast('לא הצלחנו להעתיק', 'error');
    }
  };

  // ── Stock logo (real logo with emoji fallback) ──────────────────────────
  // ── Trade cost preview ───────────────────────────────────────────────────
  const shares = parseFloat(tradeShares) || 0;
  const tradeCost = selectedStock ? shares * selectedStock.price : 0;

  // ─── RENDER ─────────────────────────────────────────────────────────────

  // Loading auth state
  if (session === undefined) {
    return (
      <div style={{ minHeight:'100dvh', background:'var(--bg)', display:'flex', alignItems:'center', justifyContent:'center' }}>
        <div style={{ fontSize:40 }} className="pulse">📈</div>
      </div>
    );
  }

  // Not logged in → show auth screen
  if (!session) {
    return (
      <div id="app">
        <AuthScreen onAuth={(s) => setSession(s)} />
      </div>
    );
  }

  return (
    <div id="app">
      {/* ── Lesson player overlay ── */}
      {activeLesson && (
        <LessonPlayer
          lesson={activeLesson}
          onComplete={() => completeLesson(activeLesson.id)}
          onClose={() => setActiveLesson(null)}
        />
      )}

      {/* ── Avatar fullscreen modal — tap avatar to expand ── */}
      {showAvatarModal && (
        <div
          onClick={() => setShowAvatarModal(false)}
          style={{
            position:'fixed', inset:0, zIndex:400,
            background:'rgba(0,0,0,0.82)',
            display:'flex', flexDirection:'column',
            alignItems:'center', justifyContent:'center',
            gap:24,
          }}>
          <div onClick={e => e.stopPropagation()}
            style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:16 }}>
            {/* Large avatar SVG */}
            <TorOsoSVG avatar={userAvatar} ownedItems={ownedItems} width={280}/>
            {/* Character name */}
            <div style={{ textAlign:'center' }}>
              <div style={{ fontWeight:800, fontSize:20, color:'var(--txt)' }}>
                {userAvatar?.gender === 'bear' ? 'Oso 🐻' : 'Toro 🐂'}
              </div>
              <div style={{ fontSize:13, color:'var(--sub)', marginTop:2 }}>
                הטאפ שוב לסגור
              </div>
            </div>
            {/* Quick-action buttons */}
            <div style={{ display:'flex', gap:12 }}>
              <button className="btn btn-ghost"
                onClick={() => { setShowAvatarModal(false); setShowWardrobe(true); }}
                style={{ fontSize:13, padding:'8px 20px' }}>
                👗 ארון בגדים
              </button>
              <button className="btn btn-ghost"
                onClick={() => { setShowAvatarModal(false); setShowProfile(true); }}
                style={{ fontSize:13, padding:'8px 20px' }}>
                👤 פרופיל
              </button>
            </div>
          </div>
          {/* Equipped items summary */}
          {ownedItems.length > 0 && (
            <div style={{ display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center', maxWidth:300 }}>
              {(['hat','jacket','accessory','background','shoes'] as const).map(cat => {
                const eqId = userAvatar?.[`equipped_${cat}` as keyof UserAvatar] as string|null;
                if (!eqId) return null;
                const item = ownedItems.find(i => i.item_id === eqId)?.avatar_items;
                if (!item) return null;
                return (
                  <div key={cat} style={{
                    background:'rgba(255,255,255,0.07)', borderRadius:10,
                    padding:'6px 10px', display:'flex', gap:6, alignItems:'center',
                    border:`1px solid ${RARITY_COLOR[item.rarity]}33`,
                  }}>
                    <span style={{ fontSize:14 }}>{item.emoji}</span>
                    <span style={{ fontSize:11, color:'var(--sub)' }}>{item.name_he}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Unboxing overlay — shows new items received ── */}
      {unboxingItems.length > 0 && (
        <div className="detail-overlay fade-in"
          style={{ zIndex:300, background:'rgba(0,0,0,0.93)', display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', textAlign:'center', padding:32, cursor:'pointer' }}
          onClick={() => setUnboxingItems([])}>
          <style>{`@keyframes pop-item{from{transform:scale(0.4) translateY(30px);opacity:0}to{transform:scale(1) translateY(0);opacity:1}}`}</style>
          <div style={{ fontSize:13, color:'var(--sub)', marginBottom:8, letterSpacing:1, textTransform:'uppercase' }}>✨ פריטים חדשים!</div>
          <div style={{ display:'flex', gap:16, flexWrap:'wrap', justifyContent:'center', marginBottom:32 }}>
            {unboxingItems.map((item, i) => (
              <div key={item.id}
                style={{
                  width:130, padding:'20px 12px',
                  background:'var(--card)',
                  border:`3px solid ${RARITY_COLOR[item.rarity]}`,
                  borderRadius:20, display:'flex', flexDirection:'column', alignItems:'center', gap:6,
                  animation:`pop-item 0.45s cubic-bezier(0.34,1.56,0.64,1) ${i * 0.15}s both`,
                }}>
                <div style={{ fontSize:52 }}>{item.emoji}</div>
                <div style={{ fontSize:11, color:RARITY_COLOR[item.rarity], fontWeight:800, letterSpacing:1 }}>
                  {item.rarity.toUpperCase()}
                </div>
                <div style={{ fontSize:13, fontWeight:700 }}>{item.name_he}</div>
              </div>
            ))}
          </div>
          <div style={{ fontSize:12, color:'var(--sub)' }}>הקש לסגירה</div>
        </div>
      )}

      {/* ── Avatar Setup overlay — first-time gender selection ── */}
      {showAvatarSetup && !unboxingItems.length && (
        <div className="detail-overlay fade-in" style={{ zIndex:200 }}>
          <div style={{ padding:'48px 24px 32px', display:'flex', flexDirection:'column', alignItems:'center', gap:20, textAlign:'center' }}>
            <div style={{ fontSize:40, fontWeight:800, color:'var(--primary)' }}>🎮 בחר את האווטר</div>
            <div style={{ fontSize:14, color:'var(--sub)', maxWidth:280 }}>
              האווטר שלך גדל ומתפתח ככל שתצבור הישגים. בחר את הדמות שמייצגת אותך!
            </div>

            <div style={{ display:'flex', gap:14, width:'100%', marginTop:8 }}>
              {([['bull','🐂','TORO','השור — אופטימי ותוקפני'],['bear','🐻','OSO','הדוב — מחושב ואסטרטגי']] as const).map(([g, emoji, name, desc]) => (
                <button key={g}
                  style={{
                    flex:1, padding:'22px 12px', background:'var(--card)',
                    border:`2px solid ${setupGender === g ? 'var(--primary)' : 'var(--bdr)'}`,
                    borderRadius:16, cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:8,
                    transition:'border-color 0.2s',
                  }}
                  onClick={() => setSetupGender(g)}>
                  <div style={{ fontSize:56 }}>{emoji}</div>
                  <div style={{ fontWeight:800, fontSize:18, color:'var(--primary)' }}>{name}</div>
                  <div style={{ fontSize:11, color:'var(--sub)' }}>{desc}</div>
                </button>
              ))}
            </div>

            {setupGender && (
              <button className="btn btn-primary" style={{ width:'100%', padding:16, fontSize:16, marginTop:4 }}
                onClick={() => handleAvatarSetup(setupGender!)}
                disabled={avatarSetupLoading}>
                {avatarSetupLoading ? '⏳ יוצר אווטר...' : `✨ הפוך ל-${setupGender === 'bull' ? 'Toro 🐂' : 'Oso 🐻'}!`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Wardrobe overlay ── */}
      {showWardrobe && !showAvatarSetup && (
        <div className="detail-overlay fade-in">
          <div className="header">
            <button onClick={() => setShowWardrobe(false)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>←</button>
            <h2>ארון הבגדים</h2>
            <div style={{ width:42 }}/>
          </div>

          {/* Avatar preview */}
          <div style={{ padding:'0 16px 16px', display:'flex', justifyContent:'center' }}>
            <AvatarDisplay avatar={userAvatar} ownedItems={ownedItems} size="large" onClick={() => setShowAvatarModal(true)}/>
          </div>

          {/* Category tabs */}
          <div className="chip-row" style={{ padding:'0 12px', marginBottom:14, flexWrap:'wrap' }}>
            {([['hat','🎩 כובע'],['jacket','👕 חולצה'],['accessory','💍 אקססוריז'],['background','🖼️ רקע'],['shoes','👟 נעליים']] as const).map(([cat, label]) => (
              <button key={cat} className={`chip ${wardrobeCat === cat ? 'active' : ''}`}
                onClick={() => setWardrobeCat(cat)}>{label}</button>
            ))}
          </div>

          {/* Items grid */}
          <div style={{ padding:'0 16px 80px', display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:10 }}>
            {/* Un-equip option */}
            <button onClick={() => handleEquip(wardrobeCat, null)}
              style={{
                background:'var(--card2)', border:'2px solid var(--bdr)', borderRadius:12,
                padding:'14px 8px', cursor:'pointer', display:'flex', flexDirection:'column', alignItems:'center', gap:4,
              }}>
              <div style={{ fontSize:24 }}>🚫</div>
              <div style={{ fontSize:10, color:'var(--sub)' }}>ללא</div>
            </button>

            {ownedItems
              .filter(i => i.avatar_items.category === wardrobeCat)
              .map(({ item_id, avatar_items: item }) => {
                const equipped = userAvatar?.[`equipped_${wardrobeCat}` as keyof UserAvatar];
                const isEquipped = equipped === item_id;
                return (
                  <button key={item_id} onClick={() => handleEquip(wardrobeCat, item_id)}
                    style={{
                      background:'var(--card)',
                      border:`2px solid ${isEquipped ? '#8B7FFF' : RARITY_COLOR[item.rarity]}`,
                      borderRadius:12, padding:'14px 8px', cursor:'pointer',
                      display:'flex', flexDirection:'column', alignItems:'center', gap:4,
                      position:'relative',
                    }}>
                    {isEquipped && (
                      <div style={{
                        position:'absolute', top:5, right:5, fontSize:10,
                        background:'#8B7FFF', color:'#000',
                        borderRadius:'50%', width:16, height:16,
                        display:'flex', alignItems:'center', justifyContent:'center', fontWeight:900,
                      }}>✓</div>
                    )}
                    <div style={{ fontSize:26 }}>{item.emoji}</div>
                    <div style={{ fontSize:8, color:RARITY_COLOR[item.rarity], fontWeight:800, letterSpacing:0.5 }}>{item.rarity.toUpperCase()}</div>
                    <div style={{ fontSize:10, color:'var(--sub)', textAlign:'center' }}>{item.name_he}</div>
                  </button>
                );
              })
            }

            {ownedItems.filter(i => i.avatar_items.category === wardrobeCat).length === 0 && (
              <div style={{ gridColumn:'1 / -1', textAlign:'center', padding:'28px 0', color:'var(--sub)', fontSize:13 }}>
                עוד אין פריטים כאן 🔒<br/>
                <span style={{ fontSize:11 }}>צבור הישגים כדי לפתוח פריטים חדשים!</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Sector detail overlay ── */}
      {selectedSector && (() => {
        const meta = SECTOR_META.find(s => s.key === selectedSector);
        const symbols = quotes.filter(q => SECTORS[q.symbol] === selectedSector);
        const pickedCount = Object.values(pendingWatchSel).filter(Boolean).length;
        return (
          <div className="detail-overlay fade-in">
            <div className="header">
              <button onClick={() => setSelectedSector(null)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>←</button>
              <div style={{ width:42 }}/>
            </div>

            <div style={{ padding:'0 16px 16px' }}>
              <div className="row">
                <h1 style={{ flex:1 }}>{meta?.label} Sector</h1>
                <button className="btn btn-ghost" style={{ width:42, height:42, padding:0, flexShrink:0 }} onClick={() => selectedSector && shareSector(selectedSector)} aria-label="שתף">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3M7 8l5-5 5 5M12 3v13" stroke="var(--text)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
                  </svg>
                </button>
              </div>
            </div>

            <div className="card" style={{ margin:'0 16px', padding:0 }}>
              {symbols.map(q => {
                const picked = !!pendingWatchSel[q.symbol];
                return (
                  <div key={q.symbol} className={`pick-row${picked ? ' picked' : ''}`} onClick={() => toggleWatchPick(q.symbol)}>
                    {picked
                      ? <div className="pick-check">✓</div>
                      : <StockLogo symbol={q.symbol} />
                    }
                    <div className="stock-info">
                      <div className="stock-sym">{q.symbol}</div>
                      <div className="stock-name">{q.name}</div>
                    </div>
                    <Sparkline symbol={q.symbol} />
                    <div className="stock-price-col">
                      <div className="stock-price">${fmt(q.price)}</div>
                      <div className={`badge ${q.changePct >= 0 ? 'badge-green' : 'badge-red'}`} style={{ marginTop:3 }}>
                        {q.changePct >= 0 ? '+' : ''}{q.changePct.toFixed(2)}%
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ padding:'16px' }}>
              <button className="btn btn-primary" style={{ width:'100%', padding:14, fontSize:15 }} onClick={submitWatchlistAdditions}>
                הוסף לרשימת מעקב{pickedCount > 0 ? ` (${pickedCount})` : ''} ›
              </button>
            </div>
          </div>
        );
      })()}

      {/* ── Watchlist overlay ── */}
      {showWatchlist && (
        <div className="detail-overlay fade-in">
          <div className="header">
            <button onClick={() => setShowWatchlist(false)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>←</button>
            <h2>⭐ הרשימה שלי</h2>
            <div style={{ width:42 }}/>
          </div>

          {watchlistLoading ? (
            <div style={{ padding:'28px', textAlign:'center', color:'var(--sub)' }} className="pulse">טוען...</div>
          ) : watchlist.length === 0 ? (
            <div style={{ padding:'36px 24px', textAlign:'center' }}>
              <div style={{ fontSize:40, marginBottom:10 }}>⭐</div>
              <div style={{ fontSize:14, color:'var(--sub)' }}>עדיין לא הוספת מניות למעקב</div>
            </div>
          ) : (
            <div className="card" style={{ margin:'0 16px', padding:0 }}>
              {watchlist.map(sym => {
                const q = quotes.find(x => x.symbol === sym);
                if (!q) return null;
                return (
                  <div key={sym} className="stock-row" onClick={() => { setShowWatchlist(false); openDetail(q); }}>
                    <StockLogo symbol={q.symbol} />
                    <div className="stock-info">
                      <div className="stock-sym">{q.symbol}</div>
                      <div className="stock-name">{q.name}</div>
                    </div>
                    <div className="stock-price-col">
                      <div className="stock-price">${fmt(q.price)}</div>
                      <div className={`badge ${q.changePct >= 0 ? 'badge-green' : 'badge-red'}`} style={{ marginTop:3 }}>
                        {q.changePct >= 0 ? '+' : ''}{q.changePct.toFixed(2)}%
                      </div>
                    </div>
                    <button className="btn btn-ghost" style={{ width:32, height:32, padding:0, flexShrink:0 }}
                      onClick={e => { e.stopPropagation(); removeFromWatchlist(sym); }} aria-label="הסר">✕</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Stock detail overlay ── */}
      {selectedStock && (
        <div className="detail-overlay fade-in">
          {/* Header */}
          <div className="header">
            <button onClick={() => setSelectedStock(null)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>←</button>
            <div style={{ textAlign:'center' }}>
              <div style={{ fontWeight:700 }}>{selectedStock.symbol}</div>
              <div style={{ fontSize:12, color:'var(--sub)' }}>{selectedStock.name}</div>
            </div>
            <div style={{ width:42 }}/>
          </div>

          <div style={{ padding:'0 16px' }}>
            {/* Price block */}
            <div style={{ marginBottom:16, textAlign:'center' }}>
              <div style={{ fontSize:40, fontWeight:800 }}>${fmt(selectedStock.price)}</div>
              <span className={`badge ${selectedStock.changePct >= 0 ? 'badge-green' : 'badge-red'}`} style={{ fontSize:14 }}>
                {selectedStock.change >= 0 ? '+' : ''}${fmt(Math.abs(selectedStock.change))} ({selectedStock.changePct.toFixed(2)}%)
              </span>
            </div>

            {/* Chart */}
            <div className="card chart-wrap" style={{ padding:'12px', marginBottom:12 }}>
              {chartLoading
                ? <div style={{ height:160, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--sub)', fontSize:14 }} className="pulse">טוען גרף...</div>
                : chartData.length >= 2
                  ? <canvas ref={canvasRef} style={{ height:160 }}/>
                  : <div style={{ height:160, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center', color:'var(--sub)', gap:8 }}>
                      <span style={{ fontSize:28 }}>📊</span>
                      <span style={{ fontSize:13 }}>אין נתוני גרף זמינים</span>
                      <span style={{ fontSize:11 }}>נסה תקופה אחרת</span>
                    </div>
              }
              <div className="period-row" style={{ marginTop:10, justifyContent:'center' }}>
                {(['1D','1W','1M','3M'] as const).map(p => (
                  <button key={p} className={`period-pill ${chartPeriod===p?'active':''}`}
                    onClick={() => setChartPeriod(p)}>{p}</button>
                ))}
              </div>
            </div>

            {/* Key stats */}
            <div className="card" style={{ marginBottom:12 }}>
              <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
                {[
                  ['פתיחה',    selectedStock.open  > 0 ? `$${fmt(selectedStock.open)}`  : 'N/A'],
                  ['שיא יום',  selectedStock.high  > 0 ? `$${fmt(selectedStock.high)}`  : 'N/A'],
                  ['שפל יום',  selectedStock.low   > 0 ? `$${fmt(selectedStock.low)}`   : 'N/A'],
                  ['סגירה קודמת', selectedStock.prevClose > 0 ? `$${fmt(selectedStock.prevClose)}` : 'N/A'],
                  [t('high52'),   selectedStock.high52w > 0 ? `$${fmt(selectedStock.high52w)}` : 'N/A'],
                  [t('low52'),    selectedStock.low52w  > 0 ? `$${fmt(selectedStock.low52w)}`  : 'N/A'],
                  [t('marketCap'), selectedStock.marketCap > 0 ? fmtBig(selectedStock.marketCap) : 'N/A'],
                  [t('volume'),    selectedStock.volume   > 0 ? fmtBig(selectedStock.volume)    : 'N/A'],
                  [t('pe'),    selectedStock.pe   ? selectedStock.pe.toFixed(1)          : 'N/A'],
                  [t('eps'),   selectedStock.eps  ? `$${selectedStock.eps.toFixed(2)}`   : 'N/A'],
                  [t('beta'),  selectedStock.beta ? selectedStock.beta.toFixed(2)        : 'N/A'],
                ].map(([label, val]) => (
                  <div key={label} style={{ padding:'8px 0', borderBottom:'1px solid var(--bdr)' }}>
                    <div style={{ fontSize:11, color:'var(--sub)', marginBottom:2 }}>{label}</div>
                    <div style={{ fontSize:14, fontWeight:600 }}>{val}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Holding summary if owned */}
            {holding && (
              <div className="card" style={{ marginBottom:12, borderColor: (holding.unrealizedPnl ?? 0) >= 0 ? 'var(--green)' : 'var(--red)' }}>
                <div style={{ fontSize:13, color:'var(--sub)', marginBottom:8 }}>הפוזיציה שלך</div>
                <div className="row">
                  <div>
                    <div style={{ fontWeight:700 }}>{holding.shares} מניות</div>
                    <div style={{ fontSize:12, color:'var(--sub)' }}>עלות ממוצעת ${fmt(holding.avgPrice)}</div>
                  </div>
                  <span className="spacer"/>
                  <div style={{ textAlign:'end' }}>
                    <div style={{ fontWeight:700 }}>${fmt(holding.marketValue ?? 0)}</div>
                    <div className={(holding.unrealizedPnl ?? 0) >= 0 ? 'green' : 'red'} style={{ fontSize:12 }}>
                      {(holding.unrealizedPnl ?? 0) >= 0 ? '+' : ''}{fmt(holding.unrealizedPnl ?? 0)} ({(holding.unrealizedPct ?? 0).toFixed(2)}%)
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Trade panel */}
            {tradeSuccess ? (
              <div className="card fade-in" style={{ marginBottom:24, textAlign:'center', padding:'32px 20px', borderColor:'var(--primary)' }}>
                <div style={{ fontSize:48, marginBottom:12 }}>✅</div>
                <div style={{ fontSize:20, fontWeight:800, color:'var(--primary)', marginBottom:8 }}>
                  {tradeSuccess.action === 'buy' ? 'קנייה בוצעה!' : 'מכירה בוצעה!'}
                </div>
                <div style={{ fontSize:15, fontWeight:600, marginBottom:4 }}>
                  {tradeSuccess.shares} מניות {tradeSuccess.symbol}
                </div>
                <div style={{ fontSize:13, color:'var(--sub)', marginBottom:16 }}>
                  סכום: ${fmt(tradeSuccess.total)}
                </div>
                <div style={{ fontSize:12, color:'var(--sub)' }}>חוזר לתיק שלך...</div>
              </div>
            ) : (
              <div className="card" style={{ marginBottom:24 }}>
                <div className="row" style={{ gap:8, marginBottom:14 }}>
                  {(['buy','sell'] as const).map(m => (
                    <button key={m} onClick={() => setTradeMode(m)}
                      className={`btn ${tradeMode===m ? (m==='buy'?'btn-primary':'btn-danger') : 'btn-ghost'}`}
                      style={{ flex:1 }}>
                      {m === 'buy' ? t('buy') : t('sell')}
                    </button>
                  ))}
                </div>
                <div style={{ marginBottom:10 }}>
                  <div style={{ fontSize:12, color:'var(--sub)', marginBottom:6 }}>{t('shares')}</div>
                  <input type="number" min="0.01" step="0.01"
                    value={tradeShares}
                    onChange={e => setTradeShares(e.target.value)}
                  />
                </div>
                <div className="row" style={{ marginBottom:14, fontSize:13 }}>
                  <span style={{ color:'var(--sub)' }}>
                    {tradeMode === 'buy' ? 'עלות' : 'תקבל'}
                  </span>
                  <span className="spacer"/>
                  <span style={{ fontWeight:700 }}>${fmt(tradeCost)}</span>
                </div>
                {tradeMode === 'buy' && (
                  <div className="row" style={{ marginBottom:14, fontSize:12, color:'var(--sub)' }}>
                    <span>יתרה זמינה</span>
                    <span className="spacer"/>
                    <span>${fmt(portfolio?.balance ?? 10000)}</span>
                  </div>
                )}
                <button className={`btn ${tradeMode==='buy'?'btn-primary':'btn-danger'}`}
                  style={{ width:'100%', padding:'14px' }}
                  onClick={executeTrade}
                  disabled={tradingLoading || shares <= 0}>
                  {tradingLoading ? '⏳ מבצע...' : t('execute')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Profile overlay ── */}
      {showProfile && !selectedStock && (
        <div className="detail-overlay fade-in">
          <div className="header">
            <button onClick={() => setShowProfile(false)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>←</button>
            <h2>{t('settings')}</h2>
            <div style={{ width:42 }}/>
          </div>
          <div style={{ padding:'0 16px' }}>
            {/* Profile card */}
            <div className="card" style={{ marginBottom:16, padding:'20px' }}>
              <div className="row" style={{ gap:16, alignItems:'center', marginBottom:12 }}>
                <AvatarDisplay avatar={userAvatar} ownedItems={ownedItems} size="large" onClick={() => setShowAvatarModal(true)}/>
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:17, fontWeight:700, marginBottom:2 }}>
                    {userAvatar?.gender === 'bear' ? '🐻 Oso' : '🐂 Toro'}
                  </div>
                  <div style={{ fontSize:13, color:'var(--sub)', marginBottom:6 }}>Level {portfolio?.level ?? 1} Trader</div>
                  <button className="btn" style={{
                    padding:'7px 14px', fontSize:13,
                    background:'var(--card2)', border:'1px solid var(--bdr)', borderRadius:8, cursor:'pointer',
                  }}
                    onClick={() => { setShowProfile(false); setShowWardrobe(true); }}>
                    👕 ארון בגדים
                  </button>
                </div>
              </div>
              <div className="xp-bar-track">
                <div className="xp-bar-fill" style={{ width:`${xpPct}%` }}/>
              </div>
              <div style={{ fontSize:12, color:'var(--sub)', marginTop:4 }}>{portfolio?.xp ?? 60} / {((portfolio?.level ?? 1) * 500)} XP</div>
            </div>

            {/* Theme toggle */}
            <div className="card" style={{ marginBottom:12 }}>
              <div className="row">
                <div>
                  <div style={{ fontWeight:600 }}>{t('theme')}</div>
                  <div style={{ fontSize:12, color:'var(--sub)' }}>{theme === 'dark' ? 'מצב חשוך' : 'מצב בהיר'}</div>
                </div>
                <span className="spacer"/>
                <button className="btn btn-ghost" style={{ padding:'8px 16px' }}
                  onClick={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}>
                  {theme === 'dark' ? '☀️ בהיר' : '🌙 חשוך'}
                </button>
              </div>
            </div>

            {/* Language toggle */}
            <div className="card" style={{ marginBottom:12 }}>
              <div className="row">
                <div>
                  <div style={{ fontWeight:600 }}>{t('language')}</div>
                  <div style={{ fontSize:12, color:'var(--sub)' }}>{lang === 'he' ? 'עברית' : 'English'}</div>
                </div>
                <span className="spacer"/>
                <button className="btn btn-ghost" style={{ padding:'8px 16px' }}
                  onClick={() => setLang(l => l === 'he' ? 'en' : 'he')}>
                  {lang === 'he' ? '🇺🇸 EN' : '🇮🇱 עב'}
                </button>
              </div>
            </div>

            {/* Stats */}
            <div className="card" style={{ marginBottom:24 }}>
              <div style={{ fontSize:12, color:'var(--sub)', marginBottom:12 }}>סטטיסטיקות</div>
              {[
                ['עסקאות', portfolio?.transactions.length ?? 0],
                ['שיעורים', portfolio?.lessonsCompleted.length ?? 0],
                ['XP כולל', portfolio?.xp ?? 60],
                ['רמה', portfolio?.level ?? 1],
              ].map(([k, v]) => (
                <div key={String(k)} className="row" style={{ paddingBlock:10, borderBottom:'1px solid var(--bdr)' }}>
                  <span style={{ fontSize:14 }}>{k}</span>
                  <span className="spacer"/>
                  <span style={{ fontWeight:700 }}>{v}</span>
                </div>
              ))}
            </div>

            {/* Logout */}
            <button className="btn btn-ghost" style={{ width:'100%', marginBottom:24 }}
              onClick={async () => {
                await supabase.auth.signOut();
                setSession(null);
                setShowProfile(false);
              }}>
              🚪 התנתק
            </button>
          </div>
        </div>
      )}

      {/* ── Compose post overlay ── */}
      {showComposePost && (
        <div className="detail-overlay fade-in">
          <div className="header">
            <button onClick={() => setShowComposePost(false)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>✕</button>
            <h2>פוסט חדש</h2>
            <button className="btn btn-primary" style={{ padding:'8px 18px', fontSize:14 }}
              onClick={submitPost} disabled={!newPostContent.trim()}>
              שתף
            </button>
          </div>
          <div style={{ padding:'12px 16px' }}>
            {/* Post type */}
            <div className="chip-row" style={{ marginBottom:14 }}>
              {([['text','💭 רעיון'],['idea','💡 טיפ'],['trade','📈 עסקה']] as const).map(([type, label]) => (
                <button key={type} className={`chip ${newPostType === type ? 'active' : ''}`}
                  onClick={() => setNewPostType(type)}>{label}</button>
              ))}
            </div>
            {/* Text area */}
            <textarea dir="rtl"
              placeholder={
                newPostType === 'trade' ? 'תאר את העסקה שלך — מה קנית, למה ומה הציפיות...'
                : newPostType === 'idea' ? 'שתף טיפ השקעה או תובנה על השוק...'
                : 'מה קורה בשוק היום? שתף מחשבה...'}
              value={newPostContent}
              onChange={e => setNewPostContent(e.target.value.slice(0, 500))}
              autoFocus
              style={{
                width:'100%', minHeight:160,
                background:'var(--card2)', border:'1px solid var(--bdr)',
                borderRadius:10, color:'var(--text)', padding:14,
                fontSize:15, resize:'none', outline:'none',
                fontFamily:'inherit', lineHeight:1.6, direction:'rtl',
              }}
            />
            <div style={{ fontSize:12, color:'var(--sub)', marginTop:6, textAlign:'left' }}>
              {newPostContent.length}/500
            </div>
          </div>
        </div>
      )}

      {/* ── Friends overlay ── */}
      {showFriends && (
        <div className="detail-overlay fade-in">
          <div className="header">
            <button onClick={() => setShowFriends(false)} className="btn btn-ghost" style={{ padding:'8px 14px', fontSize:18 }}>✕</button>
            <h2>חברים</h2>
            <div style={{ width:42 }}/>
          </div>

          <div className="page-scroll" style={{ padding:'0 16px 24px' }}>
            {/* My info */}
            <div className="card" style={{ marginTop:12, padding:16, display:'flex', alignItems:'center', gap:12 }}>
              <AvatarDisplay avatar={userAvatar} ownedItems={ownedItems} size="small"/>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:700, fontSize:15 }}>{friendsData?.me.username ?? session?.user?.user_metadata?.username ?? 'אתה'}</div>
                <div style={{ fontSize:12, color:'var(--sub)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                  {friendsData?.me.email ?? session?.user?.email}
                </div>
              </div>
            </div>

            {/* Share invite link */}
            <button className="card" style={{ width:'100%', marginTop:12, padding:14, cursor:'pointer', display:'flex', alignItems:'center', gap:10, background:'var(--card)' }}
              onClick={copyInviteLink} disabled={!friendsData?.inviteCode}>
              <span style={{ fontSize:20 }}>🔗</span>
              <div style={{ flex:1, textAlign:'right' }}>
                <div style={{ fontSize:14, fontWeight:700 }}>שלח לינק הזמנה</div>
                <div style={{ fontSize:11, color:'var(--sub)' }}>לחיצה מעתיקה לינק — שלח אותו בוואטסאפ/SMS</div>
              </div>
            </button>

            {/* Search by email */}
            <div className="section-label">הוסף חבר לפי מייל</div>
            <div className="card" style={{ padding:14 }}>
              <div className="row" style={{ gap:8 }}>
                <input type="text" placeholder="email@example.com" value={friendEmailInput}
                  onChange={e => { setFriendEmailInput(e.target.value); setFriendRequestMsg(''); }}
                  style={{ flex:1 }}/>
                <button className="btn btn-primary" style={{ padding:'10px 16px' }}
                  onClick={sendFriendRequest} disabled={friendRequestLoading || !friendEmailInput.trim()}>
                  {friendRequestLoading ? '⏳' : 'שלח'}
                </button>
              </div>
              {friendRequestMsg && <div style={{ fontSize:12, color:'var(--sub)', marginTop:8 }}>{friendRequestMsg}</div>}
            </div>

            {/* Incoming requests */}
            {(friendsData?.incoming.length ?? 0) > 0 && (
              <>
                <div className="section-label">בקשות חברות</div>
                <div className="card" style={{ padding:0 }}>
                  {friendsData!.incoming.map(r => (
                    <div key={r.requestId} className="row" style={{ padding:'12px 16px', borderBottom:'1px solid var(--bdr)', gap:10 }}>
                      <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--card2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>
                        {r.gender === 'bear' ? '🐻' : '🐂'}
                      </div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ fontWeight:600, fontSize:13 }}>{r.username ?? r.email}</div>
                        <div style={{ fontSize:11, color:'var(--sub)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{r.email}</div>
                      </div>
                      <button onClick={() => respondToFriendRequest(r.requestId, 'accept')}
                        style={{ width:32, height:32, borderRadius:'50%', border:'none', background:'rgba(139,127,255,.15)', color:'var(--primary)', fontSize:16, fontWeight:800, cursor:'pointer' }}>
                        ✓
                      </button>
                      <button onClick={() => respondToFriendRequest(r.requestId, 'reject')}
                        style={{ width:32, height:32, borderRadius:'50%', border:'none', background:'rgba(255,77,109,.15)', color:'var(--red)', fontSize:16, fontWeight:800, cursor:'pointer' }}>
                        ✕
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* Friends list */}
            <div className="section-label">החברים שלי {friendsData ? `(${friendsData.friends.length})` : ''}</div>
            {friendsLoading ? (
              <div style={{ padding:'24px', textAlign:'center', color:'var(--sub)' }} className="pulse">טוען...</div>
            ) : !friendsData?.friends.length ? (
              <div style={{ padding:'28px 20px', textAlign:'center' }}>
                <div style={{ fontSize:32, marginBottom:8 }}>🧑‍🤝‍🧑</div>
                <div style={{ fontSize:13, color:'var(--sub)' }}>עדיין אין חברים — הזמן חברים כדי לראות את הפוסטים שלהם</div>
              </div>
            ) : (
              <div className="card" style={{ padding:0 }}>
                {friendsData.friends.map(f => (
                  <div key={f.id} className="row" style={{ padding:'12px 16px', borderBottom:'1px solid var(--bdr)', gap:10 }}>
                    <div style={{ width:34, height:34, borderRadius:'50%', background:'var(--card2)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:16, flexShrink:0 }}>
                      {f.gender === 'bear' ? '🐻' : '🐂'}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontWeight:600, fontSize:13 }}>{f.username ?? f.email}</div>
                      <div style={{ fontSize:11, color:'var(--sub)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{f.email}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Main header ── */}
      {!selectedStock && !showProfile && !showComposePost && !showAvatarSetup && !showWardrobe && !showFriends && !selectedSector && !showWatchlist && (
        <div className="header">
          <div>
            <div style={{ fontSize:20, fontWeight:800, color:'var(--primary)' }}>TOROSO</div>
            <div style={{ fontSize:11, color:'var(--sub)' }}>
              {quotes.length > 0
                ? <><span style={{ display:'inline-block', width:7, height:7, borderRadius:'50%', background:'var(--primary)', marginInlineEnd:5 }}/>שוק פעיל</>
                : <span className="pulse">⏳ טוען...</span>}
            </div>
          </div>
          <button onClick={() => setShowProfile(true)}
            style={{ background:'none', border:'none', cursor:'pointer', padding:0, display:'flex', alignItems:'center' }}>
            <AvatarDisplay avatar={userAvatar} ownedItems={ownedItems} size="small"/>
          </button>
        </div>
      )}

      {/* ── Page content ── */}
      {!selectedStock && !showProfile && !showComposePost && !showAvatarSetup && !showWardrobe && !showFriends && !selectedSector && !showWatchlist && (
        <div className="page-scroll">
          {tab === 'home'      && HomeTab()}
          {tab === 'market'    && MarketTab()}
          {tab === 'learn'     && LearnTab()}
          {tab === 'community' && CommunityTab()}
        </div>
      )}

      {/* ── Bottom nav ── */}
      {!selectedStock && !showProfile && !showComposePost && !showAvatarSetup && !showWardrobe && !showFriends && !selectedSector && !showWatchlist && (
        <nav className="bottom-nav">
          {([
            ['home',      '🏠', t('home')],
            ['market',    '📈', t('market')],
            ['learn',     '🎓', t('learn')],
            ['community', '👥', t('community')],
          ] as const).map(([id, icon, label]) => (
            <button key={id} className={`nav-item ${tab===id?'active':''}`} onClick={() => setTab(id)}>
              <span className="icon">{icon}</span>
              <span>{label}</span>
            </button>
          ))}
        </nav>
      )}

      {/* ── Toast ── */}
      <div className={`toast ${toast ? 'show' : ''} ${toast?.type ?? ''}`}>
        {toast?.msg}
      </div>
    </div>
  );
}
