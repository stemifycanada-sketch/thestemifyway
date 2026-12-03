import { randomInt, randomUUID } from 'node:crypto'
import { z } from 'zod'
import { requireUser } from './auth.mjs'
import { HttpError, audit, rateLimit } from './security.mjs'

// Stemify Play: practice rounds for a student, on the portal's own accounts and database.
// The server issues each round, rebuilds every question from the stored round and marks the raw
// answer itself. It never accepts "this was right" from the device.

export const PLAY_POLICY_VERSION = '2026-12-draft'
const dayMs = 86400000
const idSchema = z.string().uuid()
const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
// Works whether the database driver hands back jsonb as text or already parsed.
const parsed = value => typeof value === 'string' ? JSON.parse(value) : value
const firstName = name => name.trim().split(/\s+/)[0].slice(0, 20)
function gradeNumber(grade) {
  const digits = /\d+/.exec(grade)
  // No number in the text: kindergarten counts as 0, and anything else falls back to the middle of the range.
  return digits ? Math.min(Number(digits[0]), 12) : /kinder|\b[js]k\b/i.test(grade) ? 0 : 5
}
// The child's own calendar day, as sent by the device, accepted only within a day of the server's.
function trustedDay(value, now) {
  const serverDay = new Date(now).toISOString().slice(0, 10)
  if (!value) return serverDay
  const gap = Math.abs(Date.parse(`${value}T00:00:00Z`) - Date.parse(`${serverDay}T00:00:00Z`))
  return gap <= dayMs ? value : serverDay
}

// The question engine is TypeScript shared with the browser app, and Node runs it as it is.
// It loads on first use, so an older Node still serves the rest of the portal.
let engineModule
async function loadEngine() {
  engineModule ??= import('../packages/engine/src/index.ts')
  try { return await engineModule } catch { throw new HttpError(503, 'Practice is unavailable on this server. It needs Node 22.18 or newer.') }
}

function studentScope(user, arg) {
  return user.role === 'staff' ? 'TRUE' : `s.${user.role === 'parent' ? 'parent_id' : 'account_id'}=${arg}`
}
const studentColumns = 's.id,s.name,s.grade,(e.student_id IS NOT NULL) AS practice'
const studentView = row => ({ id: row.id, name: row.name, nickname: firstName(row.name), grade: gradeNumber(row.grade), gradeLabel: row.grade, practice: row.practice })
// The same answer whether the student is missing or belongs to another family.
async function findStudent(db, user, id) {
  const args = user.role === 'staff' ? [id] : [id, user.id]
  const { rows: [row] } = await db.query(`SELECT ${studentColumns} FROM students s LEFT JOIN play_enrolments e ON e.student_id=s.id
    WHERE s.id=$1 AND ${studentScope(user, '$2')}`, args)
  if (!row) throw new HttpError(404, 'Student not found.')
  return studentView(row)
}
async function lockRound(tx, user, id) {
  const args = user.role === 'staff' ? [id] : [id, user.id]
  const { rows: [row] } = await tx.query(`SELECT r.id,r.student_id,r.skill_id,r.mode,r.state,r.summary,r.day,r.finished_at FROM play_rounds r
    JOIN students s ON s.id=r.student_id WHERE r.id=$1 AND ${studentScope(user, '$2')} FOR UPDATE OF r`, args)
  if (!row) throw new HttpError(404, 'Round not found.')
  return { ...row, state: parsed(row.state), summary: row.summary ? parsed(row.summary) : null }
}
async function readProgress(db, studentId, skillId) {
  const { rows: [row] } = await db.query('SELECT progress FROM play_progress WHERE student_id=$1 AND skill_id=$2', [studentId, skillId])
  return row ? parsed(row.progress) : null
}

export function mountPlay(app, db) {
  // Public: lets the page tell a real server from a static host, where it runs as a preview.
  app.get('/api/play/status', async (_req, res) => {
    await loadEngine()
    res.json({ ok: true, policyVersion: PLAY_POLICY_VERSION })
  })
  app.get('/api/play/students', async (req, res) => {
    const user = requireUser(req), args = user.role === 'staff' ? [] : [user.id]
    const { rows } = await db.query(`SELECT ${studentColumns} FROM students s LEFT JOIN play_enrolments e ON e.student_id=s.id
      WHERE ${studentScope(user, '$1')} ORDER BY s.name,s.id LIMIT 500`, args)
    res.json({ students: rows.map(studentView) })
  })
  // A parent turns practice on for each child, and that agreement is kept with the policy version it covers.
  app.post('/api/play/students/:id/enable', async (req, res) => {
    const user = requireUser(req, ['parent']), id = idSchema.parse(req.params.id)
    z.object({ consent: z.literal(true, 'Confirm that you are this child’s parent or guardian to turn practice on.') }).parse(req.body)
    await rateLimit(db, `play-enable:${user.id}`, 20)
    await db.transaction(async tx => {
      const { rows: [student] } = await tx.query('SELECT id FROM students WHERE id=$1 AND parent_id=$2 FOR UPDATE', [id, user.id])
      if (!student) throw new HttpError(404, 'Student not found.')
      const added = await tx.query(`INSERT INTO play_enrolments(student_id,enabled_by,policy_version) VALUES($1,$2,$3)
        ON CONFLICT(student_id) DO NOTHING RETURNING student_id`, [id, user.id, PLAY_POLICY_VERSION])
      if (added.rows.length) await audit(tx, user.id, 'practice_enabled', id)
    })
    res.status(201).json({ ok: true })
  })
  // Everything the missions screen and the progress page show for one student.
  app.get('/api/play/students/:id/home', async (req, res) => {
    const user = requireUser(req), student = await findStudent(db, user, idSchema.parse(req.params.id))
    if (!student.practice) throw new HttpError(409, 'Practice is not turned on for this student yet.')
    const [progressRows, total, dayRows, roundRows] = await Promise.all([
      db.query('SELECT skill_id,progress FROM play_progress WHERE student_id=$1', [student.id]),
      db.query('SELECT COALESCE(sum(sparks),0)::int AS sparks FROM play_days WHERE student_id=$1', [student.id]),
      db.query('SELECT day,rounds,questions,correct,sparks,ms FROM play_days WHERE student_id=$1 ORDER BY day DESC LIMIT 120', [student.id]),
      db.query(`SELECT skill_id,mode,summary,finished_at FROM play_rounds WHERE student_id=$1 AND finished_at IS NOT NULL
        ORDER BY finished_at DESC,id DESC LIMIT 30`, [student.id]),
    ])
    const history = roundRows.rows.map(row => {
      const summary = parsed(row.summary)
      return { at: new Date(row.finished_at).getTime(), skillId: row.skill_id, mode: row.mode, correct: summary.correct, total: summary.total,
        stars: summary.stars, sparks: summary.totalSparks, masteryAfter: summary.masteryAfter, ms: summary.ms }
    })
    res.json({ child: { id: student.id, nickname: student.nickname, grade: student.grade, dailyGoal: 2 },
      progress: Object.fromEntries(progressRows.rows.map(row => [row.skill_id, parsed(row.progress)])), sparks: total.rows[0].sparks,
      days: Object.fromEntries(dayRows.rows.map(({ day, ...stats }) => [day, stats])), history })
  })
  app.post('/api/play/rounds', async (req, res) => {
    const user = requireUser(req, ['parent', 'student'])
    const input = z.object({ studentId: idSchema, skillId: z.string().min(1).max(60), mode: z.enum(['practice', 'review']).default('practice'), clientDay: daySchema.optional() }).parse(req.body)
    await rateLimit(db, `play-rounds:${user.id}`, 120)
    const engine = await loadEngine(), student = await findStudent(db, user, input.studentId)
    if (!student.practice) throw new HttpError(409, 'Practice is not turned on for this student yet.')
    let levels
    try { levels = engine.getSkill(input.skillId).levels.length } catch { throw new HttpError(400, 'That skill does not exist.') }
    const progress = await readProgress(db, student.id, input.skillId)
    // A review only makes sense for a skill that has been mastered.
    const mode = input.mode === 'review' && progress !== null && progress.cleared >= levels ? 'review' : 'practice'
    const state = engine.startRound({ skillId: input.skillId, seed: randomInt(0, 2 ** 32), mode,
      length: mode === 'review' ? engine.REVIEW_ROUND_LENGTH : engine.DEFAULT_ROUND_LENGTH }, progress ?? undefined)
    const id = randomUUID()
    await db.query('INSERT INTO play_rounds(id,student_id,skill_id,mode,state,day,started_by) VALUES($1,$2,$3,$4,$5,$6,$7)',
      [id, student.id, input.skillId, mode, JSON.stringify(state), trustedDay(input.clientDay, Date.now()), user.id])
    res.status(201).json({ roundId: id, config: state.config, progress })
  })
  app.post('/api/play/rounds/:id/answers', async (req, res) => {
    const user = requireUser(req, ['parent', 'student']), id = idSchema.parse(req.params.id)
    const input = z.object({ step: z.number().int().min(0).max(500), itemId: z.string().min(1).max(200),
      response: z.record(z.string(), z.unknown(), 'That is not a complete answer.'), ms: z.number().min(0).default(0) }).parse(req.body)
    const engine = await loadEngine()
    const reply = await db.transaction(async tx => {
      const round = await lockRound(tx, user, id)
      // A re-sent answer (flaky connection, double tap) gets the stored result back and is not counted twice.
      if (input.step < round.state.step) {
        const { rows: [stored] } = await tx.query('SELECT correct,record FROM play_answers WHERE round_id=$1 AND step=$2', [id, input.step])
        if (stored) return { correct: stored.correct, record: parsed(stored.record), events: [], step: round.state.step, repeated: true }
      }
      if (round.finished_at || engine.isRoundOver(round.state)) throw new HttpError(409, 'That round is already finished.')
      if (input.step !== round.state.step) throw new HttpError(409, 'That answer is not for the current question.')
      const { item } = engine.currentItem(round.state)
      // If the device built a different question from the same seed, its copy of the app is out of date.
      if (input.itemId !== item.id) throw new HttpError(409, 'Refresh the page to get the latest version, then try again.')
      const result = engine.grade(item, input.response)
      if (result.status === 'invalid' || result.status === 'almost') throw new HttpError(400, result.message || 'That is not a complete answer.')
      const next = engine.submitAnswer(round.state, result.status === 'correct', Math.min(input.ms, 10 * 60 * 1000), Date.now())
      await tx.query('INSERT INTO play_answers(round_id,step,item_id,response,correct,record) VALUES($1,$2,$3,$4,$5,$6)',
        [id, input.step, item.id, JSON.stringify(input.response), next.record.correct, JSON.stringify(next.record)])
      await tx.query('UPDATE play_rounds SET state=$1 WHERE id=$2', [JSON.stringify(next.state), id])
      return { correct: next.record.correct, record: next.record, events: next.events, step: next.state.step }
    })
    res.json(reply)
  })
  // Closes a round: summary, mastery, sparks and the day's activity are stored together or not at all.
  app.post('/api/play/rounds/:id/finish', async (req, res) => {
    const user = requireUser(req, ['parent', 'student']), id = idSchema.parse(req.params.id)
    const engine = await loadEngine()
    const reply = await db.transaction(async tx => {
      const round = await lockRound(tx, user, id)
      if (round.finished_at && round.summary) return { summary: round.summary, progress: await readProgress(tx, round.student_id, round.skill_id), repeated: true }
      if (!engine.isRoundOver(round.state)) throw new HttpError(409, 'There are still questions left in that round.')
      const done = engine.finishRound(round.state, Date.now())
      await tx.query('UPDATE play_rounds SET finished_at=now(),summary=$1 WHERE id=$2', [JSON.stringify(done.summary), id])
      await tx.query(`INSERT INTO play_progress(student_id,skill_id,progress) VALUES($1,$2,$3)
        ON CONFLICT(student_id,skill_id) DO UPDATE SET progress=EXCLUDED.progress,updated_at=now()`, [round.student_id, round.skill_id, JSON.stringify(done.progress)])
      await tx.query(`INSERT INTO play_days(student_id,day,rounds,questions,correct,sparks,ms) VALUES($1,$2,1,$3,$4,$5,$6)
        ON CONFLICT(student_id,day) DO UPDATE SET rounds=play_days.rounds+1,questions=play_days.questions+EXCLUDED.questions,
        correct=play_days.correct+EXCLUDED.correct,sparks=play_days.sparks+EXCLUDED.sparks,ms=LEAST(play_days.ms+EXCLUDED.ms,2000000000)`,
        [round.student_id, round.day, done.summary.total, done.summary.correct, done.summary.totalSparks, Math.round(done.summary.ms)])
      return { summary: done.summary, progress: done.progress }
    })
    res.json(reply)
  })
}
export async function playMaintenance(db) {
  // A round left half-played is dropped after two days. Finished rounds and progress are kept.
  await db.query("DELETE FROM play_rounds WHERE finished_at IS NULL AND started_at<now()-interval '2 days'")
}
