import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

/** Runs the real migrations in an in-memory Postgres and checks who can see what. */
let db: PGlite;
const id = (n: number) => `00000000-0000-0000-0000-00000000000${n}`;
const [ANN, BEN, CAT, TEEN, EVE] = [1, 2, 3, 4, 5].map(id);

async function as<T = Record<string, unknown>>(user: string | null, sql: string, args: unknown[] = []): Promise<T[]> {
  return db.transaction(async (tx) => {
    await tx.query(`select set_config('test.uid', $1, true)`, [user ?? '']);
    await tx.exec(`set local role ${user ? 'authenticated' : 'anon'}`);
    return (await tx.query<T>(sql, args)).rows;
  });
}
const born = (years: number) => new Date(Date.now() - years * 366 * 864e5).toISOString().slice(0, 10);
const friends = async (a: string, b: string, nameB: string) => {
  await as(a, 'select request_friend($1)', [nameB]);
  const [f] = await as<{ id: string }>(b, 'select id from friendships where requester = $1', [a]);
  await as(b, 'select accept_friend($1)', [f.id]);
};
const session = async (user: string) => (await as<{ id: string }>(user,
  `insert into sessions (source, discipline, balls, fixes, strengths, speed_low, speed_high) values ('video','pace',6,'{pace-head-falling}','{pace-front-arm-high}',88,99) returning id`))[0].id;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;`);
  for (const f of readdirSync('supabase/migrations').sort()) await db.exec(readFileSync(`supabase/migrations/${f}`, 'utf8'));
  for (const u of [ANN, BEN, CAT, TEEN, EVE]) await db.query('insert into auth.users values ($1)', [u]);
  for (const [u, n, age] of [[ANN, 'ann', 30], [BEN, 'ben', 25], [CAT, 'cat', 40], [TEEN, 'teen', 15]] as const) await as(u, 'select create_profile($1, $2)', [n, born(age)]);
}, 60_000);

describe('accounts', () => {
  it('refuses under-13s and bad usernames', async () => {
    await expect(as(EVE, 'select create_profile($1, $2)', ['eve', born(11)])).rejects.toThrow(/13 or older/);
    await expect(as(EVE, 'select create_profile($1, $2)', ['ann', born(20)])).rejects.toThrow(/taken/);
    await expect(as(EVE, 'select create_profile($1, $2)', ['no spaces!', born(20)])).rejects.toThrow(/3 to 20/);
  });
  it('keeps age private and unchangeable', async () => {
    expect(await as(ANN, 'select * from account_age')).toHaveLength(1);
    await expect(as(TEEN, 'update account_age set adult = true')).rejects.toThrow(/permission denied/);
    await expect(as(TEEN, 'insert into account_age values ($1, true)', [TEEN])).rejects.toThrow(/permission denied/);
  });
  it('gives signed-out visitors nothing', async () => {
    for (const t of ['profiles', 'sessions', 'posts', 'friendships', 'reactions', 'blocks', 'reports', 'account_age']) await expect(as(null, `select * from ${t}`)).rejects.toThrow(/permission denied/);
    await expect(as(null, 'select request_friend($1)', ['ann'])).rejects.toThrow(/permission denied/);
  });
});

describe('sessions', () => {
  it('are readable, writable and deletable only by their owner', async () => {
    const s = await session(ANN);
    expect(await as(ANN, 'select * from sessions where id = $1', [s])).toHaveLength(1);
    expect(await as(BEN, 'select * from sessions where id = $1', [s])).toHaveLength(0);
    await as(BEN, 'delete from sessions where id = $1', [s]);
    expect(await as(ANN, 'select * from sessions where id = $1', [s])).toHaveLength(1);
    await expect(as(BEN, `insert into sessions (user_id, source, discipline) values ($1, 'log', 'pace')`, [ANN])).rejects.toThrow(/row-level security/);
  });
  it('have no room for frame-by-frame body data', async () => {
    const big = JSON.stringify(Array.from({ length: 200 }, () => Array.from({ length: 33 }, () => [0.123, 0.456])));
    await expect(as(ANN, `insert into sessions (source, discipline, measurements) values ('video', 'pace', $1)`, [big])).rejects.toThrow(/check constraint/);
  });
});

describe('friends and posts', () => {
  it('shows a post to friends only, with only the chosen fields', async () => {
    await friends(ANN, BEN, 'ben');
    const s = await session(ANN);
    const [{ share_session: p }] = await as<{ share_session: string }>(ANN, `select share_session($1, '{balls,fix}')`, [s]);
    const seen = await as<{ content: Record<string, unknown>; audience: string }>(BEN, 'select * from posts where id = $1', [p]);
    expect(seen[0].audience).toBe('friends');
    expect(Object.keys(seen[0].content).sort()).toEqual(['balls', 'discipline', 'fix', 'practiced_on']);
    expect(await as(CAT, 'select * from posts where id = $1', [p])).toHaveLength(0);
    expect(await as(BEN, 'select * from sessions where id = $1', [s])).toHaveLength(0);
    expect(await as(null, 'select * from public_post($1)', [p])).toHaveLength(0);
    await expect(as(CAT, 'insert into reactions (post_id) values ($1)', [p])).rejects.toThrow(/row-level security/);
    await as(BEN, 'insert into reactions (post_id) values ($1)', [p]);
    expect(await as(ANN, 'select * from reactions where post_id = $1', [p])).toHaveLength(1);

    await as(ANN, 'update posts set hidden = true where id = $1', [p]);
    expect(await as(BEN, 'select * from posts where id = $1', [p])).toHaveLength(0);
    await as(ANN, 'update posts set hidden = false where id = $1', [p]);
    await expect(as(ANN, `update posts set content = '{"x":1}' where id = $1`, [p])).rejects.toThrow(/permission denied/);
    await expect(as(ANN, `insert into posts (user_id, session_id, content) values ($1, $2, '{}')`, [ANN, s])).rejects.toThrow(/permission denied/);
  });
  it('does not treat a pending request as a friend, or let the sender accept it', async () => {
    await as(CAT, 'select request_friend($1)', ['ann']);
    expect(await as(CAT, 'select * from posts where user_id = $1', [ANN])).toHaveLength(0);
    const [f] = await as<{ id: string }>(CAT, 'select id from friendships where requester = $1', [CAT]);
    await expect(as(CAT, 'select accept_friend($1)', [f.id])).rejects.toThrow(/no longer there/);
    await expect(as(CAT, 'update friendships set accepted = true')).rejects.toThrow(/permission denied/);
    await as(ANN, 'select remove_friend($1)', [f.id]);
  });
  it('answers an unknown username the same way as a known one', async () => {
    await expect(as(ANN, 'select request_friend($1)', ['nobody_here'])).resolves.toBeDefined();
    expect(await as(CAT, 'select * from profiles')).toHaveLength(1);
  });
  it('keeps under-18s out while friends is adults only', async () => {
    const [{ friends_open }] = await as<{ friends_open: boolean }>(TEEN, 'select friends_open()');
    expect(friends_open).toBe(false);
    await expect(as(TEEN, 'select request_friend($1)', ['ann'])).rejects.toThrow(/not open/);
    await as(ANN, 'select request_friend($1)', ['teen']);
    expect(await as(TEEN, 'select * from friendships')).toHaveLength(0);
    const s = await session(TEEN);
    await expect(as(TEEN, `select share_session($1, '{}')`, [s])).rejects.toThrow(/not open/);
  });
  it('shows a public post by link only, and never lists it', async () => {
    const s = await session(CAT);
    const [{ share_session: p }] = await as<{ share_session: string }>(CAT, `select share_session($1, '{balls}', 'public')`, [s]);
    expect(await as(null, 'select * from public_post($1)', [p])).toHaveLength(1);
    expect(await as(BEN, 'select * from posts where id = $1', [p])).toHaveLength(0);
  });
  it('hides both people from each other after a block, and after removal', async () => {
    const [mine] = await as<{ id: string }>(ANN, 'select id from posts');
    await as(BEN, 'select block_person($1)', [ANN]);
    expect(await as(BEN, 'select * from posts where id = $1', [mine.id])).toHaveLength(0);
    expect(await as(ANN, 'select * from profiles where id = $1', [BEN])).toHaveLength(0);
    expect(await as(BEN, 'select * from profiles where id = $1', [ANN])).toHaveLength(1);
    await as(ANN, 'select request_friend($1)', ['ben']);
    expect(await as(BEN, 'select * from friendships')).toHaveLength(0);
    expect(await as(ANN, 'select * from blocks')).toHaveLength(0);
    await as(BEN, 'select unblock_person($1)', [ANN]);
    await friends(ANN, BEN, 'ben');
    expect(await as(BEN, 'select * from posts where id = $1', [mine.id])).toHaveLength(1);
    const [f] = await as<{ id: string }>(ANN, 'select id from friendships');
    await as(ANN, 'select remove_friend($1)', [f.id]);
    expect(await as(BEN, 'select * from posts where id = $1', [mine.id])).toHaveLength(0);
  });
  it('deletes everything with the account', async () => {
    await as(ANN, 'select delete_my_account()');
    for (const t of ['profiles', 'sessions', 'posts']) expect((await db.query(`select * from public.${t} where ${t === 'profiles' ? 'id' : 'user_id'} = $1`, [ANN])).rows).toHaveLength(0);
  });
});
