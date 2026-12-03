import { ask, bracketed, choose, signed, sup } from './builders.ts';
import { drawUntil, TIMES, type SkillDef } from './define.ts';

/** Math for Grades 7 and 8. A starter set: a few skills per grade, not the whole course. */

const TRIPLES: Array<[number, number, number]> = [[3, 4, 5], [5, 12, 13], [8, 15, 17], [7, 24, 25]];
/** A right triangle with whole-number sides, legs in either order. */
function triangle(rng: { int(min: number, max: number): number; pick<T>(items: readonly T[]): T; chance(p: number): boolean }): { a: number; b: number; c: number } {
  const [p, q, r] = rng.pick(TRIPLES);
  const scale = rng.int(1, p === 3 ? 6 : p === 5 ? 3 : 2);
  const [a, b] = rng.chance(0.5) ? [p, q] : [q, p];
  return { a: a * scale, b: b * scale, c: r * scale };
}

/* ---------- Grade 7 ---------- */

export const integers: SkillDef = {
  id: 'integers', title: 'Positive and negative', goal: 'Add and subtract integers.', strand: 'number', topic: 'Integers', grade: 7,
  levels: ['Adding integers', 'Subtracting integers', 'Three terms'],
  make(level, rng) {
    const nonZero = (): number => drawUntil(() => rng.int(-12, 12), (n) => n !== 0, 'a non-zero integer');
    const [a, b] = drawUntil(() => [nonZero(), nonZero()] as [number, number], ([x, y]) => x < 0 || y < 0, 'a sum with a negative number');
    if (level === 1) {
      const result = a + b;
      return choose(rng, `${signed(a)} + ${bracketed(b)} = ?`, signed(result), [signed(a - b), signed(-result), signed(b - a), signed(result + 1), signed(result - 1), signed(Math.abs(a) + Math.abs(b))], [
        b < 0 ? `Adding a negative moves left on the number line: start at ${signed(a)} and go ${-b} left.` : `Start at ${signed(a)} and go ${b} right on the number line.`,
        `${signed(a)} + ${bracketed(b)} = ${signed(result)}`,
      ]);
    }
    if (level === 2) {
      const result = a - b;
      return choose(rng, `${signed(a)} − ${bracketed(b)} = ?`, signed(result), [signed(a + b), signed(-result), signed(result + 1), signed(result - 1), signed(-(Math.abs(a) + Math.abs(b))), signed(Math.abs(a) + Math.abs(b))], [
        `Subtracting is adding the opposite: ${signed(a)} − ${bracketed(b)} = ${signed(a)} + ${bracketed(-b)}.`,
        `${signed(a)} + ${bracketed(-b)} = ${signed(result)}`,
      ]);
    }
    const c = nonZero();
    const result = a + b - c;
    return choose(rng, `${signed(a)} + ${bracketed(b)} − ${bracketed(c)} = ?`, signed(result), [signed(a + b + c), signed(a - b - c), signed(-result), signed(result + 2), signed(result - 2), signed(a - b + c)], [
      `Work left to right. ${signed(a)} + ${bracketed(b)} = ${signed(a + b)}.`,
      `Then ${signed(a + b)} − ${bracketed(c)} = ${signed(a + b)} + ${bracketed(-c)} = ${signed(result)}.`,
    ]);
  },
};

export const percentProblems: SkillDef = {
  id: 'percent-problems', title: 'Percent problems', goal: 'Solve problems with percents, sale prices and percent of a whole.', strand: 'number', topic: 'Percent', grade: 7,
  levels: ['Percent of an amount', 'Sale prices', 'What percent?'],
  make(level, rng) {
    if (level === 3) {
      const whole = rng.pick([20, 30, 40, 50, 60, 80, 120, 200]), pct = rng.int(1, 9) * 10;
      const part = (whole * pct) / 100;
      return ask(`${part} is what percent of ${whole}?`, pct, [`Write it as a fraction: ${part} ÷ ${whole} = ${pct / 100}.`, `${pct / 100} ${TIMES} 100 = ${pct}%`], { suffix: '%' });
    }
    const base = 20 * rng.int(1, 20);
    if (level === 1) {
      const pct = rng.pick([10, 20, 25, 30, 40, 50, 60, 75]);
      return ask(`What is ${pct}% of ${base}?`, (base * pct) / 100, [`${pct}% means ${pct} out of 100, or ${pct / 100}.`, `${pct / 100} ${TIMES} ${base} = ${(base * pct) / 100}`]);
    }
    const pct = rng.pick([10, 20, 25, 30, 40, 50]);
    const off = (base * pct) / 100;
    return ask(`A jacket costs $${base}. It is ${pct}% off. What is the sale price?`, base - off, [`Find the discount: ${pct}% of $${base} is $${off}.`, `Take it off the price: $${base} − $${off} = $${base - off}`], { prefix: '$' });
  },
};

export const twoStepEquations: SkillDef = {
  id: 'two-step-equations', title: 'Two-step equations', goal: 'Solve equations that take two steps.', strand: 'algebra', topic: 'Functions & equations', grade: 7,
  levels: ['Add, then multiply', 'Subtract, then multiply', 'Divide first'],
  make(level, rng) {
    const a = rng.int(2, 9), x = rng.int(1, 12), b = rng.int(1, 20);
    if (level === 1) {
      const c = a * x + b;
      return ask(`Solve ${a}x + ${b} = ${c}. x =`, x, [`Subtract ${b} from both sides: ${a}x = ${c - b}.`, `Divide both sides by ${a}: x = ${x}.`]);
    }
    if (level === 2) {
      const small = Math.min(b, a * x - 1);
      const c = a * x - small;
      return ask(`Solve ${a}x − ${small} = ${c}. x =`, x, [`Add ${small} to both sides: ${a}x = ${c + small}.`, `Divide both sides by ${a}: x = ${x}.`]);
    }
    const c = x + b;
    return ask(`Solve x ÷ ${a} + ${b} = ${c}. x =`, a * x, [`Subtract ${b} from both sides: x ÷ ${a} = ${x}.`, `Multiply both sides by ${a}: x = ${a * x}.`]);
  },
};

/* ---------- Grade 8 ---------- */

export const powers: SkillDef = {
  id: 'powers', title: 'Powers and roots', goal: 'Evaluate powers and square roots, and use the exponent laws.', strand: 'number', topic: 'Powers & roots', grade: 8,
  levels: ['Evaluate a power', 'Square roots', 'Exponent laws'],
  make(level, rng) {
    if (level === 1) {
      const [base, exponent] = drawUntil(() => [rng.int(2, 10), rng.int(2, 4)] as [number, number], ([b, e]) => b ** e <= 1000, 'a power up to 1000');
      return ask(`${base}${sup(exponent)} =`, base ** exponent, [`${base}${sup(exponent)} means ${Array(exponent).fill(base).join(` ${TIMES} `)}.`, `${base}${sup(exponent)} = ${base ** exponent}`]);
    }
    if (level === 2) {
      const root = rng.int(2, 15);
      return ask(`√${root * root} =`, root, [`Which number times itself makes ${root * root}?`, `${root} ${TIMES} ${root} = ${root * root}, so √${root * root} = ${root}`]);
    }
    const base = rng.int(2, 9), kind = rng.pick(['times', 'divide', 'power'] as const);
    if (kind === 'times') {
      const m = rng.int(2, 9), n = rng.int(2, 9);
      return ask(`${base}${sup(m)} ${TIMES} ${base}${sup(n)} = ${base} to the power of`, m + n, [`Same base, multiplying: add the exponents.`, `${m} + ${n} = ${m + n}`]);
    }
    if (kind === 'divide') {
      const m = rng.int(5, 12), n = rng.int(2, m - 1);
      return ask(`${base}${sup(m)} ÷ ${base}${sup(n)} = ${base} to the power of`, m - n, [`Same base, dividing: subtract the exponents.`, `${m} − ${n} = ${m - n}`]);
    }
    const m = rng.int(2, 6), n = rng.int(2, 5);
    return ask(`(${base}${sup(m)})${sup(n)} = ${base} to the power of`, m * n, [`A power of a power: multiply the exponents.`, `${m} ${TIMES} ${n} = ${m * n}`]);
  },
};

export const pythagoras: SkillDef = {
  id: 'pythagoras', title: 'Pythagorean theorem', goal: 'Find a missing side of a right triangle.', strand: 'spatial', topic: 'Measurement', grade: 8,
  levels: ['Find the hypotenuse', 'Find a leg', 'In real life'],
  make(level, rng) {
    const { a, b, c } = triangle(rng);
    const toHypotenuse = ['a² + b² = c²', `${a}² + ${b}² = ${a * a} + ${b * b} = ${c * c}`, `c = √${c * c} = ${c}`];
    const toLeg = ['a² + b² = c², so b² = c² − a²', `${c}² − ${a}² = ${c * c} − ${a * a} = ${b * b}`, `b = √${b * b} = ${b}`];
    if (level === 1) return ask(`A right triangle has legs of ${a} cm and ${b} cm. How long is the hypotenuse?`, c, toHypotenuse, { suffix: 'cm' });
    if (level === 2) return ask(`A right triangle has a hypotenuse of ${c} cm and one leg of ${a} cm. How long is the other leg?`, b, toLeg, { suffix: 'cm' });
    return rng.chance(0.5)
      ? ask(`You walk ${a} km east, then ${b} km north. How far are you from where you started, in a straight line?`, c, toHypotenuse, { suffix: 'km' })
      : ask(`A ${c} m ladder leans on a wall. Its foot is ${a} m from the wall. How high up the wall does it reach?`, b, toLeg, { suffix: 'm' });
  },
};

export const equationsBothSides: SkillDef = {
  id: 'equations-both-sides', title: 'x on both sides', goal: 'Solve equations with brackets and with the variable on both sides.', strand: 'algebra', topic: 'Functions & equations', grade: 8,
  levels: ['With brackets', 'x on both sides', 'Brackets and both sides'],
  make(level, rng) {
    const a = rng.int(3, 9), x = rng.int(1, 12), b = rng.int(1, 9);
    if (level === 1) {
      return ask(`Solve ${a}(x + ${b}) = ${a * (x + b)}. x =`, x, [`Divide both sides by ${a}: x + ${b} = ${x + b}.`, `Subtract ${b}: x = ${x}.`]);
    }
    const c = rng.int(1, a - 1);
    if (level === 2) {
      const d = (a - c) * x + b;
      return ask(`Solve ${a}x + ${b} = ${c === 1 ? '' : c}x + ${d}. x =`, x, [`Subtract ${c === 1 ? '' : c}x from both sides: ${a - c === 1 ? '' : a - c}x + ${b} = ${d}.`, `Subtract ${b}: ${a - c === 1 ? '' : a - c}x = ${d - b}.`, `x = ${x}`]);
    }
    const d = (a - c) * x + a * b;
    return ask(`Solve ${a}(x + ${b}) = ${c === 1 ? '' : c}x + ${d}. x =`, x, [`Expand the bracket: ${a}x + ${a * b} = ${c === 1 ? '' : c}x + ${d}.`, `Subtract ${c === 1 ? '' : c}x and ${a * b} from both sides: ${a - c === 1 ? '' : a - c}x = ${d - a * b}.`, `x = ${x}`]);
  },
};

export const MATH_INTERMEDIATE = [integers, percentProblems, twoStepEquations, powers, pythagoras, equationsBothSides];
export { triangle, TRIPLES };
