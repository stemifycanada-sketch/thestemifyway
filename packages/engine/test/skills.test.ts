import assert from 'node:assert/strict';
import test from 'node:test';
import { FIRST_GRADE, generateItem, getSkill, grade, itemFromId, LAST_GRADE, parseNumber, richToText, SKILLS, skillsFor, subjectOf, toPublicItem, type Item, type Rich, type RichPart, type Visual } from '../src/index.ts';

/**
 * Two layers of checks, run over every skill, every level and many seeds:
 *
 * 1. Structure: the item is well formed, reproducible, and its own answer key
 *    grades as correct while near misses grade as wrong.
 * 2. Oracles: for each skill, the answer is worked out again here from what the
 *    child actually sees (prompt, options, picture), independently of the
 *    generator's own arithmetic. A wrong answer key cannot hide behind
 *    self-consistency.
 */

const SEEDS = 400;

function forEachItem(skillId: string, fn: (item: Item) => void): void {
  const skill = getSkill(skillId);
  for (let level = 1; level <= skill.levels.length; level++) {
    for (let seed = 0; seed < SEEDS; seed++) {
      const item = generateItem(skillId, level, seed);
      try {
        fn(item);
      } catch (error) {
        const detail = `${item.id}: ${richToText(item.prompt)}`;
        throw new Error(`${(error as Error).message}\n  at item ${detail}`, { cause: error });
      }
    }
  }
}

const isFrac = (part: RichPart): part is { frac: [number | null, number | null] } => typeof part === 'object' && 'frac' in part;
const isMixed = (part: RichPart): part is { mixed: [number, number, number] } => typeof part === 'object' && 'mixed' in part;
const isEm = (part: RichPart): part is { em: string } => typeof part === 'object' && 'em' in part;
const fracsIn = (rich: Rich): Array<[number | null, number | null]> => rich.filter(isFrac).map((p) => p.frac);
const numbersIn = (text: string): number[] => (text.replace(/[  ]/g, '').match(/\d+(\.\d+)?/g) ?? []).map(Number);
const jsExpr = (text: string): string => text.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
const evaluate = (text: string): number => Number(new Function(`return (${jsExpr(text)});`)());
const near = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;

function checkVisual(visual: Visual | undefined): void {
  if (!visual) return;
  switch (visual.type) {
    case 'array':
      assert.ok(visual.rows >= 1 && visual.rows <= 12 && visual.cols >= 1 && visual.cols <= 12, 'array fits on screen');
      if (visual.splitCol !== undefined) assert.ok(visual.splitCol > 0 && visual.splitCol < visual.cols, 'array split is inside');
      break;
    case 'areaModel':
      assert.ok(visual.colParts.length >= 1 && visual.rowParts.length >= 1);
      break;
    case 'bars':
      for (const bar of visual.bars) assert.ok(bar.d >= 2 && bar.d <= 12 && bar.n >= 0 && bar.n <= bar.d, 'bar is drawable');
      break;
    case 'grid':
      assert.ok(visual.filled >= 0 && visual.filled <= visual.rows * visual.cols);
      break;
    case 'rect':
      assert.ok(visual.w > 0 && visual.h > 0 && visual.wLabel.length > 0 && visual.hLabel.length > 0);
      break;
    case 'machine':
      assert.ok(visual.pairs.length >= 1);
      break;
    case 'line':
      assert.ok(visual.divisions >= 2 && visual.divisions <= 12, 'line has a sensible number of jumps');
      if (visual.mark !== undefined) assert.ok(visual.mark >= 0 && visual.mark <= visual.divisions);
      for (const label of visual.labels) assert.ok(label.tick >= 0 && label.tick <= visual.divisions);
      break;
    case 'placeValue':
      assert.match(visual.digits[visual.highlight] ?? '', /^\d$/, 'highlight points at a digit');
      break;
    case 'cards':
      assert.ok(visual.values.length >= 3 && visual.values.length <= 7);
      break;
    case 'marbles':
      assert.ok(visual.groups.reduce((sum, g) => sum + g.count, 0) <= 20, 'marbles fit in the bag');
      assert.equal(new Set(visual.groups.map((g) => g.color)).size, visual.groups.length, 'each colour appears once');
      break;
    case 'column':
      assert.equal(visual.lines.length, 3);
      assert.equal(new Set(visual.lines.map((line) => line.length)).size, 1, 'column lines are aligned');
      break;
  }
}

test('catalogue is well formed', () => {
  assert.equal(SKILLS.length, 86);
  assert.equal(new Set(SKILLS.map((s) => s.id)).size, SKILLS.length, 'skill ids are unique');
  for (const skill of SKILLS) {
    assert.match(skill.id, /^[a-z][a-z0-9-]+$/);
    assert.ok(skill.title.length > 0 && skill.title.length <= 28, `${skill.id} title fits a card`);
    assert.ok(skill.goal.endsWith('.'));
    assert.equal(skill.levels.length, 3);
    assert.ok(Number.isInteger(skill.grade) && skill.grade >= FIRST_GRADE && skill.grade <= LAST_GRADE, `${skill.id} has a grade from 1 to 12`);
  }
});

test('every grade from 1 to 12 has math and science to practise', () => {
  for (let grade = FIRST_GRADE; grade <= LAST_GRADE; grade++) {
    for (const subject of ['math', 'science'] as const) {
      const skills = skillsFor(grade, subject);
      assert.ok(skills.length >= 3, `Grade ${grade} ${subject} has ${skills.length} skills`);
      assert.ok(skills.every((skill) => subjectOf(skill) === subject && skill.grade === grade));
    }
  }
  assert.equal(SKILLS.filter((skill) => subjectOf(skill) === 'science').length, 37);
});

test('every item is reproducible, well formed and graded by its own key', () => {
  for (const skill of SKILLS) {
    forEachItem(skill.id, (item) => {
      // Reproducible, including through its id.
      assert.deepEqual(generateItem(item.skillId, item.level, item.seed), item);
      assert.deepEqual(itemFromId(item.id), item);

      assert.ok(richToText(item.prompt).trim().length > 0, 'prompt has text');
      assert.ok(item.solution.steps.length >= 1 && item.solution.steps.length <= 4, 'solution has 1 to 4 steps');
      for (const step of item.solution.steps) assert.ok(richToText(step).trim().length > 0);
      assert.ok(richToText(item.solution.answer).trim().length > 0);
      assert.ok(!/\b(undefined|NaN|null|Infinity)\b|\[object/.test([item.prompt, item.solution.answer, ...item.solution.steps].map(richToText).join(' ')), 'no leaked placeholders');
      checkVisual(item.visual);
      checkVisual(item.solution.visual);

      const pub = toPublicItem(item);
      for (const secret of ['answer', 'answerText', 'answerTick', 'target', 'solution']) assert.ok(!(secret in pub), `public item hides ${secret}`);

      switch (item.kind) {
        case 'choice': {
          assert.ok(item.options.length >= 2 && item.options.length <= 4);
          assert.equal(new Set(item.options.map(richToText)).size, item.options.length, 'options are distinct');
          item.options.forEach((_, index) => {
            assert.equal(grade(item, { kind: 'choice', index }).status, index === item.answer ? 'correct' : 'incorrect');
          });
          break;
        }
        case 'numeric': {
          assert.ok(Number.isFinite(item.answer) && item.answer >= 0, 'answer is a non-negative number');
          const parsed = parseNumber(item.answerText);
          assert.ok(parsed !== null && near(parsed, item.answer), 'answerText matches answer');
          const places = (item.answerText.split('.')[1] ?? '').length;
          assert.ok(places <= item.decimals, 'answer fits the keypad');
          assert.equal(grade(item, { kind: 'numeric', text: item.answerText }).status, 'correct');
          assert.equal(grade(item, { kind: 'numeric', text: String(item.answer + 1) }).status, 'incorrect');
          assert.equal(grade(item, { kind: 'numeric', text: '' }).status, 'invalid');
          break;
        }
        case 'fraction': {
          const [n, d] = item.answer;
          assert.ok(Number.isInteger(n) && Number.isInteger(d) && n > 0 && d > 0);
          assert.equal(grade(item, { kind: 'fraction', n: String(n * 2), d: String(d * 2) }).status, item.simplest ? 'almost' : 'correct');
          assert.equal(grade(item, { kind: 'fraction', n: String(n + 1), d: String(d) }).status, 'incorrect');
          assert.equal(grade(item, { kind: 'fraction', n: String(n), d: '0' }).status, 'invalid');
          break;
        }
        case 'shade': {
          const cells = item.rows * item.cols;
          assert.ok(item.target >= 1 && item.target < cells, 'target is a proper part of the shape');
          assert.ok(item.cols <= 8 && item.rows <= 3, 'shape fits on a phone');
          const firstCells = (count: number): number[] => Array.from({ length: count }, (_, i) => i);
          assert.equal(grade(item, { kind: 'shade', cells: firstCells(item.target) }).status, 'correct');
          assert.equal(grade(item, { kind: 'shade', cells: firstCells(item.target).map((c) => cells - 1 - c) }).status, 'correct', 'any cells count');
          assert.equal(grade(item, { kind: 'shade', cells: firstCells(item.target + 1) }).status, 'incorrect');
          assert.equal(grade(item, { kind: 'shade', cells: [] }).status, 'invalid');
          break;
        }
        case 'numberline': {
          assert.ok(item.divisions >= 2 && item.divisions <= 12);
          assert.ok(item.answerTick > 0 && item.answerTick < item.divisions, 'answer is strictly inside the line');
          assert.ok(!item.labels.some((label) => label.tick === item.answerTick), 'the answer tick is not labelled');
          assert.equal(grade(item, { kind: 'numberline', tick: item.answerTick }).status, 'correct');
          assert.equal(grade(item, { kind: 'numberline', tick: item.answerTick - 1 }).status, 'incorrect');
          break;
        }
        case 'order': {
          const n = item.tiles.length;
          assert.ok(n >= 3 && n <= 4);
          assert.deepEqual([...item.answer].sort(), Array.from({ length: n }, (_, i) => i), 'answer is a permutation');
          assert.equal(new Set(item.tiles.map(richToText)).size, n, 'tiles are distinct');
          assert.equal(grade(item, { kind: 'order', order: item.answer }).status, 'correct');
          assert.equal(grade(item, { kind: 'order', order: [...item.answer].reverse() }).status, 'incorrect');
          assert.equal(grade(item, { kind: 'order', order: item.answer.slice(1) }).status, 'invalid');
          break;
        }
      }
    });
  }
});

test('levels produce real variety', () => {
  for (const skill of SKILLS) {
    for (let level = 1; level <= 3; level++) {
      const seen = new Set<string>();
      for (let seed = 0; seed < SEEDS; seed++) {
        const item = generateItem(skill.id, level, seed);
        seen.add(richToText(item.prompt) + JSON.stringify(item.visual ?? '') + ('options' in item ? JSON.stringify(item.options) : '') + ('tiles' in item ? JSON.stringify(item.tiles) : ''));
      }
      assert.ok(seen.size >= 12, `${skill.id} level ${level} has only ${seen.size} distinct questions`);
    }
  }
});

/* ---------- Oracles: recompute each answer from what the child sees ---------- */

function numericAnswer(item: Item): number {
  assert.equal(item.kind, 'numeric');
  return (item as Extract<Item, { kind: 'numeric' }>).answer;
}

test('oracle: times tables, division facts and big multiplications', () => {
  for (const id of ['mult-facts', 'mult-multidigit']) {
    forEachItem(id, (item) => {
      const m = /^(\d+) × (\d+) = \?$/.exec(richToText(item.prompt));
      assert.ok(m, 'prompt is a product');
      assert.equal(numericAnswer(item), Number(m[1]) * Number(m[2]));
      if (item.solution.visual?.type === 'areaModel') {
        const v = item.solution.visual;
        const sum = (xs: number[]): number => xs.reduce((s, x) => s + x, 0);
        assert.equal(sum(v.colParts) * sum(v.rowParts), numericAnswer(item), 'area model matches the product');
      }
    });
  }
  forEachItem('div-facts', (item) => {
    const m = /^(\d+) ÷ (\d+) = \?$/.exec(richToText(item.prompt));
    assert.ok(m);
    assert.equal(numericAnswer(item) * Number(m[2]), Number(m[1]));
  });
});

test('oracle: division with remainders', () => {
  forEachItem('div-remainders', (item) => {
    const text = richToText(item.prompt);
    if (item.kind === 'choice') {
      const m = /^(\d+) ÷ (\d+) = \?$/.exec(text);
      assert.ok(m);
      const [n, d] = [Number(m[1]), Number(m[2])];
      assert.equal(richToText(item.options[item.answer] as Rich), `${Math.floor(n / d)} R ${n % d}`);
      assert.ok(n % d !== 0, 'there is a remainder');
      return;
    }
    const nums = numbersIn(text);
    const [n, d] = text.startsWith('Tickets') ? [nums[1] as number, nums[0] as number] : [nums[0] as number, nums[1] as number];
    const expected = /left over/.test(text) ? n % d : /needed|do they need/.test(text) ? Math.ceil(n / d) : Math.floor(n / d);
    assert.equal(numericAnswer(item), expected);
  });
});

test('oracle: order of operations', () => {
  forEachItem('order-of-operations', (item) => {
    const text = richToText(item.prompt).replace(/ = \?$/, '');
    assert.equal(numericAnswer(item), evaluate(text));
    assert.ok(Number.isInteger(numericAnswer(item)));
  });
});

test('oracle: shading and number lines', () => {
  forEachItem('frac-shade', (item) => {
    assert.equal(item.kind, 'shade');
    if (item.kind !== 'shade') return;
    const [n, d] = fracsIn(item.prompt)[0] as [number, number];
    assert.ok(n < d, 'fraction is proper');
    assert.equal(item.target * d, n * item.rows * item.cols);
  });
  forEachItem('frac-numberline', (item) => {
    assert.equal(item.kind, 'numberline');
    if (item.kind !== 'numberline') return;
    const one = item.labels.find((label) => richToText(label.text) === '1');
    assert.ok(one, 'the line shows where 1 is');
    const mixedPart = item.prompt.find(isMixed);
    const [n, d] = mixedPart ? [mixedPart.mixed[0] * mixedPart.mixed[2] + mixedPart.mixed[1], mixedPart.mixed[2]] : (fracsIn(item.prompt)[0] as [number, number]);
    assert.equal(item.answerTick * d, n * one.tick);
  });
});

test('oracle: equivalent fractions, comparing and adding', () => {
  forEachItem('frac-equivalent', (item) => {
    if (item.kind === 'fraction') {
      const [n, d] = fracsIn(item.prompt)[0] as [number, number];
      const [an, ad] = item.answer;
      assert.equal(n * ad, an * d, 'same value');
      assert.equal(grade(item, { kind: 'fraction', n: String(an), d: String(ad) }).status, 'correct', 'key is in lowest terms');
      assert.equal(grade(item, { kind: 'fraction', n: String(n), d: String(d) }).status, 'almost', 'the unsimplified fraction is only almost right');
      return;
    }
    const [left, right] = fracsIn(item.prompt) as [[number | null, number | null], [number | null, number | null]];
    const fill = (x: number | null): number => x ?? numericAnswer(item);
    assert.equal(fill(left[0]) * fill(right[1]), fill(right[0]) * fill(left[1]));
    assert.equal([...left, ...right].filter((x) => x === null).length, 1, 'exactly one box to fill');
  });

  forEachItem('frac-compare', (item) => {
    assert.equal(item.kind, 'choice');
    if (item.kind !== 'choice') return;
    const [a, b] = fracsIn(item.options[0] as Rich)[0] as [number, number];
    const [c, d] = fracsIn(item.options[1] as Rich)[0] as [number, number];
    const expected = a * d > c * b ? 0 : a * d < c * b ? 1 : 2;
    assert.equal(item.answer, expected);
    assert.ok(expected < item.options.length, 'equal fractions only appear when "equal" is an option');
  });

  forEachItem('frac-add', (item) => {
    assert.equal(item.kind, 'fraction');
    if (item.kind !== 'fraction') return;
    const [[a, b], [c, d]] = fracsIn(item.prompt) as [[number, number], [number, number]];
    const sign = richToText(item.prompt).includes('−') ? -1 : 1;
    const [n, den] = [a * d + sign * c * b, b * d];
    const [an, ad] = item.answer;
    assert.equal(n * ad, an * den);
    assert.ok(n > 0 && n % den !== 0, 'result is positive and not a whole number');
  });
});

test('oracle: decimals', () => {
  forEachItem('dec-place-value', (item) => {
    assert.equal(item.kind, 'choice');
    if (item.kind !== 'choice') return;
    const text = richToText(item.prompt);
    const picked = richToText(item.options[item.answer] as Rich);
    const reverse = /^Which number has the digit (\d) in the (\w+) place\?$/.exec(text);
    const placeOffset: Record<string, number> = { tenths: 1, hundredths: 2, thousandths: 3 };
    if (reverse) {
      const offset = placeOffset[reverse[2] as string] as number;
      const digitAt = (s: string): string => s[s.indexOf('.') + offset] as string;
      assert.equal(digitAt(picked), reverse[1]);
      item.options.forEach((option, i) => {
        if (i !== item.answer) assert.notEqual(digitAt(richToText(option)), reverse[1]);
      });
      return;
    }
    assert.equal(item.visual?.type, 'placeValue');
    if (item.visual?.type !== 'placeValue') return;
    const { digits, highlight } = item.visual;
    const dot = digits.indexOf('.');
    const place = highlight < dot ? dot - highlight - 1 : dot - highlight;
    const expected = Number(digits[highlight]) * 10 ** place;
    assert.ok(near(Number(picked), expected), `expected ${expected}, key says ${picked}`);
  });

  forEachItem('dec-order', (item) => {
    assert.equal(item.kind, 'order');
    if (item.kind !== 'order') return;
    const values = item.answer.map((i) => Number(richToText(item.tiles[i] as Rich)));
    const ascending = (item.prompt.find(isEm) as { em: string }).em === 'least';
    for (let i = 1; i < values.length; i++) {
      assert.ok(ascending ? (values[i - 1] as number) < (values[i] as number) : (values[i - 1] as number) > (values[i] as number), `not in order: ${values.join(', ')}`);
    }
  });

  forEachItem('dec-add-sub', (item) => {
    const m = /^([\d.]+) ([+−]) ([\d.]+) = \?$/.exec(richToText(item.prompt));
    assert.ok(m);
    const toThousandths = (s: string): number => Math.round(Number(s) * 1000);
    const expected = m[2] === '+' ? toThousandths(m[1] as string) + toThousandths(m[3] as string) : toThousandths(m[1] as string) - toThousandths(m[3] as string);
    assert.equal(Math.round(numericAnswer(item) * 1000), expected);
    assert.ok(expected > 0);
  });
});

test('oracle: percents, ratios and rates', () => {
  forEachItem('percent-of', (item) => {
    const m = /^(\d+)% of (\d+) = \?$/.exec(richToText(item.prompt));
    assert.ok(m);
    assert.equal(numericAnswer(item) * 100, Number(m[1]) * Number(m[2]));
    assert.ok(Number.isInteger(numericAnswer(item)));
    // Every number shown in the worked solution should be whole: no stray halves.
    for (const step of item.solution.steps) assert.ok(!/\d\.\d/.test(richToText(step)), 'solution uses whole numbers');
  });

  forEachItem('ratio-equivalent', (item) => {
    const text = richToText(item.prompt);
    const nums = numbersIn(text);
    const answer = numericAnswer(item);
    if (item.level === 1) {
      const m = /^(\d+) : (\d+) = (\?|\d+) : (\?|\d+)$/.exec(text);
      assert.ok(m);
      const c = m[3] === '?' ? answer : Number(m[3]);
      const e = m[4] === '?' ? answer : Number(m[4]);
      assert.equal(Number(m[1]) * e, Number(m[2]) * c);
    } else if (item.level === 2) {
      const [a, b, more] = nums as [number, number, number];
      assert.equal(answer * b, a * more);
    } else {
      const [first, second, target] = nums as [number, number, number];
      const [amount, total] = text.includes('apples') ? [first, second] : [second, first];
      assert.equal(answer * amount, total * target);
    }
  });
});

test('oracle: function machines and equations', () => {
  forEachItem('function-machine', (item) => {
    assert.equal(item.visual?.type, 'machine');
    if (item.visual?.type !== 'machine') return;
    const pairs = item.visual.pairs;
    const ask = (pairs.find(([, out]) => out === null) as [number, null])[0];
    const known = pairs.filter(([, out]) => out !== null) as Array<[number, number]>;
    let expected: number;
    if (item.level === 1) {
      const rule = item.visual.rule as string;
      expected = evaluate(`${ask} ${rule}`);
      assert.ok(expected > 0);
    } else {
      // Fit a straight line through the known pairs, then check every pair sits on it.
      const [[x1, y1], [x2, y2]] = known as [[number, number], [number, number]];
      const m = (y2 - y1) / (x2 - x1);
      const c = y1 - m * x1;
      for (const [x, y] of known) assert.ok(near(m * x + c, y), 'pairs follow one rule');
      expected = m * ask + c;
      assert.ok(!known.some(([x]) => x === ask), 'the asked input is not already in the table');
    }
    assert.ok(near(numericAnswer(item), expected));
  });

  forEachItem('solve-equations', (item) => {
    assert.equal(item.kind, 'numeric');
    if (item.kind !== 'numeric') return;
    const equation = (item.prompt.find(isEm) as { em: string }).em;
    const letter = (item.prefix as string)[0] as string;
    assert.ok(equation.includes(letter), 'the letter in the equation matches the answer box');
    const [lhs, rhs] = equation.replace(new RegExp(`\\b${letter}\\b`, 'g'), `(${item.answer})`).split(' = ') as [string, string];
    assert.ok(near(evaluate(lhs), evaluate(rhs)), `${equation} is not solved by ${item.answer}`);
    assert.ok(Number.isInteger(item.answer) && item.answer > 0);
  });
});

test('oracle: area, perimeter and metric conversions', () => {
  forEachItem('area-perimeter', (item) => {
    assert.equal(item.visual?.type, 'rect');
    if (item.visual?.type !== 'rect') return;
    const { w, h } = item.visual;
    const text = richToText(item.prompt);
    const answer = numericAnswer(item);
    if (item.level === 3) {
      assert.equal(answer, h);
      assert.equal(item.visual.hLabel, '?');
      const stated = numbersIn(text)[0] as number;
      assert.equal(stated, text.includes('area') ? w * h : 2 * (w + h));
    } else {
      assert.equal(answer, text.includes('area') ? w * h : 2 * (w + h));
    }
  });

  const factor: Record<string, number> = { 'm>cm': 100, 'km>m': 1000, 'kg>g': 1000, 'L>mL': 1000, 'cm>mm': 10 };
  forEachItem('metric-convert', (item) => {
    const m = /^([\d. ]+) (\w+) = \? (\w+)$/.exec(richToText(item.prompt));
    assert.ok(m);
    const value = Number((m[1] as string).replace(/ /g, ''));
    const [from, to] = [m[2] as string, m[3] as string];
    const answer = numericAnswer(item);
    if (factor[`${from}>${to}`]) assert.ok(near(answer, value * (factor[`${from}>${to}`] as number)));
    else assert.ok(near(answer * (factor[`${to}>${from}`] as number), value), `no conversion known for ${from} to ${to}`);
  });
});

test('oracle: data and probability', () => {
  forEachItem('data-centre', (item) => {
    assert.equal(item.visual?.type, 'cards');
    if (item.visual?.type !== 'cards') return;
    const values = [...item.visual.values].sort((p, q) => p - q);
    const text = richToText(item.prompt);
    const answer = numericAnswer(item);
    if (text.includes('mean')) {
      assert.equal(answer * values.length, values.reduce((s, v) => s + v, 0));
    } else if (text.includes('median')) {
      assert.equal(values.length % 2, 1);
      assert.equal(answer, values[(values.length - 1) / 2]);
    } else if (text.includes('range')) {
      assert.equal(answer, (values[values.length - 1] as number) - (values[0] as number));
    } else {
      const tally = new Map<number, number>();
      for (const v of values) tally.set(v, (tally.get(v) ?? 0) + 1);
      const best = Math.max(...tally.values());
      const modes = [...tally.entries()].filter(([, count]) => count === best).map(([v]) => v);
      assert.deepEqual(modes, [answer], 'exactly one mode');
    }
  });

  forEachItem('probability', (item) => {
    assert.equal(item.visual?.type, 'marbles');
    if (item.visual?.type !== 'marbles') return;
    const text = richToText(item.prompt);
    const total = item.visual.groups.reduce((s, g) => s + g.count, 0);
    const not = /not (\w+)/.exec(text);
    const plain = /picking a (\w+) marble/.exec(text);
    const color = (not ?? plain)?.[1];
    const count = item.visual.groups.find((g) => g.color === color)?.count;
    assert.ok(count !== undefined, 'the colour asked about is in the bag');
    const favourable = not ? total - count : count;
    if (item.kind === 'fraction') assert.equal(item.answer[0] * total, favourable * item.answer[1]);
    else assert.equal(numericAnswer(item) * total, favourable * 100);
  });
});

test('oracle: making change', () => {
  forEachItem('making-change', (item) => {
    const text = richToText(item.prompt);
    const cents = (s: string): number => Math.round(Number(s) * 100);
    const money = [...text.matchAll(/\$(\d+(?:\.\d\d)?)/g)].map((m) => cents(m[1] as string));
    const quantity = /^You buy (\d+)/.exec(text);
    const [price, paid] = money as [number, number];
    const expected = paid - price * (quantity ? Number(quantity[1]) : 1);
    assert.equal(Math.round(numericAnswer(item) * 100), expected);
    assert.ok(expected > 0, 'there is change to give');
    assert.equal(expected % 5, 0, 'change can be made without pennies');
  });
});

/* ---------- Grades 1-3 and 7-12 math, and science ---------- */

const SUPER: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '-' };
const SUB: Record<string, string> = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const unsub = (text: string): string => text.replace(/[₀-₉]/g, (ch) => SUB[ch] as string);

/**
 * Work out a written expression, such as "3(x + 4) − x²" or "64^(2/3)", with x set to a number.
 * This reads the text the child sees. It shares no code with the generators.
 */
function calc(text: string, x = 0): number {
  const js = text
    .replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+/g, (run) => `**(${[...run].map((ch) => SUPER[ch]).join('')})`)
    .replace(/\^/g, '**')
    .replace(/√(\d+)/g, 'Math.sqrt($1)')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/(\d)\s*x/g, '$1*x')
    .replace(/(\d|x)\s*\(/g, '$1*(')
    .replace(/\)\s*\(/g, ')*(')
    .replace(/\)\s*x/g, ')*x');
  assert.match(js, /^[\dx\s+\-*/().Mathsqrt]+$/, `cannot read "${text}"`);
  return Number(new Function('x', `return (${js});`)(x));
}
const promptOf = (item: Item): string => richToText(item.prompt);
const optionTexts = (item: Item): string[] => (item as Extract<Item, { kind: 'choice' }>).options.map(richToText);
const rightOption = (item: Item): string => optionTexts(item)[(item as Extract<Item, { kind: 'choice' }>).answer] as string;
const SAMPLES = [-2.5, -1, 0.5, 2, 3.25];
const sameExpression = (p: string, q: string): boolean => SAMPLES.every((x) => near(calc(p, x), calc(q, x)));

test('oracle: early arithmetic, counting, place value and coins', () => {
  for (const id of ['add-within-20', 'sub-within-20', 'add-sub-100', 'add-sub-1000']) {
    forEachItem(id, (item) => {
      const text = promptOf(item);
      const [left, right] = text.split('=').map((side) => side.trim()) as [string, string];
      if (!left.includes('?')) return assert.equal(numericAnswer(item), calc(left), text);
      // A missing number: put the answer in the gap and both sides must agree.
      assert.equal(calc(left.replace('?', String(numericAnswer(item)))), Number(right), text);
    });
  }
  forEachItem('count-on', (item) => {
    const shown = numbersIn(promptOf(item));
    assert.equal(shown.length, 3);
    const step = (shown[1] as number) - (shown[0] as number);
    assert.equal((shown[2] as number) - (shown[1] as number), step, 'the pattern is steady');
    assert.equal(numericAnswer(item), (shown[2] as number) + step);
  });
  forEachItem('place-value-100', (item) => {
    const text = promptOf(item), n = numbersIn(text);
    if (item.level === 1) return assert.equal(numericAnswer(item), (n[0] as number) * 10 + (n[1] as number));
    if (item.level === 3) return assert.equal(numericAnswer(item), (n[0] as number) * 100 + (n[1] as number) * 10 + (n[2] as number));
    const [digit, number] = n as [number, number];
    const place = String(number).length - 1 - String(number).indexOf(String(digit));
    assert.equal(String(number).split(String(digit)).length, 2, 'the digit appears once');
    assert.equal(numericAnswer(item), digit * 10 ** place);
  });
  forEachItem('coins', (item) => {
    const worth: Record<string, number> = { nickel: 5, dime: 10, quarter: 25, loonie: 100, toonie: 200 };
    const cents = [...promptOf(item).matchAll(/(\d+) (nickel|dime|quarter|loonie|toonie)s?/g)].reduce((sum, m) => sum + Number(m[1]) * (worth[m[2] as string] as number), 0);
    assert.ok(cents > 0);
    assert.equal(numericAnswer(item), item.level === 3 ? cents / 100 : cents);
  });
  forEachItem('equal-groups', (item) => {
    const [first, second] = numbersIn(promptOf(item)) as [number, number];
    assert.equal(numericAnswer(item), item.level === 3 ? first / second : first * second);
  });
  forEachItem('fraction-of-set', (item) => {
    const [[n, d]] = fracsIn(item.prompt) as [[number, number]];
    const whole = numbersIn(item.prompt.filter((part) => typeof part === 'string').join(' ')).at(-1) as number;
    assert.equal(numericAnswer(item), (whole * n) / d);
  });
});

test('oracle: integers, percents and equations', () => {
  forEachItem('integers', (item) => {
    const value = calc(promptOf(item).replace('= ?', ''));
    assert.equal(calc(rightOption(item)), value, 'the keyed option is the value of the expression');
    assert.equal(optionTexts(item).filter((option) => calc(option) === value).length, 1, 'only one option is right');
  });
  forEachItem('percent-problems', (item) => {
    const n = numbersIn(promptOf(item));
    if (item.level === 1) return assert.ok(near(numericAnswer(item), ((n[0] as number) / 100) * (n[1] as number)));
    if (item.level === 2) return assert.ok(near(numericAnswer(item), (n[0] as number) * (1 - (n[1] as number) / 100)));
    assert.ok(near(numericAnswer(item), ((n[0] as number) / (n[1] as number)) * 100));
  });
  for (const id of ['two-step-equations', 'equations-both-sides']) {
    forEachItem(id, (item) => {
      const [, left, right] = /^Solve (.+) = (.+)\. x = \?$/.exec(promptOf(item)) as unknown as [string, string, string];
      const x = numericAnswer(item);
      assert.ok(near(calc(left, x), calc(right, x)), 'the answer satisfies the equation');
      assert.ok(!near(calc(left, x + 1), calc(right, x + 1)), 'and a different number does not');
    });
  }
});

test('oracle: powers, roots, exponent laws and logarithms', () => {
  forEachItem('powers', (item) => {
    const text = promptOf(item);
    if (item.level < 3) return assert.ok(near(numericAnswer(item), calc(text.replace('= ?', ''))));
    const [left, base] = /^(.+) = (\d+) to the power of \?$/.exec(text)!.slice(1) as [string, string];
    assert.ok(near(calc(left), Number(base) ** numericAnswer(item)));
  });
  forEachItem('exponent-laws', (item) => {
    const left = /^(.+) = x to the power of \?$/.exec(promptOf(item))![1] as string;
    for (const x of [2, 3]) assert.ok(near(calc(left, x), x ** numericAnswer(item)));
  });
  forEachItem('rational-exponents', (item) => {
    if (item.kind === 'fraction') {
      const value = calc(/^Write (.+) as a fraction\.$/.exec(promptOf(item))![1] as string);
      return assert.ok(near(item.answer[0] / item.answer[1], value));
    }
    assert.ok(Math.abs(numericAnswer(item) - calc(promptOf(item).replace('= ?', ''))) < 1e-6);
  });
  const log = (base: number, n: number): number => Math.log(n) / Math.log(base);
  forEachItem('logarithms', (item) => {
    const text = unsub(promptOf(item));
    if (item.level < 3) {
      const value = calc(text.replace('= ?', '').replace(/log(\d+) (\d+)/g, (_m, base, n) => String(log(Number(base), Number(n)))));
      return assert.ok(Math.abs(numericAnswer(item) - value) < 1e-9, text);
    }
    const [left, right] = /^(.+) = (\d+)\. x = \?$/.exec(text)!.slice(1) as [string, string];
    assert.ok(near(calc(left, numericAnswer(item)), Number(right)), text);
  });
});

test('oracle: right triangles and trigonometry', () => {
  forEachItem('pythagoras', (item) => {
    const sides = [...numbersIn(promptOf(item)), numericAnswer(item)].sort((p, q) => p - q) as [number, number, number];
    assert.equal(sides.length, 3);
    assert.equal(sides[0] ** 2 + sides[1] ** 2, sides[2] ** 2, 'the three sides make a right triangle');
    const hypotenuseAsked = /hypotenuse\?|straight line\?/.test(promptOf(item));
    assert.equal(numericAnswer(item) === sides[2], hypotenuseAsked, 'the answer is the hypotenuse only when that is what was asked');
  });
  forEachItem('trig-ratios', (item) => {
    const text = promptOf(item);
    const side = (name: string): number | undefined => {
      const m = new RegExp(`${name}[^\\d]*?(\\d+)`).exec(text);
      return m ? Number(m[1]) : undefined;
    };
    if (item.kind === 'numeric') {
      const [[n, d]] = fracsIn(item.prompt) as [[number, number]];
      return assert.ok(near(numericAnswer(item), (n / d) * (side('hypotenuse is') as number)));
    }
    assert.equal(item.kind, 'fraction');
    let opposite = side('opposite angle θ is'), adjacent = side('adjacent to (?:it|angle θ) is'), hypotenuse = side('hypotenuse is');
    opposite ??= Math.sqrt(hypotenuse! ** 2 - adjacent! ** 2);
    adjacent ??= Math.sqrt(hypotenuse! ** 2 - opposite ** 2);
    hypotenuse ??= Math.sqrt(opposite ** 2 + adjacent ** 2);
    const name = /Write (sin|cos|tan) θ/.exec(text)![1] as 'sin' | 'cos' | 'tan';
    const expected = name === 'sin' ? opposite / hypotenuse : name === 'cos' ? adjacent / hypotenuse : opposite / adjacent;
    const [n, d] = (item as Extract<Item, { kind: 'fraction' }>).answer;
    assert.ok(near(n / d, expected), text);
  });
});

test('oracle: lines, expressions and quadratics', () => {
  forEachItem('slope', (item) => {
    const text = promptOf(item);
    const n = (text.replace(/−/g, '-').match(/-?\d+/g) ?? []).map(Number);
    if (item.level === 1) return assert.ok(near(numericAnswer(item), ((n[3] as number) - (n[1] as number)) / ((n[2] as number) - (n[0] as number))));
    if (item.level === 2) {
      const [, line, at] = /equation y = (.+)\. What is y when x = (\d+)\?/.exec(text) as unknown as [string, string, string];
      return assert.ok(near(numericAnswer(item), calc(line, Number(at))));
    }
    assert.ok(near(numericAnswer(item), (n[2] as number) - (n[0] as number) * (n[1] as number)));
  });
  for (const id of ['like-terms', 'expand-factor']) {
    forEachItem(id, (item) => {
      const expression = promptOf(item).replace(/^[^:]+: /, '');
      assert.ok(sameExpression(expression, rightOption(item)), 'the keyed option equals the expression');
      assert.equal(optionTexts(item).filter((option) => sameExpression(expression, option)).length, 1, 'only one option is right');
    });
  }
  forEachItem('quadratic-roots', (item) => {
    const text = promptOf(item);
    const equation = /^(.+) = 0\./.exec(text)![1] as string;
    const root = numericAnswer(item);
    assert.ok(near(calc(equation, root), 0), 'the answer is a solution');
    const other = [...Array(61).keys()].map((k) => k - 30).filter((k) => k !== root && near(calc(equation, k), 0));
    assert.equal(other.length, 1, 'there is exactly one other whole-number solution');
    assert.ok(root > (other[0] as number), 'the answer is the larger one');
    if (/positive/.test(text)) assert.ok(root > 0 && (other[0] as number) < 0);
  });
});

test('oracle: functions, sequences, derivatives and counting', () => {
  forEachItem('evaluate-functions', (item) => {
    const text = promptOf(item);
    const f = /f\(x\) = (.+?)(?:\.| and)/.exec(text)![1] as string;
    const g = /g\(x\) = (.+?)\./.exec(text)?.[1];
    const at = Number((/What is f\((?:g\()?(−?\d+)\)/.exec(text)![1] as string).replace('−', '-'));
    assert.ok(near(numericAnswer(item), g ? calc(f, calc(g, at)) : calc(f, at)), text);
  });
  forEachItem('sequences', (item) => {
    const text = promptOf(item);
    const shown = numbersIn(/([\d, ]+), …/.exec(text)![1] as string) as [number, number, number, number];
    const n = Number(/(?:term|first) (\d+)/.exec(text)![1]);
    const geometric = /geometric/.test(text);
    const terms = [shown[0]];
    while (terms.length < n) terms.push(geometric ? (terms.at(-1) as number) * (shown[1] / shown[0]) : (terms.at(-1) as number) + (shown[1] - shown[0]));
    assert.deepEqual(terms.slice(0, 4), shown, 'the rule matches the terms shown');
    assert.equal(numericAnswer(item), /sum/.test(text) ? terms.reduce((sum, term) => sum + term, 0) : terms.at(-1));
  });
  const slopeAt = (f: string, x: number): number => (calc(f, x + 1e-4) - calc(f, x - 1e-4)) / 2e-4;
  forEachItem('derivatives', (item) => {
    const text = promptOf(item);
    const f = /f\(x\) = (.+?)\. /.exec(text)![1] as string;
    if (item.kind === 'choice') {
      const matches = optionTexts(item).filter((option) => [0.7, 1.3, 2.1].every((x) => Math.abs(calc(option, x) - slopeAt(f, x)) < 1e-3));
      return assert.deepEqual(matches, [rightOption(item)], 'only the keyed option is the derivative');
    }
    const at = Number(/(?:x = |f″\()(\d+)/.exec(text)![1]);
    const expected = item.level === 2 ? slopeAt(f, at) : (calc(f, at + 1e-2) - 2 * calc(f, at) + calc(f, at - 1e-2)) / 1e-4;
    assert.ok(Math.abs(numericAnswer(item) - expected) < 1e-3, text);
  });
  const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
  forEachItem('counting-methods', (item) => {
    const text = promptOf(item), n = numbersIn(text);
    if (item.level === 1) return assert.equal(numericAnswer(item), n.length === 1 ? fact(n[0] as number) : Math.round(fact(n[0] as number) / fact(n[1] as number)));
    const [first, second] = n as [number, number];
    const [size, chosen] = item.level === 2 ? [first, second] : [second, first];
    // Count by listing: every ordered pick of `chosen` different people out of `size`.
    let ordered = 0;
    const pick = (used: number[]): void => {
      if (used.length === chosen) return void ordered++;
      for (let person = 0; person < size; person++) if (!used.includes(person)) pick([...used, person]);
    };
    pick([]);
    assert.equal(numericAnswer(item), item.level === 2 ? ordered : ordered / fact(chosen));
  });
});

test('oracle: science formulas give the same answer worked backwards', () => {
  const formulas = SKILLS.filter((skill) => skill.facts?.kind === 'formula');
  assert.equal(formulas.length, 7);
  for (const skill of formulas) {
    forEachItem(skill.id, (item) => {
      const [first, second] = numbersIn(promptOf(item)) as [number, number];
      assert.equal(numericAnswer(item), item.level === 1 ? first * second : first / second);
      assert.ok((item as Extract<Item, { kind: 'numeric' }>).suffix, 'the unit is shown');
    });
  }
});

test('oracle: science sorting and matching questions agree with their tables', () => {
  const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
  let tables = 0;
  for (const skill of SKILLS) {
    const facts = skill.facts;
    if (facts?.kind === 'classify') {
      tables++;
      const home = new Map<string, string>();
      for (const group of facts.groups) {
        assert.ok(group.members.length >= 3, `${skill.id}: ${group.name} has at least three members`);
        for (const member of group.members) {
          assert.ok(!home.has(member.toLowerCase()), `${skill.id}: "${member}" is in two groups`);
          home.set(member.toLowerCase(), group.name);
        }
      }
      const groupOf = (option: string): string => home.get(option.toLowerCase()) ?? assert.fail(`${skill.id}: "${option}" is not in the table`);
      const byLabel = new Map(facts.groups.map((group) => [(group.label ?? group.name).toLowerCase(), group.name]));
      forEachItem(skill.id, (item) => {
        const options = optionTexts(item), text = promptOf(item);
        if (item.level === 1) {
          const member = (item.prompt.find(isEm) as { em: string }).em;
          return assert.equal(byLabel.get(rightOption(item).toLowerCase()), groupOf(member));
        }
        const asked = facts.groups.filter((group) => text.includes(group.name) || text.includes(group.name + 's') || (text.match(/are (.+)\. Which/)?.[1] ?? '').startsWith(group.name.split(' ')[0] as string));
        const inGroup = (group: string): string[] => options.filter((option) => groupOf(option) === group);
        if (item.level === 2) {
          const group = asked.find((candidate) => inGroup(candidate.name).length === 1 && groupOf(rightOption(item)) === candidate.name);
          return assert.ok(group, `exactly one option belongs to the group asked for: ${text} / ${options.join(', ')}`);
        }
        const counts = new Map<string, number>();
        for (const option of options) counts.set(groupOf(option), (counts.get(groupOf(option)) ?? 0) + 1);
        assert.deepEqual([...counts.values()].sort(), [1, 3], 'three belong together and one does not');
        assert.equal(counts.get(groupOf(rightOption(item))), 1, 'the keyed option is the odd one out');
      });
    } else if (facts?.kind === 'match') {
      tables++;
      assert.ok(facts.pairs.length >= 5);
      assert.equal(new Set(facts.pairs.map((pair) => pair[0].toLowerCase())).size, facts.pairs.length, `${skill.id}: terms are different`);
      assert.equal(new Set(facts.pairs.map((pair) => pair[1].toLowerCase())).size, facts.pairs.length, `${skill.id}: descriptions are different`);
      const meaning = new Map(facts.pairs.map((pair) => [pair[0].toLowerCase(), pair[1].toLowerCase()]));
      const termFor = new Map(facts.pairs.map((pair) => [pair[1].toLowerCase(), pair[0].toLowerCase()]));
      forEachItem(skill.id, (item) => {
        const options = optionTexts(item);
        if (item.level === 3) {
          const truePairs = options.filter((option) => {
            const split = option.indexOf(': ');
            return meaning.get(option.slice(0, split).toLowerCase()) === option.slice(split + 2).toLowerCase();
          });
          return assert.deepEqual(truePairs, [rightOption(item)], 'exactly one pairing is true');
        }
        const shown = (item.prompt.find(isEm) as { em: string }).em.toLowerCase();
        const expected = item.level === 1 ? meaning.get(shown) : termFor.get(shown);
        assert.equal(lower(rightOption(item)).toLowerCase(), expected);
        assert.equal(options.filter((option) => option.toLowerCase() === expected).length, 1);
      });
    }
  }
  assert.equal(tables, 30);
});
