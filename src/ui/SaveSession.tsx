import { useState } from 'react';
import type { Action } from '../analysis/session.ts';
import type { Coaching } from '../coaching/coach.ts';
import type { ProMatch } from '../coaching/match.ts';
import type { Account } from '../data/account.ts';
import { saveSession, today } from '../data/store.ts';
import { ShareForm } from './ShareForm.tsx';
import type { SpeedResult } from './Speed.tsx';
import type { Setup } from './types.ts';

export function SaveSession({ account, setup, items, read, speeds, match, fps }: {
  account: Account; setup: Setup; items: Action[]; read: Coaching; speeds: Record<string, SpeedResult>; match: ProMatch | null; fps: number;
}) {
  const [saved, setSaved] = useState<{ id: string; key: string } | null>(null);
  const [state, setState] = useState<'idle' | 'busy'>('idle'), [error, setError] = useState('');
  if (account.state === 'off' || account.state === 'loading') return null;
  const known = items.map((i) => speeds[i.id]).filter((s) => s != null);
  const fixes = read.fixes.map((f) => f.rule.id), strengths = read.strengths.map((f) => f.rule.id);
  const last = items[items.length - 1];
  const row = {
    source: 'video' as const, discipline: setup.discipline, camera_view: setup.view, balls: items.length, practiced_on: today(),
    fixes, strengths, fps: Math.round(fps), app_version: '1',
    professional: match?.found && match.strength !== 'loose' ? match.pro.name : null,
    speed_low: known.length ? Math.min(...known.map((s) => s.lo)) : null, speed_high: known.length ? Math.max(...known.map((s) => s.hi)) : null,
    measurements: last.measurements.filter((m) => m.value !== null && m.confidence !== 'low').map((m) => ({ id: m.id, label: m.label, band: m.band! })),
  };
  const key = JSON.stringify(row);
  const save = async () => {
    setState('busy'); setError('');
    try { setSaved({ id: await saveSession(row), key }); } catch (e) { setError((e as Error).message); }
    setState('idle');
  };
  return (
    <section>
      <h2>Keep this result</h2>
      {!account.user ? <p><a href="#/account">Sign in</a> to save results and see your progress. Your report stays here while you do, unless the sign-in page replaces this one, so finish reading first.</p>
        : !account.profile ? <p><a href="#/account">Finish setting up your account</a> to save this.</p>
          : saved?.key === key ? <><p role="status">Saved to your progress. Your video was not uploaded.</p>
            {account.friendsOpen && <ShareForm session={saved.id} has={row} />}</>
            : <><p>This saves the advice and measurements. Your video stays on this device.</p>
              <button onClick={() => void save()} disabled={state === 'busy'}>{state === 'busy' ? 'Saving' : saved ? 'Save the updated result' : 'Save result'}</button></>}
      {error && <p role="alert" className="err">{error}</p>}
    </section>
  );
}
