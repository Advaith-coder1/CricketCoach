/// <reference lib="webworker" />
import { FilesetResolver, PoseLandmarker } from '@mediapipe/tasks-vision';
import { ALL_FORMATS, BlobSource, Input, VideoSampleSink, type InputVideoTrack, type VideoSample } from 'mediabunny';
import type { Frame, Pt } from '../analysis/types.ts';
import { CameraWatch, type Mask, type Thumb } from './camera.ts';
import { boxOf, Follower, type Crop } from './follow.ts';
import type { Quality, Reply, Request } from './protocol.ts';

declare const self: DedicatedWorkerGlobalScope;
const MODEL = {
  standard: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
  fast: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
};
const CROP = 512;

const send = (r: Reply) => self.postMessage(r);
class Friendly extends Error {}
const cancelled = new Set<number>();

let landmarker: { quality: Quality; lm: Promise<PoseLandmarker> } | null = null;
function getLandmarker(quality: Quality): Promise<PoseLandmarker> {
  if (landmarker?.quality === quality) return landmarker.lm;
  const old = landmarker?.lm;
  const lm = (async () => {
    (await old?.catch(() => null))?.close();
    const files = await FilesetResolver.forVisionTasks(`${self.location.origin}/mediapipe`, true);
    const make = (delegate: 'GPU' | 'CPU') => PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetPath: MODEL[quality], delegate },
      runningMode: 'IMAGE', numPoses: 3, minPoseDetectionConfidence: 0.3, minPosePresenceConfidence: 0.3,
    });
    // CPU gives the same answer on every device. GPU results vary and can fail inside workers.
    return make('CPU');
  })().catch((e) => {
    landmarker = null;
    throw new Friendly(navigator.onLine === false
      ? 'You are offline. The body tracker needs to download once.'
      : `The body tracker could not load. Check your connection and try again. (${String(e?.message ?? e).slice(0, 120)})`);
  });
  landmarker = { quality, lm };
  return lm;
}

async function open(file: Blob): Promise<{ input: Input; track: InputVideoTrack }> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  let track: InputVideoTrack | null = null;
  try { track = await input.getPrimaryVideoTrack(); } catch { /* reported below */ }
  if (!track) throw new Friendly('This file does not look like a video. Use an MP4, MOV or WebM file.');
  if (typeof VideoDecoder === 'undefined') throw new Friendly('This browser cannot read video frames. Update it, or use a current version of Chrome, Edge or Safari.');
  if (!(await track.canDecode())) {
    throw new Friendly('This browser cannot play this video format. On iPhone, choose Settings > Camera > Formats > Most Compatible and film again, or open this site in Safari.');
  }
  return { input, track };
}

const canvas = new OffscreenCanvas(CROP, CROP);
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const small = new OffscreenCanvas(1, 1);
const sctx = small.getContext('2d', { willReadFrequently: true })!;

function detect(lm: PoseLandmarker, s: VideoSample, c: Crop & { h?: number }): Pt[][] {
  const h = c.h ?? c.side;
  const w = Math.min(c.side, s.displayWidth - c.x), hh = Math.min(h, s.displayHeight - c.y);
  const k = CROP / Math.max(w, hh);
  canvas.width = Math.round(w * k); canvas.height = Math.round(hh * k);
  s.draw(ctx, c.x, c.y, w, hh, 0, 0, canvas.width, canvas.height);
  const r = lm.detect(canvas);
  const poses = r.landmarks.map((p) => p.map((q) => ({ x: c.x + q.x * w, y: c.y + q.y * hh, v: q.visibility ?? 0 })));
  r.close?.();
  return poses;
}

/** Look at the whole frame, then at overlapping tiles, so small players are found too. */
function findPlayers(lm: PoseLandmarker, s: VideoSample): Pt[][] {
  const W = s.displayWidth, H = s.displayHeight, found: Pt[][] = [];
  const add = (poses: Pt[][]) => {
    for (const p of poses) {
      const b = boxOf(p);
      const seen = p.slice(11, 29).reduce((a, q) => a + q.v, 0) / 18;
      if (seen < 0.45) continue;
      const twin = found.findIndex((f) => { const g = boxOf(f); return Math.hypot(g.cx - b.cx, g.cy - b.cy) < Math.max(g.size, b.size) * 0.35; });
      if (twin < 0) found.push(p);
    }
  };
  add(detect(lm, s, { x: 0, y: 0, side: W, h: H }));
  const side = Math.min(W, H) * 0.6;
  const nx = Math.ceil(W / side) + 1, ny = Math.ceil(H / side) + 1;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    add(detect(lm, s, { x: ((W - side) * i) / (nx - 1), y: ((H - side) * j) / (ny - 1), side }));
  }
  // Trees and netting can look like a person once. Keep only those still there on a second, closer look.
  const biggest = found.sort((a, b) => boxOf(b).size - boxOf(a).size).slice(0, 10);
  return biggest.filter((p) => {
    const b = boxOf(p);
    return [1.5, 2.1].every((zoom) => {
      const crop = Math.min(b.size * zoom, Math.max(W, H));
      const place = (c: number, max: number) => Math.max(0, Math.min(c - crop / 2, Math.max(0, max - crop)));
      return detect(lm, s, { x: place(b.cx, W), y: place(b.cy, H), side: crop }).some((q) => {
        const g = boxOf(q), torsoShift = Math.hypot((q[23].x + q[24].x - p[23].x - p[24].x) / 2, (q[23].y + q[24].y - p[23].y - p[24].y) / 2);
        return g.size / b.size > 0.7 && g.size / b.size < 1.4 && torsoShift < b.size * 0.15;
      });
    });
  }).slice(0, 8);
}

function thumb(s: VideoSample): Thumb {
  const w = 128, h = Math.max(16, Math.round((128 * s.displayHeight) / s.displayWidth));
  if (small.width !== w || small.height !== h) { small.width = w; small.height = h; }
  s.draw(sctx, 0, 0, w, h);
  const d = sctx.getImageData(0, 0, w, h).data, px = new Uint8Array(w * h);
  for (let i = 0; i < px.length; i++) px[i] = (d[i * 4] * 3 + d[i * 4 + 1] * 6 + d[i * 4 + 2]) / 10;
  return { w, h, px };
}

async function trackPlayer(r: Extract<Request, { type: 'track' }>) {
  send({ id: r.id, type: 'progress', done: 0, text: 'Loading the body tracker' });
  const lm = await getLandmarker(r.quality);
  const { input, track } = await open(r.file);
  const W = track.displayWidth, H = track.displayHeight;
  const sink = new VideoSampleSink(track);
  const frames = new Map<number, Pt[] | null>();
  const cam = new CameraWatch();
  const total = r.to - r.from;
  let covered = 0, lastPaint = 0;
  const minGap = 1 / r.maxFps - 0.002;

  const step = (dt: number) => {
    if (cancelled.has(r.id)) throw new Friendly('Cancelled.');
    covered += dt;
    if (performance.now() - lastPaint > 150) {
      lastPaint = performance.now();
      send({ id: r.id, type: 'progress', done: Math.min(0.99, covered / total), text: 'Following the player' });
    }
  };
  const follow = (f: Follower, s: VideoSample) => frames.set(s.timestamp, f.accept(detect(lm, s, f.crop())));

  // If the player is hidden for a while, look for the nearest person of similar size.
  const recover = (old: Follower, s: VideoSample): Follower | null => {
    const near = findPlayers(lm, s).map((p) => ({ p, b: boxOf(p) }))
      .filter(({ b }) => b.size / old.last.size > 0.6 && b.size / old.last.size < 1.6)
      .map((x) => ({ ...x, d: Math.hypot(x.b.cx - old.last.cx, x.b.cy - old.last.cy) / old.last.size }))
      .filter((x) => x.d < 1.5).sort((a, b) => a.d - b.d)[0];
    if (!near) return null;
    frames.set(s.timestamp, near.p);
    return new Follower(near.p, W, H);
  };

  try {
    // Forwards from the frame where the player was chosen.
    let f = new Follower(r.seed, W, H), prev = r.seedT, lastSeen = -1, nextLook = 0, lastCam = -1;
    for await (const s of sink.samples(r.seedT, r.to)) {
      try {
        if (lastSeen >= 0 && s.timestamp - lastSeen < minGap) continue;
        lastSeen = s.timestamp;
        if (s.timestamp - lastCam > 0.095) {
          const b = f.last, k = 128 / W, m = b.size * 0.7;
          const mask: Mask = f.lost ? null : { x0: (b.cx - m) * k, x1: (b.cx + m) * k, y0: (b.cy - m) * k, y1: (b.cy + m) * k };
          cam.add(s.timestamp, thumb(s), mask);
          lastCam = s.timestamp;
        }
        if (!f.lost) follow(f, s);
        else {
          frames.set(s.timestamp, null);
          if (s.timestamp >= nextLook) { f = recover(f, s) ?? f; nextLook = s.timestamp + 0.25; }
        }
        step(s.timestamp - prev); prev = s.timestamp;
      } finally { s.close(); }
    }
    // Backwards, in short blocks, because video only decodes forwards.
    const back = new Follower(r.seed, W, H), BLOCK = 0.3;
    for (let end = r.seedT; end > r.from + 1e-6 && !back.lost; end -= BLOCK) {
      const block: VideoSample[] = [];
      const start = Math.max(r.from, end - BLOCK);
      try {
        for await (const s of sink.samples(start, end)) {
          const last = block[block.length - 1];
          if (s.timestamp >= end - 1e-6 || s.timestamp < start - 1e-6 || (last && s.timestamp - last.timestamp < minGap)) s.close();
          else block.push(s);
        }
        for (const s of [...block].reverse()) { if (back.lost) break; follow(back, s); step(0); }
      } finally { block.forEach((s) => s.close()); }
      step(end - start);
    }
  } finally { input.dispose?.(); }

  const list: Frame[] = [...frames].sort((a, b) => a[0] - b[0]).map(([t, pts]) => ({ t, pts }));
  const missing = list.filter((x) => !x.pts).length;
  send({ id: r.id, type: 'tracked', result: {
    track: { width: W, height: H, frames: list }, cameraMoving: cam.moving || cam.cuts.length > 0, cuts: cam.cuts,
    lostFor: list.length ? missing / list.length : 1,
  } });
}

let queue: Promise<unknown> = Promise.resolve();
self.onmessage = (e: MessageEvent<Request>) => {
  const r = e.data;
  if (r.type === 'cancel') { cancelled.add(r.id); return; }
  queue = queue.then(async () => {
    try {
      if (r.type === 'info') {
        const { input, track } = await open(r.file);
        const stats = await track.computePacketStats(120);
        const start = await track.getFirstTimestamp();
        const end = await track.computeDuration();
        send({ id: r.id, type: 'info', info: { width: track.displayWidth, height: track.displayHeight, start, duration: end - start, fps: stats.averagePacketRate } });
        input.dispose?.();
      } else if (r.type === 'find') {
        const lm = await getLandmarker(r.quality);
        const { input, track } = await open(r.file);
        const s = await new VideoSampleSink(track).getSample(r.t);
        if (!s) throw new Friendly('There is no picture at that time in the video.');
        const players = findPlayers(lm, s), t = s.timestamp;
        s.close(); input.dispose?.();
        send({ id: r.id, type: 'found', players, t });
      } else await trackPlayer(r);
    } catch (err) {
      if (!(err instanceof Friendly)) console.error(err);
      send({ id: r.id, type: 'error', message: err instanceof Friendly ? err.message : 'Something went wrong while reading this video. Try a shorter clip or another format.' });
    }
  });
};
