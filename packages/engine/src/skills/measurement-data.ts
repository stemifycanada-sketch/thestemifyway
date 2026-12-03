import { BLANK, fmtInt, fmtMoney, fmtScaled, frac, simplify } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { MarbleColor, Rich } from '../types.ts';
import { drawUntil, TIMES, type SkillDef } from './define.ts';

/* ---------- Area and perimeter ---------- */

export const areaPerimeter: SkillDef = {
  id: 'area-perimeter',
  title: 'Area and perimeter',
  goal: 'Find the area and perimeter of rectangles, and a missing side.',
  strand: 'spatial',
  topic: 'Measurement',
  grade: 4,
  levels: ['Area of a rectangle', 'Area or perimeter', 'Find the missing side'],
  make(level, rng) {
    const unit = rng.pick(['cm', 'm']);
    const [lo, hi] = level === 1 ? [2, 12] : [3, 25];
    const w = rng.int(lo, hi);
    const h = drawUntil(() => rng.int(lo, level === 1 ? 12 : 15), (x) => x !== w, 'a second side');
    const area = w * h;
    const perimeter = 2 * (w + h);
    const sides = { wLabel: `${w} ${unit}`, hLabel: `${h} ${unit}` };

    if (level === 3) {
      const fromArea = rng.chance(0.5);
      return {
        kind: 'numeric',
        prompt: fromArea
          ? [`The area of this rectangle is ${area} ${unit}². How long is the missing side?`]
          : [`The perimeter of this rectangle is ${perimeter} ${unit}. How long is the missing side?`],
        visual: { type: 'rect', w, h, wLabel: `${w} ${unit}`, hLabel: '?' },
        answer: h,
        answerText: String(h),
        decimals: 0,
        suffix: unit,
        solution: {
          steps: fromArea
            ? [[`Area = length ${TIMES} width, so ${w} ${TIMES} ? = ${area}.`], [`${area} ÷ ${w} = ${h}`]]
            : [
                [`The perimeter is all four sides. Two of them are ${w} ${unit}: 2 ${TIMES} ${w} = ${2 * w}.`],
                [`That leaves ${perimeter} − ${2 * w} = ${perimeter - 2 * w} ${unit} for the other two sides.`],
                [`They are equal, so each is ${perimeter - 2 * w} ÷ 2 = ${h} ${unit}.`],
              ],
          visual: { type: 'rect', w, h, ...sides },
          answer: [`${h} ${unit}`],
        },
      };
    }

    const askArea = level === 1 || rng.chance(0.5);
    return {
      kind: 'numeric',
      prompt: [askArea ? 'What is the area of this rectangle?' : 'What is the perimeter of this rectangle?'],
      visual: { type: 'rect', w, h, ...sides },
      answer: askArea ? area : perimeter,
      answerText: String(askArea ? area : perimeter),
      decimals: 0,
      suffix: askArea ? `${unit}²` : unit,
      solution: {
        steps: askArea
          ? [[`Area is the space inside: length ${TIMES} width.`], [`${w} ${TIMES} ${h} = ${area}`]]
          : [[`Perimeter is the distance around: add all four sides.`], [`${w} + ${h} + ${w} + ${h} = ${perimeter}`]],
        visual: { type: 'rect', w, h, ...sides },
        answer: [askArea ? `${area} ${unit}²` : `${perimeter} ${unit}`],
      },
    };
  },
};

/* ---------- Metric conversions ---------- */

interface UnitPair {
  big: string;
  small: string;
  factor: number;
}

const UNIT_PAIRS: UnitPair[] = [
  { big: 'm', small: 'cm', factor: 100 },
  { big: 'km', small: 'm', factor: 1000 },
  { big: 'kg', small: 'g', factor: 1000 },
  { big: 'L', small: 'mL', factor: 1000 },
  { big: 'cm', small: 'mm', factor: 10 },
];

export const metricConvert: SkillDef = {
  id: 'metric-convert',
  title: 'Metric switch',
  goal: 'Convert between metric units of length, mass and capacity.',
  strand: 'spatial',
  topic: 'Measurement',
  grade: 5,
  levels: ['Bigger unit to smaller', 'With decimals', 'Smaller unit to bigger'],
  make(level, rng) {
    const pair = rng.pick(UNIT_PAIRS);
    // Work in tenths of the big unit so decimal amounts stay exact.
    const tenths = level === 1 ? rng.int(2, 12) * 10 : drawUntil(() => rng.int(11, 95), (x) => x % 10 !== 0, 'a decimal amount');
    const bigText = fmtScaled(tenths, 1, { trim: true });
    const smallValue = (tenths * pair.factor) / 10;
    const smallText = fmtInt(smallValue);

    if (level === 3) {
      return {
        kind: 'numeric',
        prompt: [`${smallText} ${pair.small} = `, BLANK, ` ${pair.big}`],
        answer: tenths / 10,
        answerText: bigText,
        decimals: 3,
        suffix: pair.big,
        solution: {
          steps: [
            [`${pair.factor} ${pair.small} make 1 ${pair.big}, so divide by ${fmtInt(pair.factor)}.`],
            [`${smallText} ÷ ${fmtInt(pair.factor)} = ${bigText}`],
          ],
          answer: [`${smallText} ${pair.small} = ${bigText} ${pair.big}`],
        },
      };
    }

    return {
      kind: 'numeric',
      prompt: [`${bigText} ${pair.big} = `, BLANK, ` ${pair.small}`],
      answer: smallValue,
      answerText: smallText,
      decimals: 0,
      suffix: pair.small,
      solution: {
        steps: [
          [`1 ${pair.big} = ${fmtInt(pair.factor)} ${pair.small}, so multiply by ${fmtInt(pair.factor)}.`],
          [`${bigText} ${TIMES} ${fmtInt(pair.factor)} = ${smallText}`],
        ],
        answer: [`${bigText} ${pair.big} = ${smallText} ${pair.small}`],
      },
    };
  },
};

/* ---------- Mean, median, mode, range ---------- */

/** Values with a whole-number mean: start from the mean and add offsets that cancel out. */
function valuesWithMean(rng: Rng, count: number, mean: number, spread: number): number[] {
  return drawUntil(
    () => {
      const offsets = Array.from({ length: count - 1 }, () => rng.int(-spread, spread));
      const last = -offsets.reduce((sum, x) => sum + x, 0);
      return [...offsets, last].map((offset) => mean + offset);
    },
    (values) => values.every((v) => v >= 1) && new Set(values).size > 1 && Math.max(...values) - Math.min(...values) <= spread * 3,
    'a data set',
  );
}

export const dataCentre: SkillDef = {
  id: 'data-centre',
  title: 'Mean, median and mode',
  goal: 'Describe a data set with its mean, median, mode and range.',
  strand: 'data',
  topic: 'Probability & Statistics',
  grade: 5,
  levels: ['Mean of a few values', 'Mean of five values', 'Median, mode and range'],
  make(level, rng) {
    if (level < 3) {
      const count = level === 1 ? rng.int(3, 4) : 5;
      const mean = level === 1 ? rng.int(4, 12) : rng.int(10, 40);
      const values = rng.shuffle(valuesWithMean(rng, count, mean, level === 1 ? 3 : 8));
      const sum = values.reduce((total, v) => total + v, 0);
      return {
        kind: 'numeric',
        prompt: ['What is the mean of these numbers?'],
        visual: { type: 'cards', values },
        answer: mean,
        answerText: String(mean),
        decimals: 0,
        solution: {
          steps: [[`Add them up: ${values.join(' + ')} = ${sum}`], [`Share the total equally among ${count} numbers: ${sum} ÷ ${count} = ${mean}`]],
          visual: { type: 'cards', values },
          answer: [`The mean is ${mean}`],
        },
      };
    }

    const ask = rng.pick(['median', 'mode', 'range'] as const);
    const count = rng.pick([5, 7]);
    const values = drawUntil(
      () => {
        const base = Array.from({ length: count }, () => rng.int(2, 20));
        if (ask === 'mode') {
          // Force one value to appear more often than any other.
          const mode = base[0] as number;
          base[1] = mode;
          if (count === 7) base[2] = mode;
        }
        return base;
      },
      (candidate) => {
        if (ask !== 'mode') return new Set(candidate).size >= count - 1;
        const tally = new Map<number, number>();
        for (const v of candidate) tally.set(v, (tally.get(v) ?? 0) + 1);
        const counts = [...tally.values()].sort((p, q) => q - p);
        return (counts[0] as number) > (counts[1] ?? 0);
      },
      'a data set',
    );
    const shuffled = rng.shuffle(values);
    const sorted = [...shuffled].sort((p, q) => p - q);
    const middle = (count - 1) / 2;

    let result: number;
    let steps: Rich[];
    let highlight: number[] | undefined;
    if (ask === 'median') {
      result = sorted[middle] as number;
      highlight = [middle];
      steps = [[`Put the numbers in order: ${sorted.join(', ')}.`], [`The median is the middle one. With ${count} numbers, that is number ${middle + 1} in the list: ${result}.`]];
    } else if (ask === 'range') {
      result = (sorted[count - 1] as number) - (sorted[0] as number);
      highlight = [0, count - 1];
      steps = [[`Find the greatest and the least: ${sorted[count - 1]} and ${sorted[0]}.`], [`The range is the gap between them: ${sorted[count - 1]} − ${sorted[0]} = ${result}`]];
    } else {
      const tally = new Map<number, number>();
      for (const v of sorted) tally.set(v, (tally.get(v) ?? 0) + 1);
      result = [...tally.entries()].sort((p, q) => q[1] - p[1])[0]?.[0] as number;
      highlight = sorted.map((v, i) => (v === result ? i : -1)).filter((i) => i >= 0);
      steps = [[`Put the numbers in order so repeats sit together: ${sorted.join(', ')}.`], [`The mode is the number that shows up most often: ${result} appears ${tally.get(result)} times.`]];
    }

    return {
      kind: 'numeric',
      prompt: [`What is the ${ask} of these numbers?`],
      visual: { type: 'cards', values: shuffled },
      answer: result,
      answerText: String(result),
      decimals: 0,
      solution: { steps, visual: { type: 'cards', values: sorted, highlight }, answer: [`The ${ask} is ${result}`] },
    };
  },
};

/* ---------- Probability ---------- */

const COLORS: MarbleColor[] = ['red', 'blue', 'green', 'yellow', 'purple'];

export const probability: SkillDef = {
  id: 'probability',
  title: 'Chances',
  goal: 'Describe the probability of an event as a fraction or a percent.',
  strand: 'data',
  topic: 'Probability & Statistics',
  grade: 5,
  levels: ['Two colours', 'Three colours and "not"', 'As a percent'],
  make(level, rng) {
    const colors = rng.shuffle(COLORS).slice(0, level === 1 ? 2 : 3);
    let counts: number[];
    if (level === 1) {
      const total = rng.int(4, 10);
      const first = rng.int(1, total - 1);
      counts = [first, total - first];
    } else if (level === 2) {
      counts = drawUntil(() => [rng.int(1, 5), rng.int(1, 5), rng.int(1, 4)], (c) => c[0]! + c[1]! + c[2]! <= 12, 'a bag of marbles');
    } else {
      const total = rng.pick([4, 5, 10, 20]);
      counts = drawUntil(
        () => {
          const a = rng.int(1, total - 2);
          const b = rng.int(1, total - a - 1);
          return [a, b, total - a - b];
        },
        (c) => c.every((x) => x >= 1),
        'a bag of marbles',
      );
    }
    const groups = colors.map((color, i) => ({ color, count: counts[i] as number }));
    const total = counts.reduce((sum, x) => sum + x, 0);
    const target = groups[0] as { color: MarbleColor; count: number };
    const negate = level === 2 && rng.chance(0.4);
    const favourable = negate ? total - target.count : target.count;
    const event = negate ? `a marble that is not ${target.color}` : `a ${target.color} marble`;
    const visual = { type: 'marbles' as const, groups: rng.shuffle(groups) };
    const countLine: Rich = negate
      ? [`${target.count} of the ${total} marbles ${target.count === 1 ? 'is' : 'are'} ${target.color}, so ${total} − ${target.count} = ${favourable} ${favourable === 1 ? 'is' : 'are'} not.`]
      : [`There are ${total} marbles and ${favourable} ${favourable === 1 ? 'is' : 'are'} ${target.color}.`];

    if (level === 3) {
      const percent = (favourable * 100) / total;
      return {
        kind: 'numeric',
        prompt: [`You pick one marble without looking. What is the probability of picking ${event}, as a percent?`],
        visual,
        answer: percent,
        answerText: String(percent),
        decimals: 0,
        suffix: '%',
        solution: {
          steps: [countLine, ['As a fraction that is ', frac(favourable, total), '.'], [`Make it out of 100: `, frac(favourable, total), ' = ', frac(percent, 100), ` = ${percent}%`]],
          visual,
          answer: [`${percent}%`],
        },
      };
    }

    const [sn, sd] = simplify(favourable, total);
    const steps: Rich[] = [countLine, ['Probability = wanted outcomes over all outcomes: ', frac(favourable, total), '.']];
    if (sd !== total) steps.push(['You can also write it as ', frac(sn, sd), '. Both are right.']);
    return {
      kind: 'fraction',
      prompt: [`You pick one marble without looking. What is the probability of picking ${event}?`],
      visual,
      answer: [favourable, total],
      simplest: false,
      solution: { steps, visual, answer: [frac(favourable, total)] },
    };
  },
};

/* ---------- Money ---------- */

/** Small things you buy several of (75 cents to $4.95 each). */
const SMALL_ITEMS: Array<{ one: string; many: string }> = [
  { one: 'notebook', many: 'notebooks' },
  { one: 'granola bar', many: 'granola bars' },
  { one: 'pack of stickers', many: 'packs of stickers' },
  { one: 'juice box', many: 'juice boxes' },
  { one: 'bus ticket', many: 'bus tickets' },
];

/** Single purchases ($5.05 to $19.95). */
const BIG_ITEMS = ['book', 'puzzle', 'T-shirt', 'movie ticket', 'water bottle'];

/** Count-up change, the way a cashier does it: to the next dime... dollar... bill. */
function countUp(costCents: number, paidCents: number): string[] {
  const hops: string[] = [];
  let at = costCents;
  const nextDollar = Math.ceil(at / 100) * 100;
  if (at % 100 !== 0 && nextDollar <= paidCents) {
    hops.push(`${fmtMoney(at)} + ${nextDollar - at}¢ = ${fmtMoney(nextDollar)}`);
    at = nextDollar;
  }
  if (at < paidCents) hops.push(`${fmtMoney(at)} + ${fmtMoney(paidCents - at)} = ${fmtMoney(paidCents)}`);
  return hops;
}

export const makingChange: SkillDef = {
  id: 'making-change',
  title: 'Making change',
  goal: 'Work out totals and change in dollars and cents.',
  strand: 'financial',
  topic: 'Money & consumer math',
  grade: 4,
  levels: ['Whole dollars', 'Dollars and cents', 'Several items'],
  make(level, rng) {
    if (level === 1) {
      const cost = rng.int(3, 18);
      const paid = cost < 10 && rng.chance(0.5) ? 10 : 20;
      const change = paid - cost;
      return {
        kind: 'numeric',
        prompt: [`A game costs $${cost}. You pay with a $${paid} bill. How much change do you get?`],
        answer: change,
        answerText: String(change),
        decimals: 2,
        prefix: '$',
        solution: {
          steps: [[`Change is what you paid take away the cost.`], [`$${paid} − $${cost} = $${change}`]],
          answer: [`$${change}`],
        },
      };
    }

    // Prices end in 0 or 5 cents: Canada has no penny, so cash totals work out exactly.
    const priceCents = level === 2 ? rng.int(101, 399) * 5 : rng.int(15, 99) * 5;
    const quantity = level === 2 ? 1 : rng.int(2, 4);
    const single = rng.pick(BIG_ITEMS);
    const several = rng.pick(SMALL_ITEMS);
    const total = priceCents * quantity;
    const paid = [500, 1000, 2000].find((bill) => bill > total) as number;
    const change = paid - total;
    const steps: Rich[] = [];
    if (quantity > 1) steps.push([`First the total: ${quantity} ${TIMES} ${fmtMoney(priceCents)} = ${fmtMoney(total)}.`]);
    steps.push([`Count up from ${fmtMoney(total)} to ${fmtMoney(paid)}: ${countUp(total, paid).join(', then ')}.`]);
    steps.push([`Add the hops, or subtract: ${fmtMoney(paid)} − ${fmtMoney(total)} = ${fmtMoney(change)}`]);

    return {
      kind: 'numeric',
      prompt: [
        quantity === 1
          ? `A ${single} costs ${fmtMoney(priceCents)}. You pay with a $${paid / 100} bill. How much change do you get?`
          : `You buy ${quantity} ${several.many} at ${fmtMoney(priceCents)} each and pay with a $${paid / 100} bill. How much change do you get?`,
      ],
      answer: change / 100,
      answerText: fmtScaled(change, 2),
      decimals: 2,
      prefix: '$',
      solution: { steps, answer: [fmtMoney(change)] },
    };
  },
};
