import { describe, expect, it } from 'vitest';
import { findShots, measureBatting } from '../src/analysis/batting.ts';
import { measureBowling, repeatability } from '../src/analysis/bowling.ts';
import { angleAt, clean, tilt } from '../src/analysis/geometry.ts';
import { measure } from '../src/analysis/measure.ts';
import { findBowlingMoments, findRelease } from '../src/analysis/moments.ts';
import { trackingProblem } from '../src/analysis/quality.ts';
import { analyzeDelivery, analyzeShots } from '../src/analysis/session.ts';
import { estimateSpeed } from '../src/analysis/speed.ts';
import type { Hand, Measurement, Track, View } from '../src/analysis/types.ts';
import { delivery, drive, flip, standing } from './synthetic.ts';

const get = (ms: Measurement[], id: string) => ms.find((m) => m.id === id)!;
const bowl = (t: Track, arm: Hand = 'right', view: View = 'behind') => measureBowling(t, findBowlingMoments(t, arm, view), arm, view);

describe('geometry', () => {
  const p = (x: number, y: number) => ({ x, y, v: 1 });
  it('measures a right angle and a straight line', () => {
    expect(angleAt(p(0, 0), p(0, 10), p(10, 10))).toBeCloseTo(90);
    expect(angleAt(p(0, 0), p(0, 10), p(0, 20))).toBeCloseTo(180);
  });
  it('signs lean by image side', () => {
    expect(tilt(p(0, 100), p(100, 0))).toBeCloseTo(45);
    expect(tilt(p(0, 100), p(-100, 0))).toBeCloseTo(-45);
  });
  it('fills short gaps and leaves long ones', () => {
    const t = delivery();
    t.frames[10].pts = null;
    for (let i = 40; i < 60; i++) t.frames[i].pts = null;
    const c = clean(t);
    expect(c.frames[10].pts).not.toBeNull();
    expect(c.frames[50].pts).toBeNull();
  });
});

describe('release', () => {
  it.each(['right', 'left'] as const)('finds a %s-arm release within a frame, not the gather or follow-through', (arm) => {
    const t = delivery({}, arm), r = findRelease(t, arm)!;
    expect(Math.abs(t.frames[r.index].t - 2)).toBeLessThanOrEqual(1 / 60 + 1e-6);
  });
  it('reports nothing when nobody bowls', () => {
    const t = delivery();
    const still = { ...t, frames: t.frames.map((f) => ({ t: f.t, pts: standing() })) };
    expect(findRelease(still, 'right')).toBeNull();
    expect(bowl(still).every((m) => m.value === null && m.reason)).toBe(true);
  });
  it('does not claim a front-foot landing from behind', () => {
    expect(findBowlingMoments(delivery(), 'right', 'behind').frontFoot).toBeNull();
  });
});

describe('bowling measurements', () => {
  it('separates an upright release from one that falls away', () => {
    expect(get(bowl(delivery({ lean: 0 })), 'headOffset').bandId).toBe('stacked');
    expect(get(bowl(delivery({ lean: 70 })), 'headOffset').bandId).toBe('falling');
    expect(get(bowl(delivery({ lean: 70 })), 'sideLean').bandId).toBe('large');
  });
  it('gives a left-armer the mirror image of a right-armer', () => {
    const r = bowl(delivery({ lean: 40 })), l = bowl(delivery({ lean: 40 }, 'left'), 'left');
    for (const id of ['headOffset', 'sideLean', 'armHeight', 'frontArm']) expect(get(l, id).value).toBeCloseTo(get(r, id).value!, 5);
  });
  it('gives the same answer from in front as from behind', () => {
    const t = delivery({ lean: 40 });
    const front: Track = { ...t, frames: t.frames.map((f) => ({ ...f, pts: f.pts!.map((p) => ({ ...p, x: t.width - p.x })) })) };
    expect(get(bowl(front, 'right', 'front'), 'headOffset').value).toBeCloseTo(get(bowl(t), 'headOffset').value!, 5);
  });
  it('notices a low front arm, a round arm and a stopped follow-through', () => {
    expect(get(bowl(delivery({ frontArm: false })), 'frontArm').bandId).toBe('low');
    expect(get(bowl(delivery({ frontArm: true })), 'frontArm').bandId).toBe('high');
    expect(get(bowl(delivery({ armOut: 110 })), 'armHeight').bandId).toBe('round-arm');
    expect(get(bowl(delivery({ follow: true })), 'followThrough').bandId).toBe('full');
  });
  it('refuses side-on measurements from behind, and the reverse', () => {
    const behind = bowl(delivery()), side = bowl(delivery(), 'right', 'side');
    for (const id of ['frontKnee', 'kneeChange', 'stride']) expect(get(behind, id)).toMatchObject({ value: null, reason: expect.stringContaining('side-on') });
    for (const id of ['headOffset', 'sideLean', 'alignment']) expect(get(side, id).value).toBeNull();
  });
  it('drops confidence near a band edge', () => {
    const bands = [{ id: 'a', text: 'A', upTo: 10 }, { id: 'b', text: 'B' }];
    expect(measure('x', 'X', [5, 5], 1, bands).confidence).toBe('medium');
    expect(measure('x', 'X', [9.5, 9.5], 1, bands)).toMatchObject({ confidence: 'low', band: 'A, close to b' });
    expect(measure('x', 'X', [5], 1, bands).value).toBeNull();
  });
  it('counts variation only when it beats measuring error', () => {
    const same = [0, 2, 4].map((lean) => bowl(delivery({ lean }))), mixed = [0, 35, 70].map((lean) => bowl(delivery({ lean })));
    expect(repeatability(same).find((r) => r.id === 'headOffset')!.varies).toBe(false);
    expect(repeatability(mixed).find((r) => r.id === 'headOffset')!.varies).toBe(true);
    expect(repeatability(same.slice(0, 2))).toEqual([]);
  });
});

describe('speed', () => {
  const o = { releaseT: 1, arrivalT: 1.6372, metres: 17.7, distanceError: 0.3, frameGap: 1 / 30, cameraMoving: false };
  it('gives 100 km/h for 17.7 m in 0.637 s, inside a wide range at 30 fps', () => {
    const s = estimateSpeed(o);
    if (!s.ok) throw new Error(s.reason);
    expect(s.kmh).toBeCloseTo(100, 0);
    expect(s.lo).toBeLessThan(95); expect(s.hi).toBeGreaterThan(105);
    const fast = estimateSpeed({ ...o, frameGap: 1 / 120 });
    expect(fast.ok && fast.hi - fast.lo).toBeLessThan(s.hi - s.lo);
  });
  it('refuses when it cannot know', () => {
    expect(estimateSpeed({ ...o, cameraMoving: true }).ok).toBe(false);
    expect(estimateSpeed({ ...o, metres: 0 }).ok).toBe(false);
    expect(estimateSpeed({ ...o, arrivalT: 0.9 }).ok).toBe(false);
    expect(estimateSpeed({ ...o, arrivalT: 1.1 }).ok).toBe(false);
    expect(estimateSpeed({ ...o, metres: 60 }).ok).toBe(false);
  });
});

describe('batting', () => {
  const bat = (o = {}, view: View = 'side') => {
    const t = drive(o), shots = findShots(t);
    expect(shots).toHaveLength(1);
    return { t, shot: shots[0], ms: measureBatting(t, shots[0], 'right', view) };
  };
  it('finds one shot, near the fastest hands', () => {
    const { t, shot } = bat();
    expect(t.frames[shot.impact].t).toBeGreaterThan(1.4);
    expect(t.frames[shot.impact].t).toBeLessThan(1.75);
  });
  it('finds no shot in a still stance', () => {
    const t = drive();
    expect(findShots({ ...t, frames: t.frames.map((f) => ({ t: f.t, pts: t.frames[0].pts })) })).toEqual([]);
  });
  it('sees a step forward, and whether the head and weight went with it', () => {
    const good = bat().ms, late = bat({ head: -80, weight: 0.3 }).ms;
    expect(get(good, 'footwork').bandId).toBe('front');
    expect(get(good, 'headFront').bandId).toBe('over');
    expect(get(good, 'weight').bandId).toBe('front');
    expect(get(late, 'headFront').bandId).toBe('behind');
    expect(get(late, 'weight').bandId).toBe('back');
  });
  it('sees still feet and stance width', () => {
    expect(get(bat({ step: 0 }).ms, 'footwork').bandId).toBe('still');
    expect(get(bat({ width: 35 }).ms, 'stanceWidth').bandId).toBe('narrow');
    expect(get(bat({ width: 140 }).ms, 'stanceWidth').bandId).toBe('wide');
  });
  it('gives a left-hander the mirror image', () => {
    const t = flip(drive()), s = findShots(t)[0];
    expect(get(measureBatting(t, s, 'left', 'side'), 'footwork').value).toBeCloseTo(get(bat().ms, 'footwork').value!, 5);
  });
  it('refuses footwork from the front', () => {
    expect(get(bat({}, 'front').ms, 'footwork')).toMatchObject({ value: null, reason: expect.stringContaining('square') });
  });
});

describe('tracking too poor to coach from', () => {
  const scaled = (t: Track, k: number): Track => ({ ...t, frames: t.frames.map((f) => ({ ...f, pts: f.pts && f.pts.map((p) => ({ x: p.x * k, y: p.y * k, v: p.v })) })) });
  const read = (t: Track) => analyzeDelivery(t, 'right', 'behind', 'Ball 1', 'a');
  it('accepts a clean clip', () => {
    expect(trackingProblem(delivery(), 1.5, 2.3)).toBeNull();
    expect(read(delivery()).problem).toBeUndefined();
    expect(analyzeShots(drive(), 'right', 'side', 'a')[0].problem).toBeUndefined();
  });
  it('gives no measurements when the player is tiny', () => {
    const a = read(scaled(delivery(), 0.2));
    expect(a.problem).toMatch(/too small/);
    expect(a.measurements.every((m) => m.value === null)).toBe(true);
    const s = analyzeShots(scaled(drive(), 0.2), 'right', 'side', 'a')[0];
    expect(s.measurements.every((m) => m.value === null)).toBe(true);
  });
  it('gives no measurements when the player was mostly hidden', () => {
    const t = delivery();
    t.frames = t.frames.map((f, i) => (f.t > 1.4 && f.t < 2.4 && i % 2 ? { ...f, pts: null } : f));
    expect(read(t).problem).toMatch(/hidden or lost/);
  });
  it('gives no measurements when tracking starts too late', () => {
    expect(trackingProblem({ ...delivery(), frames: delivery().frames.filter((f) => f.t > 1.9) }, 1.5, 2.3)).toMatch(/hidden or lost/);
  });
  it('leaves out what a moving camera would fake', () => {
    const at = (moving: boolean) => analyzeShots(drive(), 'right', 'side', 'a', moving)[0].measurements;
    const value = (moving: boolean, id: string) => at(moving).find((m) => m.id === id)!.value;
    for (const id of ['footwork', 'headDrop']) { expect(value(false, id)).not.toBeNull(); expect(value(true, id)).toBeNull(); }
    expect(value(true, 'finish')).not.toBeNull();
  });
  it('notices a jump to another person', () => {
    const t = delivery();
    t.frames = t.frames.map((f) => (f.t > 2.05 && f.pts ? { ...f, pts: f.pts.map((p) => ({ ...p, x: p.x + 250 })) } : f));
    expect(trackingProblem(t, 1.5, 2.3)).toMatch(/another person/);
  });
});
