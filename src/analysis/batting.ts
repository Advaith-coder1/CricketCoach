import { angleAt, dist, head, hips, median, shoulders, torsoScale, visible } from './geometry.ts';
import { frameGap, sample } from './bowling.ts';
import { measure, missing, type Band } from './measure.ts';
import { limbs, other, type Confidence, type Hand, type Measurement, type Pt, type Track, type View } from './types.ts';

export type Shot = { stance: number; start: number; impact: number; confidence: Confidence };

const hands = (p: Pt[]) => ({ x: (p[15].x + p[16].x) / 2, y: (p[15].y + p[16].y) / 2, v: Math.max(p[15].v, p[16].v) });

/** Hand speed relative to the hips, in torso lengths per second, smoothed over three frames. */
function handSpeed(track: Track): (number | null)[] {
  const f = track.frames;
  const raw = f.map((cur, i) => {
    const prev = f[i - 1];
    if (!cur.pts || !prev?.pts) return null;
    const dt = cur.t - prev.t;
    if (dt <= 0 || dt > 0.2) return null;
    const a = hands(prev.pts), b = hands(cur.pts), ha = hips(prev.pts), hb = hips(cur.pts);
    return Math.hypot(b.x - hb.x - a.x + ha.x, b.y - hb.y - a.y + ha.y) / torsoScale(track, i) / dt;
  });
  return raw.map((_, i) => {
    const xs = [raw[i - 1], raw[i], raw[i + 1]].filter((x): x is number => x != null);
    return xs.length >= 2 ? median(xs) : null;
  });
}

/**
 * Find shots as short bursts of fast hands after a quieter spell. The ball is
 * not tracked, so "impact" is the moment the hands move fastest.
 */
export function findShots(track: Track, minPeak = 3.5): Shot[] {
  const f = track.frames, v = handSpeed(track);
  const peaks: number[] = [];
  for (let i = 1; i < v.length - 1; i++) {
    if (v[i] === null || v[i]! < minPeak) continue;
    const isTop = v.every((x, k) => x === null || Math.abs(f[k].t - f[i].t) > 0.8 || x < v[i]! || (x === v[i]! && k >= i));
    if (isTop) peaks.push(i);
  }
  return peaks.flatMap((peak) => {
    // Contact comes at the end of the fastest spell, not its start.
    let impact = peak;
    while (impact + 1 < v.length && (v[impact + 1] ?? 0) >= v[peak]! * 0.9) impact++;
    let start = impact;
    while (start > 0 && f[impact].t - f[start].t < 0.6 && (v[start - 1] ?? 0) > v[impact]! * 0.25) start--;
    const ts = f[start].t;
    const before = f.map((x, i) => ({ x, i })).filter(({ x }) => x.pts && x.t <= ts - 0.1 && x.t >= ts - 0.9);
    if (before.length < 4) return [];
    const quiet = median(before.map(({ i }) => v[i] ?? 0));
    // Walking about or picking up a ball also moves the hands. A shot starts from near stillness.
    if (quiet > v[impact]! * 0.4) return [];
    const stance = before[Math.floor(before.length / 2)].i;
    return [{ stance, start, impact, confidence: quiet < v[impact]! * 0.2 ? 'medium' : 'low' } satisfies Shot];
  });
}

export const BATTING_BANDS = {
  stanceWidth: [
    { id: 'narrow', text: 'Narrow stance', upTo: 0.5 },
    { id: 'medium', text: 'About shoulder width', upTo: 1.15 },
    { id: 'wide', text: 'Wide stance' },
  ],
  backlift: [
    { id: 'low', text: 'Low hands', upTo: 0.35 },
    { id: 'medium', text: 'Hands at chest height', upTo: 0.85 },
    { id: 'high', text: 'High hands' },
  ],
  headDrop: [
    { id: 'still', text: 'Head stays level', upTo: 0.22 },
    { id: 'some', text: 'Head dips a little', upTo: 0.42 },
    { id: 'large', text: 'Head moves up or down a lot' },
  ],
  headFront: [
    { id: 'behind', text: 'Head behind the front foot', upTo: -0.4 },
    { id: 'over', text: 'Head close to over the front foot', upTo: 0.35 },
    { id: 'past', text: 'Head well past the front foot' },
  ],
  footwork: [
    { id: 'back', text: 'Moves back', upTo: -0.25 },
    { id: 'still', text: 'Feet barely move', upTo: 0.3 },
    { id: 'front', text: 'Steps forward' },
  ],
  weight: [
    { id: 'back', text: 'Weight on the back foot', upTo: 0.42 },
    { id: 'middle', text: 'Weight between the feet', upTo: 0.58 },
    { id: 'front', text: 'Weight on the front foot' },
  ],
  finish: [
    { id: 'balanced', text: 'Finishes balanced', upTo: 0.2 },
    { id: 'tipping', text: 'Slightly off balance', upTo: 0.45 },
    { id: 'falling', text: 'Falls over to one side' },
  ],
  eyeLine: [
    { id: 'level', text: 'Eyes level', upTo: 12 },
    { id: 'tilted', text: 'Eyes slightly tilted', upTo: 24 },
    { id: 'steep', text: 'Eyes clearly tilted' },
  ],
} satisfies Record<string, Band[]>;

/** View "side" is square of the wicket. "front" is from the bowler's end, "behind" from the keeper's. */
export function measureBatting(track: Track, shot: Shot, hand: Hand, view: View): Measurement[] {
  const gap = frameGap(track) * 1.5;
  // A right-hander's front side, nearest the bowler, is the left.
  const F = limbs(other(hand)), B = limbs(hand);
  const { stance, impact, start } = shot;
  const t = (i: number) => track.frames[i].t;
  const out: Measurement[] = [];
  const square = view === 'side';
  const why = 'Needs a camera square of the wicket, side-on to the pitch.';

  const feet = [F.ankle, B.ankle];
  const width = sample(track, stance, -0.2, 0.2, feet, (p, s) => Math.abs(p[F.ankle].x - p[B.ankle].x) / s);
  out.push(square
    ? measure('stanceWidth', 'Stance width', width, 0.1, BATTING_BANDS.stanceWidth)
    : missing('stanceWidth', 'Stance width', why));

  const lift = sample(track, impact, t(start) - t(impact) - 0.5, 0, [11, 12, 23, 24],
    (p, s) => (hips(p).y - hands(p).y) / s).sort((a, b) => b - a).slice(0, 3);
  out.push(measure('backlift', 'Hand height in the backlift', lift, 0.1, BATTING_BANDS.backlift));

  if (view === 'front') {
    out.push(measure('eyeLine', 'Eye line in the stance', sample(track, stance, -0.2, 0.2, [2, 5], (p) => {
      const a = Math.abs((Math.atan2(p[2].y - p[5].y, p[2].x - p[5].x) * 180) / Math.PI);
      return Math.min(a, 180 - a);
    }), 5, BATTING_BANDS.eyeLine));
  } else out.push(missing('eyeLine', 'Eye line in the stance', 'Needs a camera facing the batter from the bowler’s end.'));

  const ys = sample(track, impact, t(start) - t(impact), 0.03, [7, 8], (p, s) => head(p).y / s);
  if (ys.length < 3) out.push(missing('headDrop', 'Head movement during the shot', 'The head was not tracked through the whole shot.'));
  else {
    const range = Math.max(...ys) - Math.min(...ys);
    out.push(measure('headDrop', 'Head movement during the shot', [range, range], 0.07, BATTING_BANDS.headDrop));
  }

  const stanceFeet = track.frames[stance].pts!;
  // Direction to the bowler in the image, from back foot to front foot.
  const dir = Math.sign(stanceFeet[F.ankle].x - stanceFeet[B.ankle].x) as -1 | 0 | 1;
  const clearStance = square && dir !== 0 && median(width) > 0.18;
  if (!clearStance) {
    const reason = square ? 'The two feet could not be told apart in the stance.' : why;
    out.push(missing('footwork', 'Footwork', reason), missing('headFront', 'Head position at impact', reason),
      missing('weight', 'Weight at impact', reason));
  } else {
    const base = (id: number) => median(sample(track, stance, -0.2, 0.2, [id], (p) => p[id].x));
    const f0 = base(F.ankle), b0 = base(B.ankle);
    out.push(measure('footwork', 'Footwork', sample(track, impact, -gap, gap, feet, (p, s) => {
      const front = (dir * (p[F.ankle].x - f0)) / s, back = (dir * (p[B.ankle].x - b0)) / s;
      return Math.abs(back) > Math.abs(front) && back < 0 ? back : front;
    }), 0.1, BATTING_BANDS.footwork));
    out.push(measure('headFront', 'Head position at impact',
      sample(track, impact, -gap, gap, [7, 8, F.ankle], (p, s) => (dir * (head(p).x - p[F.ankle].x)) / s),
      0.1, BATTING_BANDS.headFront));
    out.push(measure('weight', 'Weight at impact', sample(track, impact, -gap, gap, [...feet, 23, 24], (p, s) => {
      const span = dir * (p[F.ankle].x - p[B.ankle].x);
      return span / s < 0.25 ? NaN : (dir * (hips(p).x - p[B.ankle].x)) / span;
    }), 0.05, BATTING_BANDS.weight));
  }

  const last = track.frames[track.frames.length - 1].t;
  if (last - t(impact) < 0.25) out.push(missing('finish', 'Balance after the shot', 'The clip ends too soon after the shot.'));
  else {
    out.push(measure('finish', 'Balance after the shot', sample(track, impact, 0.15, 0.4, [7, 8, ...feet], (p, s) => {
      const lo = Math.min(p[F.ankle].x, p[B.ankle].x), hi = Math.max(p[F.ankle].x, p[B.ankle].x), x = head(p).x;
      return Math.max(0, lo - x, x - hi) / s;
    }), 0.08, BATTING_BANDS.finish));
  }

  if (square) {
    const knee = sample(track, impact, -gap, gap, [F.hip, F.knee, F.ankle], (p) => angleAt(p[F.hip], p[F.knee], p[F.ankle]));
    out.push(measure('batKnee', 'Front knee at impact', knee, 10, [
      { id: 'bent', text: 'Bent', upTo: 150 }, { id: 'straight', text: 'Straight or nearly straight' },
    ], 'low'));
  } else out.push(missing('batKnee', 'Front knee at impact', why));
  return out;
}

/** True when the whole batter is large enough and visible at the stance. */
export const stanceVisible = (p: Pt[]) => visible(p, [11, 12, 23, 24, 27, 28]) && dist(shoulders(p), hips(p)) > 20;
