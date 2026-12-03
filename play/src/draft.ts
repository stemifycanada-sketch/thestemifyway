import type { Item, Response } from '@stemify/engine';

/** What the child has entered so far for the question on screen. */
export type Draft =
  | { kind: 'choice'; index: number | null }
  | { kind: 'numeric'; text: string }
  | { kind: 'fraction'; n: string; d: string; focus: 'n' | 'd' }
  | { kind: 'shade'; cells: number[] }
  | { kind: 'numberline'; tick: number | null }
  | { kind: 'order'; order: number[] };

export type Key = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | 'back' | 'swap';

export function emptyDraft(item: Item): Draft {
  switch (item.kind) {
    case 'choice':
      return { kind: 'choice', index: null };
    case 'numeric':
      return { kind: 'numeric', text: '' };
    case 'fraction':
      return { kind: 'fraction', n: '', d: '', focus: 'n' };
    case 'shade':
      return { kind: 'shade', cells: [] };
    case 'numberline':
      return { kind: 'numberline', tick: null };
    case 'order':
      return { kind: 'order', order: [] };
  }
}

/** True when there is enough on screen to press Check. */
export function isReady(item: Item, draft: Draft): boolean {
  switch (draft.kind) {
    case 'choice':
      return draft.index !== null;
    case 'numeric':
      return /\d/.test(draft.text);
    case 'fraction':
      return draft.n.length > 0 && draft.d.length > 0;
    case 'shade':
      return draft.cells.length > 0;
    case 'numberline':
      return draft.tick !== null;
    case 'order':
      return item.kind === 'order' && draft.order.length === item.tiles.length;
  }
}

export function toResponse(draft: Draft): Response | null {
  switch (draft.kind) {
    case 'choice':
      return draft.index === null ? null : { kind: 'choice', index: draft.index };
    case 'numeric':
      return { kind: 'numeric', text: draft.text };
    case 'fraction':
      return { kind: 'fraction', n: draft.n, d: draft.d };
    case 'shade':
      return { kind: 'shade', cells: draft.cells };
    case 'numberline':
      return draft.tick === null ? null : { kind: 'numberline', tick: draft.tick };
    case 'order':
      return { kind: 'order', order: draft.order };
  }
}

const MAX_DIGITS = 7;

/** Apply one keypad or keyboard key to a typed answer. Other kinds ignore keys. */
export function applyKey(item: Item, draft: Draft, key: Key): Draft {
  if (draft.kind === 'numeric' && item.kind === 'numeric') {
    if (key === 'swap') return draft;
    if (key === 'back') return { ...draft, text: draft.text.slice(0, -1) };
    if (key === '.') {
      if (item.decimals === 0 || draft.text.includes('.')) return draft;
      return { ...draft, text: (draft.text === '' ? '0' : draft.text) + '.' };
    }
    const [whole = '', fraction] = draft.text.split('.');
    if (fraction !== undefined && fraction.length >= item.decimals) return draft;
    if (fraction === undefined && whole.length >= MAX_DIGITS) return draft;
    // No leading zeros: typing 5 after a lone 0 replaces it.
    if (draft.text === '0') return { ...draft, text: key };
    return { ...draft, text: draft.text + key };
  }

  if (draft.kind === 'fraction') {
    if (key === '.') return draft;
    if (key === 'swap') return { ...draft, focus: draft.focus === 'n' ? 'd' : 'n' };
    const part = draft.focus;
    if (key === 'back') {
      if (draft[part] === '' && part === 'd') return { ...draft, focus: 'n' };
      return { ...draft, [part]: draft[part].slice(0, -1) };
    }
    if (draft[part].length >= 3) return draft;
    if (draft[part] === '0') return { ...draft, [part]: key };
    return { ...draft, [part]: draft[part] + key };
  }

  return draft;
}

/** Map a keyboard event key to a keypad key, if it is one. */
export function keyFromKeyboard(key: string): Key | null {
  if (/^[0-9]$/.test(key)) return key as Key;
  if (key === '.' || key === ',') return '.';
  if (key === 'Backspace') return 'back';
  if (key === '/' || key === 'Tab' || key === 'ArrowDown' || key === 'ArrowUp') return 'swap';
  return null;
}
