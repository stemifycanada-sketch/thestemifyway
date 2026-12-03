import type { Rng } from '../rng.ts';
import type { Draft, Rich, SkillInfo } from '../types.ts';

/** A skill is its catalogue entry plus a question generator. */
export interface SkillDef extends SkillInfo {
  /**
   * Build one question for a level (1-based) using only the supplied rng,
   * so the result is reproducible from the seed.
   */
  make(level: number, rng: Rng): Draft;
  /** The table a table-built skill was made from, kept so tests can re-derive every answer from it. */
  facts?: { kind: 'classify'; groups: Array<{ name: string; label?: string; members: string[] }> } | { kind: 'match'; pairs: Array<[term: string, description: string]> } | { kind: 'formula' };
}

/** Shuffle options and report where the correct one (index 0 on input) ended up. */
export function shuffledChoice(rng: Rng, correct: Rich, wrong: Rich[]): { options: Rich[]; answer: number } {
  const tagged = [{ rich: correct, right: true }, ...wrong.map((rich) => ({ rich, right: false }))];
  const shuffled = rng.shuffle(tagged);
  return { options: shuffled.map((o) => o.rich), answer: shuffled.findIndex((o) => o.right) };
}

/** Draw until the predicate passes. Bounded, so a bad predicate fails loudly instead of hanging. */
export function drawUntil<T>(draw: () => T, ok: (value: T) => boolean, what: string): T {
  for (let i = 0; i < 200; i++) {
    const value = draw();
    if (ok(value)) return value;
  }
  throw new Error(`Could not generate ${what}`);
}

/** A whole number in [min, max] that does not end in 0. */
export function nonRound(rng: Rng, min: number, max: number): number {
  return drawUntil(() => rng.int(min, max), (n) => n % 10 !== 0, 'a non-round number');
}

export const TIMES = '×';
export const DIVIDE = '÷';
