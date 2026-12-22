import { useEffect, useRef, useState } from 'react';
import type { Pt } from '../analysis/types.ts';
import { findPlayers } from '../tracking/client.ts';
import { MIN_TORSO, torso } from '../analysis/quality.ts';
import { boxOf } from '../tracking/follow.ts';
import type { Quality } from '../tracking/protocol.ts';
import type { ClipState } from './types.ts';

const sec = (t: number) => `${t.toFixed(1)} s`;

export function PickPlayer({ clip, max, batting, quality, position, onPick, onSkip }: {
  clip: ClipState; max: number; batting: boolean; quality: Quality; position: string | null;
  onPick: (seed: { t: number; pts: Pt[] }, from: number, to: number) => void; onSkip: () => void;
}) {
  const info = clip.info!;
  const end = info.start + info.duration;
  const [from, setFrom] = useState(clip.from), [to, setTo] = useState(clip.to);
  const [t, setT] = useState(info.start + Math.min(info.duration * (batting ? 0.1 : 0.2), 2));
  const [found, setFound] = useState<{ t: number; players: Pt[][] } | null>(null);
  const [state, setState] = useState<'looking' | 'done' | 'error'>('looking');
  const [error, setError] = useState('');
  const [chosen, setChosen] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const run = useRef(0), scanned = useRef(false), shown = useRef<number | null>(null);

  useEffect(() => {
    const id = ++run.current;
    if (!scanned.current) {
      // The player is often out of view at the start, so look at a few moments and open on the clearest one.
      setState('looking');
      (async () => {
        let best: { t: number; size: number; r: { t: number; players: Pt[][] } } | null = null;
        for (const u of batting ? [0.1, 0.3, 0.5] : [0.3, 0.45, 0.6, 0.75]) {
          const at = from + (to - from) * u;
          const r = await findPlayers(clip.file, at, quality);
          if (run.current !== id) return;
          const size = Math.max(0, ...r.players.map((p) => boxOf(p).size));
          if (!best || size > best.size) best = { t: at, size, r };
          if (size > info.height * 0.35) break;
        }
        scanned.current = true;
        shown.current = best!.t;
        setT(best!.t); setFound(best!.r); setChosen(0); setState('done');
        if (video.current) video.current.currentTime = best!.t - info.start + 0.001;
      })().catch((e: Error) => { if (run.current === id) { scanned.current = true; setError(e.message); setState('error'); } });
      return () => { if (!scanned.current) run.current++; };
    }
    if (shown.current === t) return;
    shown.current = t;
    setState('looking'); setFound(null);
    if (video.current) video.current.currentTime = t - info.start + 0.001;
    const wait = setTimeout(() => {
      findPlayers(clip.file, t, quality).then((r) => {
        if (run.current !== id) return;
        setFound(r); setChosen(0); setState('done');
      }, (e: Error) => { if (run.current === id) { setError(e.message); setState('error'); } });
    }, 250);
    return () => clearTimeout(wait);
  // The range only matters for the first scan, so it is left out on purpose.
  }, [t, clip.file, quality, info.start]);

  const move = (v: number) => setT(Math.max(from, Math.min(to - 0.05, v)));
  const setRange = (a: number, b: number) => {
    setFrom(a); setTo(b);
    if (t < a || t > b - 0.05) setT(Math.min(a + 0.1, b - 0.05));
  };
  const boxes = found?.players.map(boxOf) ?? [];
  return (
    <section className="pick">
      <h1>{boxes.length > 1 ? 'Tap the player to coach' : 'Is this the right player?'}</h1>
      {position && <p className="quiet">{position}: {clip.name}</p>}
      <div className="pickgrid">
        <div className="frame" style={{ aspectRatio: `${info.width} / ${info.height}`, ['--ar' as string]: info.width / info.height }}>
          <video ref={video} src={clip.url} muted playsInline preload="auto" onLoadedMetadata={(e) => { e.currentTarget.currentTime = t - info.start + 0.001; }} />
          {boxes.map((b, i) => (
            <button key={i} className={`box ${i === chosen ? 'on' : ''}`} aria-pressed={i === chosen} aria-label={`Player ${i + 1}`} onClick={() => setChosen(i)}
              style={{
                left: `${((b.cx - b.size * 0.4) / info.width) * 100}%`, top: `${((b.cy - b.size * 0.58) / info.height) * 100}%`,
                width: `${((b.size * 0.8) / info.width) * 100}%`, height: `${((b.size * 1.16) / info.height) * 100}%`,
              }} />
          ))}
        </div>
        <div className="pickside">
          <p aria-live="polite">
            {state === 'looking' && 'Looking for players. The first time takes longer, while the tracker downloads.'}
            {state === 'error' && error}
            {state === 'done' && (boxes.length === 0 ? 'No player found at this moment. Move the slider to where the whole body is visible.'
              : boxes.length === 1 ? 'We found one player. Move the slider if it is the wrong person.' : `We found ${boxes.length} people. Tap the right one.`)}
          </p>
          {state === 'done' && batting && boxes.length > 0 && torso(found!.players[chosen]) < MIN_TORSO && (
            <p className="warn">This player looks too small to judge. Film from closer, or zoom in, so they fill at least a third of the height.</p>
          )}
          <label>Moment to look at<output>{sec(t - info.start)}</output>
            <input type="range" min={from} max={to - 0.05} step="any" value={t} onChange={(e) => move(+e.target.value)} />
          </label>
          <label>Start of the {batting ? 'session' : 'ball'}<output>{sec(from - info.start)}</output>
            <input type="range" min={info.start} max={end - 0.5} step={0.1} value={from}
              onChange={(e) => { const a = +e.target.value; setRange(a, Math.min(end, Math.max(a + 0.5, Math.min(to, a + max)))); }} />
          </label>
          <label>End<output>{sec(to - info.start)}</output>
            <input type="range" min={info.start + 0.5} max={end} step={0.1} value={to}
              onChange={(e) => { const b = +e.target.value; setRange(Math.max(info.start, Math.min(b - 0.5, Math.max(from, b - max))), b); }} />
          </label>
          {info.duration > max && <p className="quiet">This video is longer than {max} seconds, so choose the part to analyze.</p>}
          <div className="actions">
            <button disabled={!boxes.length} onClick={() => onPick({ t: found!.t, pts: found!.players[chosen] }, from, to)}>Use this player</button>
            <button className="plain" onClick={onSkip}>Skip this clip</button>
          </div>
        </div>
      </div>
    </section>
  );
}
