import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

// POST /api/community/likes
// Toggles the current user's like on a post.
// Returns { liked: boolean } reflecting the NEW state.
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { post_id } = body;
  if (!post_id) return NextResponse.json({ error: 'post_id required' }, { status: 400 });

  const db = supabaseAdmin();

  // Check if already liked
  const { data: existing } = await db
    .from('community_likes')
    .select('id')
    .eq('user_id', userId)
    .eq('post_id', post_id)
    .maybeSingle();

  if (existing) {
    await db.from('community_likes').delete().eq('id', existing.id);
    return NextResponse.json({ liked: false });
  } else {
    await db.from('community_likes').insert({ user_id: userId, post_id });
    return NextResponse.json({ liked: true });
  }
}
