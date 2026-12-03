/**
 * Rewards. Sparks are only ever earned, never taken away, and they are tied to
 * answering questions, not to time spent in the app.
 */

export type ItemRole = 'main' | 'retry' | 'support';

export const REWARDS = {
  /** Sparks per right answer at level 1. Higher levels multiply this. */
  base: 10,
  /** Extra sparks per answer in a row after the first, up to comboCap answers. */
  comboStep: 2,
  comboCap: 5,
  /** Sparks for getting a second-chance or warm-up question right. */
  assisted: 5,
  /** Bonus for finishing a round. */
  complete: 20,
  /** Extra bonus for a round with no misses. */
  perfect: 30,
} as const;

/** Sparks for one right answer. `combo` counts this answer too. */
export function sparksFor(level: number, combo: number, role: ItemRole): number {
  if (role !== 'main') return REWARDS.assisted;
  const streakBonus = Math.min(Math.max(combo - 1, 0), REWARDS.comboCap) * REWARDS.comboStep;
  return REWARDS.base * level + streakBonus;
}

/** Total sparks needed to reach a player level. Level 1 starts at 0. */
export function sparksToReach(level: number): number {
  const k = Math.max(0, level - 1);
  return 100 * k + 25 * k * (k - 1);
}

export function playerLevel(totalSparks: number): { level: number; into: number; span: number } {
  let level = 1;
  while (sparksToReach(level + 1) <= totalSparks) level++;
  const floor = sparksToReach(level);
  return { level, into: totalSparks - floor, span: sparksToReach(level + 1) - floor };
}

/** Stars for one round: everyone who finishes gets one. */
export function roundStars(correct: number, total: number): 1 | 2 | 3 {
  const accuracy = total > 0 ? correct / total : 0;
  return accuracy >= 0.9 ? 3 : accuracy >= 0.7 ? 2 : 1;
}

/* ---------- Day streaks ---------- */

/** Shift a YYYY-MM-DD date by whole days, without touching time zones. */
export function shiftDay(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + delta));
  return date.toISOString().slice(0, 10);
}

/**
 * Number of days in a row with practice, counting back from today.
 * `days` are the child's local calendar dates with at least one finished round.
 * A streak is still alive today if yesterday was a practice day.
 */
export function dayStreak(days: Iterable<string>, today: string): number {
  const set = new Set(days);
  let cursor = set.has(today) ? today : shiftDay(today, -1);
  let count = 0;
  while (set.has(cursor)) {
    count++;
    cursor = shiftDay(cursor, -1);
  }
  return count;
}
