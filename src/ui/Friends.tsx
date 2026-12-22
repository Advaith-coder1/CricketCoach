import { useCallback, useEffect, useState } from 'react';
import type { Account } from '../data/account.ts';
import { acceptFriend, blockPerson, deletePost, feed, FOCUS, hidePost, KIND, people, react, removeFriend, reportPerson, requestFriend, unblockPerson, type Post } from '../data/store.ts';
import { Gate } from './Gate.tsx';
import { day, ruleTitle } from './Progress.tsx';

const REASONS = { username: 'Offensive username', harassment: 'Bothering me', underage: 'May be under 13', other: 'Something else' };

function Person({ name, onRemove, onBlock, onReport }: { name: string; onRemove?: () => void; onBlock: () => void; onReport: (why: string) => void }) {
  const [sent, setSent] = useState(false);
  return (
    <details>
      <summary>Options for {name}</summary>
      <div className="actions">
        {onRemove && <button className="second" onClick={onRemove}>Remove friend</button>}
        <button className="second" onClick={onBlock}>Block</button>
        <label>Report <select value="" disabled={sent} onChange={(e) => { setSent(true); onReport(e.target.value); }}><option value="">{sent ? 'Report sent' : 'Choose a reason'}</option>{Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
    </details>
  );
}

export default function Friends({ account, invite }: { account: Account; invite: string | null }) {
  const [posts, setPosts] = useState<Post[] | null>(null), [who, setWho] = useState<Awaited<ReturnType<typeof people>> | null>(null);
  const [name, setName] = useState(invite ?? ''), [said, setSaid] = useState(''), [error, setError] = useState('');
  const me = account.profile?.id, open = account.friendsOpen;
  const load = useCallback(() => Promise.all([feed(), people()]).then(([f, p]) => { setPosts(f); setWho(p); }, (e: Error) => setError(e.message)), []);
  useEffect(() => { if (me && open) void load(); }, [me, open, load]);
  const act = (p: Promise<unknown>, then?: string) => { setError(''); setSaid(''); p.then(() => { if (then) setSaid(then); return load(); }, (e: Error) => setError(e.message)); };
  const link = `${location.origin}/#/add/${account.profile?.username}`;
  const other = (f: { requester: string; addressee: string }) => (f.requester === me ? f.addressee : f.requester);
  const label = (id: string) => who?.names[id] ?? 'Someone';
  return (
    <Gate account={account} title="Friends" intro="Add people you practice with and share your sessions. Only friends you accept can see your posts, and nobody ever sees your video.">
      <div className="narrow">
        <h1>Friends</h1>
        {!open ? <p>Friends is only open to adults for now. Your analysis and progress work as normal.</p> : (
          <>
            <form className="stack" onSubmit={(e) => { e.preventDefault(); act(requestFriend(name).then(() => setName('')), 'If that username is right, they will see your request.'); }}>
              <label>Add a friend by username<input required autoCapitalize="none" autoComplete="off" spellCheck={false} value={name} onChange={(e) => setName(e.target.value)} /></label>
              <button>Send request</button>
            </form>
            <button className="second" onClick={() => { navigator.clipboard.writeText(link).then(() => setSaid('Invite link copied.'), () => setSaid(`Your invite link: ${link}`)); }}>Copy my invite link</button>
            {said && <p role="status">{said}</p>}
            {error && <p role="alert" className="err">{error}</p>}

            {!!who?.friendships.length && <h2>Your friends</h2>}
            {who?.friendships.map((f) => {
              const id = other(f), n = label(id);
              return (
                <div className="row" key={f.id}>
                  <b>{n}</b>
                  {!f.accepted && f.addressee === me && <span className="actions"><button onClick={() => act(acceptFriend(f.id))}>Accept</button><button className="second" onClick={() => act(removeFriend(f.id))}>Decline</button></span>}
                  {!f.accepted && f.requester === me && <span>Waiting <button className="plain" onClick={() => act(removeFriend(f.id))}>Cancel</button></span>}
                  <Person name={n} onRemove={f.accepted ? () => act(removeFriend(f.id)) : undefined} onBlock={() => act(blockPerson(id))} onReport={(w) => act(reportPerson(id, w))} />
                </div>
              );
            })}
            {!!who?.blocked.length && <details><summary>Blocked people</summary>{who.blocked.map((id) => <div className="row" key={id}>{label(id)}<button className="second" onClick={() => act(unblockPerson(id))}>Unblock</button></div>)}</details>}

            <h2>Practice</h2>
            {posts?.length === 0 && <p>No posts yet. Save a session on the <a href="#/progress">Progress page</a>, then share it.</p>}
            {posts?.map((p) => {
              const c = p.content, mine = p.user_id === me, liked = p.reactions.some((r) => r.user_id === me);
              const title = c.fix && ruleTitle(c.fix), good = c.strengths?.map(ruleTitle).filter(Boolean);
              return (
                <article className="post" key={p.id}>
                  <header><h3>{mine ? 'You' : p.profiles?.username ?? 'Someone'}</h3><span>{day(c.practiced_on)}</span></header>
                  <p>{[KIND[c.discipline], c.balls && `${c.balls} ${c.balls === 1 ? 'ball' : 'balls'}${c.discipline === 'batting' ? ' faced' : ''}`, c.minutes && `${c.minutes} minutes`, c.focus && FOCUS[c.focus], c.speed && `about ${c.speed[0]} to ${c.speed[1]} km/h`].filter(Boolean).join(', ')}</p>
                  {!!good?.length && <p><b>Doing well:</b> {good.join(', ')}</p>}
                  {title && <p><b>Working on:</b> {title}</p>}
                  {c.professional && <p><b>Moves most like:</b> {c.professional}</p>}
                  <div className="actions">
                    {mine ? <><span>{p.reactions.length ? `${p.reactions.length} well played` : 'No reactions yet'}</span>
                      <button className="second" onClick={() => act(hidePost(p.id, !p.hidden))}>{p.hidden ? 'Show to friends' : 'Hide'}</button><button className="plain" onClick={() => act(deletePost(p.id))}>Delete</button></>
                      : <button className={liked ? '' : 'second'} aria-pressed={liked} onClick={() => act(react(p.id, me!, !liked))}>Well played{p.reactions.length ? ` (${p.reactions.length})` : ''}</button>}
                  </div>
                </article>
              );
            })}
          </>
        )}
      </div>
    </Gate>
  );
}
