# Stemify Play

Math and science practice missions for Grades 1 to 12, built into the family portal. A student signs in and plays missions for their own grade. A parent or the teaching team sees what has been practised and mastered. It uses the portal's own accounts, students and database; there is nothing separate to set up.

| Folder | What it is |
|---|---|
| `packages/engine` | Questions, marking, worked solutions, mastery and rewards. Plain TypeScript with no dependencies. The browser and the server run the same code. |
| `server/play.mjs` | The practice API, mounted on the portal's Express app under `/api/play`. |
| `server/migrations/003_play.sql` | Five tables for practice. Applied automatically when the server starts. |
| `play` | The app. A second page in the same Vite build, served at `/play`. |
| `tests/backend/play.test.mjs` | API tests, run by `npm run test:backend` with the portal's other tests. |

## Try it on your computer

Use Node 22.18 or newer. From the project folder:

```sh
npm ci --include=dev
node scripts/seed-demo.mjs --local-demo
LOCAL_DATA_DIR=.data/demo-postgres npm run dev:portal
```

Open http://127.0.0.1:4504/play and sign in as the demo student: `demo-learner`, password `Stemify-demo-only-2026!`. The demo parent (`parent@example.test`) and teacher (`teacher@example.test`) use the same password. Use the `127.0.0.1` address exactly; the portal refuses sign-ins sent from `localhost`.

The second command creates a separate demo database with made-up accounts. If it says the demo database already exists, skip it; in that older demo database, sign in as the demo parent first and turn practice on.

To use your own local portal data instead, run `npm run build` and start the portal the way you normally do (`scripts/start-local.command`). Back up first with `scripts/backup-local.mjs`: starting this version adds the practice tables to that database.

## What there is to practise

86 skills, each with 3 levels. A student sees the missions for the grade on their portal record, with a Math and Science switch. Another grade can be opened from the missions screen, for catching up or reaching ahead, and that choice is remembered for that student on that device.

| Grades | Math | Science |
|---|---|---|
| 1 to 3 | 3 skills per grade: adding and subtracting, counting, place value, coins, equal groups, fractions of a number | 3 per grade |
| 4 to 6 | 22 skills, the deepest part: multiplication and division, fractions, decimals, percent, ratios, equations, measurement, data, probability, money | 3 per grade |
| 7 and 8 | 3 per grade: integers, percent problems, equations, powers and roots, the Pythagorean theorem | 3 per grade |
| 9 and 10 | 3 per grade: slope and lines, simplifying, exponent laws, expanding and factoring, quadratics, trigonometry | 3 per grade |
| 11 and 12 | 3 per grade: function notation, sequences and series, rational exponents, logarithms, derivatives, counting methods | 4 and 3: biology, chemistry and physics |

Science topics follow the Ontario curriculum: Science and Technology (2022) for Grades 1 to 8, the science courses for Grades 9 and 10, and Biology, Chemistry and Physics for Grades 11 and 12. Most science skills are built from a table of facts in `packages/engine/src/skills/science-*.ts` (sorting things into groups, matching a term to its meaning) or from a formula such as V = I × R. Adding a science skill is mostly adding a table.

The grade is read from the grade the parent typed in the portal: the first number in it ("Grade 11", "11", "Gr. 7/8"). Kindergarten is given Grade 1 work. Text with no number, such as "High school", starts at Grade 5 until the student picks their grade.

## What makes it fun

- **Sparky**, the orange spark, greets the student, waits on the next mission, cheers a right answer and looks concerned, never cross, after a miss.
- **The mission trail.** Each skill is a stone on a dotted path. A ring fills around it as mastery grows and turns gold when the skill is mastered.
- **Sparky's looks.** Tapping Sparky opens a picker of colours and extras (glasses, a bow tie, headphones, a crown). They open as the player's level rises, so sparks earn something a child can see. The choice is kept in the browser for that student on that device. Nothing about it is sent to the server.
- Motion is kept to Sparky and to things the student has just tapped, and is switched off for anyone whose device asks for reduced motion.

## Who can do what

| Signed in as | At `/play` |
|---|---|
| Student (username from their parent) | Plays missions. Sees their own progress. Blocked with a friendly message until a parent has turned practice on. |
| Parent (email) | Turns practice on for each child, once, by ticking an agreement. Can hand the device to a child to play, switch between children, and read each child's progress page. |
| Teaching team (staff) | Reads the progress page of any student with practice on. Does not play. |

New parent accounts, new children, student logins and password resets stay in the family portal at `/portal`. The practice page links there.

## How a round works

1. The app asks the server for a round. The server picks the seed and stores the round.
2. The app builds each question from that seed with the engine and marks the answer at once, so play feels instant.
3. Each answer is also sent to the server. The server builds the same question from its stored round and marks the raw answer itself. It never accepts "this was right" from the device.
4. At the end the server works out mastery and sparks from its own copy and stores them with the day's activity, all together or not at all.

An answer or a finish that arrives twice (a double tap, a retry after a dropped connection) is counted once. A round does not ask the same question twice while it has unused ones. A round left half-played is deleted after two days.

If the page is served with no API behind it, for example on GitHub Pages, it runs as a preview and keeps progress in the browser.

## API

All under `/api/play`. Everything except `status` needs a verified portal sign-in, and every write needs the portal's CSRF token and origin check, like the rest of the portal.

| Call | Who | What |
|---|---|---|
| `GET /status` | anyone | Tells the page a real server is present. |
| `GET /students` | any role | The students this person may see, and whether practice is on. |
| `POST /students/:id/enable` | parent | Turns practice on. Body `{ "consent": true }`. Recorded with the policy version and in the audit log. |
| `GET /students/:id/home` | any role | Progress, sparks, daily activity and recent rounds for one student. |
| `POST /rounds` | parent, student | Starts a round. Body `{ studentId, skillId, mode, clientDay }`. |
| `POST /rounds/:id/answers` | parent, student | One answer. Body `{ step, itemId, response, ms }`. |
| `POST /rounds/:id/finish` | parent, student | Closes the round and returns the summary. |

A student, a sibling's login or another family asking for someone else's student or round gets "not found", the same as if it did not exist.

## Checks

```sh
npm run test:engine      # 52 tests of questions, marking and mastery
npm run test:backend     # the portal's tests plus 13 for practice
```

A browser play-through covers the student, parent and teaching-team flows end to end. It needs a local portal built with the test hook, and it registers its own test family:

```sh
STEMIFY_E2E=1 npm run build && npm start
node play/e2e/portal.mjs          # in another terminal
```

Never deploy a build made with `STEMIFY_E2E=1`: it exposes the answer to the question on screen. Run `npm run build` again afterwards.

## Before real families use it

- **Agreement wording.** The text a parent ticks to turn practice on is a draft (`PLAY_POLICY_VERSION` in `server/play.mjs`). Have it reviewed and update the privacy notice to cover practice results. Change the version when the wording changes.
- **Turning practice off.** There is no button yet for a parent to turn practice off and delete a child's practice results. Until there is, it has to be done in the database (`DELETE FROM play_enrolments`, `play_progress`, `play_rounds`, `play_days` for that student).
- **Linting and type-checking.** `play` and `packages` are excluded in `eslint.config.js`, and `tsc -b` only covers `src`. Vite builds them without checking types. Bring both folders under the repo's ESLint rules and a TypeScript project before relying on CI to catch mistakes in them.
- **Node version.** The server runs the engine's TypeScript directly, which needs Node 22.18 or newer. On an older Node the server still runs the rest of the portal and practice answers with a clear message. The local launcher now asks for 22.18.
- **Content depth.** See "What there is to practise" above. Outside Grades 4 to 6 math, each grade has a starter set, not a full course. Science facts were written and read through by Claude and have not been reviewed by a teacher.
