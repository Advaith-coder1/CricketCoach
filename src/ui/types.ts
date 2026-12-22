import type { Pt, View, Hand } from '../analysis/types.ts';
import type { Overrides } from '../analysis/session.ts';
import type { Tracked, VideoInfo } from '../tracking/protocol.ts';

export type Discipline = 'pace' | 'spin' | 'batting';
export type Setup = { discipline: Discipline; hand: Hand; view: View };
export type ClipState = {
  id: string; file: File; url: string; name: string;
  info: VideoInfo | null; from: number; to: number;
  seed: { t: number; pts: Pt[] } | null;
  result: Tracked | null; set: Overrides; error: string | null;
};
