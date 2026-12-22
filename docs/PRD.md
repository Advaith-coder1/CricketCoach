# CricketCoach: product requirements

Status: first build complete and experimental. Last updated 2026-12-22. Section 10 shows what is built, and section 9 what has been tested.

Items marked **[assumed]** were filled in while writing this and have not been confirmed by the project owner. They are collected in section 13.

## 1. Summary

CricketCoach is a free public website that analyzes a cricketer's bowling or batting from one camera. The player uploads a video or uses a webcam. The site tracks their body, measures what the footage supports, and returns strengths, the one or two fixes that matter most, a drill for each, and the professional whose style theirs most resembles. Signed-in players can save results, see whether they are improving, and share practice sessions with friends.

The video is analyzed in the player's own browser and is never uploaded.

## 2. Problem and users

A club or junior player usually has a phone and a net, but no coach watching every session and no lab equipment. Their videos show what happened without telling them what to change.

| User | What they need |
|---|---|
| Player practicing in the nets (main user) | Specific feedback on their own action, and proof that it is changing |
| Player with a match recording | Technique feedback from footage they did not set up for analysis |
| Coach or parent | A clear frame and explanation they can discuss with the player |
| Group of teammates | A reason to keep practicing, by seeing each other's sessions |

## 3. Goals and non-goals

**Goals**

1. Analyze pace bowling, spin bowling and batting from a single ordinary camera.
2. Give feedback a player can act on in their next session.
3. Show how certain each number is, and say "can't measure this" when the footage does not support it.
4. Cost nothing to run or use at launch scale.
5. Keep players' videos on their own devices.
6. Name the professional each player moves most like.
7. Help friends keep each other practicing.

**Non-goals**

- Spin rate, true 3D swing, or whether a ball would have hit the stumps. One ordinary camera cannot measure these reliably.
- Judging whether a bowling action is legal.
- Predicting or diagnosing injury.
- Analyzing YouTube links. An embedded player does not let the site read its frames.
- Native phone apps, payments or betting features.
- Private messaging, video sharing, or a feed of strangers chosen by an algorithm.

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

### There is no trained cricket model

The site finds the body with Google's general-purpose tracker. Everything about cricket comes from written rules, each with a source and an evidence grade ([COACHING.md](COACHING.md)). It does not learn from the clips people analyze.

We looked for public data to train on and found none that is both usable and labeled with coaching advice:

| Data | Problem |
|---|---|
| DeepSportradar bowling-release set | Licensed for non-commercial research, with no changed versions allowed. It labels release, not technique |
| CricShot10 | Clips cut from YouTube videos, shared on request. It labels the shot, not whether it was good |
| Kaggle bowling-action sets | License could not be confirmed |

Learning advice would need several hundred clips, filmed from known angles with players' written permission, each marked by at least two qualified coaches with the fault, the frame and how sure they are. A few dozen of those would already let us test the rules, which is the better first step.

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
7. Read the report, including the closest professional. Sign in to save it.
8. Optionally, post the session to friends.

Analysis works without an account; signing in is needed only to save history and use friends and posts. **[assumed]**

## 6. Requirements

"Must" items define the release named in section 10.

### Video input

- **V1 (must):** Accept MP4 and MOV files the browser can decode. If it cannot decode one, say so and explain how to convert it. HEVC support varies by browser.
- **V2 (must):** Use each frame's own timestamp. Never assume a constant frame rate, because phone video often varies.
- **V3 (must):** Handle rotated phone video.
- **V4 (must):** Detect camera movement and cuts. When found, hide speed, line and length, and keep technique feedback.
- **V5 (must):** Handle long recordings by letting the user trim before analysis.
- **V6 (must):** Record from a phone's rear camera or a webcam with a countdown, then analyze the recording.

### Tracking

- **T1 (must):** Track body landmarks with MediaPipe Pose Landmarker, off the main thread, with progress and a cancel button.
- **T2 (must):** Follow the chosen player when others are in frame, and stop with a message if the player is lost.
- **T3 (must):** Exclude low-confidence landmarks from measurements.
- **T5 (must):** Withhold all advice for a ball or shot when the player is too small, hidden, or the tracker may have jumped to someone else. Say why and how to film it better.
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

### Closest professional

Every bowling report names a professional from the first bowling release, and every batting report from the batting release.

- **S1 (must):** Name the closest professional and list the features the two share, such as "both side-on at the crease with a high arm".
- **S2 (must):** Show the strength of the match: strong, partial or loose. If too few features are visible in the footage, say so instead of naming someone.
- **S3 (must):** State beside every match that it describes movement, not ability.
- **S4 (must):** Compare pace bowlers with pace bowlers, spinners with spinners, and batters with batters. Mirror left-handers so handedness does not limit the match, and say when that was done.
- **S5 (must):** Include women and men, and left- and right-handers, in each group.
- **S6 (must):** Use names only. No photos, video, team logos or signatures. State that the professionals are not affiliated with the site and have not endorsed it.
- **S7 (must):** Record the source, date and reviewers for every professional's profile, and remove a professional on request.
- **S8 (later):** Compare measured angles and timing, using clips we have permission to analyze.

**How each professional is profiled**

There is no ready-made free dataset we know of, and match footage belongs to broadcasters and boards. So the first version compares visible style, not lab measurements:

1. Define 8 to 10 features a person can see and our tracker can also detect. For bowling: body alignment at the crease, arm height, front-leg shape, trunk lean, head position, run-up length and follow-through. For batting: stance width, bat lift, head position, first movement and front- or back-foot preference.
2. Two people watch each professional in several deliveries or shots from official sources and record each feature separately. They compare answers and settle differences.
3. Save only the feature values, the links watched and the reviewers. Do not download, store or republish the footage.
4. Where a clip carries a license that allows it, or its owner gives permission, run it through our own tracker to check the hand-recorded values.

Watching and noting visible features keeps us from copying footage, but it is not legal clearance. A US appeals court [allowed a fantasy baseball company to use players' names and statistics](https://law.marquette.edu/facultyblog/wp-json/wp/v2/posts/2990) without a license. That case does not settle our use, and rules differ by country, so get advice before earning money from the site.

**What the first build does instead.** Eighteen professionals have draft profiles taken from published written descriptions, with a link for each feature. Most have only one or two features, so most matches are loose, and the report says so. Two are women. Two-person review is still to be done. Until then every match is labeled a draft.

**Candidates for full profiles [assumed]**

| Group | Candidates | Minimum at launch |
|---|---|---|
| Pace | Jasprit Bumrah, James Anderson, Glenn McGrath, Mitchell Starc, Shaheen Afridi, Lasith Malinga, Ellyse Perry, Jhulan Goswami | 8 |
| Spin | Shane Warne, Muttiah Muralitharan, Ravichandran Ashwin, Nathan Lyon, Rashid Khan, Sophie Ecclestone | 6 |
| Batting | Virat Kohli, Steve Smith, Kane Williamson, Joe Root, Babar Azam, Kumar Sangakkara, David Warner, Smriti Mandhana, Meg Lanning, Beth Mooney | 10 |

### Accounts and history

- **H1 (must):** Sign in with Google through Supabase Auth. **[assumed]** Supabase's built-in email sends [2 messages an hour, only to project team members](https://supabase.com/docs/guides/auth/auth-smtp), so public email sign-in would need a separate email service.
- **H2 (must):** Save results only: measurements, advice, closest professional, date and settings. Never save video or frames.
- **H3 (must):** Show progress on each fix across sessions, comparing only sessions filmed from the same view.
- **H4 (must):** Let users delete one session, or their account and all its data, without contacting anyone.

### Friends and practice posts

The idea is a Strava for cricket practice: log a session, share it, and see what friends are working on.

- **F1 (must):** Log a practice session with or without a video: date, length, bowling or batting, balls bowled or faced, and focus.
- **F2 (must):** Add a friend by exact username or invite link. Both people must agree. There is no public directory or suggested strangers.
- **F3 (must):** Saved sessions are private. Posting is a separate choice, and each post goes to friends only by default.
- **F4 (must):** A post contains results only: the practice log and, if the player selects them, strengths, the current fix, progress and closest professional. It never contains video, frames or body landmarks, because those stay on the device. Speed can be included only with its range.
- **F5 (must):** Show a preview of exactly what friends will see before posting. Posts can be edited, hidden or deleted.
- **F6 (must):** Show friends' posts newest first. Friends can give one simple reaction. There are no comments, captions or messages in the first version, which keeps moderation manageable for one person. **[assumed]**
- **F7 (must):** Remove, block and report. Blocking hides both people from each other immediately. Reports go to a named person who checks them. Reportable content is limited to usernames, since posts have no free text.
- **F8 (must):** Never show location, age, or anyone else in the player's footage.
- **F9 (should):** A "public" setting that lets anyone with the link see a post. Off by default and unavailable to under-18s. **[assumed]**
- **F10 (later):** Clubs, shared challenges, comments, and a short skeleton animation. The last would need a change to the rule on storing body landmarks.

## 7. Privacy and safety

- Video and frames stay in the browser. No analytics event may contain them or body landmarks.
- Each user can read and change only their own rows, enforced by database row-level security.
- Accounts are for ages 13 and over. **[assumed]** US children's privacy law ([COPPA](https://www.finnegan.com/en/insights/articles/coppas-amended-rule-is-now-in-full-effect-what-operators-need-to-know.html)) applies to services directed at under-13s or that knowingly collect their data. Younger players can use the site without an account. Get advice before marketing to juniors, and check the rules of other countries before promoting it there.
- **Friends and posts need a stricter age rule than analysis does.** US state laws on minors and social features differ and are changing. A [June 2026 legal summary](https://www.loeb.com/en/insights/publications/2026/06/childrens-online-privacy-2026-state-app-store-design-code-and-social-media-laws) lists states that require a parent's consent for some minors' social accounts, including Tennessee, Ohio and Nebraska, with several laws being challenged in court. We have not established which ones would cover a site this small. The recommendation is to open friends and posts to adults first, and to 13–17s only after legal advice. This is an open decision (section 13).
- The feed is in date order, with no autoplay, recommendations or streak-loss alerts. California limits [personalized feeds and autoplay for under-16s](https://www.commonsensemedia.org/articles/california-just-put-new-limits-on-kids-social-media) from January 1, 2027.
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

**Data saved:** `profiles` (username), `account_age` (18 or over, readable only by its owner), `sessions` (a video result or a practice log: date, discipline, view, advice, clear measurements, speed range), `friendships`, `posts` (a copy of only the fields the player chose), `reactions`, `blocks` and `reports`. Professional profiles are a versioned file in the repository, not user data. Deleting a user removes all of their rows.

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
6. **Closest professional:** two people profile each professional separately and agree on at least 80% of features. Across one player's session, at least 80% of deliveries give the same name. **[assumed]**

### Results so far

These are small checks on private clips, not proof of accuracy.

| Check | Result |
|---|---|
| Bowler followed through release, 7 balls from behind | 7 of 7 |
| Release within one frame of a hand label at 30 fps, tracker run outside the browser | 7 of 7. **The release finder was tuned on these same clips**, so expect worse on new ones |
| Release from other starting frames, in Chrome, 8 runs on 3 of those balls | 7 of 8 within 1.5 frames. The miss was marked as uncertain |
| Right player offered first, 8 clips | 8 of 8, after fixing netting and a tree being mistaken for people |
| Batting shot found at the right moment | 1 of 1 clear shot. Far too few to judge |
| Batter about 80 pixels tall in match highlights | Tracking failed. The site now declines to coach it |
| Side-on bowling, front leg, stride and speed on real video | **Not tested.** No suitable footage |
| Coach review of advice | **Not done** |

### Footage available

Ten private clips: six net-bowling and one match-bowling clip from behind, all hand-held at 30 fps; one indoor batting clip; one field clip; and one highlights reel with small, distant batters.

**Missing:** side-on bowling, confirmed spin bowling, anything at 60 fps or higher, clear full-size batting, and any delivery with a known speed.

## 10. Release plan

| Stage | Contents | State |
|---|---|---|
| 1. Bowling | V1 to V5, T1 to T5, B1 to B4, C1 to C5, S1 to S4, S6, S7 | Built. Front-foot landing, stride and speed are untested on real side-on video |
| 2. Batting | A1, A2, named batters | Built. Barely tested |
| 3. Recording | V6 | Built. Tested with a simulated camera in Chrome, not yet on a real phone |
| 4. Accounts and history | H1 to H4 | Built, with access rules tested. Waiting for Google sign-in to be turned on |
| 5. Friends and posts | F1 to F8 | Built for adults. Needs sign-in, and a named person to read reports |
| 6. Proof | Section 9 checks on new footage, coach review, S5 | Next |
| 7. Later | B5, B6, A3, S8, F9, F10 | Planned separately. The database already supports F9, but the site does not offer it |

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
| A named match looks random or flattering | Show the shared features and match strength; test that it is stable across a session |
| A professional or board objects to the use of a name | Names only, no images or logos, clear "not endorsed" notice, remove on request |
| Friends feature is misused or exposes a young player | Mutual friends only, no free text, block and report, adults first |
| The feed is empty at launch | Logs are useful alone; invite links bring in teammates |
| Advice is wrong for a particular player | Sourced rules, coach review, at most two fixes |
| Slow phones | Offer the smaller model; allow trimming |
| Existing apps already do speed and technique | Compete on clear coaching, honesty about certainty, privacy and price |

## 13. Decisions to confirm

**Confirmed by the owner:** bowling and batting; pace and spin from the start; upload and webcam; net and match footage; named professionals from launch (replaces the earlier choice of style types first); friends and shared practice sessions; public with accounts; free; Supabase and Vercel.

**Assumed, please correct if wrong:**

1. Anyone can analyze without signing in.
2. Google is the only sign-in method at launch.
3. Accounts are limited to ages 13 and over.
4. The app is React, Vite and TypeScript.
5. The numeric targets in sections 9 and 11.
6. Posts carry results only, with no captions or comments at first.
7. The candidate professionals in section 6.

**Needs a decision:** whether friends and posts stay adults-only (how it is built, and recommended) or open to everyone 13 and over after legal advice.

**Still open:** the handedness of the player in each test clip, whether a radar gun is available, and who the reviewing coach will be.
