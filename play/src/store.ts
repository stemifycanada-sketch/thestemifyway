import {
  createRng,
  dayStreak,
  finishRound,
  getSkill,
  isRoundOver,
  masteryOf,
  playerLevel,
  shiftDay,
  SKILLS,
  startRound,
  submitAnswer,
  type RoundSummary,
  type SkillProgress,
} from '@stemify/engine';

/**
 * App data for the preview build.
 *
 * In the real platform this lives in Postgres behind the API and the device only
 * holds a cache. Here it is kept in the browser so the preview works on its own.
 * The shapes mirror the API's on purpose: swapping this file for API calls is the
 * integration step.
 */

export interface DayStats {
  rounds: number;
  questions: number;
  correct: number;
  sparks: number;
  ms: number;
}

export interface HistoryEntry {
  at: number;
  skillId: string;
  mode: 'practice' | 'review';
  correct: number;
  total: number;
  stars: number;
  sparks: number;
  masteryAfter: number;
  ms: number;
}

export interface Profile {
  nickname: string;
  /** 1 to 12. */
  grade: number;
  /** Rounds per day the grown-up has set as the goal. */
  dailyGoal: number;
  sound: boolean;
}

export interface AppData {
  v: 1;
  profile: Profile;
  progress: Record<string, SkillProgress>;
  sparks: number;
  /** Keyed by the child's local calendar day, YYYY-MM-DD. */
  days: Record<string, DayStats>;
  history: HistoryEntry[];
  /** True while the data includes the made-up sample history. */
  sample: boolean;
}

export type Action =
  | { type: 'round-finished'; progress: SkillProgress; summary: RoundSummary; at: number }
  | { type: 'set-sound'; on: boolean }
  | { type: 'load-sample'; now: number }
  | { type: 'start-fresh' };

const STORAGE_KEY = 'stemify-play-preview-v1';
const DAY_MS = 24 * 60 * 60 * 1000;
const HISTORY_LIMIT = 30;

/** The local calendar day for a timestamp, as YYYY-MM-DD. */
export function localDay(at: number): string {
  const d = new Date(at);
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const emptyDay = (): DayStats => ({ rounds: 0, questions: 0, correct: 0, sparks: 0, ms: 0 });

function recordRound(data: AppData, progress: SkillProgress, summary: RoundSummary, at: number): AppData {
  const day = localDay(at);
  const before = data.days[day] ?? emptyDay();
  const entry: HistoryEntry = {
    at,
    skillId: summary.skillId,
    mode: summary.mode,
    correct: summary.correct,
    total: summary.total,
    stars: summary.stars,
    sparks: summary.totalSparks,
    masteryAfter: summary.masteryAfter,
    ms: summary.ms,
  };
  return {
    ...data,
    progress: { ...data.progress, [summary.skillId]: progress },
    sparks: data.sparks + summary.totalSparks,
    days: {
      ...data.days,
      [day]: {
        rounds: before.rounds + 1,
        questions: before.questions + summary.total,
        correct: before.correct + summary.correct,
        sparks: before.sparks + summary.totalSparks,
        ms: before.ms + summary.ms,
      },
    },
    history: [entry, ...data.history].slice(0, HISTORY_LIMIT),
  };
}

export function blankData(): AppData {
  return { v: 1, profile: { nickname: 'Sam', grade: 5, dailyGoal: 2, sound: true }, progress: {}, sparks: 0, days: {}, history: [], sample: false };
}

/**
 * A believable week of practice, produced by actually playing rounds through the
 * engine with scripted right/wrong answers, so every number on screen is
 * consistent with the real rules.
 */
export function sampleData(now: number): AppData {
  // [skill, days ago, answers]. T = right, F = wrong.
  const script: Array<[string, number, string]> = [
    ['mult-facts', 6, 'TTTTTTTT'],
    ['div-facts', 6, 'TTTFTTTT'],
    ['mult-facts', 5, 'TTTTTTTT'],
    ['frac-shade', 5, 'TTTTTFTT'],
    ['div-facts', 3, 'TTTTTTFT'],
    ['frac-equivalent', 3, 'TFTTFTFT'],
    ['area-perimeter', 2, 'TTTTFTTT'],
    ['dec-order', 2, 'FTFFTTFT'],
    ['frac-shade', 1, 'TTFTTTTT'],
    ['frac-equivalent', 1, 'TTFTTFTT'],
    ['making-change', 1, 'TTTTTTTF'],
  ];

  let data: AppData = { ...blankData(), sample: true };
  const rng = createRng(20261122);
  script.forEach(([skillId, daysAgo, answers], index) => {
    // Late afternoon on the given day, a few minutes apart.
    const start = new Date(now - daysAgo * DAY_MS);
    start.setHours(16, 10 + index * 7, 0, 0);
    let at = start.getTime();
    let round = startRound({ skillId, seed: 1000 + index, length: answers.length, mode: 'practice' }, data.progress[skillId]);
    for (const letter of answers) {
      if (isRoundOver(round)) break;
      const ms = rng.int(3500, 11000);
      at += ms + 1500;
      round = submitAnswer(round, letter === 'T', ms, at).state;
    }
    const done = finishRound(round, at);
    data = recordRound(data, done.progress, done.summary, at);
  });
  return data;
}

export function reducer(data: AppData, action: Action): AppData {
  switch (action.type) {
    case 'round-finished':
      return recordRound(data, action.progress, action.summary, action.at);
    case 'set-sound':
      return { ...data, profile: { ...data.profile, sound: action.on } };
    case 'load-sample':
      return sampleData(action.now);
    case 'start-fresh':
      return blankData();
  }
}

/* ---------- Persistence (one viewer, one browser; may be unavailable) ---------- */

export function loadData(now: number): AppData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppData;
      if (parsed && parsed.v === 1 && parsed.profile && parsed.progress && parsed.days) return parsed;
    }
  } catch {
    // Storage can be blocked or full. The preview still works without it.
  }
  return sampleData(now);
}

export function saveData(data: AppData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Nothing to do: progress simply will not survive a reload.
  }
}

/* ---------- Derived values ---------- */

export function streakOf(data: AppData, now: number): number {
  const practised = Object.entries(data.days)
    .filter(([, stats]) => stats.rounds > 0)
    .map(([day]) => day);
  return dayStreak(practised, localDay(now));
}

export function roundsToday(data: AppData, now: number): number {
  return data.days[localDay(now)]?.rounds ?? 0;
}

export function levelOf(data: AppData): { level: number; into: number; span: number } {
  return playerLevel(data.sparks);
}

export function masteryFor(data: AppData, skillId: string): number {
  const progress = data.progress[skillId];
  return progress ? masteryOf(progress, getSkill(skillId).levels.length) : 0;
}

/** The last seven local days, oldest first, with zeroes for days without practice. */
export function lastSevenDays(data: AppData, now: number): Array<{ day: string; stats: DayStats }> {
  const today = localDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const day = shiftDay(today, i - 6);
    return { day, stats: data.days[day] ?? emptyDay() };
  });
}

export function totals(data: AppData): { attempts: number; correct: number; mastered: number; started: number } {
  let attempts = 0;
  let correct = 0;
  let mastered = 0;
  let started = 0;
  for (const skill of SKILLS) {
    const p = data.progress[skill.id];
    if (!p || p.attempts === 0) continue;
    attempts += p.attempts;
    correct += p.correct;
    if (p.cleared >= skill.levels.length) mastered++;
    else started++;
  }
  return { attempts, correct, mastered, started };
}
