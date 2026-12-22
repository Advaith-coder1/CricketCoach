import { useState } from 'react';
import { share, type NewSession } from '../data/store.ts';

/** Choose what friends see. Nothing is posted until the button is pressed. */
export function ShareForm({ session, has, onDone }: { session: string; has: NewSession; onDone?: () => void }) {
  const options = ([
    ['balls', has.discipline === 'batting' ? 'Number of shots' : 'Number of balls', has.balls != null, true],
    ['minutes', 'Minutes', has.minutes != null, true],
    ['focus', 'What you worked on', has.focus != null, true],
    ['strengths', 'What you did well', !!has.strengths?.length, true],
    ['fix', 'What you are fixing', !!has.fixes?.length, false],
    ['speed', 'Speed estimate', has.speed_low != null, false],
    ['professional', 'Closest professional', has.professional != null, false],
  ] as const).filter((o) => o[2]);
  const [on, setOn] = useState<string[]>(options.filter((o) => o[3]).map((o) => o[0]));
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'), [error, setError] = useState('');
  if (state === 'done') return <p role="status">Posted. Only your accepted friends can see it. You can hide or delete it on the <a href="#/friends">Friends page</a>.</p>;
  return (
    <details>
      <summary>Share with friends</summary>
      <p>Friends see the kind of practice, the date, and what you tick. They never see video.</p>
      {options.map(([id, label]) => (
        <label className="check" key={id}><input type="checkbox" checked={on.includes(id)} onChange={(e) => setOn(e.target.checked ? [...on, id] : on.filter((x) => x !== id))} />{label}</label>
      ))}
      <div className="actions"><button disabled={state === 'busy'} onClick={() => {
        setState('busy'); setError('');
        share(session, on).then(() => { setState('done'); onDone?.(); }, (e: Error) => { setError(e.message); setState('idle'); });
      }}>Post to friends</button></div>
      {error && <p role="alert" className="err">{error}</p>}
    </details>
  );
}
