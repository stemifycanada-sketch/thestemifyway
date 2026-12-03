import { richToText } from './format.ts';
import { applyAnswer, applyReview, isReviewDue, masteryOf, newProgress, type MasteryEvent, type SkillProgress } from './mastery.ts';
import { REWARDS, roundStars, sparksFor, type ItemRole } from './rewards.ts';
import { hashSeed } from './rng.ts';
import { generateItem, getSkill, SKILLS } from './skills/index.ts';
import { STRANDS, type Item, type SubjectId } from './types.ts';

/**
 * A round is a short set of questions on one skill.
 *
 * Everything here is a pure function of (config, starting progress, answers so
 * far), so the server can replay a round from the same inputs and arrive at the
 * same questions, the same mastery and the same sparks as the device did.
 */

export interface RoundConfig {
  skillId: string;
  /** Unsigned 32-bit seed. Issued by the server in production. */
  seed: number;
  /** Number of questions. */
  length: number;
  /** practice moves mastery; review is a spaced check on a mastered skill. */
  mode: 'practice' | 'review';
}

export interface AnswerRecord {
  itemId: string;
  level: number;
  role: ItemRole;
  correct: boolean;
  sparks: number;
  /** Time taken, in milliseconds. */
  ms: number;
}

export interface RoundState {
  config: RoundConfig;
  levelCount: number;
  /** Questions answered so far. */
  step: number;
  progress: SkillProgress;
  startProgress: SkillProgress;
  /** Second-chance questions waiting to be served. */
  retries: Array<{ step: number; level: number }>;
  /** Misses in a row on questions at the working level. */
  missRun: number;
  combo: number;
  bestCombo: number;
  sparks: number;
  answers: AnswerRecord[];
  events: MasteryEvent[];
  /** Fingerprint of the previous question, to avoid asking the same thing twice in a row. */
  lastSignature: string | null;
  /** Fingerprints of every question asked so far, so a round does not repeat itself. Absent in rounds started by an older version. */
  seen?: number[];
}

export const DEFAULT_ROUND_LENGTH = 8;
export const REVIEW_ROUND_LENGTH = 4;

export function startRound(config: RoundConfig, progress?: SkillProgress): RoundState {
  const skill = getSkill(config.skillId);
  const start = progress ?? newProgress(config.skillId);
  return {
    config: { ...config, seed: config.seed >>> 0 },
    levelCount: skill.levels.length,
    step: 0,
    progress: start,
    startProgress: start,
    retries: [],
    missRun: 0,
    combo: 0,
    bestCombo: 0,
    sparks: 0,
    answers: [],
    events: [],
    lastSignature: null,
    seen: [],
  };
}

export function isRoundOver(state: RoundState): boolean {
  return state.step >= state.config.length;
}

function planStep(state: RoundState): { role: ItemRole; level: number } {
  const top = state.levelCount;
  if (state.config.mode === 'review') return { role: 'main', level: top };
  const retry = state.retries.find((r) => r.step <= state.step);
  if (retry) return { role: 'retry', level: retry.level };
  const working = Math.min(state.progress.level, top);
  // Two misses in a row: step down one level for a single warm-up question.
  if (state.missRun >= 2 && working > 1) return { role: 'support', level: working - 1 };
  return { role: 'main', level: working };
}

/** The question for the current step, and why it is being asked. */
export function currentItem(state: RoundState): { item: Item; role: ItemRole } {
  if (isRoundOver(state)) throw new Error('The round is over');
  const { role, level } = planStep(state);
  let item = generateItem(state.config.skillId, level, hashSeed(state.config.seed, state.step));
  const seen = state.seen ?? [];
  // Look for a question this round has not asked yet. A small question pool can run out, so the search is bounded.
  for (let attempt = 1; attempt <= 12 && (signature(item) === state.lastSignature || seen.includes(questionKey(item))); attempt++) {
    item = generateItem(state.config.skillId, level, hashSeed(state.config.seed, state.step, attempt));
  }
  return { item, role };
}

/** What a question asks, ignoring the order its options are shown in. */
function questionKey(item: Item): number {
  const parts = item.kind === 'choice' ? item.options.map(richToText).sort() : item.kind === 'order' ? item.tiles.map(richToText).sort() : [];
  return hashSeed(item.kind, item.level, richToText(item.prompt), JSON.stringify(item.visual ?? null), parts.join('|'));
}

/** Everything the child sees in a question, as one string. Two items with the same signature are the same question. */
function signature(item: Item): string {
  const extra =
    item.kind === 'choice'
      ? item.options.map(richToText).join('|')
      : item.kind === 'order'
        ? item.tiles.map(richToText).join('|')
        : item.kind === 'shade'
          ? `${item.rows}x${item.cols}`
          : item.kind === 'numberline'
            ? String(item.divisions)
            : '';
  return [item.kind, item.level, richToText(item.prompt), JSON.stringify(item.visual ?? null), extra].join('~');
}

/**
 * Record whether the current question was answered correctly and move on.
 * Call with the result of grade(): only 'correct' and 'incorrect' are answers;
 * 'almost' and 'invalid' mean "ask again" and must not be submitted.
 */
export function submitAnswer(state: RoundState, correct: boolean, ms: number, now: number): { state: RoundState; record: AnswerRecord; events: MasteryEvent[] } {
  const { item, role } = currentItem(state);

  let progress = state.progress;
  let events: MasteryEvent[] = [];
  if (state.config.mode === 'practice') {
    ({ progress, events } = applyAnswer(progress, state.levelCount, item, correct, now));
  } else {
    progress = { ...progress, attempts: progress.attempts + 1, correct: progress.correct + (correct ? 1 : 0), lastPractisedAt: now };
  }

  const combo = correct ? state.combo + 1 : 0;
  const sparks = correct ? sparksFor(item.level, combo, role) : 0;
  const record: AnswerRecord = { itemId: item.id, level: item.level, role, correct, sparks, ms: Math.max(0, Math.round(ms)) };

  let retries = state.retries.filter((r) => !(role === 'retry' && r.step <= state.step));
  // A miss earns a second chance two questions later, if the round is long enough to fit it.
  if (!correct && role === 'main' && state.config.mode === 'practice' && state.step + 2 < state.config.length) {
    retries = [...retries, { step: state.step + 2, level: item.level }];
  }

  const missRun = role === 'support' ? 0 : correct ? 0 : role === 'main' ? state.missRun + 1 : state.missRun;

  return {
    state: {
      ...state,
      step: state.step + 1,
      progress,
      retries,
      missRun,
      combo,
      bestCombo: Math.max(state.bestCombo, combo),
      sparks: state.sparks + sparks,
      answers: [...state.answers, record],
      events: [...state.events, ...events],
      lastSignature: signature(item),
      seen: [...(state.seen ?? []), questionKey(item)],
    },
    record,
    events,
  };
}

export interface RoundSummary {
  skillId: string;
  mode: RoundConfig['mode'];
  total: number;
  correct: number;
  /** 1 to 3 stars for this round. */
  stars: 1 | 2 | 3;
  /** Sparks from answers. */
  answerSparks: number;
  /** Bonus sparks for finishing, and for a perfect round. */
  bonusSparks: number;
  totalSparks: number;
  bestCombo: number;
  masteryBefore: number;
  masteryAfter: number;
  skillStarsBefore: number;
  skillStarsAfter: number;
  events: MasteryEvent[];
  /** Only for review rounds. */
  reviewPassed?: boolean;
  /** Total answering time, in milliseconds. */
  ms: number;
}

/** Close a finished round: apply bonuses and, for reviews, the review result. */
export function finishRound(state: RoundState, now: number): { progress: SkillProgress; summary: RoundSummary } {
  if (!isRoundOver(state)) throw new Error('The round is not finished');
  const total = state.answers.length;
  const correct = state.answers.filter((a) => a.correct).length;
  const bonusSparks = REWARDS.complete + (correct === total ? REWARDS.perfect : 0);

  let progress = state.progress;
  let reviewPassed: boolean | undefined;
  if (state.config.mode === 'review') {
    ({ progress, passed: reviewPassed } = applyReview(progress, state.levelCount, correct, total, now));
  }

  return {
    progress,
    summary: {
      skillId: state.config.skillId,
      mode: state.config.mode,
      total,
      correct,
      stars: roundStars(correct, total),
      answerSparks: state.sparks,
      bonusSparks,
      totalSparks: state.sparks + bonusSparks,
      bestCombo: state.bestCombo,
      masteryBefore: masteryOf(state.startProgress, state.levelCount),
      masteryAfter: masteryOf(progress, state.levelCount),
      skillStarsBefore: state.startProgress.stars,
      skillStarsAfter: progress.stars,
      events: state.events,
      reviewPassed,
      ms: state.answers.reduce((sum, a) => sum + a.ms, 0),
    },
  };
}

/* ---------- What to play next ---------- */

export interface Suggestion {
  skillId: string;
  reason: 'review' | 'continue' | 'new';
  mode: RoundConfig['mode'];
}

/**
 * Pick what a child should do next: reviews that are due first, then the skill
 * they touched most recently and have not finished, then the next new skill for
 * their grade. Pass a subject to stay inside it. Returns up to `limit` suggestions, most useful first.
 */
export function suggestNext(progressBySkill: Readonly<Record<string, SkillProgress | undefined>>, now: number, grade?: number, limit = 3, subject?: SubjectId): Suggestion[] {
  const out: Suggestion[] = [];
  const all = SKILLS.filter((skill) => subject === undefined || STRANDS[skill.strand].subject === subject).map((skill) => ({ skill, progress: progressBySkill[skill.id] }));

  const due = all
    .filter(({ progress }) => progress && isReviewDue(progress, now))
    .sort((p, q) => (p.progress!.review!.dueAt as number) - (q.progress!.review!.dueAt as number));
  for (const { skill } of due) out.push({ skillId: skill.id, reason: 'review', mode: 'review' });

  const inProgress = all
    .filter(({ skill, progress }) => progress && progress.attempts > 0 && progress.cleared < skill.levels.length)
    .sort((p, q) => (q.progress!.lastPractisedAt ?? 0) - (p.progress!.lastPractisedAt ?? 0));
  for (const { skill } of inProgress) out.push({ skillId: skill.id, reason: 'continue', mode: 'practice' });

  const fresh = all.filter(({ progress }) => !progress || progress.attempts === 0);
  // New work comes only from the student's own grade: a Grade 11 student is never handed Grade 5 questions as "something new".
  const forGrade = grade === undefined ? fresh : fresh.filter(({ skill }) => skill.grade === grade);
  for (const { skill } of forGrade) out.push({ skillId: skill.id, reason: 'new', mode: 'practice' });

  return out.slice(0, limit);
}
