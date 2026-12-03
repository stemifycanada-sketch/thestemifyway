import type { Rng } from '../rng.ts';
import type { Draft, Rich, SkillInfo } from '../types.ts';
import { BLANK, em } from '../format.ts';
import { shuffledChoice, TIMES, type SkillDef } from './define.ts';

/**
 * Skills built from a table of facts instead of hand-written generators.
 * One table gives three levels and many different questions, and every answer
 * is read straight from the table, so a fact only has to be right once.
 */

export type Meta = Omit<SkillInfo, 'levels'>;

/** Catalogue entry for a table-built skill, in one line. */
export const meta = (id: string, grade: number, strand: SkillInfo['strand'], topic: string, title: string, goal: string): Meta => ({ id, grade, strand, topic, title, goal });
const cap = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
const sentence = (text: string): string => (/[.!?]$/.test(text) ? text : text + '.');
const article = (noun: string): string => (/^[aeiou]/i.test(noun) ? 'an' : 'a');

/** Pick `count` different entries, none equal to `not`. */
function others<T>(rng: Rng, pool: readonly T[], count: number, not: readonly T[] = []): T[] {
  return rng.shuffle(pool.filter((entry) => !not.includes(entry))).slice(0, count);
}

/* ---------- Sorting things into groups ---------- */

export interface Group {
  /** Singular name as it reads after "a" or "an": "mammal", "physical change", "sign of winter". */
  name: string;
  /** Short answer label, when the name is a phrase: "Winter" for "sign of winter". */
  label?: string;
  /** Plural, when adding "s" is not right. */
  plural?: string;
  /** One sentence that says what puts something in this group. */
  about: string;
  members: string[];
}

/**
 * Level 1: which group does this belong to? Level 2: which of these is a ...?
 * Level 3: three belong together, which one does not?
 * Every member must belong to exactly one group, and each group needs at least three members.
 */
export function classify(meta: Meta, ask: string, groups: Group[]): SkillDef {
  const plural = (group: Group): string => group.plural ?? group.name + 's';
  const label = (group: Group): string => group.label ?? cap(group.name);
  const why = (member: string, group: Group): Rich[] => [[`${cap(member)}: ${article(group.name)} ${group.name}.`], [sentence(group.about)]];
  return {
    ...meta,
    facts: { kind: 'classify', groups },
    levels: ['Sort it', 'Find one', 'Odd one out'],
    make(level, rng) {
      const group = rng.pick(groups);
      const rest = groups.filter((other) => other !== group);
      if (level === 1) {
        const member = rng.pick(group.members);
        const wrong = others(rng, rest, 3).map((other): Rich => [label(other)]);
        return { kind: 'choice', prompt: [ask + ' ', em(member)], ...shuffledChoice(rng, [label(group)], wrong), solution: { steps: why(member, group), answer: [label(group)] } };
      }
      const outsiders = rest.flatMap((other) => other.members.map((member) => ({ member, group: other })));
      if (level === 2) {
        const member = rng.pick(group.members);
        const wrong = others(rng, outsiders, 3);
        return {
          kind: 'choice',
          prompt: [`Which of these is ${article(group.name)} ${group.name}?`],
          ...shuffledChoice(rng, [cap(member)], wrong.map((entry): Rich => [cap(entry.member)])),
          solution: { steps: [...why(member, group), [`The others: ${wrong.map((entry) => `${entry.member} (${entry.group.name})`).join(', ')}.`]], answer: [cap(member)] },
        };
      }
      const insiders = others(rng, group.members, 3);
      const odd = rng.pick(outsiders);
      return {
        kind: 'choice',
        prompt: [`Three of these are ${plural(group)}. Which one is not?`],
        ...shuffledChoice(rng, [cap(odd.member)], insiders.map((member): Rich => [cap(member)])),
        solution: { steps: [...why(odd.member, odd.group), [`The other three are ${plural(group)}. ${sentence(group.about)}`]], answer: [cap(odd.member)] },
      };
    },
  };
}

/* ---------- Matching a term with what it means or does ---------- */

/**
 * Level 1: given the term, pick its description. Level 2: given the description, pick the term.
 * Level 3: pick the one correct pairing out of four. Needs at least five pairs, with no two descriptions alike.
 */
export function match(meta: Meta, askTerm: string, askDescription: string, pairs: Array<[term: string, description: string]>): SkillDef {
  return {
    ...meta,
    facts: { kind: 'match', pairs },
    levels: ['What it means', 'Name it', 'Spot the true pairing'],
    make(level, rng) {
      const [term, description] = rng.pick(pairs);
      const rest = others(rng, pairs, 3, pairs.filter((pair) => pair[0] === term));
      const steps: Rich[] = [[`${cap(term)}: ${sentence(description)}`]];
      if (level === 1) {
        return { kind: 'choice', prompt: [askTerm + ' ', em(term)], ...shuffledChoice(rng, [cap(description)], rest.map((pair): Rich => [cap(pair[1])])), solution: { steps, answer: [cap(description)] } };
      }
      if (level === 2) {
        return { kind: 'choice', prompt: [askDescription + ' ', em(description)], ...shuffledChoice(rng, [cap(term)], rest.map((pair): Rich => [cap(pair[0])])), solution: { steps, answer: [cap(term)] } };
      }
      // Wrong pairings put each of three other terms with a description that belongs to a different term.
      const wrong = rest.map((pair, index): Rich => [`${cap(pair[0])}: ${(rest[(index + 1) % rest.length] as [string, string])[1]}`]);
      return {
        kind: 'choice',
        prompt: ['Which pairing is correct?'],
        ...shuffledChoice(rng, [`${cap(term)}: ${description}`], wrong),
        solution: { steps: [...steps, ...rest.map((pair): Rich => [`${cap(pair[0])}: ${sentence(pair[1])}`])], answer: [`${cap(term)}: ${description}`] },
      };
    },
  };
}

/* ---------- Formulas of the form  result = first x second ---------- */

export interface Quantity {
  name: string;
  symbol: string;
  unit: string;
  /** Whole-number range for this quantity at levels 1 and 2. Level 3 doubles the top. */
  range?: [min: number, max: number];
}

/**
 * Level 1: multiply to find the result. Level 2: divide to find the second quantity.
 * Level 3: divide to find the first, with larger numbers. All answers are whole numbers.
 */
export function formula(meta: Meta, result: Quantity, first: Quantity, second: Quantity, context: string): SkillDef {
  const law = `${result.symbol} = ${first.symbol} ${TIMES} ${second.symbol}`;
  const given = (q: Quantity, value: number): string => `${q.name} = ${value} ${q.unit}`;
  return {
    ...meta,
    facts: { kind: 'formula' },
    levels: [`Find the ${result.name}`, `Find the ${second.name}`, `Find the ${first.name}`],
    make(level, rng) {
      const [aMin, aMax] = first.range ?? [2, 12];
      const [bMin, bMax] = second.range ?? [2, 12];
      const a = rng.int(aMin, level === 3 ? aMax * 2 : aMax);
      const b = rng.int(bMin, level === 3 ? bMax * 2 : bMax);
      const c = a * b;
      const [unknown, knowns, value, steps] =
        level === 1
          ? ([result, [given(first, a), given(second, b)], c, [`${result.symbol} = ${a} ${TIMES} ${b} = ${c}`]] as const)
          : level === 2
            ? ([second, [given(result, c), given(first, a)], b, [`Rearrange: ${second.symbol} = ${result.symbol} ÷ ${first.symbol}`, `${second.symbol} = ${c} ÷ ${a} = ${b}`]] as const)
            : ([first, [given(result, c), given(second, b)], a, [`Rearrange: ${first.symbol} = ${result.symbol} ÷ ${second.symbol}`, `${first.symbol} = ${c} ÷ ${b} = ${a}`]] as const);
      return {
        kind: 'numeric',
        prompt: [`${context} ${cap(knowns[0])} and ${knowns[1]}. What is the ${unknown.name}? `, BLANK],
        answer: value,
        answerText: String(value),
        decimals: 0,
        suffix: unknown.unit,
        solution: { steps: [[`Use ${law}.`], ...steps.map((step): Rich => [step])], answer: [`${cap(unknown.name)} = ${value} ${unknown.unit}`] },
      };
    },
  };
}

/* ---------- Small helpers for hand-written generators ---------- */

/** A typed-number question. Answers are whole numbers, zero or more, so the keypad needs no minus key. */
export function ask(prompt: string | Rich, value: number, steps: string[], units: { prefix?: string; suffix?: string } = {}): Draft {
  if (!Number.isInteger(value) || value < 0) throw new Error(`Numeric answers must be whole and not negative, got ${value}`);
  const body: Rich = typeof prompt === 'string' ? [prompt + ' ', BLANK] : prompt;
  const shown = `${units.prefix ?? ''}${value}${units.suffix ? ' ' + units.suffix : ''}`;
  return { kind: 'numeric', prompt: body, answer: value, answerText: String(value), decimals: 0, ...units, solution: { steps: steps.map((step): Rich => [step]), answer: [shown] } };
}

/** A multiple-choice question. Extra or repeated wrong answers are dropped; at least three different ones must remain. */
export function choose(rng: Rng, prompt: string | Rich, correct: string, wrong: string[], steps: string[]): Draft {
  const unique = [...new Set(wrong)].filter((option) => option !== correct).slice(0, 3);
  if (unique.length < 3) throw new Error(`Need three different wrong answers for "${correct}"`);
  return { kind: 'choice', prompt: typeof prompt === 'string' ? [prompt] : prompt, ...shuffledChoice(rng, [correct], unique.map((option): Rich => [option])), solution: { steps: steps.map((step): Rich => [step]), answer: [correct] } };
}

const SUPERSCRIPT = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const SUBSCRIPT = '₀₁₂₃₄₅₆₇₈₉';
/** 12 as a raised exponent. A leading minus is kept. */
export const sup = (n: number): string => (n < 0 ? '⁻' : '') + String(Math.abs(n)).replace(/\d/g, (digit) => SUPERSCRIPT[Number(digit)] as string);
export const sub = (n: number): string => String(n).replace(/\d/g, (digit) => SUBSCRIPT[Number(digit)] as string);
/** A number with a proper minus sign. */
export const signed = (n: number): string => (n < 0 ? `−${-n}` : String(n));
/** A negative number in brackets, as written inside a sum: 5 + (−3). */
export const bracketed = (n: number): string => (n < 0 ? `(−${-n})` : String(n));

/**
 * Write a polynomial from its coefficients, highest power first: poly([1, -5, 6]) is "x² − 5x + 6".
 * Zero terms are left out and a coefficient of 1 is not written.
 */
export function poly(coefficients: number[], variable = 'x'): string {
  const degree = coefficients.length - 1;
  let out = '';
  coefficients.forEach((coefficient, index) => {
    if (coefficient === 0) return;
    const power = degree - index;
    const size = Math.abs(coefficient);
    const letters = power === 0 ? '' : variable + (power === 1 ? '' : sup(power));
    const term = (size === 1 && power > 0 ? '' : String(size)) + letters;
    out += out === '' ? (coefficient < 0 ? '−' : '') + term : (coefficient < 0 ? ' − ' : ' + ') + term;
  });
  return out === '' ? '0' : out;
}

/** (x + 3) or (x − 3). */
export const factor = (root: number, variable = 'x'): string => `(${variable} ${root < 0 ? '−' : '+'} ${Math.abs(root)})`;
