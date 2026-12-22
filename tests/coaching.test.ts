import { describe, expect, it } from 'vitest';
import { BATTING_BANDS } from '../src/analysis/batting.ts';
import { BOWLING_BANDS } from '../src/analysis/bowling.ts';
import type { Measurement } from '../src/analysis/types.ts';
import { coach, type Clip } from '../src/coaching/coach.ts';
import { closestPro } from '../src/coaching/match.ts';
import { RULES } from '../src/coaching/rules.ts';
import { SOURCES } from '../src/coaching/sources.ts';
import { PROS } from '../src/pros/profiles.ts';

const m = (id: string, bandId: string | null, confidence: Measurement['confidence'] = 'medium'): Measurement =>
  ({ id, label: id, value: bandId ? 1 : null, lo: 0, hi: 2, band: bandId, bandId, confidence, reason: bandId ? undefined : 'x' });
const clip = (...ms: Measurement[]): Clip => ({ name: 'c', measurements: ms, momentFor: () => 1.5 });
const BANDS: Record<string, { id: string }[]> = { ...BOWLING_BANDS, ...BATTING_BANDS, batKnee: [{ id: 'bent' }, { id: 'straight' }] };

describe('rules are complete and honest', () => {
  it.each(RULES.map((r) => [r.id, r] as const))('%s', (_, r) => {
    const known = BANDS[r.measure].map((b) => b.id);
    for (const b of r.bands) expect(known).toContain(b);
    for (const [id, bands] of Object.entries(r.needs ?? {})) for (const b of bands) expect(BANDS[id].map((x) => x.id)).toContain(b);
    if (r.kind === 'fix') { expect(r.drill).toBeTruthy(); expect(r.cue).toBeTruthy(); expect(r.check).toBeTruthy(); }
    if (r.evidence !== 'coaching') expect(r.sources.length).toBeGreaterThan(0);
    const words = [r.title, r.seen, r.why, r.cue, r.check].join(' ').toLowerCase();
    expect(words).not.toMatch(/spin rate|illegal|chuck|°|\bdegrees\b|will add pace|guarantee|prevent injur/);
  });
  it('has unique ids and working-looking links', () => {
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https:\/\//);
  });
  it('never has a strength and a fix for the same reading', () => {
    for (const a of RULES) for (const b of RULES) {
      if (a.group === b.group && a.measure === b.measure && a.kind === 'strength' && b.kind === 'fix') expect(a.bands.filter((x) => b.bands.includes(x))).toEqual([]);
    }
  });
});

describe('coach', () => {
  it('leads with at most two fixes, strongest first, and points to the frame', () => {
    const c = coach('pace', [clip(m('headOffset', 'falling'), m('frontArm', 'low'), m('followThrough', 'short'))]);
    expect(c.fixes.map((f) => f.rule.id)).toEqual(['pace-head-falling', 'pace-front-arm-low']);
    expect(c.more.map((f) => f.rule.id)).toContain('pace-follow-short');
    expect(c.fixes[0].seenIn).toEqual([{ clip: 0, t: 1.5 }]);
  });
  it('does not lead with a borderline reading', () => {
    const c = coach('pace', [clip(m('headOffset', 'falling', 'low'))]);
    expect(c.fixes).toEqual([]);
    expect(c.more).toHaveLength(1);
  });
  it('ignores a fault seen in one delivery out of six', () => {
    const ok = clip(m('headOffset', 'stacked')), bad = clip(m('headOffset', 'falling'));
    const c = coach('pace', [bad, ok, ok, ok, ok, ok]);
    expect([...c.fixes, ...c.more]).toEqual([]);
    expect(c.strengths[0]).toMatchObject({ outOf: 6 });
  });
  it('only criticizes head and weight when the batter stepped forward', () => {
    const back = coach('batting', [clip(m('footwork', 'back'), m('headFront', 'behind'), m('weight', 'back'))]);
    expect(back.fixes).toEqual([]);
    const front = coach('batting', [clip(m('footwork', 'front'), m('headFront', 'behind'), m('weight', 'back'))]);
    expect(front.fixes[0].rule.id).toBe('bat-head-behind');
    // Same drill, same underlying problem, so it is not listed as a second priority.
    expect(front.fixes).toHaveLength(1);
  });
  it('says what could not be measured', () => {
    expect(coach('pace', [clip(m('frontKnee', null))]).unmeasured).toHaveLength(1);
  });
});

describe('closest professional', () => {
  it('uses only sourced features and admits a loose match', () => {
    const r = closestPro([m('alignment', 'midway')], 'pace');
    expect(r).toMatchObject({ found: true, strength: 'loose', pro: { name: 'Allan Donald' } });
  });
  it('returns ties together', () => {
    const r = closestPro([m('alignment', 'front-on')], 'pace');
    expect(r.found && r.alsoClose.length).toBeGreaterThan(0);
  });
  it('names nobody without visible or shared features', () => {
    expect(closestPro([m('alignment', null)], 'pace').found).toBe(false);
    expect(closestPro([m('footwork', 'still')], 'batting').found).toBe(false);
  });
  it('keeps every profile sourced, and draft until two people review it', () => {
    for (const p of PROS) {
      expect(p.features.length).toBeGreaterThan(0);
      for (const f of p.features) { expect(f.source).toMatch(/^https:/); for (const b of f.bands) expect(BANDS[f.measure].map((x) => x.id)).toContain(b); }
      if (p.status === 'reviewed') expect(p.reviewers.length).toBeGreaterThanOrEqual(2);
    }
  });
});
