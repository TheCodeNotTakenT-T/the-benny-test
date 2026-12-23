/**
 * Turns a line from a worksheet into a typed problem.
 *
 * The parser never guesses. If a line is not something the engine can grade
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
    .replace(/^\s*[•●▪◦‣·*]\s+/, '')
    .replace(/[([]\s*\d+\s*(?:points?|pts?\.?|marks?)\s*[)\]]/gi, ' ')
    .replace(/\\\(|\\\)|\$|\\left|\\right/g, ' ')
    .replace(/\\d?frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, ' $1/$2 ')
    .replace(/\\times|\\cdot/g, '×')
    .replace(/\\div/g, '÷')
    .replace(/\\square|\\Box/g, '□')
    .replace(/\\%/g, '%')
    .replace(/[−–—]/g, '-')
    .replace(/[·∙⋅*]/g, '×')
    .replace(/[⁄∕]/g, '/')
    .replace(/[“”"\u200b\ufeff]/g, '')
    .replace(/[\u00a0\u2009\u202f\t]/g, ' ');
  s = s.replace(/(\d?)([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅑⅒])/g, (_, a: string, b: string) => (a ? `${a} ${VULGAR[b]}` : VULGAR[b]!));
  s = s.replace(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m) => `^${m.split('').map((c) => SUPS.indexOf(c)).join('')}`);
  // Every way of drawing an empty box becomes one symbol.
  s = s.replace(/☐|⬜|_+|\[ ?\]|\( ?\)/g, '□').replace(/(^|[=+\-×÷/(] ?)\?(?= ?[+\-×÷/=)]|$)/g, '$1□');
  // "3x4" and "3 x -4" are sums. "3x + 4" and "3x-4" are algebra.
  s = s.replace(/([\d)□]) ?[xX] ?(?=[\d□.])/g, '$1 × ').replace(/([\d)□]) [xX] (?=\(|-[\d.])/g, '$1 × ');
  // Question numbers: "1.", "2)", "Q3", "#4", "(c)", "___ 5.". A bare "3.5" must survive.
  s = s.replace(/^\s*(?:□ ?)?(?:(?:q|question|problem|#)\s*\d{1,2}[.):]?|\(?(?:\d{1,2}|[a-h])[.):]\)?)\s+(?=\S)/i, '');
  return s.replace(/\s+/g, ' ').trim();
}

const NUM = String.raw`-?(?:\d+ \d+\/\d+|\d+\/\d+|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d*\.\d+|\d+)`;
const BLANK = '□';

const n = (s: string): number => Number(s.replace(/,/g, ''));

/** Thrown when it's clear what a line asks, and just as clear that it can't be graded. */
class Refused extends Error {}

/** Every number written in a stretch of text. All of them, or none: skipping one would change the question. */
function literalsIn(s: string): Lit[] {
  return (s.match(new RegExp(NUM, 'g')) ?? []).map((m) => {
    const l = parseLit(m);
    if (!l) throw new Refused('One of these numbers can’t be worked with exactly');
    return l;
  });
}

export function parseLine(raw: string): Line {
  const s = normalise(raw);
  if (!s) return { raw, problem: null, why: 'Empty line' };
  let problem: Problem | null = null;
  try {
    problem = read(s);
  } catch (e) {
    if (e instanceof Refused) return { raw, problem: null, why: e.message };
  }
  if (!problem) return { raw, problem: null, why: hint(s) };
  if (!solvable(problem)) return { raw, problem: null, why: 'This has no exact answer' };
  return { raw, problem };
}

/** "B) 5/4" on a line of its own is a choice. It belongs to the question above it. */
const CHOICE = /^\s*\(?[a-e][.)]\s*[-−–]?\s?\$?(?:\d+ )?[\d.,]+(?:\/\d+)?\s?%?\s*$/i;

/** One question per line. Worksheets in two columns put a tab or a wide gap before the next number. */
export function parseQuiz(text: string): Line[] {
  const rows = text.split(/\r?\n|(?:\t| {3,})(?=\(?\d{1,2}[.)]\s)/).filter((l) => l.trim());
  const out: Line[] = [];
  for (let i = 0; i < rows.length; i++) {
    let last = i;
    while (CHOICE.test(rows[last + 1] ?? '')) last++;
    let line = parseLine(rows[i]!);
    // "Which is greatest?" keeps its numbers in the choices.
    if (!line.problem && last - i >= 2) {
      const { problem } = parseLine(rows.slice(i, last + 1).join(' '));
      if (problem) line = { raw: rows[i]!, problem };
    }
    out.push(line);
    if (line.problem && last - i >= 2) i = last;
  }
  return out;
}

/** Convenience for tests and data files, where a bad line is a mistake. */
export function parse(raw: string): Problem {
  const r = parseLine(raw);
  if (!r.problem) throw new Error(`cannot read "${raw}": ${r.why}`);
  return r.problem;
}

function hint(s: string): string {
  if (!/\d/.test(s)) return 'No numbers in this line';
  if (/^-?[\d.,/ ]+%?$/.test(s)) return 'Just a number, with nothing to work out';
  if (/graph|diagram|picture|shown|below|above/i.test(s)) return 'Needs a picture, so it can’t be checked from text';
  if (/\border\b(?! of\b)|\barrange\b|\b(?:larg|great|bigg|high|small|low)est (?:to|first)\b|\bleast (?:to|first)\b|scending\b/i.test(s)) return 'Asks for an order. “Which is largest?” works';
  if (/\bcompare\b|[<>]/i.test(s)) return 'Try “Which is larger?” with the same numbers';
  if (/^[^a-z=□]+= ?-?[\d./, ]+$/i.test(s)) return 'Already has an answer. Delete everything after the equals sign';
  if (/\d.*[a-z\d]\. [A-Z].*\?$/.test(s) || s.split(' ').length > 14 || /\bhow (?:many|much|far|fast|long|old)\b/i.test(s)) return 'Word problem. Try writing just the calculation';
  return 'Not a question type this can grade yet';
}

/** "Explain your answer" doesn't change what the answer is. "Round your answer" does. */
const TAIL = /(?<=[\d?.)=□]) ?(?:explain|show|justify|how do you know|(?:write|give|leave|simplify) your (?:final )?answer)\b(?!.*(?:round|nearest|estimat|percent))[^\d□]*$/i;

/** "A) 5/4 B) 4/6", after a question on the same line. */
const CHOICES = / \(?a[.)] .+ \(?b[.)] .+$/i;

function read(line: string): Problem | null {
  const s = line.replace(TAIL, '');
  return (CHOICES.test(s) ? readOne(s.replace(CHOICES, '')) : null) ?? readOne(s);
}

function readOne(s: string): Problem | null {
  const low = s.toLowerCase();
  return (
    readCompare(low) ??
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

// A keyword and some numbers aren't enough. "The greatest common factor of 12 and
// 18" has "greatest" and two numbers in it, and isn't about which one is larger.
// So these readers only accept a line when every word in it is accounted for.

const FILLER =
  'what whats s which is are was the a an of in to and or one these those this that them following number numbers fraction fractions decimal decimals ' +
  'value values find work out calculate compute evaluate give write down circle tick choose pick select underline name state your answer please question';

/** Units change nothing. "Million", "dozen" and "twice" would, so only these may follow a number. */
const UNIT =
  '(?:[cmk]?m|in|ft|yd|mi|k?g|lbs?|oz|m?l|inch(?:es)?|feet|foot|yards?|miles?|(?:centi|milli|kilo)?met(?:er|re)s?|(?:kilo)?grams?|pounds?|ounces?|lit(?:er|re)s?|dollars?|cents?|minutes?|hours?|days?|people|students|units?)\\b';

/** True when nothing is left in this text that could change what the line asks. */
function plain(rest: string, also = ''): boolean {
  const known = new Set(`${FILLER} ${also}`.split(' '));
  return /^[a-z .,:;?!'’()=]*(?:[.:?=] ?□)?[ .]*$/.test(rest) && (rest.match(/[a-z]+/g) ?? []).every((w) => known.has(w));
}

/** The same, for the text on both sides of the part that was read. */
const alone = (low: string, m: RegExpExecArray, also = ''): boolean =>
  plain(low.slice(0, m.index), also) && plain(low.slice(m.index + m[0].length).replace(new RegExp(`^ ?${UNIT}`), ''), also);

/** Numbers in a row, with nothing between them but commas, "and" and "or". */
const LIST = new RegExp(`(?<![\\d.,/])${NUM}(?:(?: ?[,;] ?| )(?:(?:and|or|&) )?${NUM})+`);

/** Splits a line into its list of numbers and everything else. "Which of these three numbers" and "A)" are not part of the list. */
function listIn(low: string): { list: string; rest: string } | null {
  const line = low
    .replace(/\b(?:\d|two|three|four|five|six) (?=(?:numbers|fractions|decimals|values)\b)/g, '')
    .replace(/(?:^|[ ,;:?]+)\(?[a-e][.)] ?(?=[-.\d])/g, ', ')
    .replace(/ +/g, ' ');
  const list = LIST.exec(line)?.[0];
  return list && !/(?<![\d.])0\d/.test(list) ? { list, rest: line.replace(list, ' ') } : null; // 1 000 is one number in some countries
}

function readCompare(low: string): Problem | null {
  const asks = low.match(/\b(?:larg(?:er|est)|bigg(?:er|est)|great(?:er|est)|high(?:er|est)|small(?:er|est)|least|low(?:er|est)|less)\b/g);
  const l = asks?.length === 1 ? listIn(low) : null;
  if (!l || !plain(l.rest.replace(asks![0]!, ' '), 'has have from list pair amount')) return null;
  const xs = literalsIn(l.list);
  if (xs.length < 2 || xs.length > 8) return null;
  const keys = new Set(xs.map((x) => `${value(x).n}/${value(x).d}`));
  if (keys.size < xs.length) throw new Refused('Two of these numbers are equal');
  return { t: 'compare', want: /^(small|least|low|less)/.test(asks![0]!) ? 'smallest' : 'largest', xs };
}

/** "An area of 24" tells you the area, and "what is its width" asks for a side. */
const BACKWARD = new RegExp(`\\b(?:area|perimeter)(?: of (?:a|the|this) (?:rectangle|square)(?= is| =|:))?(?: of| is| =|:)? \\d+\\b(?! ?(?:${UNIT})? ?(?:by|×))|\\b(?:what|what's|what is|find|calculate|work out) (?:the |its |a |each )?(?:length|width|height|side)`);

function readRect(low: string): Problem | null {
  const asks = low.match(/\b(?:area|perimeter)\b/g);
  if (asks?.length !== 1 || BACKWARD.test(low)) return null;
  const line = low.replace(new RegExp(`(?<=\\d) ?${UNIT}`, 'g'), ' ').replace(/(?<=\d) *× *(?=\d)/g, ' by ');
  if (!plain(line.replace(new RegExp(NUM, 'g'), ' '), 'area perimeter rectangle rectangular square by with side sides length width height long wide tall high it its has measures measuring dimensions units')) return null;
  const xs = literalsIn(line);
  if (xs.length === 1 && /\bsquare\b/.test(low) && !/\brectang/.test(low)) xs.push(xs[0]!);
  const [w, h] = xs;
  if (xs.length !== 2 || w?.k !== 'int' || h?.k !== 'int' || w.v <= 0 || h.v <= 0) return null;
  return { t: 'rect', want: asks[0] as 'area' | 'perimeter', w: w.v, h: h.v };
}

function readStat(low: string): Problem | null {
  const asks = low.match(/\b(?:mean|average|median|range)\b/g);
  const l = asks?.length === 1 ? listIn(low) : null;
  if (!l || !plain(l.rest.replace(asks![0]!, ' '), 'for data set list scores')) return null;
  const xs = literalsIn(l.list).map((x) => (x.k === 'int' ? x.v : NaN));
  if (xs.length < 2 || xs.length > 15 || xs.some(Number.isNaN)) return null;
  return { t: 'stat', want: asks![0] === 'average' ? 'mean' : (asks![0] as 'mean' | 'median' | 'range'), xs };
}

function readConvert(low: string): Problem | null {
  const m = /(\d+)\/(\d+) (?:as|to|into) an? decimal|(?<=an? decimal[:.]? )(\d+)\/(\d+)(?![\d/])/.exec(low);
  if (m) return Number(m[2] ?? m[4]) && alone(low, m, 'convert change express turn rewrite as into decimal') ? { t: 'toDecimal', n: n((m[1] ?? m[3])!), d: n((m[2] ?? m[4])!) } : null;
  const f = /(?<![\d/])(\d+)\/(\d+)(?![\d/])/.exec(low);
  if (!f || !Number(f[2]) || /^is\b/.test(low) || !/\b(?:simplify|simplified|simplest|reduced?|cancel|lowest)\b/.test(low)) return null;
  return alone(low, f, 'simplify simplified simplest reduce reduced cancel down fully lowest form terms as its') ? { t: 'simplify', n: n(f[1]!), d: n(f[2]!) } : null;
}

function readPercent(low: string): Problem | null {
  const N = String.raw`[£$€₹]?\s?(\d[\d,]*)`;
  const price = 'how much take new sale price cost amount result total';
  let m = new RegExp(`(\\d+) ?(?:%|percent) off(?: of)? ${N}(?!\\.?\\d)`).exec(low);
  if (m) return alone(low, m, price) ? { t: 'percentChange', dir: 'down', p: n(m[1]!), of: n(m[2]!) } : null;
  m = new RegExp(`(increase|raise|decrease|reduce) ${N} by (\\d+) ?(?:%|percent)`).exec(low);
  if (m) return alone(low, m, price) ? { t: 'percentChange', dir: /^(inc|rai)/.test(m[1]!) ? 'up' : 'down', p: n(m[3]!), of: n(m[2]!) } : null;
  m = new RegExp(`(?<![.\\d])(\\d+) ?(?:%|percent) (?:of|×) ${N}(?!\\.?\\d)`).exec(low);
  return m && alone(low, m, 'how much') ? { t: 'percentOf', p: n(m[1]!), of: n(m[2]!) } : null;
}

function readFracOf(low: string): Problem | null {
  const m = /(?<![\d/] ?)(\d+)\/(\d+) of (\d[\d,]*)(?!\.?\d|\/)/.exec(low);
  return m && Number(m[2]) && alone(low, m, 'how much') ? { t: 'fracOf', n: n(m[1]!), d: n(m[2]!), of: n(m[3]!) } : null;
}

/** All the ways a worksheet says "work this out" before the part that matters. */
const ASK = new RegExp(
  `^(?:${[
    'fill in the (?:blank|box|missing number)s?',
    '(?:find )?the missing number',
    'what (?:missing )?number (?:goes in the (?:blank|box)|makes (?:this|the equation|the number sentence) true)',
    '(?:add|subtract|multiply|divide|(?:find )?(?:the|each) (?:sum|difference|product|quotient))(?=[:.])',
    "(?:what is|what's|find|work out|calculate|compute|evaluate|how much is|solve|simplify|expand(?: and simplify)?|multiply out|combine like terms|answer)" +
      '(?: the value of)?(?: (?:the|each|this) (?:expression|equation))?(?: for [a-z](?: in)?| [a-z](?::| in| if| when))?',
  ].join('|')})(?![a-z])(?:[:? ]|\\.(?!\\d))*`,
  'i',
);

const strip = (s: string): string => s.replace(ASK, '').replace(/[.?]$/, '').replace(/ in (?:its )?(?:simplest|lowest) (?:form|terms)$/i, '').trim();

function readAlgebra(s: string): Problem | null {
  const e = strip(s).replace(/=\s*$/, '').replace(/(?<!\d) | (?!\d)/g, '');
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

/** "What is the value of A?" after an equation. */
const equation = (s: string): string => strip(s).replace(/,? ?(?:for|what is the value of|find|what's|what is) [a-z]$/i, '').replace(/[.,]$/, '');

function readBlank(s: string): Problem | null {
  const t = equation(s);
  let m = new RegExp(`^(\\d+) ?\\+ ?(\\d+) ?= ?${BLANK} ?\\+ ?(\\d+)$`).exec(t);
  if (m) return { t: 'balance', a: n(m[1]!), b: n(m[2]!), c: n(m[3]!) };
  m = new RegExp(`^(\\d+) ?\\+ ?(\\d+) ?= ?(\\d+) ?\\+ ?${BLANK}$`).exec(t);
  if (m) return { t: 'balance', a: n(m[1]!), b: n(m[2]!), c: n(m[3]!) };
  m = new RegExp(`^(?:${BLANK}|[A-Za-z]) ?/ ?(\\d+) ?= ?(\\d+)/(\\d+)$`).exec(t);
  if (m) return n(m[1]!) && n(m[3]!) ? { t: 'proportion', b: n(m[1]!), c: n(m[2]!), d: n(m[3]!) } : null;
  m = new RegExp(`^(\\d+)/(\\d+) ?= ?(?:${BLANK}|[A-Za-z]) ?/ ?(\\d+)$`).exec(t);
  if (m) return n(m[2]!) && n(m[3]!) ? { t: 'proportion', b: n(m[3]!), c: n(m[1]!), d: n(m[2]!) } : null;
  // "□ = 357 - 89" asks for exactly what "357 - 89" does.
  m = new RegExp(`^${BLANK} ?= ?([^${BLANK}=]+)$`).exec(t);
  return m ? readArithmetic(m[1]!.trim()) : null;
}

function readSolve(s: string): Problem | null {
  const t = equation(s);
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
    m = /^[+\-×÷/^()]/.exec(s);
    if (!m) return null;
    const c = m[0];
    s = s.slice(1);
    if (c === '(') {
      if (last() && !wantsNumber()) out.push({ k: 'op', op: '×' });
      out.push({ k: '(' });
    } else if (c === ')') out.push({ k: ')' });
    else if (wantsNumber()) return null;
    else out.push({ k: 'op', op: c === '/' ? '÷' : (c as Op | '^') });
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

/** Sums in words. "Subtract 28 from 45" is 45 - 28. */
const SAID = [
  ['add (?:together )?A (?:and|to) B', '$1 + $2'], ['(?:the )?(?:sum|total) of A and B', '$1 + $2'], ['subtract A from B', '$2 - $1'],
  ['multiply A (?:by|and) B', '$1 × $2'], ['(?:the )?product of A and B', '$1 × $2'], ['divide A by B', '$1 ÷ $2'],
  ['A squared', '$1^2'], ['A cubed', '$1^3'],
].map(([words, sum]) => [new RegExp(`^${words!.replace(/[AB]\b/g, `(${NUM})`)}$`, 'i'), sum!] as const);

function readArithmetic(s: string): Problem | null {
  let t = strip(s).replace(new RegExp(`=\\s*${BLANK}?\\s*$`), '').trim();
  if (/\d\/\d+\/\d/.test(t)) return null; // A date, or a fraction of a fraction. Either way, not clear.
  for (const [words, sum] of SAID) t = t.replace(words, sum);
  const gap = new RegExp(`^(?:the )?difference between (${NUM}) and (${NUM})$`, 'i').exec(t);
  if (gap) {
    const [a, b] = literalsIn(t).map(value);
    t = a!.n * b!.d < b!.n * a!.d ? `${gap[2]} - ${gap[1]}` : `${gap[1]} - ${gap[2]}`;
  }
  t = t.replace(/^(.*\d) (?:plus|add) (?=-?[\d.])/i, '$1 + ').replace(/^(.*\d) (?:minus|take away) (?=-?[\d.])/i, '$1 - ');
  t = t.replace(/^(.*\d) (?:times|multiplied by) (?=-?[\d.])/i, '$1 × ').replace(/^(.*\d) divided by (?=-?[\d.])/i, '$1 ÷ ');
  const toks = tokenise(t);
  if (!toks || toks.length < 3) return null;
  const e = buildTree(toks);
  if (!e || e.e !== 'bin') return null;
  if (e.op === '^') {
    if (e.l.e === 'num' && e.l.lit.k === 'int' && e.r.e === 'num' && e.r.lit.k === 'int') {
      const [base, exp] = [e.l.lit.v, e.r.lit.v];
      return base >= 0 && exp >= 0 && exp <= 6 && base + exp ? { t: 'power', base, exp } : null;
    }
    return null;
  }
  const xs = chain(e, e.op);
  if (xs) return { t: 'arith', op: e.op, xs };
  return { t: 'expr', e };
}
