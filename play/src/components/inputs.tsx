import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { richToText, type Item } from '@stemify/engine';
import type { Key } from '../draft';
import { IconBackspace, IconSwap } from './bits';
import { RichText } from './Rich';

/** null while answering; then how the checked answer turned out. */
export type Result = 'correct' | 'incorrect' | null;

type ChoiceItem = Extract<Item, { kind: 'choice' }>;
type ShadeItem = Extract<Item, { kind: 'shade' }>;
type LineItem = Extract<Item, { kind: 'numberline' }>;
type OrderItem = Extract<Item, { kind: 'order' }>;

/* ---------- Keypad ---------- */

export function Keypad({ onKey, extra, disabled }: { onKey: (key: Key) => void; extra: 'decimal' | 'swap' | 'none'; disabled: boolean }) {
  const digit = (d: string) => (
    <button key={d} type="button" className="key" disabled={disabled} onClick={() => onKey(d as Key)}>
      {d}
    </button>
  );
  return (
    <div className="keypad" aria-label="Number pad">
      {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(digit)}
      {extra === 'decimal' ? (
        <button type="button" className="key key--soft" disabled={disabled} onClick={() => onKey('.')} aria-label="Decimal point">
          .
        </button>
      ) : extra === 'swap' ? (
        <button type="button" className="key key--soft" disabled={disabled} onClick={() => onKey('swap')} aria-label="Switch between top and bottom number">
          <IconSwap />
        </button>
      ) : (
        <span />
      )}
      {digit('0')}
      <button type="button" className="key key--soft" disabled={disabled} onClick={() => onKey('back')} aria-label="Delete">
        <IconBackspace />
      </button>
    </div>
  );
}

/* ---------- Typed answers ---------- */

export function AnswerBox({ text, result, active, small }: { text: string; result: Result; active: boolean; small?: boolean }) {
  const state = result === 'correct' ? ' is-right' : result === 'incorrect' ? ' is-wrong' : active ? ' is-active' : '';
  return (
    <span className={'answer' + (small ? ' answer--small' : '') + state} aria-live="polite" aria-label={text ? `Your answer: ${text}` : 'Your answer: empty'}>
      {text.split('').map((char, i) => (
        <span key={i + char} className="answer__char">
          {char}
        </span>
      ))}
      {active && result === null && <span className="answer__caret" />}
    </span>
  );
}

export function FractionBoxes({ n, d, focus, result, onFocus }: { n: string; d: string; focus: 'n' | 'd'; result: Result; onFocus: (part: 'n' | 'd') => void }) {
  const box = (part: 'n' | 'd', text: string) => (
    <button type="button" className="fracbox__part" onClick={() => onFocus(part)} disabled={result !== null} aria-label={part === 'n' ? 'Top number' : 'Bottom number'}>
      <AnswerBox text={text} result={result} active={focus === part} small />
    </button>
  );
  return (
    <span className="fracbox">
      {box('n', n)}
      <span className="fracbox__bar" />
      {box('d', d)}
    </span>
  );
}

/* ---------- Pick one ---------- */

export function ChoiceInput({ item, value, result, onChange }: { item: ChoiceItem; value: number | null; result: Result; onChange: (index: number) => void }) {
  const lengths = item.options.map((option) => richToText(option).length);
  // Two short answers (like two fractions) sit side by side and are set large; four go in a grid.
  const pair = item.options.length <= 3 && (lengths[0] ?? 99) <= 8 && (lengths[1] ?? 99) <= 8;
  const longest = Math.max(...lengths);
  // Four short answers go in a grid. Longer ones (an expression, a sentence) each get a full row so they never wrap into a narrow column.
  const layout = pair ? ' choices--pair' : item.options.length === 4 && longest <= 10 ? ' choices--grid' : longest > 24 ? ' choices--text' : '';
  return (
    <div className={'choices' + layout} role="radiogroup" aria-label="Answers">
      {item.options.map((option, index) => {
        const chosen = value === index;
        const state = result === null ? (chosen ? ' is-selected' : '') : index === item.answer ? ' is-right' : chosen ? ' is-wrong' : ' is-dim';
        return (
          <button key={index} type="button" role="radio" aria-checked={chosen} className={'choice' + state + ((lengths[index] ?? 0) > 8 ? ' choice--long' : '')} disabled={result !== null} onClick={() => onChange(index)}>
            <span className="choice__key" aria-hidden="true">
              {index + 1}
            </span>
            <span className="choice__text">
              <RichText rich={option} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ---------- Shade parts of a bar or grid ---------- */

export function ShadeInput({ item, cells, result, onChange }: { item: ShadeItem; cells: number[]; result: Result; onChange: (cells: number[]) => void }) {
  const painting = useRef<boolean | null>(null);
  // Several cells can change within one drag before React re-renders, so the newest list is kept in a ref.
  const latest = useRef(cells);
  useEffect(() => {
    latest.current = cells;
  }, [cells]);
  const locked = result !== null;

  const setCell = (index: number, on: boolean): void => {
    const has = latest.current.includes(index);
    if (on === has) return;
    const next = on ? [...latest.current, index] : latest.current.filter((c) => c !== index);
    latest.current = next;
    onChange(next);
  };

  const cellUnder = (event: PointerEvent): number | null => {
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const raw = target instanceof HTMLElement ? target.dataset.cell : undefined;
    return raw === undefined ? null : Number(raw);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (locked) return;
    const index = cellUnder(event);
    if (index === null) return;
    // The first cell decides whether this drag paints or erases.
    painting.current = !latest.current.includes(index);
    setCell(index, painting.current);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };
  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (painting.current === null || locked) return;
    const index = cellUnder(event);
    if (index !== null) setCell(index, painting.current);
  };
  const stop = (): void => {
    painting.current = null;
  };

  return (
    <div className="shade-wrap">
      <div
        className={'shade' + (result === 'correct' ? ' is-right' : result === 'incorrect' ? ' is-wrong' : '')}
        style={{ '--cols': item.cols } as CSSProperties}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        {Array.from({ length: item.rows * item.cols }, (_, index) => {
          const on = cells.includes(index);
          return (
            <button
              key={index}
              type="button"
              data-cell={index}
              className={'shade__cell' + (on ? ' is-on' : '')}
              aria-pressed={on}
              aria-label={`Part ${index + 1}`}
              disabled={locked}
              // Pointer input is handled on the container; this covers keyboard activation only.
              onClick={(event: { detail: number }) => {
                if (event.detail === 0) setCell(index, !on);
              }}
            />
          );
        })}
      </div>
      <p className="input-hint" aria-live="polite">
        {cells.length} of {item.rows * item.cols} shaded
      </p>
    </div>
  );
}

/* ---------- Slide a point along a number line ---------- */

export function NumberLineInput({ item, tick, result, onChange }: { item: LineItem; tick: number | null; result: Result; onChange: (tick: number) => void }) {
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const locked = result !== null;
  const at = tick ?? 0;

  const tickAt = (clientX: number): number => {
    const box = track.current?.getBoundingClientRect();
    if (!box || box.width === 0) return at;
    const ratio = Math.min(1, Math.max(0, (clientX - box.left) / box.width));
    return Math.round(ratio * item.divisions);
  };

  const onDown = (event: PointerEvent<HTMLDivElement>): void => {
    if (locked) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    onChange(tickAt(event.clientX));
  };
  const onMove = (event: PointerEvent<HTMLDivElement>): void => {
    if (!dragging.current || locked) return;
    const next = tickAt(event.clientX);
    if (next !== tick) onChange(next);
  };
  const stop = (): void => {
    dragging.current = false;
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    if (locked) return;
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault();
      onChange(Math.min(item.divisions, at + 1));
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault();
      onChange(Math.max(0, at - 1));
    }
  };

  const pct = (value: number): string => `${(value / item.divisions) * 100}%`;
  const state = result === 'correct' ? ' is-right' : result === 'incorrect' ? ' is-wrong' : tick === null ? ' is-parked' : '';

  return (
    <div className="nline-wrap">
      <div className={'nline' + state} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={stop} onPointerCancel={stop}>
        <div className="nline__track" ref={track}>
          <span className="nline__fill" style={{ width: pct(at) }} />
          {Array.from({ length: item.divisions + 1 }, (_, i) => (
            <span key={i} className={'nline__tick' + (item.labels.some((l) => l.tick === i) ? ' is-major' : '') + (tick !== null && i <= at ? ' is-passed' : '')} style={{ left: pct(i) }} />
          ))}
          {result === 'incorrect' && <span className="nline__target" style={{ left: pct(item.answerTick) }} />}
          <button
            type="button"
            className="nline__knob"
            style={{ left: pct(at) }}
            role="slider"
            aria-label="Point on the number line"
            aria-valuemin={0}
            aria-valuemax={item.divisions}
            aria-valuenow={at}
            aria-valuetext={`${at} of ${item.divisions} jumps from the left`}
            disabled={locked}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className="nline__labels">
          {item.labels.map((label) => (
            <span key={label.tick} className="nline__label" style={{ left: pct(label.tick) }}>
              <RichText rich={label.text} />
            </span>
          ))}
        </div>
      </div>
      <p className="input-hint">{tick === null ? 'Drag the point, or tap the line.' : 'Happy with that spot? Press Check.'}</p>
    </div>
  );
}

/* ---------- Tap tiles in order ---------- */

export function OrderInput({ item, order, result, onChange }: { item: OrderItem; order: number[]; result: Result; onChange: (order: number[]) => void }) {
  const locked = result !== null;
  return (
    <div className="order">
      <div className={'order__slots' + (result === 'correct' ? ' is-right' : result === 'incorrect' ? ' is-wrong' : '')}>
        {item.tiles.map((_, slot) => {
          const tile = order[slot];
          return tile === undefined ? (
            <span key={slot} className="order__slot">
              {slot + 1}
            </span>
          ) : (
            <button key={slot} type="button" className="order__tile is-placed" disabled={locked} onClick={() => onChange(order.filter((t) => t !== tile))} aria-label={`Remove from position ${slot + 1}`}>
              <RichText rich={item.tiles[tile] ?? []} />
            </button>
          );
        })}
      </div>
      <div className="order__pool">
        {item.tiles.map((tile, index) => (
          <button key={index} type="button" className={'order__tile' + (order.includes(index) ? ' is-used' : '')} disabled={locked || order.includes(index)} onClick={() => onChange([...order, index])}>
            <RichText rich={tile} />
          </button>
        ))}
      </div>
    </div>
  );
}
