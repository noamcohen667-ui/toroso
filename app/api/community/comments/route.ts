import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';

// GET /api/community/comments?post_id=xxx
export async function GET(req: NextRequest) {
  const postId = new URL(req.url).searchParams.get('post_id');
  if (!postId) return NextResponse.json({ error: 'post_id required' }, { status: 400 });

  const db = supabaseAdmin();
  const { data, error } = await db
    .from('community_comments')
    .select('*')
    .eq('post_id', postId)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data ?? []);
}

// POST /api/community/comments — add a comment to a post
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { post_id, content, username } = body;
  if (!post_id || !content?.trim()) {
    return NextResponse.json({ error: 'post_id and content required' }, { status: 400 });
  }

  const db = supabaseAdmin();

  let displayName = username?.trim() || 'שחקן';
  if (!username) {
    const { data: profile } = await db
      .from('profiles')
      .select('username')
      .eq('id', userId)
      .single();
    if (profile?.username) displayName = profile.username;
  }

  const { data, error } = await db
    .from('community_comments')
    .insert({ user_id: userId, post_id, username: displayName, content: content.trim() })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data, { status: 201 });
}
