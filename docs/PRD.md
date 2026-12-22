# CricketCoach: product requirements

Status: draft for owner review. Last updated 2026-12-22. Nothing is built yet.

Items marked **[assumed]** were filled in while writing this and have not been confirmed by the project owner. They are collected in section 13.

## 1. Summary

CricketCoach is a free public website that analyzes a cricketer's bowling or batting from one camera. The player uploads a video or uses a webcam. The site tracks their body, measures what the footage supports, and returns strengths, the one or two fixes that matter most, a drill for each, and the playing style they most resemble. Signed-in players can save results and see whether they are improving.

The video is analyzed in the player's own browser and is never uploaded.

## 2. Problem and users

A club or junior player usually has a phone and a net, but no coach watching every session and no lab equipment. Their videos show what happened without telling them what to change.

| User | What they need |
|---|---|
| Player practicing in the nets (main user) | Specific feedback on their own action, and proof that it is changing |
| Player with a match recording | Technique feedback from footage they did not set up for analysis |
| Coach or parent | A clear frame and explanation they can discuss with the player |

## 3. Goals and non-goals

**Goals**

1. Analyze pace bowling, spin bowling and batting from a single ordinary camera.
2. Give feedback a player can act on in their next session.
3. Show how certain each number is, and say "can't measure this" when the footage does not support it.
4. Cost nothing to run or use at launch scale.
5. Keep players' videos on their own devices.

**Non-goals**

- Spin rate, true 3D swing, or whether a ball would have hit the stumps. One ordinary camera cannot measure these reliably.
- Judging whether a bowling action is legal.
- Predicting or diagnosing injury.
- Analyzing YouTube links. An embedded player does not let the site read its frames.
- Native phone apps, payments, social features, or betting features.

"Perfect" analysis was the original ask. It is not achievable from one camera, so the standard here is measured accuracy, honest ranges, and no invented numbers.

## 4. What one camera can support

| Output | Camera position | Support | Condition for showing it |
|---|---|---|---|
| Body position and key moments | Side-on or behind | Yes | Player's whole body visible and large enough |
| Joint angles, such as front knee | Side-on | Approximate | Shown as a band (bent, slightly bent, straight), not a degree value, until validated |
| Ball speed | Side-on preferred | Estimate | Still camera, known distance, start and end of flight both visible |
| Line and length | Behind the bowler | Estimate | Still camera, pitch marked by the user, bounce visible |
| Sideways movement | Behind the bowler | Rough | Labeled "visible sideways movement", never "swing" in degrees |
| Spin flight and body action | Side-on or behind | Partial | Describes action and flight path only |
| Batting stance, head, footwork | Side-on or front-on | Yes | Feet and head visible |
| Bat path and shot type | Side-on or front-on | Later | Needs labeled training data; a fast bat blurs |

### Why joint angles start as bands

In a [2025 comparison with a 16-camera lab system](https://www.frontiersin.org/articles/10.3389/fspor.2025.1712332/full), MediaPipe's knee angles were off by an average of about 23 to 37 degrees. That study had one participant and general movements, not cricket, so it does not tell us our error. It is enough reason not to print "your knee was at 163°" before we have measured our own.

### How precise speed can be

Speed is known distance divided by flight time, so it is an average, not a release speed. For a 100 km/h ball over 17.7 m, flight lasts about 0.64 seconds:

| Frame rate | Frames in flight | Error from being one frame out |
|---|---|---|
| 30 fps | about 19 | about 5% |
| 60 fps | about 38 | about 2.6% |
| 120 fps | about 76 | about 1.3% |

Errors in the distance and camera angle add to this. Speed is always shown as a range.

## 5. User journey

1. Choose bowling (pace or spin) or batting, and left- or right-handed.
2. Upload a video or open the webcam. A filming guide shows where to put the camera.
3. The site checks the footage and says what it can and cannot measure before analysis begins.
4. If several people are visible, tap the player to analyze.
5. The site finds each delivery or shot. The user can correct the key moments.
6. For speed, line or length, the user marks known points on the pitch.
7. Read the report. Sign in to save it.

Analysis works without an account; signing in is needed only to save history. **[assumed]**

## 6. Requirements

"Must" items define the release named in section 10.

### Video input

- **V1 (must):** Accept MP4 and MOV files the browser can decode. If it cannot decode one, say so and explain how to convert it. HEVC support varies by browser.
- **V2 (must):** Use each frame's own timestamp. Never assume a constant frame rate, because phone video often varies.
- **V3 (must):** Handle rotated phone video.
- **V4 (must):** Detect camera movement and cuts. When found, hide speed, line and length, and keep technique feedback.
- **V5 (must):** Handle long recordings by letting the user trim before analysis.
- **V6 (must, webcam release):** Record from a webcam with a countdown, then analyze the recording.

### Tracking

- **T1 (must):** Track body landmarks with MediaPipe Pose Landmarker, off the main thread, with progress and a cancel button.
- **T2 (must):** Follow the chosen player when others are in frame, and stop with a message if the player is lost.
- **T3 (must):** Exclude low-confidence landmarks from measurements.
- **T4 (must):** Let the user move the detected release, front-foot landing, bounce, or contact frame. Results update immediately.

### Bowling

- **B1 (must):** Identify front-foot landing and release for each delivery.
- **B2 (must):** Report front-leg shape, head position at release, trunk lean, release height relative to the body, and stride relative to the body, where the view allows.
- **B3 (must):** Compare deliveries in a session and report how repeatable the action is.
- **B4 (must):** Estimate speed when section 4's conditions hold. Ball position may be marked by hand in the first release.
- **B5 (should):** Estimate line and length from the behind view, using the marked pitch.
- **B6 (should):** Track the ball automatically and show visible sideways movement.

### Batting

- **A1 (must, batting release):** Report stance width and balance, head position at contact, front- or back-foot movement, and weight transfer.
- **A2 (must, batting release):** Find individual shots in a longer session.
- **A3 (later):** Bat path and shot type.

### Coaching

- **C1 (must):** Every piece of advice shows the frame, what was measured, why it matters, one drill, and the confidence.
- **C2 (must):** Show strengths as well as weaknesses.
- **C3 (must):** Lead with at most two fixes. Everything else sits behind "more detail".
- **C4 (must):** Advice comes from written rules, each with a source or a named coach's review. A rule with neither is labeled "common coaching advice".
- **C5 (must):** Tell a player with pain to stop and see a medical professional.

C4 matters because the evidence is mixed. A [study of 20 elite men](https://dspace.lboro.ac.uk/2134/12151) linked a straighter front knee to faster bowling. A [study of 18 junior bowlers](https://pmc.ncbi.nlm.nih.gov/articles/PMC12899921/) found front knee angle had only a small, non-significant effect, with run-up speed the strongest predictor. The site should not tell a junior that straightening their knee will add pace.

### Style comparison

- **S1 (must):** Match the player to a style type, such as "side-on fast bowler" or "front-foot driver", and show which features drove the match.
- **S2 (must):** Say "no clear match" when none is close.
- **S3 (later):** Name the closest professional. This needs measurements of each player from clips we are allowed to use, filmed at comparable angles.
- **S4 (must):** State that a match describes movement, not ability.

### Accounts and history

- **H1 (must):** Sign in with Google through Supabase Auth. **[assumed]** Supabase's built-in email sends [2 messages an hour, only to project team members](https://supabase.com/docs/guides/auth/auth-smtp), so public email sign-in would need a separate email service.
- **H2 (must):** Save results only: measurements, advice, style match, date and settings. Never save video or frames.
- **H3 (must):** Show progress on each fix across sessions, comparing only sessions filmed from the same view.
- **H4 (must):** Let users delete one session, or their account and all its data, without contacting anyone.

## 7. Privacy and safety

- Video and frames stay in the browser. No analytics event may contain them or body landmarks.
- Each user can read and change only their own rows, enforced by database row-level security.
- Accounts are for ages 13 and over at launch. **[assumed]** US children's privacy law ([COPPA](https://www.finnegan.com/en/insights/articles/coppas-amended-rule-is-now-in-full-effect-what-operators-need-to-know.html)) applies to services directed at under-13s or that knowingly collect their data. Younger players can use the site without an account. Get advice before marketing to juniors, and check the rules of other countries before promoting it there.
- Publish a plain-language privacy page before accounts go live.
- The existing test clips show other people. They must not be committed, published or used in screenshots without permission.

## 8. Technical approach

| Part | Choice | Why |
|---|---|---|
| App | TypeScript, React and Vite, built as a static site **[assumed]** | No server is needed for analysis |
| Body tracking | MediaPipe Pose Landmarker (`@mediapipe/tasks-vision`) | Free, runs in the browser, 33 body landmarks |
| Processing | Web Worker | Google's guide notes that detection [blocks the page](https://developers.google.com/edge/mediapipe/solutions/vision/pose_landmarker/web_js) otherwise |
| Accounts and data | Supabase | Chosen by the owner |
| Hosting | Vercel | Chosen by the owner |

**Flow:** video → timestamped frames → landmarks → key moments → measurements with confidence → rules → report. Every stage after landmarks is plain code with no browser dependency, so it can be tested with recorded landmark data.

**Data saved:** `profiles` (user, handedness, role), `sessions` (date, discipline, camera view, frame rate, app version), `deliveries` (session, key-moment times, measurements with ranges and confidence), and `findings` (session, rule, result, confidence). Deleting a user removes all of their rows.

### Staying free

| Service | Free allowance | What it means here |
|---|---|---|
| [Vercel Hobby](https://vercel.com/docs/plans/hobby) | 100 GB transfer a month | Roughly 7,000 first-time visits, at about 13 MB each for the tracker and "full" model |
| [Supabase Free](https://supabase.com/pricing) | 50,000 monthly users, 500 MB database, 2 active projects | Plenty for results without video |

- Vercel's free plan is for [personal or non-commercial use](https://vercel.com/legal/terms). Charging money would mean a paid plan or another host.
- Supabase pauses free projects after a week of inactivity. The site must still analyze video when the database is unavailable.

## 9. Measuring accuracy

No accuracy claim appears on the site until it comes from this process.

1. **Key moments:** label landing, release and contact by hand on clips not used for tuning. Target: within 1 frame at 30 fps on 80% of deliveries. **[assumed]**
2. **Speed:** compare with a radar gun or another trusted reference. Target: the true value falls inside the displayed range at least 90% of the time. **[assumed]**
3. **Angles:** compare with angles drawn by hand on side-on frames. This checks against human judgment, not lab truth. Show degrees only if the typical error is under 10 degrees. **[assumed]**
4. **Repeatability:** the same clip gives the same result every time.
5. **Advice:** a qualified coach reviews reports on at least 20 clips and marks each finding right, wrong or unclear.

### Footage available now

Nine private test clips are available outside the repository. Two longer indoor batting clips still need to be added.

| Clips | Content | Useful for |
|---|---|---|
| Net set (6 clips) | Net bowling from behind, 30 fps, no sound | Line, comparing deliveries, small-player tracking |
| Outdoor clip | Outdoor bowling from behind, 30 fps | Pitch marking, release |
| Indoor clip | Indoor batting; someone crosses in front | Stance, losing and recovering the player |
| Field clip | Several people, moving camera, 848×478 | Player selection, refusing speed |

**Missing:** side-on bowling, spin bowling confirmed as such, anything at 60 fps or higher, and any delivery with a known speed. These block sign-off on speed and front-leg feedback, but not the start of building.

## 10. Release plan

| Release | Contents | Done when |
|---|---|---|
| 0. Tracking proof | Body tracking runs on the existing clips | The bowler is tracked through release on at least 5 of the 7 behind-view clips, or we know why not |
| 1. Bowling from uploads | V1–V5, T1–T4, B1–B4, C1–C5, S1, S2, S4 | Key-moment target met; speed and angles labeled "experimental" if side-on footage is still missing |
| 2. Accounts and history | H1–H4, privacy page | One user cannot read another's data, shown by an automated test; deletion works |
| 3. Webcam | V6 | Works on current Chrome, Edge and Safari |
| 4. Batting | A1, A2, batting styles | Coach review complete on batting clips |
| 5. Later | B5, B6, A3, S3 | Planned separately |

Release 0 comes first because the bowler is small in the net clips. If tracking fails there, the filming guide and the product's promises have to change.

## 11. Success measures

- At least 70% of started analyses reach a report. **[assumed]**
- At least 80% of coach-reviewed findings are marked right. **[assumed]**
- A 10-second clip is analyzed in under 60 seconds on a mid-range laptop. **[assumed]**
- Monthly running cost: $0.

## 12. Risks

| Risk | Response |
|---|---|
| Tracking is too weak on small or blurred players | Release 0 tests this first; crop to the player before tracking |
| Users trust rough numbers too much | Ranges, confidence labels, and no degrees until validated |
| Advice is wrong for a particular player | Sourced rules, coach review, at most two fixes |
| Slow phones | Offer the smaller model; allow trimming |
| Existing apps already do speed and technique | Compete on clear coaching, honesty about certainty, privacy and price |

## 13. Decisions to confirm

**Confirmed by the owner:** bowling and batting; pace and spin from the start; upload and webcam; net and match footage; style types before named pros; public with accounts; free; Supabase and Vercel.

**Assumed, please correct if wrong:**

1. Anyone can analyze without signing in.
2. Google is the only sign-in method at launch.
3. Accounts are limited to ages 13 and over.
4. The app is React, Vite and TypeScript.
5. The numeric targets in sections 9 and 11.

**Still open:** the handedness of the player in each test clip, whether a radar gun is available, and who the reviewing coach will be.
