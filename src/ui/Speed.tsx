import { useState } from 'react';
import { estimateSpeed } from '../analysis/speed.ts';

export type SpeedResult = { lo: number; hi: number } | null;

export function Speed({ start, release, now, gap, moving, name, onResult }: {
  start: number; release: number | null; now: number; gap: number; moving: boolean; name: string; onResult: (r: SpeedResult) => void;
}) {
  const [metres, setMetres] = useState(''), [arrival, setArrival] = useState<number | null>(null);
  const r = release !== null && arrival !== null
    ? estimateSpeed({ releaseT: release, arrivalT: arrival, metres: Number(metres.replace(',', '.')), distanceError: 0.5, frameGap: gap, cameraMoving: moving }) : null;
  const set = (m: string, a: number | null) => {
    setMetres(m); setArrival(a);
    const x = release !== null && a !== null ? estimateSpeed({ releaseT: release, arrivalT: a, metres: Number(m.replace(',', '.')), distanceError: 0.5, frameGap: gap, cameraMoving: moving }) : null;
    onResult(x?.ok ? { lo: Math.round(x.lo), hi: Math.round(x.hi) } : null);
  };
  if (moving) return <section><h2>Speed</h2><p>Speed is off for this clip because the camera moved.</p></section>;
  return (
    <section>
      <h2>Speed, {name.toLowerCase()}</h2>
      <p>To estimate speed, we need the moment the ball arrives and how far it travelled. Step to the frame where it reaches the batter or stumps.</p>
      <div className="speed">
        <button className="second" onClick={() => set(metres, now)}>Ball arrives at {(now - start).toFixed(2)} s</button>
        <label>Distance from release, in metres
          <input inputMode="decimal" value={metres} placeholder="e.g. 17.7" onChange={(e) => set(e.target.value, arrival)} />
        </label>
      </div>
      <p className="quiet">On a full-length pitch it is about 17.7 m from one batting crease to the other. Junior pitches are shorter, so measure yours.</p>
      {r && (r.ok
        ? <p className="speedresult"><b>{Math.round(r.lo)} to {Math.round(r.hi)} km/h</b> average through the air, from {r.frames} frames. A speed gun reads the speed at release, which is higher.</p>
        : <p role="alert">{r.reason}</p>)}
    </section>
  );
}
