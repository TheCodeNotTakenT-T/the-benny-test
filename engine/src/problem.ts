/**
 * The kinds of question the engine understands, and the right answer to each.
 *
 * `solve` is the only place that knows the correct math. Everything in
 * `rules/` is a documented way of getting it wrong.
 */
import * as Q from './rational.ts';
import { type Lit, show, value } from './literal.ts';

export type Op = '+' | '-' | '×' | '÷';

export type Expr =
  | { readonly e: 'num'; readonly lit: Lit }
  | { readonly e: 'bin'; readonly op: Op | '^'; readonly l: Expr; readonly r: Expr }
  | { readonly e: 'group'; readonly x: Expr };

/** x + a = b, x - a = b, a·x = b, x ÷ a = b, a·x + b = c, a·x - b = c */
export type Linear =
  | { readonly form: 'x+a'; readonly a: number; readonly b: number }
  | { readonly form: 'x-a'; readonly a: number; readonly b: number }
  | { readonly form: 'ax'; readonly a: number; readonly b: number }
  | { readonly form: 'x/a'; readonly a: number; readonly b: number }
  | { readonly form: 'ax+b'; readonly a: number; readonly b: number; readonly c: number };

export type Problem =
  | { readonly t: 'arith'; readonly op: Op; readonly xs: readonly Lit[] }
  | { readonly t: 'expr'; readonly e: Expr }
  | { readonly t: 'compare'; readonly want: 'largest' | 'smallest'; readonly xs: readonly Lit[] }
  | { readonly t: 'power'; readonly base: number; readonly exp: number }
  | { readonly t: 'percentOf'; readonly p: number; readonly of: number }
  | { readonly t: 'percentChange'; readonly dir: 'up' | 'down'; readonly p: number; readonly of: number }
  | { readonly t: 'fracOf'; readonly n: number; readonly d: number; readonly of: number }
  | { readonly t: 'solve'; readonly eq: Linear; readonly letter: string }
  | { readonly t: 'balance'; readonly a: number; readonly b: number; readonly c: number }
  | { readonly t: 'proportion'; readonly b: number; readonly c: number; readonly d: number }
  | { readonly t: 'expand'; readonly form: 'square'; readonly b: number }
  | { readonly t: 'expand'; readonly form: 'bracket'; readonly a: number; readonly b: number }
  | { readonly t: 'collect'; readonly a: number; readonly b: number; readonly c: number }
  | { readonly t: 'rect'; readonly want: 'area' | 'perimeter'; readonly w: number; readonly h: number }
  | { readonly t: 'stat'; readonly want: 'mean' | 'median' | 'range'; readonly xs: readonly number[] }
  | { readonly t: 'toDecimal'; readonly n: number; readonly d: number }
  | { readonly t: 'simplify'; readonly n: number; readonly d: number };

/**
 * An answer keeps the text a student would write. `key` decides whether two
 * answers count as the same: 2/4 and 1/2 match, "7x" and "3x + 4" do not.
 */
export interface Answer {
  readonly text: string;
  readonly key: string;
  readonly value?: Q.Q;
}

export const num = (v: Q.Q, text?: string): Answer => ({ text: text ?? Q.showQ(v), key: `${v.n}/${v.d}`, value: v });
export const words = (text: string): Answer => ({ text, key: `w:${text.replace(/\s+/g, '')}` });
/** For "simplify" questions the form is the point, so 2/8 is not 1/4. */
export const asWritten = (n: number, d: number): Answer => ({ text: d === 1 ? `${n}` : `${n}/${d}`, key: `f:${n}/${d}` });
export const same = (a: Answer, b: Answer): boolean => a.key === b.key;

/** Writes a fraction answer the way it was asked for: 11/15, 4, or 3 3/8 when the question used mixed numbers. */
export function fracText(v: Q.Q, mixed = false): string {
  if (v.d === 1) return `${v.n}`;
  if (!mixed || v.n < v.d) return `${v.n}/${v.d}`;
  const whole = Math.floor(v.n / v.d);
  return `${whole} ${v.n - whole * v.d}/${v.d}`;
}

export function applyOp(op: Op | '^', a: Q.Q, b: Q.Q): Q.Q {
  switch (op) {
    case '+':
      return Q.add(a, b);
    case '-':
      return Q.sub(a, b);
    case '×':
      return Q.mul(a, b);
    case '÷':
      return Q.div(a, b);
    case '^':
      if (b.d !== 1) throw new Q.NotExact('fractional exponent');
      return Q.pow(a, b.n);
  }
}

export function evalExpr(e: Expr): Q.Q {
  switch (e.e) {
    case 'num':
      return value(e.lit);
    case 'group':
      return evalExpr(e.x);
    case 'bin':
      return applyOp(e.op, evalExpr(e.l), evalExpr(e.r));
  }
}

export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);
export const sorted = (xs: readonly number[]): number[] => [...xs].sort((a, b) => a - b);

export function median(xs: readonly number[]): Q.Q {
  const s = sorted(xs);
  return middle(s);
}

/** The middle of a list exactly as it is written, sorted or not. */
export function middle(s: readonly number[]): Q.Q {
  const m = s.length >> 1;
  return s.length % 2 ? Q.q(s[m]!) : Q.q(s[m - 1]! + s[m]!, 2);
}

/** Plain text for a linear expression ax + b. */
export function linearText(a: number, b: number, letter = 'x'): string {
  const x = a === 0 ? '' : a === 1 ? letter : `${a}${letter}`;
  if (!x) return `${b}`;
  if (b === 0) return x;
  return `${x} ${b < 0 ? '-' : '+'} ${Math.abs(b)}`;
}

const best = (xs: readonly Lit[], want: 'largest' | 'smallest'): Lit =>
  xs.reduce((a, b) => {
    const c = Q.cmp(value(b), value(a));
    return (want === 'largest' ? c > 0 : c < 0) ? b : a;
  });

export const pick = (l: Lit): Answer => ({ text: show(l), key: num(value(l)).key, value: value(l) });

/** The right answer. */
export function solve(p: Problem): Answer {
  switch (p.t) {
    case 'arith': {
      const v = p.xs.slice(1).reduce((a, x) => applyOp(p.op, a, value(x)), value(p.xs[0]!));
      const fractional = p.xs.some((x) => x.k === 'frac' || x.k === 'mixed');
      return num(v, fractional ? fracText(v, p.xs.some((x) => x.k === 'mixed')) : undefined);
    }
    case 'expr':
      return num(evalExpr(p.e));
    case 'compare':
      return pick(best(p.xs, p.want));
    case 'power':
      return num(Q.pow(Q.q(p.base), p.exp));
    case 'percentOf':
      return num(Q.q(p.p * p.of, 100));
    case 'percentChange':
      return num(Q.q(p.of * (100 + (p.dir === 'up' ? p.p : -p.p)), 100));
    case 'fracOf':
      return num(Q.q(p.n * p.of, p.d));
    case 'solve': {
      const { eq } = p;
      switch (eq.form) {
        case 'x+a':
          return num(Q.q(eq.b - eq.a));
        case 'x-a':
          return num(Q.q(eq.b + eq.a));
        case 'ax':
          return num(Q.q(eq.b, eq.a));
        case 'x/a':
          return num(Q.q(eq.b * eq.a));
        case 'ax+b':
          return num(Q.q(eq.c - eq.b, eq.a));
      }
      break;
    }
    case 'balance':
      return num(Q.q(p.a + p.b - p.c));
    case 'proportion':
      return num(Q.q(p.c * p.b, p.d));
    case 'expand':
      return p.form === 'square'
        ? words(`x² ${p.b < 0 ? '-' : '+'} ${Math.abs(2 * p.b)}x + ${p.b * p.b}`)
        : words(linearText(p.a, p.a * p.b));
    case 'collect':
      return words(linearText(p.a + p.c, p.b));
    case 'rect':
      return num(Q.q(p.want === 'area' ? p.w * p.h : 2 * (p.w + p.h)));
    case 'stat':
      if (p.want === 'mean') return num(Q.q(sum(p.xs), p.xs.length));
      if (p.want === 'median') return num(median(p.xs));
      return num(Q.q(Math.max(...p.xs) - Math.min(...p.xs)));
    case 'toDecimal':
      return num(Q.q(p.n, p.d));
    case 'simplify': {
      const v = Q.q(p.n, p.d);
      return asWritten(v.n, v.d);
    }
  }
  throw new Error('unreachable');
}

/** Whether every step of the right answer is exact (rules out ÷0 and the like). */
export function solvable(p: Problem): boolean {
  try {
    solve(p);
    return true;
  } catch {
    return false;
  }
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
export const superscript = (n: number): string => String(n).split('').map((c) => SUP[c] ?? c).join('');

const signed = (l: Lit, first: boolean): string => {
  const s = show(l);
  return !first && s.startsWith('-') ? `(${s})` : s;
};

export function exprText(e: Expr): string {
  switch (e.e) {
    case 'num':
      return signed(e.lit, true);
    case 'group':
      return `(${exprText(e.x)})`;
    case 'bin':
      if (e.op === '^' && e.r.e === 'num' && e.r.lit.k === 'int') return `${exprText(e.l)}${superscript(e.r.lit.v)}`;
      return `${exprText(e.l)} ${e.op} ${exprText(e.r)}`;
  }
}

export function linearEq(eq: Linear, x: string): string {
  switch (eq.form) {
    case 'x+a':
      return `${x} + ${eq.a} = ${eq.b}`;
    case 'x-a':
      return `${x} - ${eq.a} = ${eq.b}`;
    case 'ax':
      return x === '□' ? `${eq.a} × □ = ${eq.b}` : `${eq.a}${x} = ${eq.b}`;
    case 'x/a':
      return `${x} ÷ ${eq.a} = ${eq.b}`;
    case 'ax+b':
      return `${linearText(eq.a, eq.b, x)} = ${eq.c}`;
  }
}

/** One canonical line of text per problem. `parse(prompt(p))` gives `p` back. */
export function prompt(p: Problem): string {
  switch (p.t) {
    case 'arith':
      return p.xs.map((x, i) => signed(x, i === 0)).join(` ${p.op} `);
    case 'expr':
      return exprText(p.e);
    case 'compare':
      return `Which is ${p.want}: ${p.xs.map(show).join(', ')}?`;
    case 'power':
      return `${p.base}${superscript(p.exp)}`;
    case 'percentOf':
      return `${p.p}% of ${p.of}`;
    case 'percentChange':
      return `${p.dir === 'up' ? 'Increase' : 'Decrease'} ${p.of} by ${p.p}%`;
    case 'fracOf':
      return `${p.n}/${p.d} of ${p.of}`;
    case 'solve':
      return `Solve ${linearEq(p.eq, p.letter)}`;
    case 'balance':
      return `${p.a} + ${p.b} = □ + ${p.c}`;
    case 'proportion':
      return `□/${p.b} = ${p.c}/${p.d}`;
    case 'expand':
      return p.form === 'square'
        ? `Expand (x ${p.b < 0 ? '-' : '+'} ${Math.abs(p.b)})²`
        : `Expand ${p.a}(${linearText(1, p.b)})`;
    case 'collect':
      return `Simplify ${linearText(p.a, p.b)}${p.c ? ` + ${linearText(p.c, 0)}` : ''}`;
    case 'rect':
      return `${p.want === 'area' ? 'Area' : 'Perimeter'} of a ${p.w} by ${p.h} rectangle`;
    case 'stat':
      return `Find the ${p.want} of ${p.xs.join(', ')}`;
    case 'toDecimal':
      return `Write ${p.n}/${p.d} as a decimal`;
    case 'simplify':
      return `Simplify ${p.n}/${p.d}`;
  }
}
