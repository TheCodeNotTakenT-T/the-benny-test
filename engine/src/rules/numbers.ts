import { type Lit, value } from '../literal.ts';
import { type Expr, type Op, type Problem, applyOp, evalExpr, num, pick, superscript } from '../problem.ts';
import * as Q from '../rational.ts';
import type { Rule } from './types.ts';

// ── Negative numbers ────────────────────────────────────────────────────────

const intOf = (l: Lit | undefined): number | null => (l?.k === 'int' ? l.v : null);

/** Two whole numbers where a sign matters, in the question or in the answer. */
function signedPair(p: Problem, ops: string): { op: Op; a: number; b: number } | null {
  if (p.t !== 'arith' || p.xs.length !== 2 || !ops.includes(p.op)) return null;
  const [a, b] = [intOf(p.xs[0]), intOf(p.xs[1])];
  if (a === null || b === null) return null;
  return a < 0 || b < 0 || (p.op === '-' && a < b) ? { op: p.op, a, b } : null;
}

export const negativeRules: Rule[] = [
  {
    id: 'neg-two-make-positive',
    topic: 'negatives',
    name: 'Two negatives always make a positive',
    voice: 'There are two minuses, so it turns into a plus: −3 and −5 is 8.',
    origin: 'It is a real rule for multiplying, usually taught as a chant with no mention of where it stops.',
    sources: ['makonye', 'rittle-johnson', 'malrulelib'],
    answer(p) {
      const r = signedPair(p, '+-×÷');
      if (!r) return null;
      if (r.a < 0 && r.b < 0) return num(r.op === '+' || r.op === '-' ? Q.q(-r.a - r.b) : applyOp(r.op, Q.q(-r.a), Q.q(-r.b)));
      return num(applyOp(r.op, Q.q(r.a), Q.q(r.b)));
    },
  },
  {
    id: 'neg-sign-later',
    topic: 'negatives',
    name: 'Does the sum first, puts the minus back after',
    voice: '8 and 5 is 13. There was a minus, so −13.',
    origin: 'Working without the signs is easier, and for −3 + −5 it is a perfectly good method.',
    sources: ['rittle-johnson'],
    answer(p) {
      const r = signedPair(p, '+-');
      if (!r || (r.a >= 0 && r.b >= 0)) return null;
      const [a, b] = [Math.abs(r.a), Math.abs(r.b)];
      const v = r.op === '+' ? a + b : Math.abs(a - b);
      return num(Q.q(-v));
    },
  },
  {
    id: 'neg-swap-to-fit',
    topic: 'negatives',
    name: 'Swaps the numbers so it works',
    voice: 'You can’t do 3 take away 8, so it must mean 8 take away 3.',
    origin: 'They were told for years that you can’t take a bigger number from a smaller one.',
    sources: ['bishop'],
    seen: '46 children aged 6 to 10 were asked for 3 − 5. Twenty got it wrong, and some of those answered 2.',
    answer(p) {
      const r = signedPair(p, '-');
      if (!r || r.a < 0 || r.b < 0) return null;
      return num(Q.q(Math.abs(r.a - r.b)));
    },
  },
  {
    id: 'neg-ignore-sign-compare',
    topic: 'negatives',
    name: 'Ignores the minus when comparing',
    voice: '−7 is bigger than −3, because 7 is bigger than 3.',
    origin: 'The size of the number is easy to see. That below zero runs the other way has to be learned.',
    sources: ['whitacre', 'b-neg-order'],
    seen: 'In one study, 71% of first graders ignored the minus sign at first and treated −5 as 5.',
    answer(p) {
      if (p.t !== 'compare' || !p.xs.every((x) => x.k === 'int') || !p.xs.some((x) => value(x).n < 0)) return null;
      const sign = p.want === 'largest' ? 1 : -1;
      return pick(p.xs.reduce((a, b) => (sign * (Math.abs(value(b).n) - Math.abs(value(a).n)) > 0 ? b : a)));
    },
  },
];

// ── Order of operations ─────────────────────────────────────────────────────

/** A mixed calculation laid out left to right, brackets kept as units. */
interface Flat {
  readonly nums: readonly (Q.Q | Expr)[];
  readonly ops: readonly (Op | '^')[];
}

function flatten(e: Expr): Flat {
  if (e.e !== 'bin') return { nums: [e.e === 'num' ? value(e.lit) : e], ops: [] };
  const [l, r] = [flatten(e.l), flatten(e.r)];
  return { nums: [...l.nums, ...r.nums], ops: [...l.ops, e.op, ...r.ops] };
}

/** Works out a calculation using any belief about which operation goes first. Each step taken is added to `log`. */
export function evalWith(e: Expr, rank: (op: Op | '^') => number, brackets = true, fromRight = false, log?: string[]): Q.Q {
  const open = (x: Expr): Expr => (x.e === 'group' ? open(x.x) : x.e === 'bin' ? { ...x, l: open(x.l), r: open(x.r) } : x);
  const flat = flatten(brackets ? e : open(e));
  const nums = flat.nums.map((n) => ('e' in n ? evalWith(n.e === 'group' ? n.x : n, rank, brackets, fromRight, log) : n));
  const ops = [...flat.ops];
  while (ops.length) {
    let i = 0;
    for (let j = 1; j < ops.length; j++) if (rank(ops[j]!) > rank(ops[i]!) || (fromRight && rank(ops[j]!) === rank(ops[i]!))) i = j;
    const [op, l, r] = [ops[i]!, nums[i]!, nums[i + 1]!];
    const v = applyOp(op, l, r);
    log?.push(`${Q.showQ(l)}${op === '^' ? superscript(r.n) : ` ${op} ${Q.showQ(r)}`} = ${Q.showQ(v)}`);
    nums.splice(i, 2, v);
    ops.splice(i, 1);
  }
  return nums[0]!;
}

const usesOps = (e: Expr, wanted: readonly string[]): boolean => {
  const seen = new Set<string>();
  const walk = (x: Expr): void => {
    if (x.e === 'group') walk(x.x);
    if (x.e === 'bin') {
      seen.add(x.op);
      walk(x.l);
      walk(x.r);
    }
  };
  walk(e);
  return wanted.every((w) => seen.has(w));
};

const hasGroup = (e: Expr): boolean => e.e === 'group' || (e.e === 'bin' && (hasGroup(e.l) || hasGroup(e.r)));

/** Turns a × bⁿ into (a × b)ⁿ: the number in front gets pulled into the power. */
function pullIn(e: Expr): Expr {
  if (e.e === 'num') return e;
  if (e.e === 'group') return { ...e, x: pullIn(e.x) };
  const [l, r] = [pullIn(e.l), pullIn(e.r)];
  if (e.op === '×' && r.e === 'bin' && r.op === '^') return { e: 'bin', op: '^', l: { e: 'bin', op: '×', l, r: r.l }, r: r.r };
  return { ...e, l, r };
}

export const STANDARD: Record<Op | '^', number> = { '^': 3, '×': 2, '÷': 2, '+': 1, '-': 1 };

const ordering = (p: Problem, needs: readonly string[], rank: Partial<Record<Op | '^', number>>, brackets = true) => {
  if (p.t !== 'expr' || !usesOps(p.e, needs)) return null;
  const r = { ...STANDARD, ...rank };
  return num(evalWith(p.e, (op) => r[op], brackets));
};

export const orderRules: Rule[] = [
  {
    id: 'order-left-to-right',
    topic: 'order',
    name: 'Works from left to right',
    voice: '2 plus 3 is 5, times 4 is 20.',
    origin: 'It is how we read, and it is how a basic calculator behaves.',
    sources: ['bye', 'tabak', 'b-order'],
    seen: '837 US middle schoolers were over three times as likely to go wrong when the first operation on the left was not the one to do first.',
    answer: (p) => ordering(p, [], { '+': 2, '-': 2 }),
  },
  {
    id: 'order-add-before-subtract',
    topic: 'order',
    name: 'Always adds before subtracting',
    voice: 'A comes before S in PEMDAS, so 10 − 3 + 2 is 10 − 5.',
    origin: 'The mnemonic lists six letters in a row. It never says that A and S share a step.',
    sources: ['malrulelib', 'b-order'],
    answer: (p) => ordering(p, ['+', '-'], { '+': 1.5 }),
  },
  {
    id: 'order-multiply-before-divide',
    topic: 'order',
    name: 'Always multiplies before dividing',
    voice: 'M comes before D, so 12 ÷ 2 × 3 is 12 ÷ 6.',
    origin: 'The same mnemonic, the same missing footnote.',
    sources: ['bye', 'malrulelib', 'b-order'],
    answer: (p) => ordering(p, ['×', '÷'], { '×': 2.5 }),
  },
  {
    id: 'order-ignore-brackets',
    topic: 'order',
    name: 'Reads straight past the parentheses',
    voice: 'Multiply first, so 2 × (3 + 4) is 6 + 4.',
    origin: 'They have learned that multiplying comes first, and that rule feels stronger than a pair of curved lines.',
    sources: ['malrulelib'],
    answer: (p) => (p.t === 'expr' && hasGroup(p.e) ? ordering(p, [], {}, false) : null),
  },
  {
    id: 'order-times-before-power',
    topic: 'order',
    name: 'Multiplies before using the power',
    voice: '2 × 3² is 6², so 36.',
    origin: 'The 2 and the 3 are the same size on the page. The little 2 looks like it belongs to both.',
    sources: ['b-order'],
    answer: (p) => (p.t === 'expr' && usesOps(p.e, ['×', '^']) ? num(evalExpr(pullIn(p.e))) : null),
  },
];

// ── Powers ──────────────────────────────────────────────────────────────────

export const powerRules: Rule[] = [
  {
    id: 'power-as-times',
    topic: 'powers',
    name: 'Thinks the little number means times',
    voice: '3² is 3 times 2, so 6.',
    origin: 'A power is about multiplying, and there are two numbers right there to multiply.',
    sources: ['ulusoy', 'b-powers', 'malrulelib'],
    seen: 'Of 165 eighth graders in one study, 7 multiplied the two numbers on every single question.',
    answer: (p) => (p.t === 'power' ? num(Q.q(p.base * p.exp)) : null),
  },
  {
    id: 'power-swapped',
    topic: 'powers',
    name: 'Swaps the big and little numbers',
    voice: '2³ is 3 times 3, so 9.',
    origin: 'Two numbers, one repeated multiplication, and nothing in the writing says which one repeats.',
    sources: ['b-powers'],
    answer: (p) => (p.t === 'power' && p.base > 0 && p.base <= 6 ? num(Q.pow(Q.q(p.exp), p.base)) : null),
  },
];

// ── Percentages ─────────────────────────────────────────────────────────────

export const percentRules: Rule[] = [
  {
    id: 'percent-means-divide',
    topic: 'percent',
    name: 'Divides by the percentage',
    voice: '10% is divide by 10, so 20% is divide by 20.',
    origin: 'Dividing by 10 to find 10% is taught as a shortcut. The next step seems obvious.',
    sources: ['baratta', 'b-percent'],
    answer: (p) => (p.t === 'percentOf' && p.p > 0 ? num(Q.q(p.of, p.p)) : null),
  },
  {
    id: 'percent-sign-ignored',
    topic: 'percent',
    name: 'Reads the percentage as the amount',
    voice: '20% of 50 is 20. It says so.',
    origin: 'When the whole is 100, the percentage and the amount are the same number.',
    sources: ['baratta', 'malrulelib'],
    answer: (p) => (p.t === 'percentOf' ? num(Q.q(p.p)) : null),
  },
  {
    id: 'percent-change-as-amount',
    topic: 'percent',
    name: 'Takes the percentage off as if it were money',
    voice: '20% off $50 is $30.',
    origin: 'On a $100 price tag it works perfectly, and $100 is the example everyone starts with.',
    sources: ['malrulelib'],
    answer: (p) => (p.t === 'percentChange' ? num(Q.q(p.dir === 'up' ? p.of + p.p : p.of - p.p)) : null),
  },
  {
    id: 'percent-change-stops-early',
    topic: 'percent',
    name: 'Finds the change and stops',
    voice: 'Increase $80 by 30%: 30% of 80 is 24. Done.',
    origin: 'Finding the percentage is the hard part, and it used to be the whole question.',
    sources: ['b-percent-change'],
    answer: (p) => (p.t === 'percentChange' ? num(Q.q(p.p * p.of, 100)) : null),
  },
];
