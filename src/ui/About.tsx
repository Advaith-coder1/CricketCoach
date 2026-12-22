import { RULES } from '../coaching/rules.ts';
import { EVIDENCE_TEXT, SOURCES } from '../coaching/sources.ts';
import { PROS } from '../pros/profiles.ts';

export default function About() {
  return (
    <div className="narrow">
      <h1>How it works</h1>
      <p>CricketCoach follows 33 points on your body through the video. It measures how you move at key moments, such as release, and checks that against a written set of coaching rules. Each rule names its source and says how good the evidence is.</p>
      <p>It is not a trained cricket expert. It has not learned from thousands of coached videos, and no qualified coach has reviewed its rules yet. Use it as a second pair of eyes.</p>

      <h2>How to film</h2>
      <ul>
        <li>Rest the phone on a tripod, bag or fence. Don’t follow the player with it.</li>
        <li>Keep the whole body in view, filling at least a third of the picture’s height.</li>
        <li>From side-on, we can check stride, front knee and footwork. From behind or in front, we can check head position and lean.</li>
        <li>Use 60 frames a second or more if your phone has it. Slow motion is good too.</li>
        <li>Ask before filming other people.</li>
      </ul>

      <h2>What it can’t do yet</h2>
      <ul>
        <li>It does not track the ball, so it can’t measure swing, spin or where the ball pitched.</li>
        <li>Speed is an estimate from the times and distance you mark. It is not a speed gun.</li>
        <li>It cannot judge whether a bowling action is legal.</li>
        <li>Batting and side-on bowling have had very little testing on real footage.</li>
        <li>It can’t tell which shot you meant to play, or whether it was the right one.</li>
      </ul>

      <h2>Your video stays with you</h2>
      <p>The analysis runs in your browser. Your video, pictures from it and the points on your body are never uploaded. The tracking software downloads from Google the first time you use it. If you save a result to your account, we store the advice and measurements only.</p>

      <h2>What we keep if you have an account</h2>
      <p>Google signs you in, so our account service, Supabase, holds your name, email address and picture. Other players never see them. We store your username, whether you are 18 or over, your saved results, your friends and your posts. Friends see only what you post. You can delete one result, or your whole account and everything in it, at any time.</p>
      <p>To ask a question, report a mistake, or ask us to remove a professional’s name, <a href="https://github.com/Advaith-coder1/CricketCoach/issues" target="_blank" rel="noreferrer">open an issue on GitHub</a>. Issues are public, so leave out personal details.</p>

      <h2>The coaching rules</h2>
      {(['pace', 'spin', 'batting'] as const).map((g) => (
        <details key={g}>
          <summary>{g === 'batting' ? 'Batting' : g === 'pace' ? 'Pace bowling' : 'Spin bowling'}</summary>
          {RULES.filter((r) => r.group === g).map((r) => (
            <div key={r.id} className="also">
              <h3>{r.title}</h3>
              <p>{r.why}</p>
              <p className="quiet">{EVIDENCE_TEXT[r.evidence]} {r.sources.map((s, i) => <span key={s}>{i > 0 && ', '}<a href={SOURCES[s].url} target="_blank" rel="noreferrer">{SOURCES[s].title}</a></span>)}</p>
            </div>
          ))}
        </details>
      ))}

      <h2>The professionals</h2>
      <p>We compare how you move with published descriptions of these players. The comparison is about style, not ability. They are all drafts, not yet checked against video. None of these players has endorsed this site, and we have no connection with them. Only two women are on the list so far, because we found few published descriptions detailed enough to use.</p>
      <p>{PROS.map((p) => p.name).join(', ')}.</p>
    </div>
  );
}
