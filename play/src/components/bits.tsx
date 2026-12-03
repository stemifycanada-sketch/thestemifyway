import type { CSSProperties } from 'react';
import type { StrandId } from '@stemify/engine';
import { colorHex, useLook, type Look, type LookExtra } from '../look';

/* ---------- Icons, drawn inline so the bundle has no asset requests ---------- */

/** The four-point spark from the Stemify wordmark. */
export function Spark({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg className={'spark ' + className} width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <path d="M0-11Q2.4-2.4 11 0Q2.4 2.4 0 11Q-2.4 2.4-11 0Q-2.4-2.4 0-11Z" fill="currentColor" />
    </svg>
  );
}

export function StarShape({ on, size = 22 }: { on: boolean; size?: number }) {
  return (
    <svg className={'star' + (on ? ' star--on' : '')} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.2l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.3 5.9 20.6l1.3-6.7-5-4.7 6.8-.8z" strokeLinejoin="round" />
    </svg>
  );
}

export function Stars({ count, of = 3, size = 16 }: { count: number; of?: number; size?: number }) {
  return (
    <span className="stars" role="img" aria-label={`${count} of ${of} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <StarShape key={i} on={i < count} size={size} />
      ))}
    </span>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.4, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const IconClose = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M6 6l12 12M18 6L6 18" />
  </svg>
);

export const IconBackspace = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M9 5h10a2 2 0 012 2v10a2 2 0 01-2 2H9l-6-7z" />
    <path d="M12 9.5l5 5M17 9.5l-5 5" />
  </svg>
);

export const IconSwap = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M8 4v16M8 4L4.5 7.5M8 4l3.5 3.5M16 20V4M16 20l-3.5-3.5M16 20l3.5-3.5" />
  </svg>
);

export const IconArrow = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const IconCheck = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...stroke} strokeWidth={3}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);

export const IconSound = ({ on }: { on: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" {...stroke}>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
    {on ? <path d="M15.5 9a4.5 4.5 0 010 6M18 6.5a8 8 0 010 11" /> : <path d="M16 9.5l5 5M21 9.5l-5 5" />}
  </svg>
);

/* ---------- Mastery ring ---------- */

export function MasteryRing({ value, size = 44, thickness = 5, label }: { value: number; size?: number; thickness?: number; label?: boolean }) {
  const r = (size - thickness) / 2;
  const circumference = 2 * Math.PI * r;
  const style = { strokeDasharray: circumference, strokeDashoffset: circumference * (1 - Math.min(100, Math.max(0, value)) / 100) } as CSSProperties;
  return (
    <span className={'ring' + (value === 0 ? ' ring--empty' : '')} style={{ width: size, height: size }} role="img" aria-label={`Mastery ${value} percent`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={r} strokeWidth={thickness} fill="none" />
        <circle className="ring__value" cx={size / 2} cy={size / 2} r={r} strokeWidth={thickness} fill="none" strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`} style={style} />
      </svg>
      {label !== false && <span className="ring__label">{value}</span>}
    </span>
  );
}

/* ---------- Sparky: the player's spark, with moods and a look the student chooses ---------- */

export type SparkyMood = 'idle' | 'happy' | 'cheer' | 'thinking' | 'oops';

const INK = '#191918';
const line = { fill: 'none', stroke: INK, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

/** Sparky's face. Never sad: after a miss Sparky looks concerned and on the student's side. */
function Face({ mood }: { mood: SparkyMood }) {
  if (mood === 'happy' || mood === 'cheer') {
    return (
      <g>
        <g {...line} strokeWidth={1.25}>
          <path d="M-4.4-0.4q1.45-2 2.9 0" />
          <path d="M1.5-0.4q1.45-2 2.9 0" />
        </g>
        <path d={mood === 'cheer' ? 'M-2.9 1.7q2.9 4.9 5.8 0z' : 'M-2.3 2q2.3 3.3 4.6 0z'} fill={INK} stroke={INK} strokeWidth={0.7} strokeLinejoin="round" />
      </g>
    );
  }
  const look = mood === 'thinking' ? { dx: 0.55, dy: -0.75 } : { dx: 0, dy: 0 };
  return (
    <g>
      {mood === 'oops' && (
        <g {...line} strokeWidth={0.95}>
          <path d="M-4.5-2.9l2.5-0.9" />
          <path d="M4.5-2.9l-2.5-0.9" />
        </g>
      )}
      <g className="sparky__eyes">
        <ellipse cx={-2.9 + look.dx} cy={-0.5 + look.dy} rx="1.2" ry="1.55" fill={INK} />
        <ellipse cx={2.9 + look.dx} cy={-0.5 + look.dy} rx="1.2" ry="1.55" fill={INK} />
        <circle cx={-2.5 + look.dx} cy={-1.1 + look.dy} r="0.42" fill="#fff" />
        <circle cx={3.3 + look.dx} cy={-1.1 + look.dy} r="0.42" fill="#fff" />
      </g>
      {mood === 'idle' && <path d="M-1.9 2.6q1.9 1.7 3.8 0" {...line} strokeWidth={1.1} />}
      {mood === 'thinking' && <circle cx="0.9" cy="3.2" r="0.85" fill={INK} />}
      {mood === 'oops' && <path d="M-1.8 3.5q0.9-1 1.8 0t1.8 0" {...line} strokeWidth={1.05} />}
    </g>
  );
}

function Extra({ extra }: { extra: LookExtra }) {
  if (extra === 'glasses') {
    return (
      <g stroke={INK} strokeWidth={0.8} fill="rgba(255,255,255,0.3)">
        <circle cx="-2.9" cy="-0.6" r="2.3" />
        <circle cx="2.9" cy="-0.6" r="2.3" />
        <path d="M-0.6-0.6h1.2" fill="none" strokeLinecap="round" />
      </g>
    );
  }
  if (extra === 'bow') {
    return (
      <g stroke={INK} strokeWidth={0.7} strokeLinejoin="round" fill="#fff">
        <path d="M0 6.6l-2.9-1.7v3.4z" />
        <path d="M0 6.6l2.9-1.7v3.4z" />
        <circle cx="0" cy="6.6" r="0.8" />
      </g>
    );
  }
  if (extra === 'headphones') {
    return (
      <g>
        <path d="M-6.6-0.2C-7.6-9.6 7.6-9.6 6.6-0.2" {...line} strokeWidth={1.5} />
        <rect x="-8" y="-2.4" width="2.6" height="4.8" rx="1.1" fill={INK} />
        <rect x="5.4" y="-2.4" width="2.6" height="4.8" rx="1.1" fill={INK} />
      </g>
    );
  }
  if (extra === 'crown') {
    return <path d="M-3.4-6.6l-0.6-4.4 2.1 1.9 1.9-3.1 1.9 3.1 2.1-1.9-0.6 4.4z" fill="#ffc531" stroke={INK} strokeWidth={0.8} strokeLinejoin="round" />;
  }
  return null;
}

/**
 * Sparky wears the look the student chose (from context) unless one is passed in,
 * as the looks picker does to preview each choice.
 */
export function Sparky({ mood = 'idle', size = 64, look }: { mood?: SparkyMood; size?: number; look?: Look }) {
  const chosen = useLook();
  const { color, extra } = look ?? chosen;
  return (
    <svg className={`sparky sparky--${mood}`} width={size} height={size} viewBox="-17 -17 34 34" aria-hidden="true">
      {mood === 'cheer' && (
        <g className="sparky__twinkles" fill="#ffc531" stroke={INK} strokeWidth={0.55} strokeLinejoin="round">
          <path d="M-11.5-13.5q0.5 2 2.5 2.5q-2 0.5-2.5 2.5q-0.5-2-2.5-2.5q2-0.5 2.5-2.5z" />
          <path d="M12-11q0.4 1.5 1.9 1.9q-1.5 0.4-1.9 1.9q-0.4-1.5-1.9-1.9q1.5-0.4 1.9-1.9z" />
        </g>
      )}
      <path className="sparky__body" style={{ fill: colorHex(color) }} d="M0-14Q3.4-3.4 14 0Q3.4 3.4 0 14Q-3.4 3.4-14 0Q-3.4-3.4 0-14Z" />
      <path d="M-0.9-10.4q0.7 3 2.2 4.6" fill="none" stroke="#fff" strokeWidth={1} strokeLinecap="round" opacity={0.55} />
      <circle cx="-5.9" cy="1.9" r="1.25" fill="#fff" opacity={0.38} />
      <circle cx="5.9" cy="1.9" r="1.25" fill="#fff" opacity={0.38} />
      <Face mood={mood} />
      <Extra extra={extra} />
    </svg>
  );
}

/** A small flame for the day streak. Grey until a streak is alive. */
export function Flame({ size = 18, lit }: { size?: number; lit: boolean }) {
  return (
    <svg className={'flame' + (lit ? ' flame--lit' : '')} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path className="flame__outer" d="M12.6 1.8c0.4 3.6 5.4 5.9 5.4 11.4a6 6 0 01-12 0c0-2.4 1-4 2.2-5.3 0.2 1.7 0.9 2.8 2 3.3-0.6-3.8 0.6-7.1 2.4-9.4z" />
      <path className="flame__inner" d="M12 12.4c1.5 1.3 2.4 2.5 2.4 4a2.4 2.4 0 01-4.8 0c0-1.5 0.9-2.7 2.4-4z" />
    </svg>
  );
}

/* ---------- Worlds: one colour and one typographic mark per learning area / topic ---------- */

export const worldClass = (strand: StrandId): string => `world world--${strand}`;

const GLYPHS: Record<string, string> = {
  'Multiplication & division': '×',
  'Mixed operations': '( )',
  Fractions: '½',
  Decimals: '0.1',
  Percent: '%',
  'Ratios & proportions': '2:3',
  'Functions & equations': 'n',
  Measurement: 'cm',
  'Probability & Statistics': '1/6',
  'Money & consumer math': '$',
  'Addition & subtraction': '+',
  'Counting & place value': '10',
  Integers: '±',
  'Powers & roots': 'x²',
  'Linear relations': 'y=',
  'Algebraic expressions': '2x',
  Quadratics: 'x²',
  Trigonometry: 'sin',
  'Sequences & series': 'aₙ',
  Logarithms: 'log',
  Calculus: 'dx',
};

/** Science topics share one mark per strand. */
const STRAND_GLYPHS: Partial<Record<StrandId, string>> = { life: 'Bi', matter: 'Ch', energy: 'Ph', earth: 'Es' };

/** A big typographic mark for a topic. The maths is the artwork. */
export function TopicGlyph({ topic, strand }: { topic: string; strand?: StrandId }) {
  const glyph = GLYPHS[topic] ?? (strand ? STRAND_GLYPHS[strand] : undefined) ?? '•';
  return (
    <span className={'glyph' + (glyph.length > 2 ? ' glyph--long' : glyph.length === 2 ? ' glyph--pair' : '') + (glyph === '\u00d7' || glyph === '%' ? ' glyph--symbol' : '')} aria-hidden="true">
      {glyph}
    </span>
  );
}
