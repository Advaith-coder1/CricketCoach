import { findShots, measureBatting, type Shot } from './batting.ts';
import { measureBowling } from './bowling.ts';
import { clean, hips, shoulders, torsoScale } from './geometry.ts';
import { findBowlingMoments, type BowlingMoments } from './moments.ts';
import { trackingProblem } from './quality.ts';
import { missing } from './measure.ts';
import { limbs, other, type Hand, type Measurement, type Track, type View } from './types.ts';

export type KeyMoment = { id: string; label: string; t: number; index: number; sure: boolean };
/** One delivery or one shot, ready for coaching and display. */
export type Action = {
  id: string; name: string; measurements: Measurement[]; keyMoments: KeyMoment[];
  momentFor: (measure: string) => number | null;
  /** Set when the tracking was too poor to judge. Every measurement is then empty. */
  problem?: string;
};
export type Overrides = { release?: number; frontFoot?: number };

const withheld = (ms: Measurement[], why: string) => ms.map((m) => missing(m.id, m.label, why));

/** These compare positions in the picture at different times, so a moving camera makes them wrong. */
const NEEDS_STILL_CAMERA = ['footwork', 'headDrop', 'forwardLean', 'kneeChange', 'stride'];
const steadyOnly = (ms: Measurement[], moving: boolean) => (!moving ? ms : ms.map((m) => (
  m.value !== null && NEEDS_STILL_CAMERA.includes(m.id) ? missing(m.id, m.label, 'The camera moved. Rest the phone on something to measure this.') : m)));

/** If the release frame is a guess, so is everything read around it. */
const unsure = (ms: Measurement[]) => ms.map((m): Measurement => (m.value === null ? m : { ...m, confidence: 'low' }));

const extreme = (track: Track, from: number, to: number, fn: (i: number) => number): number | null => {
  let best: { i: number; v: number } | null = null;
  track.frames.forEach((f, i) => {
    if (!f.pts || f.t < from || f.t > to) return;
    const v = fn(i);
    if (!best || v > best.v) best = { i, v };
  });
  return (best as { i: number } | null)?.i ?? null;
};

export function analyzeDelivery(raw: Track, arm: Hand, view: View, name: string, id: string, set: Overrides = {}, moving = false): Action {
  const track = clean(raw), f = track.frames;
  const found: BowlingMoments = findBowlingMoments(track, arm, view);
  const moments: BowlingMoments = {
    ...found,
    release: set.release !== undefined ? { index: set.release, confidence: 'high' } : found.release,
    frontFoot: set.frontFoot !== undefined ? { index: set.frontFoot, confidence: 'high' } : found.frontFoot,
  };
  const measured = steadyOnly(measureBowling(track, moments, arm, view), moving);
  const r = moments.release?.index;
  if (r === undefined) return { id, name, measurements: measured, keyMoments: [], momentFor: () => null };
  const tr = f[r].t, F = limbs(other(arm));
  const problem = trackingProblem(raw, tr - 0.5, tr + 0.3) ?? undefined;
  const measurements = problem ? withheld(measured, problem) : moments.release!.confidence === 'low' ? unsure(measured) : measured;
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
  return { id, name, measurements, keyMoments, momentFor: (m) => f[(m in where ? where[m] : r) ?? r].t, problem };
}

export function analyzeShots(raw: Track, hand: Hand, view: View, id: string, moving = false): Action[] {
  const track = clean(raw), f = track.frames;
  return findShots(track).map((s: Shot, n) => {
    const end = extreme(track, f[s.impact].t + 0.2, f[s.impact].t + 0.45, (i) => f[i].t);
    const lift = extreme(track, f[s.start].t - 0.5, f[s.impact].t, (i) => {
      const p = f[i].pts!;
      return -(p[15].y + p[16].y) / 2 + hips(p).y;
    });
    const problem = trackingProblem(raw, f[s.stance].t, f[s.impact].t + 0.3) ?? undefined;
    const measured = steadyOnly(measureBatting(track, s, hand, view), moving);
    const sure = s.confidence !== 'low';
    const list: [string, string, number | null, boolean][] = [
      ['stance', 'Stance', s.stance, true], ['backlift', 'Backlift', lift, true],
      ['impact', 'Fastest hands', s.impact, sure], ['finish', 'Finish', end, true],
    ];
    const where: Record<string, number | null> = { stanceWidth: s.stance, eyeLine: s.stance, backlift: lift, finish: end };
    return {
      id: `${id}-${n}`, name: `Shot ${n + 1}`, problem, measurements: problem ? withheld(measured, problem) : measured,
      keyMoments: list.flatMap(([kid, label, index, ok]) => (index === null ? [] : [{ id: kid, label, index, t: f[index].t, sure: ok }]))
        .sort((a, b) => a.t - b.t),
      momentFor: (m: string) => f[(m in where ? where[m] : s.impact) ?? s.impact].t,
    };
  });
}
