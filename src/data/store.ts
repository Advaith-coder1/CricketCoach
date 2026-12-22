import { db, ok } from './client.ts';

export type Discipline = 'pace' | 'spin' | 'batting';
export type Saved = {
  id: string; practiced_on: string; source: 'video' | 'log'; discipline: Discipline; camera_view: string | null;
  balls: number | null; minutes: number | null; focus: string | null; fixes: string[]; strengths: string[];
  professional: string | null; speed_low: number | null; speed_high: number | null;
  measurements: { id: string; label: string; band: string }[];
};
export type NewSession = Partial<Omit<Saved, 'id'>> & { source: Saved['source']; discipline: Discipline; fps?: number; app_version?: string };
export type Content = {
  discipline: Discipline; practiced_on: string; balls?: number; minutes?: number; focus?: string;
  fix?: string; strengths?: string[]; professional?: string; speed?: [number, number];
};
export type Post = { id: string; user_id: string; session_id: string; created_at: string; hidden: boolean; content: Content; reactions: { user_id: string }[]; profiles: { username: string } | null };
export type Friendship = { id: string; requester: string; addressee: string; accepted: boolean };

const COLUMNS = 'id, practiced_on, source, discipline, camera_view, balls, minutes, focus, fixes, strengths, professional, speed_low, speed_high, measurements';
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const FOCUS: Record<string, string> = {
  'line-and-length': 'Line and length', speed: 'Speed', technique: 'Technique', variations: 'Variations', defence: 'Defence',
  attacking: 'Attacking shots', fitness: 'Fitness', 'match-practice': 'Match practice',
};
export const KIND: Record<Discipline, string> = { pace: 'Pace bowling', spin: 'Spin bowling', batting: 'Batting' };

export async function saveSession(s: NewSession): Promise<string> {
  return (ok(await (await db()).from('sessions').insert(s).select('id').single()) as { id: string }).id;
}
export async function listSessions(): Promise<Saved[]> {
  return ok(await (await db()).from('sessions').select(COLUMNS).order('practiced_on', { ascending: false }).order('created_at', { ascending: false }).limit(200)) as Saved[];
}
export async function deleteSession(id: string) { ok(await (await db()).from('sessions').delete().eq('id', id)); }

async function call(fn: string, args: Record<string, unknown> = {}) { return ok(await (await db()).rpc(fn, args)) as unknown; }
export const createProfile = (new_username: string, birth_date: string) => call('create_profile', { new_username, birth_date });
export const share = (session: string, include: string[]) => call('share_session', { session, include });
export const requestFriend = (friend_username: string) => call('request_friend', { friend_username });
export const acceptFriend = (friendship: string) => call('accept_friend', { friendship });
export const removeFriend = (friendship: string) => call('remove_friend', { friendship });
export const blockPerson = (person: string) => call('block_person', { person });
export const unblockPerson = (person: string) => call('unblock_person', { person });
export const reportPerson = (person: string, why: string) => call('report_person', { person, why });
export const deleteAccount = () => call('delete_my_account');

export async function feed(): Promise<Post[]> {
  return ok(await (await db()).from('posts').select('id, user_id, session_id, created_at, hidden, content, reactions(user_id), profiles!posts_user_id_fkey(username)')
    .order('created_at', { ascending: false }).limit(60)) as unknown as Post[];
}
export async function people() {
  const c = await db();
  const [f, p, b] = await Promise.all([
    c.from('friendships').select('id, requester, addressee, accepted'), c.from('profiles').select('id, username'), c.from('blocks').select('blocked'),
  ]);
  return {
    friendships: ok(f) as Friendship[], blocked: (ok(b) as { blocked: string }[]).map((x) => x.blocked),
    names: Object.fromEntries((ok(p) as { id: string; username: string }[]).map((x) => [x.id, x.username])) as Record<string, string>,
  };
}
export async function react(post: string, me: string, on: boolean) {
  const t = (await db()).from('reactions');
  ok(on ? await t.insert({ post_id: post }) : await t.delete().eq('post_id', post).eq('user_id', me));
}
export async function hidePost(id: string, hidden: boolean) { ok(await (await db()).from('posts').update({ hidden }).eq('id', id)); }
export async function deletePost(id: string) { ok(await (await db()).from('posts').delete().eq('id', id)); }
