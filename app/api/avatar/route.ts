import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

// ── GET /api/avatar ──────────────────────────────────────────
// Returns: { avatar, ownedItems }
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const db = supabaseAdmin();

  const [avatarRes, itemsRes] = await Promise.all([
    db.from('user_avatar').select('*').eq('user_id', userId).maybeSingle(),
    db.from('user_avatar_items')
      .select('item_id, source, earned_at, avatar_items(*)')
      .eq('user_id', userId)
      .order('earned_at', { ascending: false }),
  ]);

  return NextResponse.json({
    avatar: avatarRes.data ?? null,
    ownedItems: itemsRes.data ?? [],
  });
}

// ── POST /api/avatar ─────────────────────────────────────────
// Actions:
//   { action: 'setup', gender: 'bull'|'bear' }
//     → creates user_avatar row, awards 2 starter items (jkt-c-1, sho-c-1)
//   { action: 'equip', category: string, item_id: string }
//     → sets equipped_<category> on user_avatar
//   { action: 'award', item_id: string, source: string }
//     → awards item to user (idempotent)
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { action } = body;
  const db = supabaseAdmin();

  // ── setup ─────────────────────────────────────────────────
  if (action === 'setup') {
    const gender = body.gender === 'bear' ? 'bear' : 'bull';

    // Get username from profiles
    const { data: profile } = await db
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .single();
    const username = profile?.username ?? 'שחקן';

    // Upsert avatar row — auto-equip all starter items including legendary crown
    const { error: avatarErr } = await db
      .from('user_avatar')
      .upsert({
        user_id: userId,
        gender,
        setup_done: true,
        equipped_hat:       'hat-l-1',   // Gold Crown (legendary) — auto-equipped!
        equipped_jacket:    'jkt-c-1',   // T-Shirt
        equipped_accessory: 'acc-c-1',   // Sunglasses
        equipped_shoes:     'sho-c-1',   // Sneakers
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });

    if (avatarErr) return NextResponse.json({ error: avatarErr.message }, { status: 500 });

    // Award all starter items (idempotent)
    await db.from('user_avatar_items').upsert([
      { user_id: userId, item_id: 'jkt-c-1', source: 'starter' },
      { user_id: userId, item_id: 'sho-c-1', source: 'starter' },
      { user_id: userId, item_id: 'hat-c-1', source: 'starter' },
      { user_id: userId, item_id: 'acc-c-1', source: 'starter' },
      { user_id: userId, item_id: 'hat-l-1', source: 'starter_legendary' },
    ], { onConflict: 'user_id,item_id', ignoreDuplicates: true });

    // Return new avatar + owned items
    const [avRes, itmRes] = await Promise.all([
      db.from('user_avatar').select('*').eq('user_id', userId).single(),
      db.from('user_avatar_items')
        .select('item_id, source, earned_at, avatar_items(*)')
        .eq('user_id', userId),
    ]);

    // Also ensure weekly prediction score row exists
    const weekStart = getWeekStart();
    await db.from('weekly_prediction_scores').upsert(
      { user_id: userId, week_start: weekStart, username },
      { onConflict: 'user_id,week_start', ignoreDuplicates: true }
    );

    return NextResponse.json({
      avatar: avRes.data,
      ownedItems: itmRes.data ?? [],
      newItems: [
        { id: 'jkt-c-1', name: 'T-Shirt',      name_he: 'חולצה',       category: 'jacket',     rarity: 'common',    emoji: '👕' },
        { id: 'sho-c-1', name: 'Sneakers',      name_he: 'סניקרס',      category: 'shoes',      rarity: 'common',    emoji: '👟' },
        { id: 'hat-c-1', name: 'Baseball Cap',  name_he: 'כובע בייסבול', category: 'hat',       rarity: 'common',    emoji: '🧢' },
        { id: 'acc-c-1', name: 'Sunglasses',    name_he: 'משקפי שמש',   category: 'accessory',  rarity: 'common',    emoji: '😎' },
        { id: 'hat-l-1', name: 'Gold Crown',    name_he: 'כתר זהב',     category: 'hat',        rarity: 'legendary', emoji: '✨' },
      ],
    }, { status: 201 });
  }

  // ── equip ──────────────────────────────────────────────────
  if (action === 'equip') {
    const { category, item_id } = body;
    const validCategories = ['hat','jacket','accessory','background','shoes'];
    if (!validCategories.includes(category)) {
      return NextResponse.json({ error: 'invalid category' }, { status: 400 });
    }

    // Verify user owns this item
    const { data: owned } = await db
      .from('user_avatar_items')
      .select('item_id')
      .eq('user_id', userId)
      .eq('item_id', item_id)
      .maybeSingle();

    if (!owned && item_id !== null) {
      return NextResponse.json({ error: 'item not owned' }, { status: 403 });
    }

    const field = `equipped_${category}`;
    const { error } = await db
      .from('user_avatar')
      .upsert({
        user_id: userId,
        [field]: item_id,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  // ── award ──────────────────────────────────────────────────
  if (action === 'award') {
    const { item_id, source = 'system' } = body;
    if (!item_id) return NextResponse.json({ error: 'item_id required' }, { status: 400 });

    // Verify item exists
    const { data: item } = await db
      .from('avatar_items')
      .select('*')
      .eq('id', item_id)
      .maybeSingle();

    if (!item) return NextResponse.json({ error: 'item not found' }, { status: 404 });

    const { error } = await db.from('user_avatar_items').upsert(
      { user_id: userId, item_id, source },
      { onConflict: 'user_id,item_id', ignoreDuplicates: true }
    );

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, item });
  }

  return NextResponse.json({ error: 'unknown action' }, { status: 400 });
}

// ── Helpers ───────────────────────────────────────────────────
function getWeekStart(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Sun,1=Mon,...
  const diff = day === 0 ? -6 : 1 - day; // go back to Monday
  d.setDate(d.getDate() + diff);
  return d.toISOString().slice(0, 10);
}
