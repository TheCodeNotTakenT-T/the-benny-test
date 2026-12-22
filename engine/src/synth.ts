/**
 * Works backwards from a student's answers to the rule that produced them.
 *
 * The library covers mistakes researchers have written down. Benny's rules
 * were not written down until someone sat with him for eight weeks. So this
 * searches small programs built from the numbers in the question, and keeps
 * the ones that reproduce the answers.
 */
import { asFrac, digitsOf, placesOf, show, value } from './literal.ts';
import type { Lit } from './literal.ts';
import type { Wrote } from './answer.ts';
import { type Answer, type Op, type Problem, applyOp, asWritten, num, pick, words } from './problem.ts';
import * as Q from './rational.ts';
import { STANDARD, evalWith } from './rules/numbers.ts';

export interface Evidence {
  readonly problem: Problem;
  readonly wrote: Wrote;
}

/** A rule the search came up with. */
export interface Found {
  readonly says: string;
  /**
   * How surprising the rule is, in bits: its length, plus the size of the
   * search it came from. Trying ten thousand rules and finding one that fits
   * two answers means very little, and this is what says so.
   */
  readonly cost: number;
  /** How many different rules were tried to find it. */
  readonly tried: number;
  readonly answer: (p: Problem) => Answer | null;
  /** The working, line by line, for one question. */
  readonly steps: (p: Problem) => string[];
}

// ── A tiny language for arithmetic on the numbers in a question ─────────────

type Op2 = '+' | '-' | 'gap' | '×' | '÷' | 'lcm' | 'max' | 'min' | 'join' | 'pow';
type Ex = { readonly op: 'part'; readonly i: number } | { readonly op: 'const'; readonly v: number } | { readonly op: Op2; readonly a: Ex; readonly b: Ex };

const OP_COST: Record<Op2, number> = { '+': 1, '-': 1, '×': 1, '÷': 1.3, gap: 1.3, lcm: 1.4, max: 1.6, min: 1.6, join: 1.8, pow: 1.4 };

function ap(op: Op2, a: number, b: number): number {
  switch (op) {
    case '+': return a + b;
    case '-': return a - b;
    case 'gap': return Math.abs(a - b);
    case '×': return a * b;
    case '÷': return b === 0 ? NaN : a / b;
    case 'lcm': return Number.isInteger(a) && Number.isInteger(b) && a > 0 && b > 0 ? Q.lcm(a, b) : NaN;
    case 'max': return Math.max(a, b);
    case 'min': return Math.min(a, b);
    case 'join': return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b >= 0 ? Number(`${a}${b}`) : NaN;
    case 'pow': return Number.isInteger(b) && b >= 0 && b <= 12 ? a ** b : NaN;
  }
}

const ev = (e: Ex, xs: readonly number[]): number => (e.op === 'part' ? xs[e.i]! : e.op === 'const' ? e.v : ap(e.op, ev(e.a, xs), ev(e.b, xs)));

/** The same thing in exact arithmetic, for the answers we show. */
function exact(e: Ex, xs: readonly number[]): Q.Q {
  if (e.op === 'part') return Q.q(xs[e.i]!);
  if (e.op === 'const') return Q.q(e.v);
  const [a, b] = [exact(e.a, xs), exact(e.b, xs)];
  switch (e.op) {
    case '+': return Q.add(a, b);
    case '-': return Q.sub(a, b);
    case 'gap': return Q.abs(Q.sub(a, b));
    case '×': return Q.mul(a, b);
    case '÷': return Q.div(a, b);
    default: {
      const v = ap(e.op, Q.toNumber(a), Q.toNumber(b));
      if (!Number.isSafeInteger(v)) throw new Q.NotExact('synth');
      return Q.q(v);
    }
  }
}

interface Part {
  /** "the first top", "the amount" */
  readonly name: string;
  /** Parts that play the same role combine more naturally: tops with tops. */
  readonly role: string;
}

interface Cand {
  readonly ex: Ex;
  readonly cost: number;
  /** Its value on every row. */
  readonly out: Float64Array;
}

const same = (a: number, b: number): boolean => Math.abs(a - b) < 1e-9;
const COMMUTES = new Set<Op2>(['+', 'gap', '×', 'lcm', 'max', 'min']);

/** One operation down two columns. Null if any row has no sensible answer. */
function column(op: Op2, a: Float64Array, b: Float64Array): Float64Array | null {
  const out = new Float64Array(a.length);
  for (let i = 0; i < a.length; i++) {
    const v = ap(op, a[i]!, b[i]!);
    if (!(v >= -1e7 && v <= 1e7)) return null;
    out[i] = v;
  }
  return out;
}

/** 53 bits that stand for a column, to six decimal places. The search compares tens of thousands. */
function fingerprint(out: Float64Array): number {
  let [h, g] = [0x811c9dc5, 0x9e3779b9];
  for (const v of out) {
    const n = Math.round(v * 1e6);
    const high = Math.floor(n / 0x100000000);
    h = Math.imul(h ^ (n - high * 0x100000000), 0x01000193) ^ high;
    h ^= h >>> 15;
    g = Math.imul(g + n - high * 0x100000000, 0x85ebca6b) + high;
    g ^= g >>> 13;
  }
  return (h >>> 0) * 0x200000 + (g >>> 11);
}

/**
 * Every distinct small expression, cheapest first. Two expressions count as
 * the same if they agree on all the rows, so the rows should include some
 * questions beyond the ones the student answered.
 */
function enumerate(rows: readonly (readonly number[])[], parts: readonly Part[], ops: readonly Op2[], consts: readonly number[], depth: 2 | 3): Cand[] {
  const seen = new Map<number, Cand>();
  const add = (ex: Ex, cost: number, out: Float64Array | null): void => {
    if (!out) return;
    const key = fingerprint(out);
    const old = seen.get(key);
    if (!old || cost < old.cost) seen.set(key, { ex, cost, out });
  };
  parts.forEach((_, i) => add({ op: 'part', i }, 2.5, Float64Array.from(rows, (r) => r[i]!)));
  for (const v of consts) add({ op: 'const', v }, 4, Float64Array.from(rows, () => v));
  const one = [...seen.values()].map((c) => ({ ...c, cost: c.ex.op === 'const' ? 1.6 : 1 }));
  const role = (e: Ex): string | null => (e.op === 'part' ? parts[e.i]!.role : null);
  const join = (xs: readonly Cand[], ys: readonly Cand[]): void => {
    for (const a of xs) {
      for (const b of ys) {
        const mixed = role(a.ex) && role(b.ex) && role(a.ex) !== role(b.ex) ? 0.6 : 0;
        for (const op of ops) {
          if (COMMUTES.has(op) && xs === ys && a.ex.op === 'part' && b.ex.op === 'part' && a.ex.i > b.ex.i) continue;
          if (a.ex.op === 'const' && b.ex.op === 'const') continue;
          add({ op, a: a.ex, b: b.ex }, a.cost + b.cost + OP_COST[op] + mixed, column(op, a.out, b.out));
        }
      }
    }
  };
  join(one, one);
  if (depth === 3) {
    const two = [...seen.values()].filter((c) => c.ex.op !== 'part' && c.ex.op !== 'const').sort((a, b) => a.cost - b.cost).slice(0, 260);
    join(two, one);
    join(one, two);
  }
  return [...seen.values()].sort((a, b) => a.cost - b.cost);
}

// ── Saying it in English ────────────────────────────────────────────────────

const VERB: Record<Op2, (a: string, b: string) => string> = {
  '+': (a, b) => `adds ${a} and ${b}`,
  '-': (a, b) => `takes ${b} away from ${a}`,
  gap: (a, b) => `finds the difference between ${a} and ${b}`,
  '×': (a, b) => `multiplies ${a} by ${b}`,
  '÷': (a, b) => `divides ${a} by ${b}`,
  lcm: (a, b) => `finds the smallest number that ${a} and ${b} both go into`,
  max: (a, b) => `takes the bigger of ${a} and ${b}`,
  min: (a, b) => `takes the smaller of ${a} and ${b}`,
  join: (a, b) => `writes ${a} and ${b} side by side`,
  pow: (a, b) => `multiplies ${a} by itself, ${b} times over`,
};
const SIGN: Record<Op2, string> = { '+': '+', '-': '−', gap: '~', '×': '×', '÷': '÷', lcm: 'lcm', max: 'max', min: 'min', join: '&', pow: '^' };

/** "the tops", when an expression joins every part with the same role. */
function together(e: Ex, parts: readonly Part[]): string | null {
  if (e.op === 'part' || e.op === 'const' || e.a.op !== 'part' || e.b.op !== 'part') return null;
  const [a, b] = [parts[e.a.i]!, parts[e.b.i]!];
  if (a.role !== b.role || a === b || parts.filter((p) => p.role === a.role).length !== 2) return null;
  const set = `the two ${a.role}s`;
  switch (e.op) {
    case '+': return `adds ${set}`;
    case '×': return `multiplies ${set}`;
    case 'gap': return `finds the difference between ${set}`;
    case 'lcm': return `finds a common ${a.role}`;
    case 'max': return `takes the bigger of ${set}`;
    case 'min': return `takes the smaller of ${set}`;
    default: return null;
  }
}

function noun(e: Ex, parts: readonly Part[]): string {
  if (e.op === 'part') return parts[e.i]!.name;
  if (e.op === 'const') return String(e.v);
  const [a, b] = [noun(e.a, parts), noun(e.b, parts)].map((s) => s.replace(/^the /, ''));
  return `(${a} ${SIGN[e.op]} ${b})`;
}

function verb(e: Ex, parts: readonly Part[]): string {
  if (e.op === 'part') return `copies ${parts[e.i]!.name}`;
  if (e.op === 'const') return `always writes ${e.v}`;
  const idiom = together(e, parts);
  if (idiom) return idiom;
  if (e.a.op === 'part' && e.b.op === 'part' && e.a.i === e.b.i) {
    if (e.op === '+') return `doubles ${parts[e.a.i]!.name}`;
    if (e.op === '×') return `multiplies ${parts[e.a.i]!.name} by itself`;
  }
  if (e.op === 'join' && e.a.op === 'const') return `writes ${e.a.v} in front of ${noun(e.b, parts)}`;
  if (e.op === 'join' && e.b.op === 'const') return `writes ${e.b.v} after ${noun(e.a, parts)}`;
  // Two steps read better one after the other.
  if (e.a.op !== 'part' && e.a.op !== 'const' && (e.b.op === 'part' || e.b.op === 'const')) {
    const first = verb(e.a, parts);
    const b = noun(e.b, parts);
    const then: Partial<Record<Op2, string>> = { '+': `adds ${b}`, '-': `takes away ${b}`, '×': `multiplies by ${b}`, '÷': `divides by ${b}`, gap: `finds the difference from ${b}` };
    if (then[e.op]) return `${first}, then ${then[e.op]}`;
  }
  return VERB[e.op](noun(e.a, parts), noun(e.b, parts));
}

/** "2 + 10 = 12" */
function working(e: Ex, xs: readonly number[]): string {
  if (e.op === 'part' || e.op === 'const') return Q.showQ(exact(e, xs));
  const go = (x: Ex): string => {
    if (x.op === 'part' || x.op === 'const') return Q.showQ(exact(x, xs));
    const [a, b] = [go(x.a), go(x.b)];
    const wrap = (s: string, y: Ex): string => (y.op === 'part' || y.op === 'const' ? s : `(${s})`);
    switch (x.op) {
      case 'lcm': return `smallest number ${a} and ${b} both go into`;
      case 'max': return `bigger of ${a} and ${b}`;
      case 'min': return `smaller of ${a} and ${b}`;
      case 'join': return `${a} and ${b} side by side`;
      case 'gap': return `difference between ${a} and ${b}`;
      default: return `${wrap(a, x.a)} ${SIGN[x.op]} ${wrap(b, x.b)}`;
    }
  };
  return `${go(e)} = ${Q.showQ(exact(e, xs))}`;
}

const cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

// ── Reading the numbers out of a question ───────────────────────────────────

interface Family {
  readonly id: string;
  /** "Adding fractions" */
  readonly label: string;
  readonly parts: readonly Part[];
  readonly read: (p: Problem) => readonly number[] | null;
}

const P = (name: string, role = name): Part => ({ name, role });
const NAME: Record<Op, string> = { '+': 'Adding', '-': 'Subtracting', '×': 'Multiplying', '÷': 'Dividing' };

const isFrac = (l: Lit): boolean => l.k === 'frac' || l.k === 'mixed';
const isDec = (p: Problem): boolean => p.t === 'arith' && p.xs.some((x) => x.k === 'dec') && p.xs.every((x) => x.k === 'dec' || x.k === 'int');

/** Questions that one rule would be expected to cover. */
const families = new WeakMap<Problem, Family>();

/** The kind of question this is, worked out once for each. */
export function familyOf(p: Problem): Family {
  let f = families.get(p);
  if (!f) families.set(p, (f = classify(p)));
  return f;
}

function classify(p: Problem): Family {
  switch (p.t) {
    case 'arith': {
      if (isDec(p)) return { id: 'decimals', label: 'Calculating with decimals', parts: [], read: () => null };
      if (p.xs.some((x) => x.k === 'mixed')) return { id: `mixed ${p.op}`, label: `${NAME[p.op]} mixed numbers`, parts: [], read: () => null };
      if (p.xs.some(isFrac)) {
        const shape = p.xs.map((x) => (isFrac(x) ? 'f' : 'n')).join('');
        const label = `${NAME[p.op]} fractions`;
        if (shape === 'ff') {
          return {
            id: `fractions ${p.op}`, label,
            parts: [P('the first top', 'top'), P('the first bottom', 'bottom'), P('the second top', 'top'), P('the second bottom', 'bottom')],
            read: (x) => (x.t === 'arith' && x.xs.length === 2 ? x.xs.flatMap((l) => { const f = asFrac(l); return f ? [f.n, f.d] : []; }) : null),
          };
        }
        return {
          id: `fractions ${p.op} ${shape}`, label: `${label} and whole numbers`,
          parts: [P('the top'), P('the bottom'), P('the whole number')],
          read: (x) => {
            if (x.t !== 'arith' || x.xs.length !== 2) return null;
            const f = asFrac(x.xs.find(isFrac) ?? x.xs[0]!);
            const w = x.xs.find((l) => l.k === 'int');
            return f && w ? [f.n, f.d, value(w).n] : null;
          },
        };
      }
      const signed = p.xs.some((x) => value(x).n < 0) || (p.op === '-' && p.xs.length === 2 && Q.cmp(value(p.xs[0]!), value(p.xs[1]!)) < 0);
      return {
        id: `${signed ? 'negatives' : 'whole'} ${p.op}`,
        label: signed ? `${NAME[p.op]} with negative numbers` : `${NAME[p.op]} whole numbers`,
        parts: signed ? [P('the first number', 'number'), P('the second number', 'number'), P('the first number without its sign', 'size'), P('the second number without its sign', 'size')] : [P('the first number', 'number'), P('the second number', 'number')],
        read: (x) => {
          if (x.t !== 'arith' || x.xs.length !== 2) return null;
          const v = x.xs.map((l) => value(l).n);
          return signed ? [...v, ...v.map(Math.abs)] : v;
        },
      };
    }
    case 'expr':
      return { id: 'order', label: 'Order of operations', parts: [], read: () => null };
    case 'compare': {
      const k = p.xs.some(isFrac) ? 'fractions' : p.xs.some((x) => x.k === 'dec') ? 'decimals' : 'numbers';
      return { id: `compare ${k}`, label: `Comparing ${k === 'numbers' ? 'negative numbers' : k}`, parts: [], read: () => null };
    }
    case 'power':
      return { id: 'powers', label: 'Powers', parts: [P('the big number', 'number'), P('the little number', 'number')], read: (x) => (x.t === 'power' ? [x.base, x.exp] : null) };
    case 'percentOf':
      return { id: 'percent of', label: 'Percentage of an amount', parts: [P('the percentage'), P('the amount')], read: (x) => (x.t === 'percentOf' ? [x.p, x.of] : null) };
    case 'percentChange':
      return { id: `percent ${p.dir}`, label: p.dir === 'up' ? 'Percentage increase' : 'Percentage decrease', parts: [P('the percentage'), P('the amount')], read: (x) => (x.t === 'percentChange' ? [x.p, x.of] : null) };
    case 'fracOf':
      return { id: 'fraction of', label: 'Fraction of an amount', parts: [P('the top'), P('the bottom'), P('the amount')], read: (x) => (x.t === 'fracOf' ? [x.n, x.d, x.of] : null) };
    case 'solve': {
      const names: Record<string, Part[]> = {
        'x+a': [P('the number added', 'number'), P('the total', 'number')],
        'x-a': [P('the number taken away', 'number'), P('the result', 'number')],
        ax: [P('the number next to the letter', 'number'), P('the total', 'number')],
        'x/a': [P('the number it is divided by', 'number'), P('the result', 'number')],
        'ax+b': [P('the number next to the letter', 'number'), P('the number added', 'number'), P('the total', 'number')],
      };
      return {
        id: `solve ${p.eq.form}`, label: 'Solving equations', parts: names[p.eq.form]!,
        read: (x) => (x.t !== 'solve' || x.eq.form !== p.eq.form ? null : x.eq.form === 'ax+b' ? [x.eq.a, x.eq.b, x.eq.c] : [x.eq.a, x.eq.b]),
      };
    }
    case 'balance':
      return { id: 'balance', label: 'Missing numbers', parts: [P('the first number', 'number'), P('the second number', 'number'), P('the third number', 'number')], read: (x) => (x.t === 'balance' ? [x.a, x.b, x.c] : null) };
    case 'proportion':
      return { id: 'proportion', label: 'Equivalent fractions', parts: [P('the bottom next to the box', 'bottom'), P('the other top', 'top'), P('the other bottom', 'bottom')], read: (x) => (x.t === 'proportion' ? [x.b, x.c, x.d] : null) };
    case 'rect':
      return { id: p.want, label: p.want === 'area' ? 'Area' : 'Perimeter', parts: [P('the length', 'side'), P('the width', 'side')], read: (x) => (x.t === 'rect' ? [x.w, x.h] : null) };
    case 'stat':
      return {
        id: p.want, label: cap(p.want),
        parts: [P('the total'), P('how many there are'), P('the biggest'), P('the smallest'), P('the first in the list'), P('the last in the list'), P('the middle one as written'), P('the middle one in order')],
        read: (x) => {
          if (x.t !== 'stat') return null;
          const s = [...x.xs].sort((a, b) => a - b);
          const mid = (v: readonly number[]): number => (v.length % 2 ? v[v.length >> 1]! : (v[v.length / 2 - 1]! + v[v.length / 2]!) / 2);
          return [x.xs.reduce((a, b) => a + b, 0), x.xs.length, s.at(-1)!, s[0]!, x.xs[0]!, x.xs.at(-1)!, mid(x.xs), mid(s)];
        },
      };
    case 'toDecimal':
      return { id: 'to decimal', label: 'Fractions to decimals', parts: [P('the top', 'number'), P('the bottom', 'number')], read: (x) => (x.t === 'toDecimal' ? [x.n, x.d] : null) };
    case 'simplify':
      return { id: 'simplify', label: 'Simplifying fractions', parts: [P('the top', 'number'), P('the bottom', 'number')], read: (x) => (x.t === 'simplify' ? [x.n, x.d] : null) };
    case 'expand':
      return { id: `expand ${p.form}`, label: 'Expanding parentheses', parts: [], read: () => null };
    case 'collect':
      return { id: 'collect', label: 'Collecting like terms', parts: [], read: () => null };
  }
}

// ── The searches, one per shape of answer ───────────────────────────────────

type Draft = Omit<Found, 'tried'>;

/** The rules that fit, and how big a space they were picked from. */
interface Search {
  readonly rules: readonly Draft[];
  /** Total weight, 2^-cost, of every rule in the space. */
  readonly weight: number;
  readonly tried: number;
}

const NOTHING: Search = { rules: [], weight: 0, tried: 0 };
const weightOf = (costs: readonly number[]): number => costs.reduce((a, c) => a + 2 ** -c, 0);

/** For a hand-written list of ideas: keep the ones that fit. */
const sift = (all: readonly Draft[], ev0: readonly Evidence[]): Search => ({
  rules: all.filter((f) => fits(f, ev0) >= enough(ev0.length)),
  weight: weightOf(all.map((f) => f.cost)),
  tried: all.length,
});

const silent = <T>(f: () => T): T | null => {
  try {
    return f();
  } catch (e) {
    if (e instanceof Q.NotExact) return null;
    throw e;
  }
};

/** How many answers a rule may miss and still be worth listing. */
const enough = (n: number): number => Math.max(Math.min(2, n), Math.ceil(n * 0.6));

function numberRules(fam: Family, ev0: readonly Evidence[], probes: readonly Problem[]): Search {
  const read = (p: Problem): readonly number[] | null => fam.read(p);
  const rows = [...ev0.map((e) => read(e.problem)), ...probes.map(read)];
  if (rows.some((r) => !r || r.length !== fam.parts.length)) return NOTHING;
  const want = ev0.map((e) => (e.wrote.answer.value ? Q.toNumber(e.wrote.answer.value) : NaN));
  const signed = fam.id.startsWith('negatives');
  const isPercent = fam.id.startsWith('percent');
  const ops: Op2[] = fam.id === 'powers' ? ['+', '-', '×', 'pow', 'join'] : ['+', '-', 'gap', '×', '÷', 'join'];
  const cands = enumerate(rows as number[][], fam.parts, ops, isPercent ? [1, 2, 10, 100] : [1, 2, 10], 3);
  const out: Draft[] = [];
  for (const sign of signed ? [1, -1] : [1]) {
    for (const c of cands) {
      const hits = want.filter((w, i) => same(w, sign * c.out[i]!)).length;
      if (hits < enough(want.length)) continue;
      out.push({
        says: `${cap(verb(c.ex, fam.parts))}${sign < 0 ? ', then puts a minus in front' : ''}.`,
        cost: c.cost + (sign < 0 ? 1 : 0),
        answer: (p) => {
          const xs = read(p);
          if (!xs || xs.length !== fam.parts.length) return null;
          return silent(() => { const v = exact(c.ex, xs); return num(sign < 0 ? Q.neg(v) : v); });
        },
        steps: (p) => {
          const xs = read(p);
          return xs ? silent(() => [working(c.ex, xs), ...(sign < 0 ? ['and a minus sign in front'] : [])]) ?? [] : [];
        },
      });
    }
  }
  const weight = weightOf(cands.map((c) => c.cost));
  return { rules: out, weight: signed ? weight * 1.5 : weight, tried: cands.length * (signed ? 2 : 1) };
}

function fractionRules(fam: Family, ev0: readonly Evidence[], probes: readonly Problem[]): Search {
  const rows = [...ev0.map((e) => fam.read(e.problem)), ...probes.map(fam.read)];
  if (rows.some((r) => !r || r.length !== fam.parts.length)) return NOTHING;
  const forms = ev0.map((e) => (e.wrote.lit ? asFrac(e.wrote.lit) : null));
  const wide = fam.parts.length === 4;
  const cands = enumerate(rows as number[][], fam.parts, wide ? ['+', '-', 'gap', '×', 'lcm', 'max'] : ['+', '-', 'gap', '×', 'join'], wide ? [1, 2] : [1, 2], 2);
  const need = enough(ev0.length);
  const lean = (c: Cand, role: string): number => {
    // Putting a bottom number on top is possible, but it is a stranger idea.
    const off = (e: Ex): number => (e.op === 'part' ? (fam.parts[e.i]!.role.includes(role) || !wide ? 0 : 1.2) : e.op === 'const' ? 0 : off(e.a) + off(e.b));
    return c.cost + off(c.ex);
  };
  const matching = (get: (f: { n: number; d: number }) => number, role: string) =>
    cands
      .map((c) => ({ c, cost: lean(c, role), hit: forms.map((f, i) => f !== null && same(get(f), c.out[i]!)) }))
      .filter((m) => m.hit.filter(Boolean).length >= need)
      .sort((a, b) => a.cost - b.cost)
      .slice(0, 24);
  const out: Draft[] = [];
  const build = (t: Cand, b: Cand, cost: number): Draft => ({
    says: `Top: ${verb(t.ex, fam.parts)}. Bottom: ${verb(b.ex, fam.parts)}.`,
    cost,
    answer: (p) => {
      const xs = fam.read(p);
      if (!xs || xs.length !== fam.parts.length) return null;
      return silent(() => {
        const [n, d] = [exact(t.ex, xs), exact(b.ex, xs)];
        if (n.d !== 1 || d.d !== 1 || d.n <= 0) throw new Q.NotExact('synth');
        return p.t === 'simplify' ? asWritten(n.n, d.n) : num(Q.q(n.n, d.n), d.n === 1 ? `${n.n}` : `${n.n}/${d.n}`);
      });
    },
    steps: (p) => {
      const xs = fam.read(p);
      return xs ? silent(() => [`Top: ${working(t.ex, xs)}`, `Bottom: ${working(b.ex, xs)}`]) ?? [] : [];
    },
  });
  const tops = matching((f) => f.n, 'top');
  const bottoms = matching((f) => f.d, 'bottom');
  for (const t of tops) for (const b of bottoms) if (t.hit.filter((h, i) => h && b.hit[i]).length >= need) out.push(build(t.c, b.c, t.cost + b.cost));
  const weight = weightOf(cands.map((c) => lean(c, 'top'))) * weightOf(cands.map((c) => lean(c, 'bottom')));
  const tried = cands.length ** 2;
  if (out.length) return { rules: out, weight, tried };
  // Perhaps the student tidied up afterwards. Compare by size instead.
  const vals = ev0.map((e) => (e.wrote.answer.value ? Q.toNumber(e.wrote.answer.value) : NaN));
  const small = cands.filter((c) => c.cost < 5);
  for (const t of small) for (const b of small) {
    if (t.out.every((v, i) => same(v, b.out[i]!))) continue;
    const hits = vals.filter((v, i) => b.out[i]! > 0 && same(v, t.out[i]! / b.out[i]!)).length;
    if (hits >= need) out.push(build(t, b, lean(t, 'top') + lean(b, 'bottom') + 1));
  }
  return { rules: out, weight, tried };
}

interface PlaceRule {
  readonly says: string;
  readonly cost: number;
  readonly places: (digits: number, p: Problem) => number;
}

const AFTER_FIRST: PlaceRule = { says: 'puts the point after the first digit', cost: 1, places: (d) => Math.max(1, String(d).length - 1) };
const IN_FRONT: PlaceRule = { says: 'puts “0.” in front', cost: 1, places: (d) => String(d).length };
const ONE: PlaceRule = { says: 'gives it one decimal place', cost: 1.6, places: () => 1 };
const TWO: PlaceRule = { says: 'gives it two decimal places', cost: 2, places: () => 2 };

const decimalAt = (digits: number, places: number): Answer => num(Q.q(digits, 10 ** places), Q.placePoint(digits, places));

/** Fraction to decimal: some digits, and somewhere to put the point. */
function pointRules(fam: Family, ev0: readonly Evidence[], probes: readonly Problem[]): Search {
  const rows = [...ev0.map((e) => fam.read(e.problem)), ...probes.map(fam.read)] as number[][];
  const cands = enumerate(rows, fam.parts, ['+', '-', 'gap', '×', 'join', 'max', 'min'], [1, 2], 2);
  const bottom = (p: Problem): number => (p.t === 'toDecimal' ? String(p.d).length : 1);
  const rules: PlaceRule[] = [
    AFTER_FIRST, IN_FRONT, ONE, TWO,
    { says: 'gives it as many decimal places as the bottom number has digits', cost: 2, places: (_, p) => bottom(p) },
    { says: 'gives it one fewer decimal place than the bottom number has digits', cost: 3, places: (_, p) => Math.max(1, bottom(p) - 1) },
  ];
  const out: Draft[] = [];
  for (const c of cands) {
    for (const r of rules) {
      const hits = ev0.filter((e, i) => {
        const d = c.out[i]!;
        return Number.isInteger(d) && d >= 0 && e.wrote.answer.value && same(Q.toNumber(e.wrote.answer.value), d / 10 ** r.places(d, e.problem));
      }).length;
      if (hits < enough(ev0.length)) continue;
      out.push({
        says: `${cap(verb(c.ex, fam.parts))}, then ${r.says}.`,
        cost: c.cost + r.cost,
        answer: (p) => {
          const xs = fam.read(p);
          if (!xs) return null;
          return silent(() => {
            const d = exact(c.ex, xs);
            if (d.d !== 1 || d.n < 0) throw new Q.NotExact('synth');
            return decimalAt(d.n, r.places(d.n, p));
          });
        },
        steps: (p) => {
          const xs = fam.read(p);
          return xs ? silent(() => { const d = exact(c.ex, xs); return [working(c.ex, xs), `${cap(r.says)}: ${Q.placePoint(d.n, r.places(d.n, p))}`]; }) ?? [] : [];
        },
      });
    }
  }
  return { rules: out, weight: weightOf(cands.map((c) => c.cost)) * weightOf(rules.map((r) => r.cost)), tried: cands.length * rules.length };
}

const sumOf = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
const folded = (op: Op, xs: readonly number[]): Q.Q => xs.slice(1).reduce((a, x) => applyOp(op, a, Q.q(x)), Q.q(xs[0]!));

/** Decimal arithmetic: what happens to the digits, and what happens to the point. */
function decimalRules(ev0: readonly Evidence[]): Search {
  const lits = (p: Problem): readonly Lit[] => (p.t === 'arith' ? p.xs : []);
  const op = (p: Problem): Op => (p.t === 'arith' ? p.op : '+');
  const places: PlaceRule[] = [
    { says: 'gives the answer as many decimal places as the numbers have altogether', cost: 1, places: (_, p) => sumOf(lits(p).map(placesOf)) },
    { says: 'gives the answer as many decimal places as the longest number', cost: 1.2, places: (_, p) => Math.max(...lits(p).map(placesOf)) },
    { says: 'gives the answer as many decimal places as the shortest number', cost: 2, places: (_, p) => Math.min(...lits(p).map(placesOf)) },
    AFTER_FIRST, IN_FRONT, ONE, TWO,
    { says: 'leaves the point out', cost: 1.5, places: () => 0 },
  ];
  const digits = (p: Problem): number | null =>
    silent(() => {
      const v = folded(op(p), lits(p).map(digitsOf));
      if (v.d !== 1) throw new Q.NotExact('synth');
      return v.n;
    });
  const out: Draft[] = places.map((r) => ({
    says: `Works it out as if the points weren’t there, then ${r.says}.`,
    cost: 2 + r.cost,
    answer: (p) => {
      const d = isDec(p) ? digits(p) : null;
      return d === null || d < 0 ? null : decimalAt(d, r.places(d, p));
    },
    steps: (p) => {
      const d = digits(p);
      if (d === null) return [];
      return [`${lits(p).map(digitsOf).join(` ${op(p)} `)} = ${d}`, `${cap(r.says)}: ${Q.placePoint(d, r.places(d, p))}`];
    },
  }));
  const wholePart = (l: Lit): number => (l.k === 'dec' ? Number(l.whole) : l.k === 'int' ? l.v : 0);
  const after = (l: Lit): number => (l.k === 'dec' ? Number(l.frac) : 0);
  const halves = (p: Problem): [number, number] | null =>
    silent(() => {
      const [w, f] = [folded(op(p), lits(p).map(wholePart)), folded(op(p), lits(p).map(after))];
      if (w.d !== 1 || f.d !== 1 || w.n < 0 || f.n < 0) throw new Q.NotExact('synth');
      return [w.n, f.n];
    });
  out.push({
    says: 'Treats each side of the point as its own calculation.',
    cost: 3,
    answer: (p) => {
      const h = isDec(p) ? halves(p) : null;
      if (!h) return null;
      const width = Math.max(String(h[1]).length, ...(op(p) === '+' || op(p) === '-' ? lits(p).map(placesOf) : [0]));
      return num(Q.add(Q.q(h[0]), Q.q(h[1], 10 ** width)), `${h[0]}.${String(h[1]).padStart(width, '0')}`);
    },
    steps: (p) => {
      const h = halves(p);
      return h ? [`Before the point: ${lits(p).map(wholePart).join(` ${op(p)} `)} = ${h[0]}`, `After the point: ${lits(p).map(after).join(` ${op(p)} `)} = ${h[1]}`] : [];
    },
  });
  return sift(out, ev0);
}

const fits = (f: Pick<Draft, 'answer'>, ev0: readonly Evidence[]): number => ev0.filter((e) => f.answer(e.problem)?.key === e.wrote.answer.key).length;

const cols = (v: number): number[] => String(v).split('').reverse().map(Number);

/** Whole-number column work: one idea per column, then a way of writing it down. */
function columnRules(ev0: readonly Evidence[]): Search {
  const ideas: { says: string; cost: number; ops: string; f: (x: number, y: number) => number }[] = [
    { says: 'adds each column', cost: 1, ops: '+', f: (x, y) => x + y },
    { says: 'adds each column and keeps only the last digit', cost: 1.6, ops: '+', f: (x, y) => (x + y) % 10 },
    { says: 'takes the smaller digit from the larger in each column', cost: 1.4, ops: '-', f: (x, y) => Math.abs(x - y) },
    { says: 'adds ten to a column that won’t go, without paying it back', cost: 1.8, ops: '-', f: (x, y) => (x >= y ? x - y : x + 10 - y) },
    { says: 'writes 0 in any column that won’t go', cost: 1.6, ops: '-', f: (x, y) => Math.max(0, x - y) },
    { says: 'writes the bottom digit in any column that won’t go', cost: 2, ops: '-', f: (x, y) => (x >= y ? x - y : y) },
    { says: 'writes the top digit in any column that won’t go', cost: 2, ops: '-', f: (x, y) => (x >= y ? x - y : x) },
    { says: 'adds each column', cost: 2.2, ops: '-×', f: (x, y) => x + y },
    { says: 'multiplies each column', cost: 1.4, ops: '×', f: (x, y) => x * y },
    { says: 'writes the bigger digit in each column', cost: 2.4, ops: '+-×', f: (x, y) => Math.max(x, y) },
    { says: 'writes the smaller digit in each column', cost: 2.4, ops: '+-×', f: (x, y) => Math.min(x, y) },
  ];
  const pair = (p: Problem): [number, number, Op] | null => {
    if (p.t !== 'arith' || p.xs.length !== 2) return null;
    const [a, b] = p.xs;
    return a?.k === 'int' && b?.k === 'int' && a.v >= 0 && b.v >= 0 && Math.max(a.v, b.v) >= 10 ? [a.v, b.v, p.op] : null;
  };
  const out: Draft[] = [];
  for (const c of ideas) {
    for (const full of [true, false]) {
      const totals = (p: Problem): number[] | null => {
        const ab = pair(p);
        if (!ab || !c.ops.includes(ab[2])) return null;
        const [xs, ys] = [cols(ab[0]), cols(ab[1])];
        return Array.from({ length: Math.max(xs.length, ys.length) }, (_, i) => c.f(xs[i] ?? 0, ys[i] ?? 0));
      };
      const put = (t: readonly number[]): number => (full ? Number([...t].reverse().join('')) : t.reduce((a, d, i) => a + d * 10 ** i, 0));
      out.push({
        says: `${cap(c.says)}${full ? '' : ', then adds the columns up properly'}.`,
        cost: 1.6 + c.cost + (full ? 0 : 0.8),
        answer: (p) => { const t = totals(p); return t ? num(Q.q(put(t))) : null; },
        steps: (p) => { const t = totals(p); return t ? [`Column by column, from the left: ${[...t].reverse().join(', ')}`] : []; },
      });
    }
  }
  return sift(out, ev0);
}

/** Comparing: which feature of the number does the student go by? */
function choiceRules(ev0: readonly Evidence[]): Search {
  const kind = familyOf(ev0[0]!.problem).id;
  const f = (l: Lit): { n: number; d: number } => asFrac(l) ?? { n: 0, d: 1 };
  const features: { more: string; less: string; cost: number; get: (l: Lit) => number; unit: (v: number) => string; tie?: 'same' }[] =
    kind === 'compare fractions'
      ? [
          { more: 'its bottom number is bigger', less: 'its bottom number is smaller', cost: 1, get: (l) => f(l).d, unit: (v) => `bottom is ${v}` },
          { more: 'its top number is bigger', less: 'its top number is smaller', cost: 1, get: (l) => f(l).n, unit: (v) => `top is ${v}` },
          { more: 'its top and bottom are further apart', less: 'its top and bottom are closer together', cost: 1.5, get: (l) => f(l).d - f(l).n, unit: (v) => `${v} apart`, tie: 'same' },
          { more: 'its top and bottom add up to more', less: 'its top and bottom add up to less', cost: 2, get: (l) => f(l).d + f(l).n, unit: (v) => `adds up to ${v}`, tie: 'same' },
          { more: 'its top times its bottom is more', less: 'its top times its bottom is less', cost: 2.6, get: (l) => f(l).d * f(l).n, unit: (v) => `multiplies to ${v}`, tie: 'same' },
        ]
      : kind === 'compare decimals'
        ? [
            { more: 'it has more digits after the point', less: 'it has fewer digits after the point', cost: 1, get: placesOf, unit: (v) => `${v} ${v === 1 ? 'digit' : 'digits'} after the point` },
            { more: 'the digits after the point make a bigger whole number', less: 'the digits after the point make a smaller whole number', cost: 1.4, get: (l) => (l.k === 'dec' ? Number(l.frac) : 0), unit: (v) => `reads as ${v}` },
            { more: 'all its digits together make a bigger whole number', less: 'all its digits together make a smaller whole number', cost: 1.6, get: digitsOf, unit: (v) => `reads as ${v}` },
            { more: 'its last digit is bigger', less: 'its last digit is smaller', cost: 1.8, get: (l) => digitsOf(l) % 10, unit: (v) => `ends in ${v}` },
            { more: 'it is a whole number', less: 'it is not a whole number', cost: 1.8, get: (l) => (l.k === 'int' ? 1 : 0), unit: (v) => (v ? 'a whole number' : 'not a whole number') },
            { more: 'its digits add up to more', less: 'its digits add up to less', cost: 2.6, get: (l) => sumOf(String(digitsOf(l)).split('').map(Number)), unit: (v) => `digits add up to ${v}` },
          ]
        : [{ more: 'the number without its sign is bigger', less: 'the number without its sign is smaller', cost: 1, get: (l) => Math.abs(value(l).n), unit: (v) => `${v} without its sign` }];
  const thing = kind === 'compare fractions' ? 'fraction' : kind === 'compare decimals' ? 'decimal' : 'number';
  const out: Draft[] = [];
  for (const ft of features) {
    for (const dir of [1, -1]) {
      out.push({
        says: `Thinks a ${thing} is bigger when ${dir > 0 ? ft.more : ft.less}.`,
        cost: 1.6 + ft.cost,
        answer: (p) => {
          if (p.t !== 'compare') return null;
          const s = dir * (p.want === 'largest' ? 1 : -1);
          const best = Math.max(...p.xs.map((x) => s * ft.get(x)));
          const top = p.xs.filter((x) => s * ft.get(x) === best);
          if (top.length === 1) return pick(top[0]!);
          // Nothing to choose between them by this rule. Either that settles it, or they fall back on size.
          return ft.tie === 'same' ? words('the same') : pick(top.reduce((a, b) => (Q.cmp(value(b), value(a)) * (p.want === 'largest' ? 1 : -1) > 0 ? b : a)));
        },
        steps: (p) => (p.t === 'compare' ? p.xs.map((x) => `${show(x)}: ${ft.unit(ft.get(x))}`) : []),
      });
    }
  }
  return sift(out, ev0);
}

/** Order of operations: which step does the student think comes first? */
function orderRules(ev0: readonly Evidence[]): Search {
  type Rank = Record<Op | '^', number>;
  const S: Rank = STANDARD;
  const beliefs: { says: string; cost: number; rank: Rank; brackets?: boolean; fromRight?: boolean }[] = [
    { says: 'Works from left to right, whatever the signs.', cost: 1, rank: { ...S, '×': 1, '÷': 1 } },
    { says: 'Works from right to left.', cost: 2, rank: { ...S, '×': 1, '÷': 1 }, fromRight: true },
    { says: 'Adds and subtracts first, then multiplies and divides.', cost: 1.6, rank: { ...S, '+': 2.5, '-': 2.5 } },
    { says: 'Always adds first.', cost: 1.6, rank: { ...S, '+': 2.8 } },
    { says: 'Always adds before subtracting.', cost: 1.6, rank: { ...S, '+': 1.5 } },
    { says: 'Always subtracts first.', cost: 2, rank: { ...S, '-': 2.8 } },
    { says: 'Always multiplies before dividing.', cost: 1.6, rank: { ...S, '×': 2.5 } },
    { says: 'Always divides before multiplying.', cost: 1.8, rank: { ...S, '÷': 2.5 } },
    { says: 'Reads past the parentheses, then follows the usual order.', cost: 1.6, rank: S, brackets: false },
    { says: 'Reads past the parentheses and works from left to right.', cost: 3.4, rank: { ...S, '×': 1, '÷': 1 }, brackets: false },
  ];
  const all = beliefs
    .map((b): Draft => ({
      says: b.says,
      cost: 1.6 + b.cost,
      answer: (p) => (p.t === 'expr' ? silent(() => num(evalWith(p.e, (o) => b.rank[o], b.brackets ?? true, b.fromRight ?? false))) : null),
      steps: (p) => {
        const log: string[] = [];
        if (p.t === 'expr') silent(() => evalWith(p.e, (o) => b.rank[o], b.brackets ?? true, b.fromRight ?? false, log));
        return log;
      },
    }));
  return sift(all, ev0);
}

/**
 * Searches for rules that reproduce most of the answers. All the evidence must
 * come from one family. `probes` are other questions of the same kind, used to
 * tell apart rules that only happen to agree so far.
 */
export function synthesise(ev0: readonly Evidence[], probes: readonly Problem[]): Found[] {
  if (!ev0.length) return [];
  const fam = familyOf(ev0[0]!.problem);
  const p = ev0[0]!.problem;
  const near = probes.filter((x) => familyOf(x).id === fam.id);
  let searches: Search[];
  if (fam.id === 'decimals') searches = [decimalRules(ev0)];
  else if (fam.id === 'order') searches = [orderRules(ev0)];
  else if (p.t === 'compare') searches = [choiceRules(ev0)];
  else if (p.t === 'toDecimal') searches = [pointRules(fam, ev0, near)];
  else if (p.t === 'simplify' || fam.id.startsWith('fractions')) searches = [fractionRules(fam, ev0, near)];
  else if (fam.id.startsWith('whole')) searches = [columnRules(ev0), numberRules(fam, ev0, near)];
  else if (fam.parts.length) searches = [numberRules(fam, ev0, near)];
  else searches = [];
  const space = Math.log2(searches.reduce((a, x) => a + x.weight, 0) || 1);
  const tried = searches.reduce((a, x) => a + x.tried, 0);
  return searches
    .flatMap((x) => x.rules)
    .filter((f) => fits(f, ev0) >= enough(ev0.length))
    // A rule learned from one kind of question has nothing to say about another.
    .map((f) => ({ ...f, cost: f.cost + Math.max(0, space), tried, answer: (q: Problem) => (familyOf(q).id === fam.id ? f.answer(q) : null) }))
    .sort((a, b) => a.cost - b.cost);
}
