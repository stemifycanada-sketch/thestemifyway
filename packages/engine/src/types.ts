/**
 * Shared types for questions ("items"), answers and worked solutions.
 * Nothing in this package touches the DOM, the network or the clock, so the
 * same code runs in the React app and in the API.
 */

export type SubjectId = 'math' | 'science';

export const SUBJECTS: Record<SubjectId, { id: SubjectId; name: string }> = {
  math: { id: 'math', name: 'Math' },
  science: { id: 'science', name: 'Science' },
};

/**
 * Learning areas. The math ones are named as on stemify.ca/programs. The science
 * ones follow the strands of the Ontario curriculum, which become Biology,
 * Chemistry and Physics in Grades 11 and 12.
 */
export type StrandId = 'number' | 'algebra' | 'spatial' | 'data' | 'financial' | 'life' | 'matter' | 'energy' | 'earth';

export const STRANDS: Record<StrandId, { id: StrandId; name: string; subject: SubjectId }> = {
  number: { id: 'number', name: 'Number sense', subject: 'math' },
  algebra: { id: 'algebra', name: 'Algebra', subject: 'math' },
  spatial: { id: 'spatial', name: 'Spatial sense', subject: 'math' },
  data: { id: 'data', name: 'Data interpretation', subject: 'math' },
  financial: { id: 'financial', name: 'Financial literacy', subject: 'math' },
  life: { id: 'life', name: 'Life systems and biology', subject: 'science' },
  matter: { id: 'matter', name: 'Matter and chemistry', subject: 'science' },
  energy: { id: 'energy', name: 'Energy, forces and physics', subject: 'science' },
  earth: { id: 'earth', name: 'Earth and space', subject: 'science' },
};

/** Strands in the order they are shown, math first. */
export const STRAND_ORDER: readonly StrandId[] = ['number', 'algebra', 'spatial', 'data', 'financial', 'life', 'matter', 'energy', 'earth'];

/** The lowest and highest grade a skill can be placed in. */
export const FIRST_GRADE = 1;
export const LAST_GRADE = 12;

/* ---------- Inline content ---------- */

/**
 * A piece of inline content. Plain strings cover most text; the object forms
 * let the UI draw proper stacked fractions and answer boxes.
 * In `frac`, null draws an empty box (used for "2/3 = ?/12").
 */
export type RichPart =
  | string
  | { frac: [number | null, number | null] }
  | { mixed: [whole: number, n: number, d: number] }
  | { blank: true }
  | { em: string };

export type Rich = RichPart[];

/* ---------- Visual models drawn next to a question or a solution ---------- */

export type MarbleColor = 'red' | 'blue' | 'green' | 'yellow' | 'purple';

export type Visual =
  /** Dot array for multiplication. splitCol draws a break-apart line after that column. */
  | { type: 'array'; rows: number; cols: number; splitCol?: number }
  /** Area model with partial products, e.g. 34 x 6 = (30 + 4) x 6. */
  | { type: 'areaModel'; colParts: number[]; rowParts: number[] }
  /** Stacked fraction bars for comparing or showing equivalence. */
  | { type: 'bars'; bars: Array<{ n: number; d: number }> }
  /** A grid with some cells filled, the answer to a shading question. */
  | { type: 'grid'; rows: number; cols: number; filled: number }
  /** A labelled rectangle for area and perimeter. Labels may be "?". */
  | { type: 'rect'; w: number; h: number; wLabel: string; hLabel: string }
  /** Input/output table for a function machine. A null output is the unknown. */
  | { type: 'machine'; rule?: string; pairs: Array<[input: number, output: number | null]> }
  /** A number line with an optional marked tick. */
  | { type: 'line'; divisions: number; mark?: number; labels: Array<{ tick: number; text: Rich }> }
  /** A number with one digit highlighted (index into the string). */
  | { type: 'placeValue'; digits: string; highlight: number }
  /** A row of number cards (data sets). */
  | { type: 'cards'; values: number[]; highlight?: number[] }
  /** Marbles in a bag for probability. */
  | { type: 'marbles'; groups: Array<{ color: MarbleColor; count: number }> }
  /** Vertical arithmetic, already aligned. The last line is the result. */
  | { type: 'column'; lines: string[] };

/* ---------- Worked solution shown after a miss ---------- */

export interface Explanation {
  steps: Rich[];
  visual?: Visual;
  /** The full correct answer, written out. */
  answer: Rich;
}

/* ---------- Items ---------- */

interface ItemBase {
  /** `${skillId}:${level}:${seed}`. Enough to re-create the item anywhere. */
  id: string;
  skillId: string;
  level: number;
  seed: number;
  prompt: Rich;
  visual?: Visual;
  solution: Explanation;
}

/** Pick one of a few options. */
export interface ChoiceItem extends ItemBase {
  kind: 'choice';
  options: Rich[];
  answer: number;
}

/** Type a number on the keypad. */
export interface NumericItem extends ItemBase {
  kind: 'numeric';
  answer: number;
  /** Canonical way to write the answer, e.g. "6.15". */
  answerText: string;
  /** Decimal places the keypad allows. 0 hides the decimal key. */
  decimals: number;
  prefix?: string;
  suffix?: string;
}

/** Type a numerator and a denominator. */
export interface FractionItem extends ItemBase {
  kind: 'fraction';
  answer: [n: number, d: number];
  /** If true, an equivalent fraction that is not in lowest terms gets "almost". */
  simplest: boolean;
}

/** Tap cells of a bar or grid to shade a fraction of it. */
export interface ShadeItem extends ItemBase {
  kind: 'shade';
  rows: number;
  cols: number;
  /** Number of cells that must be shaded. Any cells count. */
  target: number;
}

/** Drag a point to a tick on a number line. */
export interface NumberLineItem extends ItemBase {
  kind: 'numberline';
  /** Number of equal jumps across the whole line. Ticks run 0..divisions. */
  divisions: number;
  labels: Array<{ tick: number; text: Rich }>;
  answerTick: number;
}

/** Tap tiles in order. */
export interface OrderItem extends ItemBase {
  kind: 'order';
  tiles: Rich[];
  /** Tile indexes in the correct order. */
  answer: number[];
}

export type Item = ChoiceItem | NumericItem | FractionItem | ShadeItem | NumberLineItem | OrderItem;
export type ItemKind = Item['kind'];

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What a generator returns before the engine stamps identity fields on it. */
export type Draft = DistributiveOmit<Item, 'id' | 'skillId' | 'level' | 'seed'>;

/* ---------- Responses and grading ---------- */

export type Response =
  | { kind: 'choice'; index: number }
  | { kind: 'numeric'; text: string }
  | { kind: 'fraction'; n: string; d: string }
  | { kind: 'shade'; cells: number[] }
  | { kind: 'numberline'; tick: number }
  | { kind: 'order'; order: number[] };

/**
 * correct   - counts as a right answer
 * incorrect - counts as a miss
 * almost    - right idea, wrong form (e.g. not in lowest terms): let them fix it, no penalty
 * invalid   - could not be read as an answer: ask again, no penalty
 */
export type GradeStatus = 'correct' | 'incorrect' | 'almost' | 'invalid';

export interface GradeResult {
  status: GradeStatus;
  /** A short kid-facing note for "almost" and "invalid". */
  message?: string;
}

/* ---------- Skills ---------- */

export interface SkillInfo {
  id: string;
  /** Short mission name shown to the child. */
  title: string;
  /** "I can..." statement shown to parents. */
  goal: string;
  strand: StrandId;
  /** Topic name. Math topics match the curriculum map on the Programs page; science topics follow the Ontario curriculum. */
  topic: string;
  /** Grade placement, 1 to 12. Provisional until skills are keyed to the curriculum data. */
  grade: number;
  /** One label per difficulty level, easiest first. */
  levels: string[];
}
