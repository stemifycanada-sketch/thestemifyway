# Stemify Play: platform blueprint

Version 0.3, written 22 Nov 2026, revised 2 Dec 2026 after the code moved onto the family portal and grew to Grades 1 to 12 with science. Owner: Raghav. This is the working plan for turning stemify.ca into a product: parents sign in and see their child's progress, children practise through games, and tutors and parents can create and assign quizzes. Update this doc when a decision changes.

## 1. Decisions so far

| Decision | Choice | Decided |
|---|---|---|
| Backend | The family portal's own backend: Express + PostgreSQL in `stemifycanada-sketch/thestemifyway` (branch `feature/family-portal`). The question engine is TypeScript shared by app and server. This replaces the NestJS idea of 22 Nov. | Raghav, 2 Dec 2026 ("rebuild the same" on the portal) |
| Grades and subjects | Grades 1 to 12, math and science. A student sees their own grade's work. Began as Grades 4-6 math (22 Nov); widened after a Grade 11 student was shown Grade 5 questions. | Raghav, 2 Dec 2026 |
| Curriculum for grade placement | Ontario. | Claude's default (Raghav is in Ontario), not confirmed |
| Launch access | Open sign-up, free beta. Paid plans come after the beta. | Raghav, 22 Nov 2026 |
| Code access | GitHub. Repo is public, so Claude can read it. Not linked for pushing as of 2 Dec 2026, so work is handed over as patch files. | Raghav, 22 Nov 2026 |
| Quizzes | Add Wayground-style quiz creation and play | Raghav, 22 Nov 2026 |
| Who creates quizzes | Assumed: Stemify tutors and parents. Not confirmed. | Open |
| App form | Installable web app (PWA) first. Store apps later by wrapping the same code. | Claude's default, not confirmed |
| Launch region | Canada only for the beta, to keep privacy obligations to Canadian law. | Claude's default, not confirmed |

## 2. What exists on stemify.ca today

Found by inspecting the live site on 22 Nov 2026. The repo read on 2 Dec 2026 (`thestemifyway`) is a different project: a standalone page plus the family portal. The stemify.ca homepage code has not been seen.

- A marketing site for 1:1 and live-class tutoring, K-12. Two routes: `/` and `/programs`. Call to action: book a free assessment.
- Built with React and Vite as a single-page app. Hosted on Hostinger (response headers show hCDN and hPanel). No backend, no sign-in, no forms on the home page, no third-party scripts.
- Brand tokens in the site's CSS: ink `#191918`, paper `#faf9f6`, orange `#fd4304`, orange-dark `#ac390b`, blue `#4267ac`, green `#47745e`, purple `#766397`, line `#deded6`, muted `#62625d`, hero peach `#fde0c8`. Display font Space Grotesk, body font Inter.
- The Programs page already holds a K-8 math curriculum map: 5 learning areas, 24 topics, 2,985 learning steps, with draft grade placement and a province picker. This is the content backbone for the practice platform.
- The home page shows an "illustrative preview" of a parent app: chat with the tutor, a learning plan, progress tracking, scheduling. The product below is the real version of that, starting with progress.

## 3. What is built (2 Dec 2026)

Delivered as three patches, applied in order on top of `feature/family-portal` (commit `00010cd`): `stemify-play-portal.patch` (practice on the portal), `stemify-play-grades.patch` (Grades 1 to 12 and science) and `stemify-play-fun.patch` (a more playful missions screen, asked for by Raghav on 2 Dec 2026). Not pushed. Raghav had the first one running on his Mac on 2 Dec 2026, so `npm ci` and the Vite build work there.

| Piece | What it is | Evidence |
|---|---|---|
| `packages/engine` | Zero-dependency TypeScript: question generators, marking, worked solutions, mastery, rewards, round logic. 86 skills, 3 levels each: 49 math and 37 science, at least 3 of each in every grade from 1 to 12. Grades 4-6 math is the deepest (22 skills); the rest is a starter set. | 52 tests pass. Every answer key is re-derived independently from what the student sees, 400 seeds per level. Science questions are checked against their fact tables. |
| `server/play.mjs` + `server/migrations/003_play.sql` | Practice API under `/api/play` on the portal's Express app, using portal sessions, the `students` table and five new tables (`play_enrolments`, `play_progress`, `play_rounds`, `play_answers`, `play_days`). | 13 tests pass alongside the portal's 50, on one connection and on a pool with real row locks. |
| `play` | React app at `/play`: sign-in with portal accounts, missions for the student's grade laid out as a trail of stones, a Math and Science switch and a grade chooser, rounds (6 input types), results, progress page. Sparky the mascot reacts to answers and can be dressed in looks that unlock by level (kept on the device). Stemify brand. | Browser play-through as a Grade 5 student, a Grade 11 student (math and science), a parent and staff, with the page's content security policy enforced. |

How it was checked: package installs were off in Claude's workspace, so the portal ran on stand-ins for Express, the database driver and the test helper, backed by a real PostgreSQL 16. The portal's own 50 backend tests pass on those stand-ins. **Not run by Claude:** `npm ci`, `tsc -b`, the Vite build, ESLint, and PGlite itself. The first patch did install, build and run on Raghav's Mac. The second patch has not been run there yet, and ESLint and CI have not run on either. `play` and `packages` are excluded from ESLint for now.

Roles: a student plays and sees their own progress; a parent turns practice on per child (agreement recorded with a policy version), can play on the child's device and reads progress; staff read progress and do not play.

Also in the repo already, from Oct 2026 (not Claude's work in this project): the family portal itself, with verified parent accounts, student logins, classes, Zoom lesson notes, homework and review, a resource library, Wayground links and a quiz-code page at `/join`.

Earlier deliveries, now superseded: `stemify-platform-starter.zip` (22 Nov), the preview artifact https://claude.ai/artifact/KBnBbHo8B5mHfF88ovQAKP (still a fair picture of the play screens), and `stemify-play.patch` (2 Dec, a standalone version with its own accounts and SQLite, built before the portal branch was found).

How content is built:

- **Math** is generated: each skill is a small program that makes endless questions with worked solutions.
- **Science** is mostly table-driven: a table of facts (animals and their groups, cell parts and their jobs) becomes three levels of questions, and formula skills (density, Ohm's law, F = ma) make number questions. Adding a science skill is mostly adding a table. Topics follow the Ontario curriculum.
- **Not yet reviewed by a teacher.** Math answers are machine-checked. Science facts were written and read through by Claude; a subject teacher should review them before families rely on them.
- Grade tags are provisional until skills are keyed to the curriculum data. The full list by grade is in `docs/stemify-play/README.md` in the repo.

## 4. Product scope

**Beta (version 1)**
- Portal accounts. A parent signs in with email and password and adds children in the portal. A child can have their own username and password, made by the parent, or play on the parent's sign-in.
- Missions and practice rounds in math and science for Grades 1 to 12, at the student's own grade, with instant feedback, worked solutions after a miss, second chances, sparks, stars, day streaks and a daily goal.
- Mastery per skill with spaced reviews.
- Parent dashboard: skills mastered and in progress, accuracy, practice time, weekly activity, skills that need a hand, reviews due, recent rounds.
- Installable on phones and tablets (PWA).
- Self-serve data export and deletion.

**Next**
- Quizzes: builder, assign, play, reports, then live games (section 9).
- A short diagnostic that places a child on the curriculum map, feeding a learning plan.
- Depth. Every grade outside 4-6 math has only a starter set (3 or 4 skills per subject). Fill each grade out toward the full course, generated from the curriculum map.
- Pictures and diagrams for science questions, which are text-only today.
- Language and Coding content.

**Later**
- Tutor tools: chat, scheduling, learning-plan notes (the features previewed on the home page).
- Paid plans (Stripe). French. App Store and Play Store builds.

## 5. Why this beats IXL on the things families complain about

IXL's own guide says that near the top of a skill a right answer adds 1-2 points while a wrong one costs 3-8, and a child may need as many as 10 right in a row to finish. Reviews describe that as punishing. Our rules, as implemented in the engine:

- A miss is cheap. Mastery uses a running estimate (Bayesian knowledge tracing). One miss is typically recovered by the next one or two right answers.
- Nothing already earned is lost. Mastery never drops below a cleared level and stars are never taken away.
- A miss teaches. The child sees a worked solution with a picture, then gets a similar question two questions later.
- Two misses in a row at a higher level bring one easier warm-up question.
- "Mastered" has to stick. A mastered skill returns for 4 questions after 2, 7, 21 and 60 days. Two good reviews lock it in; a poor one re-opens the top level.
- Rewards follow learning, not screen time. Sparks come only from answering. After the daily goal the app says it is a good place to stop.

Numbers: prior 0.30, carry-over 0.40, learn 0.15, slip 0.15; a level clears at 0.95 with at least 4 graded answers; rounds are 8 questions, reviews 4; sparks are 10 x level, +2 per answer in a row up to +10, 5 for a second chance, +20 for finishing, +30 for a perfect round.

## 6. Architecture

```
thestemifyway (one repo, one Express server, one Vite build)
  src/                the site and the family portal (/portal, /join)
  play/               Stemify Play, a second page in the same build (/play)
  packages/engine     shared by play/ and the server
  server/             portal API; play.mjs adds /api/play
  server/migrations   plain SQL, applied in order at start-up
```

- **One engine, two places.** The server issues a round (skill, seed, length). The device generates each question from the seed and marks instantly. Each answer is sent to the API, which re-creates the same question from its stored round, marks it again and stores it. Mastery and sparks come from the server's copy. A question id that does not match means the device's app is out of date.
- **Accounts and access.** Portal sessions (httpOnly cookie, CSRF token, origin check). Access to a student follows the portal's rule: staff see all, a parent sees their own children, a student sees themself. Passwords are hashed with scrypt by the portal.
- **Database.** PostgreSQL in production (`DATABASE_URL`), PGlite in `.data/` locally. The row-level-security design from 22 Nov is not used; access is enforced in the queries, as in the rest of the portal.
- **Engine on the server.** The engine is TypeScript that Node runs directly (22.18 or newer). It loads on first use, so the rest of the portal still starts on an older Node.
- **Hosting.** Not decided. The repo has a Render server and a GitHub Pages workflow for the static site. On a static host the practice page runs as a browser-only preview.
- **Quality bar.** `portal-checks.yml` runs lint, build, backend tests and engine tests on every pull request.

## 7. API surface

Portal (already there): `/api/session`, `/api/auth/*`, `/api/dashboard`, `/api/students`, `/api/classes`, `/api/learning/*`.

Practice (new):

| Call | Who |
|---|---|
| `GET /api/play/status` | anyone |
| `GET /api/play/students` | any signed-in role |
| `POST /api/play/students/:id/enable` | parent |
| `GET /api/play/students/:id/home` | any signed-in role, within their students |
| `POST /api/play/rounds`, `/rounds/:id/answers`, `/rounds/:id/finish` | parent, student |

Not built yet: turning practice off with deletion of results, a per-skill parent report beyond the progress page, data export.

## 8. Privacy and safety requirements

Not legal advice. Get a privacy review and a privacy impact assessment before launch.

- **Canada.** The Privacy Commissioner published a Children's Privacy Code on 20 Oct 2026. It is guidance on how PIPEDA applies to children, not binding law, but the Commissioner is expected to refer to it when assessing compliance. Comments are open until 20 Jan 2027, so it may change.
- **Quebec.** Law 25 requires consent from a parent or tutor for children under 14.
- **United States.** COPPA requires verifiable parental consent under 13; the amended rule has applied since 22 Apr 2026. Keeping the beta to Canada avoids this for now.

Design rules that follow, already reflected in the schema and preview:

1. A parent creates the account and each child profile. Practice stays off for a child until the parent agrees, and that agreement is recorded per child with the policy version.
2. Collect the minimum. The portal holds a child's name, grade and time zone; practice adds answers, timings and mastery. No birth date, email or photo for a child.
3. Private by default. No public profiles, no location, no third-party sharing, no advertising, no profiling for marketing.
4. Adaptive difficulty is profiling in the child's interest. Explain it to the child in plain words and cover it in the impact assessment.
5. Tell the child their grown-up can see their progress (the home screen does).
6. No pressure tactics. Streaks and rewards must never be used to get more data or more time. No "you will lose your streak" prompts.
7. Parents can export and delete everything themselves. Not built yet: practice tables cascade when a student is deleted, but there is no button for it.
8. Privacy notice in two versions: one for parents, one a 10-year-old can read. English and French.
9. Leaderboards and live games show nicknames only, and only inside a game a child was invited to. Any feature that lets a child interact with people outside the family needs parental opt-in.

## 9. Quizzes (Wayground-style)

Wayground, formerly Quizizz, lets teachers build quizzes from many question types, run them live or assign them as homework, and read reports. Our version, scoped for Stemify:

- **Create.** A builder for tutors (and parents, if confirmed). Question types on day one are the six the play screen already supports: multiple choice, typed number, fraction, ordering, shading and number line. Each question has a prompt, an optional picture from the existing visual set, an answer, an explanation, points and an optional timer. Drafts, duplicate, reorder, publish. Import from the generated skills ("add 5 questions from Equal fractions") so a quiz can be built in a minute.
- **Assign.** To one child, several children or a tutor's group, with a due date. It appears on the child's home screen.
- **Live game.** A host starts a session and gets a join code. Children join from their own profile, answer at the same time, and see a nickname leaderboard. Needs a WebSocket gateway.
- **Play.** Same round screen, feedback sheets and sparks. A written question is stored in the same format the engine generates, so grading and solutions are reused.
- **Reports.** Per quiz: score per child, time, and the questions most often missed. Results flow into the parent dashboard.
- **Data model additions.** `quizzes`, `quiz_questions`, `quiz_assignments`, `quiz_sessions`, `quiz_attempts`, `quiz_answers`. Staff accounts and homework assignments already exist in the portal and should be reused.
- **What the portal already has.** Staff can attach official Wayground links and embeds as resources, and `/join` takes a quiz code. Wayground scores do not sync. A built-in quiz builder would sit beside that, not replace it.
- **Not in the first version.** A public library, AI-written questions without human review, power-ups, LMS integrations.

## 10. Roadmap

| Phase | Outcome | Status |
|---|---|---|
| 0. Foundations | Engine, playable preview. | Done 22 Nov 2026 |
| 1. Practice on the portal | Portal sign-in, practice API on the portal's database, student, parent and staff flows. | Built 2 Dec 2026, as a patch. Running on Raghav's Mac the same day. |
| 1b. Every grade, and science | Grades 1 to 12 in math and science, missions by the student's grade. | Built 2 Dec 2026, as a second patch. Not yet run on Raghav's Mac. |
| 2. Into the repo properly | Branch pushed, pull request, CI green, `play` and `packages` under ESLint and a TypeScript project. | Needs GitHub linked to Claude, or Raghav pushing |
| 3. Loose ends | Turn practice off with deletion, practice summary inside the portal dashboard, skills keyed to the curriculum map, installable PWA, teacher review of science content, more skills per grade. | Not started |
| 4. Quizzes | Builder, assign, play, reports. Live games after. | Not started. Needs the quiz author decision |
| 5. Beta launch | Privacy notices, impact assessment, export and delete flows, backups, monitoring, hosting in Canada. | Needs hosting and email provider |

## 11. Setup checklist for Raghav

- [x] Apply `stemify-play-portal.patch` on `feature/family-portal` and run it locally (done 2 Dec 2026).
- [ ] Apply `stemify-play-grades.patch` and then `stemify-play-fun.patch` on top of it and restart the portal. Send Claude any error text.
- [ ] Have a teacher read through the science questions, and say which grades or courses need more depth first.
- [ ] Link GitHub in Claude's settings so Claude can push a branch and open a pull request, or push the branch yourself.
- [ ] Allow package installs in Claude's network settings, so Claude can run the real build, lint and tests. The change may only apply to a new chat.
- [ ] Confirm who creates quizzes: tutors only, tutors and parents, or any teacher.
- [ ] Confirm the beta is Canada only.
- [ ] Pick hosting for the server and database, and an email provider.
- [ ] Name a privacy contact for the notice, and have the practice agreement wording reviewed.

## 12. Open questions

- Where does this get hosted, and under which address? The portal's README says the main stemify.ca homepage is maintained in a separate project.
- Where is the K-8 curriculum data (5 areas, 24 topics, 2,985 steps) that the Programs page shows? It is not in this repo.
- Should existing tutoring families be invited first, before open sign-up?
- Product analytics on the parent side only, or none at all for the beta?
- Pricing after the beta.

## Sources

- Children's Privacy Code, news release: https://www.priv.gc.ca/en/opc-news/news-and-announcements/2026/nr-c_261020/
- Children's Privacy Code, summary by Gowling WLG: https://gowlingwlg.com/insights-resources/articles/2026/canada-childrens-privacy-code
- Quebec Law 25 overview (CFIB): https://www.cfib-fcei.ca/en/site/qc-law-25
- COPPA rule amendments, Federal Register: https://www.federalregister.gov/documents/2025/04/22/2025-05904/childrens-online-privacy-protection-rule
- IXL SmartScore guide: https://www.ixl.com/materials/SmartScore_Guide.pdf
- What is Wayground: https://help.wayground.com/support/solutions/articles/158000403991-what-is-wayground-
- Ontario math curriculum strands: https://www.dcp.edu.gov.on.ca/en/curriculum/elementary-mathematics/context/the-strands-in-the-mathematics-curriculum
- Ontario science and technology curriculum (2022), strands and topics: https://www.dcp.edu.gov.on.ca/en/curriculum/science-technology/grades/grade-1/context/strands
