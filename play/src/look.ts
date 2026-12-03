import { createContext, useContext } from 'react';

/**
 * Sparky's look: a colour and one extra, chosen by the student. Looks unlock as
 * the player's level goes up, so sparks earn something a child can see. The
 * choice is a small convenience kept on this device, per student; nothing about
 * it is stored on the server.
 */

export type LookColor = 'spark' | 'sky' | 'mint' | 'grape' | 'rose' | 'sun';
export type LookExtra = 'none' | 'glasses' | 'bow' | 'headphones' | 'crown';

export interface Look {
  color: LookColor;
  extra: LookExtra;
}

export const DEFAULT_LOOK: Look = { color: 'spark', extra: 'none' };

export const LOOK_COLORS: ReadonlyArray<{ id: LookColor; name: string; hex: string; level: number }> = [
  { id: 'spark', name: 'Spark orange', hex: '#fd4304', level: 1 },
  { id: 'sky', name: 'Sky blue', hex: '#3d8bfd', level: 1 },
  { id: 'mint', name: 'Mint green', hex: '#27b07d', level: 2 },
  { id: 'grape', name: 'Grape purple', hex: '#9466f0', level: 3 },
  { id: 'rose', name: 'Rose pink', hex: '#ff5c9d', level: 4 },
  { id: 'sun', name: 'Sunny yellow', hex: '#ffc531', level: 6 },
];

export const LOOK_EXTRAS: ReadonlyArray<{ id: LookExtra; name: string; level: number }> = [
  { id: 'none', name: 'Nothing extra', level: 1 },
  { id: 'glasses', name: 'Glasses', level: 2 },
  { id: 'bow', name: 'Bow tie', level: 3 },
  { id: 'headphones', name: 'Headphones', level: 5 },
  { id: 'crown', name: 'Crown', level: 8 },
];

export const colorHex = (color: LookColor): string => LOOK_COLORS.find((entry) => entry.id === color)?.hex ?? '#fd4304';

/** The next thing a player at this level has not unlocked yet, if there is one. */
export function nextUnlock(level: number): { name: string; level: number } | null {
  const locked = [...LOOK_COLORS, ...LOOK_EXTRAS].filter((entry) => entry.level > level).sort((a, b) => a.level - b.level);
  return locked[0] ? { name: locked[0].name, level: locked[0].level } : null;
}

const KEY = 'stemify-play-look:';

/** The saved look for one student. Anything unreadable, or not unlocked at this level, falls back to the default. */
export function loadLook(key: string, level: number): Look {
  try {
    const saved = JSON.parse(window.localStorage.getItem(KEY + key) ?? 'null') as Partial<Look> | null;
    const color = LOOK_COLORS.find((entry) => entry.id === saved?.color && entry.level <= level);
    const extra = LOOK_EXTRAS.find((entry) => entry.id === saved?.extra && entry.level <= level);
    return { color: color?.id ?? DEFAULT_LOOK.color, extra: extra?.id ?? DEFAULT_LOOK.extra };
  } catch {
    return DEFAULT_LOOK;
  }
}

export function saveLook(key: string, look: Look): void {
  try {
    window.localStorage.setItem(KEY + key, JSON.stringify(look));
  } catch {
    // The look simply is not remembered.
  }
}

export const LookContext = createContext<Look>(DEFAULT_LOOK);
export const useLook = (): Look => useContext(LookContext);
