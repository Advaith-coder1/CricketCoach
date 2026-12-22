# CLAUDE.md

CricketCoach is a free website that analyzes cricket bowling and batting from one camera, in the browser, names the professional each player moves most like, and lets friends share practice sessions. Read `docs/PRD.md` before starting a feature; requirement IDs such as B4 refer to it.

## Current state

Planning. The only page is `index.html`, a placeholder that keeps the live site up. There is no application code yet, so there are no commands to run. When you scaffold the app, replace this section with the real install, dev, test, type-check and build commands.

Vercel deploys every push to `main` to the live site. Work on a branch, and check the live site after merging. Replace the placeholder only with a page that works.

## Rules that must not be broken

1. **Video never leaves the browser.** No uploading, logging or storing of video, frames or thumbnails. Body landmarks are not sent to analytics or saved to the database. This includes posts to friends.
2. **Never invent a measurement.** If the footage does not support a value, return a "not measurable" result with the reason. Do not fall back to a default or typical number.
3. **Every measurement carries a range and a confidence.** The interface shows both.
4. **No joint angles in degrees in the interface** until the check in PRD section 9 passes. Show bands instead.
5. **Do not claim** spin rate, 3D swing, action legality, or injury risk. Say "visible sideways movement", not "swing".
6. **Stay free.** Do not add a paid service, a server that processes video, or a dependency whose license bars public use. Ask the project owner first if one seems necessary.
7. **Test clips are private.** They show other people. Never commit them or use them in screenshots. Keep them in `test-clips/`, which must be in `.gitignore`.
8. **Nothing is shared by default.** Saved sessions are private, posting is a separate action, and a post's default audience is friends.

## Planned stack

TypeScript (strict), React, Vite, `@mediapipe/tasks-vision`, Supabase (sign-in and saved results), Vercel (static hosting), Vitest. Use npm.

## Planned layout

```
src/
  video/       decoding, timestamps, rotation, camera-movement checks
  tracking/    MediaPipe worker, player selection
  analysis/    key moments, measurements, repeatability (no browser APIs)
  coaching/    rules, drills, matching (no browser APIs)
  pros/        professional profiles as data, with sources
  social/      practice logs, friends, posts
  data/        Supabase client and queries
  ui/          pages and components
supabase/migrations/
docs/PRD.md
```

`analysis/`, `coaching/` and `pros/` must not import React, the DOM or Supabase. This is what lets them be tested from recorded landmarks.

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
- Profiles are data: name, group, handedness, feature values, source links, date and both reviewers. **Never fill in a profile from memory or guess a feature.** A professional without two reviewers stays out of the live list.
- Do not download or commit footage or photos of professionals, or use team logos.
- Match only on features visible in the user's footage. Show the shared features and match strength. If too few are visible, return "not enough visible" with no name.
- Every match says it describes movement, not ability.

## Friends and posts

- Do not open these features to users until the age rule in PRD section 13 is decided.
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
