# CLAUDE.md

CricketCoach is a free website that analyzes cricket bowling and batting from one camera, in the browser, names the professional each player moves most like, and lets friends share practice sessions. Read `docs/PRD.md` before starting a feature; requirement IDs such as B4 refer to it.

## Current state

The first build works: uploads, phone recording, tracking, reports, and the code for accounts, history and friends. Google sign-in is not turned on in Supabase yet, so the account pages say sign-in is not open. Batting and side-on bowling have barely been tested on real footage. PRD section 9 has the results so far.

| Command | Use |
|---|---|
| `npm install`, `npm run dev` | Set up and run locally |
| `npm run typecheck`, `npm test` | Check before every commit |
| `npm run build` | What Vercel runs |
| `npm run docs` | Rewrite `docs/COACHING.md` after changing rules, sources or professionals |

Vercel deploys every push to `main` to the live site. Work on a branch, and check the live site after merging.

## Rules that must not be broken

1. **Video never leaves the browser.** No uploading, logging or storing of video, frames or thumbnails. Body landmarks are not sent to analytics or saved to the database. This includes posts to friends.
2. **Never invent a measurement.** If the footage does not support a value, return a "not measurable" result with the reason. Do not fall back to a default or typical number.
3. **Every measurement carries a range and a confidence.** The interface shows both.
4. **No joint angles in degrees in the interface** until the check in PRD section 9 passes. Show bands instead.
5. **Do not claim** spin rate, 3D swing, action legality, or injury risk. Say "visible sideways movement", not "swing".
6. **Stay free.** Do not add a paid service, a server that processes video, or a dependency whose license bars public use. Ask the project owner first if one seems necessary.
7. **Test clips are private.** They show other people. Never commit them or use them in screenshots. Keep them in `test-clips/`, which must be in `.gitignore`.
8. **Nothing is shared by default.** Saved sessions are private, posting is a separate action, and a post's default audience is friends.

## Stack

TypeScript (strict), React, Vite, `@mediapipe/tasks-vision`, `mediabunny` (reads frames with their timestamps), Supabase, Vercel, Vitest. Use npm. Imports include the `.ts` or `.tsx` ending, so scripts can run source files directly with Node.

## Layout

```
src/
  tracking/    worker that decodes video and runs MediaPipe, player following, camera movement
  analysis/    key moments, measurements, tracking quality, speed (no browser APIs)
  coaching/    rules, sources, choosing advice, matching (no browser APIs)
  pros/        professional profiles as data, with sources
  data/        Supabase client, account state and queries
  ui/          pages and components
supabase/migrations/
tests/
```

`analysis/`, `coaching/` and `pros/` must not import React, the DOM or Supabase. This is what lets them be tested from recorded landmarks.

## Lessons from real footage

- **Follow the player with a zoomed crop.** On whole frames the tracker finds a distant bowler about half the time.
- **Refuse bad tracking.** With a player about 80 pixels tall, the tracker jumped to other people and the coach gave confident, wrong advice. `analysis/quality.ts` now withholds everything in that case. Do not loosen it without testing on small players.
- **A moving camera fakes footwork.** Anything that compares positions across time is withheld when the camera moves. The list is in `analysis/session.ts`.
- **Netting and trees look like people once.** `findPlayers` takes a second look before offering anyone.
- **Release confidence carries through.** If release is a guess, every reading becomes low confidence.
- **Use the "full" model.** On our clips, "lite" and "heavy" each found release in 5 of 7, and "full" in 7 of 7.
- **From behind, front-foot landing cannot be found reliably.** It is only looked for from side-on.

## Domain details that are easy to get wrong

- **Time comes from frame timestamps**, never from frame number divided by frame rate. Phone video has a variable frame rate, and slow-motion files may be stretched.
- **Speed is an average** over a known distance, not release speed. Compute its range from timing and distance error together.
- **Pitch distances:** 20.12 m between the two sets of stumps, 17.68 m between popping creases. Junior pitches are shorter, so ask; do not assume.
- **Left and right** depend on handedness. A right-arm bowler's front leg is the left leg. Express rules as front/back and bowling arm/other arm, and test both hands.
- **Camera view changes what is valid.** Front-leg shape needs side-on; line needs behind. Check the view before calculating.
- **MediaPipe image landmarks** are scaled separately by width and height. Convert to pixels before computing any angle or distance.
- **Sound arrives late.** Over 20 m the delay is about 0.06 seconds, nearly 2 frames at 30 fps. Correct for it if you use audio to time contact.

## Coaching rules

Each rule is data: an ID, discipline, required view, input measurement, threshold, explanation, drill, and source. A rule without a source or coach review is labeled "common coaching advice". Do not write a rule that promises a straighter front knee will add pace; the evidence conflicts (PRD section 6).

## Closest professional

- Read "Closest professional" in PRD section 6 first.
- Profiles are data: name, group, handedness, feature values, source links, date and both reviewers. **Never fill in a profile from memory or guess a feature.** A profile without two reviewers is a draft, and the report must say so.
- Do not download or commit footage or photos of professionals, or use team logos.
- Match only on features visible in the user's footage. Show the shared features and match strength. If too few are visible, return "not enough visible" with no name.
- Every match says it describes movement, not ability.

## Friends and posts

- Friends is open to adults only. The setting is `friends_open_to` in `private.settings`. Do not change it without the decision in PRD section 13.
- Posts are made only by the `share_session` database function, which copies the chosen fields. Clients cannot insert posts.
- A post stores a copy of only the fields the player chose. Never join from a post to the full session when showing it to someone else.
- Enforce friendship, blocks and audience in row-level security, not only in the interface.
- Test reading a post as a friend, a non-friend, a blocked user, a removed friend and a signed-out visitor.
- Keep the feed newest first. No recommendations, autoplay, free text or messaging without a change to the PRD.

## Supabase

- Schema changes go through files in `supabase/migrations/`.
- Every table has row-level security on, with a test that one user cannot read another's rows.
- Only the publishable key may appear in browser code. The secret key never goes in the repo or in any `VITE_` variable, because Vite exposes those to visitors.
- The site must still analyze video when Supabase is unreachable. Free projects pause after a week without activity.

## Testing

- Use synthetic landmarks with known answers for calculations, for both left- and right-handed players.
- Include failure cases: player lost, moving camera, wrong view, too few frames.
- A passing unit test shows the arithmetic is right, not that the site is accurate. Accuracy claims come only from PRD section 9.

## Writing in the interface

Plain words a 14-year-old player would understand. Lead with at most two fixes. Be specific and encouraging, and never compare a player's ability with a professional's.
