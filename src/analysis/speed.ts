export type SpeedEstimate =
  | { ok: true; kmh: number; lo: number; hi: number; frames: number }
  | { ok: false; reason: string };

/**
 * Average ball speed over a known distance. Each end of the flight could be out
 * by one frame, and the distance by `distanceError` metres; the range covers both.
 */
export function estimateSpeed(o: {
  releaseT: number; arrivalT: number; metres: number; distanceError: number; frameGap: number; cameraMoving: boolean;
}): SpeedEstimate {
  const time = o.arrivalT - o.releaseT;
  if (o.cameraMoving) return { ok: false, reason: 'The camera moved, so speed is not reliable.' };
  if (!(o.metres > 0)) return { ok: false, reason: 'Enter the distance the ball travelled.' };
  if (time <= 0) return { ok: false, reason: 'The arrival frame must come after release.' };
  const frames = Math.round(time / o.frameGap);
  if (frames < 8) return { ok: false, reason: 'Too few frames between release and arrival. Film at a higher frame rate.' };
  const kmh = (o.metres / time) * 3.6;
  const lo = ((o.metres - o.distanceError) / (time + o.frameGap)) * 3.6;
  const hi = ((o.metres + o.distanceError) / (time - o.frameGap)) * 3.6;
  if (hi > 175) return { ok: false, reason: 'That is faster than anyone has bowled. Check the two frames and the distance.' };
  if (kmh < 20) return { ok: false, reason: 'That is too slow for a delivery. Check the two frames and the distance.' };
  return { ok: true, kmh, lo, hi, frames };
}
