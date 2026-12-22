import type { Frame, Hand, Pt, Track } from '../src/analysis/types.ts';

export type Pose = Partial<Record<number, [number, number]>>;
/** A standing person, 100 px torso, facing away from the camera, feet at y = 400. */
export const standing = (): Pt[] => {
  const p: Pt[] = Array.from({ length: 33 }, () => ({ x: 300, y: 110, v: 1 }));
  const set = (i: number, x: number, y: number) => { p[i] = { x, y, v: 1 }; };
  set(7, 290, 110); set(8, 310, 110); set(2, 293, 108); set(5, 307, 108);
  set(11, 270, 150); set(12, 330, 150); set(13, 262, 200); set(14, 338, 200); set(15, 260, 250); set(16, 340, 250);
  set(23, 282, 250); set(24, 318, 250); set(25, 282, 325); set(26, 318, 325); set(27, 282, 400); set(28, 318, 400);
  set(29, 280, 405); set(30, 320, 405); set(31, 282, 408); set(32, 318, 408);
  return p;
};
export const posed = (changes: Pose, base = standing()): Pt[] =>
  base.map((q, i) => (changes[i] ? { x: changes[i]![0], y: changes[i]![1], v: 1 } : { ...q }));
export const flip = (t: Track): Track => ({
  ...t,
  frames: t.frames.map((f) => ({
    ...f,
    pts: f.pts && f.pts.map((_, i) => {
      const pairs = i === 0 ? 0 : i <= 6 ? (i <= 3 ? i + 3 : i - 3) : i % 2 ? i + 1 : i - 1;
      const q = f.pts![pairs];
      return { x: t.width - q.x, y: q.y, v: q.v };
    }),
  })),
});

const lerp = (a: Pt[], b: Pt[], u: number) => a.map((p, i) => ({ x: p.x + (b[i].x - p.x) * u, y: p.y + (b[i].y - p.y) * u, v: 1 }));
/** Play through poses at given times. */
export function play(keys: [number, Pt[]][], fps = 60, width = 600, height = 450): Track {
  const frames: Frame[] = [], end = keys[keys.length - 1][0];
  for (let i = 0; i / fps <= end + 1e-9; i++) {
    const t = i / fps, k = Math.max(0, keys.findIndex(([kt]) => kt >= t - 1e-9));
    const [t1, b] = keys[k], [t0, a] = keys[Math.max(0, k - 1)];
    frames.push({ t, pts: lerp(a, b, t1 === t0 ? 1 : (t - t0) / (t1 - t0)) });
  }
  return { width, height, frames };
}

/** A right-arm delivery from behind, released at 2.0 s. `lean` moves head and shoulders left at release. */
export function delivery(o: { lean?: number; frontArm?: boolean; follow?: boolean; armOut?: number } = {}, arm: Hand = 'right'): Track {
  const { lean = 0, frontArm = true, follow = true, armOut = 0 } = o;
  const gather = posed({ 13: frontArm ? [280, 100] : [262, 200], 15: frontArm ? [285, 50] : [258, 245], 16: [335, 190], 11: [280, 150], 12: [322, 150] });
  const low = posed({ 14: [345, 205], 16: [352, 258], 15: [265, 190], 11: [280, 150], 12: [322, 150] });
  const rel = posed({
    0: [300 - lean * 1.4, 112], 7: [290 - lean * 1.4, 112], 8: [310 - lean * 1.4, 112],
    11: [270 - lean, 152], 12: [330 - lean, 148], 14: [330 - lean + armOut, 98], 16: [330 - lean + armOut * 2, 50], 13: [262, 205], 15: [270, 240],
  });
  const bent = follow
    ? posed({ 0: [280, 200], 7: [272, 200], 8: [288, 200], 11: [262, 215], 12: [318, 212], 14: [270, 260], 16: [250, 300], 13: [255, 240], 15: [250, 230] })
    : posed({ 14: [340, 200], 16: [335, 250] });
  const t = play([[0, standing()], [1.5, standing()], [1.65, gather], [1.82, low], [2.0, rel], [2.12, follow ? bent : posed({})], [2.35, bent], [2.7, standing()]]);
  return arm === 'right' ? t : flip(t);
}

/** A right-hander's front-foot shot seen from square, bowler on the image right, hands fastest near 1.6 s. */
export function drive(o: { head?: number; step?: number; weight?: number; width?: number } = {}): Track {
  const { head = 0, step = 70, weight = 0.7, width = 75 } = o;
  const back = 260, front = back + width;
  const feet = { 27: [front, 400], 28: [back, 400], 25: [front - 5, 325], 26: [back + 5, 325] } as Pose;
  const c = back + width / 2;
  const top = (x: number, y = 0): Pose => ({ 0: [x + 5, 110 + y], 7: [x, 110 + y], 8: [x, 110 + y] });
  const stance = posed({ ...feet, ...top(c), 11: [c + 10, 150], 12: [c - 10, 150], 23: [c + 5, 250], 24: [c - 5, 250], 15: [c - 20, 235], 16: [c - 20, 240] });
  const lift = posed({ ...feet, ...top(c), 11: [c + 10, 150], 12: [c - 10, 150], 23: [c + 5, 250], 24: [c - 5, 250], 15: [c - 60, 170], 16: [c - 65, 170] });
  const ff = front + step, hip = back + (ff - back) * weight;
  const hit = posed({ ...feet, 27: [ff, 400], 25: [ff + 5, 325], ...top(ff + head), 11: [hip + 25, 152], 12: [hip + 5, 152], 23: [hip + 5, 250], 24: [hip - 5, 250], 15: [ff + 5, 250], 16: [ff, 250] });
  const end = posed({ ...feet, 27: [ff, 400], 25: [ff + 5, 325], ...top(ff + Math.min(0, head)), 11: [hip + 25, 152], 12: [hip + 5, 152], 23: [hip + 5, 250], 24: [hip - 5, 250], 15: [ff + 30, 140], 16: [ff + 30, 140] });
  return play([[0, stance], [1.1, stance], [1.4, lift], [1.6, hit], [1.85, end], [2.4, end]]);
}
