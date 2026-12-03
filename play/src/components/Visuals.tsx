import type { CSSProperties } from 'react';
import { fmtInt, type Rich, type Visual } from '@stemify/engine';
import { Frac, RichText } from './Rich';

/**
 * The picture that goes with a question or a worked solution.
 * `roomy` is the solution view: a little larger, and allowed to label things
 * that would give the answer away in a question (like place-value names).
 */
export function VisualModel({ visual, roomy = false }: { visual: Visual; roomy?: boolean }) {
  switch (visual.type) {
    case 'array':
      return <ArrayDots rows={visual.rows} cols={visual.cols} splitCol={visual.splitCol} roomy={roomy} />;
    case 'areaModel':
      return <AreaModel colParts={visual.colParts} rowParts={visual.rowParts} />;
    case 'bars':
      return (
        <div className="v-bars">
          {visual.bars.map((bar, i) => (
            <div className="v-bars__row" key={i}>
              <Frac n={bar.n} d={bar.d} />
              <PartsBar n={bar.n} d={bar.d} />
            </div>
          ))}
        </div>
      );
    case 'grid':
      return (
        <div className="v-grid" style={{ '--cols': visual.cols } as CSSProperties}>
          {Array.from({ length: visual.rows * visual.cols }, (_, i) => (
            <span key={i} className={'v-grid__cell' + (i < visual.filled ? ' is-filled' : '')} />
          ))}
        </div>
      );
    case 'rect':
      return <RectModel {...visual} />;
    case 'machine':
      return <Machine rule={visual.rule} pairs={visual.pairs} />;
    case 'line':
      return <LineModel divisions={visual.divisions} mark={visual.mark} labels={visual.labels} />;
    case 'placeValue':
      return <PlaceValue digits={visual.digits} highlight={visual.highlight} named={roomy} />;
    case 'cards':
      return (
        <div className="v-cards">
          {visual.values.map((value, i) => (
            <span key={i} className={'v-card' + (visual.highlight?.includes(i) ? ' is-marked' : '')}>
              {value}
            </span>
          ))}
        </div>
      );
    case 'marbles':
      return (
        <div className="v-bag" role="img" aria-label={visual.groups.map((g) => `${g.count} ${g.color}`).join(', ') + ' marbles'}>
          {visual.groups.flatMap((group) =>
            Array.from({ length: group.count }, (_, i) => (
              <span key={group.color + i} className={`v-marble v-marble--${group.color}`}>
                {group.color[0]?.toUpperCase()}
              </span>
            )),
          )}
        </div>
      );
    case 'column':
      return (
        <pre className="v-column" aria-label={visual.lines.join(', ')}>
          {visual.lines.map((line, i) => (
            <span key={i} className={i === visual.lines.length - 1 ? 'v-column__sum' : ''}>
              {line}
              {'\n'}
            </span>
          ))}
        </pre>
      );
  }
}

function ArrayDots({ rows, cols, splitCol, roomy }: { rows: number; cols: number; splitCol?: number; roomy: boolean }) {
  // Shrink the dots as the array grows so 12 x 12 still fits on a phone.
  const size = Math.max(7, Math.min(roomy ? 16 : 14, Math.floor((roomy ? 250 : 220) / cols) - 4, Math.floor((roomy ? 190 : 130) / rows) - 4));
  return (
    <div className="v-array" style={{ '--dot': `${size}px` } as CSSProperties} role="img" aria-label={`${rows} rows of ${cols} dots`}>
      {Array.from({ length: rows }, (_, r) => (
        <div className="v-array__row" key={r}>
          {Array.from({ length: cols }, (_, c) => (
            <span key={c} className={'v-dot' + (splitCol !== undefined && c >= splitCol ? ' v-dot--b' : '') + (splitCol !== undefined && c === splitCol ? ' v-dot--gap' : '')} />
          ))}
        </div>
      ))}
    </div>
  );
}

function AreaModel({ colParts, rowParts }: { colParts: number[]; rowParts: number[] }) {
  // Sizes hint at place value without being to scale: 300 is wider than 5, but both stay readable.
  const weight = (part: number): number => 1 + Math.log10(part);
  const style = {
    gridTemplateColumns: `auto ${colParts.map((p) => `${weight(p)}fr`).join(' ')}`,
  } as CSSProperties;
  return (
    <div className="v-area" style={style} role="img" aria-label="Area model of the partial products">
      <span />
      {colParts.map((part) => (
        <span key={part} className="v-area__head">
          {part}
        </span>
      ))}
      {rowParts.map((row) => [
        <span key={`h${row}`} className="v-area__head v-area__head--row">
          {row}
        </span>,
        ...colParts.map((col) => (
          <span key={`${row}x${col}`} className="v-area__cell" style={{ minHeight: `${28 + weight(row) * 10}px` }}>
            {fmtInt(row * col)}
          </span>
        )),
      ])}
    </div>
  );
}

export function PartsBar({ n, d }: { n: number; d: number }) {
  return (
    <span className="v-partsbar" role="img" aria-label={`${n} of ${d} parts shaded`}>
      {Array.from({ length: d }, (_, i) => (
        <span key={i} className={'v-partsbar__part' + (i < n ? ' is-filled' : '')} />
      ))}
    </span>
  );
}

function RectModel({ w, h, wLabel, hLabel }: { w: number; h: number; wLabel: string; hLabel: string }) {
  // Keep the true proportions within reason so a 3 x 25 strip is still tappable-sized.
  const ratio = Math.min(2.4, Math.max(0.6, w / h));
  const height = ratio >= 1 ? 84 : 110;
  const width = Math.round(height * ratio);
  return (
    <div className="v-rect" role="img" aria-label={`Rectangle ${wLabel} by ${hLabel}`}>
      <div className="v-rect__shape" style={{ width, height }} />
      <span className={'v-rect__side v-rect__side--h' + (hLabel === '?' ? ' is-unknown' : '')}>{hLabel}</span>
      <span className={'v-rect__side v-rect__side--w' + (wLabel === '?' ? ' is-unknown' : '')} style={{ width }}>
        {wLabel}
      </span>
    </div>
  );
}

function Machine({ rule, pairs }: { rule?: string; pairs: Array<[number, number | null]> }) {
  return (
    <div className="v-machine">
      <div className="v-machine__io">
        <span className="v-machine__title">In</span>
        {pairs.map(([input], i) => (
          <span key={i} className="v-chip">
            {input}
          </span>
        ))}
      </div>
      <div className={'v-machine__box' + (rule ? '' : ' is-hidden-rule')}>
        <span className="v-machine__gear" aria-hidden="true" />
        <span className="v-machine__rule">{rule ?? 'rule ?'}</span>
      </div>
      <div className="v-machine__io">
        <span className="v-machine__title">Out</span>
        {pairs.map(([, output], i) => (
          <span key={i} className={'v-chip' + (output === null ? ' v-chip--unknown' : '')}>
            {output ?? '?'}
          </span>
        ))}
      </div>
    </div>
  );
}

export function LineModel({ divisions, mark, labels }: { divisions: number; mark?: number; labels: Array<{ tick: number; text: Rich }> }) {
  return (
    <div className="v-line" role="img" aria-label="Number line">
      <div className="v-line__track">
        {Array.from({ length: divisions + 1 }, (_, i) => (
          <span key={i} className={'v-line__tick' + (labels.some((l) => l.tick === i) ? ' is-major' : '')} style={{ left: `${(i / divisions) * 100}%` }} />
        ))}
        {mark !== undefined && <span className="v-line__mark" style={{ left: `${(mark / divisions) * 100}%` }} />}
      </div>
      <div className="v-line__labels">
        {labels.map((label) => (
          <span key={label.tick} className="v-line__label" style={{ left: `${(label.tick / divisions) * 100}%` }}>
            <RichText rich={label.text} />
          </span>
        ))}
      </div>
    </div>
  );
}

const PLACES = ['thousands', 'hundreds', 'tens', 'ones', 'tenths', 'hundredths', 'thousandths'];

function PlaceValue({ digits, highlight, named }: { digits: string; highlight: number; named: boolean }) {
  const dot = digits.indexOf('.');
  const placeOf = (index: number): string => {
    const power = index < dot ? dot - index - 1 : dot - index;
    return PLACES[3 - power] ?? '';
  };
  return (
    <div className="v-place" role="img" aria-label={`The number ${digits}`}>
      {digits.split('').map((char, i) =>
        char === '.' ? (
          <span key={i} className="v-place__dot">
            .
          </span>
        ) : (
          <span key={i} className={'v-place__digit' + (i === highlight ? ' is-marked' : '')}>
            {char}
            {named && i === highlight && <span className="v-place__name">{placeOf(i)}</span>}
          </span>
        ),
      )}
    </div>
  );
}
