import { BLANK, fmtInt } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { Explanation, Rich } from '../types.ts';
import { DIVIDE, nonRound, shuffledChoice, TIMES, type SkillDef } from './define.ts';

const TOPIC = 'Multiplication & division';

/** Which times tables each level draws from. */
const TABLES: number[][] = [
  [2, 5, 10],
  [3, 4, 6],
  [7, 8, 9, 11, 12],
];

function otherFactor(level: number, rng: Rng): number {
  if (level === 1) return rng.int(2, 10);
  if (level === 2) return rng.int(3, 10);
  return rng.int(3, 12);
}

/** Break-apart explanation for a basic fact, with a dot array that shows the split. */
function explainFact(a: number, b: number): Explanation {
  const small = Math.min(a, b);
  const big = Math.max(a, b);
  const product = a * b;
  const answer: Rich = [`${a} ${TIMES} ${b} = ${product}`];

  if (big === 10) {
    return {
      steps: [[`${small} ${TIMES} 10 means ${small} tens.`], [`${small} tens = ${product}`]],
      visual: { type: 'array', rows: small, cols: 10 },
      answer,
    };
  }

  const split = big > 10 ? 10 : big > 5 ? 5 : 0;
  if (split > 0) {
    const rest = big - split;
    return {
      steps: [
        [`Break ${big} into ${split} + ${rest}.`],
        [`${small} ${TIMES} ${split} = ${small * split} and ${small} ${TIMES} ${rest} = ${small * rest}`],
        [`${small * split} + ${small * rest} = ${product}`],
      ],
      visual: { type: 'array', rows: small, cols: big, splitCol: split },
      answer,
    };
  }

  const counts = Array.from({ length: small }, (_, i) => big * (i + 1));
  return {
    steps: [[`Count by ${big}s, ${small} times: ${counts.join(', ')}.`]],
    visual: { type: 'array', rows: small, cols: big },
    answer,
  };
}

export const multFacts: SkillDef = {
  id: 'mult-facts',
  title: 'Times tables',
  goal: 'Recall multiplication facts up to 12 × 12.',
  strand: 'number',
  topic: TOPIC,
  grade: 4,
  levels: ['×2, ×5 and ×10', '×3, ×4 and ×6', '×7, ×8, ×9, ×11 and ×12'],
  make(level, rng) {
    const table = rng.pick(TABLES[level - 1] as number[]);
    const other = otherFactor(level, rng);
    const [a, b] = rng.chance(0.5) ? [table, other] : [other, table];
    return {
      kind: 'numeric',
      prompt: [`${a} ${TIMES} ${b} = `, BLANK],
      answer: a * b,
      answerText: String(a * b),
      decimals: 0,
      visual: level === 1 ? { type: 'array', rows: Math.min(a, b), cols: Math.max(a, b) } : undefined,
      solution: explainFact(a, b),
    };
  },
};

export const divFacts: SkillDef = {
  id: 'div-facts',
  title: 'Division facts',
  goal: 'Use multiplication facts to divide.',
  strand: 'number',
  topic: TOPIC,
  grade: 4,
  levels: ['÷2, ÷5 and ÷10', '÷3, ÷4 and ÷6', '÷7, ÷8, ÷9, ÷11 and ÷12'],
  make(level, rng) {
    const divisor = rng.pick(TABLES[level - 1] as number[]);
    const quotient = otherFactor(level, rng);
    const dividend = divisor * quotient;
    return {
      kind: 'numeric',
      prompt: [`${dividend} ${DIVIDE} ${divisor} = `, BLANK],
      answer: quotient,
      answerText: String(quotient),
      decimals: 0,
      solution: {
        steps: [
          [`Turn it into a multiplication: ${divisor} ${TIMES} ? = ${dividend}`],
          [`${divisor} ${TIMES} ${quotient} = ${dividend}, so ${dividend} ${DIVIDE} ${divisor} = ${quotient}`],
        ],
        visual: { type: 'array', rows: Math.min(divisor, quotient), cols: Math.max(divisor, quotient) },
        answer: [`${dividend} ${DIVIDE} ${divisor} = ${quotient}`],
      },
    };
  },
};

/** 345 -> [300, 40, 5]; 305 -> [300, 5]. */
export function placeParts(n: number): number[] {
  const parts: number[] = [];
  let rest = n;
  let place = 1;
  while (rest > 0) {
    const digit = rest % 10;
    if (digit !== 0) parts.unshift(digit * place);
    rest = Math.floor(rest / 10);
    place *= 10;
  }
  return parts;
}

export const multMultiDigit: SkillDef = {
  id: 'mult-multidigit',
  title: 'Big multiplications',
  goal: 'Multiply two- and three-digit numbers using partial products.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['2-digit × 1-digit', '3-digit × 1-digit', '2-digit × 2-digit'],
  make(level, rng) {
    let a: number;
    let b: number;
    if (level === 1) {
      a = nonRound(rng, 12, 99);
      b = rng.int(3, 9);
    } else if (level === 2) {
      a = nonRound(rng, 112, 899);
      b = rng.int(3, 9);
    } else {
      a = nonRound(rng, 12, 59);
      b = nonRound(rng, 12, 39);
    }
    const colParts = placeParts(a);
    const rowParts = placeParts(b);
    const pieces: string[] = [];
    const partials: number[] = [];
    for (const r of rowParts) {
      for (const c of colParts) {
        pieces.push(`${c} ${TIMES} ${r} = ${fmtInt(c * r)}`);
        partials.push(c * r);
      }
    }
    const splitText =
      rowParts.length > 1
        ? `Split both numbers by place value: ${a} = ${colParts.join(' + ')} and ${b} = ${rowParts.join(' + ')}.`
        : `Split ${a} by place value: ${colParts.join(' + ')}.`;
    return {
      kind: 'numeric',
      prompt: [`${a} ${TIMES} ${b} = `, BLANK],
      answer: a * b,
      answerText: String(a * b),
      decimals: 0,
      solution: {
        steps: [[splitText], [`Multiply each part: ${pieces.join(', ')}.`], [`Add the parts: ${partials.map(fmtInt).join(' + ')} = ${fmtInt(a * b)}`]],
        visual: { type: 'areaModel', colParts, rowParts },
        answer: [`${a} ${TIMES} ${b} = ${fmtInt(a * b)}`],
      },
    };
  },
};

interface Story {
  text: (n: number, d: number) => string;
  /** How the remainder is used: round the quotient up, keep it, or answer with the remainder. */
  use: 'up' | 'down' | 'left';
  wrap: (n: number, d: number, q: number, r: number) => string;
}

const STORIES: Story[] = [
  {
    use: 'up',
    text: (n, d) => `${n} students are going on a trip. Each van holds ${d} students. How many vans are needed?`,
    wrap: (_n, _d, q, r) => `${q} vans are full and ${r} ${r === 1 ? 'student still needs' : 'students still need'} a seat, so ${q + 1} vans are needed.`,
  },
  {
    use: 'up',
    text: (n, d) => `A class has ${n} markers to put away. Each box holds ${d} markers. How many boxes do they need?`,
    wrap: (_n, _d, q, r) => `${q} boxes are full and ${r} ${r === 1 ? 'marker is' : 'markers are'} left, so they need ${q + 1} boxes.`,
  },
  {
    use: 'down',
    text: (n, d) => `A baker has ${n} muffins and packs them in boxes of ${d}. How many full boxes can she fill?`,
    wrap: (_n, _d, q, r) => `Only full boxes count. The ${r} left over ${r === 1 ? 'does' : 'do'} not fill a box, so the answer is ${q}.`,
  },
  {
    use: 'down',
    text: (n, d) => `Tickets cost $${d} each. You have $${n}. How many tickets can you buy?`,
    wrap: (_n, _d, q, r) => `You can buy ${q} tickets. The $${r} left over is not enough for another one.`,
  },
  {
    use: 'left',
    text: (n, d) => `${n} cards are dealt equally to ${d} players. How many cards are left over?`,
    wrap: (_n, _d, q, r) => `Each player gets ${q} cards and ${r} ${r === 1 ? 'card is' : 'cards are'} left over.`,
  },
];

export const divRemainders: SkillDef = {
  id: 'div-remainders',
  title: 'Division with leftovers',
  goal: 'Divide with remainders and decide what the remainder means.',
  strand: 'number',
  topic: TOPIC,
  grade: 4,
  levels: ['Remainders within the facts', 'Two-digit quotients', 'Story problems'],
  make(level, rng) {
    if (level < 3) {
      const d = rng.int(level === 1 ? 2 : 3, 9);
      const q = level === 1 ? rng.int(2, 9) : rng.int(11, 49);
      const r = rng.int(1, d - 1);
      const n = d * q + r;
      const label = (quotient: number, remainder: number): Rich => [`${quotient} R ${remainder}`];
      const nearRemainder = r > 1 ? r - 1 : r + 1 < d ? r + 1 : 0;
      const { options, answer } = shuffledChoice(rng, label(q, r), [label(q, nearRemainder), label(q + 1, r), label(q - 1, r)]);
      return {
        kind: 'choice',
        prompt: [`${n} ${DIVIDE} ${d} = `, BLANK],
        options,
        answer,
        solution: {
          steps: [
            [`Find the biggest multiple of ${d} that fits in ${n}: ${d} ${TIMES} ${q} = ${d * q}.`],
            [`${n} − ${d * q} = ${r} left over. The remainder is always smaller than ${d}.`],
          ],
          answer: [`${n} ${DIVIDE} ${d} = ${q} R ${r}`],
        },
      };
    }

    const story = rng.pick(STORIES);
    const d = rng.int(3, 8);
    const q = rng.int(4, 12);
    const r = rng.int(1, d - 1);
    const n = d * q + r;
    const result = story.use === 'up' ? q + 1 : story.use === 'down' ? q : r;
    return {
      kind: 'numeric',
      prompt: [story.text(n, d)],
      answer: result,
      answerText: String(result),
      decimals: 0,
      solution: {
        steps: [[`${n} ${DIVIDE} ${d} = ${q} R ${r}, because ${d} ${TIMES} ${q} = ${d * q} and ${n} − ${d * q} = ${r}.`], [story.wrap(n, d, q, r)]],
        answer: [String(result)],
      },
    };
  },
};

/* ---------- Order of operations (listed under "Mixed operations" in the curriculum map) ---------- */

interface Expr {
  text: string;
  value: number;
  steps: string[];
}

function levelOneExpr(rng: Rng): Expr {
  const b = rng.int(2, 9);
  const c = rng.int(2, 9);
  const form = rng.int(0, 3);
  if (form === 0) {
    const a = rng.int(2, 20);
    return { text: `${a} + ${b} ${TIMES} ${c}`, value: a + b * c, steps: [`Multiply first: ${b} ${TIMES} ${c} = ${b * c}`, `Then add: ${a} + ${b * c} = ${a + b * c}`] };
  }
  if (form === 1) {
    const a = b * c + rng.int(1, 20);
    return { text: `${a} − ${b} ${TIMES} ${c}`, value: a - b * c, steps: [`Multiply first: ${b} ${TIMES} ${c} = ${b * c}`, `Then subtract: ${a} − ${b * c} = ${a - b * c}`] };
  }
  if (form === 2) {
    const a = rng.int(2, 20);
    return { text: `${b} ${TIMES} ${c} + ${a}`, value: b * c + a, steps: [`Multiply first: ${b} ${TIMES} ${c} = ${b * c}`, `Then add: ${b * c} + ${a} = ${b * c + a}`] };
  }
  const a = rng.int(2, 20);
  return { text: `${a} + ${b * c} ${DIVIDE} ${c}`, value: a + b, steps: [`Divide first: ${b * c} ${DIVIDE} ${c} = ${b}`, `Then add: ${a} + ${b} = ${a + b}`] };
}

function levelTwoExpr(rng: Rng): Expr {
  const form = rng.int(0, 2);
  if (form === 0) {
    const a = rng.int(2, 9);
    const b = rng.int(2, 9);
    const c = rng.int(2, 9);
    return { text: `(${a} + ${b}) ${TIMES} ${c}`, value: (a + b) * c, steps: [`Brackets first: ${a} + ${b} = ${a + b}`, `Then multiply: ${a + b} ${TIMES} ${c} = ${(a + b) * c}`] };
  }
  if (form === 1) {
    const a = rng.int(2, 9);
    const c = rng.int(1, 8);
    const b = c + rng.int(2, 9);
    return { text: `${a} ${TIMES} (${b} − ${c})`, value: a * (b - c), steps: [`Brackets first: ${b} − ${c} = ${b - c}`, `Then multiply: ${a} ${TIMES} ${b - c} = ${a * (b - c)}`] };
  }
  const c = rng.int(2, 9);
  const q = rng.int(2, 9);
  const a = rng.int(1, c * q - 1);
  const b = c * q - a;
  return { text: `(${a} + ${b}) ${DIVIDE} ${c}`, value: q, steps: [`Brackets first: ${a} + ${b} = ${a + b}`, `Then divide: ${a + b} ${DIVIDE} ${c} = ${q}`] };
}

function levelThreeExpr(rng: Rng): Expr {
  const form = rng.int(0, 2);
  if (form === 0) {
    const a = rng.int(2, 15);
    const b = rng.int(2, 9);
    const c = rng.int(2, 9);
    const d = rng.int(1, a + b * c - 1);
    return {
      text: `${a} + ${b} ${TIMES} ${c} − ${d}`,
      value: a + b * c - d,
      steps: [`Multiply first: ${b} ${TIMES} ${c} = ${b * c}`, `Then work left to right: ${a} + ${b * c} = ${a + b * c}`, `${a + b * c} − ${d} = ${a + b * c - d}`],
    };
  }
  if (form === 1) {
    const a = rng.int(2, 9);
    const b = rng.int(2, 9);
    const d = rng.int(1, 6);
    const c = d + rng.int(2, 8);
    return {
      text: `(${a} + ${b}) ${TIMES} (${c} − ${d})`,
      value: (a + b) * (c - d),
      steps: [`Work out each bracket: ${a} + ${b} = ${a + b} and ${c} − ${d} = ${c - d}`, `Then multiply: ${a + b} ${TIMES} ${c - d} = ${(a + b) * (c - d)}`],
    };
  }
  // a * b is at least 9 and the quotient is at most 8, so the result stays positive.
  const a = rng.int(3, 9);
  const b = rng.int(3, 9);
  const d = rng.int(2, 6);
  const q = rng.int(2, 8);
  const c = d * q;
  return {
    text: `${a} ${TIMES} ${b} − ${c} ${DIVIDE} ${d}`,
    value: a * b - q,
    steps: [`Multiply and divide first: ${a} ${TIMES} ${b} = ${a * b} and ${c} ${DIVIDE} ${d} = ${q}`, `Then subtract: ${a * b} − ${q} = ${a * b - q}`],
  };
}

export const orderOfOperations: SkillDef = {
  id: 'order-of-operations',
  title: 'Order of operations',
  goal: 'Evaluate expressions with several operations in the right order.',
  strand: 'number',
  topic: 'Mixed operations',
  grade: 6,
  levels: ['Two operations', 'With brackets', 'Three operations'],
  make(level, rng) {
    const expr = level === 1 ? levelOneExpr(rng) : level === 2 ? levelTwoExpr(rng) : levelThreeExpr(rng);
    return {
      kind: 'numeric',
      prompt: [`${expr.text} = `, BLANK],
      answer: expr.value,
      answerText: String(expr.value),
      decimals: 0,
      solution: {
        steps: expr.steps.map((s) => [s]),
        answer: [`${expr.text} = ${expr.value}`],
      },
    };
  },
};
