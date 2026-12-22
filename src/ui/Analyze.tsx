import { useEffect, useRef, useState } from 'react';
import type { Account } from '../data/account.ts';
import { trackPlayer, videoInfo } from '../tracking/client.ts';
import type { Quality } from '../tracking/protocol.ts';
import { PickPlayer } from './PickPlayer.tsx';
import { Recorder } from './Recorder.tsx';
import { Report } from './Report.tsx';
import type { ClipState, Discipline, Setup } from './types.ts';

const VIEWS = {
  bowling: [
    ['side', 'Side-on', 'Level with the crease. Best for the front leg, stride and speed.'],
    ['behind', 'Behind the bowler', 'Best for head position, arm height and line.'],
    ['front', 'In front of the bowler', 'Behind the batter, looking back at the bowler.'],
  ],
  batting: [
    ['side', 'Square of the wicket', 'Facing the batter’s chest or back. Best for footwork and weight.'],
    ['front', 'From the bowler’s end', 'Best for head and eye position.'],
    ['behind', 'Behind the batter', 'From the keeper’s end.'],
  ],
} as const;
const MAX = { pace: 20, spin: 20, batting: 90 };
let n = 0;

function Choice<T extends string>({ legend, value, options, onChange }: {
  legend: string; value: T; options: readonly (readonly [T, string, string?])[]; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="choice">
      <legend>{legend}</legend>
      <div>
        {options.map(([v, label, help]) => (
          <label key={v} className={v === value ? 'on' : ''}>
            <input type="radio" name={legend} checked={v === value} onChange={() => onChange(v)} />
            <span>{label}</span>{help && <small>{help}</small>}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Analyze({ account }: { account: Account }) {
  const [setup, setSetup] = useState<Setup>({ discipline: 'pace', hand: 'right', view: 'side' });
  const [clips, setClips] = useState<ClipState[]>([]);
  const [recording, setRecording] = useState(false);
  const [quality, setQuality] = useState<Quality>('standard');
  const [work, setWork] = useState<{ clip: number; of: number; done: number; text: string } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const files = useRef<HTMLInputElement>(null);
  const native = useRef<HTMLInputElement>(null);
  const batting = setup.discipline === 'batting';
  const update = (id: string, change: Partial<ClipState>) => setClips((cs) => cs.map((c) => (c.id === id ? { ...c, ...change } : c)));

  useEffect(() => {
    if (!work) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener('beforeunload', warn);
    return () => removeEventListener('beforeunload', warn);
  }, [work]);

  async function add(list: FileList | File[] | null) {
    if (!list?.length) return;
    setRecording(false);
    for (const file of Array.from(list).slice(0, 12)) {
      const id = `clip${++n}`;
      const clip: ClipState = {
        id, file, url: URL.createObjectURL(file), name: file.name || `Recording ${n}`,
        info: null, from: 0, to: 0, seed: null, result: null, set: {}, error: null,
      };
      setClips((cs) => [...cs, clip]);
      try {
        const info = await videoInfo(file);
        update(id, { info, from: info.start, to: info.start + Math.min(info.duration, MAX[setup.discipline]) });
      } catch (e) { update(id, { error: (e as Error).message }); }
    }
  }
  const remove = (c: ClipState) => { URL.revokeObjectURL(c.url); setClips((cs) => cs.filter((x) => x.id !== c.id)); };
  const reset = () => { clips.forEach((c) => URL.revokeObjectURL(c.url)); setClips([]); };

  async function run() {
    const todo = clips.filter((c) => c.seed && !c.result && !c.error);
    abort.current = new AbortController();
    for (const [i, c] of todo.entries()) {
      setWork({ clip: i + 1, of: todo.length, done: 0, text: 'Starting' });
      try {
        const result = await trackPlayer({
          file: c.file, from: c.from, to: c.to, seedT: c.seed!.t, seed: c.seed!.pts, maxFps: batting ? 30 : 120, quality,
        }, (done, text) => setWork({ clip: i + 1, of: todo.length, done, text }), abort.current.signal);
        update(c.id, { result });
      } catch (e) {
        if (abort.current.signal.aborted) break;
        update(c.id, { error: (e as Error).message });
      }
    }
    setWork(null);
  }

  const waiting = clips.filter((c) => !c.result && !c.error);
  const next = waiting.find((c) => c.info && !c.seed);
  const ready = waiting.filter((c) => c.seed).length;
  const done = clips.filter((c) => c.result);
  const inputs = (
    <>
      <input ref={files} hidden type="file" accept="video/*,.mov,.mp4,.webm" multiple onChange={(e) => { void add(e.target.files); e.target.value = ''; }} data-testid="files" />
      <input ref={native} hidden type="file" accept="video/*" capture="environment" onChange={(e) => { void add(e.target.files); e.target.value = ''; }} />
    </>
  );

  if (recording) return <Recorder batting={batting} onDone={(f) => void add([f])} onCancel={() => setRecording(false)} onNative={() => native.current?.click()}>{inputs}</Recorder>;

  if (work) {
    return (
      <section className="working" aria-live="polite">
        <h1>Watching {work.of > 1 ? `clip ${work.clip} of ${work.of}` : 'your clip'}</h1>
        <progress value={work.done} max={1} aria-label="Progress" />
        <p>{work.text}. {Math.round(work.done * 100)}% done.</p>
        <p className="quiet">This runs on your device, so keep this page open. Your video is not uploaded.</p>
        <button className="plain" onClick={() => abort.current?.abort()}>Stop</button>
      </section>
    );
  }

  if (done.length && !next && !ready) {
    return (
      <>
        {inputs}
        <Report account={account} setup={setup} clips={done} failed={clips.filter((c) => c.error)}
          onSet={(id, set) => update(id, { set })} onAdd={() => files.current?.click()} onRecord={() => setRecording(true)} onReset={reset} />
      </>
    );
  }

  if (next) {
    return (
      <>
        {inputs}
        <PickPlayer key={next.id} clip={next} max={MAX[setup.discipline]} batting={batting} quality={quality}
          position={waiting.length > 1 ? `Clip ${clips.indexOf(next) + 1} of ${clips.length}` : null}
          onPick={(seed, from, to) => update(next.id, { seed, from, to })} onSkip={() => remove(next)} />
      </>
    );
  }

  return (
    <>
      {inputs}
      <section className="start">
        <div className="intro">
          <h1>Film one ball. Find out what to fix.</h1>
          <p>CricketCoach follows your body through each ball, shows you the moment that matters, and gives you a drill for it.</p>
        </div>
        <div className="form">
          <Choice legend="What are you working on?" value={setup.discipline}
            options={[['pace', 'Pace bowling'], ['spin', 'Spin bowling'], ['batting', 'Batting']] as const}
            onChange={(discipline: Discipline) => setSetup({ ...setup, discipline })} />
          <Choice legend={batting ? 'Which way do you bat?' : 'Which arm do you bowl with?'} value={setup.hand}
            options={[['right', batting ? 'Right-handed' : 'Right arm'], ['left', batting ? 'Left-handed' : 'Left arm']] as const}
            onChange={(hand) => setSetup({ ...setup, hand })} />
          <Choice legend="Where is the camera?" value={setup.view} options={batting ? VIEWS.batting : VIEWS.bowling}
            onChange={(view) => setSetup({ ...setup, view })} />
          {clips.map((c) => (
            <div key={c.id} className="fileline" role={c.error ? 'alert' : undefined}>
              <span>{c.name}</span>
              <span>{c.error ?? (c.info ? 'Ready' : 'Reading the video')}</span>
              <button className="plain" onClick={() => remove(c)} aria-label={`Remove ${c.name}`}>Remove</button>
            </div>
          ))}
          <div className="actions">
            {ready > 0
              ? <button onClick={() => void run()}>Analyze {ready > 1 ? `${ready} clips` : 'my clip'}</button>
              : <button onClick={() => setRecording(true)}>Record now</button>}
            <button className="second" onClick={() => files.current?.click()}>{ready ? 'Add another video' : 'Choose videos'}</button>
          </div>
          <p className="quiet">
            {batting ? 'One clip can hold several shots, up to 90 seconds.' : 'Use one clip per ball, up to 20 seconds. Add three or more to see how repeatable you are.'}
          </p>
          <details>
            <summary>How to film a useful clip</summary>
            <ul>
              <li>Rest the phone on something. Don’t hold it or follow the player.</li>
              <li>Keep the whole body in the picture, from {batting ? 'stance to finish' : 'a second before the crease to two steps after release'}.</li>
              <li>Use 60 frames per second or more if your phone allows it.</li>
              <li>Ask other people before you film them.</li>
            </ul>
            <label className="check"><input type="checkbox" checked={quality === 'fast'} onChange={(e) => setQuality(e.target.checked ? 'fast' : 'standard')} />
              Use the faster, less accurate tracker, for older phones
            </label>
          </details>
        </div>
      </section>
    </>
  );
}
