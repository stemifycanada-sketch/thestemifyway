import { em } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { Rich } from '../types.ts';
import { DIVIDE, drawUntil, TIMES, type SkillDef } from './define.ts';

const TOPIC = 'Functions & equations';

/* ---------- Function machines ---------- */

interface Rule {
  label: string;
  apply: (x: number) => number;
  describe: string;
}

function oneStepRule(rng: Rng, allowSubtract: boolean): Rule {
  const kind = rng.int(0, allowSubtract ? 2 : 1);
  if (kind === 0) {
    const k = rng.int(2, 9);
    return { label: `${TIMES} ${k}`, apply: (x) => x * k, describe: `multiplies by ${k}` };
  }
  if (kind === 1) {
    const k = rng.int(3, 20);
    return { label: `+ ${k}`, apply: (x) => x + k, describe: `adds ${k}` };
  }
  const k = rng.int(2, 9);
  return { label: `− ${k}`, apply: (x) => x - k, describe: `subtracts ${k}` };
}

export const functionMachine: SkillDef = {
  id: 'function-machine',
  title: 'Function machine',
  goal: 'Find and use the rule that links inputs to outputs.',
  strand: 'algebra',
  topic: TOPIC,
  grade: 5,
  levels: ['Use the rule', 'Find a one-step rule', 'Find a two-step rule'],
  make(level, rng) {
    if (level === 1) {
      const rule = oneStepRule(rng, true);
      const input = rng.int(10, 30);
      const output = rule.apply(input);
      return {
        kind: 'numeric',
        prompt: ['The machine ', em(rule.describe), `. What comes out when ${input} goes in?`],
        visual: { type: 'machine', rule: rule.label, pairs: [[input, null]] },
        answer: output,
        answerText: String(output),
        decimals: 0,
        solution: {
          steps: [[`Apply the rule to the input: ${input} ${rule.label} = ${output}`]],
          visual: { type: 'machine', rule: rule.label, pairs: [[input, output]] },
          answer: [`${input} ${rule.label} = ${output}`],
        },
      };
    }

    if (level === 2) {
      const rule = oneStepRule(rng, false);
      const inputs = rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 4);
      const known = inputs.slice(0, 3).sort((p, q) => p - q);
      const ask = inputs[3] as number;
      const output = rule.apply(ask);
      const first = known[0] as number;
      return {
        kind: 'numeric',
        prompt: ['Work out the rule. What number is missing?'],
        visual: { type: 'machine', pairs: [...known.map((x): [number, number] => [x, rule.apply(x)]), [ask, null]] },
        answer: output,
        answerText: String(output),
        decimals: 0,
        solution: {
          steps: [
            [`Compare each input with its output. ${first} becomes ${rule.apply(first)}: the machine ${rule.describe}. The other pairs fit too.`],
            [`Use the same rule on ${ask}: ${ask} ${rule.label} = ${output}`],
          ],
          visual: { type: 'machine', rule: rule.label, pairs: [...known.map((x): [number, number] => [x, rule.apply(x)]), [ask, output]] },
          answer: [`${ask} ${rule.label} = ${output}`],
        },
      };
    }

    const m = rng.int(2, 6);
    const c = rng.int(1, 9);
    const apply = (x: number): number => x * m + c;
    const ask = rng.int(6, 12);
    const label = `${TIMES} ${m}, then + ${c}`;
    return {
      kind: 'numeric',
      prompt: ['This machine uses two steps. What number is missing?'],
      visual: { type: 'machine', pairs: [[1, apply(1)], [2, apply(2)], [3, apply(3)], [ask, null]] },
      answer: apply(ask),
      answerText: String(apply(ask)),
      decimals: 0,
      solution: {
        steps: [
          [`Each time the input goes up by 1, the output goes up by ${m}. So the first step is ${TIMES} ${m}.`],
          [`Check with input 1: 1 ${TIMES} ${m} = ${m}, but the output is ${apply(1)}. The second step is + ${c}.`],
          [`${ask} ${TIMES} ${m} = ${ask * m}, then ${ask * m} + ${c} = ${apply(ask)}`],
        ],
        visual: { type: 'machine', rule: label, pairs: [[1, apply(1)], [2, apply(2)], [3, apply(3)], [ask, apply(ask)]] },
        answer: [`${ask} ${TIMES} ${m} + ${c} = ${apply(ask)}`],
      },
    };
  },
};

/* ---------- Equations ---------- */

interface Equation {
  text: string;
  value: number;
  steps: string[];
}

function buildEquation(level: number, rng: Rng, v: string): Equation {
  if (level === 1) {
    const form = rng.int(0, 2);
    if (form === 2) {
      const a = rng.int(2, 9);
      const n = rng.int(2, 12);
      return { text: `${a} ${TIMES} ${v} = ${a * n}`, value: n, steps: [`Undo the multiplying by dividing: ${a * n} ${DIVIDE} ${a} = ${n}`, `Check: ${a} ${TIMES} ${n} = ${a * n}`] };
    }
    const a = rng.int(3, 30);
    const n = rng.int(2, 30);
    const text = form === 0 ? `${v} + ${a} = ${a + n}` : `${a} + ${v} = ${a + n}`;
    return { text, value: n, steps: [`Undo the adding by subtracting: ${a + n} − ${a} = ${n}`, `Check: ${form === 0 ? `${n} + ${a}` : `${a} + ${n}`} = ${a + n}`] };
  }

  if (level === 2) {
    const form = rng.int(0, 2);
    if (form === 0) {
      const a = rng.int(3, 30);
      const b = rng.int(2, 30);
      return { text: `${v} − ${a} = ${b}`, value: a + b, steps: [`Undo the subtracting by adding: ${b} + ${a} = ${a + b}`, `Check: ${a + b} − ${a} = ${b}`] };
    }
    if (form === 1) {
      const n = rng.int(2, 20);
      const b = rng.int(2, 30);
      return {
        text: `${n + b} − ${v} = ${b}`,
        value: n,
        steps: [`Ask: what do you take from ${n + b} to leave ${b}? ${n + b} − ${b} = ${n}`, `Check: ${n + b} − ${n} = ${b}`],
      };
    }
    const a = rng.int(2, 9);
    const b = rng.int(2, 12);
    return { text: `${v} ${DIVIDE} ${a} = ${b}`, value: a * b, steps: [`Undo the dividing by multiplying: ${b} ${TIMES} ${a} = ${a * b}`, `Check: ${a * b} ${DIVIDE} ${a} = ${b}`] };
  }

  const a = rng.int(2, 9);
  const n = rng.int(2, 12);
  if (rng.chance(0.5)) {
    const b = rng.int(1, 20);
    const c = a * n + b;
    return {
      text: `${a} ${TIMES} ${v} + ${b} = ${c}`,
      value: n,
      steps: [`Undo the last step first. Subtract ${b}: ${c} − ${b} = ${c - b}, so ${a} ${TIMES} ${v} = ${c - b}.`, `Then divide by ${a}: ${c - b} ${DIVIDE} ${a} = ${n}`, `Check: ${a} ${TIMES} ${n} + ${b} = ${c}`],
    };
  }
  const b = drawUntil(() => rng.int(1, 20), (x) => x < a * n, 'a smaller number to subtract');
  const c = a * n - b;
  return {
    text: `${a} ${TIMES} ${v} − ${b} = ${c}`,
    value: n,
    steps: [`Undo the last step first. Add ${b}: ${c} + ${b} = ${c + b}, so ${a} ${TIMES} ${v} = ${c + b}.`, `Then divide by ${a}: ${c + b} ${DIVIDE} ${a} = ${n}`, `Check: ${a} ${TIMES} ${n} − ${b} = ${c}`],
  };
}

export const solveEquations: SkillDef = {
  id: 'solve-equations',
  title: 'Mystery number',
  goal: 'Solve equations by undoing operations.',
  strand: 'algebra',
  topic: TOPIC,
  grade: 6,
  levels: ['Add or multiply', 'Subtract or divide', 'Two steps'],
  make(level, rng) {
    // No "x": it looks too much like the multiplication sign at this age.
    const v = rng.pick(['n', 'k', 'm', 'p', 'y']);
    const eq = buildEquation(level, rng, v);
    return {
      kind: 'numeric',
      prompt: ['Solve: ', em(eq.text)],
      answer: eq.value,
      answerText: String(eq.value),
      decimals: 0,
      prefix: `${v} =`,
      solution: { steps: eq.steps.map((s): Rich => [s]), answer: [`${v} = ${eq.value}`] },
    };
  },
};
