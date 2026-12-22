import { median } from './geometry.ts';
import type { Confidence, Measurement } from './types.ts';

/** Bands in ascending order. `upTo` is exclusive; the last band has no limit. */
export type Band = { id: string; text: string; upTo?: number };

export function missing(id: string, label: string, reason: string): Measurement {
  return { id, label, value: null, lo: null, hi: null, band: null, bandId: null, confidence: 'low', reason };
}

const bandFor = (v: number, bands: Band[]) =>
  bands.find((b) => b.upTo === undefined || v < b.upTo) ?? bands[bands.length - 1];

/**
 * Turn samples from the frames around a moment into a measurement.
 * The range covers how much the value changes from frame to frame plus `noise`,
 * our allowance for landmark error. When the range reaches into another band
 * the confidence drops to low, because the band could be wrong.
 */
export function measure(
  id: string, label: string, samples: number[], noise: number, bands: Band[], best: Confidence = 'medium',
): Measurement {
  const xs = samples.filter(Number.isFinite);
  if (xs.length < 2) return missing(id, label, 'The body was not tracked clearly enough at this moment.');
  const value = median(xs);
  const lo = Math.min(...xs) - noise, hi = Math.max(...xs) + noise;
  const band = bandFor(value, bands);
  const from = bandFor(value - noise, bands), to = bandFor(value + noise, bands);
  const clear = from.id === to.id;
  const other = from.id !== band.id ? from : to;
  return {
    id, label, value, lo, hi,
    band: clear ? band.text : `${band.text}, close to ${other.text.toLowerCase()}`,
    bandId: band.id,
    confidence: clear ? best : 'low',
  };
}
