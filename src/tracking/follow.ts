import type { Pt } from '../analysis/types.ts';

export type Box = { cx: number; cy: number; size: number };
export type Crop = { x: number; y: number; side: number };

export function boxOf(p: Pt[]): Box {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const q of p) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, size: Math.max(x1 - x0, y1 - y0) };
}

/**
 * Follows one player by zooming in on where they should be next. Looking at a
 * crop is what makes a small, distant bowler trackable: on whole frames the
 * tracker finds them about half the time.
 */
export class Follower {
  private vx = 0; private vy = 0; private misses = 0;
  private box: Box; private readonly w: number; private readonly h: number; private readonly maxMisses: number;
  constructor(start: Pt[], w: number, h: number, maxMisses = 10) {
    this.box = boxOf(start); this.w = w; this.h = h; this.maxMisses = maxMisses;
  }

  get lost() { return this.misses >= this.maxMisses; }
  get last() { return this.box; }

  private expected() {
    const n = this.misses + 1;
    return { cx: this.box.cx + this.vx * n, cy: this.box.cy + this.vy * n };
  }

  crop(): Crop {
    const e = this.expected();
    const side = Math.min(this.box.size * (1.8 + 0.15 * this.misses), Math.max(this.w, this.h));
    const place = (c: number, max: number) => Math.max(0, Math.min(c - side / 2, Math.max(0, max - side)));
    return { x: place(e.cx, this.w), y: place(e.cy, this.h), side };
  }

  /** Choose the pose that continues this player, or record a miss. Poses are in full-frame pixels. */
  accept(poses: Pt[][]): Pt[] | null {
    const e = this.expected();
    let best: { q: number; p: Pt[]; b: Box } | null = null;
    for (const p of poses) {
      const b = boxOf(p);
      const q = Math.hypot(b.cx - e.cx, b.cy - e.cy) / this.box.size, r = b.size / this.box.size;
      if (q < 0.6 && r > 0.55 && r < 1.7 && (!best || q < best.q)) best = { q, p, b };
    }
    if (!best) { this.misses++; return null; }
    const n = this.misses + 1;
    this.vx = 0.5 * this.vx + (0.5 * (best.b.cx - this.box.cx)) / n;
    this.vy = 0.5 * this.vy + (0.5 * (best.b.cy - this.box.cy)) / n;
    this.box = { cx: best.b.cx, cy: best.b.cy, size: 0.6 * this.box.size + 0.4 * best.b.size };
    this.misses = 0;
    return best.p;
  }
}
