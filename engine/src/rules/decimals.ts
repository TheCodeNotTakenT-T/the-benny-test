import { type Lit, digitsOf, isDecimalish, placesOf, value } from '../literal.ts';
import { type Answer, type Problem, num, pick, solve } from '../problem.ts';
import * as Q from '../rational.ts';
import type { Rule } from './types.ts';

type Dec = Extract<Lit, { k: 'dec' }>;

/** Positive decimals and whole numbers with at least one point among them. */
function decimals(xs: readonly Lit[]): boolean {
  return xs.every((x) => isDecimalish(x) && value(x).n >= 0) && xs.some((x) => x.k === 'dec');
}

const wholePart = (l: Lit): number => (l.k === 'dec' ? Number(l.whole) : l.k === 'int' ? l.v : NaN);
const fracDigits = (l: Lit): string => (l.k === 'dec' ? l.frac : '');

/**
 * Picks by whole-number part first, then by whatever the student believes
 * about the digits after the point.
 */
function comparing(p: Problem, belief: (a: Lit, b: Lit) => number): Answer | null {
  if (p.t !== 'compare' || !decimals(p.xs)) return null;
  const order = (a: Lit, b: Lit): number => wholePart(a) - wholePart(b) || belief(a, b);
  const sign = p.want === 'largest' ? 1 : -1;
  return pick(p.xs.reduce((a, b) => (sign * order(b, a) > 0 ? b : a)));
}

function decArith(p: Problem, ops: string): { op: '+' | '-' | '×' | '÷'; xs: readonly Lit[] } | null {
  return p.t === 'arith' && ops.includes(p.op) && decimals(p.xs) ? { op: p.op, xs: p.xs } : null;
}

/** Silent below zero: nobody taking 26.44 from 34.3 writes a negative answer, whatever they believe. */
const answerAt = (digits: number, places: number): Answer | null => (digits < 0 ? null : num(Q.q(digits, 10 ** places), Q.placePoint(digits, places)));

const fold = (op: string, ds: readonly number[]): number =>
  ds.slice(1).reduce((a, d) => (op === '+' ? a + d : op === '-' ? a - d : a * d), ds[0]!);

export const decimalRules: Rule[] = [
  {
    id: 'dec-longer-larger',
    topic: 'decimals',
    name: 'Longer decimals are bigger',
    voice: '0.45 is bigger than 0.6, because it has more numbers in it.',
    origin: 'For whole numbers this never fails. A three-digit number always beats a two-digit one.',
    sources: ['steinle-stacey', 'rittle-johnson', 'malrulelib'],
    answer: (p) => comparing(p, (a, b) => placesOf(a) - placesOf(b) || Number(fracDigits(a)) - Number(fracDigits(b))),
  },
  {
    id: 'dec-digits-as-whole',
    topic: 'decimals',
    name: 'Reads the decimal part as a whole number',
    voice: '0.12 beats 0.8, because 12 is more than 8.',
    origin: 'We even say it aloud that way: “zero point twelve.” It sounds like twelve of something.',
    sources: ['steinle-stacey', 'rittle-johnson', 'malrulelib'],
    answer: (p) => comparing(p, (a, b) => Number(fracDigits(a) || 0) - Number(fracDigits(b) || 0)),
  },
  {
    id: 'dec-shorter-larger',
    topic: 'decimals',
    name: 'Shorter decimals are bigger',
    voice: 'Tenths are bigger than hundredths, so 0.3 beats 0.45.',
    origin: 'A tenth really is bigger than a hundredth. The idea is right about one piece and forgets how many pieces there are.',
    sources: ['steinle-stacey', 'rittle-johnson'],
    seen: 'In a study of 3,204 Australian students, between 10% and 20% thought this way at every age through secondary school.',
    // Judges by the size of the piece: some tenths > some hundredths > nothing at all.
    answer: (p) =>
      comparing(p, (a, b) => {
        const size = (l: Lit): number => (l.k === 'dec' ? 1 / 10 ** l.frac.length : 0);
        return size(a) - size(b) || Q.cmp(value(a), value(b));
      }),
  },
  {
    id: 'dec-whole-beats',
    topic: 'decimals',
    name: 'Whole numbers beat decimals',
    voice: 'Decimals are tiny bits of numbers, so a whole number is always bigger.',
    origin: 'Decimals are introduced as parts of one. If every decimal is a part, every whole number should win.',
    sources: ['rittle-johnson'],
    answer(p) {
      if (p.t !== 'compare' || !decimals(p.xs)) return null;
      const wholes = p.xs.filter((x) => x.k === 'int');
      const decs = p.xs.filter((x): x is Dec => x.k === 'dec');
      // With no whole number in the list the idea never comes up, so they are right.
      if (!wholes.length || !decs.length) return solve(p);
      const from: readonly Lit[] = p.want === 'largest' ? wholes : decs;
      const sign = p.want === 'largest' ? 1 : -1;
      return pick(from.reduce((a, b) => (sign * Q.cmp(value(b), value(a)) > 0 ? b : a)));
    },
  },
  {
    id: 'dec-split-at-point',
    topic: 'decimals',
    name: 'Treats the point as a wall between two numbers',
    voice: '0.5 plus 0.7: five and seven is twelve, so zero point twelve.',
    origin: 'Money and times behave like two numbers side by side, and most first examples never spill over the point.',
    sources: ['mcintosh', 'lai-murray'],
    seen: 'Asked for 0.3 + 0.7, students gave 296 wrong answers in one study. 221 of them were 0.10.',
    answer(p) {
      const a = decArith(p, '+');
      if (!a) return null;
      const w = Q.q(a.xs.reduce((s, x) => s + wholePart(x), 0));
      const f = a.xs.reduce((s, x) => s + Number(fracDigits(x) || 0), 0);
      const width = Math.max(...a.xs.map(placesOf), String(f).length);
      // 0.05 + 0.02 keeps its zero: the width of the column is copied down.
      const text = `${w.n}.${String(f).padStart(width, '0')}`;
      return num(Q.add(w, Q.q(f, 10 ** width)), text);
    },
  },
  {
    id: 'dec-count-places',
    topic: 'decimals',
    name: 'Counts up the decimal places',
    voice: 'One place and one place makes two places. So .3 plus .4 is .07.',
    origin: 'This is the correct rule for multiplying. Benny used it for everything, and his multiplication scores told him it worked.',
    sources: ['erlwanger'],
    seen: 'Benny, aged 12, was doing well in math when he explained this rule to the researcher who wrote about him in 1973.',
    answer(p) {
      const a = decArith(p, '+-×');
      if (!a) return null;
      return answerAt(fold(a.op, a.xs.map(digitsOf)), a.xs.reduce((s, x) => s + placesOf(x), 0));
    },
  },
  {
    id: 'dec-right-align',
    topic: 'decimals',
    name: 'Lines up the last digits, not the points',
    voice: 'Put them in columns with the ends lined up, then add.',
    origin: 'Lining up the right-hand edge is how whole numbers are always set out.',
    sources: ['siegler', 'hiebert-wearne', 'mcintosh'],
    seen: 'Asked for 6 + .32, more than half of a group of seventh graders were wrong. Their most common answer was .38.',
    answer(p) {
      const a = decArith(p, '+-');
      if (!a || a.xs.length !== 2) return null;
      return answerAt(fold(a.op, a.xs.map(digitsOf)), Math.max(...a.xs.map(placesOf)));
    },
  },
  {
    id: 'dec-mul-line-up',
    topic: 'decimals',
    name: 'Brings the point straight down when multiplying',
    voice: '6 times 7 is 42, and the point comes straight down: 4.2.',
    origin: 'It is the correct rule for adding, carried over to multiplying.',
    sources: ['b-dec-mul'],
    answer(p) {
      const a = decArith(p, '×');
      if (!a || a.xs.length !== 2) return null;
      return answerAt(fold('×', a.xs.map(digitsOf)), Math.max(...a.xs.map(placesOf)));
    },
  },
  {
    id: 'dec-mul-after-point',
    topic: 'decimals',
    name: 'Multiplies the digits, then puts “0.” in front',
    voice: '3 times 6 is 18, so 3 times 0.6 is zero point eighteen.',
    origin: 'It gives the right answer whenever the product stays below ten, as in 4 × 0.2.',
    sources: ['mcintosh'],
    answer(p) {
      const a = decArith(p, '×');
      if (!a || a.xs.length !== 2) return null;
      const w = a.xs.find((x) => x.k === 'int');
      const d = a.xs.find((x): x is Dec => x.k === 'dec');
      if (!w || !d || Number(d.whole) !== 0 || digitsOf(w) >= 10) return null;
      const product = digitsOf(w) * Number(d.frac);
      return answerAt(product, Math.max(d.frac.length, String(product).length));
    },
  },
  {
    id: 'dec-times-ten-add-zero',
    topic: 'decimals',
    name: 'To multiply by ten, add a zero',
    voice: '3.4 times 10? Put a zero on the end: 3.40.',
    origin: 'It works for every whole number they have ever met.',
    sources: ['mcintosh'],
    answer(p) {
      if (p.t !== 'arith' || p.op !== '×' || p.xs.length !== 2) return null;
      const [a, b] = p.xs as [Lit, Lit];
      const tens = [a, b].find((x) => x.k === 'int' && /^10+$/.test(String(x.v)));
      if (!tens || tens.k !== 'int') return null;
      const other = tens === b ? a : b;
      const zeros = String(tens.v).length - 1;
      if (other.k === 'int') return other.v > 0 ? num(Q.q(other.v * tens.v)) : null;
      if (other.k !== 'dec' || other.neg) return null;
      return num(value(other), `${other.whole}.${other.frac}${'0'.repeat(zeros)}`);
    },
  },
  {
    id: 'dec-div-ignore-point',
    topic: 'decimals',
    name: 'Ignores the point when dividing',
    voice: '6 divided by 3 is 2, so 6 divided by 0.3 is 2 as well.',
    origin: 'When both numbers have the same number of decimal places, leaving the points out works every time.',
    sources: ['b-dec-mul'],
    answer(p) {
      const a = decArith(p, '÷');
      if (!a || a.xs.length !== 2) return null;
      return num(Q.q(digitsOf(a.xs[0]!), digitsOf(a.xs[1]!)));
    },
  },
];
