import type { Pt, Track } from '../analysis/types.ts';

export type Quality = 'standard' | 'fast';
export type VideoInfo = { width: number; height: number; start: number; duration: number; fps: number };
export type Tracked = { track: Track; cameraMoving: boolean; cuts: number[]; lostFor: number };

export type Request =
  | { id: number; type: 'info'; file: Blob }
  | { id: number; type: 'find'; file: Blob; t: number; quality: Quality }
  | { id: number; type: 'track'; file: Blob; from: number; to: number; seedT: number; seed: Pt[]; maxFps: number; quality: Quality }
  | { id: number; type: 'cancel' };

export type Reply =
  | { id: number; type: 'info'; info: VideoInfo }
  | { id: number; type: 'found'; players: Pt[][]; t: number }
  | { id: number; type: 'progress'; done: number; text: string }
  | { id: number; type: 'tracked'; result: Tracked }
  | { id: number; type: 'error'; message: string };
