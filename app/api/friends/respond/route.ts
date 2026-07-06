import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

// POST /api/friends/respond — accept or reject an incoming friend request
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { requestId, action } = body;
  if (!requestId || (action !== 'accept' && action !== 'reject')) {
    return NextResponse.json({ error: 'requestId and action (accept|reject) required' }, { status: 400 });
  }

  const db = supabaseAdmin();
  const { data: request } = await db.from('friend_requests').select('*').eq('id', requestId).single();

  if (!request || request.addressee_id !== userId) {
    return NextResponse.json({ error: 'not found' }, { status: 404 });
  }

  if (action === 'accept') {
    const { error } = await db
      .from('friend_requests')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', requestId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  } else {
    const { error } = await db.from('friend_requests').delete().eq('id', requestId);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ status: action === 'accept' ? 'accepted' : 'rejected' });
}
