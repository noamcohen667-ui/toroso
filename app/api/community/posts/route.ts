import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { getUserIdFromRequest } from '@/lib/portfolio-store-supabase';
import { getFriendIds } from '@/lib/friends';

// GET /api/community/posts
// Returns posts from the current user and their friends, sorted by newest,
// with like+comment counts and whether current user liked each.
export async function GET(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  const db = supabaseAdmin();

  if (!userId) return NextResponse.json([]);

  const friendIds = await getFriendIds(userId);
  const visibleUserIds = [userId, ...friendIds];

  const { data: posts, error } = await db
    .from('community_posts')
    .select('*')
    .in('user_id', visibleUserIds)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!posts?.length) return NextResponse.json([]);

  const postIds = posts.map(p => p.id);

  // Fetch all likes + all comment ids in two queries
  const [{ data: allLikes }, { data: allComments }] = await Promise.all([
    db.from('community_likes').select('post_id, user_id').in('post_id', postIds),
    db.from('community_comments').select('post_id').in('post_id', postIds),
  ]);

  const likeCounts: Record<string, number> = {};
  const userLiked = new Set<string>();
  for (const like of (allLikes ?? [])) {
    likeCounts[like.post_id] = (likeCounts[like.post_id] ?? 0) + 1;
    if (like.user_id === userId) userLiked.add(like.post_id);
  }

  const commentCounts: Record<string, number> = {};
  for (const c of (allComments ?? [])) {
    commentCounts[c.post_id] = (commentCounts[c.post_id] ?? 0) + 1;
  }

  const result = posts.map(p => ({
    ...p,
    likeCount:    likeCounts[p.id]    ?? 0,
    commentCount: commentCounts[p.id] ?? 0,
    liked:        userLiked.has(p.id),
  }));

  return NextResponse.json(result);
}

// POST /api/community/posts — create a new post
export async function POST(req: NextRequest) {
  const userId = await getUserIdFromRequest(req);
  if (!userId) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { content, post_type = 'text', symbol, trade_action, shares, price, username } = body;

  if (!content?.trim()) return NextResponse.json({ error: 'content required' }, { status: 400 });

  const db = supabaseAdmin();

  // Try to get username from profiles if not provided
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
    .from('community_posts')
    .insert({ user_id: userId, username: displayName, content: content.trim(), post_type, symbol, trade_action, shares, price })
    .select()
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ...data, likeCount: 0, commentCount: 0, liked: false }, { status: 201 });
}
