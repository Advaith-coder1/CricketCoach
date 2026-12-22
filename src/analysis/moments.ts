import { dist, hips, median, shoulders, torsoScale } from './geometry.ts';
import { limbs, other, type Confidence, type Hand, type Pt, type Track, type View } from './types.ts';

export type Moment = { index: number; confidence: Confidence };
export type BowlingMoments = { backFoot: Moment | null; frontFoot: Moment | null; release: Moment | null };

/**
 * Find ball release from the bowling arm alone: the arm comes from below the
 * hip to its highest point while the trunk is still tall, and the trunk then
 * folds forward. An arm is also high in the gather and in the follow-through.
 * The gather is rejected because the trunk stays tall afterwards and the front
 * arm is up; the follow-through because the trunk has already folded.
 */
export function findRelease(track: Track, arm: Hand): Moment | null {
  const L = limbs(arm), O = limbs(other(arm));
  const f = track.frames;
  const height = f.map((fr, i) => {
    if (!fr.pts) return null;
    const s = torsoScale(track, i);
    const sh = shoulders(fr.pts), hp = hips(fr.pts);
    const wrist = (sh.y - fr.pts[L.wrist].y) / s;
    const elbow = (sh.y - fr.pts[L.elbow].y) / s;
    // The elbow is steadier than the blurred wrist, so both contribute.
    const front = (sh.y - fr.pts[O.wrist].y) / s;
    return { arm: 0.6 * wrist + 0.8 * elbow, wrist, front, tall: Math.min(1, (hp.y - sh.y) / s) };
  });
  let best: { i: number; score: number; clear: boolean } | null = null;
  for (let i = 1; i < f.length - 1; i++) {
    const h = height[i];
    if (!h || h.arm < 0.45) continue;
    let low = Infinity;
    for (let k = i - 1; k >= 0 && f[i].t - f[k].t <= 0.45; k--) {
      const g = height[k];
      if (g && f[i].t - f[k].t >= 0.05) low = Math.min(low, g.wrist);
    }
    const cameUp = low < -0.35;
    let folded = 1;
    for (let k = i + 1; k < f.length && f[k].t - f[i].t <= 0.3; k++) {
      const g = height[k];
      if (g) folded = Math.min(folded, g.tall);
    }
    const fold = Math.max(0, h.tall - folded);
    const frontUp = h.front > 0.3;
    const score = h.arm * h.tall * (cameUp ? 1.5 : 1) * (frontUp ? 0.6 : 1) * (0.4 + 2 * fold);
    if (!best || score > best.score) best = { i, score, clear: cameUp && !frontUp && fold > 0.15 };
  }
  if (!best) return null;
  const p = f[best.i].pts!;
  const seen = Math.min(p[L.wrist].v, p[L.elbow].v);
  const confidence: Confidence = best.clear && seen > 0.6 ? 'medium' : 'low';
  return { index: best.i, confidence };
}

/**
 * A planted foot stays at one place in the image while the body moves over it.
 * Take where the foot is at `end`, and walk back to when it arrived there.
 */
function plantedSince(track: Track, foot: number, end: number, maxSec: number): number | null {
  const f = track.frames;
  const near = [end - 1, end, end + 1].map((k) => f[k]?.pts?.[foot]).filter((p): p is Pt => !!p);
  if (near.length < 2) return null;
  const spot = { x: median(near.map((p) => p.x)), y: median(near.map((p) => p.y)), v: 1 };
  const reach = torsoScale(track, end) * 0.35;
  let start = end, misses = 0;
  for (let i = end; i >= 0 && f[end].t - f[i].t <= maxSec; i--) {
    const p = f[i].pts?.[foot];
    if (p && dist(p, spot) <= reach) { start = i; misses = 0; }
    else if (++misses > 1) return start;
  }
  // Still planted at the edge of the window: the landing was not seen.
  return null;
}

export function findBowlingMoments(track: Track, arm: Hand, view: View): BowlingMoments {
  const release = findRelease(track, arm);
  if (!release) return { backFoot: null, frontFoot: null, release: null };
  // From behind, the planted foot and the moving foot overlap, so landing cannot be told apart.
  if (view !== 'side') return { release, frontFoot: null, backFoot: null };
  const front = plantedSince(track, limbs(other(arm)).ankle, release.index, 0.35);
  const back = front === null ? null : plantedSince(track, limbs(arm).ankle, Math.max(1, front - 1), 0.4);
  return {
    release,
    frontFoot: front === null ? null : { index: front, confidence: 'low' },
    backFoot: back === null ? null : { index: back, confidence: 'low' },
  };
}
