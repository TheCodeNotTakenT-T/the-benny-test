import { type Problem, num } from '../problem.ts';
import * as Q from '../rational.ts';
import type { Rule } from './types.ts';

/** Digits from the ones column upwards: 527 becomes [7, 2, 5]. */
const columns = (v: number): number[] => String(v).split('').reverse().map(Number);
const undigits = (ds: readonly number[]): number => ds.reduceRight((acc, d) => acc * 10 + d, 0);

function twoWhole(p: Problem, op: '+' | '-' | '×' | '÷'): [number, number] | null {
  if (p.t !== 'arith' || p.op !== op || p.xs.length !== 2) return null;
  const [a, b] = p.xs;
  if (a?.k !== 'int' || b?.k !== 'int' || a.v < 0 || b.v < 0) return null;
  return [a.v, b.v];
}

/** Column subtraction with a pluggable idea about what to do when it won't go. */
function subtractColumns(a: number, b: number, column: (x: number, y: number, borrowed: boolean) => { d: number; borrow: boolean }): number {
  const [xs, ys] = [columns(a), columns(b)];
  let borrow = false;
  const out = xs.map((x, i) => {
    const r = column(x, ys[i] ?? 0, borrow);
    borrow = r.borrow;
    return r.d;
  });
  return undigits(out);
}

const subtraction = (p: Problem): [number, number] | null => {
  const ab = twoWhole(p, '-');
  return ab && ab[0] >= ab[1] ? ab : null;
};

export const whole: Rule[] = [
  {
    id: 'whole-add-no-carry',
    topic: 'whole',
    name: 'Writes each column’s whole total',
    voice: 'Seven and eight is 15, so I write 15. Then 4 and 3 is 7.',
    origin: 'Adding column by column is exactly what they were taught. While every column stays under ten, it never goes wrong.',
    sources: ['malrulelib'],
    answer(p) {
      const ab = twoWhole(p, '+');
      if (!ab || ab[0] < 10 || ab[1] < 10) return null;
      const [xs, ys] = ab.map(columns) as [number[], number[]];
      const n = Math.max(xs.length, ys.length);
      let s = '';
      for (let i = n - 1; i >= 0; i--) s += String((xs[i] ?? 0) + (ys[i] ?? 0));
      return num(Q.q(Number(s)));
    },
  },
  {
    id: 'whole-add-drop-carry',
    topic: 'whole',
    name: 'Forgets to carry',
    voice: 'Seven and eight is 15. Write down the 5 and move on.',
    origin: 'Writing one digit per column is correct. The ten that was left over just has nowhere obvious to go.',
    sources: ['b-add'],
    answer(p) {
      const ab = twoWhole(p, '+');
      if (!ab || ab[0] < 10 || ab[1] < 10) return null;
      const [xs, ys] = ab.map(columns) as [number[], number[]];
      const n = Math.max(xs.length, ys.length);
      const ds = Array.from({ length: n }, (_, i) => {
        const t = (xs[i] ?? 0) + (ys[i] ?? 0);
        return i === n - 1 ? t : t % 10;
      });
      return num(Q.q(undigits(ds)));
    },
  },
  {
    id: 'whole-sub-smaller-from-larger',
    topic: 'whole',
    name: 'Takes the smaller digit from the larger',
    voice: 'You can’t take 7 from 3, so take 3 from 7.',
    origin: 'For years, “take the small number from the big one” was how every subtraction worked.',
    sources: ['brown-burton', 'malrulelib', 'b-add'],
    answer(p) {
      const ab = subtraction(p);
      if (!ab || ab[0] < 10) return null;
      return num(Q.q(subtractColumns(...ab, (x, y) => ({ d: Math.abs(x - y), borrow: false }))));
    },
  },
  {
    id: 'whole-sub-borrow-keep',
    topic: 'whole',
    name: 'Borrows but never pays back',
    voice: 'Make the 3 a 13. 13 take away 7 is 6. Then 5 take away 2 is 3.',
    origin: 'They have learned that you may borrow. The loan feels free because nothing on the page changes until you cross it out.',
    sources: ['brown-burton', 'malrulelib'],
    answer(p) {
      const ab = subtraction(p);
      if (!ab || ab[0] < 10) return null;
      return num(Q.q(subtractColumns(...ab, (x, y) => ({ d: x >= y ? x - y : x + 10 - y, borrow: false }))));
    },
  },
  {
    id: 'whole-sub-zero-minus',
    topic: 'whole',
    name: 'Zero take away 7 is 7',
    voice: 'There’s nothing there to take from, so it’s just 7.',
    origin: 'Taking nothing away leaves a number unchanged. Read backwards, that turns into this.',
    sources: ['brown-burton', 'malrulelib'],
    answer(p) {
      const ab = subtraction(p);
      if (!ab || ab[0] < 10) return null;
      return num(
        Q.q(
          subtractColumns(...ab, (x, y, borrowed) => {
            if (x === 0 && y > 0 && !borrowed) return { d: y, borrow: false };
            const t = x - (borrowed ? 1 : 0) - y;
            return t < 0 ? { d: t + 10, borrow: true } : { d: t, borrow: false };
          }),
        ),
      );
    },
  },
  {
    id: 'whole-sub-across-zero',
    topic: 'whole',
    name: 'Borrows from a zero and stops there',
    voice: 'The 0 becomes a 9. Done, carry on.',
    origin: 'Turning the 0 into a 9 is a real step in the method. The reason for it, a borrow from the next column along, is easy to lose.',
    sources: ['brown-vanlehn', 'malrulelib'],
    answer(p) {
      const ab = subtraction(p);
      if (!ab || ab[0] < 100) return null;
      return num(
        Q.q(
          subtractColumns(...ab, (x, y, borrowed) => {
            // The zero turns into a nine and the borrow is forgotten.
            if (borrowed && x === 0) return { d: 9 - y, borrow: false };
            const t = x - (borrowed ? 1 : 0) - y;
            return t < 0 ? { d: t + 10, borrow: true } : { d: t, borrow: false };
          }),
        ),
      );
    },
  },
  {
    id: 'whole-mul-matching-columns',
    topic: 'whole',
    name: 'Multiplies matching columns only',
    voice: 'Tens times tens, ones times ones, add them up.',
    origin: 'It is how adding works: tens with tens, ones with ones. Multiplying looks as though it should follow.',
    sources: ['gill'],
    seen: 'A fifth grader worked out 15 × 24 as 10 × 20 and 5 × 4, and was happy with that.',
    answer(p) {
      const ab = twoWhole(p, '×');
      if (!ab || ab.some((v) => v < 10 || v > 99)) return null;
      const [a, b] = ab;
      return num(Q.q(Math.floor(a / 10) * Math.floor(b / 10) * 100 + (a % 10) * (b % 10)));
    },
  },
  {
    id: 'whole-mul-no-shift',
    topic: 'whole',
    name: 'Forgets the zero on the second row',
    voice: 'Multiply by the 4, multiply by the 1, then add the rows.',
    origin: 'On the page the 1 in 14 looks like a one. Its place, not its shape, is what makes it ten.',
    sources: ['elmer', 'malrulelib'],
    answer(p) {
      const ab = twoWhole(p, '×');
      if (!ab || ab.some((v) => v < 10) || ab[1] > 99) return null;
      const [a, b] = ab;
      return num(Q.q(a * (b % 10) + a * Math.floor(b / 10)));
    },
  },
  {
    id: 'whole-div-skip-zero',
    topic: 'whole',
    name: 'Leaves the zero out of the middle',
    voice: '6 into 6 goes once. 6 into 1 doesn’t go, so carry on: 6 into 12 goes twice. 12.',
    origin: '“It doesn’t go” sounds like there is nothing to write down.',
    sources: ['nimitpun'],
    seen: 'In a study of 75 fourth graders in Thailand, 19 left out the zero that holds the place.',
    answer(p) {
      const ab = twoWhole(p, '÷');
      if (!ab || ab[1] < 2 || ab[0] % ab[1]) return null;
      const s = String(ab[0] / ab[1]);
      if (s.length < 2) return null;
      // Zeros on the end are usually just carried across: 2000 ÷ 4 is 500.
      const end = s.replace(/0+$/, '');
      return num(Q.q(Number(end.replace(/0/g, '') + s.slice(end.length))));
    },
  },
];
