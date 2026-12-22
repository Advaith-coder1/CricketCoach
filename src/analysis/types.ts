/** A body landmark in image pixels. `v` is the tracker's visibility score, 0 to 1. */
export type Pt = { x: number; y: number; v: number };

/** One analyzed video frame. `t` is the frame's own timestamp in seconds. */
export type Frame = { t: number; pts: Pt[] | null };

export type Track = { width: number; height: number; frames: Frame[] };

export type Hand = 'right' | 'left';
export type View = 'side' | 'behind' | 'front';
export type BowlingType = 'pace' | 'spin';
export type Confidence = 'high' | 'medium' | 'low';

/**
 * A measurement always carries a range. When the footage does not support it,
 * `value` is null and `reason` says why. Never substitute a typical value.
 */
export type Measurement = {
  id: string;
  label: string;
  value: number | null;
  lo: number | null;
  hi: number | null;
  /** Plain-language band shown to the player in place of raw numbers. */
  band: string | null;
  /** Machine name of the band, used by coaching rules and matching. */
  bandId: string | null;
  confidence: Confidence;
  reason?: string;
};

/** MediaPipe Pose landmark indexes. */
export const LM = {
  nose: 0, leftEar: 7, rightEar: 8,
  leftShoulder: 11, rightShoulder: 12, leftElbow: 13, rightElbow: 14,
  leftWrist: 15, rightWrist: 16, leftHip: 23, rightHip: 24,
  leftKnee: 25, rightKnee: 26, leftAnkle: 27, rightAnkle: 28,
  leftHeel: 29, rightHeel: 30, leftToe: 31, rightToe: 32,
} as const;

export type Limbs = {
  shoulder: number; elbow: number; wrist: number;
  hip: number; knee: number; ankle: number; heel: number; toe: number;
};

export function limbs(side: Hand): Limbs {
  const s = side === 'left' ? 0 : 1;
  return {
    shoulder: 11 + s, elbow: 13 + s, wrist: 15 + s,
    hip: 23 + s, knee: 25 + s, ankle: 27 + s, heel: 29 + s, toe: 31 + s,
  };
}

export const other = (h: Hand): Hand => (h === 'right' ? 'left' : 'right');
