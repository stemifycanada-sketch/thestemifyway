import { BLANK, frac, plural } from '../format.ts';
import { ask } from './builders.ts';
import { drawUntil, type SkillDef } from './define.ts';

/** Math for Grades 1 to 3. A starter set: a few skills per grade, not the whole course. */

/* ---------- Grade 1 ---------- */

export const addWithin20: SkillDef = {
  id: 'add-within-20', title: 'Adding to 20', goal: 'Add numbers with sums up to 20.', strand: 'number', topic: 'Addition & subtraction', grade: 1,
  levels: ['Sums to 10', 'Sums to 20', 'Find the missing number'],
  make(level, rng) {
    if (level === 1) {
      const a = rng.int(1, 9), b = rng.int(1, 10 - a);
      return ask(`${a} + ${b} =`, a + b, [`Start at ${a} and count on ${b}.`, `${a} + ${b} = ${a + b}`]);
    }
    if (level === 2) {
      const a = rng.int(5, 9), b = rng.int(11 - a, 10);
      return ask(`${a} + ${b} =`, a + b, [`Make 10 first: ${a} + ${10 - a} = 10.`, `Then add the ${b - (10 - a)} that is left: ${a + b}.`]);
    }
    const total = rng.int(6, 20), a = rng.int(1, total - 1);
    return ask([`${a} + `, BLANK, ` = ${total}`], total - a, [`What do you add to ${a} to make ${total}?`, `${total} − ${a} = ${total - a}`]);
  },
};

export const subWithin20: SkillDef = {
  id: 'sub-within-20', title: 'Taking away to 20', goal: 'Subtract numbers up to 20.', strand: 'number', topic: 'Addition & subtraction', grade: 1,
  levels: ['From 10 or less', 'From 20 or less', 'Find the missing number'],
  make(level, rng) {
    if (level === 1) {
      const a = rng.int(2, 10), b = rng.int(1, a);
      return ask(`${a} − ${b} =`, a - b, [`Start at ${a} and count back ${b}.`, `${a} − ${b} = ${a - b}`]);
    }
    if (level === 2) {
      const a = rng.int(11, 20), b = rng.int(2, 10);
      return ask(`${a} − ${b} =`, a - b, [`Start at ${a} and count back ${b}.`, `${a} − ${b} = ${a - b}`]);
    }
    const a = rng.int(6, 20), b = rng.int(1, a - 1);
    return ask([`${a} − `, BLANK, ` = ${a - b}`], b, [`How far is it from ${a - b} up to ${a}?`, `${a} − ${a - b} = ${b}`]);
  },
};

export const countOn: SkillDef = {
  id: 'count-on', title: 'What comes next?', goal: 'Count forward and backward by 1s, 2s, 5s and 10s.', strand: 'number', topic: 'Counting & place value', grade: 1,
  levels: ['By ones', 'By 2s, 5s and 10s', 'From any number'],
  make(level, rng) {
    const step = level === 1 ? 1 : rng.pick([2, 5, 10]);
    const back = level !== 2 && rng.chance(0.4);
    // Counting back starts high enough that the answer is never below zero.
    const start = back ? rng.int(4, 9) * step + (level === 3 ? 0 : rng.int(0, 20)) : level === 2 ? step * rng.int(0, 8) : rng.int(1, level === 1 ? 90 : 60);
    const jump = back ? -step : step;
    const shown = [start, start + jump, start + 2 * jump];
    const next = start + 3 * jump;
    return ask([`What comes next? ${shown.join(', ')}, `, BLANK], next, [`The numbers go ${back ? 'down' : 'up'} by ${step} each time.`, `${shown[2]} ${back ? '−' : '+'} ${step} = ${next}`]);
  },
};

/* ---------- Grade 2 ---------- */

export const addSub100: SkillDef = {
  id: 'add-sub-100', title: 'Add and subtract to 100', goal: 'Add and subtract two-digit numbers.', strand: 'number', topic: 'Addition & subtraction', grade: 2,
  levels: ['Two digits and one digit', 'Adding two-digit numbers', 'Subtracting two-digit numbers'],
  make(level, rng) {
    if (level === 1) {
      const a = rng.int(11, 89), b = rng.int(2, 9);
      return rng.chance(0.5)
        ? ask(`${a} + ${b} =`, a + b, [`Count on ${b} from ${a}.`, `${a} + ${b} = ${a + b}`])
        : ask(`${a} − ${b} =`, a - b, [`Count back ${b} from ${a}.`, `${a} − ${b} = ${a - b}`]);
    }
    if (level === 2) {
      const a = rng.int(12, 60), b = rng.int(11, 99 - a);
      const tens = Math.floor(a / 10) * 10 + Math.floor(b / 10) * 10, ones = (a % 10) + (b % 10);
      return ask(`${a} + ${b} =`, a + b, [`Add the tens: ${Math.floor(a / 10) * 10} + ${Math.floor(b / 10) * 10} = ${tens}.`, `Add the ones: ${a % 10} + ${b % 10} = ${ones}.`, `${tens} + ${ones} = ${a + b}`]);
    }
    const a = rng.int(31, 99), b = rng.int(12, a - 10);
    const afterTens = a - Math.floor(b / 10) * 10;
    return ask(`${a} − ${b} =`, a - b, [`Take away the tens: ${a} − ${Math.floor(b / 10) * 10} = ${afterTens}.`, `Then the ones: ${afterTens} − ${b % 10} = ${a - b}.`]);
  },
};

export const placeValue100: SkillDef = {
  id: 'place-value-100', title: 'Tens and ones', goal: 'Read the value of each digit in numbers up to 999.', strand: 'number', topic: 'Counting & place value', grade: 2,
  levels: ['Tens and ones', 'Value of a digit', 'Hundreds, tens and ones'],
  make(level, rng) {
    if (level === 1) {
      const tens = rng.int(1, 9), ones = rng.int(0, 9);
      return ask(`${tens} ${plural(tens, 'ten')} and ${ones} ${plural(ones, 'one')} =`, tens * 10 + ones, [`${tens} ${plural(tens, 'ten')} is ${tens * 10}.`, `${tens * 10} + ${ones} = ${tens * 10 + ones}`]);
    }
    if (level === 2) {
      const tens = rng.int(1, 9), ones = drawUntil(() => rng.int(1, 9), (digit) => digit !== tens, 'a different ones digit');
      const pickTens = rng.chance(0.5);
      const digit = pickTens ? tens : ones, value = pickTens ? tens * 10 : ones;
      return ask(`What is the value of the digit ${digit} in ${tens * 10 + ones}?`, value, [`${tens * 10 + ones} is ${tens} ${plural(tens, 'ten')} and ${ones} ${plural(ones, 'one')}.`, `The ${digit} is in the ${pickTens ? 'tens' : 'ones'} place, so it is worth ${value}.`]);
    }
    const hundreds = rng.int(1, 9), tens = rng.int(0, 9), ones = rng.int(0, 9);
    const value = hundreds * 100 + tens * 10 + ones;
    return ask(`${hundreds} ${plural(hundreds, 'hundred')}, ${tens} ${plural(tens, 'ten')} and ${ones} ${plural(ones, 'one')} =`, value, [`${hundreds * 100} + ${tens * 10} + ${ones} = ${value}`]);
  },
};

export const coins: SkillDef = {
  id: 'coins', title: 'Counting coins', goal: 'Find the value of a set of Canadian coins.', strand: 'financial', topic: 'Money & consumer math', grade: 2,
  levels: ['Nickels and dimes', 'Add quarters', 'Loonies and toonies'],
  make(level, rng) {
    if (level === 3) {
      const toonies = rng.int(1, 4), loonies = rng.int(1, 5);
      return ask(`${toonies} ${plural(toonies, 'toonie')} and ${loonies} ${plural(loonies, 'loonie')}. How many dollars?`, toonies * 2 + loonies, [`A toonie is $2 and a loonie is $1.`, `${toonies} × 2 = ${toonies * 2}, and ${toonies * 2} + ${loonies} = ${toonies * 2 + loonies}`], { prefix: '$' });
    }
    const quarters = level === 2 ? rng.int(1, 3) : 0, dimes = rng.int(1, 5), nickels = rng.int(1, 4);
    const total = quarters * 25 + dimes * 10 + nickels * 5;
    const parts = [...(quarters ? [`${quarters} ${plural(quarters, 'quarter')}`] : []), `${dimes} ${plural(dimes, 'dime')}`, `${nickels} ${plural(nickels, 'nickel')}`];
    const worth = [...(quarters ? [`${quarters * 25}¢`] : []), `${dimes * 10}¢`, `${nickels * 5}¢`];
    return ask(`${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}. How many cents?`, total, [`${quarters ? 'A quarter is 25¢, a' : 'A'} dime is 10¢ and a nickel is 5¢.`, `${worth.join(' + ')} = ${total}¢`], { suffix: '¢' });
  },
};

/* ---------- Grade 3 ---------- */

export const addSub1000: SkillDef = {
  id: 'add-sub-1000', title: 'Add and subtract to 1000', goal: 'Add and subtract three-digit numbers.', strand: 'number', topic: 'Addition & subtraction', grade: 3,
  levels: ['Three digits and two digits', 'Adding three-digit numbers', 'Subtracting three-digit numbers'],
  make(level, rng) {
    const split = (n: number): string => [Math.floor(n / 100) * 100, Math.floor((n % 100) / 10) * 10, n % 10].filter((part) => part > 0).join(' + ');
    if (level === 3) {
      const a = rng.int(300, 999), b = rng.int(100, a - 50);
      const afterHundreds = a - Math.floor(b / 100) * 100, afterTens = afterHundreds - Math.floor((b % 100) / 10) * 10;
      return ask(`${a} − ${b} =`, a - b, [`Take away the hundreds: ${a} − ${Math.floor(b / 100) * 100} = ${afterHundreds}.`, `Then the tens: ${afterHundreds} − ${Math.floor((b % 100) / 10) * 10} = ${afterTens}.`, `Then the ones: ${afterTens} − ${b % 10} = ${a - b}.`]);
    }
    const a = level === 1 ? rng.int(100, 899) : rng.int(100, 600), b = level === 1 ? rng.int(11, 99) : rng.int(100, 999 - a);
    return ask(`${a} + ${b} =`, a + b, [`Break ${b} into ${split(b)}.`, `Add each part to ${a}, biggest first.`, `${a} + ${b} = ${a + b}`]);
  },
};

export const equalGroups: SkillDef = {
  id: 'equal-groups', title: 'Equal groups', goal: 'Multiply and share with equal groups.', strand: 'number', topic: 'Multiplication & division', grade: 3,
  levels: ['Twos, fives and tens', 'Threes and fours', 'Sharing equally'],
  make(level, rng) {
    const size = level === 1 ? rng.pick([2, 5, 10]) : level === 2 ? rng.pick([3, 4]) : rng.pick([2, 3, 4, 5, 10]);
    const groups = rng.int(2, 10);
    const visual = { type: 'array' as const, rows: groups, cols: size };
    if (level === 3) {
      const draft = ask(`${size * groups} shared equally among ${size} =`, groups, [`${size} equal shares. How many in each share?`, `${groups} × ${size} = ${size * groups}, so each share gets ${groups}.`]);
      return { ...draft, solution: { ...draft.solution, visual } };
    }
    const draft = ask(`${groups} groups of ${size} =`, groups * size, [`Count by ${size}s, ${groups} times.`, `${groups} × ${size} = ${groups * size}`]);
    return { ...draft, solution: { ...draft.solution, visual } };
  },
};

export const fractionOfSet: SkillDef = {
  id: 'fraction-of-set', title: 'A fraction of a number', goal: 'Find one half, quarter, third, fifth or tenth of a number.', strand: 'number', topic: 'Fractions', grade: 3,
  levels: ['Half of a number', 'A quarter of a number', 'Thirds, fifths and tenths'],
  make(level, rng) {
    const parts = level === 1 ? 2 : level === 2 ? 4 : rng.pick([3, 5, 10]);
    const each = rng.int(2, level === 3 ? 10 : 20);
    const whole = parts * each;
    const draft = ask(['What is ', frac(1, parts), ` of ${whole}? `, BLANK], each, [`Split ${whole} into ${parts} equal parts.`, `${whole} ÷ ${parts} = ${each}`]);
    return draft;
  },
};

export const MATH_PRIMARY = [addWithin20, subWithin20, countOn, addSub100, placeValue100, coins, addSub1000, equalGroups, fractionOfSet];
