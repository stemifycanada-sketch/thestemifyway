/**
 * End-to-end check of Stemify Play on the portal, in a real browser: a student
 * and a parent sign in with portal accounts, the parent turns practice on, rounds
 * are played and marked by the server, and progress survives a dropped
 * connection, a reload and a sign-out.
 *
 *   STEMIFY_E2E=1 npm run build && npm start          # a local portal, never production
 *   node play/e2e/portal.mjs                          # in another terminal, from the project folder
 *
 * It registers a new test family each time and reads the verification email
 * from the local mail folder (.data/mail), so it only works against a local
 * portal. ORIGIN and MAIL_DIR override the defaults. Screenshots go to the
 * folder given as the first argument. Set STAFF_LOGIN and STAFF_PASSWORD to
 * also check the teaching team's view.
 */
import { mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const { chromium } = await import('@playwright/test').catch(() => import('playwright'))
const ORIGIN = process.env.ORIGIN || 'http://127.0.0.1:4504'
const MAIL_DIR = process.env.MAIL_DIR || '.data/mail'
const OUT = process.argv[2] || 'test-results/stemify-play'
const BASE = `${ORIGIN}/play/`
const password = 'Test-only-long-password!'
const stamp = Date.now().toString(36)
const parentEmail = `play-e2e-${stamp}@example.test`
const studentLogin = `maya-${stamp}`
const problems = []
const check = (ok, message) => {
  if (!ok) {
    problems.push(message)
    console.log('PROBLEM: ' + message)
  }
}

/* ---------- Setting up a family through the portal's own API ---------- */

async function call(path, body, actor) {
  const response = await fetch(`${ORIGIN}/api${path}`, { method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, ...(actor ? { Cookie: actor.cookie, 'X-CSRF-Token': actor.csrf } : {}) } })
  const data = await response.json()
  if (!response.ok) throw new Error(`${path}: ${response.status} ${data.error}`)
  return { data, cookie: (response.headers.get('set-cookie') || '').split(';')[0] }
}
function verificationToken(email) {
  const mails = readdirSync(MAIL_DIR).filter(name => name.endsWith('.json')).map(name => JSON.parse(readFileSync(join(MAIL_DIR, name), 'utf8')))
  const mail = mails.filter(message => message.to === email).at(-1)
  if (!mail) throw new Error(`No verification email for ${email} in ${MAIL_DIR}. Is this a local portal?`)
  return mail.text.match(/#verify=([\w-]+)/)[1]
}
async function createFamily() {
  await call('/auth/register', { name: 'Asha Example', email: parentEmail, password })
  await call('/auth/verify', { token: verificationToken(parentEmail) })
  const session = await call('/auth/login', { identifier: parentEmail, password })
  const parent = { cookie: session.cookie, csrf: session.data.csrf }
  const maya = await call('/students', { name: 'Maya Example', grade: 'Grade 5' }, parent)
  await call(`/students/${maya.data.id}/login`, { username: studentLogin, password }, parent)
  await call('/students', { name: 'Leo Example', grade: 'Grade 4' }, parent)
  await call('/students', { name: 'Dev Example', grade: 'Grade 11' }, parent)
  await call('/auth/logout', {}, parent)
}

/* ---------- Playing, the way a child would ---------- */

const current = page => page.evaluate(() => window.__stemifyRound)
async function typeDigits(page, text) {
  for (const ch of text) await page.click(ch === '.' ? '.keypad .key[aria-label="Decimal point"]' : `.keypad .key:text-is("${ch}")`)
}
async function answer(page, right) {
  const { item } = await current(page)
  if (item.kind === 'numeric') {
    const key = String(item.answerText).replace(/[^\d.]/g, '')
    await typeDigits(page, right ? key : String(Math.round((Number(key) + 1) * 100) / 100))
  } else if (item.kind === 'fraction') {
    await typeDigits(page, String(item.answer[0] + (right ? 0 : 1)))
    await page.click('.keypad .key[aria-label^="Switch"]')
    await typeDigits(page, String(item.answer[1]))
  } else if (item.kind === 'choice') {
    await page.locator('.choice').nth(right ? item.answer : (item.answer + 1) % item.options.length).click()
  } else if (item.kind === 'shade') {
    for (let i = 0; i < item.target + (right ? 0 : 1); i++) await page.locator('.shade__cell').nth(i).click()
  } else if (item.kind === 'numberline') {
    const box = await page.locator('.nline__track').boundingBox()
    const tick = right ? item.answerTick : item.answerTick === 1 ? 2 : item.answerTick - 1
    await page.mouse.click(box.x + (box.width * tick) / item.divisions, box.y + box.height / 2)
  } else {
    for (const index of right ? item.answer : [...item.answer].reverse()) await page.locator('.order__pool .order__tile').nth(index).click()
  }
  await page.click('.actions .btn--primary')
  await page.waitForSelector('.sheet')
}
// Answers every question in the round on screen, then presses the last button.
async function playRound(page, pattern) {
  const { length } = await current(page)
  for (let step = 0; step < length; step++) {
    await answer(page, (pattern[step] || 'T') === 'T')
    await page.click('.sheet .btn')
    await page.waitForTimeout(80)
  }
}
const gradesOnHub = page => page.locator('.mission').evaluateAll(stones => stones.map(stone => stone.dataset.grade))
const sparksOnHub = async page => Number((await page.locator('.hello__stats dd').first().innerText()).replace(/\D/g, ''))
async function signIn(page, identifier, secret = password) {
  await page.waitForSelector('#account-identifier')
  await page.fill('#account-identifier', identifier)
  await page.fill('#account-password', secret)
  await page.click('.card .btn--primary')
}

await createFamily()
mkdirSync(OUT, { recursive: true })
const shot = (page, name) => page.screenshot({ path: join(OUT, name + '.png') })
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
const page = await context.newPage()
page.on('pageerror', error => check(false, 'page error: ' + error.message))
page.on('console', message => { if (/Content Security Policy/i.test(message.text())) check(false, 'blocked by the content security policy: ' + message.text()) })

try {
  // 1. Signed out: the sign-in screen, with the portal's own message for a wrong password.
  const opened = await page.goto(BASE)
  check(/script-src 'self'/.test(opened.headers()['content-security-policy'] || ''), 'the page is served with a content security policy')
  await page.waitForSelector('.gate')
  await shot(page, '1-sign-in')
  await page.click('.card .btn--primary')
  await page.waitForSelector('.form-error')
  await signIn(page, parentEmail, 'not the password!')
  await page.waitForSelector('.form-error:has-text("incorrect")')

  // 2. The student signs in before a parent has agreed: no missions yet.
  await signIn(page, studentLogin)
  await page.waitForSelector('.gate:has-text("Ask your grown-up")')
  check((await page.locator('.gate__pitch h1').innerText()).includes('Maya'), 'the waiting screen greets the student by first name')
  await shot(page, '2-ask-grown-up')
  await page.click('.topbar .btn:has-text("Sign out")')

  // 3. The parent signs in, sees both children, and turns practice on for one. Agreement is required.
  await signIn(page, parentEmail)
  await page.waitForSelector('.picker')
  check((await page.locator('.picker li').count()) === 3, 'the parent sees all three children')
  await shot(page, '3-who-is-playing')
  await page.click('.picker__child:has-text("Maya")')
  await page.waitForSelector('#practice-consent')
  await page.click('.card .btn--primary')
  await page.waitForSelector('.form-error')
  await shot(page, '4-turn-on-practice')
  await page.check('#practice-consent')
  await page.click('.card .btn--primary')
  await page.waitForSelector('.hub')
  check((await page.locator('.hello__name').innerText()) === 'Hi, Maya', 'the home screen greets the child')
  check((await sparksOnHub(page)) === 0, 'a new player starts with no sparks')
  check((await page.locator('.hub__foot').innerText()).includes('Preview') === false, 'no preview wording when signed in')
  await shot(page, '5-missions')

  // 3b. The child gives Sparky a new colour. Looks that need a higher level are locked.
  await page.click('.hello__buddy')
  await page.waitForSelector('.looks')
  check((await page.locator('.looks .swatch.is-locked').count()) >= 6, 'looks for higher levels are locked for a new player')
  await shot(page, '5b-sparky-looks')
  await page.click('.looks .swatch[aria-label="Sky blue"]')
  await page.click('.looks .btn--primary')
  const bodyColour = () => page.locator('.hello__buddy .sparky__body').evaluate(body => getComputedStyle(body).fill)
  check((await bodyColour()) === 'rgb(61, 139, 253)', 'Sparky wears the colour that was chosen')

  // 4. Play the suggested round. Every answer goes to the server, which marks it again.
  const graded = []
  page.on('response', async response => {
    if (/\/api\/play\/rounds\/[\w-]+\/answers$/.test(response.url()) && response.status() === 200) graded.push((await response.json()).correct)
  })
  await page.click('.upnext .btn')
  await page.waitForSelector('.round')
  await page.waitForTimeout(300)
  await playRound(page, 'TTFTTTTT')
  await page.waitForSelector('.results')
  await page.waitForTimeout(2200)
  await shot(page, '6-results')
  check(graded.length === 8, `the server should mark 8 answers, it marked ${graded.length}`)
  check(graded.filter(Boolean).length === 7 && graded[2] === false, 'the server agrees on which answer was wrong')
  check((await page.locator('.results__stats dd').first().innerText()).replace(/\s+/g, ' ').startsWith('7 of 8'), 'results show 7 of 8')
  await page.click('.results .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  const earned = await sparksOnHub(page)
  check(earned > 0, 'sparks from the round show on the home screen')

  // 5. A dropped connection at the end of a round: nothing is lost, and "Try again" saves it.
  const gradesShown = await gradesOnHub(page)
  check(gradesShown.length >= 3 && gradesShown.every(grade => grade === '5'), 'a Grade 5 student sees only Grade 5 missions')
  await page.locator('.mission').nth(1).click()
  await page.waitForSelector('.round')
  await page.waitForTimeout(300)
  await page.route('**/api/play/rounds/*/finish', route => route.abort())
  await playRound(page, 'TTTTTTTT')
  await page.waitForSelector('.dialog:has-text("not saved yet")', { timeout: 15000 })
  await page.unroute('**/api/play/rounds/*/finish')
  await page.click('.dialog .btn--primary')
  await page.waitForSelector('.results')
  await page.click('.results .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  const afterTwo = await sparksOnHub(page)
  check(afterTwo > earned, 'the retried round was saved once it could be')

  // 6. The grown-up page reads the same data from the server.
  await page.click('.topbar .btn:has-text("Grown-ups")')
  await page.waitForSelector('.parent')
  check((await page.locator('.recent li').count()) === 2, 'two rounds in the recent list')
  check((await page.locator('.parent').innerText()).includes(parentEmail), 'the account email is shown')
  await page.waitForTimeout(600)
  await shot(page, '7-grown-ups')
  await page.click('.panel__actions .btn:has-text("All children")')
  await page.waitForSelector('.picker')
  await page.waitForTimeout(500)
  check((await page.locator('.picker').count()) === 1, 'the list of children stays open instead of jumping back to the last child')
  check((await page.locator('.picker li', { hasText: 'Leo' }).innerText()).includes('Turn on practice'), 'practice is still off for the other child')

  // 6b. A Grade 11 child gets Grade 11 work, in math and in science, and never the younger grades' questions.
  await page.click('.picker__child:has-text("Dev")')
  await page.waitForSelector('#practice-consent')
  await page.check('#practice-consent')
  await page.click('.card .btn--primary')
  await page.waitForSelector('.hub')
  check((await page.locator('.hello__name').innerText()) === 'Hi, Dev', 'the home screen greets the Grade 11 child')
  check((await bodyColour()) === 'rgb(253, 67, 4)', 'another child has their own Sparky, not the first child’s look')
  const seniorMath = await gradesOnHub(page)
  check(seniorMath.length >= 3 && seniorMath.every(grade => grade === '11'), `Grade 11 math missions only, got: ${seniorMath.join(' | ')}`)
  check((await page.locator('#hub-grade').inputValue()) === '11', 'the grade chooser starts on the student’s own grade')
  await shot(page, '9-grade-11-math')
  await page.click('.pick__subjects .segment:has-text("Science")')
  const seniorScience = await gradesOnHub(page)
  check(seniorScience.length >= 3 && seniorScience.every(grade => grade === '11'), 'Grade 11 science missions only')
  check((await page.locator('.mission__title').allInnerTexts()).includes('Genetics words'), 'science missions are listed')
  await shot(page, '10-grade-11-science')
  const before = graded.length
  await page.click('.upnext .btn')
  await page.waitForSelector('.round')
  await page.waitForTimeout(300)
  await shot(page, '11-science-question')
  await playRound(page, 'TTTFTTTT')
  await page.waitForSelector('.results')
  check(graded.length - before === 8 && graded.slice(before).filter(Boolean).length === 7, 'the server marks a science round too')
  await page.click('.results .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  check((await page.locator('.pick__subjects .segment.is-on').innerText()) === 'Science', 'the subject is remembered after a round')
  // A math round for the same student, so the typed-answer and choice questions of Grade 11 are both exercised.
  await page.click('.pick__subjects .segment:has-text("Math")')
  await page.locator('.mission').nth(1).click()
  await page.waitForSelector('.round')
  await page.waitForTimeout(300)
  await playRound(page, 'TTTTTTTT')
  await page.waitForSelector('.results')
  await page.click('.results .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  // Another grade can be opened on purpose, and the screen says so.
  await page.selectOption('#hub-grade', '9')
  check((await gradesOnHub(page)).every(grade => grade === '9'), 'choosing Grade 9 shows Grade 9 missions')
  check((await page.locator('.pick__note').innerText()).includes('You are in Grade 11'), 'the screen says this is not the student’s own grade')
  await page.click('.topbar .btn:has-text("Grown-ups")')
  await page.click('.topbar .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  check((await page.locator('#hub-grade').inputValue()) === '9', 'a chosen grade is remembered for that student')
  await page.click('.pick__note .linkbtn')
  check((await page.locator('#hub-grade').inputValue()) === '11', 'back to the student’s own grade')
  await page.click('.topbar .btn:has-text("Grown-ups")')
  await page.waitForSelector('.parent')
  check((await page.locator('.parent__intro').innerText()).includes('Grade 11'), 'the progress page shows the real grade')
  const listedSkills = await page.locator('.skills tbody tr:not(.skills__area)').count()
  check(listedSkills === 7, `the progress page lists the 7 Grade 11 skills, it lists ${listedSkills}`)
  await shot(page, '12-grade-11-progress')
  await page.click('.panel__actions .btn:has-text("All children")')
  await page.click('.picker__child:has-text("Maya")')
  await page.waitForSelector('.hub')
  check((await page.locator('.hello__name').innerText()) === 'Hi, Maya', 'back to the first child')

  // 7. A reload keeps the parent signed in, on the same child, with the progress intact.
  await page.goto(BASE)
  await page.waitForSelector('.hub')
  check((await sparksOnHub(page)) === afterTwo, 'progress is the same after a reload')
  check((await bodyColour()) === 'rgb(61, 139, 253)', 'Sparky’s look is remembered after a reload')

  // 8. The parent signs out. The student signs in with their own login and finds the same progress.
  await page.click('.topbar .btn:has-text("Grown-ups")')
  await page.click('.panel__actions .btn:has-text("Sign out")')
  await signIn(page, studentLogin)
  await page.waitForSelector('.hub')
  check((await page.locator('.hello__name').innerText()) === 'Hi, Maya', 'the student lands on their own missions')
  check((await sparksOnHub(page)) === afterTwo, 'the student sees the progress made on the parent’s sign-in')
  await page.click('.upnext .btn')
  await page.waitForSelector('.round')
  await page.waitForTimeout(300)
  await playRound(page, 'TTTTTTTT')
  await page.waitForSelector('.results')
  await page.click('.results .btn:has-text("Back to missions")')
  await page.waitForSelector('.hub')
  check((await sparksOnHub(page)) > afterTwo, 'a round played on the student’s own login is saved')
  await page.click('.topbar .btn:has-text("Grown-ups")')
  await page.waitForSelector('.parent')
  check((await page.locator('.recent li').count()) === 3, 'three rounds in the recent list')
  check((await page.locator('.panel__actions').innerText()).includes('All children') === false, 'a student is not offered other children')
  await page.click('.panel__actions .btn:has-text("Sign out")')
  await page.waitForSelector('#account-identifier')

  // 9. The teaching team reads progress and does not play (only when a staff sign-in is supplied).
  if (process.env.STAFF_LOGIN && process.env.STAFF_PASSWORD) {
    await signIn(page, process.env.STAFF_LOGIN, process.env.STAFF_PASSWORD)
    await page.waitForSelector('.picker')
    const listed = await page.locator('.picker').innerText()
    check(listed.includes('Maya Example') && !listed.includes('Leo'), 'staff see only students with practice turned on')
    await page.click('.picker__child:has-text("Maya Example")')
    await page.waitForSelector('.parent')
    check((await page.locator('.recent li').count()) === 3, 'staff see the student’s rounds')
    check((await page.locator('.hub').count()) === 0, 'staff are not shown missions to play')
    await shot(page, '8-teaching-desk')
    await page.click('.topbar .btn:has-text("All students")')
    await page.waitForSelector('.picker')
    await page.click('.topbar .btn:has-text("Sign out")')
    await page.waitForSelector('#account-identifier')
  }

  // 10. A separate browser profile is signed out and sees none of it.
  const other = await (await browser.newContext()).newPage()
  await other.goto(BASE)
  await other.waitForSelector('#account-identifier')
  check((await other.evaluate(() => fetch('/api/play/students').then(r => r.status))) === 401, 'a different browser is signed out')
} catch (error) {
  // Keep a picture of where it stopped, then fail.
  await shot(page, 'stopped-here').catch(() => {})
  throw error
} finally {
  await browser.close()
}
console.log(problems.length === 0 ? 'PORTAL PLAY-THROUGH OK' : `FOUND ${problems.length} PROBLEM(S)`)
process.exit(problems.length === 0 ? 0 : 1)
