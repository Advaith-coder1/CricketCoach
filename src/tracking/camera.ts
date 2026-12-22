/** Small grayscale copies of frames are compared to notice camera movement and cuts. */
export type Thumb = { w: number; h: number; px: Uint8Array };
export type Mask = { x0: number; x1: number; y0: number; y1: number } | null;
const REACH = 5;

/** Best whole-pixel shift between two thumbnails, ignoring the player, and how different they still are. */
export function shiftBetween(a: Thumb, b: Thumb, mask: Mask): { dx: number; dy: number; diff: number } {
  let best = { dx: 0, dy: 0, diff: Infinity };
  for (let dy = -REACH; dy <= REACH; dy++) for (let dx = -REACH; dx <= REACH; dx++) {
    let sum = 0, n = 0;
    for (let y = REACH; y < a.h - REACH; y += 2) for (let x = REACH; x < a.w - REACH; x += 2) {
      if (mask && x > mask.x0 && x < mask.x1 && y > mask.y0 && y < mask.y1) continue;
      sum += Math.abs(a.px[y * a.w + x] - b.px[(y + dy) * a.w + x + dx]); n++;
    }
    const diff = n ? sum / n : Infinity;
    // Prefer no movement unless a shift is clearly better, so noise is not read as panning.
    if (diff + (dx || dy ? 0.4 : 0) < best.diff) best = { dx, dy, diff };
  }
  return best;
}

export class CameraWatch {
  private prev: { t: number; thumb: Thumb } | null = null;
  private x = 0; private y = 0;
  private path: { t: number; x: number; y: number }[] = [];
  readonly cuts: number[] = [];

  add(t: number, thumb: Thumb, mask: Mask) {
    if (this.prev) {
      const s = shiftBetween(this.prev.thumb, thumb, mask);
      if (s.diff > 28) this.cuts.push(t);
      else { this.x += s.dx / thumb.w; this.y += s.dy / thumb.w; }
    }
    this.path.push({ t, x: this.x, y: this.y });
    this.prev = { t, thumb };
  }

  /** Moving if the background slides more than 3% of the frame width within any half second. */
  get moving(): boolean {
    const p = this.path;
    return p.some((a, i) => p.slice(i + 1).some((b) => b.t - a.t <= 0.5 && Math.hypot(b.x - a.x, b.y - a.y) > 0.03));
  }
}
