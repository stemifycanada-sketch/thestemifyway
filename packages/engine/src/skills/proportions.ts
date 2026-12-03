import { BLANK, fmtInt, gcd } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { Rich } from '../types.ts';
import { drawUntil, TIMES, type SkillDef } from './define.ts';

/* ---------- Percent of a number ---------- */

interface PercentPlan {
  pct: number;
  /** Bases must be a multiple of this so the answer is a whole number. */
  multipleOf: number;
  maxMultiplier: number;
  explain: (base: number) => string[];
}

const half = (n: number): number => n / 2;

const PERCENT_PLANS: PercentPlan[][] = [
  [
    { pct: 50, multipleOf: 2, maxMultiplier: 100, explain: (b) => [`50% is half.`, `Half of ${b} is ${half(b)}.`] },
    { pct: 10, multipleOf: 10, maxMultiplier: 40, explain: (b) => [`10% is one tenth, so divide by 10.`, `${b} ÷ 10 = ${b / 10}`] },
    { pct: 25, multipleOf: 4, maxMultiplier: 50, explain: (b) => [`25% is a quarter: half, then half again.`, `Half of ${b} is ${half(b)}, and half of ${half(b)} is ${b / 4}.`] },
  ],
  [
    { pct: 1, multipleOf: 100, maxMultiplier: 9, explain: (b) => [`1% is one hundredth, so divide by 100.`, `${b} ÷ 100 = ${b / 100}`] },
    { pct: 5, multipleOf: 20, maxMultiplier: 20, explain: (b) => [`Find 10% first: ${b} ÷ 10 = ${b / 10}.`, `5% is half of that: ${b / 20}.`] },
    { pct: 20, multipleOf: 10, maxMultiplier: 30, explain: (b) => [`Find 10% first: ${b} ÷ 10 = ${b / 10}.`, `20% is double that: ${b / 5}.`] },
    { pct: 75, multipleOf: 4, maxMultiplier: 50, explain: (b) => [`75% is 50% + 25%.`, `50% of ${b} is ${half(b)} and 25% is ${b / 4}.`, `${half(b)} + ${b / 4} = ${(b * 3) / 4}`] },
  ],
  [
    { pct: 15, multipleOf: 20, maxMultiplier: 15, explain: (b) => [`15% is 10% + 5%.`, `10% of ${b} is ${b / 10} and 5% is half of that, ${b / 20}.`, `${b / 10} + ${b / 20} = ${(b * 15) / 100}`] },
    { pct: 30, multipleOf: 10, maxMultiplier: 30, explain: (b) => [`10% of ${b} is ${b / 10}.`, `30% is three of those: 3 ${TIMES} ${b / 10} = ${(b * 3) / 10}`] },
    { pct: 60, multipleOf: 10, maxMultiplier: 30, explain: (b) => [`60% is 50% + 10%.`, `50% of ${b} is ${half(b)} and 10% is ${b / 10}.`, `${half(b)} + ${b / 10} = ${(b * 6) / 10}`] },
    { pct: 35, multipleOf: 20, maxMultiplier: 15, explain: (b) => [`35% is three 10%s and one 5%.`, `10% of ${b} is ${b / 10}, so 30% is ${(b * 3) / 10}. 5% is ${b / 20}.`, `${(b * 3) / 10} + ${b / 20} = ${(b * 35) / 100}`] },
    { pct: 45, multipleOf: 20, maxMultiplier: 15, explain: (b) => [`45% is 50% take away 5%.`, `50% of ${b} is ${half(b)} and 5% is ${b / 20}.`, `${half(b)} − ${b / 20} = ${(b * 45) / 100}`] },
  ],
];

export const percentOf: SkillDef = {
  id: 'percent-of',
  title: 'Percent of a number',
  goal: 'Find a percent of a number with benchmark percents.',
  strand: 'number',
  topic: 'Percent',
  grade: 6,
  levels: ['50%, 25% and 10%', '1%, 5%, 20% and 75%', 'Built from benchmarks'],
  make(level, rng) {
    const plan = rng.pick(PERCENT_PLANS[level - 1] as PercentPlan[]);
    const base = plan.multipleOf * rng.int(plan.multipleOf >= 20 ? 1 : 2, plan.maxMultiplier);
    const result = (base * plan.pct) / 100;
    return {
      kind: 'numeric',
      prompt: [`${plan.pct}% of ${base} = `, BLANK],
      answer: result,
      answerText: String(result),
      decimals: 0,
      solution: { steps: plan.explain(base).map((s): Rich => [s]), answer: [`${plan.pct}% of ${base} = ${result}`] },
    };
  },
};

/* ---------- Ratios and rates ---------- */

interface Recipe {
  a: string;
  b: string;
  text: (a: number, b: number, more: number) => string;
}

const RECIPES: Recipe[] = [
  { a: 'cups of berries', b: 'cups of yogurt', text: (a, b, more) => `A smoothie uses ${a} cups of berries for every ${b} cups of yogurt. How many cups of berries go with ${more} cups of yogurt?` },
  { a: 'red beads', b: 'blue beads', text: (a, b, more) => `A bracelet pattern uses ${a} red beads for every ${b} blue beads. How many red beads go with ${more} blue beads?` },
  { a: 'scoops of drink mix', b: 'litres of water', text: (a, b, more) => `A sports drink needs ${a} scoops of mix for every ${b} litres of water. How many scoops are needed for ${more} litres?` },
  { a: 'cans of yellow paint', b: 'cans of blue paint', text: (a, b, more) => `To make green, a painter mixes ${a} cans of yellow with every ${b} cans of blue. How many cans of yellow go with ${more} cans of blue?` },
];

interface Rate {
  text: (amount: number, total: number, target: number) => string;
  unitText: (unit: number) => string;
  /** Realistic range for the amount per one unit. */
  unitRange: [min: number, max: number];
  prefix?: string;
  suffix?: string;
}

const RATES: Rate[] = [
  {
    text: (amount, total, target) => `${amount} kg of apples cost $${total}. At that price, what do ${target} kg cost?`,
    unitText: (unit) => `1 kg costs $${unit}`,
    unitRange: [2, 9],
    prefix: '$',
  },
  {
    text: (amount, total, target) => `A cyclist rides ${total} km in ${amount} hours. At the same speed, how far does she ride in ${target} hours?`,
    unitText: (unit) => `she rides ${unit} km in 1 hour`,
    unitRange: [12, 25],
    suffix: 'km',
  },
  {
    text: (amount, total, target) => `A printer prints ${total} pages in ${amount} minutes. How many pages does it print in ${target} minutes?`,
    unitText: (unit) => `it prints ${unit} pages in 1 minute`,
    unitRange: [6, 20],
    suffix: 'pages',
  },
];

function coprimePair(rng: Rng): [number, number] {
  return drawUntil(
    (): [number, number] => [rng.int(1, 9), rng.int(2, 9)],
    ([a, b]) => a !== b && gcd(a, b) === 1,
    'a ratio in lowest terms',
  );
}

export const ratioEquivalent: SkillDef = {
  id: 'ratio-equivalent',
  title: 'Matching ratios',
  goal: 'Make equivalent ratios and use unit rates to solve problems.',
  strand: 'number',
  topic: 'Ratios & proportions',
  grade: 6,
  levels: ['Equivalent ratios', 'Ratio stories', 'Unit rates'],
  make(level, rng) {
    if (level === 1) {
      const [a, b] = coprimePair(rng);
      const k = rng.int(2, 6);
      const missingFirst = rng.chance(0.5);
      const answer = missingFirst ? a * k : b * k;
      return {
        kind: 'numeric',
        prompt: missingFirst ? [`${a} : ${b} = `, BLANK, ` : ${b * k}`] : [`${a} : ${b} = ${a * k} : `, BLANK],
        answer,
        answerText: String(answer),
        decimals: 0,
        solution: {
          steps: [
            [missingFirst ? `The second number was multiplied by ${k}: ${b} ${TIMES} ${k} = ${b * k}.` : `The first number was multiplied by ${k}: ${a} ${TIMES} ${k} = ${a * k}.`],
            [missingFirst ? `Multiply the first number by ${k} too: ${a} ${TIMES} ${k} = ${a * k}.` : `Multiply the second number by ${k} too: ${b} ${TIMES} ${k} = ${b * k}.`],
          ],
          answer: [`${a} : ${b} = ${a * k} : ${b * k}`],
        },
      };
    }

    if (level === 2) {
      // Keep story amounts small and plural: 2 to 6 of each, scaled up at most 5 times.
      const [a, b] = drawUntil(() => coprimePair(rng), ([x, y]) => x >= 2 && x <= 6 && y <= 6, 'a recipe ratio');
      const k = rng.int(2, 5);
      const recipe = rng.pick(RECIPES);
      return {
        kind: 'numeric',
        prompt: [recipe.text(a, b, b * k)],
        answer: a * k,
        answerText: String(a * k),
        decimals: 0,
        solution: {
          steps: [
            [`The ratio is ${a} : ${b}. The ${recipe.b} went from ${b} to ${b * k}, which is ${k} times as much.`],
            [`Multiply the ${recipe.a} by ${k} as well: ${a} ${TIMES} ${k} = ${a * k}.`],
          ],
          answer: [`${a} : ${b} = ${a * k} : ${b * k}`],
        },
      };
    }

    const rate = rng.pick(RATES);
    const unit = rng.int(rate.unitRange[0], rate.unitRange[1]);
    const amount = rng.int(2, 6);
    const target = drawUntil(() => rng.int(3, 9), (t) => t !== amount, 'a different amount');
    const total = unit * amount;
    const result = unit * target;
    return {
      kind: 'numeric',
      prompt: [rate.text(amount, total, target)],
      answer: result,
      answerText: fmtInt(result),
      decimals: 0,
      prefix: rate.prefix,
      suffix: rate.suffix,
      solution: {
        steps: [[`Find the amount for 1 first: ${total} ÷ ${amount} = ${unit}, so ${rate.unitText(unit)}.`], [`Then multiply: ${unit} ${TIMES} ${target} = ${result}`]],
        answer: [`${rate.prefix ?? ''}${result}${rate.suffix ? ' ' + rate.suffix : ''}`],
      },
    };
  },
};
