import assert from 'node:assert/strict';
import test from 'node:test';
import {
  STRANDS,
  applyAnswer,
  applyReview,
  createRng,
  currentItem,
  dayStreak,
  finishRound,
  fmtInt,
  fmtMoney,
  fmtScaled,
  generateItem,
  grade,
  hashSeed,
  isReviewDue,
  isRoundOver,
  MASTERY,
  masteryOf,
  newProgress,
  parseNumber,
  playerLevel,
  REWARDS,
  roundStars,
  shiftDay,
  simplify,
  SKILLS,
  sparksFor,
  sparksToReach,
  stageOf,
  startRound,
  submitAnswer,
  suggestNext,
  type RoundState,
  type SkillProgress,
} from '../src/index.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 22, 15, 0, 0);

/* ---------- rng ---------- */

test('rng is deterministic and stays in range', () => {
  const a = createRng(42);
  const b = createRng(42);
  for (let i = 0; i < 1000; i++) {
    const x = a.int(3, 9);
    assert.equal(x, b.int(3, 9));
    assert.ok(x >= 3 && x <= 9);
  }
  assert.notEqual(createRng(1).next(), createRng(2).next());
  assert.equal(hashSeed('mult-facts', 2, 7), hashSeed('mult-facts', 2, 7));
  assert.notEqual(hashSeed('mult-facts', 2, 7), hashSeed('mult-facts', 2, 8));
});

test('rng.int covers its whole range evenly enough', () => {
  const rng = createRng(7);
  const counts = new Map<number, number>();
  for (let i = 0; i < 6000; i++) {
    const x = rng.int(1, 6);
    counts.set(x, (counts.get(x) ?? 0) + 1);
  }
  for (let face = 1; face <= 6; face++) {
    const count = counts.get(face) ?? 0;
    assert.ok(count > 850 && count < 1150, `face ${face} came up ${count} times`);
  }
});

test('shuffle keeps every element', () => {
  const shuffled = createRng(3).shuffle([1, 2, 3, 4, 5, 6]);
  assert.deepEqual([...shuffled].sort(), [1, 2, 3, 4, 5, 6]);
});

/* ---------- formatting and parsing ---------- */

test('number formatting', () => {
  assert.equal(fmtInt(9500), '9500');
  assert.equal(fmtInt(12000), '12 000');
  assert.equal(fmtInt(1234567), '1 234 567');
  assert.equal(fmtScaled(347, 2), '3.47');
  assert.equal(fmtScaled(340, 2), '3.40');
  assert.equal(fmtScaled(340, 2, { trim: true }), '3.4');
  assert.equal(fmtScaled(300, 2, { trim: true }), '3');
  assert.equal(fmtScaled(5, 3), '0.005');
  assert.equal(fmtScaled(45, 1), '4.5');
  assert.equal(fmtMoney(365), '$3.65');
  assert.equal(fmtMoney(1200), '$12.00');
  assert.deepEqual(simplify(18, 24), [3, 4]);
});

test('parseNumber reads what kids type', () => {
  assert.equal(parseNumber('56'), 56);
  assert.equal(parseNumber(' 6.15 '), 6.15);
  assert.equal(parseNumber('.5'), 0.5);
  assert.equal(parseNumber('5.'), 5);
  assert.equal(parseNumber('12 000'), 12000);
  assert.equal(parseNumber('12 000'), 12000);
  assert.equal(parseNumber('1,000'), 1000);
  assert.equal(parseNumber('$3.65'), 3.65);
  assert.equal(parseNumber('25%'), 25);
  assert.equal(parseNumber('−2'), -2);
  assert.equal(parseNumber(''), null);
  assert.equal(parseNumber('abc'), null);
  assert.equal(parseNumber('1.2.3'), null);
  assert.equal(parseNumber('1,5'), null);
  assert.equal(parseNumber('.'), null);
});

/* ---------- grading edge cases ---------- */

test('grading handles odd input without crashing', () => {
  const numeric = generateItem('mult-facts', 1, 1);
  assert.equal(grade(numeric, { kind: 'choice', index: 0 }).status, 'invalid');
  assert.equal(grade(numeric, { kind: 'numeric', text: 'seven' }).status, 'invalid');

  const choice = generateItem('frac-compare', 1, 1);
  assert.equal(grade(choice, { kind: 'choice', index: 99 }).status, 'invalid');
  assert.equal(grade(choice, { kind: 'choice', index: 1.5 }).status, 'invalid');

  const shade = generateItem('frac-shade', 1, 1);
  if (shade.kind === 'shade') {
    const doubled = Array.from({ length: shade.target }, (_, i) => i).flatMap((c) => [c, c]);
    assert.equal(grade(shade, { kind: 'shade', cells: doubled }).status, 'correct', 'a cell tapped twice in the list counts once');
    assert.equal(grade(shade, { kind: 'shade', cells: [-1, 999] }).status, 'invalid');
  }

  const line = generateItem('frac-numberline', 1, 1);
  assert.equal(grade(line, { kind: 'numberline', tick: 99 }).status, 'invalid');

  const order = generateItem('dec-order', 1, 1);
  assert.equal(grade(order, { kind: 'order', order: [0, 0, 0] }).status, 'invalid');
});

test('fractions accept any equal value unless lowest terms are asked for', () => {
  const sum = generateItem('frac-add', 1, 5);
  assert.equal(sum.kind, 'fraction');
  if (sum.kind === 'fraction') {
    const [n, d] = sum.answer;
    assert.equal(grade(sum, { kind: 'fraction', n: String(n * 3), d: String(d * 3) }).status, 'correct');
    assert.equal(grade(sum, { kind: 'fraction', n: ' ' + n + ' ', d: String(d) }).status, 'correct');
    assert.equal(grade(sum, { kind: 'fraction', n: '1.5', d: '3' }).status, 'invalid');
  }
});

/* ---------- mastery ---------- */

/** Answer `count` fresh questions at the working level, all right or all wrong. */
function drill(progress: SkillProgress, skillId: string, count: number, correct: boolean, startSeed = 0): SkillProgress {
  let p = progress;
  for (let i = 0; i < count; i++) {
    const item = generateItem(skillId, p.level, startSeed + i);
    p = applyAnswer(p, 3, item, correct, NOW).progress;
  }
  return p;
}

test('a new skill starts at zero', () => {
  const p = newProgress('mult-facts');
  assert.equal(masteryOf(p, 3), 0);
  assert.equal(stageOf(p, 3), 'new');
  assert.equal(p.stars, 0);
});

test('typed answers clear a level in exactly the minimum number of attempts', () => {
  let p = newProgress('mult-facts');
  p = drill(p, 'mult-facts', MASTERY.minAttempts - 1, true);
  assert.equal(p.cleared, 0, 'not cleared one attempt early');
  assert.ok(masteryOf(p, 3) < 34);
  p = drill(p, 'mult-facts', 1, true, 50);
  assert.equal(p.cleared, 1);
  assert.equal(p.level, 2);
  assert.equal(p.stars, 1);
  assert.equal(masteryOf(p, 3), 33);
});

test('a perfect run masters a three-level skill in twelve answers and schedules a review', () => {
  const p = drill(newProgress('mult-facts'), 'mult-facts', 12, true);
  assert.equal(p.cleared, 3);
  assert.equal(masteryOf(p, 3), 100);
  assert.equal(stageOf(p, 3), 'mastered');
  assert.equal(p.review?.dueAt, NOW + 2 * DAY);
});

test('mastery rises with every right answer and never passes a level boundary early', () => {
  let p = newProgress('dec-add-sub');
  let last = 0;
  for (let i = 0; i < 12; i++) {
    p = drill(p, 'dec-add-sub', 1, true, i);
    const m = masteryOf(p, 3);
    assert.ok(m >= last, `mastery fell from ${last} to ${m} after a right answer`);
    last = m;
  }
});

test('one miss is cheap: recovered within two right answers, and never below a cleared level', () => {
  let p = drill(newProgress('mult-facts'), 'mult-facts', 7, true); // level 1 cleared, three right at level 2
  assert.equal(p.cleared, 1);
  const before = masteryOf(p, 3);
  const beforeEstimate = p.pKnown;

  p = drill(p, 'mult-facts', 1, false, 100);
  const afterMiss = masteryOf(p, 3);
  assert.ok(afterMiss >= 33, 'mastery stays at or above the cleared level');
  assert.ok(before - afterMiss <= 15, `one miss cost ${before - afterMiss} points`);
  assert.equal(p.stars, 1, 'stars are never taken away');

  p = drill(p, 'mult-facts', 2, true, 200);
  assert.ok(p.pKnown >= beforeEstimate || p.cleared === 2, 'two right answers recover the estimate');
});

test('even a long run of misses cannot drop below what was cleared', () => {
  let p = drill(newProgress('mult-facts'), 'mult-facts', 8, true);
  assert.equal(p.cleared, 2);
  p = drill(p, 'mult-facts', 10, false, 300);
  assert.equal(p.cleared, 2);
  assert.equal(masteryOf(p, 3), 67);
  assert.equal(p.stars, 2);
});

test('lucky taps count for less than typed answers', () => {
  // frac-compare level 1 is a two-option choice; mult-facts is typed.
  const typed = drill(newProgress('mult-facts'), 'mult-facts', 2, true).pKnown;
  const tapped = drill(newProgress('frac-compare'), 'frac-compare', 2, true).pKnown;
  assert.ok(tapped < typed, `tapped ${tapped} should trail typed ${typed}`);
});

test('easier warm-up questions do not move the estimate', () => {
  let p = drill(newProgress('mult-facts'), 'mult-facts', 4, true);
  assert.equal(p.level, 2);
  const support = generateItem('mult-facts', 1, 999);
  const after = applyAnswer(p, 3, support, true, NOW).progress;
  assert.equal(after.pKnown, p.pKnown);
  assert.equal(after.levelAttempts, p.levelAttempts);
  assert.equal(after.attempts, p.attempts + 1);
  p = after;
});

test('spaced review: passing pushes the next review out, failing re-opens the top level', () => {
  const mastered = drill(newProgress('mult-facts'), 'mult-facts', 12, true);
  assert.equal(isReviewDue(mastered, NOW + DAY), false);
  assert.equal(isReviewDue(mastered, NOW + 2 * DAY), true);

  const first = applyReview(mastered, 3, 4, 4, NOW + 2 * DAY);
  assert.equal(first.passed, true);
  assert.equal(first.progress.review?.passed, 1);
  assert.equal(first.progress.review?.dueAt, NOW + 2 * DAY + 7 * DAY);
  assert.equal(stageOf(first.progress, 3), 'mastered');

  const second = applyReview(first.progress, 3, 3, 4, NOW + 9 * DAY);
  assert.equal(second.passed, true, '3 of 4 passes');
  assert.equal(stageOf(second.progress, 3), 'locked-in');
  assert.equal(second.progress.review?.dueAt, NOW + 9 * DAY + 21 * DAY);

  const failed = applyReview(second.progress, 3, 2, 4, NOW + 30 * DAY);
  assert.equal(failed.passed, false);
  assert.equal(failed.progress.cleared, 2);
  assert.equal(failed.progress.level, 3);
  assert.equal(failed.progress.stars, 3, 'stars survive a failed review');
  assert.equal(failed.progress.review?.dueAt, null);
  assert.equal(isReviewDue(failed.progress, NOW + 400 * DAY), false);
  assert.ok(masteryOf(failed.progress, 3) >= 67);

  // A few right answers win it back, and the review history is kept.
  const back = drill(failed.progress, 'mult-facts', 4, true, 500);
  assert.equal(back.cleared, 3);
  assert.equal(back.review?.passed, 1);
  assert.notEqual(back.review?.dueAt, null);
});

/* ---------- rewards ---------- */

test('sparks reward level and streaks, and are capped', () => {
  assert.equal(sparksFor(1, 1, 'main'), 10);
  assert.equal(sparksFor(1, 2, 'main'), 12);
  assert.equal(sparksFor(3, 1, 'main'), 30);
  assert.equal(sparksFor(1, 50, 'main'), 10 + REWARDS.comboCap * REWARDS.comboStep);
  assert.equal(sparksFor(3, 4, 'retry'), REWARDS.assisted);
  assert.equal(sparksFor(2, 1, 'support'), REWARDS.assisted);
});

test('player levels', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(sparksToReach), [0, 100, 250, 450, 700]);
  assert.deepEqual(playerLevel(0), { level: 1, into: 0, span: 100 });
  assert.deepEqual(playerLevel(99), { level: 1, into: 99, span: 100 });
  assert.deepEqual(playerLevel(100), { level: 2, into: 0, span: 150 });
  assert.deepEqual(playerLevel(460), { level: 4, into: 10, span: 250 });
});

test('round stars', () => {
  assert.equal(roundStars(8, 8), 3);
  assert.equal(roundStars(7, 8), 2);
  assert.equal(roundStars(6, 8), 2);
  assert.equal(roundStars(5, 8), 1);
  assert.equal(roundStars(0, 8), 1);
});

test('day streaks count back from today and survive until the end of the next day', () => {
  assert.equal(shiftDay('2026-03-01', -1), '2026-02-28');
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDay('2026-01-01', -1), '2025-12-31');
  assert.equal(shiftDay('2026-11-30', 1), '2026-12-01');

  const days = ['2026-11-19', '2026-11-20', '2026-11-21'];
  assert.equal(dayStreak(days, '2026-11-21'), 3);
  assert.equal(dayStreak(days, '2026-11-22'), 3, 'still alive the day after');
  assert.equal(dayStreak(days, '2026-11-23'), 0, 'gone after a missed day');
  assert.equal(dayStreak(['2026-11-18', '2026-11-20'], '2026-11-20'), 1);
  assert.equal(dayStreak([], '2026-11-20'), 0);
});

/* ---------- rounds ---------- */

function play(state: RoundState, pattern: boolean[]): RoundState {
  let s = state;
  for (const correct of pattern) s = submitAnswer(s, correct, 3000, NOW).state;
  return s;
}

test('a round replays identically from the same seed and answers', () => {
  const config = { skillId: 'dec-add-sub', seed: 123456, length: 8, mode: 'practice' as const };
  const pattern = [true, false, true, true, false, true, true, true];
  const ids = (state: RoundState): string[] => state.answers.map((a) => `${a.itemId}/${a.role}/${a.sparks}`);
  const a = play(startRound(config), pattern);
  const b = play(startRound(config), pattern);
  assert.deepEqual(ids(a), ids(b));
  assert.deepEqual(a.progress, b.progress);
  assert.ok(isRoundOver(a));
  assert.throws(() => currentItem(a), /over/);

  const other = play(startRound({ ...config, seed: 654321 }), pattern);
  assert.notDeepEqual(ids(a), ids(other), 'a different seed gives different questions');
});

test('a miss comes back as a second chance two questions later', () => {
  let s = startRound({ skillId: 'mult-facts', seed: 9, length: 8, mode: 'practice' });
  s = play(s, [true, false, true]);
  const { role, item } = currentItem(s);
  assert.equal(role, 'retry');
  assert.equal(item.level, 1);
  s = submitAnswer(s, true, 2000, NOW).state;
  assert.equal(s.answers[3]?.sparks, REWARDS.assisted);
  assert.equal(currentItem(s).role, 'main');
});

test('two misses in a row at a higher level bring one easier warm-up', () => {
  const ready = drill(newProgress('mult-facts'), 'mult-facts', 4, true);
  assert.equal(ready.level, 2);
  let s = startRound({ skillId: 'mult-facts', seed: 77, length: 8, mode: 'practice' }, ready);
  s = play(s, [false, false]);
  assert.equal(currentItem(s).role, 'retry', 'the first second chance is due');
  s = play(s, [false]);
  assert.equal(currentItem(s).role, 'retry', 'then the next one');
  s = play(s, [false]);
  const warmUp = currentItem(s);
  assert.equal(warmUp.role, 'support');
  assert.equal(warmUp.item.level, 1);
  s = play(s, [true]);
  assert.equal(currentItem(s).role, 'main');
  assert.equal(currentItem(s).item.level, 2);
  assert.equal(s.progress.cleared, 1, 'nothing already cleared was lost');
});

test('a second chance is only scheduled when the round has room for it', () => {
  let s = startRound({ skillId: 'mult-facts', seed: 5, length: 4, mode: 'practice' });
  s = play(s, [true, true, false]);
  assert.equal(s.retries.length, 0);
});

test('finishing a round adds the bonuses', () => {
  const perfect = finishRound(play(startRound({ skillId: 'mult-facts', seed: 1, length: 8, mode: 'practice' }), Array(8).fill(true)), NOW);
  assert.equal(perfect.summary.correct, 8);
  assert.equal(perfect.summary.stars, 3);
  assert.equal(perfect.summary.bonusSparks, REWARDS.complete + REWARDS.perfect);
  assert.equal(perfect.summary.totalSparks, perfect.summary.answerSparks + perfect.summary.bonusSparks);
  assert.equal(perfect.summary.bestCombo, 8);
  assert.equal(perfect.summary.masteryBefore, 0);
  assert.equal(perfect.summary.masteryAfter, 67, 'eight right answers clear two levels');
  assert.equal(perfect.summary.skillStarsAfter, 2);
  assert.deepEqual(perfect.summary.events, [{ type: 'level-cleared', level: 1 }, { type: 'level-cleared', level: 2 }]);

  const rough = finishRound(play(startRound({ skillId: 'mult-facts', seed: 1, length: 8, mode: 'practice' }), Array(8).fill(false)), NOW);
  assert.equal(rough.summary.stars, 1, 'finishing always earns a star');
  assert.equal(rough.summary.totalSparks, REWARDS.complete);
  assert.equal(rough.summary.masteryAfter, 0);
  assert.throws(() => finishRound(startRound({ skillId: 'mult-facts', seed: 1, length: 8, mode: 'practice' }), NOW), /not finished/);
});

test('no question is asked twice in a row', () => {
  for (const skillId of ['mult-facts', 'div-facts', 'frac-shade', 'percent-of', 'frac-compare']) {
    for (let seed = 0; seed < 60; seed++) {
      let s = startRound({ skillId, seed, length: 8, mode: 'practice' });
      let previous = '';
      while (!isRoundOver(s)) {
        const { item } = currentItem(s);
        const shown = JSON.stringify([item.prompt, item.visual ?? null, 'options' in item ? item.options : null]);
        assert.notEqual(shown, previous, `${skillId} seed ${seed} repeated a question`);
        previous = shown;
        s = submitAnswer(s, true, 1000, NOW).state;
      }
    }
  }
});

test('review rounds use the top level and apply the result at the end', () => {
  const mastered = drill(newProgress('mult-facts'), 'mult-facts', 12, true);
  let s = startRound({ skillId: 'mult-facts', seed: 31, length: 4, mode: 'review' }, mastered);
  assert.equal(currentItem(s).item.level, 3);
  s = play(s, [true, true, false, true]);
  assert.equal(s.retries.length, 0, 'reviews have no second chances');
  const done = finishRound(s, NOW + 2 * DAY);
  assert.equal(done.summary.reviewPassed, true);
  assert.equal(done.progress.review?.passed, 1);
  assert.equal(done.progress.cleared, 3);

  let weak = startRound({ skillId: 'mult-facts', seed: 32, length: 4, mode: 'review' }, mastered);
  weak = play(weak, [false, true, false, true]);
  const reopened = finishRound(weak, NOW + 2 * DAY);
  assert.equal(reopened.summary.reviewPassed, false);
  assert.equal(reopened.progress.cleared, 2);
  assert.equal(reopened.summary.masteryAfter, 67);
});

test('suggestions: reviews first, then unfinished work, then something new for the grade', () => {
  const mastered = drill(newProgress('mult-facts'), 'mult-facts', 12, true);
  const started = { ...drill(newProgress('frac-shade'), 'frac-shade', 2, true), lastPractisedAt: NOW - DAY };
  const startedLater = { ...drill(newProgress('dec-order'), 'dec-order', 2, true), lastPractisedAt: NOW };
  const all = { 'mult-facts': mastered, 'frac-shade': started, 'dec-order': startedLater };

  const early = suggestNext(all, NOW + DAY, 6, 4);
  assert.deepEqual(early.map((s) => s.reason), ['continue', 'continue', 'new', 'new'], 'the review is not due yet');
  assert.equal(early[0]?.skillId, 'dec-order', 'most recent first');
  assert.equal(SKILLS.find((skill) => skill.id === early[2]?.skillId)?.grade, 6, 'new skills start with the child’s grade');

  // New work only ever comes from the student's own grade, in the subject asked for.
  for (let grade = 1; grade <= 12; grade++) {
    for (const subject of ['math', 'science'] as const) {
      const fresh = suggestNext({}, NOW, grade, 99, subject);
      assert.ok(fresh.length >= 3, `Grade ${grade} ${subject} has something new`);
      for (const suggestion of fresh) {
        const skill = SKILLS.find((entry) => entry.id === suggestion.skillId);
        assert.equal(skill?.grade, grade, `${suggestion.skillId} is offered to Grade ${grade}`);
        assert.equal(STRANDS[skill!.strand].subject, subject);
      }
    }
  }
  assert.deepEqual(suggestNext({}, NOW, 0, 5), [], 'a grade with no content gets nothing, not another grade’s work');
  // Work already started is still offered, whatever grade it belongs to.
  assert.equal(suggestNext(all, NOW + DAY, 11, 1, 'math')[0]?.skillId, 'dec-order');
  assert.equal(suggestNext(all, NOW + DAY, 11, 1, 'science')[0]?.reason, 'new');

  const later = suggestNext(all, NOW + 3 * DAY, 6, 4);
  assert.deepEqual(later[0], { skillId: 'mult-facts', reason: 'review', mode: 'review' });

  assert.equal(suggestNext({}, NOW, 4, 1)[0]?.skillId, 'mult-facts');
});

test('round state survives being stored as JSON between answers', () => {
  // The API keeps RoundState in a jsonb column and advances it one answer at a time.
  const config = { skillId: 'frac-add', seed: 2026, length: 8, mode: 'practice' as const };
  let live = play(startRound(config), [true, false, true]);
  let stored = JSON.parse(JSON.stringify(live)) as RoundState;
  assert.deepEqual(stored, live);
  assert.deepEqual(currentItem(stored), currentItem(live));
  const rest = [true, true, false, true, true];
  live = play(live, rest);
  stored = play(stored, rest);
  assert.deepEqual(finishRound(stored, NOW), finishRound(live, NOW));
});
