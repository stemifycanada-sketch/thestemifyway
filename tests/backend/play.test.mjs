import { before, after, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import request from 'supertest'
import { connectDatabase, migrate } from '../../server/database.mjs'
import { createApp } from '../../server/app.mjs'
import { playMaintenance, PLAY_POLICY_VERSION } from '../../server/play.mjs'
import { currentItem, isRoundOver, startRound, submitAnswer } from '../../packages/engine/src/index.ts'

let db, app, parent, other, staff, child, sibling, studentId, siblingId, otherStudentId
const mails = [], password = 'Test-only-long-password!'
const config = { production: false, origin: 'http://127.0.0.1:4504', trustProxy: false, dataDir: ':memory:' }
const today = () => new Date().toISOString().slice(0, 10)
const send = (path, body, actor, method = 'post') => {
  let req = request(app)[method](`/api${path}`).set('Origin', config.origin)
  if (actor) req = req.set('Cookie', actor.cookie).set('x-csrf-token', actor.csrf)
  return req.send(body)
}
const get = (path, actor) => actor ? request(app).get(`/api${path}`).set('Cookie', actor.cookie) : request(app).get(`/api${path}`)
async function login(identifier) {
  const res = await send('/auth/login', { identifier, password }).expect(200)
  return { cookie: res.headers['set-cookie'][0].split(';')[0], csrf: res.body.csrf, user: res.body.user }
}
async function register(email) {
  await send('/auth/register', { name: 'Test parent', email, password }).expect(202)
  const token = mails.filter(x => x.to === email).at(-1).text.match(/#verify=([\w-]+)/)[1]
  await send('/auth/verify', { token }).expect(200)
  return login(email)
}
async function addStudent(actor, name, grade, username) {
  const { body: { id } } = await send('/students', { name, grade }, actor).expect(201)
  if (username) await send(`/students/${id}/login`, { username, password }, actor).expect(200)
  return id
}
// The response a child would give to get a question right, or wrong.
function respond(item, right) {
  if (item.kind === 'choice') return { kind: 'choice', index: right ? item.answer : (item.answer + 1) % item.options.length }
  if (item.kind === 'numeric') return { kind: 'numeric', text: right ? item.answerText : String(item.answer + 1) }
  if (item.kind === 'fraction') return { kind: 'fraction', n: String(item.answer[0] + (right ? 0 : 1)), d: String(item.answer[1]) }
  if (item.kind === 'shade') return { kind: 'shade', cells: Array.from({ length: item.target + (right ? 0 : 1) }, (_, i) => i) }
  if (item.kind === 'numberline') return { kind: 'numberline', tick: right ? item.answerTick : item.answerTick - 1 }
  return { kind: 'order', order: right ? item.answer : [...item.answer].reverse() }
}
// Plays a round the way the app does: mirror the server's round on the device and send each answer.
async function playRound(actor, id, skillId, pattern, extra = {}) {
  const started = await send('/play/rounds', { studentId: id, skillId, clientDay: today(), ...extra }, actor).expect(201)
  let local = startRound(started.body.config, started.body.progress ?? undefined)
  for (const right of pattern) {
    const { item } = currentItem(local)
    const sent = await send(`/play/rounds/${started.body.roundId}/answers`, { step: local.step, itemId: item.id, response: respond(item, right), ms: 4000 }, actor).expect(200)
    assert.equal(sent.body.correct, right, 'server and device agree on the result')
    local = submitAnswer(local, right, 4000, Date.now()).state
  }
  return { roundId: started.body.roundId, config: started.body.config, local }
}
before(async () => {
  db = await connectDatabase(config); await migrate(db)
  app = createApp({ db, config, mailer: { send: async message => mails.push(message) } })
  parent = await register('play-parent@example.test')
  other = await register('play-other@example.test')
  await register('play-teacher@example.test')
  await db.query("UPDATE users SET role='staff' WHERE email='play-teacher@example.test'")
  staff = await login('play-teacher@example.test')
  studentId = await addStudent(parent, 'Maya Example', 'Grade 5', 'maya.plays')
  siblingId = await addStudent(parent, 'Leo Example', 'Kindergarten', 'leo.plays')
  otherStudentId = await addStudent(other, 'Noor Other', 'Grade 6')
  child = await login('maya.plays')
  sibling = await login('leo.plays')
})
after(async () => { await db.close() })

test('status is public and practice needs a verified sign-in', async () => {
  const status = await get('/play/status').expect(200)
  assert.deepEqual(status.body, { ok: true, policyVersion: PLAY_POLICY_VERSION })
  await get('/play/students').expect(401)
  await send('/play/rounds', { studentId, skillId: 'mult-facts' }).expect(401)
  await send('/auth/register', { name: 'Unverified', email: 'play-unverified@example.test', password }).expect(202)
  const unverified = await login('play-unverified@example.test')
  await get('/play/students', unverified).expect(403)
})
test('each role sees only its own students, with grades read from the portal record', async () => {
  const mine = await get('/play/students', parent).expect(200)
  assert.deepEqual(mine.body.students.map(s => [s.name, s.nickname, s.grade, s.gradeLabel, s.practice]),
    [['Leo Example', 'Leo', 0, 'Kindergarten', false], ['Maya Example', 'Maya', 5, 'Grade 5', false]])
  assert.deepEqual((await get('/play/students', child).expect(200)).body.students.map(s => s.id), [studentId])
  assert.deepEqual((await get('/play/students', other).expect(200)).body.students.map(s => s.id), [otherStudentId])
  assert.equal((await get('/play/students', staff).expect(200)).body.students.length, 3)
  assert.doesNotMatch(JSON.stringify(mine.body), /password|login_name|parent_id/)
})
test('a grade is read from whatever the parent typed in the portal', async () => {
  const family = await register('play-grades@example.test')
  const typed = { 'Grade 11': 11, '11': 11, 'Gr. 7/8': 7, 'SK': 0, 'Junior Kindergarten': 0, 'grade 12 (IB)': 12, 'Year 14': 12, 'High school': 5 }
  for (const label of Object.keys(typed)) await addStudent(family, `Student ${label.replace(/\W+/g, ' ')}`, label)
  const { body } = await get('/play/students', family).expect(200)
  assert.deepEqual(Object.fromEntries(body.students.map(s => [s.gradeLabel, s.grade])), typed)
})
test('practice stays off until the parent agrees, and the agreement is recorded once', async () => {
  await get(`/play/students/${studentId}/home`, parent).expect(409)
  await send('/play/rounds', { studentId, skillId: 'mult-facts' }, child).expect(409)
  await send(`/play/students/${studentId}/enable`, { consent: true }, child).expect(403)
  await send(`/play/students/${studentId}/enable`, { consent: true }, staff).expect(403)
  await send(`/play/students/${studentId}/enable`, { consent: true }, other).expect(404)
  const refused = await send(`/play/students/${studentId}/enable`, { consent: false }, parent).expect(400)
  assert.match(refused.body.error, /parent or guardian/)
  await send(`/play/students/${studentId}/enable`, {}, parent).expect(400)
  await send(`/play/students/${studentId}/enable`, { consent: true }, parent).expect(201)
  await send(`/play/students/${studentId}/enable`, { consent: true }, parent).expect(201)
  const { rows } = await db.query('SELECT enabled_by,policy_version FROM play_enrolments WHERE student_id=$1', [studentId])
  assert.deepEqual(rows, [{ enabled_by: parent.user.id, policy_version: PLAY_POLICY_VERSION }])
  const audits = await db.query("SELECT count(*)::int AS count FROM audit_events WHERE action='practice_enabled' AND resource_id=$1", [studentId])
  assert.equal(audits.rows[0].count, 1)
  const home = await get(`/play/students/${studentId}/home`, child).expect(200)
  assert.deepEqual(home.body, { child: { id: studentId, nickname: 'Maya', grade: 5, dailyGoal: 2 }, progress: {}, sparks: 0, days: {}, history: [] })
  await send('/play/rounds', { studentId: siblingId, skillId: 'mult-facts' }, sibling).expect(409)
})
test('cross-origin requests and a missing CSRF token are rejected', async () => {
  await request(app).post('/api/play/rounds').set('Origin', 'https://evil.example').set('Cookie', child.cookie).set('x-csrf-token', child.csrf).send({ studentId, skillId: 'mult-facts' }).expect(403)
  await request(app).post('/api/play/rounds').set('Origin', config.origin).set('Cookie', child.cookie).send({ studentId, skillId: 'mult-facts' }).expect(403)
  await request(app).post(`/api/play/students/${studentId}/enable`).set('Cookie', parent.cookie).set('x-csrf-token', parent.csrf).send({ consent: true }).expect(403)
})
test('a student plays a round that the server issues and marks itself', async () => {
  await send('/play/rounds', { studentId, skillId: 'no-such-skill' }, child).expect(400)
  await send('/play/rounds', { studentId, skillId: 'mult-facts', clientDay: 'today' }, child).expect(400)
  const started = await send('/play/rounds', { studentId, skillId: 'mult-facts', clientDay: today() }, child).expect(201)
  const { roundId, config: round } = started.body
  assert.deepEqual([round.skillId, round.length, round.mode], ['mult-facts', 8, 'practice'])
  assert.equal(started.body.progress, null)
  assert.ok(Number.isInteger(round.seed) && round.seed >= 0 && round.seed < 2 ** 32)
  let local = startRound(round)
  const first = currentItem(local).item
  const answerPath = `/play/rounds/${roundId}/answers`
  // Nothing the device claims is taken on trust.
  await send(answerPath, { step: 0, itemId: first.id, response: respond(first, true), correct: true }, sibling).expect(404)
  await send(answerPath, { step: 0, itemId: first.id, response: respond(first, true) }, other).expect(404)
  await send(answerPath, { step: 0, itemId: first.id, response: respond(first, true) }, staff).expect(403)
  await send(answerPath, { step: 1, itemId: first.id, response: respond(first, true) }, child).expect(409)
  await send(answerPath, { step: 0, itemId: 'mult-facts:1:0', response: respond(first, true) }, child).expect(409)
  await send(answerPath, { step: 0, itemId: first.id, response: null }, child).expect(400)
  await send(answerPath, { step: 0, itemId: first.id, response: {} }, child).expect(400)
  await send(answerPath, { step: 0, itemId: first.id, response: { kind: 'order', order: 'x' } }, child).expect(400)
  await send(answerPath, { step: 0, itemId: first.id }, child).expect(400)
  await send(`/play/rounds/${roundId}/finish`, {}, child).expect(409)
  const wrong = await send(answerPath, { step: 0, itemId: first.id, response: respond(first, false), correct: true, ms: 3000 }, child).expect(200)
  assert.equal(wrong.body.correct, false, 'a claim of "correct" from the device is ignored')
  assert.equal(wrong.body.step, 1)
  // The same answer sent again (double tap, flaky connection) is not counted twice.
  const again = await send(answerPath, { step: 0, itemId: first.id, response: respond(first, true), ms: 3000 }, child).expect(200)
  assert.deepEqual([again.body.correct, again.body.repeated, again.body.step], [false, true, 1])
  local = submitAnswer(local, false, 3000, Date.now()).state
  while (!isRoundOver(local)) {
    const { item } = currentItem(local)
    const sent = await send(answerPath, { step: local.step, itemId: item.id, response: respond(item, true), ms: 3000 }, child).expect(200)
    assert.equal(sent.body.correct, true)
    local = submitAnswer(local, true, 3000, Date.now()).state
  }
  const stored = await db.query('SELECT count(*)::int AS answers,count(*) FILTER (WHERE correct)::int AS correct FROM play_answers WHERE round_id=$1', [roundId])
  await send(`/play/rounds/${roundId}/finish`, {}, sibling).expect(404)
  const done = await send(`/play/rounds/${roundId}/finish`, {}, child).expect(200)
  assert.equal(done.body.summary.total, stored.rows[0].answers)
  assert.equal(done.body.summary.correct, stored.rows[0].correct)
  assert.equal(done.body.summary.total - done.body.summary.correct, 1)
  assert.ok(done.body.summary.totalSparks > 0 && done.body.summary.masteryAfter > done.body.summary.masteryBefore)
  const repeat = await send(`/play/rounds/${roundId}/finish`, {}, child).expect(200)
  assert.equal(repeat.body.repeated, true)
  assert.deepEqual(repeat.body.summary, done.body.summary)
  assert.deepEqual(repeat.body.progress, done.body.progress)
  await send(answerPath, { step: local.step, itemId: first.id, response: respond(first, true) }, child).expect(409)
  const home = await get(`/play/students/${studentId}/home`, parent).expect(200)
  assert.deepEqual(home.body.progress, { 'mult-facts': done.body.progress })
  assert.equal(home.body.sparks, done.body.summary.totalSparks)
  assert.deepEqual(home.body.days, { [today()]: { rounds: 1, questions: done.body.summary.total, correct: done.body.summary.correct, sparks: done.body.summary.totalSparks, ms: done.body.summary.ms } })
  assert.equal(home.body.history.length, 1)
  assert.deepEqual([home.body.history[0].skillId, home.body.history[0].correct, home.body.history[0].stars], ['mult-facts', done.body.summary.correct, done.body.summary.stars])
  assert.ok(Math.abs(home.body.history[0].at - Date.now()) < 60000)
})
test('families, siblings and staff are kept to what they may see and do', async () => {
  await get(`/play/students/${studentId}/home`, other).expect(404)
  await get(`/play/students/${studentId}/home`, sibling).expect(404)
  await get(`/play/students/not-an-id/home`, parent).expect(400)
  await send('/play/rounds', { studentId, skillId: 'mult-facts' }, other).expect(404)
  await send('/play/rounds', { studentId, skillId: 'mult-facts' }, sibling).expect(404)
  await send('/play/rounds', { studentId, skillId: 'mult-facts' }, staff).expect(403)
  // Staff can read a student's practice progress, but not play as them.
  const seen = await get(`/play/students/${studentId}/home`, staff).expect(200)
  assert.equal(seen.body.history.length, 1)
})
test('a parent can play on the child’s behalf and progress carries into the next round', async () => {
  const before = (await get(`/play/students/${studentId}/home`, parent).expect(200)).body
  const round = await playRound(parent, studentId, 'mult-facts', Array(8).fill(true))
  assert.equal(isRoundOver(round.local), true)
  const done = await send(`/play/rounds/${round.roundId}/finish`, {}, parent).expect(200)
  assert.equal(done.body.summary.masteryBefore, before.history[0].masteryAfter)
  const home = (await get(`/play/students/${studentId}/home`, child).expect(200)).body
  assert.equal(home.sparks, before.sparks + done.body.summary.totalSparks)
  assert.equal(home.days[today()].rounds, 2)
  assert.equal(home.history.length, 2)
  assert.equal(home.history[0].masteryAfter, done.body.summary.masteryAfter)
})
test('the same answer or finish arriving twice at once is counted once', async () => {
  const started = await send('/play/rounds', { studentId, skillId: 'frac-equivalent', clientDay: today() }, child).expect(201)
  let local = startRound(started.body.config)
  while (!isRoundOver(local)) {
    const { item } = currentItem(local), body = { step: local.step, itemId: item.id, response: respond(item, true), ms: 2000 }
    const [one, two] = await Promise.all([send(`/play/rounds/${started.body.roundId}/answers`, body, child), send(`/play/rounds/${started.body.roundId}/answers`, body, child)])
    assert.deepEqual([one.status, two.status], [200, 200])
    assert.equal([one, two].filter(res => res.body.repeated).length, 1)
    local = submitAnswer(local, true, 2000, Date.now()).state
  }
  const before = (await get(`/play/students/${studentId}/home`, child).expect(200)).body
  const [one, two] = await Promise.all([send(`/play/rounds/${started.body.roundId}/finish`, {}, child), send(`/play/rounds/${started.body.roundId}/finish`, {}, child)])
  assert.deepEqual([one.status, two.status], [200, 200])
  assert.equal([one, two].filter(res => res.body.repeated).length, 1)
  assert.deepEqual(one.body.summary, two.body.summary)
  assert.equal(one.body.summary.total, 8)
  assert.equal((await db.query('SELECT count(*)::int AS count FROM play_answers WHERE round_id=$1', [started.body.roundId])).rows[0].count, 8)
  const home = (await get(`/play/students/${studentId}/home`, child).expect(200)).body
  assert.equal(home.days[today()].rounds, before.days[today()].rounds + 1)
  assert.equal(home.sparks, before.sparks + one.body.summary.totalSparks)
})
test('a review is only given for a mastered skill, and a far-off device date falls back to the server’s', async () => {
  const started = await send('/play/rounds', { studentId, skillId: 'div-facts', mode: 'review', clientDay: '2031-01-01' }, child).expect(201)
  assert.deepEqual([started.body.config.mode, started.body.config.length], ['practice', 8])
  const { rows: [row] } = await db.query('SELECT day,mode FROM play_rounds WHERE id=$1', [started.body.roundId])
  assert.deepEqual(row, { day: today(), mode: 'practice' })
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
  const near = await send('/play/rounds', { studentId, skillId: 'div-facts', clientDay: yesterday }, child).expect(201)
  assert.equal((await db.query('SELECT day FROM play_rounds WHERE id=$1', [near.body.roundId])).rows[0].day, yesterday)
})
test('half-played rounds are dropped after two days and finished ones are kept', async () => {
  const open = await db.query('SELECT id FROM play_rounds WHERE finished_at IS NULL')
  assert.equal(open.rows.length, 2)
  await db.query("UPDATE play_rounds SET started_at=now()-interval '3 days' WHERE id=$1", [open.rows[0].id])
  await playMaintenance(db)
  assert.equal((await db.query('SELECT count(*)::int AS count FROM play_rounds WHERE finished_at IS NULL')).rows[0].count, 1)
  assert.equal((await db.query('SELECT count(*)::int AS count FROM play_rounds WHERE finished_at IS NOT NULL')).rows[0].count, 3)
})
test('disabling a child login ends their access and keeps their practice for the family', async () => {
  await send(`/students/${studentId}/login`, {}, parent, 'delete').expect(200)
  await get(`/play/students/${studentId}/home`, child).expect(401)
  const home = await get(`/play/students/${studentId}/home`, parent).expect(200)
  assert.equal(home.body.history.length, 3)
  assert.equal((await db.query('SELECT count(*)::int AS count FROM play_rounds WHERE student_id=$1 AND started_by IS NULL', [studentId])).rows[0].count >= 1, true)
})
test('the built practice page is served with a content security policy', async t => {
  if (!existsSync(new URL('../../dist/play/index.html', import.meta.url))) return t.skip('Run npm run build to include static serving checks')
  const page = await request(app).get('/play').expect(200)
  assert.match(page.headers['content-security-policy'], /script-src 'self'/)
  assert.match(page.headers['content-security-policy'], /frame-ancestors 'none'/)
  assert.match(page.text, /id="root"/)
})
