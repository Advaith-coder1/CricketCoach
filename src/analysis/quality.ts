import { dist, hips, median, shoulders } from './geometry.ts';
import type { Pt, Track } from './types.ts';

/**
 * Smallest torso, in video pixels, that tracked reliably in our test footage.
 * At about 36 and up tracking held. At about 22 it kept losing the player and
 * jumping to somebody else.
 */
export const MIN_TORSO = 30;

export const torso = (p: Pt[]) => dist(shoulders(p), hips(p));

/**
 * Why the tracking between two times is not good enough to coach from, or null.
 * Uses the track as recorded, before gaps are filled. Wrong advice is worse than none.
 */
export function trackingProblem(raw: Track, from: number, to: number): string | null {
  const inside = raw.frames.filter((f) => f.t >= from && f.t <= to);
  const seen = inside.filter((f) => f.pts);
  if (seen.length < 4) return 'The player could not be followed here.';
  if (median(seen.map((f) => torso(f.pts!))) < MIN_TORSO) {
    return 'The player is too small in the picture to judge. Film from closer, or zoom in, so they fill at least a third of the height.';
  }
  // Frames before the tracker first found the player are not in the track at all, so check the start as well.
  if (seen[0].t - from > 0.3 || seen.length / inside.length < 0.7) return 'The player was hidden or lost for too much of this movement to judge it.';
  for (let i = 1; i < seen.length; i++) {
    const a = seen[i - 1], b = seen[i];
    const size = Math.max(torso(a.pts!), torso(b.pts!));
    // A sprinting bowler covers about 13 torso lengths a second. Only a switch to someone else is faster.
    if (dist(hips(a.pts!), hips(b.pts!)) / size > 0.6 + 14 * (b.t - a.t)) return 'The tracking may have jumped to another person here, so we did not judge it.';
  }
  return null;
}
