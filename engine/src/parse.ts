/**
 * Turns a line from a worksheet into a typed problem.
 *
 * The parser never guesses. If a line is not something the engine can mark
 * exactly, it says so, and the line is left out of the score.
 */
import { type Lit, parseLit, value } from './literal.ts';
import { type Expr, type Linear, type Op, type Problem, solvable } from './problem.ts';

export interface Line {
  readonly raw: string;
  readonly problem: Problem | null;
  /** Why the line was skipped, in words a teacher can act on. */
  readonly why?: string;
}

const VULGAR: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5',
  '⅙': '1/6', '⅚': '5/6', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅑': '1/9', '⅒': '1/10',
};
const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function normalise(raw: string): string {
  let s = raw
    .replace(/\\\(|\\\)|\$|\\left|\\right/g, ' ')
    .replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, ' $1/$2 ')
    .replace(/\\times|\\cdot/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\square|\\Box/g, '□')
    .replace(/\\%/g, '%')
    .replace(/[−–—]/g, '-')
    .replace(/[·∙⋅*]/g, '×')
    .replace(/[“”"]/g, '')
    .replace(/[\u00a0\u2009\u202f\t]/g, ' ');
  s = s.replace(/(\d?)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅑⅒])/g, (_, a: string, b: string) => (a ? `${a} ${VULGAR[b]}` : VULGAR[b]!));
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m) => `^${m.split('').map((c) => SUPS.indexOf(c)).join('')}`);
  // Every way of drawing an empty box becomes one symbol.
  s = s.replace(/☐|⬜|_+|\[ ?\]|\( ?\)/g, '□').replace(/(^|[=+\-×÷/(] ?)\?(?= ?[+\-×÷/=)]|$)/g, '$1□');
  // "3 x 4" is a sum, "3x + 4" is algebra.
  s = s.replace(/([\d)□]) ?[xX] ?(?=[\d(□.])/g, '$1 × ');
  // Question numbers: "1.", "2)", "Q3:", "(c)". A bare "3.5" must survive.
  s = s.replace(/^\s*(?:q(?:uestion)?\s*)?\(?(?:\d{1,2}|[a-h])[.):]\)?\s+(?=\S)/i, '');
  return s.replace(/\s+/g, ' ').trim();
}

const NUM = String.raw`-?(?:\d+ \d+\/\d+|\d+\/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d*\.\d+|\d+)`;
const BLANK = '□';

const n = (s: string): number => Number(s.replace(/,/g, ''));

/** Finds every number written in a stretch of text. */
export function literalsIn(s: string): Lit[] {
  const out: Lit[] = [];
  for (const m of s.matchAll(new RegExp(NUM, 'g'))) {
    const l = parseLit(m[0]);
    if (l) out.push(l);
  }
  return out;
}

export function parseLine(raw: string): Line {
  const s = normalise(raw);
  if (!s) return { raw, problem: null, why: 'Empty line' };
  let problem: Problem | null = null;
  try {
    problem = read(s);
  } catch {
    problem = null;
  }
  if (!problem) return { raw, problem: null, why: hint(s) };
  if (!solvable(problem)) return { raw, problem: null, why: 'This has no exact answer' };
  return { raw, problem };
}

export const parseQuiz = (text: string): Line[] =>
  text
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .map(parseLine);

/** Convenience for tests and data files, where a bad line is a mistake. */
export function parse(raw: string): Problem {
  const r = parseLine(raw);
  if (!r.problem) throw new Error(`cannot read "${raw}": ${r.why}`);
  return r.problem;
}

function hint(s: string): string {
  if (!/\d/.test(s)) return 'No numbers in this line';
  if (/graph|diagram|picture|shown|below|above/i.test(s)) return 'Needs a picture, so it can’t be checked from text';
  if (s.split(' ').length > 14) return 'Word problem. Try writing just the calculation';
  return 'Not a question type this can mark yet';
}

function read(s: string): Problem | null {
  const low = s.toLowerCase();
  return (
    readCompare(s, low) ??
    readRect(low) ??
    readStat(low) ??
    readConvert(low) ??
    readPercent(low) ??
    readFracOf(low) ??
    readAlgebra(s) ??
    readBlank(s) ??
    readSolve(s) ??
    readArithmetic(s)
  );
}

function readCompare(s: string, low: string): Problem | null {
  const m = /\b(larg(?:er|est)|bigg(?:er|est)|great(?:er|est)|high(?:er|est)|small(?:er|est)|least|low(?:er|est)|less)\b/.exec(low);
  if (!m) return null;
  const want = /^(small|least|low|less)/.test(m[1]!) ? 'smallest' : 'largest';
  const colon = s.indexOf(':');
  const xs = literalsIn(colon >= 0 ? s.slice(colon + 1) : s.slice(m.index + m[0].length));
  if (xs.length < 2 || xs.length > 8) return null;
  const keys = new Set(xs.map((x) => `${value(x).n}/${value(x).d}`));
  return keys.size === xs.length ? { t: 'compare', want, xs } : null;
}

function readRect(low: string): Problem | null {
  const want = /\barea\b/.test(low) ? 'area' : /\bperimeter\b/.test(low) ? 'perimeter' : null;
  if (!want) return null;
  if (/triang|circle|parallel|trapez/.test(low)) return null;
  const xs = literalsIn(low.replace(/(\d)\s*(?:cm|mm|km|m|in|ft)\b/g, '$1 '));
  if (/\bsquare (?:of|with) side/.test(low) || (/\bsquare\b/.test(low) && xs.length === 1)) xs.push(xs[0]!);
  const [w, h] = xs;
  if (xs.length !== 2 || w?.k !== 'int' || h?.k !== 'int' || w.v <= 0 || h.v <= 0) return null;
  return { t: 'rect', want, w: w.v, h: h.v };
}

function readStat(low: string): Problem | null {
  const m = /\b(mean|average|median|range)\b/.exec(low);
  if (!m) return null;
  const xs = literalsIn(low.slice(m.index)).map((l) => (l.k === 'int' ? l.v : NaN));
  if (xs.length < 2 || xs.length > 15 || xs.some(Number.isNaN)) return null;
  return { t: 'stat', want: m[1] === 'average' ? 'mean' : (m[1] as 'mean' | 'median' | 'range'), xs };
}

function readConvert(low: string): Problem | null {
  const m = new RegExp(`(\\d+)\\/(\\d+) (?:as|to|into) an? decimal`).exec(low);
  if (m) return Number(m[2]) ? { t: 'toDecimal', n: n(m[1]!), d: n(m[2]!) } : null;
  const f = /^(?:simplify|reduce|cancel(?: down)?|write in (?:its )?(?:simplest|lowest) (?:form|terms))[: ]*(\d+)\/(\d+)$/.exec(low.replace(/[=?. ]+$/, ''));
  return f && Number(f[2]) ? { t: 'simplify', n: n(f[1]!), d: n(f[2]!) } : null;
}

function readPercent(low: string): Problem | null {
  const N = String.raw`[£$€₹]?\s?(\d[\d,]*)`;
  let m = new RegExp(`(\\d+) ?(?:%|percent) off(?: of)? ${N}(?![.\\d])`).exec(low);
  if (m) return { t: 'percentChange', dir: 'down', p: n(m[1]!), of: n(m[2]!) };
  m = new RegExp(`(increase|raise|decrease|reduce) ${N} by (\\d+) ?(?:%|percent)`).exec(low);
  if (m) return { t: 'percentChange', dir: /^(inc|rai)/.test(m[1]!) ? 'up' : 'down', p: n(m[3]!), of: n(m[2]!) };
  m = new RegExp(`(?<![.\\d])(\\d+) ?(?:%|percent) (?:of|×) ${N}(?![.\\d])`).exec(low);
  return m ? { t: 'percentOf', p: n(m[1]!), of: n(m[2]!) } : null;
}

function readFracOf(low: string): Problem | null {
  const m = /(?<![\d/] ?)(\d+)\/(\d+) of (\d[\d,]*)(?![.\d/])/.exec(low);
  return m && Number(m[2]) ? { t: 'fracOf', n: n(m[1]!), d: n(m[2]!), of: n(m[3]!) } : null;
}

const strip = (s: string): string =>
  s
    .replace(/^(?:what is|what's|find|work out|calculate|compute|evaluate|solve(?: for [a-z])?|simplify|expand(?: and simplify)?|multiply out|answer)\b[: ]*/i, '')
    .replace(/[.?]$/, '')
    .trim();

function readAlgebra(s: string): Problem | null {
  const e = strip(s).replace(/=\s*$/, '').replace(/ /g, '');
  let m = /^\(([a-z])([+-])(\d+)\)\^2$/i.exec(e);
  if (m) return Number(m[3]) ? { t: 'expand', form: 'square', b: (m[2] === '-' ? -1 : 1) * n(m[3]!) } : null;
  m = /^(\d+)\(([a-z])([+-])(\d+)\)$/i.exec(e);
  if (m) return Number(m[1]) && Number(m[4]) ? { t: 'expand', form: 'bracket', a: n(m[1]!), b: (m[3] === '-' ? -1 : 1) * n(m[4]!) } : null;
  // 3x + 4, 3x + 4 + 2x, 3x + 2x + 4
  m = /^(\d*)([a-z])\+(\d+)(?:\+(\d*)\2)?$/i.exec(e);
  const k = (t: string | undefined): number => (t === undefined ? 0 : t === '' ? 1 : n(t));
  if (m) return { t: 'collect', a: k(m[1]), b: n(m[3]!), c: k(m[4]) };
  m = /^(\d*)([a-z])\+(\d*)\2(?:\+(\d+))?$/i.exec(e);
  if (m) return { t: 'collect', a: k(m[1]), b: m[4] ? n(m[4]) : 0, c: k(m[3]) };
  return null;
}

function readBlank(s: string): Problem | null {
  const t = strip(s);
  let m = new RegExp(`^(\\d+) ?\\+ ?(\\d+) ?= ?${BLANK} ?\\+ ?(\\d+)$`).exec(t);
  if (m) return { t: 'balance', a: n(m[1]!), b: n(m[2]!), c: n(m[3]!) };
  m = new RegExp(`^(\\d+) ?\\+ ?(\\d+) ?= ?(\\d+) ?\\+ ?${BLANK}$`).exec(t);
  if (m) return { t: 'balance', a: n(m[1]!), b: n(m[2]!), c: n(m[3]!) };
  m = new RegExp(`^(?:${BLANK}|[A-Za-z]) ?/ ?(\\d+) ?= ?(\\d+)/(\\d+)`).exec(t);
  if (m) return n(m[1]!) && n(m[3]!) ? { t: 'proportion', b: n(m[1]!), c: n(m[2]!), d: n(m[3]!) } : null;
  m = new RegExp(`^(\\d+)/(\\d+) ?= ?(?:${BLANK}|[A-Za-z]) ?/ ?(\\d+)`).exec(t);
  if (m) return n(m[2]!) && n(m[3]!) ? { t: 'proportion', b: n(m[3]!), c: n(m[1]!), d: n(m[2]!) } : null;
  // "□ = 357 - 89" asks for exactly what "357 - 89" does.
  m = new RegExp(`^${BLANK} ?= ?([^${BLANK}=]+)$`).exec(t);
  return m ? readArithmetic(m[1]!.trim()) : null;
}

function readSolve(s: string): Problem | null {
  const t = strip(s).replace(/,? ?(?:what is the value of|find|what's|what is) [a-z]$/i, '').replace(/[.,]$/, '');
  const X = `(${BLANK}|[a-z])`;
  const letter = (c: string): string => (/^[a-z]$/i.test(c) ? c : '□');
  const make = (c: string, eq: Linear): Problem => ({ t: 'solve', letter: letter(c), eq });
  let m = new RegExp(`^${X} ?([+\\-×÷/]) ?(\\d[\\d,]*) ?= ?(-?\\d[\\d,]*)$`, 'i').exec(t);
  if (!m) {
    // 1059 = □ - 100
    const r = new RegExp(`^(-?\\d[\\d,]*) ?= ?${X} ?([+\\-×÷/]) ?(\\d[\\d,]*)$`, 'i').exec(t);
    if (r) m = [r[0]!, r[2]!, r[3]!, r[4]!, r[1]!] as unknown as RegExpExecArray;
  }
  if (m) {
    const a = n(m[3]!);
    const b = n(m[4]!);
    if (m[2] === '+') return make(m[1]!, { form: 'x+a', a, b });
    if (m[2] === '-') return make(m[1]!, { form: 'x-a', a, b });
    if (!a) return null;
    return make(m[1]!, m[2] === '×' ? { form: 'ax', a, b } : { form: 'x/a', a, b });
  }
  m = new RegExp(`^(\\d[\\d,]*) ?([+×]) ?${X} ?= ?(-?\\d[\\d,]*)$`, 'i').exec(t);
  if (m) return n(m[1]!) || m[2] === '+' ? make(m[3]!, { form: m[2] === '+' ? 'x+a' : 'ax', a: n(m[1]!), b: n(m[4]!) }) : null;
  m = /^(\d+) ?([a-z]) ?= ?(-?\d[\d,]*)$/i.exec(t);
  if (m) return n(m[1]!) ? make(m[2]!, { form: 'ax', a: n(m[1]!), b: n(m[3]!) }) : null;
  m = /^(\d+) ?([a-z]) ?([+-]) ?(\d+) ?= ?(-?\d[\d,]*)$/i.exec(t);
  if (m && n(m[1]!)) return make(m[2]!, { form: 'ax+b', a: n(m[1]!), b: (m[3] === '-' ? -1 : 1) * n(m[4]!), c: n(m[5]!) });
  return null;
}

// ── Arithmetic ──────────────────────────────────────────────────────────────

type Tok = { k: 'num'; lit: Lit } | { k: 'op'; op: Op | '^' } | { k: '(' } | { k: ')' };

function tokenise(src: string): Tok[] | null {
  const out: Tok[] = [];
  let s = src;
  const last = (): Tok | undefined => out[out.length - 1];
  const wantsNumber = (): boolean => !last() || last()!.k === 'op' || last()!.k === '(';
  while ((s = s.trimStart())) {
    let m = wantsNumber() ? new RegExp(`^${NUM}`).exec(s) : null;
    if (m) {
      const lit = parseLit(m[0]);
      if (!lit) return null;
      out.push({ k: 'num', lit });
      s = s.slice(m[0].length);
      continue;
    }
    m = /^[+\-×x÷/^()]/.exec(s);
    if (!m) return null;
    const c = m[0];
    s = s.slice(1);
    if (c === '(') {
      if (last() && !wantsNumber()) out.push({ k: 'op', op: '×' });
      out.push({ k: '(' });
    } else if (c === ')') out.push({ k: ')' });
    else if (wantsNumber()) return null;
    else out.push({ k: 'op', op: c === 'x' ? '×' : c === '/' ? '÷' : (c as Op | '^') });
  }
  return out;
}

const RANK: Record<string, number> = { '+': 1, '-': 1, '×': 2, '÷': 2, '^': 3 };

function buildTree(toks: Tok[]): Expr | null {
  let i = 0;
  const atom = (): Expr => {
    const t = toks[i++];
    if (!t) throw new Error('unexpected end');
    if (t.k === 'num') return { e: 'num', lit: t.lit };
    if (t.k !== '(') throw new Error('unexpected token');
    const x = climb(1);
    if (toks[i++]?.k !== ')') throw new Error('missing bracket');
    // (-8) is just a negative number wearing brackets.
    return x.e === 'num' ? x : { e: 'group', x };
  };
  const climb = (min: number): Expr => {
    let l = atom();
    for (;;) {
      const t = toks[i];
      if (t?.k !== 'op' || RANK[t.op]! < min) return l;
      i++;
      l = { e: 'bin', op: t.op, l, r: climb(RANK[t.op]! + 1) };
    }
  };
  const tree = climb(1);
  return i === toks.length ? tree : null;
}

/** A left-leaning chain of one operation, such as 3 + 4 + 5. */
function chain(e: Expr, op: Op): Lit[] | null {
  if (e.e === 'num') return [e.lit];
  if (e.e !== 'bin' || e.op !== op || e.r.e !== 'num') return null;
  const l = chain(e.l, op);
  return l && [...l, e.r.lit];
}

function readArithmetic(s: string): Problem | null {
  let t = strip(s).replace(new RegExp(`=\\s*${BLANK}?\\s*$`), '').trim();
  t = t.replace(/^(.*\d) (?:plus|add) (?=[\d.])/i, '$1 + ').replace(/^(.*\d) (?:minus|take away) (?=[\d.])/i, '$1 - ');
  t = t.replace(/^(.*\d) times (?=[\d.])/i, '$1 × ').replace(/^(.*\d) divided by (?=[\d.])/i, '$1 ÷ ');
  const toks = tokenise(t);
  if (!toks || toks.length < 3) return null;
  const e = buildTree(toks);
  if (!e || e.e !== 'bin') return null;
  if (e.op === '^') {
    if (e.l.e === 'num' && e.l.lit.k === 'int' && e.r.e === 'num' && e.r.lit.k === 'int') {
      const [base, exp] = [e.l.lit.v, e.r.lit.v];
      return base >= 0 && exp >= 0 && exp <= 6 ? { t: 'power', base, exp } : null;
    }
    return null;
  }
  const xs = chain(e, e.op);
  if (xs) return { t: 'arith', op: e.op, xs };
  return { t: 'expr', e };
}
