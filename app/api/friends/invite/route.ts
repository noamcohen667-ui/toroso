import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';
import { upsertAcceptedFriendship } from '@/lib/friends';

// POST /api/friends/invite — redeem someone else's invite code, becoming friends immediately
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const code = body.code?.trim();
  if (!code) return NextResponse.json({ error: 'code required' }, { status: 400 });

  const db = supabaseAdmin();
  const { data: owner } = await db.from('profiles').select('id, username').eq('invite_code', code).maybeSingle();

  if (!owner) return NextResponse.json({ error: 'invite link לא תקין' }, { status: 404 });
  if (owner.id === userId) return NextResponse.json({ status: 'self' });

  const result = await upsertAcceptedFriendship(userId, owner.id);
  return NextResponse.json({ ...result, friendUsername: owner.username });
}
