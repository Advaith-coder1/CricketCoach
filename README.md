# CricketCoach

Film yourself bowling or batting with one camera, and find out what to work on next.

> **Status: planning.** There is no working app yet. This page describes what is being built.

## What it will do

- **Bowling, pace and spin:** front-leg shape, head position, release and how repeatable your action is, plus an estimated speed when the footage allows it.
- **Batting:** stance, balance, head position and footwork.
- **Coaching:** your strengths, the one or two fixes that matter most, and a drill for each, shown on a frame from your own video.
- **Style match:** the type of player you move like, such as a side-on fast bowler or a front-foot driver.
- **Progress:** sign in to save results and compare sessions.

You will be able to upload a video or use a webcam. It is planned to be free to use.

## Your video stays with you

Analysis runs in your browser. Your video is never uploaded. If you sign in, only the results are saved, and you can delete them at any time.

## What it can't do

One camera has limits, and the site will tell you when it reaches them.

- Speed is an estimate, shown as a range.
- It cannot measure spin rate or true 3D swing.
- It cannot judge whether an action is legal, or diagnose an injury. If something hurts, stop and see a medical professional.
- It does not replace a coach.

## How to film

| To see | Put the camera |
|---|---|
| Bowling action and speed | Side-on, level with the bowling crease |
| Line and length | Behind the bowler, in line with the stumps |
| Batting | Side-on or front-on, with feet and head visible |

Keep the phone still, fit the whole body in the frame, and use 60 or 120 frames per second if you can. For speed, both ends of the ball's flight must be visible and you need to know the distance between them. Upload the original file, not a screen recording. Ask before filming other people.

## Roadmap

1. Prove body tracking works on real net footage
2. Bowling analysis from uploaded videos
3. Accounts and saved history
4. Webcam
5. Batting
6. Later: automatic ball tracking, shot type, and named professional comparisons

## Built with

TypeScript, React, Vite, [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker), [Supabase](https://supabase.com) and [Vercel](https://vercel.com). These are planned choices until the first code lands. Setup instructions will be added then.

## Documents

- [Product requirements](docs/PRD.md): full scope, accuracy plan and open decisions
- [CLAUDE.md](CLAUDE.md): working rules for Claude Code in this repository

## License

No license has been chosen yet.
