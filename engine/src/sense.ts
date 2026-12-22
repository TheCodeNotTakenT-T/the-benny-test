/**
 * Finds a real situation where a student's own rule gives an answer they can
 * see is impossible.
 *
 * Why not just show that the rule contradicts itself on paper? Benny knew his
 * rule gave 4/11 and 11/4 the same decimal and saw nothing wrong with that.
 * What bothered him was measuring: he knew that two people 157.5 cm and
 * 145.5 cm tall make 303 cm, and his rule said 30.30 (Erlwanger 1973, p. 229).
 */
import { type Rng, rng } from './generate.ts';
import type { Theory } from './infer.ts';
import { type Lit, asFrac, dec, frac, int, mixed, show, value } from './literal.ts';
import { type Answer, type Expr, type Problem, prompt, same, solve } from './problem.ts';
import * as Q from './rational.ts';

export interface Scene {
  readonly problem: Problem;
  /** The question, with no symbols to set the rule off. */
  readonly ask: string;
  /** Why an answer can't be right, using only things the student already trusts. */
  readonly doubt: (a: Answer) => string | null;
}

export interface Clash {
  readonly scene: Scene;
  readonly says: Answer;
  readonly why: string;
}

const between = (r: Rng, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const oneOf = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

const D = Q.showQ;
const lt = (a: Q.Q, b: Q.Q): boolean => Q.cmp(a, b) < 0;
const le = (a: Q.Q, b: Q.Q): boolean => Q.cmp(a, b) <= 0;
const is = (a: Q.Q, b: Q.Q): boolean => Q.cmp(a, b) === 0;
const w = (v: number): Q.Q => Q.q(v);
const HALF = Q.q(1, 2);

/** Wraps a check on the size of the answer, for answers that are numbers. */
const sized = (f: (v: Q.Q, text: string) => string | null) => (a: Answer): string | null => (a.value ? f(a.value, a.text) : null);

const arith = (op: '+' | '-' | '×' | '÷', ...xs: Lit[]): Problem => ({ t: 'arith', op, xs });
const tenth = (r: Rng, lo: number, hi: number): Lit => {
  const v = between(r, lo, hi);
  return dec(`${Math.floor(v / 10)}.${v % 10 || 5}`);
};
const proper = (r: Rng, max = 8): Lit => {
  const d = between(r, 2, max);
  return frac(between(r, 1, d - 1), d);
};
const plural = (n: Q.Q, one: string, many: string): string => (is(n, w(1)) ? one : many);
/** "1 meter", "0.5 meters" */
const of = (l: Lit, unit: string): string => `${show(l)} ${plural(value(l), unit, `${unit}s`)}`;
const degrees = (v: number): string => `${v} ${Math.abs(v) === 1 ? 'degree' : 'degrees'}`;
const COUNT = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
/** 9/4 as "2 1/4" */
const inWords = (v: Q.Q): string => {
  const whole = Math.floor(v.n / v.d);
  return v.d === 1 ? `${v.n}` : whole ? `${whole} ${v.n - whole * v.d}/${v.d}` : `${v.n}/${v.d}`;
};
const count = (n: number): string => COUNT[n] ?? String(n);
const Count = (n: number): string => count(n).charAt(0).toUpperCase() + count(n).slice(1);

const n = (v: number): Expr => ({ e: 'num', lit: int(v) });
const bin = (op: '+' | '-' | '×' | '÷' | '^', l: Expr, r: Expr): Expr => ({ e: 'bin', op, l, r });

/** The value of "x² + 6x + 9" when x is `x`. */
function plug(text: string, x: number): number | null {
  let total = 0;
  const terms = text.replace(/\s+/g, '').match(/[+-]?[^+-]+/g);
  if (!terms) return null;
  for (const t of terms) {
    const m = /^([+-]?)(\d*)(x?)(²?)$/.exec(t);
    if (!m || (!m[2] && !m[3])) return null;
    total += (m[1] === '-' ? -1 : 1) * Number(m[2] || 1) * (m[3] ? (m[4] ? x * x : x) : 1);
  }
  return total;
}

type Maker = (r: Rng) => Scene | null;

const SCENES: Record<string, Maker> = {
  '+:int': (r) => {
    const [a, b] = [between(r, 12, 69), between(r, 5, 39)];
    const top = Math.max(a, b);
    return {
      problem: arith('+', int(a), int(b)),
      ask: `There are ${a} people on a train. ${b} more get on and nobody gets off. How many people are on it now?`,
      doubt: sized((v) => (lt(v, w(a)) ? `There were ${a} people on it before anyone got on.` : lt(w(2 * top), v) ? `Even two lots of ${top} is only ${2 * top}.` : is(v, w(a + b)) ? null : `Going from ${a} to ${D(v)} means ${D(Q.sub(v, w(a)))} got on. It was ${b}.`)),
    };
  },
  '-:int': (r) => {
    const a = oneOf(r, [between(r, 21, 98), between(r, 101, 305)]);
    const b = between(r, 11, Math.min(a - 1, 199));
    return {
      problem: arith('-', int(a), int(b)),
      ask: `You have $${a} and spend $${b}. How much is left?`,
      doubt: sized((v, t) => (lt(w(a), v) ? `That is more than you had to begin with.` : is(Q.add(v, w(b)), w(a)) ? null : `$${t} left and $${b} spent makes $${D(Q.add(v, w(b)))}. You had $${a}.`)),
    };
  },
  '×:int': (r) => {
    const [a, b] = [between(r, 11, 34), between(r, 11, 29)];
    if (a % 10 === 0 || b % 10 === 0) return null;
    const lo = Math.floor(a / 10) * 10;
    return {
      problem: arith('×', int(a), int(b)),
      ask: `A hall has ${a} rows of ${b} chairs. How many chairs is that?`,
      doubt: sized((v) => (lt(v, w(lo * b)) ? `${lo} rows of ${b} is ${lo * b} chairs already.` : lt(w((lo + 10) * b), v) ? `Even ${lo + 10} rows of ${b} is only ${(lo + 10) * b}.` : null)),
    };
  },
  '÷:int': (r) => {
    const [b, q] = [between(r, 2, 9), between(r, 11, 130)];
    return {
      problem: arith('÷', int(b * q), int(b)),
      ask: `You pack ${b * q} cookies into boxes of ${b}. How many boxes do you fill?`,
      doubt: sized((v, t) => (is(v, w(q)) ? null : `${t} boxes of ${b} hold ${D(Q.mul(v, w(b)))} cookies. You have ${b * q}.`)),
    };
  },
  '+:neg': (r) => {
    const [a, b] = [-between(r, 2, 9), oneOf(r, [1, -1]) * between(r, 2, 9)];
    if (Math.abs(a) === Math.abs(b)) return null;
    const up = b > 0;
    return {
      problem: arith('+', int(a), int(b)),
      ask: `It is ${show(int(a))} degrees outside. Then it gets ${degrees(Math.abs(b))} ${up ? 'warmer' : 'colder'}. What is the temperature now?`,
      doubt: sized((v, t) => (up && lt(v, w(a)) ? `It got warmer, but ${t} is colder than ${a}.` : !up && lt(w(a), v) ? `It got colder, but ${t} is warmer than ${a}.` : null)),
    };
  },
  '-:neg': (r) => {
    const a = oneOf(r, [between(r, 2, 8), -between(r, 2, 8)]);
    if (r() < 0.35) {
      const [hot, cold] = [between(r, 2, 9), between(r, 2, 9)];
      if (hot === cold) return null;
      return {
        problem: arith('-', int(hot), int(-cold)),
        ask: `It is ${hot} degrees in New York and -${cold} degrees in Chicago. How many degrees warmer is New York?`,
        doubt: sized((v) => (lt(v, w(cold)) || lt(v, w(hot)) ? `It is ${cold} degrees just to get from -${cold} up to 0, and New York is warmer than 0.` : null)),
      };
    }
    const b = a > 0 ? between(r, a + 1, a + 9) : between(r, 2, 8);
    if (a === -b) return null;
    return {
      problem: arith('-', int(a), int(b)),
      ask: `It is ${a} degrees outside. The temperature drops by ${b} degrees. What is it now?`,
      doubt: sized((v, t) => (lt(w(a), v) ? `It got colder, but ${t} is warmer than ${a}.` : a > 0 && lt(w(0), v) ? `A drop of ${a} is enough to reach 0, and there is more to go.` : null)),
    };
  },
  '×:neg': (r) => {
    const [a, b] = [between(r, 2, 9), between(r, 2, 6)];
    return {
      problem: arith('×', int(-a), int(b)),
      ask: `A diver goes down ${a} meters, ${b} times in a row. Where is she compared with the surface, if below the surface is negative?`,
      doubt: sized((v) => (lt(w(0), v) ? 'She only ever went down, so she can’t be above the surface.' : null)),
    };
  },
  '+:dec': (r) => {
    if (r() < 0.4) {
      const [a, b] = [int(between(r, 2, 6)), oneOf(r, [tenth(r, 1, 9), dec(`0.${between(r, 11, 98)}`)])];
      return {
        problem: arith('+', a, b),
        ask: `A table is ${of(a, 'meter')} long. You push a box that is ${of(b, 'meter')} long against the end. How long are they together, in meters?`,
        doubt: sized((v) => (lt(v, value(a)) ? `The table is ${of(a, 'meter')} long all by itself.` : null)),
      };
    }
    const tall = r() < 0.5;
    const [a, b] = tall ? [tenth(r, 12, 18), tenth(r, 12, 18)] : [tenth(r, 2, 9), tenth(r, 2, 9)];
    const top = lt(value(a), value(b)) ? b : a;
    const twice = Q.mul(w(2), value(top));
    return {
      problem: arith('+', a, b),
      ask: tall
        ? `Ana is ${show(a)} meters tall and Ben is ${show(b)} meters tall. They lie down head to toe. How long is the line they make, in meters?`
        : `One ribbon is ${show(a)} meters long and another is ${show(b)} meters long. You lay them end to end. How long is that, in meters?`,
      doubt: sized((v) => {
        if (lt(v, value(top))) return tall ? `That is shorter than ${top === a ? 'Ana' : 'Ben'} alone.` : `The ${show(top)} meter ribbon is longer than that by itself.`;
        return lt(twice, v) ? `Even two of the longer one would only make ${D(twice)}.` : null;
      }),
    };
  },
  '-:dec': (r) => {
    const a = oneOf(r, [int(between(r, 2, 8)), tenth(r, 21, 79), dec(`${between(r, 1, 7)}.${between(r, 1, 9)}${between(r, 1, 9)}`)]);
    const b = oneOf(r, [tenth(r, 1, 9), tenth(r, 11, 19), int(1)]);
    if (a.k === 'int' && b.k === 'int') return null;
    return {
      problem: arith('-', a, b),
      ask: `You have ${of(a, 'meter')} of ribbon and cut off ${of(b, 'meter')}. How much is left, in meters?`,
      doubt: sized((v, t) => (lt(value(a), v) ? 'That is more ribbon than you started with.' : is(Q.add(v, value(b)), value(a)) ? null : `${t} left and ${show(b)} cut off makes ${D(Q.add(v, value(b)))}. You had ${show(a)}.`)),
    };
  },
  '×:dec': (r) => {
    const pickOne = r();
    if (pickOne < 0.35) {
      const [a, b] = [between(r, 2, 9), between(r, 5, 9)];
      return {
        problem: arith('×', int(a), dec(`0.${b}`)),
        ask: `Ribbon costs $${a} a meter. You buy 0.${b} of a meter. How many dollars is that?`,
        doubt: sized((v) => (lt(w(a), v) || is(v, w(a)) ? `A whole meter only costs $${a}.` : lt(v, Q.q(a, 2)) ? `Half a meter would cost $${D(Q.q(a, 2))}, and you bought ${b === 5 ? 'half a meter' : 'more than half'}.` : null)),
      };
    }
    if (pickOne < 0.65) {
      const [a, b] = [between(r, 2, 9), between(r, 2, 9)];
      return {
        problem: arith('×', dec(`0.${a}`), dec(`0.${b}`)),
        ask: `A ribbon is 0.${b} meters long. You use 0.${a} of it. How many meters do you use?`,
        doubt: sized((v) => (lt(Q.q(b, 10), v) ? 'That is longer than the whole ribbon.' : null)),
      };
    }
    const [k, each] = [oneOf(r, [2, 3, 4, 5, 10, 10]), tenth(r, 11, 49)];
    const up = Math.ceil(Q.toNumber(value(each)));
    return {
      problem: arith('×', each, int(k)),
      ask: `A brick is ${show(each)} inches tall. You stack ${k} of them. How many inches tall is the stack?`,
      doubt: sized((v) => (le(v, value(each)) ? `One brick is already ${show(each)} inches tall.` : lt(w(up * k), v) ? `Even ${k} bricks that were ${up} inches tall would only reach ${up * k}.` : lt(v, w((up - 1) * k)) ? `${Count(k)} bricks that were only ${up - 1} ${up === 2 ? 'inch' : 'inches'} tall would reach ${(up - 1) * k}.` : null)),
    };
  },
  '÷:dec': (r) => {
    const [d, cups] = [between(r, 2, 6), between(r, 2, 6) * 10];
    if ((d * cups) % 10) return null;
    const total = (d * cups) / 10;
    if (total < 2 || total % d) return null;
    return {
      problem: arith('÷', int(total), dec(`0.${d}`)),
      ask: `You pour ${total} liters of juice into cups that hold 0.${d} liters each. How many cups can you fill?`,
      doubt: sized((v, t) => (is(Q.mul(v, Q.q(d, 10)), w(total)) ? null : `${t} ${plural(v, 'cup holds', 'cups hold')} ${D(Q.mul(v, Q.q(d, 10)))} liters. You have ${total}.`)),
    };
  },
  '+:frac': (r) => {
    const [a, b] = [proper(r), proper(r)];
    const [x, y] = [value(a), value(b)];
    if (lt(w(1), Q.add(x, y)) || is(x, y)) return null;
    const top = lt(x, y) ? b : a;
    return {
      problem: arith('+', a, b),
      ask: `You eat ${show(a)} of a pizza. Later you eat another ${show(b)} of it. How much of the pizza have you eaten?`,
      doubt: sized((v) => (lt(v, value(top)) ? `That is less than the ${show(top)} you ate in one go.` : is(v, value(top)) ? `That is the same as ${show(top)}. What happened to the other ${show(top === a ? b : a)}?` : lt(w(1), v) ? 'That is more than one whole pizza.' : null)),
    };
  },
  '-:frac': (r) => {
    const [a, b] = [proper(r), proper(r)];
    if (le(value(a), value(b))) return null;
    return {
      problem: arith('-', a, b),
      ask: `A jug is ${show(a)} full. You pour out ${show(b)} of a jug. How full is it now?`,
      doubt: sized((v) => (lt(w(1), v) ? 'That is more than a full jug.' : le(value(a), v) ? `It was ${show(a)} full before you poured any out.` : null)),
    };
  },
  '-:mixed': (r) => {
    const d = between(r, 3, 8);
    const [a, b] = [mixed(between(r, 3, 9), between(r, 1, d - 1), d), mixed(between(r, 1, 2), between(r, 1, d - 1), d)];
    if (a.k !== 'mixed' || b.k !== 'mixed' || a.n === b.n) return null;
    return {
      problem: arith('-', a, b),
      ask: `A board is ${show(a)} feet long. You saw off ${show(b)} feet. How long is the piece that is left, in feet?`,
      doubt: sized((v, t) => (is(Q.add(v, value(b)), value(a)) ? null : `${t} left and ${show(b)} sawn off makes ${inWords(Q.add(v, value(b)))}. The board was ${show(a)}.`)),
    };
  },
  '×:mixed': (r) => {
    const [a, b] = [mixed(between(r, 2, 4), 1, 2), mixed(between(r, 2, 4), 1, oneOf(r, [2, 4]))];
    if (a.k !== 'mixed') return null;
    const least = Q.mul(w(a.w), value(b));
    return {
      problem: arith('×', a, b),
      ask: `A rug is ${show(a)} feet by ${show(b)} feet. How many square feet does it cover?`,
      doubt: sized((v) => (lt(v, least) ? `A smaller rug, ${a.w} feet by ${show(b)}, would already cover ${inWords(least)}.` : null)),
    };
  },
  '×:frac': (r) => {
    const [a, b] = [proper(r, 6), proper(r, 6)];
    return {
      problem: arith('×', a, b),
      ask: `There is ${show(b)} of a pizza left. You eat ${show(a)} of what is left. How much of a whole pizza did you eat?`,
      doubt: sized((v) => (lt(w(1), v) ? 'That is more than a whole pizza.' : le(value(b), v) ? `There was only ${show(b)} of a pizza there.` : null)),
    };
  },
  '×:fracint': (r) => {
    const [a, k] = [proper(r, 6), between(r, 2, 6)];
    return {
      problem: arith('×', a, int(k)),
      ask: `${Count(k)} friends each eat ${show(a)} of a pizza. How much pizza is that altogether?`,
      doubt: sized((v) => (is(v, value(a)) ? 'That is how much one friend ate.' : lt(v, value(a)) ? `One friend ate ${show(a)}, and that is less.` : null)),
    };
  },
  '÷:frac': (r) => {
    const [a, b] = [proper(r, 6), proper(r, 8)];
    if (lt(value(a), Q.mul(w(2), value(b)))) return null;
    return {
      problem: arith('÷', a, b),
      ask: `You have ${show(a)} of a pizza. A serving is ${show(b)} of a pizza. How many servings do you have?`,
      doubt: sized((v) => (lt(v, w(2)) ? `Two servings of ${show(b)} make ${D(Q.mul(w(2), value(b)))}, and you have at least that much.` : is(Q.mul(v, value(b)), value(a)) ? null : `${D(v)} servings of ${show(b)} make ${D(Q.mul(v, value(b)))} of a pizza. You have ${show(a)}.`)),
    };
  },
  '÷:fracint': (r) => {
    const [a, k] = [proper(r, 4), between(r, 2, 6)];
    return {
      problem: arith('÷', a, int(k)),
      ask: `${Count(k)} people share ${show(a)} of a pizza equally. How much of a pizza does each one get?`,
      doubt: sized((v) => (lt(value(a), v) ? `There was only ${show(a)} of a pizza to share.` : is(Q.mul(v, w(k)), value(a)) ? null : `${Count(k)} people with that much each would need ${D(Q.mul(v, w(k)))} of a pizza. There was only ${show(a)}.`)),
    };
  },
  expr: (r) => {
    const [a, b, c] = [between(r, 2, 6), between(r, 2, 5), between(r, 2, 6)];
    if (a === b || b === c || a === c) return null;
    switch (between(r, 0, 5)) {
      case 0:
        return {
          problem: { t: 'expr', e: bin('+', n(a), bin('×', n(b), n(c))) },
          ask: `You buy a card for $${a} and ${count(b)} pens at $${c} each. How many dollars is that?`,
          doubt: sized((v) => (is(v, w(a + b * c)) ? null : `The pens cost $${b * c} and the card costs $${a}. ${lt(w(a + b * c), v) ? 'What was the rest for?' : 'That is not enough.'}`)),
        };
      case 1: {
        const had = b * c + between(r, 1, 9);
        return {
          problem: { t: 'expr', e: bin('-', n(had), bin('×', n(b), n(c))) },
          ask: `You have $${had} and buy ${count(b)} pens at $${c} each. How many dollars are left?`,
          doubt: sized((v) => (lt(w(had), v) ? 'That is more than you had to begin with.' : is(v, w(had - b * c)) ? null : `The pens cost $${b * c}.`)),
        };
      }
      case 2: {
        const on = a + b + c + 2;
        return {
          problem: { t: 'expr', e: bin('+', bin('-', n(on), n(a)), n(b)) },
          ask: `There are ${on} people on a bus. ${Count(a)} get off, then ${count(b)} get on. How many are on it now?`,
          doubt: sized((v) => (lt(v, w(on - a)) ? `There were ${on - a} left after ${count(a)} got off, and then more people got on.` : null)),
        };
      }
      case 3: {
        const paid = b * between(r, 3, 8);
        const want = b + between(r, 1, 3);
        return {
          problem: { t: 'expr', e: bin('×', bin('÷', n(paid), n(b)), n(want)) },
          ask: `${Count(b)} tickets cost $${paid}. How many dollars would ${count(want)} tickets cost?`,
          doubt: sized((v) => (lt(v, w(paid)) ? `${Count(b)} tickets already cost $${paid}.` : null)),
        };
      }
      case 4:
        return {
          problem: { t: 'expr', e: bin('×', n(b), { e: 'group', x: bin('+', n(a), n(c)) }) },
          ask: `${Count(b)} bags each hold ${a} apples and ${c} oranges. How many pieces of fruit is that?`,
          doubt: sized((v) => (is(v, w(b * (a + c))) ? null : `There are ${b * a} apples and ${b * c} oranges. That is not ${D(v)}.`)),
        };
      default:
        return {
          problem: { t: 'expr', e: bin('×', n(b), bin('^', n(c), n(2))) },
          ask: `${Count(b)} square rugs are each ${c} feet by ${c} feet. How many square feet do they cover altogether?`,
          doubt: sized((v) => (is(v, w(b * c * c)) ? null : `One rug covers ${c * c} square feet, and there are ${count(b)}.`)),
        };
    }
  },
  'compare:dec': (r) => {
    const whole = r() < 0.2;
    const a = whole ? int(between(r, 1, 6)) : dec(`0.${between(r, 1, 9)}`);
    const b = whole ? dec(`${show(a)}.${between(r, 1, 9)}`) : dec(`0.${between(r, 1, 9)}${between(r, 1, 9)}`);
    const xs = r() < 0.5 ? [a, b] : [b, a];
    const cm = (l: Lit): string => D(Q.mul(value(l), w(100)));
    const problem: Problem = { t: 'compare', want: 'largest', xs };
    return {
      problem,
      ask: `One ribbon is ${of(xs[0]!, 'meter')} long. Another is ${of(xs[1]!, 'meter')} long. Which is longer?`,
      doubt: (x) => (same(x, solve(problem)) ? null : `Measure them. ${of(xs[0]!, 'meter')} is ${cm(xs[0]!)} centimeters and ${of(xs[1]!, 'meter')} is ${cm(xs[1]!)}.`),
    };
  },
  'compare:frac': (r) => {
    const xs = [proper(r), proper(r)] as [Lit, Lit];
    const [a, b] = xs.map((x) => asFrac(x)!) as [{ n: number; d: number }, { n: number; d: number }];
    if (is(value(xs[0]), value(xs[1]))) return null;
    const m = Q.lcm(a.d, b.d);
    const problem: Problem = { t: 'compare', want: 'largest', xs };
    return {
      problem,
      ask: `Would you get more pizza from ${show(xs[0])} of a pizza or ${show(xs[1])} of the same size pizza?`,
      doubt: (x) =>
        same(x, solve(problem))
          ? null
          : a.n === 1 && b.n === 1
            ? `Cut one pizza into ${Math.min(a.d, b.d)} and the other into ${Math.max(a.d, b.d)}. Which slices are bigger?`
            : `Cut both into ${m} equal slices. ${show(xs[0])} is ${(a.n * m) / a.d} slices and ${show(xs[1])} is ${(b.n * m) / b.d}.`,
    };
  },
  'compare:neg': (r) => {
    const [a, b] = [-between(r, 1, 12), -between(r, 1, 12)];
    if (a === b) return null;
    const problem: Problem = { t: 'compare', want: 'largest', xs: [int(a), int(b)] };
    return {
      problem,
      ask: `One day it is ${degrees(a)}. The next day it is ${degrees(b)}. Which day is warmer?`,
      doubt: (x) => (same(x, solve(problem)) ? null : `${Math.min(a, b)} is further below zero, so that is the colder day.`),
    };
  },
  power: (r) => {
    const b = between(r, 3, 9);
    if (r() < 0.6) {
      return {
        problem: { t: 'power', base: b, exp: 2 },
        ask: `A square floor is ${b} feet by ${b} feet. How many 1-foot square tiles cover it?`,
        doubt: sized((v) => (is(v, w(b * b)) ? null : `One row takes ${b} tiles, and there are ${b} rows.`)),
      };
    }
    const c = between(r, 2, 4);
    return {
      problem: { t: 'power', base: c, exp: 3 },
      ask: `A cube is ${count(c)} blocks wide, ${count(c)} deep and ${count(c)} tall. How many blocks is that?`,
      doubt: sized((v) => (is(v, w(c ** 3)) ? null : `Each layer has ${c * c} blocks, and there are ${count(c)} layers.`)),
    };
  },
  percentOf: (r) => {
    const [p, of] = [oneOf(r, [5, 15, 20, 25, 30, 40, 50, 60, 75]), between(r, 2, 12) * 10];
    return {
      problem: { t: 'percentOf', p, of },
      ask: `A coat costs $${of}. It is ${p}% off. How many dollars do you save?`,
      doubt: sized((v) =>
        lt(w(of), v) ? 'You can’t save more than the coat costs.'
        : p > 10 && lt(v, Q.q(of, 10)) ? `10% off already saves $${of / 10}.`
        : p === 50 && !is(v, Q.q(of, 2)) ? `50% is half, and half of $${of} is $${of / 2}.`
        : p < 50 && le(Q.q(of, 2), v) ? `Half price would save $${of / 2}, and ${p}% off is less than half.`
        : p < 10 && le(Q.q(of, 10), v) ? `10% off only saves $${of / 10}.`
        : p > 50 && le(v, Q.q(of, 2)) ? `Half price would save $${of / 2}, and ${p}% is more than half.`
        : null),
    };
  },
  'percentChange:down': (r) => {
    const [p, of] = [oneOf(r, [10, 20, 25, 30, 40]), between(r, 2, 12) * 10];
    return {
      problem: { t: 'percentChange', dir: 'down', p, of },
      ask: `A $${of} coat is ${p}% off. How many dollars do you pay?`,
      doubt: sized((v) => (le(v, w(0)) ? 'The store would be giving it away.' : lt(v, Q.q(of, 2)) ? `Half price would be $${of / 2}, and ${p}% off is not as good as half price.` : le(w(of), v) ? 'It was supposed to get cheaper.' : null)),
    };
  },
  'percentChange:up': (r) => {
    const [p, of] = [oneOf(r, [10, 20, 25, 30, 50]), between(r, 2, 12) * 10];
    return {
      problem: { t: 'percentChange', dir: 'up', p, of },
      ask: `A $${of} ticket goes up in price by ${p}%. How many dollars is it now?`,
      doubt: sized((v) => (lt(v, w(of)) ? `The price went up, so it can’t be less than $${of}.` : le(w(2 * of), v) ? `Going up by 100% would double it to $${2 * of}. This was only ${p}%.` : null)),
    };
  },
  fracOf: (r) => {
    const d = between(r, 3, 6);
    const [k, top] = [between(r, 2, 9), between(r, 2, d - 1)];
    const of = d * k;
    return {
      problem: { t: 'fracOf', n: top, d, of },
      ask: `There are ${of} people in a room and ${top}/${d} of them are children. How many children is that?`,
      doubt: sized((v) =>
        lt(w(of), v) ? `There are only ${of} people there.`
        : 2 * top > d && le(v, Q.q(of, 2)) ? `${top}/${d} is more than half, and half of ${of} is ${D(Q.q(of, 2))}.`
        : 2 * top < d && le(Q.q(of, 2), v) ? `${top}/${d} is less than half, and half of ${of} is ${D(Q.q(of, 2))}.`
        : null),
    };
  },
  'solve:x+a': (r) => {
    const [x, a] = [between(r, 2, 12), between(r, 2, 12)];
    return {
      problem: { t: 'solve', letter: 'x', eq: { form: 'x+a', a, b: x + a } },
      ask: `You had some money. Then you were given $${a}, and now you have $${x + a}. How much did you have at first?`,
      doubt: sized((v, t) => (lt(w(x + a), v) ? 'You were given money, so you must have had less before.' : is(v, w(x)) ? null : `$${t} and $${a} makes $${D(Q.add(v, w(a)))}, not $${x + a}.`)),
    };
  },
  'solve:x-a': (r) => {
    const [x, a] = [between(r, 2, 12), between(r, 2, 12)];
    return {
      problem: { t: 'solve', letter: 'x', eq: { form: 'x-a', a, b: x } },
      ask: `You spent $${a} and have $${x} left. How much did you have at first?`,
      doubt: sized((v, t) => (lt(v, w(a)) ? `You couldn’t have spent $${a}.` : is(v, w(x + a)) ? null : `$${t} take away $${a} is $${D(Q.sub(v, w(a)))}, not $${x}.`)),
    };
  },
  'solve:ax': (r) => {
    const [x, a] = [between(r, 2, 12), between(r, 2, 6)];
    if ((a * x) % 10 === 0) return null;
    return {
      problem: { t: 'solve', letter: 'x', eq: { form: 'ax', a, b: a * x } },
      ask: `${Count(a)} tickets cost $${a * x} altogether. How many dollars is one ticket?`,
      doubt: sized((v, t) => (is(v, w(x)) ? null : `${Count(a)} tickets at $${t} would cost $${D(Q.mul(v, w(a)))}, not $${a * x}.`)),
    };
  },
  'solve:x/a': (r) => {
    const [x, a] = [between(r, 2, 9), between(r, 2, 6)];
    return {
      problem: { t: 'solve', letter: 'x', eq: { form: 'x/a', a, b: x } },
      ask: `${Count(a)} friends share a bag of candy equally and get ${x} pieces each. How many pieces were in the bag?`,
      doubt: sized((v, t) => (is(v, w(a * x)) ? null : `${t} pieces shared by ${count(a)} is not ${x} each.`)),
    };
  },
  'solve:ax+b': (r) => {
    const [x, a, b] = [between(r, 2, 9), between(r, 2, 4), between(r, 2, 9)];
    return {
      problem: { t: 'solve', letter: 'x', eq: { form: 'ax+b', a, b, c: a * x + b } },
      ask: `${Count(a)} tickets and a $${b} snack cost $${a * x + b} altogether. How many dollars is one ticket?`,
      doubt: sized((v, t) => (is(v, w(x)) ? null : `${Count(a)} tickets at $${t} is $${D(Q.mul(v, w(a)))}, plus $${b} makes $${D(Q.add(Q.mul(v, w(a)), w(b)))}. You paid $${a * x + b}.`)),
    };
  },
  balance: (r) => {
    const [a, b] = [between(r, 3, 9), between(r, 3, 9)];
    const c = between(r, 2, a + b - 2);
    if (a === b || a === c || b === c) return null;
    return {
      problem: { t: 'balance', a, b, c },
      ask: `Ana has ${a} red marbles and ${b} blue ones. Ben has the same number of marbles as Ana. ${c} of Ben’s are red. How many are blue?`,
      doubt: sized((v, t) => (is(v, w(a + b - c)) ? null : `${t} blue and ${c} red makes ${D(Q.add(v, w(c)))}. Ana has ${a + b}.`)),
    };
  },
  proportion: (r) => {
    const [d, c, k] = [between(r, 2, 6), between(r, 1, 6), between(r, 2, 4)];
    return {
      problem: { t: 'proportion', b: d * k, c, d },
      ask: `${c} ${c === 1 ? 'cup' : 'cups'} of rice feeds ${d} people. How many cups feed ${d * k} people?`,
      doubt: sized((v) => (is(v, w(c * k)) ? null : `${d * k} people is ${k === 2 ? 'twice' : `${count(k)} times`} as many, so they need ${k === 2 ? 'twice' : `${count(k)} times`} as much rice.`)),
    };
  },
  'expand:square': (r) => {
    const b = between(r, 2, 6);
    const whole = (1 + b) ** 2;
    return {
      problem: { t: 'expand', form: 'square', b },
      ask: `Pick a number for x and try it. If x is 1, what is (x + ${b})²? Does your answer give the same?`,
      doubt: (a) => { const v = plug(a.text, 1); return v === null || v === whole ? null : `When x is 1, (1 + ${b})² is ${whole}. Your answer makes ${v}.`; },
    };
  },
  'expand:bracket': (r) => {
    const [a, b] = [between(r, 2, 5), between(r, 2, 6)];
    return {
      problem: { t: 'expand', form: 'bracket', a, b },
      ask: `${Count(a)} bags each hold x apples and ${b} oranges. How much fruit is there? Check it with 1 apple in each bag.`,
      doubt: (t) => { const v = plug(t.text, 1); return v === null || v === a * (1 + b) ? null : `With 1 apple each, ${count(a)} bags of ${1 + b} is ${a * (1 + b)}. Your answer makes ${v}.`; },
    };
  },
  collect: (r) => {
    const [a, b] = [between(r, 2, 6), between(r, 2, 6)];
    return {
      problem: { t: 'collect', a, b, c: 0 },
      ask: `Tickets cost x dollars. You buy ${count(a)} tickets and a $${b} snack. Write what you pay, then check it with $10 tickets.`,
      doubt: (t) => { const v = plug(t.text, 10); return v === null || v === 10 * a + b ? null : `With $10 tickets you pay $${10 * a + b}. Your answer makes $${v}.`; },
    };
  },
  'rect:area': (r) => {
    const [x, y] = [between(r, 3, 10), between(r, 2, 9)];
    if (x === y) return null;
    return {
      problem: { t: 'rect', want: 'area', w: x, h: y },
      ask: `A floor is ${x} feet by ${y} feet. How many 1-foot square tiles cover it?`,
      doubt: sized((v) => (is(v, w(x * y)) ? null : `One row takes ${x} tiles, and there are ${count(y)} rows.`)),
    };
  },
  'rect:perimeter': (r) => {
    const [x, y] = [between(r, 3, 10), between(r, 2, 9)];
    if (x === y) return null;
    const long = Math.max(x, y);
    return {
      problem: { t: 'rect', want: 'perimeter', w: x, h: y },
      ask: `A room is ${x} feet by ${y} feet. You walk all the way around the edge, back to where you started. How many feet do you walk?`,
      doubt: sized((v) => (lt(v, w(2 * long)) ? `The two long walls are ${2 * long} feet by themselves.` : lt(w(4 * long), v) ? `Even a square room ${long} feet on every side is only ${4 * long} feet around.` : null)),
    };
  },
  'stat:mean': (r) => {
    const xs = [between(r, 1, 6), between(r, 1, 9), between(r, 6, 15)];
    const total = xs.reduce((a, b) => a + b, 0);
    if (total % 3 || new Set(xs).size < 3) return null;
    return {
      problem: { t: 'stat', want: 'mean', xs },
      ask: `Three friends have $${xs[0]}, $${xs[1]} and $${xs[2]}. They put it all together and share it out equally. How many dollars does each one get?`,
      doubt: sized((v, t) => (is(v, Q.q(total, 3)) ? null : `Three people with $${t} each is $${D(Q.mul(v, w(3)))}. There was $${total} to share.`)),
    };
  },
  'stat:median': (r) => {
    const xs = Array.from({ length: 5 }, () => between(r, 2, 15));
    if (new Set(xs).size < 5) return null;
    const s = [...xs].sort((a, b) => a - b);
    return {
      problem: { t: 'stat', want: 'median', xs },
      ask: `Five children are ${xs.slice(0, 4).join(', ')} and ${xs[4]} years old. They line up from youngest to oldest. How old is the one in the middle?`,
      doubt: sized((v, t) => (is(v, w(s[4]!)) ? `The ${t}-year-old is the oldest, so they are at the end of the line.` : is(v, w(s[0]!)) ? `The ${t}-year-old is the youngest, so they are at the front of the line.` : null)),
    };
  },
  'stat:range': (r) => {
    const xs = Array.from({ length: 4 }, () => between(r, 2, 20));
    if (new Set(xs).size < 4) return null;
    const [lo, hi] = [Math.min(...xs), Math.max(...xs)];
    return {
      problem: { t: 'stat', want: 'range', xs },
      ask: `Four children are ${xs.slice(0, 3).join(', ')} and ${xs[3]} years old. How many years are there between the youngest and the oldest?`,
      doubt: sized((v) => (is(v, w(hi - lo)) ? null : lt(v, w(0)) ? 'There can’t be fewer than zero years between them.' : `The youngest is ${lo}. Count up from there to ${hi}.`)),
    };
  },
  toDecimal: (r) => {
    const d = oneOf(r, [2, 4, 5, 10, 10, 100]);
    const top = between(r, 1, d === 100 ? 9 : d - 1);
    const v0 = Q.q(top, d);
    return {
      problem: { t: 'toDecimal', n: top, d },
      ask: `A ribbon is 1 meter long. You cut off ${top}/${d} of it. How long is your piece, in meters, written as a decimal?`,
      doubt: sized((v) =>
        lt(w(1), v) ? 'That is longer than the ribbon you cut it from.'
        : lt(v0, HALF) && le(HALF, v) ? `${top}/${d} is less than half a meter, and ${D(v)} is ${is(v, HALF) ? 'exactly half' : 'more than half'}.`
        : le(HALF, v0) && lt(v, HALF) ? `${top}/${d} is ${is(v0, HALF) ? 'half a meter' : 'more than half a meter'}, and ${D(v)} is less than half.`
        : null),
    };
  },
  simplify: (r) => {
    const [k, d] = [between(r, 2, 13), between(r, 2, 9)];
    const top = k * between(r, 1, d - 1);
    const all = k * d;
    if (top > 99 || all > 99) return null;
    return {
      problem: { t: 'simplify', n: top, d: all },
      ask: `There are ${all} students and ${top} of them walk to school. What fraction is that, as simply as you can?`,
      doubt: (a) => {
        const m = /^(\d+)\/(\d+)$/.exec(a.text);
        if (!m) return null;
        const v = Q.q(Number(m[1]), Number(m[2]));
        const got = Q.toNumber(Q.mul(v, w(all)));
        return is(v, Q.q(top, all)) ? null : `${a.text} of ${all} students is ${Number.isInteger(got) ? '' : 'about '}${Math.round(got)}, not ${top}.`;
      },
    };
  },
};

export const SCENE_KINDS: readonly string[] = Object.keys(SCENES);

/** A run of random situations of one kind. */
export function scenes(kind: string, tries: number, seed = 3): Scene[] {
  const r = rng(seed);
  return Array.from({ length: tries }, () => SCENES[kind]!(r)).filter((s): s is Scene => s !== null);
}

const bulk = (p: Problem): number => {
  const ds = prompt(p).replace(/\D/g, '');
  return ds.length * 10 + [...ds].reduce((a, d) => a + Number(d), 0) / 10;
};

/**
 * The plainest situation, among the given kinds of question, in which this
 * rule gives an answer that can't be right. Null when we have nothing good.
 */
export function clash(theory: Pick<Theory, 'answer'>, kinds: readonly string[], seed = 3): Clash | null {
  let best: { c: Clash; size: number } | null = null;
  for (const k of kinds) {
    if (!SCENES[k]) continue;
    for (const scene of scenes(k, 400, seed)) {
      const size = bulk(scene.problem);
      if (best && size >= best.size) continue;
      const says = theory.answer(scene.problem);
      if (!says || same(says, solve(scene.problem))) continue;
      const why = scene.doubt(says);
      if (why) best = { c: { scene, says, why }, size };
    }
  }
  return best?.c ?? null;
}
