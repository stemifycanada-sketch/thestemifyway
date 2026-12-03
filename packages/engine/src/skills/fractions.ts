import { BLANK, frac, lcm, mixed, simplify } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { Rich, Visual } from '../types.ts';
import { drawUntil, TIMES, type SkillDef } from './define.ts';

const TOPIC = 'Fractions';

/** Proper fractions in lowest terms, small enough to draw. */
const SIMPLE_SMALL: Array<[number, number]> = [
  [1, 2], [1, 3], [2, 3], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 6], [5, 6],
];
const SIMPLE_MORE: Array<[number, number]> = [...SIMPLE_SMALL, [2, 7], [3, 7], [5, 7], [1, 8], [3, 8], [5, 8], [7, 8]];

/** [denominator, multiplier] pairs whose product stays at 12 or less. */
const SCALE_PAIRS: Array<[number, number]> = [
  [2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4], [4, 2], [4, 3], [5, 2], [6, 2],
];

/** One line that rewrites two fractions over a common denominator, skipping any that already has it. */
function rewriteOver(common: number, a: number, b: number, c: number, d: number): Rich {
  const an = (a * common) / b;
  const cn = (c * common) / d;
  if (b === common) return [frac(c, d), ' = ', frac(cn, common), '. ', frac(a, b), ' already has that bottom number.'];
  if (d === common) return [frac(a, b), ' = ', frac(an, common), '. ', frac(c, d), ' already has that bottom number.'];
  return [frac(a, b), ' = ', frac(an, common), ' and ', frac(c, d), ' = ', frac(cn, common)];
}

function barsIfDrawable(...fractions: Array<[number, number]>): Visual | undefined {
  return fractions.every(([, d]) => d <= 12) ? { type: 'bars', bars: fractions.map(([n, d]) => ({ n, d })) } : undefined;
}

export const fracShade: SkillDef = {
  id: 'frac-shade',
  title: 'Build the fraction',
  goal: 'Show a fraction by shading equal parts of a whole.',
  strand: 'number',
  topic: TOPIC,
  grade: 4,
  levels: ['Parts of a bar', 'Parts of a grid', 'Equivalent amounts'],
  make(level, rng) {
    if (level === 1) {
      const d = rng.int(3, 8);
      const n = rng.int(1, d - 1);
      return {
        kind: 'shade',
        prompt: ['Shade ', frac(n, d), ' of the bar.'],
        rows: 1,
        cols: d,
        target: n,
        solution: {
          steps: [[`The bottom number says the bar has ${d} equal parts.`], [`The top number says how many to shade: ${n}.`]],
          visual: { type: 'grid', rows: 1, cols: d, filled: n },
          answer: [`${n} of the ${d} parts shaded`],
        },
      };
    }

    if (level === 2) {
      const d = rng.pick([6, 8, 10, 12]);
      const n = rng.int(1, d - 1);
      return {
        kind: 'shade',
        prompt: ['Shade ', frac(n, d), ' of the shape.'],
        rows: 2,
        cols: d / 2,
        target: n,
        solution: {
          steps: [[`Count the equal parts: 2 rows of ${d / 2} makes ${d}.`], [`Shade any ${n} of them. Which ones you pick does not matter.`]],
          visual: { type: 'grid', rows: 2, cols: d / 2, filled: n },
          answer: [`${n} of the ${d} parts shaded`],
        },
      };
    }

    const [d, k] = rng.pick(SCALE_PAIRS);
    const n = rng.int(1, d - 1);
    const cells = d * k;
    const rows = cells <= 8 ? 1 : cells % 2 === 0 ? 2 : 3;
    const shape = rows === 1 ? 'bar' : 'shape';
    return {
      kind: 'shade',
      prompt: ['Shade ', frac(n, d), ` of the ${shape}.`],
      rows,
      cols: cells / rows,
      target: n * k,
      solution: {
        steps: [
          [`The ${shape} has ${cells} parts, but the fraction is out of ${d}. Group the parts: ${cells} ÷ ${d} = ${k} parts in each group.`],
          [`${n} ${n === 1 ? 'group is' : 'groups are'} ${n} ${TIMES} ${k} = ${n * k} parts.`],
          [frac(n, d), ' = ', frac(n * k, cells)],
        ],
        visual: { type: 'grid', rows, cols: cells / rows, filled: n * k },
        answer: [`${n * k} of the ${cells} parts shaded`],
      },
    };
  },
};

export const fracEquivalent: SkillDef = {
  id: 'frac-equivalent',
  title: 'Equal fractions',
  goal: 'Make equivalent fractions and write fractions in lowest terms.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Scale up', 'Scale up or down', 'Lowest terms'],
  make(level, rng) {
    if (level === 3) {
      const [n, d] = rng.pick(SIMPLE_MORE);
      const k = rng.int(2, 6);
      return {
        kind: 'fraction',
        prompt: ['Write ', frac(n * k, d * k), ' in lowest terms.'],
        answer: [n, d],
        simplest: true,
        solution: {
          steps: [
            [`Find the biggest number that divides both ${n * k} and ${d * k}: it is ${k}.`],
            [`${n * k} ÷ ${k} = ${n} and ${d * k} ÷ ${k} = ${d}`],
          ],
          visual: barsIfDrawable([n * k, d * k], [n, d]),
          answer: [frac(n * k, d * k), ' = ', frac(n, d)],
        },
      };
    }

    const [n, d] = rng.pick(level === 1 ? SIMPLE_SMALL : SIMPLE_MORE);
    const k = level === 1 ? rng.int(2, 4) : rng.int(2, 6);
    const form = level === 1 ? 0 : rng.int(0, 3);
    const N = n * k;
    const D = d * k;
    let prompt: Rich;
    let answer: number;
    let steps: Rich[];
    if (form === 0) {
      prompt = [frac(n, d), ' = ', frac(null, D)];
      answer = N;
      steps = [[`The bottom was multiplied: ${d} ${TIMES} ${k} = ${D}.`], [`Do the same to the top: ${n} ${TIMES} ${k} = ${N}.`]];
    } else if (form === 1) {
      prompt = [frac(n, d), ' = ', frac(N, null)];
      answer = D;
      steps = [[`The top was multiplied: ${n} ${TIMES} ${k} = ${N}.`], [`Do the same to the bottom: ${d} ${TIMES} ${k} = ${D}.`]];
    } else if (form === 2) {
      prompt = [frac(N, D), ' = ', frac(null, d)];
      answer = n;
      steps = [[`The bottom was divided: ${D} ÷ ${k} = ${d}.`], [`Do the same to the top: ${N} ÷ ${k} = ${n}.`]];
    } else {
      prompt = [frac(N, D), ' = ', frac(n, null)];
      answer = d;
      steps = [[`The top was divided: ${N} ÷ ${k} = ${n}.`], [`Do the same to the bottom: ${D} ÷ ${k} = ${d}.`]];
    }
    return {
      kind: 'numeric',
      prompt,
      answer,
      answerText: String(answer),
      decimals: 0,
      solution: { steps, visual: barsIfDrawable([n, d], [N, D]), answer: [frac(n, d), ' = ', frac(N, D)] },
    };
  },
};

export const fracCompare: SkillDef = {
  id: 'frac-compare',
  title: 'Which is greater?',
  goal: 'Compare fractions using common denominators and benchmarks.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Same top or same bottom', 'One bottom is a multiple', 'Any two fractions'],
  make(level, rng) {
    let a: number;
    let b: number;
    let c: number;
    let d: number;
    let sameTop = false;

    if (level === 1) {
      if (rng.chance(0.5)) {
        b = d = rng.int(3, 10);
        a = rng.int(1, b - 1);
        c = drawUntil(() => rng.int(1, b - 1), (x) => x !== a, 'a different numerator');
      } else {
        sameTop = true;
        a = c = rng.int(1, 4);
        b = rng.int(a + 1, 10);
        d = drawUntil(() => rng.int(a + 1, 10), (x) => x !== b, 'a different denominator');
      }
    } else if (level === 2) {
      b = rng.int(2, 6);
      d = b * rng.int(2, 3);
      a = rng.int(1, b - 1);
      c = drawUntil(() => rng.int(1, d - 1), (x) => x * b !== a * d, 'an unequal fraction');
      if (rng.chance(0.5)) [a, b, c, d] = [c, d, a, b];
    } else if (rng.chance(0.25)) {
      const [n, den] = rng.pick(SIMPLE_SMALL);
      const k = rng.int(2, Math.floor(12 / den));
      [a, b, c, d] = rng.chance(0.5) ? [n, den, n * k, den * k] : [n * k, den * k, n, den];
    } else {
      [a, b, c, d] = drawUntil(
        (): [number, number, number, number] => {
          const first = rng.int(2, 12);
          const second = rng.int(2, 12);
          return [rng.int(1, first - 1), first, rng.int(1, second - 1), second];
        },
        ([n1, d1, n2, d2]) => d1 !== d2 && n1 * d2 !== n2 * d1,
        'two unequal fractions',
      );
    }

    const left = a * d;
    const right = c * b;
    const answer = left > right ? 0 : right > left ? 1 : 2;
    const options: Rich[] = [[frac(a, b)], [frac(c, d)]];
    if (level === 3) options.push(['They are equal']);

    const common = lcm(b, d);
    const an = (a * common) / b;
    const cn = (c * common) / d;
    let steps: Rich[];
    if (sameTop) {
      const [bigPieces, smallPieces] = b < d ? [b, d] : [d, b];
      steps = [
        [`Both have ${a} ${a === 1 ? 'piece' : 'pieces'}. What matters is the size of each piece.`],
        [`Cutting a whole into ${bigPieces} gives bigger pieces than cutting it into ${smallPieces}, so `, frac(a, bigPieces), ' is greater.'],
      ];
    } else if (b === d) {
      steps = [[`The pieces are the same size, so compare the tops: ${Math.max(a, c)} is more than ${Math.min(a, c)}.`]];
    } else {
      steps = [
        [`Give both the same bottom number. ${common} works for ${b} and ${d}.`],
        rewriteOver(common, a, b, c, d),
        [an === cn ? `The tops match, so the fractions are equal.` : `${Math.max(an, cn)} is more than ${Math.min(an, cn)}.`],
      ];
    }

    const answerLine: Rich =
      answer === 2 ? [frac(a, b), ' = ', frac(c, d)] : answer === 0 ? [frac(a, b), ' > ', frac(c, d)] : [frac(c, d), ' > ', frac(a, b)];

    return {
      kind: 'choice',
      prompt: ['Which is greater?'],
      options,
      answer,
      solution: { steps, visual: barsIfDrawable([a, b], [c, d]), answer: answerLine },
    };
  },
};

export const fracNumberLine: SkillDef = {
  id: 'frac-numberline',
  title: 'Find it on the line',
  goal: 'Place fractions and mixed numbers on a number line.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Between 0 and 1', 'Past 1', 'Lines with extra marks'],
  make(level, rng) {
    if (level === 1) {
      const d = rng.pick([2, 3, 4, 5, 6, 8]);
      const n = rng.int(1, d - 1);
      const labels = [{ tick: 0, text: ['0'] as Rich }, { tick: d, text: ['1'] as Rich }];
      return {
        kind: 'numberline',
        prompt: ['Slide the point to ', frac(n, d), '.'],
        divisions: d,
        labels,
        answerTick: n,
        solution: {
          steps: [[`The line from 0 to 1 is cut into ${d} equal jumps, so each jump is `, frac(1, d), '.'], [`Count ${n} ${n === 1 ? 'jump' : 'jumps'} from 0.`]],
          visual: { type: 'line', divisions: d, mark: n, labels: [...labels, { tick: n, text: [frac(n, d)] }] },
          answer: [frac(n, d), ` is ${n} ${n === 1 ? 'jump' : 'jumps'} from 0`],
        },
      };
    }

    if (level === 2) {
      const d = rng.pick([2, 3, 4, 5]);
      const n = rng.int(d + 1, 2 * d - 1);
      const shown = rng.chance(0.5) ? frac(n, d) : mixed(1, n - d, d);
      const labels = [
        { tick: 0, text: ['0'] as Rich },
        { tick: d, text: ['1'] as Rich },
        { tick: 2 * d, text: ['2'] as Rich },
      ];
      return {
        kind: 'numberline',
        prompt: ['Slide the point to ', shown, '.'],
        divisions: 2 * d,
        labels,
        answerTick: n,
        solution: {
          steps: [
            [`Each jump is `, frac(1, d), `. It takes ${d} jumps to reach 1.`],
            [frac(n, d), ' is the same as ', mixed(1, n - d, d), `: go to 1, then ${n - d} more ${n - d === 1 ? 'jump' : 'jumps'}.`],
          ],
          visual: { type: 'line', divisions: 2 * d, mark: n, labels: [...labels, { tick: n, text: [frac(n, d)] }] },
          answer: [frac(n, d), ` is ${n} jumps from 0`],
        },
      };
    }

    const [d, k] = rng.pick(SCALE_PAIRS);
    const n = rng.int(1, d - 1);
    const divisions = d * k;
    const labels = [{ tick: 0, text: ['0'] as Rich }, { tick: divisions, text: ['1'] as Rich }];
    return {
      kind: 'numberline',
      prompt: ['Slide the point to ', frac(n, d), '.'],
      divisions,
      labels,
      answerTick: n * k,
      solution: {
        steps: [
          [`This line has ${divisions} jumps, so each one is `, frac(1, divisions), '.'],
          [`Rewrite the fraction to match: `, frac(n, d), ' = ', frac(n * k, divisions), '.'],
          [`Count ${n * k} jumps from 0.`],
        ],
        visual: { type: 'line', divisions, mark: n * k, labels: [...labels, { tick: n * k, text: [frac(n, d)] }] },
        answer: [frac(n, d), ' = ', frac(n * k, divisions)],
      },
    };
  },
};

/** Denominator pairs for unlike-denominator sums: one a multiple of the other, or small and co-prime. */
const UNLIKE_PAIRS: Array<[number, number]> = [
  [2, 4], [2, 6], [2, 8], [3, 6], [3, 9], [4, 8], [5, 10], [2, 3], [2, 5], [3, 4], [3, 5], [4, 6],
];

function fractionSum(rng: Rng, level: number): { a: number; b: number; c: number; d: number; plus: boolean } {
  if (level === 1) {
    const d = rng.int(3, 10);
    const a = rng.int(1, d - 2);
    const c = rng.int(1, d - 1 - a);
    return { a, b: d, c, d, plus: true };
  }
  if (level === 2) {
    const d = rng.int(3, 12);
    if (rng.chance(0.5)) {
      const a = rng.int(Math.ceil(d / 2), d - 1);
      const c = rng.int(d - a + 1, d - 1);
      return { a, b: d, c, d, plus: true };
    }
    const a = rng.int(2, d - 1);
    const c = rng.int(1, a - 1);
    return { a, b: d, c, d, plus: false };
  }
  return drawUntil(
    () => {
      const [p, q] = rng.pick(UNLIKE_PAIRS);
      const [b, d] = rng.chance(0.5) ? [p, q] : [q, p];
      let a = rng.int(1, b - 1);
      let c = rng.int(1, d - 1);
      let bb = b;
      let dd = d;
      let plus = rng.chance(0.6);
      if (!plus) {
        if (a * dd === c * bb) plus = true;
        else if (a * dd < c * bb) [a, bb, c, dd] = [c, dd, a, bb];
      }
      return { a, b: bb, c, d: dd, plus };
    },
    ({ a, b, c, d, plus }) => {
      const common = lcm(b, d);
      const total = (a * common) / b + (plus ? 1 : -1) * ((c * common) / d);
      return total > 0 && total % common !== 0;
    },
    'a fraction sum',
  );
}

export const fracAdd: SkillDef = {
  id: 'frac-add',
  title: 'Add and subtract fractions',
  goal: 'Add and subtract fractions, with like and unlike denominators.',
  strand: 'number',
  topic: TOPIC,
  grade: 6,
  levels: ['Same bottom number', 'Same bottom, past 1', 'Different bottom numbers'],
  make(level, rng) {
    const { a, b, c, d, plus } = fractionSum(rng, level);
    const sign = plus ? '+' : '−';
    const common = lcm(b, d);
    const an = (a * common) / b;
    const cn = (c * common) / d;
    const total = plus ? an + cn : an - cn;
    const [sn, sd] = simplify(total, common);

    const steps: Rich[] = [];
    if (b === d) {
      steps.push([`The pieces are the same size, so ${plus ? 'add' : 'subtract'} the tops and keep the bottom.`]);
      steps.push([frac(a, b), ` ${sign} `, frac(c, d), ' = ', frac(total, common)]);
    } else {
      steps.push([`The pieces are different sizes. Give both the same bottom number: ${common}.`]);
      steps.push(rewriteOver(common, a, b, c, d));
      steps.push([frac(an, common), ` ${sign} `, frac(cn, common), ' = ', frac(total, common)]);
    }
    if (sd !== common) steps.push(['You can also write it as ', frac(sn, sd), '. Both are right.']);

    return {
      kind: 'fraction',
      prompt: [frac(a, b), ` ${sign} `, frac(c, d), ' = ', BLANK],
      answer: [total, common],
      simplest: false,
      solution: { steps, answer: [frac(a, b), ` ${sign} `, frac(c, d), ' = ', frac(total, common)] },
    };
  },
};
