import { useCallback, useMemo, useState } from 'react';
import { frameGap, repeatability } from '../analysis/bowling.ts';
import { analyzeDelivery, analyzeShots, type Action, type Overrides } from '../analysis/session.ts';
import { coach, type Finding } from '../coaching/coach.ts';
import { closestPro } from '../coaching/match.ts';
import { EVIDENCE_TEXT, SOURCES } from '../coaching/sources.ts';
import type { Account } from '../data/account.ts';
import { SaveSession } from './SaveSession.tsx';
import { Speed, type SpeedResult } from './Speed.tsx';
import type { ClipState, Setup } from './types.ts';
import { Viewer, type Look } from './Viewer.tsx';

const NAMES = { pace: 'pace bowling', spin: 'spin bowling', batting: 'batting' };
const SURE = { high: 'Clear', medium: 'Fairly clear', low: 'Uncertain' };
type Item = Action & { clip: ClipState };

export function Report({ account, setup, clips, failed, onSet, onAdd, onRecord, onReset }: {
  account: Account; setup: Setup; clips: ClipState[]; failed: ClipState[];
  onSet: (id: string, set: Overrides) => void; onAdd: () => void; onRecord: () => void; onReset: () => void;
}) {
  const { discipline, hand, view } = setup, batting = discipline === 'batting', one = batting ? 'shot' : 'ball';
  const items: Item[] = useMemo(() => {
    if (!batting) return clips.map((c, i) => ({ ...analyzeDelivery(c.result!.track, hand, view, `Ball ${i + 1}`, c.id, c.set, c.result!.cameraMoving), clip: c }));
    let n = 0;
    return clips.flatMap((c) => analyzeShots(c.result!.track, hand, view, c.id, c.result!.cameraMoving).map((a) => ({ ...a, name: `Shot ${++n}`, clip: c })));
  }, [clips, batting, hand, view]);
  const [at, setAt] = useState(0), [look, setLook] = useState<Look | null>(null), [frame, setFrame] = useState(0);
  const [speeds, setSpeeds] = useState<Record<string, SpeedResult>>({});
  const current = items[Math.min(at, items.length - 1)] as Item | undefined;
  const clip = current?.clip ?? clips[0];
  const read = useMemo(() => coach(discipline, items), [discipline, items]);
  const spread = useMemo(() => (batting ? [] : repeatability(items.map((i) => i.measurements))), [batting, items]);
  const measured = !!current?.measurements.some((m) => m.value !== null);
  const match = current && measured ? closestPro(current.measurements, discipline) : null;
  const onIndex = useCallback((i: number) => setFrame(i), []);
  const show = (i: number, t: number | null) => {
    setAt(i);
    if (t !== null) setLook((l) => ({ clip: items[i].clip.id, t, n: (l?.n ?? 0) + 1 }));
    if (innerWidth < 900) document.getElementById('viewer')?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const more = view === 'side' ? 'Add clips from another angle for a better match.' : `Film from ${batting ? 'square of the wicket' : 'side-on'} as well for a better match.`;
  const moved = clips.filter((c) => c.result!.cameraMoving), lost = clips.filter((c) => c.result!.lostFor > 0.25);
  const when = (f: Finding) => (
    <span className="times">
      {f.seenIn.slice(0, 6).map((s) => {
        const it = items[s.clip];
        return <button key={s.clip} className="time-link" onClick={() => show(s.clip, s.t)}>{it.name}{s.t !== null && `, ${(s.t - it.clip.info!.start).toFixed(2)} s`}</button>;
      })}
    </span>
  );
  const count = (f: Finding) => (f.outOf > 1 ? `Seen in ${f.seenIn.length} of ${f.outOf} ${one}s.` : '');
  const proof = (f: Finding) => (
    <details className="proof">
      <summary>{EVIDENCE_TEXT[f.rule.evidence]}</summary>
      {f.rule.sources.length > 0 && <ul>{f.rule.sources.map((id) => <li key={id}><a href={SOURCES[id].url} target="_blank" rel="noreferrer">{SOURCES[id].title}</a>. {SOURCES[id].says}</li>)}</ul>}
      <p>How clearly we could see this in your video: {SURE[f.confidence].toLowerCase()}.</p>
    </details>
  );

  return (
    <article className="report">
      <header className="reporthead">
        <h1>Your {NAMES[discipline]}</h1>
        <p>{items.length} {one}{items.length === 1 ? '' : 's'}, filmed {view === 'side' ? (batting ? 'square of the wicket' : 'side-on') : view === 'behind' ? 'from behind' : 'from the front'}</p>
        <div className="actions">
          <button className="second" onClick={onRecord}>Record another</button>
          <button className="second" onClick={onAdd}>Add a video</button>
          <button className="plain" onClick={onReset}>Start over</button>
        </div>
      </header>
      {failed.map((c) => <p key={c.id} role="alert" className="warn">{c.name} was left out. {c.error}</p>)}
      {moved.length > 0 && <p className="warn">The camera moved in {moved.length === clips.length ? 'this footage' : `${moved.length} of ${clips.length} clips`}, {batting ? 'so we left out footwork and head movement' : 'so speed is turned off'}. Rest the phone on something next time.</p>}
      {lost.length > 0 && <p className="warn">The player was hidden or lost for part of {lost.length === clips.length ? 'the footage' : `${lost.length} of ${clips.length} clips`}. Some moments could not be judged.</p>}

      <div className="cols">
        <div className="left" id="viewer">
          {items.length > 1 && (
            <div className="tabs" role="group" aria-label={`Choose a ${one}`}>
              {items.map((x, i) => <button key={x.id} aria-pressed={x === current} onClick={() => show(i, x.keyMoments.find((k) => k.id === 'release' || k.id === 'impact')?.t ?? null)}>{x.name}</button>)}
            </div>
          )}
          <Viewer key={clip.id} clip={clip} action={current ?? null} look={look} bowling={!batting} side={view === 'side'} onIndex={onIndex}
            onRelease={(release) => onSet(clip.id, { ...clip.set, release })} onFrontFoot={(frontFoot) => onSet(clip.id, { ...clip.set, frontFoot })} />
        </div>

        <div className="right">
          {items.length === 0 && (
            <section><h2>No shots found</h2><p>We look for fast hands after a still stance. Check that the whole batter is visible, then choose a part of the video with a clear shot.</p></section>
          )}
          {!batting && items.some((x) => x.keyMoments.some((k) => k.id === 'release' && !k.sure)) && (
            <p className="warn">We are not sure of the release in {items.filter((x) => x.keyMoments.some((k) => k.id === 'release' && !k.sure)).map((x) => x.name.toLowerCase()).join(', ')}. Check it in the video and set it yourself if it is wrong. Until then, that ball counts for less in the advice.</p>
          )}
          {!batting && current && !current.keyMoments.length && (
            <section><h2>We could not find the release</h2><p>Step through the video to the last frame with the ball in the hand, then choose “Set this as release”. If this is the wrong person, start over and pick the bowler while they are close to the crease.</p></section>
          )}

          {items.some((x) => x.problem) && (
            <section>
              <h2>{items.every((x) => x.problem) ? 'We can’t coach from this footage' : 'Left out of the advice'}</h2>
              <ul>{items.filter((x) => x.problem).map((x) => <li key={x.id}><b>{x.name}:</b> {x.problem}</li>)}</ul>
            </section>
          )}

          {read.fixes.length > 0 && (
            <section>
              <h2>Work on this next</h2>
              {read.fixes.map((f, i) => (
                <div className={`fix ${i ? '' : 'first'}`} key={f.rule.id}>
                  <h3>{f.rule.title}</h3>
                  <p>{f.rule.seen} {count(f)}</p>
                  {when(f)}
                  <p>{f.rule.why}</p>
                  <p className="cue"><span>Think</span>{f.rule.cue}</p>
                  <div className="drill">
                    <h4>Drill: {f.rule.drill!.name}</h4>
                    <ol>{f.rule.drill!.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                    <p><b>How much:</b> {f.rule.drill!.dose}</p>
                    <p><b>You’ll know it’s working when:</b> {f.rule.check}</p>
                  </div>
                  {proof(f)}
                </div>
              ))}
            </section>
          )}
          {items.length > 0 && !read.fixes.length && (read.strengths.length > 0 || read.more.length > 0) && (
            <section>
              <h2>No clear fault in {items.length > 1 ? `these ${one}s` : `this ${one}`}</h2>
              <p>{read.more.length ? 'There is a possible one below, but it is too close to call from this footage. ' : ''}Film {items.length < 3 ? 'three or more' : 'more'} {one}s, or film from another angle, to check more of your technique.</p>
            </section>
          )}

          {read.strengths.length > 0 && (
            <section>
              <h2>What you do well</h2>
              {read.strengths.map((f) => (
                <div className="good" key={f.rule.id}><h3>{f.rule.title}</h3><p>{f.rule.seen} {count(f)} {f.rule.why}</p>{when(f)}{proof(f)}</div>
              ))}
            </section>
          )}

          {(read.more.length > 0 || read.notes.length > 0) && (
            <section>
              <h2>Keep an eye on</h2>
              {[...read.more, ...read.notes].map((f) => (
                <details className="also" key={f.rule.id}>
                  <summary>{f.rule.title}{f.confidence === 'low' && <small> Uncertain</small>}</summary>
                  <p>{f.rule.seen} {count(f)} {f.rule.why}</p>{when(f)}
                  {f.rule.drill && <p><b>Drill: {f.rule.drill.name}.</b> {f.rule.drill.steps.join(' ')} {f.rule.drill.dose}</p>}
                  {proof(f)}
                </details>
              ))}
            </section>
          )}

          {match && (
            <section>
              <h2>Closest professional{items.length > 1 ? `, ${current!.name.toLowerCase()}` : ''}</h2>
              {match.found ? (
                <>
                  <p className="pro">{[match.pro, ...(match.strength === 'loose' ? match.alsoClose : [])].map((p) => p.name).join(' or ')}</p>
                  <p>
                    {match.strength === 'strong' ? 'Strong match.' : match.strength === 'partial' ? 'Partial match.' : match.alsoClose.length ? `Too close to call, and based on very little. ${more}` : `Loose match, based on very little. ${more}`}
                    {match.strength !== 'loose' && match.alsoClose.length > 0 && ` Just as close: ${match.alsoClose.map((p) => p.name).join(', ')}.`}
                  </p>
                  <ul>
                    {match.shared.map((s) => <li key={s.measure}>You share: {current!.measurements.find((m) => m.id === s.measure)!.label.toLowerCase()}. {match.pro.name} is <a href={s.source} target="_blank" rel="noreferrer">{s.said}</a>.</li>)}
                    {match.different.map((s) => <li key={s.measure}>You differ: {current!.measurements.find((m) => m.id === s.measure)!.label.toLowerCase()}.</li>)}
                  </ul>
                  <p className="quiet">This compares how you move, not how good you are. {match.pro.status === 'draft' && 'It is a draft: the professional’s style comes from a published description and has not been checked on video. '}Professionals named here have not endorsed this site.</p>
                </>
              ) : <p>{match.reason}</p>}
            </section>
          )}

          {!batting && measured && (
            <section>
              <h2>How repeatable you are</h2>
              {spread.length ? (
                <ul>{spread.map((s) => <li key={s.id}><b>{s.label}:</b> {s.varies ? `changes between balls. Pick this as your check when you bowl a set of six.` : 'steady across your balls, as far as this footage can show.'}</li>)}</ul>
              ) : <p>Add at least three balls filmed from the same place to compare them.</p>}
            </section>
          )}

          {!batting && current && current.keyMoments.length > 0 && (
            <Speed key={current.id} start={clip.info!.start} release={current.keyMoments.find((k) => k.id === 'release')?.t ?? null}
              now={clip.result!.track.frames[Math.min(frame, clip.result!.track.frames.length - 1)].t} gap={frameGap(clip.result!.track)} moving={clip.result!.cameraMoving}
              name={current.name} onResult={(r) => setSpeeds((s) => ({ ...s, [current.id]: r }))} />
          )}

          {current && measured && (
            <section>
              <h2>What we measured{items.length > 1 ? `, ${current.name.toLowerCase()}` : ''}</h2>
              <table>
                <thead><tr><th scope="col">Measurement</th><th scope="col">Result</th><th scope="col">How clear</th></tr></thead>
                <tbody>
                  {current.measurements.filter((m) => m.value !== null).map((m) => <tr key={m.id}><th scope="row">{m.label}</th><td>{m.band}</td><td>{SURE[m.confidence]}</td></tr>)}
                </tbody>
              </table>
              {current.measurements.some((m) => m.value === null) && (
                <details><summary>What we couldn’t measure</summary><ul>{current.measurements.filter((m) => m.value === null).map((m) => <li key={m.id}><b>{m.label}:</b> {m.reason}</li>)}</ul></details>
              )}
            </section>
          )}
          {measured && <SaveSession account={account} setup={setup} items={items} read={read} speeds={speeds} match={match} fps={clip.info!.fps} />}
          {discipline === 'pace' && measured && (
            <details>
              <summary>Under 19? How much to bowl</summary>
              <p>Fast bowling loads a growing back. Cricket Australia’s guidelines give these limits:</p>
              <table>
                <thead><tr><th scope="col">Age group</th><th scope="col">Overs in a spell</th><th scope="col">Overs in a day</th></tr></thead>
                <tbody>{[['Under 11', 2, 4], ['11 to 13', 4, 8], ['13 to 15', 5, 12], ['15 to 17', 5, 16], ['17 to 19', 6, 18]].map(([a, x, y]) => <tr key={a}><th scope="row">{a}</th><td>{x}</td><td>{y}</td></tr>)}</tbody>
              </table>
              <p>Under 17s should rest the day after bowling, and bowl on no more than 3 days a week, counting practice. <a href={SOURCES.juniorLoad.url} target="_blank" rel="noreferrer">Read the full guidelines</a>. Your own country or league may have different rules.</p>
            </details>
          )}
          <p className="quiet">If something hurts, stop and see a medical professional. This does not replace a coach who can watch you in person.</p>
        </div>
      </div>
    </article>
  );
}
