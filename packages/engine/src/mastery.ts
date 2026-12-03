import { guessChance } from './grade.ts';
import type { Item } from './types.ts';

/**
 * Mastery model.
 *
 * Each skill has a few difficulty levels. For the level a child is working on we
 * keep a running estimate of how likely it is that they have it down (Bayesian
 * knowledge tracing). Design goals, in order:
 *
 * 1. A mistake costs little. One miss is usually recovered by the next one or two
 *    right answers, and mastery can never fall below a level already cleared.
 * 2. Lucky taps count for less: the chance of guessing is part of the update.
 * 3. "Mastered" means more than a good day. A mastered skill comes back for short
 *    spaced reviews, and only reviews that go well lock it in.
 */

export const MASTERY = {
  /** Starting estimate for a brand-new skill. */
  pInit: 0.3,
  /** Starting estimate for the next level after clearing one. */
  pCarry: 0.4,
  /** Chance of the idea clicking on any single attempt. */
  pLearn: 0.15,
  /** Chance of a careless miss by a child who does know it. */
  pSlip: 0.15,
  /** Estimate needed to clear a level. */
  pClear: 0.95,
  /** Graded answers needed at a level before it can clear. */
  minAttempts: 4,
  /** Days until each spaced review, by number of reviews already passed. */
  reviewIntervalsDays: [2, 7, 21, 60],
  /** Share of review questions that must be right to pass. */
  reviewPassRate: 0.75,
  /** Passed reviews needed before a skill counts as locked in. */
  lockedInAfter: 2,
  /** Estimate a skill restarts from when a review goes badly. */
  pReopen: 0.6,
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface SkillProgress {
  skillId: string;
  /** Working level, 1-based. */
  level: number;
  /** Levels cleared and still held. */
  cleared: number;
  /** Most levels ever cleared. One star each, never taken away. */
  stars: number;
  /** Estimate for the working level, 0..1. */
  pKnown: number;
  /** Graded answers at the working level since it was entered. */
  levelAttempts: number;
  attempts: number;
  correct: number;
  /** Epoch milliseconds of the last answer, or null. */
  lastPractisedAt: number | null;
  /** Set once every level is cleared. dueAt is null while the skill is re-opened after a failed review. */
  review: { passed: number; dueAt: number | null } | null;
}

export type MasteryEvent = { type: 'level-cleared'; level: number } | { type: 'mastered' };

export type Stage = 'new' | 'learning' | 'practising' | 'strong' | 'mastered' | 'locked-in';

export function newProgress(skillId: string): SkillProgress {
  return {
    skillId,
    level: 1,
    cleared: 0,
    stars: 0,
    pKnown: MASTERY.pInit,
    levelAttempts: 0,
    attempts: 0,
    correct: 0,
    lastPractisedAt: null,
    review: null,
  };
}

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));

/**
 * Mastery as a whole number from 0 to 100.
 * Each cleared level is an equal slice; the working level adds a partial slice
 * that grows with the estimate and with the amount of evidence behind it.
 */
export function masteryOf(progress: SkillProgress, levelCount: number): number {
  if (progress.cleared >= levelCount) return 100;
  const evidence = Math.min(1, progress.levelAttempts / MASTERY.minAttempts);
  const estimate = clamp01((progress.pKnown - MASTERY.pInit) / (MASTERY.pClear - MASTERY.pInit));
  const within = Math.min(0.95, estimate * evidence);
  return Math.min(99, Math.round(((progress.cleared + within) / levelCount) * 100));
}

export function stageOf(progress: SkillProgress, levelCount: number): Stage {
  if (progress.attempts === 0) return 'new';
  if (progress.cleared >= levelCount) return (progress.review?.passed ?? 0) >= MASTERY.lockedInAfter ? 'locked-in' : 'mastered';
  const mastery = masteryOf(progress, levelCount);
  if (mastery < 34) return 'learning';
  if (mastery < 67) return 'practising';
  return 'strong';
}

function reviewDueAt(passed: number, now: number): number {
  const intervals = MASTERY.reviewIntervalsDays;
  const days = intervals[Math.min(passed, intervals.length - 1)] as number;
  return now + days * DAY_MS;
}

/**
 * Fold one practice answer into a skill's progress.
 * Only answers at the working level move the estimate. Easier "support" items
 * and extra practice on a mastered skill just update the counters.
 */
export function applyAnswer(
  progress: SkillProgress,
  levelCount: number,
  item: Item,
  correct: boolean,
  now: number,
): { progress: SkillProgress; events: MasteryEvent[] } {
  const next: SkillProgress = {
    ...progress,
    attempts: progress.attempts + 1,
    correct: progress.correct + (correct ? 1 : 0),
    lastPractisedAt: now,
  };
  const events: MasteryEvent[] = [];

  if (item.level !== progress.level || progress.cleared >= levelCount) return { progress: next, events };

  const p = progress.pKnown;
  const slip = MASTERY.pSlip;
  const guess = guessChance(item);
  const posterior = correct ? (p * (1 - slip)) / (p * (1 - slip) + (1 - p) * guess) : (p * slip) / (p * slip + (1 - p) * (1 - guess));
  next.pKnown = posterior + (1 - posterior) * MASTERY.pLearn;
  next.levelAttempts = progress.levelAttempts + 1;

  if (correct && next.pKnown >= MASTERY.pClear && next.levelAttempts >= MASTERY.minAttempts) {
    next.cleared = progress.level;
    next.stars = Math.max(progress.stars, next.cleared);
    events.push({ type: 'level-cleared', level: progress.level });
    if (progress.level < levelCount) {
      next.level = progress.level + 1;
      next.pKnown = MASTERY.pCarry;
      next.levelAttempts = 0;
    } else {
      const passed = progress.review?.passed ?? 0;
      next.review = { passed, dueAt: reviewDueAt(passed, now) };
      events.push({ type: 'mastered' });
    }
  }

  return { progress: next, events };
}

export function isReviewDue(progress: SkillProgress, now: number): boolean {
  return progress.review !== null && progress.review.dueAt !== null && progress.review.dueAt <= now;
}

/**
 * Close out a spaced review. A good review pushes the next one further away.
 * A poor one re-opens the top level for a little more practice; stars stay.
 */
export function applyReview(
  progress: SkillProgress,
  levelCount: number,
  correctCount: number,
  total: number,
  now: number,
): { progress: SkillProgress; passed: boolean } {
  const before = progress.review?.passed ?? 0;
  const passed = total > 0 && correctCount / total >= MASTERY.reviewPassRate;
  if (passed) {
    return { progress: { ...progress, review: { passed: before + 1, dueAt: reviewDueAt(before + 1, now) } }, passed };
  }
  return {
    progress: {
      ...progress,
      cleared: levelCount - 1,
      level: levelCount,
      pKnown: MASTERY.pReopen,
      levelAttempts: 0,
      review: { passed: Math.max(0, before - 1), dueAt: null },
    },
    passed,
  };
}
