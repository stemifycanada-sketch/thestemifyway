import type { ReactNode } from 'react';
import { richToText, type Rich } from '@stemify/engine';

/** A stacked fraction. A null part draws `fill` (the live answer box) or an empty box. */
export function Frac({ n, d, fill }: { n: number | null; d: number | null; fill?: ReactNode }) {
  const empty = <span className="blank blank--small">?</span>;
  return (
    <span className="frac" role="img" aria-label={`${n ?? 'blank'} over ${d ?? 'blank'}`}>
      <span className="frac__part">{n ?? fill ?? empty}</span>
      <span className="frac__bar" />
      <span className="frac__part">{d ?? fill ?? empty}</span>
    </span>
  );
}

/**
 * Inline maths and text. `blank` replaces the answer box in the prompt, so a
 * typed answer appears right where it belongs in the equation.
 */
export function RichText({ rich, blank }: { rich: Rich; blank?: ReactNode }) {
  return (
    <span className="rich" aria-label={richToText(rich)}>
      {rich.map((part, i) => {
        if (typeof part === 'string') return <span key={i}>{part}</span>;
        if ('frac' in part) return <Frac key={i} n={part.frac[0]} d={part.frac[1]} fill={blank} />;
        if ('mixed' in part) {
          return (
            <span key={i} className="mixed">
              {part.mixed[0]}
              <Frac n={part.mixed[1]} d={part.mixed[2]} />
            </span>
          );
        }
        if ('em' in part) return <strong key={i} className="em">{part.em}</strong>;
        return <span key={i}>{blank ?? <span className="blank">?</span>}</span>;
      })}
    </span>
  );
}

/** True if the prompt has a place for the answer to appear inline. */
export function hasInlineBlank(rich: Rich): boolean {
  return rich.some((part) => typeof part === 'object' && ('blank' in part || ('frac' in part && (part.frac[0] === null || part.frac[1] === null))));
}
