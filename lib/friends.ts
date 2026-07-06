import { supabaseAdmin } from './supabase';

export interface FriendProfile {
  id: string;
  username: string | null;
  email: string;
  gender: 'bull' | 'bear' | null;
}

/** Fetch minimal public profile + avatar gender for a list of user ids. */
export async function getPublicProfiles(userIds: string[]): Promise<Record<string, FriendProfile>> {
  if (userIds.length === 0) return {};
  const db = supabaseAdmin();

  const [{ data: profiles }, { data: avatars }] = await Promise.all([
    db.from('profiles').select('id, username, email').in('id', userIds),
    db.from('user_avatar').select('user_id, gender').in('user_id', userIds),
  ]);

  const genderById: Record<string, 'bull' | 'bear'> = {};
  for (const a of (avatars ?? [])) genderById[a.user_id] = a.gender;

  const result: Record<string, FriendProfile> = {};
  for (const p of (profiles ?? [])) {
    result[p.id] = { id: p.id, username: p.username, email: p.email, gender: genderById[p.id] ?? null };
  }
  return result;
}

/** Ids of a user's accepted friends. */
export async function getFriendIds(userId: string): Promise<string[]> {
  const db = supabaseAdmin();
  const { data } = await db
    .from('friend_requests')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);

  return (data ?? []).map(r => (r.requester_id === userId ? r.addressee_id : r.requester_id));
}

/** Ensure two users are friends (accepted), regardless of which row/direction already exists. */
export async function upsertAcceptedFriendship(userA: string, userB: string) {
  const db = supabaseAdmin();
  const { data: existing } = await db
    .from('friend_requests')
    .select('id, status')
    .or(`and(requester_id.eq.${userA},addressee_id.eq.${userB}),and(requester_id.eq.${userB},addressee_id.eq.${userA})`)
    .maybeSingle();

  if (existing) {
    if (existing.status === 'accepted') return { status: 'already_friends' as const };
    await db.from('friend_requests').update({ status: 'accepted', updated_at: new Date().toISOString() }).eq('id', existing.id);
    return { status: 'accepted' as const };
  }

  const { error } = await db
    .from('friend_requests')
    .insert({ requester_id: userA, addressee_id: userB, status: 'accepted' });
  if (error) throw error;
  return { status: 'accepted' as const };
}
