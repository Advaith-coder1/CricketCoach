import { angleAt, dist, head, hips, median, shoulders, tilt, torsoScale, visible } from './geometry.ts';
import { measure, missing, type Band } from './measure.ts';
import type { BowlingMoments } from './moments.ts';
import { limbs, other, type Hand, type Measurement, type Pt, type Track, type View } from './types.ts';

const SIDE_ONLY = 'Needs a side-on camera.';
const BEHIND_ONLY = 'Needs a camera behind or in front of the bowler.';

export const BOWLING_BANDS = {
  alignment: [
    { id: 'side-on', text: 'Side-on', upTo: 0.42 },
    { id: 'midway', text: 'Midway', upTo: 0.8 },
    { id: 'front-on', text: 'Front-on' },
  ],
  armHeight: [
    { id: 'high', text: 'High arm', upTo: 28 },
    { id: 'three-quarter', text: 'Three-quarter arm', upTo: 58 },
    { id: 'round-arm', text: 'Round-arm' },
  ],
  sideLean: [
    { id: 'upright', text: 'Upright', upTo: 12 },
    { id: 'some', text: 'Some sideways lean', upTo: 32 },
    { id: 'large', text: 'Large sideways lean' },
  ],
  headOffset: [
    { id: 'stacked', text: 'Head over the hips', upTo: 0.28 },
    { id: 'drifting', text: 'Head drifting off line', upTo: 0.58 },
    { id: 'falling', text: 'Head falling away' },
  ],
  frontArm: [
    { id: 'low', text: 'Front arm stays low', upTo: 0.2 },
    { id: 'medium', text: 'Front arm partly raised', upTo: 0.5 },
    { id: 'high', text: 'Front arm reaches high' },
  ],
  followThrough: [
    { id: 'full', text: 'Full follow-through', upTo: 0.6 },
    { id: 'part', text: 'Partial follow-through', upTo: 0.8 },
    { id: 'short', text: 'Stops upright' },
  ],
  frontKnee: [
    { id: 'bent', text: 'Bent', upTo: 140 },
    { id: 'slight', text: 'Slightly bent', upTo: 162 },
    { id: 'straight', text: 'Straight or nearly straight' },
  ],
  kneeChange: [
    { id: 'collapses', text: 'Bends further after landing', upTo: -15 },
    { id: 'holds', text: 'Holds its shape', upTo: 12 },
    { id: 'extends', text: 'Straightens after landing' },
  ],
  forwardLean: [
    { id: 'back', text: 'Leaning back', upTo: -5 },
    { id: 'tall', text: 'Tall', upTo: 20 },
    { id: 'forward', text: 'Driving forward' },
  ],
  stride: [
    { id: 'short', text: 'Short stride', upTo: 0.75 },
    { id: 'medium', text: 'Medium stride', upTo: 1.25 },
    { id: 'long', text: 'Long stride' },
  ],
} satisfies Record<string, Band[]>;

type Sampler = (p: Pt[], scale: number) => number;

/** Values from every tracked frame whose time is within [from, to] seconds of `index`. */
export function sample(track: Track, index: number, from: number, to: number, ids: number[], fn: Sampler): number[] {
  const t0 = track.frames[index].t;
  const out: number[] = [];
  track.frames.forEach((f, i) => {
    const d = f.t - t0;
    if (!f.pts || d < from - 1e-6 || d > to + 1e-6 || !visible(f.pts, ids)) return;
    const v = fn(f.pts, torsoScale(track, i));
    if (Number.isFinite(v)) out.push(v);
  });
  return out;
}

/** Half a frame more than one frame, so "around release" always means one frame each side. */
export function frameGap(track: Track): number {
  const gaps = track.frames.slice(1).map((f, i) => f.t - track.frames[i].t).filter((g) => g > 0);
  return gaps.length ? median(gaps) : 1 / 30;
}

export function measureBowling(track: Track, moments: BowlingMoments, arm: Hand, view: View): Measurement[] {
  const labels = {
    alignment: 'Body alignment at the crease', armHeight: 'Bowling arm at release',
    sideLean: 'Sideways lean at release', headOffset: 'Head position at release',
    frontArm: 'Front arm in the gather', followThrough: 'Follow-through',
    frontKnee: 'Front knee at release', kneeChange: 'Front leg from landing to release',
    forwardLean: 'Forward trunk lean at release', stride: 'Delivery stride',
  } as const;
  type Id = keyof typeof labels;
  const no = (id: Id, why: string) => missing(id, labels[id], why);

  if (!moments.release) {
    return (Object.keys(labels) as Id[]).map((id) => no(id, 'Release was not found. Set it by hand to measure this.'));
  }
  const r = moments.release.index;
  const gap = frameGap(track) * 1.5;
  const B = limbs(arm), F = limbs(other(arm));
  const endOn = view !== 'side';
  // Which way is the bowling-arm side in the image? Seen from behind, a right arm is on the right.
  const armSide = (arm === 'right' ? 1 : -1) * (view === 'front' ? -1 : 1);
  const at = (ids: number[], fn: Sampler) => sample(track, r, -gap, gap, ids, fn);
  const out: Measurement[] = [];

  const enoughBefore = track.frames[r].t - track.frames[0].t > 0.3;
  if (endOn) {
    // Compare shoulder width as the back foot lands with the same player running in square to the camera.
    const width: Sampler = (p, s) => Math.abs(p[11].x - p[12].x) / s;
    const run = sample(track, r, -1.6, -0.6, [11, 12], width);
    const land = sample(track, r, -0.3, -0.13, [11, 12], width);
    out.push(run.length < 5
      ? no('alignment', 'Needs at least a second of the run-up before release.')
      : measure('alignment', labels.alignment, land.map((w) => w / median(run)), 0.12, BOWLING_BANDS.alignment));
    out.push(measure('armHeight', labels.armHeight,
      at([B.shoulder, B.elbow], (p) => {
        const upper = Math.abs(tilt(p[B.shoulder], p[B.elbow]));
        const whole = p[B.wrist].v > 0.5 ? Math.abs(tilt(p[B.shoulder], p[B.wrist])) : upper;
        return (upper + whole) / 2;
      }).filter((v) => v < 100), 9, BOWLING_BANDS.armHeight));
    out.push(measure('sideLean', labels.sideLean,
      at([11, 12, 23, 24], (p) => -armSide * tilt(hips(p), shoulders(p))), 6, BOWLING_BANDS.sideLean));
    out.push(measure('headOffset', labels.headOffset,
      at([7, 8, 23, 24], (p, s) => (-armSide * (head(p).x - hips(p).x)) / s), 0.08, BOWLING_BANDS.headOffset));
  } else {
    for (const id of ['alignment', 'armHeight', 'sideLean', 'headOffset'] as const) out.push(no(id, BEHIND_ONLY));
  }

  if (!enoughBefore) out.push(no('frontArm', 'Needs more of the run-up before release.'));
  else {
    const reach = sample(track, r, -0.6, -0.12, [F.shoulder], (p, s) => (shoulders(p).y - p[F.wrist].y) / s)
      .sort((a, b) => b - a).slice(0, 3);
    out.push(measure('frontArm', labels.frontArm, reach, 0.12, BOWLING_BANDS.frontArm));
  }

  const lastT = track.frames[track.frames.length - 1].t;
  if (lastT - track.frames[r].t < 0.35) out.push(no('followThrough', 'The clip ends too soon after release.'));
  else {
    const fold = sample(track, r, 0.06, 0.5, [11, 12, 23, 24], (p, s) => (hips(p).y - shoulders(p).y) / s)
      .sort((a, b) => a - b).slice(0, 3);
    out.push(measure('followThrough', labels.followThrough, fold, 0.08, BOWLING_BANDS.followThrough));
  }

  if (endOn) {
    for (const id of ['frontKnee', 'kneeChange', 'forwardLean', 'stride'] as const) out.push(no(id, SIDE_ONLY));
    return out;
  }

  const legIds = [F.hip, F.knee, F.ankle];
  const knee: Sampler = (p) => angleAt(p[F.hip], p[F.knee], p[F.ankle]);
  const kneeAtRelease = at(legIds, knee);
  out.push(measure('frontKnee', labels.frontKnee, kneeAtRelease, 10, BOWLING_BANDS.frontKnee, 'low'));

  const ff = moments.frontFoot?.index;
  const dir = travelDirection(track, r);
  if (ff === undefined) out.push(no('kneeChange', 'Front-foot landing was not found. Set it by hand.'));
  else {
    const landing = median(sample(track, ff, -0.001, gap, legIds, knee));
    out.push(measure('kneeChange', labels.kneeChange, kneeAtRelease.map((k) => k - landing), 12, BOWLING_BANDS.kneeChange, 'low'));
  }
  out.push(dir === 0
    ? no('forwardLean', 'The direction of the run-up was not clear.')
    : measure('forwardLean', labels.forwardLean,
        at([11, 12, 23, 24], (p) => dir * tilt(hips(p), shoulders(p))), 7, BOWLING_BANDS.forwardLean));
  if (ff === undefined) out.push(no('stride', 'Front-foot landing was not found. Set it by hand.'));
  else {
    out.push(measure('stride', labels.stride,
      sample(track, ff, -gap, gap, [B.ankle, ...legIds], (p) => {
        const leg = dist(p[F.hip], p[F.knee]) + dist(p[F.knee], p[F.ankle]);
        return Math.abs(p[F.ankle].x - p[B.ankle].x) / leg;
      }), 0.1, BOWLING_BANDS.stride, 'low'));
  }
  return out;
}

/** +1 when the bowler runs to image right, -1 to image left, 0 when unclear. */
export function travelDirection(track: Track, release: number): -1 | 0 | 1 {
  const t = track.frames[release].t;
  const run = track.frames.filter((f) => f.pts && f.t >= t - 1 && f.t <= t);
  if (run.length < 4) return 0;
  const a = hips(run[0].pts!), b = hips(run[run.length - 1].pts!);
  if (Math.abs(b.x - a.x) < torsoScale(track, release) * 0.6) return 0;
  return b.x > a.x ? 1 : -1;
}

export type Repeatability = {
  id: string; label: string; spread: number; noise: number; count: number; varies: boolean;
};

const REPEAT_NOISE: Record<string, number> = {
  alignment: 0.12, armHeight: 9, sideLean: 6, headOffset: 0.1, frontArm: 0.12, frontKnee: 10, forwardLean: 7, stride: 0.1,
};

/**
 * Compare the same measurement across deliveries. A difference counts only when
 * it is clearly bigger than our own measuring error.
 */
export function repeatability(deliveries: Measurement[][]): Repeatability[] {
  return Object.entries(REPEAT_NOISE).flatMap(([id, noise]) => {
    const ms = deliveries.map((d) => d.find((m) => m.id === id)).filter((m): m is Measurement => m?.value != null);
    if (ms.length < 3) return [];
    const mean = ms.reduce((a, m) => a + m.value!, 0) / ms.length;
    const spread = Math.sqrt(ms.reduce((a, m) => a + (m.value! - mean) ** 2, 0) / (ms.length - 1));
    return [{ id, label: ms[0].label, spread, noise, count: ms.length, varies: spread > noise * 1.25 }];
  });
}
