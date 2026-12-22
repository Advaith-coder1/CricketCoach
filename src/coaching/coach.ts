import type { Measurement } from '../analysis/types.ts';
import { RULES, type Rule } from './rules.ts';

/** One delivery or shot, with the moments the advice points to. */
export type Clip = { name: string; measurements: Measurement[]; momentFor: (measure: string) => number | null };
export type Finding = {
  rule: Rule;
  confidence: Measurement['confidence'];
  /** Clips where it was seen, with the time in seconds of the frame to look at. */
  seenIn: { clip: number; t: number | null }[];
  outOf: number;
};
export type Coaching = { fixes: Finding[]; more: Finding[]; strengths: Finding[]; notes: Finding[]; unmeasured: Measurement[] };

const applies = (rule: Rule, ms: Map<string, Measurement>) => {
  const m = ms.get(rule.measure);
  if (!m?.bandId || !rule.bands.includes(m.bandId)) return false;
  return Object.entries(rule.needs ?? {}).every(([id, bands]) => {
    const other = ms.get(id);
    return !!other?.bandId && bands.includes(other.bandId);
  });
};

/**
 * Turn measurements into advice. A fault must show in at least half of the clips
 * where it could be judged, so one odd delivery does not set the agenda. At most
 * two fixes lead, and a borderline reading alone never becomes the top fix.
 */
export function coach(group: Rule['group'], clips: Clip[]): Coaching {
  const maps = clips.map((c) => new Map(c.measurements.map((m) => [m.id, m])));
  const findings = RULES.filter((r) => r.group === group).flatMap((rule): Finding[] => {
    const judged = maps.filter((m) => m.get(rule.measure)?.bandId).length;
    const hits = maps.flatMap((m, i) => (applies(rule, m) ? [i] : []));
    if (!hits.length || hits.length * 2 < judged) return [];
    const clear = hits.filter((i) => maps[i].get(rule.measure)!.confidence !== 'low').length;
    return [{
      rule, outOf: judged,
      confidence: clear >= 3 && clear === judged ? 'high' : clear * 2 >= hits.length && clear > 0 ? 'medium' : 'low',
      seenIn: hits.map((i) => ({ clip: i, t: clips[i].momentFor(rule.measure) })),
    }];
  });
  const rank = (f: Finding) => f.rule.weight * (f.confidence === 'low' ? 0.5 : 1) * (f.seenIn.length / f.outOf);
  const pick = (kind: Rule['kind']) => findings.filter((f) => f.rule.kind === kind).sort((a, b) => rank(b) - rank(a));

  // Two fixes with the same drill are usually one problem seen twice, so only the stronger one leads.
  const fixes: Finding[] = [], more: Finding[] = [];
  for (const f of pick('fix')) {
    const same = fixes.some((x) => x.rule.drill?.name === f.rule.drill?.name);
    if (fixes.length < 2 && !same && f.confidence !== 'low') fixes.push(f);
    else more.push(f);
  }
  const ids = new Set(clips.flatMap((c) => c.measurements.map((m) => m.id)));
  const unmeasured = [...ids].flatMap((id) => {
    const all = maps.map((m) => m.get(id)!).filter(Boolean);
    return all.every((m) => m.value === null) ? [all[0]] : [];
  });
  return { fixes, more, strengths: pick('strength').filter((f) => f.confidence !== 'low').slice(0, 3), notes: pick('note'), unmeasured };
}
