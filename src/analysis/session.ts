import { findShots, measureBatting, type Shot } from './batting.ts';
import { measureBowling } from './bowling.ts';
import { clean, hips, shoulders, torsoScale } from './geometry.ts';
import { findBowlingMoments, type BowlingMoments } from './moments.ts';
import { limbs, other, type Hand, type Measurement, type Track, type View } from './types.ts';

export type KeyMoment = { id: string; label: string; t: number; index: number; sure: boolean };
/** One delivery or one shot, ready for coaching and display. */
export type Action = {
  id: string; name: string; measurements: Measurement[]; keyMoments: KeyMoment[];
  momentFor: (measure: string) => number | null;
};
export type Overrides = { release?: number; frontFoot?: number };

const extreme = (track: Track, from: number, to: number, fn: (i: number) => number): number | null => {
  let best: { i: number; v: number } | null = null;
  track.frames.forEach((f, i) => {
    if (!f.pts || f.t < from || f.t > to) return;
    const v = fn(i);
    if (!best || v > best.v) best = { i, v };
  });
  return (best as { i: number } | null)?.i ?? null;
};

export function analyzeDelivery(raw: Track, arm: Hand, view: View, name: string, id: string, set: Overrides = {}): Action {
  const track = clean(raw), f = track.frames;
  const found: BowlingMoments = findBowlingMoments(track, arm, view);
  const moments: BowlingMoments = {
    ...found,
    release: set.release !== undefined ? { index: set.release, confidence: 'high' } : found.release,
    frontFoot: set.frontFoot !== undefined ? { index: set.frontFoot, confidence: 'high' } : found.frontFoot,
  };
  const measurements = measureBowling(track, moments, arm, view);
  const r = moments.release?.index;
  if (r === undefined) return { id, name, measurements, keyMoments: [], momentFor: () => null };
  const tr = f[r].t, F = limbs(other(arm));
  const p = (i: number) => f[i].pts!;
  const gather = extreme(track, tr - 0.6, tr - 0.12, (i) => (shoulders(p(i)).y - p(i)[F.wrist].y) / torsoScale(track, i));
  const follow = extreme(track, tr + 0.06, tr + 0.5, (i) => -(hips(p(i)).y - shoulders(p(i)).y) / torsoScale(track, i));
  const land = extreme(track, tr - 0.3, tr - 0.13, (i) => -Math.abs(f[i].t - (tr - 0.2)));
  const list: [string, string, number | null | undefined, boolean][] = [
    ['gather', 'Gather', gather, true],
    ['frontFoot', 'Front foot lands', moments.frontFoot?.index, set.frontFoot !== undefined],
    ['release', 'Release', r, moments.release!.confidence !== 'low'],
    ['follow', 'Follow-through', follow, true],
  ];
  const keyMoments = list.flatMap(([kid, label, index, sure]) => (index == null ? [] : [{ id: kid, label, index, t: f[index].t, sure }]));
  const where: Record<string, number | null | undefined> = {
    frontArm: gather, followThrough: follow, alignment: land, stride: moments.frontFoot?.index,
  };
  return { id, name, measurements, keyMoments, momentFor: (m) => f[(m in where ? where[m] : r) ?? r].t };
}

export function analyzeShots(raw: Track, hand: Hand, view: View, id: string): Action[] {
  const track = clean(raw), f = track.frames;
  return findShots(track).map((s: Shot, n) => {
    const end = extreme(track, f[s.impact].t + 0.2, f[s.impact].t + 0.45, (i) => f[i].t);
    const lift = extreme(track, f[s.start].t - 0.5, f[s.impact].t, (i) => {
      const p = f[i].pts!;
      return -(p[15].y + p[16].y) / 2 + hips(p).y;
    });
    const sure = s.confidence !== 'low';
    const list: [string, string, number | null, boolean][] = [
      ['stance', 'Stance', s.stance, true], ['backlift', 'Backlift', lift, true],
      ['impact', 'Fastest hands', s.impact, sure], ['finish', 'Finish', end, true],
    ];
    const where: Record<string, number | null> = { stanceWidth: s.stance, eyeLine: s.stance, backlift: lift, finish: end };
    return {
      id: `${id}-${n}`, name: `Shot ${n + 1}`, measurements: measureBatting(track, s, hand, view),
      keyMoments: list.flatMap(([kid, label, index, ok]) => (index === null ? [] : [{ id: kid, label, index, t: f[index].t, sure: ok }]))
        .sort((a, b) => a.t - b.t),
      momentFor: (m: string) => f[(m in where ? where[m] : s.impact) ?? s.impact].t,
    };
  });
}
