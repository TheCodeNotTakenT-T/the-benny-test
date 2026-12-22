/** Makes questions: random ones of a given kind, and near neighbours of an existing one. */
import { type Lit, dec, frac, int, mixed, value } from './literal.ts';
import { type Expr, type Linear, type Op, type Problem, prompt, solvable, solve } from './problem.ts';
import * as Q from './rational.ts';

export type Rng = () => number;

/** mulberry32: small, fast, and the same everywhere for a given seed. */
export function rng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const between = (r: Rng, lo: number, hi: number): number => lo + Math.floor(r() * (hi - lo + 1));
const oneOf = <T>(r: Rng, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;

type NumKind = 'int' | 'neg' | 'dec' | 'frac' | 'fracint' | 'mixed';

function numKind(xs: readonly Lit[]): NumKind {
  if (xs.some((x) => x.k === 'mixed') && !xs.some((x) => x.k === 'int')) return 'mixed';
  if (xs.some((x) => x.k === 'frac' || x.k === 'mixed')) return xs.some((x) => x.k === 'int') ? 'fracint' : 'frac';
  if (xs.some((x) => x.k === 'dec')) return 'dec';
  return xs.some((x) => value(x).n < 0) ? 'neg' : 'int';
}

/** Questions of the same kind ask for the same skill. */
export function kindOf(p: Problem): string {
  switch (p.t) {
    case 'arith': {
      const k = numKind(p.xs);
      return `${p.op}:${k === 'int' && p.op === '-' && solve(p).value!.n < 0 ? 'neg' : k}`;
    }
    case 'expr':
      return `expr:${skeleton(p.e)}`;
    case 'compare':
      return `compare:${numKind(p.xs)}`;
    case 'percentChange':
      return `percentChange:${p.dir}`;
    case 'solve':
      return `solve:${p.eq.form}`;
    case 'expand':
      return `expand:${p.form}`;
    case 'rect':
      return `rect:${p.want}`;
    case 'stat':
      return `stat:${p.want}`;
    default:
      return p.t;
  }
}

function skeleton(e: Expr): string {
  if (e.e === 'num') return 'n';
  if (e.e === 'group') return `(${skeleton(e.x)})`;
  return `${skeleton(e.l)}${e.op}${skeleton(e.r)}`;
}

const PERCENTS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90];
const n = (v: number): Expr => ({ e: 'num', lit: int(v) });
const bin = (op: Op | '^', l: Expr, r: Expr): Expr => ({ e: 'bin', op, l, r });
const group = (x: Expr): Expr => ({ e: 'group', x });

function randomDec(r: Rng, places = between(r, 1, 2), whole = between(r, 0, 6)): Lit {
  let f = '';
  for (let i = 0; i < places; i++) f += String(i === places - 1 ? between(r, 1, 9) : between(r, 0, 9));
  return dec(`${whole}.${f}`);
}

function randomFrac(r: Rng, max = 9): Lit {
  const d = between(r, 2, max);
  return frac(between(r, 1, d - 1), d);
}

function randomMixed(r: Rng, lo: number, hi: number, max = 8): Lit {
  const f = randomFrac(r, max) as Extract<Lit, { k: 'frac' }>;
  return mixed(between(r, lo, hi), f.n, f.d);
}

function randomExpr(r: Rng): Expr {
  const [a, b, c] = [between(r, 2, 9), between(r, 2, 9), between(r, 2, 9)];
  switch (between(r, 0, 8)) {
    case 0: return bin('+', n(a), bin('×', n(b), n(c)));
    case 1: return bin('+', bin('×', n(a), n(b)), n(c));
    case 2: return bin('-', n(b * c + a), bin('×', n(b), n(c)));
    case 3: return bin('+', bin('-', n(a + b + c), n(b)), n(c));
    case 4: return bin('-', bin('+', n(a), n(b + c)), n(b));
    case 5: return bin('×', bin('÷', n(a * b), n(b)), n(c));
    case 6: return bin('×', n(a), group(bin('+', n(b), n(c))));
    case 7: return bin('×', n(between(r, 2, 5)), bin('^', n(between(r, 2, 5)), n(2)));
    default: return bin('+', n(a), bin('÷', n(b * c), n(c)));
  }
}

/** Every kind the generator can make, with a recipe for a random question. */
const RECIPES: Record<string, (r: Rng) => Problem> = {
  '+:int': (r) => ({ t: 'arith', op: '+', xs: [int(between(r, 12, 98)), int(between(r, 12, 98))] }),
  '-:int': (r) => {
    const three = r() < 0.35;
    const [lo, hi] = three ? [102, 899] : [21, 98];
    const a = between(r, lo, hi);
    return { t: 'arith', op: '-', xs: [int(a), int(between(r, 11, a - 1))] };
  },
  '×:int': (r) => ({ t: 'arith', op: '×', xs: [int(between(r, 11, 49)), int(between(r, 11, 39))] }),
  '÷:int': (r) => {
    const b = between(r, 2, 9);
    return { t: 'arith', op: '÷', xs: [int(b * between(r, 12, 320)), int(b)] };
  },
  '+:neg': (r) => ({ t: 'arith', op: '+', xs: [int(-between(r, 1, 12)), int(oneOf(r, [1, -1]) * between(r, 1, 12))] }),
  '-:neg': (r) => {
    const [a, b] = [between(r, 1, 12), between(r, 1, 12)];
    const [s, t] = oneOf(r, [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const);
    return { t: 'arith', op: '-', xs: [int(s * (s > 0 && t > 0 ? Math.min(a, b) : a)), int(t * (s > 0 && t > 0 ? Math.max(a, b) + 1 : b))] };
  },
  '×:neg': (r) => ({ t: 'arith', op: '×', xs: [int(-between(r, 2, 12)), int(oneOf(r, [1, -1]) * between(r, 2, 12))] }),
  '+:dec': (r) => ({ t: 'arith', op: '+', xs: r() < 0.25 ? [int(between(r, 2, 9)), randomDec(r)] : [randomDec(r), randomDec(r)] }),
  '-:dec': (r) => {
    const [a, b] = [randomDec(r), randomDec(r)];
    const [x, y] = Q.cmp(value(a), value(b)) >= 0 ? [a, b] : [b, a];
    return { t: 'arith', op: '-', xs: r() < 0.25 ? [int(between(r, 7, 12)), y] : [x, y] };
  },
  '×:dec': (r) => ({ t: 'arith', op: '×', xs: [r() < 0.5 ? int(between(r, 2, 12)) : randomDec(r, 1, 0), randomDec(r, 1, between(r, 0, 3))] }),
  '÷:dec': (r) => {
    const [k, d] = [between(r, 2, 9), between(r, 2, 9)];
    return { t: 'arith', op: '÷', xs: [r() < 0.5 ? int(k * d) : dec(`${Math.floor((k * d) / 10)}.${(k * d) % 10}`), dec(`0.${d}`)] };
  },
  '+:frac': (r) => ({ t: 'arith', op: '+', xs: [randomFrac(r), randomFrac(r)] }),
  '-:frac': (r) => {
    const [a, b] = [randomFrac(r), randomFrac(r)];
    return { t: 'arith', op: '-', xs: Q.cmp(value(a), value(b)) >= 0 ? [a, b] : [b, a] };
  },
  '-:mixed': (r) => {
    // Half the time the bottoms match, which is how these are first met.
    const [a, b] = [randomMixed(r, 3, 9), randomMixed(r, 1, 2)] as [Extract<Lit, { k: 'mixed' }>, Extract<Lit, { k: 'mixed' }>];
    return { t: 'arith', op: '-', xs: [a, r() < 0.5 ? { ...b, n: Math.max(1, b.n % a.d), d: a.d } : b] };
  },
  '×:mixed': (r) => ({ t: 'arith', op: '×', xs: [randomMixed(r, 1, 4, 5), randomMixed(r, 1, 4, 5)] }),
  '×:frac': (r) => ({ t: 'arith', op: '×', xs: [randomFrac(r), randomFrac(r)] }),
  '×:fracint': (r) => ({ t: 'arith', op: '×', xs: [randomFrac(r), int(between(r, 2, 9))] }),
  '÷:frac': (r) => ({ t: 'arith', op: '÷', xs: [randomFrac(r), randomFrac(r)] }),
  '÷:fracint': (r) => ({ t: 'arith', op: '÷', xs: [randomFrac(r), int(between(r, 2, 9))] }),
  expr: (r) => ({ t: 'expr', e: randomExpr(r) }),
  'compare:dec': (r) => ({ t: 'compare', want: 'largest', xs: [randomDec(r, between(r, 1, 3), 0), r() < 0.15 ? int(between(r, 0, 1)) : randomDec(r, between(r, 1, 3), 0)] }),
  'compare:frac': (r) => ({ t: 'compare', want: 'largest', xs: [randomFrac(r), randomFrac(r)] }),
  'compare:neg': (r) => ({ t: 'compare', want: 'largest', xs: [int(-between(r, 1, 12)), int(oneOf(r, [1, -1, -1]) * between(r, 1, 12))] }),
  power: (r) => ({ t: 'power', base: between(r, 2, 10), exp: between(r, 2, 4) }),
  percentOf: (r) => ({ t: 'percentOf', p: oneOf(r, PERCENTS), of: between(r, 2, 40) * 10 }),
  'percentChange:up': (r) => ({ t: 'percentChange', dir: 'up', p: oneOf(r, PERCENTS), of: between(r, 2, 40) * 10 }),
  'percentChange:down': (r) => ({ t: 'percentChange', dir: 'down', p: oneOf(r, PERCENTS), of: between(r, 2, 40) * 10 }),
  fracOf: (r) => {
    const d = between(r, 2, 10);
    return { t: 'fracOf', n: between(r, 1, d - 1), d, of: d * between(r, 2, 12) };
  },
  'solve:x+a': (r) => {
    const [x, a] = [between(r, 2, 15), between(r, 2, 15)];
    return { t: 'solve', letter: 'x', eq: { form: 'x+a', a, b: x + a } };
  },
  'solve:x-a': (r) => {
    const [x, a] = [between(r, 2, 15), between(r, 2, 15)];
    return { t: 'solve', letter: 'x', eq: { form: 'x-a', a, b: x } };
  },
  'solve:ax': (r) => {
    const [x, a] = [between(r, 2, 12), between(r, 2, 9)];
    return { t: 'solve', letter: 'x', eq: { form: 'ax', a, b: a * x } };
  },
  'solve:x/a': (r) => ({ t: 'solve', letter: 'x', eq: { form: 'x/a', a: between(r, 2, 9), b: between(r, 2, 12) } }),
  'solve:ax+b': (r) => {
    const [x, a, b] = [between(r, 2, 10), between(r, 2, 6), between(r, 1, 12)];
    return { t: 'solve', letter: 'x', eq: { form: 'ax+b', a, b, c: a * x + b } };
  },
  balance: (r) => {
    const [a, b] = [between(r, 3, 15), between(r, 3, 15)];
    return { t: 'balance', a, b, c: between(r, 2, a + b - 1) };
  },
  proportion: (r) => {
    const [u, v, k] = [between(r, 1, 7), between(r, 2, 9), between(r, 2, 6)];
    const m = oneOf(r, [1, 2, 3, 4, 5, 6].filter((x) => x !== k));
    return { t: 'proportion', b: v * m, c: u * k, d: v * k };
  },
  'expand:square': (r) => ({ t: 'expand', form: 'square', b: between(r, 2, 9) }),
  'expand:bracket': (r) => ({ t: 'expand', form: 'bracket', a: between(r, 2, 9), b: between(r, 2, 9) }),
  collect: (r) => ({ t: 'collect', a: between(r, 2, 9), b: between(r, 1, 9), c: r() < 0.5 ? 0 : between(r, 2, 9) }),
  'rect:area': (r) => ({ t: 'rect', want: 'area', w: between(r, 2, 12), h: between(r, 2, 12) }),
  'rect:perimeter': (r) => ({ t: 'rect', want: 'perimeter', w: between(r, 2, 12), h: between(r, 2, 12) }),
  'stat:mean': (r) => ({ t: 'stat', want: 'mean', xs: meanList(r) }),
  'stat:median': (r) => ({ t: 'stat', want: 'median', xs: list(r, 5) }),
  'stat:range': (r) => ({ t: 'stat', want: 'range', xs: list(r, 5) }),
  toDecimal: (r) => {
    const d = oneOf(r, [2, 4, 5, 8, 10, 20, 25, 100]);
    return { t: 'toDecimal', n: between(r, 1, d - 1), d };
  },
  simplify: (r) => {
    const [k, d] = [between(r, 2, 9), between(r, 2, 9)];
    return { t: 'simplify', n: between(r, 1, d - 1) * k, d: d * k };
  },
};

export const KINDS: readonly string[] = Object.keys(RECIPES);

function list(r: Rng, len: number): number[] {
  return Array.from({ length: len }, () => between(r, 1, 20));
}

function meanList(r: Rng): number[] {
  const xs = list(r, 3);
  const over = xs.reduce((a, b) => a + b, 0) % 3;
  xs[2]! += over ? 3 - over : 0;
  return xs;
}

/** The recipe that makes questions like this one, if there is one. */
export const recipeFor = (p: Problem): string | null => {
  const k = p.t === 'expr' ? 'expr' : kindOf(p);
  return k in RECIPES ? k : null;
};

const distinct = (p: Problem): boolean =>
  p.t !== 'compare' || p.xs.every((x, i) => p.xs.every((y, j) => i === j || Q.cmp(value(x), value(y)) !== 0));

export function random(kind: string, r: Rng): Problem {
  const make = RECIPES[kind];
  if (!make) throw new Error(`No recipe for ${kind}`);
  for (;;) {
    const p = make(r);
    if (solvable(p) && distinct(p)) return p;
  }
}

/** `count` different questions of one kind, the same ones every time. */
export function pool(kind: string, count: number, seed = 1): Problem[] {
  const r = rng(seed);
  const seen = new Map<string, Problem>();
  for (let tries = 0; seen.size < count && tries < count * 8; tries++) {
    const p = random(kind, r);
    seen.set(prompt(p), p);
  }
  return [...seen.values()];
}

// ── Near neighbours ─────────────────────────────────────────────────────────

export interface Variant {
  readonly problem: Problem;
  /** How far from the teacher's question: numbers changed, plus a little for size. */
  readonly cost: number;
}

/** Numbers of the same length as `v`, one digit changed at a time. */
function near(v: number): number[] {
  const s = String(Math.abs(v));
  const out: number[] = [];
  for (let i = 0; i < s.length; i++) {
    for (let d = 0; d <= 9; d++) {
      if (String(d) === s[i] || (i === 0 && d === 0)) continue;
      out.push(Number(s.slice(0, i) + d + s.slice(i + 1)) * (v < 0 ? -1 : 1));
    }
  }
  // Two-digit numbers get the full range: the tool often needs both digits to move.
  if (s.length === 2) for (let k = 10; k <= 99; k++) if (!out.includes(k * Math.sign(v)) && k !== Math.abs(v)) out.push(k * Math.sign(v));
  return out;
}

function nearLits(l: Lit): Lit[] {
  switch (l.k) {
    case 'int':
      return near(l.v).map(int);
    case 'dec': {
      const out: Lit[] = [];
      const f = l.frac;
      for (let i = 0; i < f.length; i++) for (let d = 0; d <= 9; d++) if (String(d) !== f[i] && !(i === f.length - 1 && d === 0)) out.push({ ...l, frac: f.slice(0, i) + d + f.slice(i + 1) });
      if (f.length < 3) for (let d = 1; d <= 9; d++) out.push({ ...l, frac: f + d });
      if (f.length > 1 && !f.slice(0, -1).endsWith('0')) out.push({ ...l, frac: f.slice(0, -1) });
      return out;
    }
    case 'frac': {
      const out: Lit[] = [];
      const top = Math.max(12, l.d);
      const proper = l.n < l.d;
      for (let k = 1; k <= top; k++) if (k !== l.n && (!proper || k < l.d)) out.push(frac(k, l.d));
      for (let k = 2; k <= top; k++) if (k !== l.d && (!proper || k > l.n)) out.push(frac(l.n, k));
      return out;
    }
    case 'mixed': {
      const out: Lit[] = [];
      for (let k = 1; k < l.d; k++) if (k !== l.n) out.push(mixed(l.w, k, l.d));
      for (let k = l.n + 1; k <= Math.max(12, l.d); k++) if (k !== l.d) out.push(mixed(l.w, l.n, k));
      for (let k = 1; k <= 9; k++) if (k !== l.w) out.push(mixed(k, l.n, l.d));
      return out;
    }
  }
}

/** Replaces each number in a list, one at a time. */
function* oneChanged<T>(xs: readonly T[], options: (x: T) => readonly T[]): Generator<T[]> {
  for (let i = 0; i < xs.length; i++) for (const o of options(xs[i]!)) yield xs.map((x, j) => (j === i ? o : x));
}

function* exprVariants(e: Expr): Generator<{ e: Expr; cost: number }> {
  if (e.e === 'num') {
    for (const l of nearLits(e.lit)) yield { e: { ...e, lit: l }, cost: 1 };
    return;
  }
  if (e.e === 'group') {
    for (const v of exprVariants(e.x)) yield { e: { ...e, x: v.e }, cost: v.cost };
    return;
  }
  for (const v of exprVariants(e.l)) yield { e: { ...e, l: v.e }, cost: v.cost };
  if (e.op !== '^') for (const v of exprVariants(e.r)) yield { e: { ...e, r: v.e }, cost: v.cost };
  // Same numbers, other way round: 3 × 4 + 2 becomes 2 + 3 × 4.
  if (e.op === '+' || e.op === '×') yield { e: { ...e, l: e.r, r: e.l }, cost: 1 };
  // Same numbers, signs in the other order: 10 + 3 - 2 becomes 10 - 2 + 3.
  if (e.l.e === 'bin' && e.l.op !== e.op && ['+-', '-+', '×÷', '÷×'].includes(e.l.op + e.op)) {
    yield { e: { e: 'bin', op: e.l.op, l: { e: 'bin', op: e.op, l: e.l.l, r: e.r }, r: e.l.r }, cost: 1 };
  }
  // Same numbers, brackets moved to where they matter: 2 + (3 × 4) becomes (2 + 3) × 4.
  if (e.op === '+' && e.r.e === 'group' && e.r.x.e === 'bin' && e.r.x.op === '×') {
    yield { e: { e: 'bin', op: '×', l: { e: 'group', x: { e: 'bin', op: '+', l: e.l, r: e.r.x.l } }, r: e.r.x.r }, cost: 1.2 };
  }
  if (e.op === '+' && e.l.e === 'group' && e.l.x.e === 'bin' && e.l.x.op === '×') {
    yield { e: { e: 'bin', op: '×', l: e.l.x.l, r: { e: 'group', x: { e: 'bin', op: '+', l: e.l.x.r, r: e.r } } }, cost: 1.2 };
  }
}

const upTo = (hi: number, lo = 2) => (v: number): number[] => {
  const out: number[] = [];
  for (let k = lo; k <= Math.max(hi, v); k++) if (k !== v) out.push(k);
  return out;
};
const tens = (v: number): number[] => {
  const step = v % 100 === 0 ? 20 : v % 10 === 0 ? 10 : 1;
  const out: number[] = [];
  for (let k = -12; k <= 12; k++) if (k && v + k * step > 0) out.push(v + k * step);
  return out;
};
const SMALL = upTo(12);

function* raw(p: Problem): Generator<{ p: Problem; cost: number }> {
  switch (p.t) {
    case 'arith':
    case 'compare': {
      for (const xs of oneChanged(p.xs, nearLits)) yield { p: { ...p, xs }, cost: 1 };
      return;
    }
    case 'expr':
      for (const v of exprVariants(p.e)) yield { p: { t: 'expr', e: v.e }, cost: v.cost };
      return;
    case 'power':
      for (const base of upTo(10)(p.base)) yield { p: { ...p, base }, cost: 1 };
      for (const exp of upTo(4)(p.exp)) yield { p: { ...p, exp }, cost: 1 };
      return;
    case 'percentOf':
    case 'percentChange':
      for (const k of PERCENTS) if (k !== p.p) yield { p: { ...p, p: k }, cost: 1 };
      for (const of of tens(p.of)) yield { p: { ...p, of }, cost: 1 };
      return;
    case 'fracOf':
      for (let k = 1; k < p.d; k++) if (k !== p.n) yield { p: { ...p, n: k }, cost: 1 };
      for (const d of SMALL(p.d)) if (d > p.n) yield { p: { ...p, d }, cost: 1 };
      for (const of of tens(p.of)) yield { p: { ...p, of }, cost: 1 };
      return;
    case 'solve': {
      const { eq } = p;
      const make = (eq: Linear, cost: number) => ({ p: { ...p, eq }, cost });
      for (const a of SMALL(eq.a)) yield make({ ...eq, a }, 1);
      for (const b of eq.form === 'ax+b' ? SMALL(eq.b) : near(eq.b)) yield make({ ...eq, b }, 1);
      if (eq.form === 'ax+b') for (const c of near(eq.c)) yield make({ ...eq, c }, 1);
      return;
    }
    case 'balance':
      for (const a of upTo(20)(p.a)) yield { p: { ...p, a }, cost: 1 };
      for (const b of upTo(20)(p.b)) yield { p: { ...p, b }, cost: 1 };
      for (const c of upTo(20)(p.c)) yield { p: { ...p, c }, cost: 1 };
      return;
    case 'proportion':
      for (const b of upTo(20)(p.b)) yield { p: { ...p, b }, cost: 1 };
      for (const c of upTo(20, 1)(p.c)) yield { p: { ...p, c }, cost: 1 };
      for (const d of upTo(20)(p.d)) yield { p: { ...p, d }, cost: 1 };
      return;
    case 'expand':
      for (const b of SMALL(p.b)) yield { p: { ...p, b }, cost: 1 };
      return;
    case 'collect':
      for (const b of upTo(12, 1)(p.b)) yield { p: { ...p, b }, cost: 1 };
      return;
    case 'rect':
      for (const w of upTo(15)(p.w)) yield { p: { ...p, w }, cost: 1 };
      for (const h of upTo(15)(p.h)) yield { p: { ...p, h }, cost: 1 };
      return;
    case 'stat': {
      // Moving two numbers around keeps the teacher's data, so it counts as half a change.
      for (let i = 0; i < p.xs.length; i++) {
        for (let j = i + 1; j < p.xs.length; j++) {
          const xs = [...p.xs];
          [xs[i], xs[j]] = [xs[j]!, xs[i]!];
          yield { p: { ...p, xs }, cost: 0.5 };
        }
      }
      for (const xs of oneChanged(p.xs, upTo(20, 0))) yield { p: { ...p, xs }, cost: 1 };
      return;
    }
    case 'toDecimal':
      for (let k = 1; k < p.d; k++) if (k !== p.n) yield { p: { ...p, n: k }, cost: 1 };
      for (const d of [2, 4, 5, 8, 10, 20, 25, 40, 50, 100, 1000]) if (d !== p.d && d > p.n) yield { p: { ...p, d }, cost: 1 };
      return;
    case 'simplify':
      for (const k of near(p.n)) if (k < p.d) yield { p: { ...p, n: k }, cost: 1 };
      for (const k of near(p.d)) if (k > p.n) yield { p: { ...p, d: k }, cost: 1 };
      return;
  }
}

/** Is this still a fair swap for the teacher's question? */
function fair(v: Problem, from: Problem): boolean {
  if (!solvable(v) || !distinct(v)) return false;
  if (v.t !== 'expr' && kindOf(v) !== kindOf(from)) return false;
  const [a, b] = [solve(v), solve(from)];
  if (a.value && b.value) {
    if (b.value.d === 1 && a.value.d !== 1) return false;
    if (a.value.n < 0 && b.value.n >= 0) return false;
    if (a.value.n === 0 && b.value.n !== 0) return false;
    if (Q.decimalPlaces(a.value) !== null && Q.decimalPlaces(b.value) !== null && Q.decimalPlaces(a.value)! > Q.decimalPlaces(b.value)! + 1) return false;
  }
  if (v.t === 'simplify') return Q.gcd(v.n, v.d) > 1;
  if (v.t === 'proportion') return v.b !== v.d;
  if (v.t === 'power') return Q.toNumber(a.value!) <= 1000;
  if (v.t === 'arith' && v.xs.some((x) => x.k === 'frac')) return a.value!.d <= 60;
  return true;
}

/** How much a number grew or shrank, as a tie-breaker between equal edits. */
function drift(a: Problem, b: Problem): number {
  const nums = (p: Problem): number[] => (prompt(p).match(/\d+/g) ?? []).map(Number);
  const [x, y] = [nums(a), nums(b)];
  if (x.length !== y.length) return 0.05;
  return Math.min(0.3, x.reduce((s, v, i) => s + Math.abs(v - y[i]!) / (Math.max(v, y[i]!) || 1), 0) / 10);
}

/** Questions a teacher would accept in place of this one, closest first. */
export function variants(p: Problem): Variant[] {
  const seen = new Map<string, Variant>();
  const self = prompt(p);
  for (const v of raw(p)) {
    const key = prompt(v.p);
    if (key === self || !fair(v.p, p)) continue;
    const cost = v.cost + drift(p, v.p);
    const old = seen.get(key);
    if (!old || cost < old.cost) seen.set(key, { problem: v.p, cost });
  }
  return [...seen.values()].sort((a, b) => a.cost - b.cost);
}
