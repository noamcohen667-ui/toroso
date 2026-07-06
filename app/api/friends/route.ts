import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';
import { getPublicProfiles, upsertAcceptedFriendship } from '@/lib/friends';

// GET /api/friends — my invite code, my friends list, and incoming pending requests
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const db = supabaseAdmin();

  const { data: me } = await db.from('profiles').select('username, email, invite_code').eq('id', userId).single();

  const { data: accepted } = await db
    .from('friend_requests')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

  const { data: incoming } = await db
    .from('friend_requests')
    .select('id, requester_id, created_at')
    .eq('status', 'pending')
    .eq('addressee_id', userId)
    .order('created_at', { ascending: false });

  const friendIds  = (accepted ?? []).map(r => (r.requester_id === userId ? r.addressee_id : r.requester_id));
  const requesterIds = (incoming ?? []).map(r => r.requester_id);
  const profiles = await getPublicProfiles([...friendIds, ...requesterIds]);

  return NextResponse.json({
    inviteCode: me?.invite_code ?? null,
    me: { username: me?.username ?? null, email: me?.email ?? null },
    friends: friendIds.map(id => profiles[id]).filter(Boolean),
    incoming: (incoming ?? [])
      .map(r => ({ requestId: r.id, ...profiles[r.requester_id] }))
      .filter(r => r.id),
  });
}

// POST /api/friends — send a friend request by email
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const email = body.email?.trim().toLowerCase();
  if (!email) return NextResponse.json({ error: 'email required' }, { status: 400 });

  const db = supabaseAdmin();
  const { data: target } = await db.from('profiles').select('id').eq('email', email).maybeSingle();

  if (!target) return NextResponse.json({ error: 'לא נמצא משתמש עם המייל הזה' }, { status: 404 });
  if (target.id === userId) return NextResponse.json({ error: 'אי אפשר להוסיף את עצמך' }, { status: 400 });

  const { data: existing } = await db
    .from('friend_requests')
    .select('id, status, requester_id')
    .or(`and(requester_id.eq.${userId},addressee_id.eq.${target.id}),and(requester_id.eq.${target.id},addressee_id.eq.${userId})`)
    .maybeSingle();

  if (existing?.status === 'accepted') {
    return NextResponse.json({ status: 'already_friends' });
  }
  if (existing?.status === 'pending' && existing.requester_id === userId) {
    return NextResponse.json({ status: 'already_pending' });
  }
  if (existing?.status === 'pending' && existing.requester_id === target.id) {
    // They already invited me — this mutually confirms the friendship
    const result = await upsertAcceptedFriendship(userId, target.id);
    return NextResponse.json(result);
  }

  const { error } = await db
    .from('friend_requests')
    .insert({ requester_id: userId, addressee_id: target.id, status: 'pending' });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ status: 'pending' }, { status: 201 });
}
