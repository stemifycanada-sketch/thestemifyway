import { frac } from '../format.ts';
import type { Rich } from '../types.ts';
import { ask, bracketed, choose, factor, poly, signed, sub, sup } from './builders.ts';
import { drawUntil, TIMES, type SkillDef } from './define.ts';
import { triangle } from './math-intermediate.ts';

/**
 * Math for Grades 9 to 12, drawing on the Ontario courses (Grade 9 math, Principles
 * of Mathematics, Functions, Advanced Functions, Calculus, Data Management).
 * A starter set: a few skills per grade, not the whole course.
 */

/* ---------- Grade 9 ---------- */

export const slope: SkillDef = {
  id: 'slope', title: 'Slope and lines', goal: 'Find slope and work with y = mx + b.', strand: 'algebra', topic: 'Linear relations', grade: 9,
  levels: ['Slope from two points', 'Use y = mx + b', 'Find the y-intercept'],
  make(level, rng) {
    const m = rng.int(1, 6);
    if (level === 1) {
      const x1 = rng.int(0, 5), run = rng.int(1, 5), y1 = rng.int(0, 10);
      const x2 = x1 + run, y2 = y1 + m * run;
      return ask(`What is the slope of the line through (${x1}, ${y1}) and (${x2}, ${y2})?`, m, ['Slope is rise over run.', `Rise: ${y2} − ${y1} = ${y2 - y1}. Run: ${x2} − ${x1} = ${run}.`, `${y2 - y1} ÷ ${run} = ${m}`]);
    }
    if (level === 2) {
      const [b, at] = drawUntil(() => [rng.int(-10, 10), rng.int(2, 10)] as [number, number], ([intercept, input]) => intercept !== 0 && (m + 1) * input + intercept >= 0, 'a point above the axis');
      const line = `y = ${poly([m + 1, b])}`;
      return ask(`A line has the equation ${line}. What is y when x = ${at}?`, (m + 1) * at + b, [`Put ${at} in place of x.`, `y = ${m + 1} ${TIMES} ${at} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${(m + 1) * at + b}`]);
    }
    const b = rng.int(0, 12), x1 = rng.int(1, 6), y1 = m * x1 + b;
    return ask(`A line has a slope of ${m} and passes through (${x1}, ${y1}). What is its y-intercept?`, b, ['Use y = mx + b and solve for b.', `${y1} = ${m} ${TIMES} ${x1} + b, so ${y1} = ${m * x1} + b.`, `b = ${y1} − ${m * x1} = ${b}`]);
  },
};

export const likeTerms: SkillDef = {
  id: 'like-terms', title: 'Simplify expressions', goal: 'Collect like terms and expand brackets.', strand: 'algebra', topic: 'Algebraic expressions', grade: 9,
  levels: ['Collect like terms', 'Expand a bracket', 'Expand and collect'],
  make(level, rng) {
    const a = rng.int(2, 9), b = rng.int(2, 9), c = rng.int(2, 9), d = rng.int(1, 9);
    if (level === 1) {
      return choose(rng, `Simplify: ${a}x + ${b} + ${c}x + ${d}`, `${a + c}x + ${b + d}`, [`${a + c + b + d}x`, `${a * c}x + ${b + d}`, `${a + b}x + ${c + d}`, `${a + c}x² + ${b + d}`, `${a + c + 1}x + ${b + d}`], [
        `Add the x terms: ${a}x + ${c}x = ${a + c}x.`,
        `Add the numbers: ${b} + ${d} = ${b + d}.`,
      ]);
    }
    if (level === 2) {
      return choose(rng, `Expand: ${a}(x + ${b})`, `${a}x + ${a * b}`, [`${a}x + ${b}`, `x + ${a * b}`, `${a}x + ${a + b}`, `${a * b}x`, `${a + b}x + ${a * b}`], [
        `Multiply each term in the bracket by ${a}.`,
        `${a} ${TIMES} x = ${a}x and ${a} ${TIMES} ${b} = ${a * b}.`,
      ]);
    }
    return choose(rng, `Expand and simplify: ${a}(x + ${b}) + ${c}x`, `${a + c}x + ${a * b}`, [`${a + c}x + ${b}`, `${a * c}x + ${a * b}`, `${a + c}x + ${a + b}`, `${a}x + ${a * b + c}`, `${a + c + a * b}x`], [
      `Expand the bracket: ${a}x + ${a * b}.`,
      `Collect the x terms: ${a}x + ${c}x = ${a + c}x.`,
    ]);
  },
};

export const exponentLaws: SkillDef = {
  id: 'exponent-laws', title: 'Exponent laws', goal: 'Simplify powers of a variable with the exponent laws.', strand: 'algebra', topic: 'Powers & roots', grade: 9,
  levels: ['Multiplying powers', 'Dividing powers', 'Power of a power'],
  make(level, rng) {
    if (level === 1) {
      const m = rng.int(2, 9), n = rng.int(2, 9);
      return ask(`x${sup(m)} ${TIMES} x${sup(n)} = x to the power of`, m + n, ['Same base, multiplying: add the exponents.', `${m} + ${n} = ${m + n}`]);
    }
    if (level === 2) {
      const m = rng.int(5, 15), n = rng.int(2, m - 1);
      return ask(`x${sup(m)} ÷ x${sup(n)} = x to the power of`, m - n, ['Same base, dividing: subtract the exponents.', `${m} − ${n} = ${m - n}`]);
    }
    const m = rng.int(2, 8), n = rng.int(2, 6);
    return ask(`(x${sup(m)})${sup(n)} = x to the power of`, m * n, ['A power of a power: multiply the exponents.', `${m} ${TIMES} ${n} = ${m * n}`]);
  },
};

/* ---------- Grade 10 ---------- */

/** Two different whole numbers whose sizes also differ, so no two sign patterns give the same pair of brackets. */
function rootPair(rng: { int(min: number, max: number): number }, negatives: boolean): [number, number] {
  return drawUntil(
    () => [negatives ? rng.int(-9, 9) : rng.int(1, 9), negatives ? rng.int(-9, 9) : rng.int(1, 9)] as [number, number],
    ([p, q]) => p !== 0 && q !== 0 && Math.abs(p) !== Math.abs(q) && p + q !== p * q && (!negatives || p < 0 || q < 0),
    'two numbers to build a quadratic',
  );
}
const brackets = (p: number, q: number): string => [p, q].sort((m, n) => m - n).map((n) => factor(n)).join('');

export const expandFactor: SkillDef = {
  id: 'expand-factor', title: 'Expand and factor', goal: 'Expand two brackets and factor a quadratic.', strand: 'algebra', topic: 'Quadratics', grade: 10,
  levels: ['Expand two brackets', 'Factor a trinomial', 'With negative numbers'],
  make(level, rng) {
    const [p, q] = rootPair(rng, level === 3);
    const trinomial = poly([1, p + q, p * q]);
    const check = `Check: ${signed(p)} + ${bracketed(q)} = ${signed(p + q)} and ${signed(p)} ${TIMES} ${bracketed(q)} = ${signed(p * q)}.`;
    if (level === 1) {
      return choose(rng, `Expand: ${brackets(p, q)}`, trinomial, [poly([1, p * q, p + q]), poly([1, p + q, p + q]), poly([1, 0, p * q]), poly([1, p + q + 1, p * q]), poly([2, p + q, p * q])], [
        `Multiply each term in the first bracket by each term in the second.`,
        `x² + ${q}x + ${p}x + ${p * q}`,
        `Collect the x terms: ${trinomial}`,
      ]);
    }
    return choose(rng, `Factor: ${trinomial}`, brackets(p, q), [brackets(-p, -q), brackets(p, -q), brackets(-p, q), brackets(p + 1, q - 1), brackets(1, p * q)], [
      `Look for two numbers that multiply to ${signed(p * q)} and add to ${signed(p + q)}.`,
      `They are ${signed(p)} and ${signed(q)}.`,
      check,
    ]);
  },
};

export const quadraticRoots: SkillDef = {
  id: 'quadratic-roots', title: 'Solve quadratics', goal: 'Solve a quadratic equation by factoring.', strand: 'algebra', topic: 'Quadratics', grade: 10,
  levels: ['From factored form', 'Factor, then solve', 'One negative solution'],
  make(level, rng) {
    if (level === 3 && rng.chance(0.4)) {
      const n = rng.int(2, 15);
      return ask(`x² − ${n * n} = 0. What is the positive solution?`, n, [`This is a difference of squares: (x − ${n})(x + ${n}) = 0.`, `x = ${n} or x = −${n}. The positive one is ${n}.`]);
    }
    const [p, q] = drawUntil(() => [rng.int(1, 12), rng.int(1, 12)] as [number, number], ([m, n]) => m < n, 'two different roots');
    if (level === 3) {
      // Roots −p and q.
      const equation = `${poly([1, p - q, -p * q])} = 0`;
      return ask(`${equation}. What is the positive solution?`, q, [`Factor: ${factor(p)}${factor(-q)} = 0.`, `x = −${p} or x = ${q}. The positive one is ${q}.`]);
    }
    const factored = `${factor(-p)}${factor(-q)} = 0`;
    if (level === 1) return ask(`${factored}. What is the larger solution?`, q, ['A product is zero when one of its factors is zero.', `x − ${p} = 0 gives x = ${p}. x − ${q} = 0 gives x = ${q}.`, `The larger one is ${q}.`]);
    return ask(`${poly([1, -(p + q), p * q])} = 0. What is the larger solution?`, q, [`Factor: two numbers that multiply to ${p * q} and add to −${p + q} are −${p} and −${q}.`, factored, `x = ${p} or x = ${q}. The larger one is ${q}.`]);
  },
};

export const trigRatios: SkillDef = {
  id: 'trig-ratios', title: 'Sine, cosine, tangent', goal: 'Use the trigonometric ratios in a right triangle.', strand: 'spatial', topic: 'Trigonometry', grade: 10,
  levels: ['Read the ratio', 'Find the third side first', 'Find a side'],
  make(level, rng) {
    const { a: opposite, b: adjacent, c: hypotenuse } = triangle(rng);
    const ratios = {
      sin: { top: opposite, bottom: hypotenuse, words: 'opposite ÷ hypotenuse' },
      cos: { top: adjacent, bottom: hypotenuse, words: 'adjacent ÷ hypotenuse' },
      tan: { top: opposite, bottom: adjacent, words: 'opposite ÷ adjacent' },
    };
    const name = rng.pick(['sin', 'cos', 'tan'] as const);
    const ratio = ratios[name];
    if (level === 3) {
      const which = rng.pick(['sin', 'cos'] as const);
      const side = which === 'sin' ? opposite : adjacent;
      const prompt: Rich = [`In a right triangle, ${which} θ = `, frac(side, hypotenuse), ` and the hypotenuse is ${hypotenuse * 2}. How long is the ${which === 'sin' ? 'opposite' : 'adjacent'} side? `, { blank: true }];
      return ask(prompt, side * 2, [`${which} θ = ${ratios[which].words}.`, `${which === 'sin' ? 'Opposite' : 'Adjacent'} = ${which} θ ${TIMES} hypotenuse = ${side}/${hypotenuse} ${TIMES} ${hypotenuse * 2} = ${side * 2}`]);
    }
    const sides = level === 1 ? `the side opposite angle θ is ${opposite}, the side adjacent to it is ${adjacent} and the hypotenuse is ${hypotenuse}` : name === 'tan' ? `the side opposite angle θ is ${opposite} and the hypotenuse is ${hypotenuse}` : name === 'sin' ? `the side adjacent to angle θ is ${adjacent} and the hypotenuse is ${hypotenuse}` : `the side opposite angle θ is ${opposite} and the side adjacent to it is ${adjacent}`;
    const missing = level === 1 ? [] : [name === 'tan' ? `Find the adjacent side first: √(${hypotenuse}² − ${opposite}²) = ${adjacent}.` : name === 'sin' ? `Find the opposite side first: √(${hypotenuse}² − ${adjacent}²) = ${opposite}.` : `Find the hypotenuse first: √(${opposite}² + ${adjacent}²) = ${hypotenuse}.`];
    return {
      kind: 'fraction',
      prompt: [`In a right triangle, ${sides}. Write ${name} θ as a fraction.`],
      answer: [ratio.top, ratio.bottom],
      simplest: false,
      solution: { steps: [...missing.map((step): Rich => [step]), [`${name} θ = ${ratio.words}`]], answer: [`${name} θ = `, frac(ratio.top, ratio.bottom)] },
    };
  },
};

/* ---------- Grade 11 ---------- */

export const evaluateFunctions: SkillDef = {
  id: 'evaluate-functions', title: 'Function notation', goal: 'Evaluate linear, quadratic and composite functions.', strand: 'algebra', topic: 'Functions & equations', grade: 11,
  levels: ['Linear functions', 'Quadratic functions', 'A function of a function'],
  make(level, rng) {
    const input = (n: number): string => (n < 0 ? `(${signed(n)})` : String(n));
    if (level === 1) {
      const [a, b, k] = drawUntil(() => [rng.int(2, 9), rng.int(-9, 9), rng.int(-3, 9)] as [number, number, number], ([m, c, at]) => c !== 0 && m * at + c >= 0, 'a linear function');
      return ask(`f(x) = ${poly([a, b])}. What is f(${signed(k)})?`, a * k + b, [`Put ${signed(k)} in place of x.`, `f(${signed(k)}) = ${a} ${TIMES} ${input(k)} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${a * k + b}`]);
    }
    if (level === 2) {
      const [a, b, c, k] = drawUntil(() => [rng.int(1, 4), rng.int(-6, 6), rng.int(-9, 9), rng.int(-3, 5)] as [number, number, number, number], ([m, n, p, at]) => n !== 0 && at !== 0 && m * at * at + n * at + p >= 0, 'a quadratic function');
      const value = a * k * k + b * k + c;
      return ask(`f(x) = ${poly([a, b, c])}. What is f(${signed(k)})?`, value, [`Put ${signed(k)} in place of x.`, `${a === 1 ? '' : `${a} ${TIMES} `}${input(k)}² = ${a * k * k}, and ${signed(b)} ${TIMES} ${input(k)} = ${signed(b * k)}.`, `${a * k * k} ${b * k < 0 ? '−' : '+'} ${Math.abs(b * k)} ${c < 0 ? '−' : '+'} ${Math.abs(c)} = ${value}`]);
    }
    const [a, b, c, k] = drawUntil(() => [rng.int(2, 5), rng.int(-9, 9), rng.int(-5, 9), rng.int(1, 4)] as [number, number, number, number], ([m, n, p, at]) => n !== 0 && p !== 0 && m * (at * at + p) + n >= 0, 'a composite function');
    const inner = k * k + c;
    return ask(`f(x) = ${poly([a, b])} and g(x) = ${poly([1, 0, c])}. What is f(g(${k}))?`, a * inner + b, [`Work from the inside out. g(${k}) = ${k}² ${c < 0 ? '−' : '+'} ${Math.abs(c)} = ${inner}.`, `f(${signed(inner)}) = ${a} ${TIMES} ${input(inner)} ${b < 0 ? '−' : '+'} ${Math.abs(b)} = ${a * inner + b}`]);
  },
};

export const sequences: SkillDef = {
  id: 'sequences', title: 'Sequences and series', goal: 'Find terms of arithmetic and geometric sequences, and sum an arithmetic series.', strand: 'algebra', topic: 'Sequences & series', grade: 11,
  levels: ['Arithmetic: a later term', 'Geometric: a later term', 'Sum of an arithmetic series'],
  make(level, rng) {
    if (level === 2) {
      const r = rng.pick([2, 3]), a = rng.int(1, 5), n = rng.int(5, r === 2 ? 9 : 6);
      const shown = [a, a * r, a * r * r, a * r ** 3].join(', ');
      return ask(`The sequence ${shown}, … is geometric. What is term ${n}?`, a * r ** (n - 1), [`Each term is ${r} times the one before, so the common ratio is ${r}.`, `Term n is a ${TIMES} rⁿ⁻¹ = ${a} ${TIMES} ${r}${sup(n - 1)}`, `${a} ${TIMES} ${r ** (n - 1)} = ${a * r ** (n - 1)}`]);
    }
    const a = rng.int(1, 12), d = rng.int(2, 9), n = level === 1 ? rng.int(10, 30) : rng.int(8, 20);
    const shown = [a, a + d, a + 2 * d, a + 3 * d].join(', ');
    const last = a + (n - 1) * d;
    if (level === 1) return ask(`The sequence ${shown}, … is arithmetic. What is term ${n}?`, last, [`Each term is ${d} more than the one before, so the common difference is ${d}.`, `Term n is a + (n − 1)d = ${a} + ${n - 1} ${TIMES} ${d}`, `${a} + ${(n - 1) * d} = ${last}`]);
    return ask(`What is the sum of the first ${n} terms of ${shown}, …?`, (n * (a + last)) / 2, [`Term ${n} is ${a} + ${n - 1} ${TIMES} ${d} = ${last}.`, `The sum is n(first + last) ÷ 2 = ${n} ${TIMES} (${a} + ${last}) ÷ 2`, `${n} ${TIMES} ${a + last} ÷ 2 = ${(n * (a + last)) / 2}`]);
  },
};

export const rationalExponents: SkillDef = {
  id: 'rational-exponents', title: 'Fractional exponents', goal: 'Evaluate powers with negative and rational exponents.', strand: 'number', topic: 'Powers & roots', grade: 11,
  levels: ['Negative exponents', 'Unit-fraction exponents', 'Any fractional exponent'],
  make(level, rng) {
    if (level === 1) {
      const [base, n] = drawUntil(() => [rng.int(2, 6), rng.int(1, 3)] as [number, number], ([b, e]) => b ** e <= 216, 'a small power');
      return { kind: 'fraction', prompt: [`Write ${base}${sup(-n)} as a fraction.`], answer: [1, base ** n], simplest: true, solution: { steps: [[`A negative exponent means "one over": ${base}${sup(-n)} = 1 ÷ ${base}${sup(n)}.`], [`${base}${sup(n)} = ${base ** n}`]], answer: [`${base}${sup(-n)} = `, frac(1, base ** n)] } };
    }
    if (level === 2) {
      const cube = rng.chance(0.4), root = rng.int(2, cube ? 5 : 12), index = cube ? 3 : 2;
      const radicand = root ** index;
      return ask(`${radicand}^(1/${index}) =`, root, [`An exponent of 1/${index} means the ${cube ? 'cube' : 'square'} root.`, `${Array(index).fill(root).join(` ${TIMES} `)} = ${radicand}, so the answer is ${root}.`]);
    }
    const [root, index, power] = rng.pick([[2, 3, 2], [3, 3, 2], [4, 3, 2], [5, 3, 2], [2, 2, 3], [3, 2, 3], [4, 2, 3], [5, 2, 3], [2, 4, 3], [3, 4, 3], [2, 5, 2], [2, 5, 3]] as Array<[number, number, number]>);
    const radicand = root ** index;
    return ask(`${radicand}^(${power}/${index}) =`, root ** power, [`Take the root first, then the power.`, `The ${index === 2 ? 'square' : index === 3 ? 'cube' : index === 4 ? 'fourth' : 'fifth'} root of ${radicand} is ${root}.`, `${root}${sup(power)} = ${root ** power}`]);
  },
};

/* ---------- Grade 12 ---------- */

const LOG_BASES = [2, 3, 4, 5, 10];
const logPower = (rng: { int(min: number, max: number): number; pick<T>(items: readonly T[]): T }, min = 1): [base: number, exponent: number] => {
  const base = rng.pick(LOG_BASES);
  return [base, rng.int(min, base === 2 ? 8 : base === 3 ? 5 : 4)];
};

export const logarithms: SkillDef = {
  id: 'logarithms', title: 'Logarithms', goal: 'Evaluate logarithms, use the laws of logarithms and solve exponential equations.', strand: 'algebra', topic: 'Logarithms', grade: 12,
  levels: ['Evaluate a logarithm', 'Laws of logarithms', 'Solve an exponential equation'],
  make(level, rng) {
    if (level === 1) {
      const [base, k] = logPower(rng);
      return ask(`log${sub(base)} ${base ** k} =`, k, [`Ask: ${base} to what power gives ${base ** k}?`, `${base}${sup(k)} = ${base ** k}, so the answer is ${k}.`]);
    }
    if (level === 2) {
      const [base, k] = logPower(rng, 2);
      const m = rng.int(1, k - 1), n = k - m;
      return rng.chance(0.5)
        ? ask(`log${sub(base)} ${base ** m} + log${sub(base)} ${base ** n} =`, k, [`Adding logs with the same base multiplies the numbers: log${sub(base)} (${base ** m} ${TIMES} ${base ** n}) = log${sub(base)} ${base ** k}.`, `${base}${sup(k)} = ${base ** k}, so the answer is ${k}.`])
        : ask(`log${sub(base)} ${base ** k} − log${sub(base)} ${base ** m} =`, n, [`Subtracting logs with the same base divides the numbers: log${sub(base)} (${base ** k} ÷ ${base ** m}) = log${sub(base)} ${base ** n}.`, `${base}${sup(n)} = ${base ** n}, so the answer is ${n}.`]);
    }
    const [base, k] = logPower(rng, 2);
    const kind = rng.pick(k % 2 === 0 ? (['plain', 'shifted', 'doubled'] as const) : (['plain', 'shifted'] as const));
    if (kind === 'plain') return ask(`${base}^x = ${base ** k}. x =`, k, [`Write ${base ** k} as a power of ${base}: ${base ** k} = ${base}${sup(k)}.`, `The exponents must match, so x = ${k}.`]);
    if (kind === 'shifted') return ask(`${base}^(x + 1) = ${base ** k}. x =`, k - 1, [`${base ** k} = ${base}${sup(k)}, so x + 1 = ${k}.`, `x = ${k - 1}`]);
    return ask(`${base}^(2x) = ${base ** k}. x =`, k / 2, [`${base ** k} = ${base}${sup(k)}, so 2x = ${k}.`, `x = ${k / 2}`]);
  },
};

export const derivatives: SkillDef = {
  id: 'derivatives', title: 'Derivatives', goal: 'Differentiate polynomials with the power rule.', strand: 'algebra', topic: 'Calculus', grade: 12,
  levels: ['The power rule', 'Slope of a tangent', 'The second derivative'],
  make(level, rng) {
    if (level === 1) {
      const a = rng.int(2, 7), n = rng.int(2, 6);
      const term = (coefficient: number, power: number): string => poly([coefficient, ...Array(power).fill(0)]);
      return choose(rng, `f(x) = ${term(a, n)}. What is f′(x)?`, term(a * n, n - 1), [term(a, n - 1), term(a * n, n), term(a + n, n - 1), term(a * (n - 1), n - 1), term(a * n, n + 1)], [
        `Power rule: multiply by the exponent, then lower the exponent by 1.`,
        `${a} ${TIMES} ${n} = ${a * n}, and the exponent ${n} becomes ${n - 1}.`,
      ]);
    }
    if (level === 2) {
      const a = rng.int(1, 5), b = rng.int(1, 9), c = rng.int(1, 9), k = rng.int(1, 5);
      return ask(`f(x) = ${poly([a, b, c])}. What is the slope of the tangent at x = ${k}?`, 2 * a * k + b, [`Differentiate: f′(x) = ${poly([2 * a, b])}.`, `f′(${k}) = ${2 * a} ${TIMES} ${k} + ${b} = ${2 * a * k + b}`]);
    }
    const a = rng.int(1, 4), b = rng.int(1, 6), k = rng.int(1, 4);
    return ask(`f(x) = ${poly([a, b, 0, 0])}. What is f″(${k})?`, 6 * a * k + 2 * b, [`First derivative: f′(x) = ${poly([3 * a, 2 * b, 0])}.`, `Second derivative: f″(x) = ${poly([6 * a, 2 * b])}.`, `f″(${k}) = ${6 * a} ${TIMES} ${k} + ${2 * b} = ${6 * a * k + 2 * b}`]);
  },
};

const factorial = (n: number): number => (n <= 1 ? 1 : n * factorial(n - 1));

export const countingMethods: SkillDef = {
  id: 'counting-methods', title: 'Counting methods', goal: 'Use factorials, permutations and combinations to count.', strand: 'data', topic: 'Probability & Statistics', grade: 12,
  levels: ['Factorials', 'Permutations', 'Combinations'],
  make(level, rng) {
    if (level === 1) {
      const kind = rng.pick(['plain', 'one', 'two'] as const);
      if (kind === 'plain') {
        const n = rng.int(3, 7);
        return ask(`${n}! =`, factorial(n), [`${n}! means ${Array.from({ length: n }, (_, i) => n - i).join(` ${TIMES} `)}.`, `${n}! = ${factorial(n)}`]);
      }
      const n = rng.int(5, kind === 'one' ? 40 : 15);
      return kind === 'one'
        ? ask(`${n}! ÷ ${n - 1}! =`, n, [`${n}! = ${n} ${TIMES} ${n - 1}!, so everything except the ${n} cancels.`, `${n}! ÷ ${n - 1}! = ${n}`])
        : ask(`${n}! ÷ ${n - 2}! =`, n * (n - 1), [`${n}! = ${n} ${TIMES} ${n - 1} ${TIMES} ${n - 2}!, so the ${n - 2}! cancels.`, `${n} ${TIMES} ${n - 1} = ${n * (n - 1)}`]);
    }
    const n = rng.int(5, 10), r = rng.int(2, 3);
    const ordered = r === 2 ? n * (n - 1) : n * (n - 1) * (n - 2);
    const product = Array.from({ length: r }, (_, i) => n - i).join(` ${TIMES} `);
    if (level === 2) {
      return ask(`${n} runners are in a race. In how many ways can the first ${r} places be filled?`, ordered, [`Order matters, so this is a permutation.`, `${product} = ${ordered}`]);
    }
    return ask(`A coach picks ${r} players from a group of ${n}. How many different groups are possible?`, ordered / factorial(r), [`Order does not matter, so this is a combination.`, `Count the ordered choices: ${product} = ${ordered}.`, `Each group was counted ${factorial(r)} times, so divide: ${ordered} ÷ ${factorial(r)} = ${ordered / factorial(r)}`]);
  },
};

export const MATH_SECONDARY = [slope, likeTerms, exponentLaws, expandFactor, quadraticRoots, trigRatios, evaluateFunctions, sequences, rationalExponents, logarithms, derivatives, countingMethods];
