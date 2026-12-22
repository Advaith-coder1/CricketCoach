import type { Measurement } from '../analysis/types.ts';
import { PROS, type Pro, type ProFeature, type ProGroup } from '../pros/profiles.ts';

export type ProMatch =
  | { found: true; pro: Pro; alsoClose: Pro[]; shared: ProFeature[]; different: ProFeature[]; strength: 'strong' | 'partial' | 'loose' }
  | { found: false; reason: string };

/**
 * Find the professional who shares the most visible features. Differences count
 * against a match, borderline measurements count half, and players who cannot be
 * separated on the evidence are returned together instead of one picked at random.
 */
export function closestPro(ms: Measurement[], group: ProGroup, pros: Pro[] = PROS): ProMatch {
  const mine = new Map(ms.filter((m) => m.bandId).map((m) => [m.id, m]));
  const scored = pros.filter((p) => p.group === group).map((p) => {
    const known = p.features.filter((f) => mine.has(f.measure));
    const shared = known.filter((f) => f.bands.includes(mine.get(f.measure)!.bandId!));
    const different = known.filter((f) => !shared.includes(f));
    const weigh = (fs: ProFeature[]) => fs.reduce((a, f) => a + (mine.get(f.measure)!.confidence === 'low' ? 0.5 : 1) / f.bands.length, 0);
    return { p, known, shared, different, score: weigh(shared) - weigh(different) };
  }).filter((s) => s.known.length > 0);

  if (!scored.length) return { found: false, reason: 'Too few features are visible in this footage to compare.' };
  const top = Math.max(...scored.map((s) => s.score));
  if (top <= 0) return { found: false, reason: 'No professional in our list shares the features we could see.' };
  const best = scored.filter((s) => top - s.score < 1e-9);
  const b = best[0];
  const sure = b.shared.filter((f) => mine.get(f.measure)!.confidence !== 'low').length;
  const strength = sure >= 4 && !b.different.length ? 'strong' : sure >= 2 && b.different.length <= 1 ? 'partial' : 'loose';
  return { found: true, pro: b.p, alsoClose: best.slice(1).map((s) => s.p), shared: b.shared, different: b.different, strength };
}
