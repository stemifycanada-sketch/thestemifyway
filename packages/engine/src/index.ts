/**
 * @stemify/engine
 *
 * Questions, grading, mastery and rewards for Stemify Play.
 * No dependencies and no I/O: the same code runs in the browser and in the API.
 */

export * from './types.ts';
export { createRng, hashSeed, type Rng } from './rng.ts';
export { BLANK, em, fmtInt, fmtMoney, fmtScaled, frac, gcd, lcm, mixed, parseNumber, plural, richToText, simplify, MINUS, THIN_SPACE } from './format.ts';
export { grade, guessChance } from './grade.ts';
export { generateItem, getSkill, itemFromId, listSkills, SKILLS, skillsFor, subjectOf, toPublicItem, type SkillDef } from './skills/index.ts';
export { applyAnswer, applyReview, isReviewDue, MASTERY, masteryOf, newProgress, stageOf, type MasteryEvent, type SkillProgress, type Stage } from './mastery.ts';
export { dayStreak, playerLevel, REWARDS, roundStars, shiftDay, sparksFor, sparksToReach, type ItemRole } from './rewards.ts';
export {
  currentItem,
  DEFAULT_ROUND_LENGTH,
  finishRound,
  isRoundOver,
  REVIEW_ROUND_LENGTH,
  startRound,
  submitAnswer,
  suggestNext,
  type AnswerRecord,
  type RoundConfig,
  type RoundState,
  type RoundSummary,
  type Suggestion,
} from './round.ts';
