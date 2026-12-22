import type { Frame, Pt, Track } from './types.ts';

export const MIN_VISIBILITY = 0.4;

export const mid = (a: Pt, b: Pt): Pt => ({
  x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, v: Math.min(a.v, b.v),
});
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const shoulders = (p: Pt[]) => mid(p[11], p[12]);
export const hips = (p: Pt[]) => mid(p[23], p[24]);
export const head = (p: Pt[]) => mid(p[7], p[8]);

/** Interior angle at b, in degrees. Points must be in pixels, not normalized. */
export function angleAt(a: Pt, b: Pt, c: Pt): number {
  const ux = a.x - b.x, uy = a.y - b.y, wx = c.x - b.x, wy = c.y - b.y;
  const m = Math.hypot(ux, uy) * Math.hypot(wx, wy);
  if (m === 0) return NaN;
  return (Math.acos(Math.max(-1, Math.min(1, (ux * wx + uy * wy) / m))) * 180) / Math.PI;
}

/** Signed tilt of the line from `low` to `high` away from vertical. Positive leans to image right. */
export const tilt = (low: Pt, high: Pt) =>
  (Math.atan2(high.x - low.x, low.y - high.y) * 180) / Math.PI;

export function median(xs: number[]): number {
  if (!xs.length) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const visible = (p: Pt[], ids: number[]) => ids.every((i) => p[i].v >= MIN_VISIBILITY);

/**
 * Body scale around a frame: the longest torso seen nearby, since bending
 * towards the camera shortens it in the image but never lengthens it.
 */
export function torsoScale(track: Track, i: number, windowSec = 0.5): number {
  const t0 = track.frames[i].t;
  const xs = track.frames
    .filter((f) => f.pts && Math.abs(f.t - t0) <= windowSec)
    .map((f) => dist(shoulders(f.pts!), hips(f.pts!)))
    .sort((a, b) => a - b);
  return xs.length ? xs[Math.floor((xs.length - 1) * 0.8)] : NaN;
}

/** Fill gaps up to `maxGapSec` by straight-line interpolation. Longer gaps stay empty. */
export function fillGaps(track: Track, maxGapSec = 0.12): Track {
  const frames: Frame[] = track.frames.map((f) => ({ ...f }));
  let last = -1;
  for (let i = 0; i < frames.length; i++) {
    if (!frames[i].pts) continue;
    if (last >= 0 && i - last > 1 && frames[i].t - frames[last].t <= maxGapSec + 1e-9) {
      const a = frames[last], b = frames[i];
      for (let k = last + 1; k < i; k++) {
        const u = (frames[k].t - a.t) / (b.t - a.t);
        frames[k].pts = a.pts!.map((p, j) => ({
          x: p.x + (b.pts![j].x - p.x) * u,
          y: p.y + (b.pts![j].y - p.y) * u,
          v: Math.min(p.v, b.pts![j].v) * 0.7,
        }));
      }
    }
    last = i;
  }
  return { ...track, frames };
}

/** Drop frames where the whole body jumps away for a moment, which means the tracker caught something else. */
export function dropOutliers(track: Track): Track {
  const f = track.frames;
  const frames = f.map((cur, i) => {
    const near = [i - 2, i - 1, i + 1, i + 2].map((k) => f[k]?.pts).filter((p): p is Pt[] => !!p);
    if (!cur.pts || near.length < 3) return cur;
    const c = hips(cur.pts);
    const mx = median(near.map((p) => hips(p).x)), my = median(near.map((p) => hips(p).y));
    const size = median(near.map((p) => dist(shoulders(p), hips(p))));
    return Math.hypot(c.x - mx, c.y - my) > size * 0.9 ? { ...cur, pts: null } : cur;
  });
  return { ...track, frames };
}

export const clean = (t: Track) => fillGaps(dropOutliers(t));

export function nearestIndex(track: Track, t: number): number {
  let best = 0;
  track.frames.forEach((f, i) => {
    if (Math.abs(f.t - t) < Math.abs(track.frames[best].t - t)) best = i;
  });
  return best;
}
