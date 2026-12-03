import { BLANK, em, fmtScaled } from '../format.ts';
import type { Rng } from '../rng.ts';
import type { Rich } from '../types.ts';
import { nonRound, shuffledChoice, type SkillDef } from './define.ts';

const TOPIC = 'Decimals';

const PLACE_NAMES: Record<number, string> = {
  2: 'hundreds',
  1: 'tens',
  0: 'ones',
  [-1]: 'tenths',
  [-2]: 'hundredths',
  [-3]: 'thousandths',
};

function placeName(place: number, count = 2): string {
  const name = PLACE_NAMES[place] as string;
  return count === 1 ? name.slice(0, -1) : name;
}

/** The value of a single digit sitting in a place, as text: (7, -2) -> "0.07". */
function digitValue(digit: number, place: number): string {
  if (place >= 0) return String(digit * 10 ** place);
  return '0.' + '0'.repeat(-place - 1) + String(digit);
}

/** Distinct non-zero digits. */
function distinctDigits(rng: Rng, count: number): number[] {
  return rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, count);
}

/** Build "34.7" from digits and the place of the first digit. Returns the text and each digit's string index. */
function writeNumber(digits: number[], topPlace: number): { text: string; indexOf: number[] } {
  let text = '';
  const indexOf: number[] = [];
  digits.forEach((digit, i) => {
    const place = topPlace - i;
    if (place === -1) text += '.';
    indexOf.push(text.length);
    text += String(digit);
  });
  return { text, indexOf };
}

export const decPlaceValue: SkillDef = {
  id: 'dec-place-value',
  title: 'Digit values',
  goal: 'Say what each digit is worth in a decimal number.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Tenths', 'Hundredths', 'Thousandths'],
  make(level, rng) {
    // Level 3, half the time: pick the number that has a digit in a named place.
    if (level === 3 && rng.chance(0.5)) {
      const [x, ...rest] = distinctDigits(rng, 4) as [number, number, number, number];
      const targetPlace = rng.pick([-1, -2, -3]);
      const build = (place: number): string => {
        const others = rng.shuffle(rest);
        const digits = [0, -1, -2, -3].map((p) => (p === place ? x : (others.pop() as number)));
        return writeNumber(digits, 0).text;
      };
      const correct = build(targetPlace);
      const wrong = [0, -1, -2, -3].filter((p) => p !== targetPlace).map(build);
      const { options, answer } = shuffledChoice(rng, [correct], wrong.map((w): Rich => [w]));
      const position = ['first', 'second', 'third'][-targetPlace - 1] as string;
      return {
        kind: 'choice',
        prompt: ['Which number has the digit ', em(x), ` in the ${placeName(targetPlace)} place?`],
        options,
        answer,
        solution: {
          steps: [
            [`The ${placeName(targetPlace)} place is the ${position} digit after the decimal point.`],
            [`In ${correct}, that digit is ${x}.`],
          ],
          visual: { type: 'placeValue', digits: correct, highlight: correct.indexOf(String(x)) },
          answer: [correct],
        },
      };
    }

    // Otherwise: what is this digit worth?
    const shapes: Array<[count: number, topPlace: number]> = level === 1 ? [[3, 1], [2, 0]] : level === 2 ? [[3, 0], [4, 1]] : [[4, 0], [5, 1]];
    const [count, topPlace] = rng.pick(shapes);
    const digits = distinctDigits(rng, count);
    const { text, indexOf } = writeNumber(digits, topPlace);
    const lowest = topPlace - count + 1;
    // Ask about a decimal digit most of the time: that is the new idea at each level.
    const pickIndex = rng.chance(0.7) ? rng.int(Math.max(0, topPlace + 1), count - 1) : rng.int(0, count - 1);
    const digit = digits[pickIndex] as number;
    const place = topPlace - pickIndex;
    const otherPlaces = rng.shuffle([2, 1, 0, -1, -2, -3].filter((p) => p !== place && p >= lowest - 1 && p <= topPlace + 1)).slice(0, 3);
    const { options, answer } = shuffledChoice(rng, [digitValue(digit, place)], otherPlaces.map((p): Rich => [digitValue(digit, p)]));
    return {
      kind: 'choice',
      prompt: ['In ', em(text), ', what is the ', em(digit), ' worth?'],
      visual: { type: 'placeValue', digits: text, highlight: indexOf[pickIndex] as number },
      options,
      answer,
      solution: {
        steps: [[`The ${digit} sits in the ${placeName(place)} place.`], [`${digit} ${placeName(place, digit)} = ${digitValue(digit, place)}`]],
        visual: { type: 'placeValue', digits: text, highlight: indexOf[pickIndex] as number },
        answer: [digitValue(digit, place)],
      },
    };
  },
};

function orderSet(level: number, rng: Rng): { values: number[]; places: number } {
  if (level === 1) {
    const base = rng.int(0, 8) * 10;
    const pool = rng.shuffle(Array.from({ length: 19 }, (_, i) => base + i + 1).filter((v) => v % 10 !== 0));
    return { values: pool.slice(0, 3), places: 1 };
  }
  if (level === 2) {
    const whole = rng.int(0, 5) * 100;
    const t = rng.int(2, 8);
    const values = [t * 10, t * 10 + rng.int(1, 9), (t - 1) * 10 + rng.int(1, 9), rng.chance(0.5) ? rng.int(1, 9) : (t + 1) * 10];
    return { values: values.map((v) => v + whole), places: 2 };
  }
  const whole = rng.int(0, 3) * 1000;
  const t = rng.int(2, 8);
  const h = rng.int(1, 9);
  const candidates = [t * 100, t * 100 + h * 10, t * 100 + h, t * 100 + h * 10 + rng.int(1, 9), t * 10 + h];
  return { values: rng.shuffle(candidates).slice(0, 4).map((v) => v + whole), places: 3 };
}

export const decOrder: SkillDef = {
  id: 'dec-order',
  title: 'Line them up',
  goal: 'Compare and order decimals with different numbers of digits.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Tenths', 'Tenths and hundredths', 'Up to thousandths'],
  make(level, rng) {
    const { values, places } = orderSet(level, rng);
    const shuffled = rng.shuffle(values);
    const descending = level === 3 && rng.chance(0.3);
    const answer = shuffled
      .map((value, index) => ({ value, index }))
      .sort((p, q) => (descending ? q.value - p.value : p.value - q.value))
      .map((p) => p.index);
    const show = (v: number): string => fmtScaled(v, places, { trim: true });
    const padded = (v: number): string => fmtScaled(v, places);
    const inOrder = answer.map((i) => shuffled[i] as number);
    const [from, to] = descending ? ['greatest', 'least'] : ['least', 'greatest'];
    const steps: Rich[] =
      places === 1
        ? [[`Compare the ones first, then the tenths: ${inOrder.map(show).join(descending ? ' > ' : ' < ')}.`]]
        : [
            [`Give every number ${places} decimal places by adding zeros: ${shuffled.map(padded).join(', ')}.`],
            [`Now compare them like whole numbers: ${inOrder.map(padded).join(descending ? ' > ' : ' < ')}.`],
          ];
    return {
      kind: 'order',
      prompt: ['Tap the numbers in order, from ', em(from), ' to ', em(to), '.'],
      tiles: shuffled.map((v): Rich => [show(v)]),
      answer,
      solution: { steps, answer: [inOrder.map(show).join(descending ? ' > ' : ' < ')] },
    };
  },
};

/** Right-align lines for vertical arithmetic; the operator sits in front of the second line. */
function columnLines(a: string, b: string, sign: string, result: string): string[] {
  const width = Math.max(a.length, b.length, result.length);
  return [a.padStart(width + 2), sign + ' ' + b.padStart(width), result.padStart(width + 2)];
}

export const decAddSub: SkillDef = {
  id: 'dec-add-sub',
  title: 'Decimal sums',
  goal: 'Add and subtract decimals by lining up place values.',
  strand: 'number',
  topic: TOPIC,
  grade: 5,
  levels: ['Tenths', 'Hundredths', 'Mixed places'],
  make(level, rng) {
    let a: number;
    let b: number;
    let places: number;
    let plus = rng.chance(0.5);

    if (level === 1) {
      places = 1;
      a = nonRound(rng, 11, 99);
      b = nonRound(rng, 11, 89);
    } else if (level === 2) {
      places = 2;
      a = nonRound(rng, 101, 999);
      b = nonRound(rng, 101, 999);
    } else {
      places = 2;
      if (rng.chance(0.4)) {
        // A whole number minus hundredths, e.g. 5 - 1.38
        plus = false;
        a = rng.int(3, 12) * 100;
        b = nonRound(rng, 101, a - 1);
      } else {
        a = nonRound(rng, 11, 99) * 10;
        b = nonRound(rng, 101, 899);
        if (rng.chance(0.5)) [a, b] = [b, a];
      }
    }
    if (!plus && a < b) [a, b] = [b, a];
    if (!plus && a === b) plus = true;

    const result = plus ? a + b : a - b;
    const sign = plus ? '+' : '−';
    const show = (v: number): string => fmtScaled(v, places, { trim: true });
    const padded = (v: number): string => fmtScaled(v, places);
    const unit = places === 1 ? 'tenths' : 'hundredths';
    const needsZeros = show(a) !== padded(a) || show(b) !== padded(b);

    const steps: Rich[] = [];
    steps.push([needsZeros ? `Line up the decimal points and fill the gaps with zeros: ${padded(a)} and ${padded(b)}.` : 'Line up the decimal points.']);
    steps.push([`${plus ? 'Add' : 'Subtract'} as if they were whole numbers: ${a} ${sign} ${b} = ${result} ${unit}.`]);
    steps.push([`Put the decimal point back: ${show(result)}.`]);

    return {
      kind: 'numeric',
      prompt: [`${show(a)} ${sign} ${show(b)} = `, BLANK],
      answer: result / 10 ** places,
      answerText: show(result),
      decimals: 2,
      solution: {
        steps,
        visual: { type: 'column', lines: columnLines(padded(a), padded(b), sign, padded(result)) },
        answer: [`${show(a)} ${sign} ${show(b)} = ${show(result)}`],
      },
    };
  },
};
