import { createRng, hashSeed } from '../rng.ts';
import { STRANDS, type Item, type SkillInfo, type SubjectId } from '../types.ts';
import { functionMachine, solveEquations } from './algebra.ts';
import { decAddSub, decOrder, decPlaceValue } from './decimals.ts';
import type { SkillDef } from './define.ts';
import { fracAdd, fracCompare, fracEquivalent, fracNumberLine, fracShade } from './fractions.ts';
import { areaPerimeter, dataCentre, makingChange, metricConvert, probability } from './measurement-data.ts';
import { divFacts, divRemainders, multFacts, multMultiDigit, orderOfOperations } from './operations.ts';
import { MATH_INTERMEDIATE } from './math-intermediate.ts';
import { MATH_PRIMARY } from './math-primary.ts';
import { MATH_SECONDARY } from './math-secondary.ts';
import { percentOf, ratioEquivalent } from './proportions.ts';
import { SCIENCE_ELEMENTARY } from './science-elementary.ts';
import { SCIENCE_SECONDARY } from './science-secondary.ts';

/**
 * The catalogue: math and science for Grades 1 to 12, in teaching order within each topic.
 * Grades 4 to 6 math is the deepest part. Every other grade has a starter set.
 * Grade tags are provisional until skills are keyed to the curriculum data in the repo.
 */
export const SKILLS: readonly SkillDef[] = [
  ...MATH_PRIMARY,
  multFacts,
  divFacts,
  multMultiDigit,
  divRemainders,
  orderOfOperations,
  fracShade,
  fracEquivalent,
  fracCompare,
  fracNumberLine,
  fracAdd,
  decPlaceValue,
  decOrder,
  decAddSub,
  percentOf,
  ratioEquivalent,
  functionMachine,
  solveEquations,
  areaPerimeter,
  metricConvert,
  dataCentre,
  probability,
  makingChange,
  ...MATH_INTERMEDIATE,
  ...MATH_SECONDARY,
  ...SCIENCE_ELEMENTARY,
  ...SCIENCE_SECONDARY,
];

export const subjectOf = (skill: Pick<SkillInfo, 'strand'>): SubjectId => STRANDS[skill.strand].subject;

/** The skills placed in one grade for one subject, in teaching order. */
export function skillsFor(grade: number, subject: SubjectId): SkillDef[] {
  return SKILLS.filter((skill) => skill.grade === grade && subjectOf(skill) === subject);
}

const BY_ID = new Map(SKILLS.map((skill) => [skill.id, skill]));

export function getSkill(skillId: string): SkillDef {
  const skill = BY_ID.get(skillId);
  if (!skill) throw new Error(`Unknown skill: ${skillId}`);
  return skill;
}

/** Catalogue entries without the generator, safe to serialise. */
export function listSkills(): SkillInfo[] {
  return SKILLS.map(({ id, title, goal, strand, topic, grade, levels }) => ({ id, title, goal, strand, topic, grade, levels }));
}

/**
 * Build the item for (skill, level, seed). Same inputs, same item, on any machine.
 * Level is 1-based and clamped to the skill's range.
 */
export function generateItem(skillId: string, level: number, seed: number): Item {
  const skill = getSkill(skillId);
  const safeLevel = Math.min(Math.max(1, Math.trunc(level)), skill.levels.length);
  const safeSeed = seed >>> 0;
  const rng = createRng(hashSeed(skillId, safeLevel, safeSeed));
  const draft = skill.make(safeLevel, rng);
  return { ...draft, id: `${skillId}:${safeLevel}:${safeSeed}`, skillId, level: safeLevel, seed: safeSeed } as Item;
}

/** Re-create an item from its id, e.g. on the server when verifying an answer. */
export function itemFromId(id: string): Item {
  const [skillId, level, seed] = id.split(':');
  if (!skillId || !level || !seed || !/^\d+$/.test(level) || !/^\d+$/.test(seed)) throw new Error(`Bad item id: ${id}`);
  return generateItem(skillId, Number(level), Number(seed));
}

/**
 * The parts of an item that are safe to send to a client that should not see the
 * answer yet (used when the server, not the device, is the one generating).
 */
export function toPublicItem(item: Item): Record<string, unknown> {
  const { solution: _solution, ...rest } = item as Item & { answer?: unknown; answerText?: unknown; target?: unknown; answerTick?: unknown };
  const copy: Record<string, unknown> = { ...rest };
  delete copy.answer;
  delete copy.answerText;
  delete copy.answerTick;
  delete copy.target;
  return copy;
}

export type { SkillDef } from './define.ts';
