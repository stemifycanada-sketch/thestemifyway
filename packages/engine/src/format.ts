import type { Rich, RichPart } from './types.ts';

/* ---------- Integer helpers ---------- */

export function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  return (a / gcd(a, b)) * b;
}

export function simplify(n: number, d: number): [number, number] {
  const g = gcd(n, d) || 1;
  return [n / g, d / g];
}

/* ---------- Number formatting ---------- */

/** Narrow no-break space: the thousands separator used in Canadian (SI) style, e.g. 10 000. */
export const THIN_SPACE = ' ';
export const MINUS = '−';

/** Whole number as text. Five or more digits are grouped in threes with thin spaces. */
export function fmtInt(n: number): string {
  const sign = n < 0 ? MINUS : '';
  const digits = String(Math.abs(Math.trunc(n)));
  if (digits.length <= 4) return sign + digits;
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, THIN_SPACE);
}

/**
 * A decimal stored as an integer number of 10^-places units, as text.
 * fmtScaled(347, 2) -> "3.47"; fmtScaled(340, 2, { trim: true }) -> "3.4".
 * Working in scaled integers keeps 0.1 + 0.2 style float error out of the questions.
 */
export function fmtScaled(value: number, places: number, opts: { trim?: boolean } = {}): string {
  const sign = value < 0 ? MINUS : '';
  const abs = Math.abs(Math.round(value));
  const unit = 10 ** places;
  const whole = Math.floor(abs / unit);
  if (places === 0) return sign + fmtInt(whole);
  let fraction = String(abs % unit).padStart(places, '0');
  if (opts.trim) fraction = fraction.replace(/0+$/, '');
  return sign + fmtInt(whole) + (fraction.length > 0 ? '.' + fraction : '');
}

/** Money with exactly two decimals, from cents. */
export function fmtMoney(cents: number): string {
  return '$' + fmtScaled(cents, 2);
}

/**
 * Read what a child typed as a number. Accepts "12", "3.5", ".5", "5.", "-2",
 * "1 000" and "1,000". Returns null when it is not a number.
 */
export function parseNumber(text: string): number | null {
  let s = text.trim().replace(/[\s  ]/g, '').replace(/−/g, '-');
  s = s.replace(/^\$/, '').replace(/%$/, '');
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
  const value = Number(s);
  return Number.isFinite(value) ? value : null;
}

/* ---------- Rich text helpers ---------- */

export const frac = (n: number | null, d: number | null): RichPart => ({ frac: [n, d] });
export const mixed = (whole: number, n: number, d: number): RichPart => ({ mixed: [whole, n, d] });
export const em = (text: string | number): RichPart => ({ em: String(text) });
export const BLANK: RichPart = { blank: true };

/** Flatten rich content to plain text, for accessibility labels, logs and tests. */
export function richToText(rich: Rich): string {
  return rich
    .map((part) => {
      if (typeof part === 'string') return part;
      if ('frac' in part) return `${part.frac[0] ?? '?'}/${part.frac[1] ?? '?'}`;
      if ('mixed' in part) return `${part.mixed[0]} ${part.mixed[1]}/${part.mixed[2]}`;
      if ('em' in part) return part.em;
      return '?';
    })
    .join('');
}

export function plural(count: number, one: string, many: string = one + 's'): string {
  return count === 1 ? one : many;
}
