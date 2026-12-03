import { gcd, parseNumber } from './format.ts';
import type { GradeResult, Item, Response } from './types.ts';

const EPSILON = 1e-9;

/**
 * Decide whether a response answers an item. Pure and deterministic: the app
 * calls it for instant feedback and the API calls it again to verify.
 */
export function grade(item: Item, response: Response): GradeResult {
  if (item.kind !== response.kind) return { status: 'invalid', message: 'That answer does not fit this question.' };

  switch (item.kind) {
    case 'choice': {
      const r = response as Extract<Response, { kind: 'choice' }>;
      if (!Number.isInteger(r.index) || r.index < 0 || r.index >= item.options.length) {
        return { status: 'invalid', message: 'Pick one of the answers.' };
      }
      return { status: r.index === item.answer ? 'correct' : 'incorrect' };
    }

    case 'numeric': {
      const r = response as Extract<Response, { kind: 'numeric' }>;
      const value = parseNumber(r.text);
      if (value === null) return { status: 'invalid', message: 'Type a number.' };
      return { status: Math.abs(value - item.answer) < EPSILON ? 'correct' : 'incorrect' };
    }

    case 'fraction': {
      const r = response as Extract<Response, { kind: 'fraction' }>;
      const n = parseNumber(r.n);
      const d = parseNumber(r.d);
      if (n === null || d === null || !Number.isInteger(n) || !Number.isInteger(d) || n < 0 || d < 0) {
        return { status: 'invalid', message: 'Fill in the top and the bottom with whole numbers.' };
      }
      if (d === 0) return { status: 'invalid', message: 'The bottom number cannot be 0.' };
      const [an, ad] = item.answer;
      if (n * ad !== an * d) return { status: 'incorrect' };
      if (item.simplest && gcd(n, d) !== 1) {
        return { status: 'almost', message: 'Right amount. Now write it in lowest terms.' };
      }
      return { status: 'correct' };
    }

    case 'shade': {
      const r = response as Extract<Response, { kind: 'shade' }>;
      const cellCount = item.rows * item.cols;
      const cells = new Set(r.cells.filter((c) => Number.isInteger(c) && c >= 0 && c < cellCount));
      if (cells.size === 0) return { status: 'invalid', message: 'Tap the parts you want to shade.' };
      return { status: cells.size === item.target ? 'correct' : 'incorrect' };
    }

    case 'numberline': {
      const r = response as Extract<Response, { kind: 'numberline' }>;
      if (!Number.isInteger(r.tick) || r.tick < 0 || r.tick > item.divisions) {
        return { status: 'invalid', message: 'Slide the point onto the line.' };
      }
      return { status: r.tick === item.answerTick ? 'correct' : 'incorrect' };
    }

    case 'order': {
      const r = response as Extract<Response, { kind: 'order' }>;
      const n = item.tiles.length;
      const isPermutation = r.order.length === n && new Set(r.order).size === n && r.order.every((i) => Number.isInteger(i) && i >= 0 && i < n);
      if (!isPermutation) return { status: 'invalid', message: 'Tap every number once.' };
      return { status: r.order.every((tile, i) => tile === item.answer[i]) ? 'correct' : 'incorrect' };
    }
  }
}

/**
 * Chance of getting an item right by guessing. Feeds the mastery model, so a
 * lucky tap on a two-option question counts for less than a typed answer.
 */
export function guessChance(item: Item): number {
  switch (item.kind) {
    case 'choice':
      return Math.min(0.5, 1 / item.options.length);
    case 'numberline':
      return Math.min(0.25, 1 / item.divisions);
    case 'shade':
      return 0.05;
    case 'order':
      return 0.04;
    case 'numeric':
    case 'fraction':
      return 0.02;
  }
}
