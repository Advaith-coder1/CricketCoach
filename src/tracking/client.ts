import type { Pt } from '../analysis/types.ts';
import type { Quality, Reply, Request, Tracked, VideoInfo } from './protocol.ts';

let worker: Worker | null = null, next = 1;
const waiting = new Map<number, { ok: (r: Reply) => void; fail: (e: Error) => void; progress?: (done: number, text: string) => void }>();

function get(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const w = waiting.get(e.data.id);
    if (!w) return;
    if (e.data.type === 'progress') return w.progress?.(e.data.done, e.data.text);
    waiting.delete(e.data.id);
    if (e.data.type === 'error') w.fail(new Error(e.data.message)); else w.ok(e.data);
  };
  worker.onerror = () => {
    for (const w of waiting.values()) w.fail(new Error('The video tools stopped working. Reload the page and try again.'));
    waiting.clear(); worker?.terminate(); worker = null;
  };
  return worker;
}

type Body = Request extends infer R ? (R extends { id: number } ? Omit<R, 'id'> : never) : never;
function ask(body: Body, progress?: (d: number, t: string) => void, signal?: AbortSignal): Promise<Reply> {
  const id = next++;
  return new Promise((ok, fail) => {
    waiting.set(id, { ok, fail, progress });
    signal?.addEventListener('abort', () => get().postMessage({ id, type: 'cancel' }));
    get().postMessage({ ...body, id });
  });
}

export async function videoInfo(file: Blob): Promise<VideoInfo> {
  const r = await ask({ type: 'info', file });
  return (r as Extract<Reply, { type: 'info' }>).info;
}
export async function findPlayers(file: Blob, t: number, quality: Quality): Promise<{ players: Pt[][]; t: number }> {
  const r = await ask({ type: 'find', file, t, quality });
  return r as Extract<Reply, { type: 'found' }>;
}
export async function trackPlayer(
  o: { file: Blob; from: number; to: number; seedT: number; seed: Pt[]; maxFps: number; quality: Quality },
  progress: (done: number, text: string) => void, signal: AbortSignal,
): Promise<Tracked> {
  const r = await ask({ type: 'track', ...o }, progress, signal);
  return (r as Extract<Reply, { type: 'tracked' }>).result;
}
