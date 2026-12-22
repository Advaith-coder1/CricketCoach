# CricketCoach

Film yourself bowling or batting with one camera, and find out what to work on next.

> **Status: first build, experimental.** The analyzer works in the browser. It has been tried on only a handful of clips, and no qualified coach has reviewed its advice yet. Google sign-in still has to be turned on before accounts and friends work. [Live site](https://cricketcoach-seven.vercel.app).

## What it does

- **Bowling, pace and spin:** body alignment, arm height, head position, front arm, follow-through and how repeatable your action is. From side-on, also the front leg, stride and forward lean. You can estimate speed by marking when the ball arrives and how far it travelled.
- **Batting:** stance, balance, head position and footwork.
- **Coaching:** your strengths, the one or two fixes that matter most, and a drill for each, shown on a frame from your own video.
- **Closest professional:** the pro whose style yours most resembles, and the features you share. It describes how you move, not how good you are.
- **Progress:** sign in to save results and compare sessions.
- **Practice with friends:** log sessions, add friends, and share what you are working on. Posts go to friends only unless you choose otherwise.

Upload videos, or open the site on your phone and record with its camera. It is free to use.

## Your video stays with you

Analysis runs in your browser. Your video is never uploaded. If you sign in, only the results are saved, and you can delete them at any time. Nothing is shared until you post it, and posts contain results, never video.

## What it can't do

One camera has limits, and the site will tell you when it reaches them.

- It does not track the ball. Speed is an estimate from moments you mark, shown as a range.
- It is not a trained cricket model. Google's body tracker finds the player, and written coaching rules with named sources do the rest.
- It needs a clear view. If the player is too small, hidden, or the camera moves too much, it says so and leaves that part out.
- It cannot measure spin rate or true 3D swing.
- It cannot judge whether an action is legal, or diagnose an injury. If something hurts, stop and see a medical professional.
- It does not replace a coach.

## How to film

| To see | Put the camera |
|---|---|
| Bowling action and speed | Side-on, level with the bowling crease |
| Head position, arm height and lean | Behind the bowler, in line with the stumps |
| Batting | Side-on or front-on, with feet and head visible |

Keep the phone still, fit the whole body in the frame, and use 60 or 120 frames per second if you can. For speed, both ends of the ball's flight must be visible and you need to know the distance between them. Upload the original file, not a screen recording. Ask before filming other people.

## Run it yourself

You need Node 22.6 or newer.

```
npm install
npm run dev
```

The first analysis downloads the body tracker from Google, about 9 MB. Accounts are optional: copy `.env.example` to `.env.local` and fill it in to use your own Supabase project, then run the files in `supabase/migrations/` on it.

| Command | What it does |
|---|---|
| `npm test` | Runs all tests, including the database access rules in an in-memory Postgres |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run docs` | Rewrites `docs/COACHING.md` from the coaching rules |

## Roadmap

1. Test on side-on bowling at 60 frames per second or more, on more batting, and against a speed gun
2. Have a qualified coach review the rules and at least 20 reports
3. Turn on accounts and friends
4. Automatic ball tracking, line and length
5. Shot type, once there is labeled footage we are allowed to learn from

## Built with

TypeScript, React, Vite, [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker), [Mediabunny](https://mediabunny.dev), [Supabase](https://supabase.com) and [Vercel](https://vercel.com).

## About the professionals

Matches are drafts, based on published descriptions of each player's style. They have not been checked against video. The professionals named are not affiliated with CricketCoach and have not endorsed it.

## Documents

- [Coaching rules](docs/COACHING.md): every rule, drill and source
- [Product requirements](docs/PRD.md): full scope, accuracy plan and open decisions
- [CLAUDE.md](CLAUDE.md): working rules for Claude Code in this repository

## License

No license has been chosen yet.
