import { useCallback, useEffect, useState } from 'react';
import { RULES } from '../coaching/rules.ts';
import type { Account } from '../data/account.ts';
import { deleteSession, FOCUS, KIND, listSessions, saveSession, today, type Discipline, type Saved } from '../data/store.ts';
import { Gate } from './Gate.tsx';
import { ShareForm } from './ShareForm.tsx';

export const ruleTitle = (id: string) => RULES.find((r) => r.id === id)?.title ?? null;
export const day = (d: string) => new Date(`${d}T12:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const num = (s: string) => (s.trim() === '' ? null : Number(s));

/** Compare with the last session of the same kind filmed from the same place. Other comparisons would mislead. */
function change(s: Saved, all: Saved[]): string | null {
  if (s.source !== 'video') return null;
  const before = all.slice(all.indexOf(s) + 1).find((x) => x.source === 'video' && x.discipline === s.discipline && x.camera_view === s.camera_view);
  if (!before) return null;
  const gone = before.fixes.filter((f) => !s.fixes.includes(f)).map(ruleTitle).filter(Boolean);
  const still = before.fixes.filter((f) => s.fixes.includes(f)).map(ruleTitle).filter(Boolean);
  if (still.length) return `Still working on: ${still.join(', ')}.`;
  return gone.length ? `Not seen this time: ${gone.join(', ')}.` : null;
}

export default function Progress({ account }: { account: Account }) {
  const [list, setList] = useState<Saved[] | null>(null), [error, setError] = useState(''), [asking, setAsking] = useState('');
  const [kind, setKind] = useState<Discipline>('pace'), [balls, setBalls] = useState(''), [minutes, setMinutes] = useState(''), [focus, setFocus] = useState(''), [date, setDate] = useState(today);
  const me = account.profile?.id;
  const load = useCallback(() => listSessions().then(setList, (e: Error) => setError(e.message)), []);
  useEffect(() => { if (me) void load(); }, [me, load]);
  const act = (p: Promise<unknown>) => { setError(''); p.then(load, (e: Error) => setError(e.message)); };
  return (
    <Gate account={account} title="Your progress" intro="Save results and practice sessions, then see what changes over time.">
      <div className="narrow">
        <h1>Your progress</h1>
        {error && <p role="alert" className="err">{error}</p>}
        <details>
          <summary>Log a practice without video</summary>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault();
            act(saveSession({ source: 'log', discipline: kind, practiced_on: date, balls: num(balls), minutes: num(minutes), focus: focus || null }).then(() => { setBalls(''); setMinutes(''); }));
          }}>
            <label>What you practiced<select value={kind} onChange={(e) => setKind(e.target.value as Discipline)}>{Object.entries(KIND).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Date<input type="date" required value={date} max={today()} onChange={(e) => setDate(e.target.value)} /></label>
            <label>Balls<input type="number" inputMode="numeric" min="1" max="2000" value={balls} onChange={(e) => setBalls(e.target.value)} /></label>
            <label>Minutes<input type="number" inputMode="numeric" min="1" max="720" value={minutes} onChange={(e) => setMinutes(e.target.value)} /></label>
            <label>What you worked on<select value={focus} onChange={(e) => setFocus(e.target.value)}><option value="">Not sure</option>{Object.entries(FOCUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <button>Save practice</button>
          </form>
        </details>
        {!list && !error && <p className="quiet">Loading your sessions</p>}
        {list?.length === 0 && <p>Nothing saved yet. <a href="#/">Analyze a video</a> or log a practice to start.</p>}
        {list?.map((s) => (
          <section className="post" key={s.id}>
            <header><h2>{KIND[s.discipline]}</h2><span>{day(s.practiced_on)}</span></header>
            <p>{[s.balls && `${s.balls} ${s.discipline === 'batting' && s.source === 'video' ? 'shot' : 'ball'}${s.balls === 1 ? '' : 's'}`, s.minutes && `${s.minutes} minutes`, s.focus && FOCUS[s.focus], s.speed_low && `about ${s.speed_low} to ${s.speed_high} km/h`].filter(Boolean).join(', ')}</p>
            {s.fixes.length > 0 && <p><b>Work on:</b> {s.fixes.map(ruleTitle).filter(Boolean).join(', ')}</p>}
            {s.strengths.length > 0 && <p><b>Doing well:</b> {s.strengths.map(ruleTitle).filter(Boolean).join(', ')}</p>}
            {change(s, list) && <p>{change(s, list)}</p>}
            {s.measurements.length > 0 && <details><summary>Measurements</summary><ul>{s.measurements.map((m) => <li key={m.id}>{m.label}: {m.band}</li>)}</ul></details>}
            {account.friendsOpen && <ShareForm session={s.id} has={s} />}
            {asking === s.id
              ? <div className="actions"><button onClick={() => act(deleteSession(s.id))}>Delete this session</button><button className="second" onClick={() => setAsking('')}>Keep it</button></div>
              : <button className="plain" onClick={() => setAsking(s.id)}>Delete</button>}
          </section>
        ))}
      </div>
    </Gate>
  );
}
