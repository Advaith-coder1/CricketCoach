import { useCallback, useEffect, useRef, useState } from 'react';
import { clean, median, nearestIndex } from '../analysis/geometry.ts';
import type { Action } from '../analysis/session.ts';
import { boxOf } from '../tracking/follow.ts';
import type { ClipState } from './types.ts';

const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [23, 24], [11, 23], [12, 24], [23, 25], [25, 27], [24, 26], [26, 28], [27, 31], [28, 32]];
export type Look = { clip: string; t: number; n: number };

export function Viewer({ clip, action, look, bowling, onIndex, onRelease, onFrontFoot, side }: {
  clip: ClipState; action: Action | null; look: Look | null; bowling: boolean; side: boolean;
  onIndex: (i: number) => void; onRelease: (i: number) => void; onFrontFoot: (i: number) => void;
}) {
  const track = clip.result!.track, start = clip.info!.start;
  const video = useRef<HTMLVideoElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [i, setI] = useState(() => action?.keyMoments.find((k) => k.id === 'release' || k.id === 'impact')?.index ?? 0);
  const [body, setBody] = useState(true), [playing, setPlaying] = useState(false), [close, setClose] = useState(true);
  const smooth = useRef({ from: track, to: clean(track) });
  if (smooth.current.from !== track) smooth.current = { from: track, to: clean(track) };
  const frames = smooth.current.to.frames;
  const f = frames[Math.min(i, frames.length - 1)];

  useEffect(() => { if (look && look.clip === clip.id) { video.current?.pause(); setI(nearestIndex(track, look.t)); } }, [look, clip.id, track]);
  useEffect(() => { onIndex(i); }, [i, onIndex]);
  useEffect(() => {
    const v = video.current;
    if (v && !playing) v.currentTime = Math.max(0, f.t - start + 0.002);
  }, [f.t, start, playing]);

  const draw = useCallback((pts: typeof f.pts) => {
    const c = canvas.current;
    if (!c) return;
    c.width = track.width; c.height = track.height;
    const g = c.getContext('2d')!;
    if (!pts || !body) return;
    const size = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
    g.lineCap = 'round';
    for (const [w, color] of [[size / 45, 'rgba(0,0,0,.55)'], [size / 90, '#ffe14d']] as const) {
      g.lineWidth = Math.max(1, w); g.strokeStyle = color;
      for (const [a, b] of BONES) {
        if (pts[a].v < 0.4 || pts[b].v < 0.4) continue;
        g.beginPath(); g.moveTo(pts[a].x, pts[a].y); g.lineTo(pts[b].x, pts[b].y); g.stroke();
      }
    }
  }, [track, body]);
  useEffect(() => { if (!playing) draw(f.pts); }, [draw, f, playing]);

  useEffect(() => {
    if (!playing) return;
    let id = 0;
    const last = frames[frames.length - 1].t;
    const tick = () => {
      const v = video.current;
      if (!v) return;
      const k = nearestIndex(track, v.currentTime + start);
      draw(frames[k].pts); setI(k);
      if (v.ended || v.currentTime + start >= last) { v.pause(); setPlaying(false); } else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, draw, frames, start, track]);

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (playing) { v.pause(); setPlaying(false); return; }
    if (i >= frames.length - 2) { setI(0); v.currentTime = frames[0].t - start; }
    v.playbackRate = 0.25;
    void v.play().then(() => setPlaying(true), () => setPlaying(false));
  };
  const go = (k: number) => { video.current?.pause(); setPlaying(false); setI(Math.max(0, Math.min(frames.length - 1, k))); };
  // Zoom to the player, averaged over nearby frames so the picture does not shake.
  const near = frames.slice(Math.max(0, i - 4), i + 5).flatMap((x) => (x.pts ? [boxOf(x.pts)] : []));
  const zoom = close && near.length > 0;
  const span = zoom ? Math.max(...near.map((b) => b.size)) * 1.35 : 0;
  const layer = zoom ? {
    width: `${(track.width / span) * 100}%`, height: `${(track.height / span) * 100}%`,
    left: `${50 - (median(near.map((b) => b.cx)) / span) * 100}%`, top: `${50 - (median(near.map((b) => b.cy)) / span) * 100}%`,
  } : { inset: 0 };
  const ratio = close ? 1 : track.width / track.height;
  return (
    <div className="viewer">
      <div className="frame" style={{ aspectRatio: ratio, ['--ar' as string]: ratio }}>
        <div className="layer" style={layer}>
        <video ref={video} src={clip.url} muted playsInline preload="auto" onLoadedMetadata={(e) => { e.currentTarget.currentTime = Math.max(0, f.t - start + 0.002); }} />
        <canvas ref={canvas} aria-hidden="true" />
        </div>
      </div>
      {!!action?.keyMoments.length && (
        <div className="moments" role="group" aria-label="Key moments">
          {action.keyMoments.map((k) => (
            <button key={k.id} className={k.index === i ? 'on' : ''} onClick={() => go(k.index)}>
              <b>{k.label}{!k.sure && '?'}</b><span>{(k.t - start).toFixed(2)} s</span>
            </button>
          ))}
        </div>
      )}
      <input type="range" aria-label="Position in the clip" min={0} max={frames.length - 1} value={i} onChange={(e) => go(+e.target.value)} />
      <div className="transport">
        <button className="second" onClick={() => go(i - 1)} aria-label="One frame back">‹</button>
        <button className="second" onClick={toggle}>{playing ? 'Pause' : 'Play slowly'}</button>
        <button className="second" onClick={() => go(i + 1)} aria-label="One frame forward">›</button>
        <span className="time">{(f.t - start).toFixed(2)} s</span>
        <label className="check"><input type="checkbox" checked={body} onChange={(e) => setBody(e.target.checked)} />Body lines</label>
        <label className="check"><input type="checkbox" checked={close} onChange={(e) => setClose(e.target.checked)} />Zoom in</label>
      </div>
      {!f.pts && <p className="quiet">The player was not tracked at this moment.</p>}
      {bowling && (
        <details className="correct">
          <summary>Release in the wrong place?</summary>
          <p>Step to the last frame where the ball is in the hand, then set it. The advice updates straight away.</p>
          <div className="actions">
            <button className="second" onClick={() => onRelease(i)}>Set this as release</button>
            {side && <button className="second" onClick={() => onFrontFoot(i)}>Set this as front-foot landing</button>}
          </div>
        </details>
      )}
    </div>
  );
}
