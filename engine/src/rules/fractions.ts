import { type Lit, asFrac, value } from '../literal.ts';
import { type Answer, type Problem, asWritten, num, pick, words } from '../problem.ts';
import * as Q from '../rational.ts';
import type { Rule } from './types.ts';

interface F {
  readonly n: number;
  readonly d: number;
}

const isFracLit = (l: Lit): boolean => l.k === 'frac' || l.k === 'mixed';

/** Writes tops and bottoms exactly as a student would, without tidying up. */
function written(n: number, d: number): Answer {
  const v = Q.q(n, d);
  return num(v, d === 1 ? `${n}` : `${n}/${d}`);
}

/** Two positive fractions (or a fraction and a whole number) joined by `op`. */
function pair(p: Problem, ops: string): { op: '+' | '-' | '×' | '÷'; a: F; b: F; xs: readonly [Lit, Lit] } | null {
  if (p.t !== 'arith' || !ops.includes(p.op) || p.xs.length !== 2) return null;
  const [x, y] = p.xs as [Lit, Lit];
  if (!isFracLit(x) && !isFracLit(y)) return null;
  const [a, b] = [asFrac(x), asFrac(y)];
  if (!a || !b || a.n <= 0 || b.n <= 0) return null;
  return { op: p.op, a, b, xs: [x, y] };
}

/**
 * Adding and subtracting: whole numbers first, on their own, then whatever the
 * student does with the fractions that are left.
 */
function leftover(p: Problem, ops: string): { op: '+' | '-'; whole: number; a: F; b: F; mixed: boolean } | null {
  const r = pair(p, ops);
  if (!r || (r.op !== '+' && r.op !== '-')) return null;
  const mixed = r.xs.some((x) => x.k === 'mixed');
  if (!mixed) return { op: r.op, whole: 0, a: r.a, b: r.b, mixed };
  if (r.xs.some((x) => x.k === 'int')) return null;
  const [w1, w2] = r.xs.map((x) => (x.k === 'mixed' ? x.w : 0)) as [number, number];
  const whole = r.op === '+' ? w1 + w2 : w1 - w2;
  const part = (x: Lit): F => ({ n: (x as F).n, d: (x as F).d });
  return whole < 0 ? null : { op: r.op, whole, a: part(r.xs[0]), b: part(r.xs[1]), mixed };
}

/** 3 and 2/5 make 3 2/5. A negative or missing fraction means the rule gives up. */
function beside(whole: number, n: number, d: number): Answer | null {
  if (!whole) return written(n, d);
  if (d <= 0 || n < 0) return null;
  return n === 0 ? num(Q.q(whole)) : num(Q.add(Q.q(whole), Q.q(n, d)), `${whole} ${n}/${d}`);
}

/** Both sides written as plain fractions, no whole numbers. */
function plainPair(p: Problem, ops: string): { op: '+' | '-' | '×' | '÷'; a: F; b: F } | null {
  const r = pair(p, ops);
  return r && r.xs.every((x) => x.k === 'frac') ? r : null;
}

/**
 * Picks a fraction by scoring each one. `tie` is what the student says when
 * their own score can't separate the best two: silence, or "the same".
 */
function comparing(p: Problem, key: (f: F) => readonly number[], tie: 'silent' | 'same' = 'silent'): Answer | null {
  if (p.t !== 'compare' || !p.xs.every((x) => x.k === 'frac' && x.n > 0)) return null;
  const sign = p.want === 'largest' ? 1 : -1;
  const order = (a: Lit, b: Lit): number => {
    const [ka, kb] = [key(asFrac(a)!), key(asFrac(b)!)];
    for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i]! - kb[i]!;
    return 0;
  };
  const top = p.xs.reduce((a, b) => (sign * order(b, a) > 0 ? b : a));
  const level = p.xs.filter((x) => order(x, top) === 0);
  if (level.length > 1 && level.some((x) => Q.cmp(value(x), value(top)) !== 0)) return tie === 'same' ? words('the same') : null;
  return pick(top);
}

const plusMinus = (op: string, a: number, b: number): number => (op === '+' ? a + b : a - b);

export const fractionRules: Rule[] = [
  {
    id: 'frac-bigger-bottom',
    topic: 'fractions',
    name: 'Bigger bottom number, bigger fraction',
    voice: '1/8 is bigger than 1/4, because 8 is bigger than 4.',
    origin: 'Everywhere else, 8 beats 4. Nothing on the page says the bottom number works the other way round.',
    sources: ['b-frac-order', 'clarke', 'malrulelib'],
    answer: (p) => comparing(p, (f) => [f.d, f.n]),
  },
  {
    id: 'frac-bigger-top',
    topic: 'fractions',
    name: 'Bigger top number, bigger fraction',
    voice: '5/9 is bigger than 3/4, because 5 is more than 3.',
    origin: 'True whenever the bottoms match, which is how comparing fractions is first taught.',
    sources: ['b-frac-order', 'malrulelib'],
    answer: (p) => comparing(p, (f) => [f.n]),
  },
  {
    id: 'frac-smaller-numbers',
    topic: 'fractions',
    name: 'Smaller numbers make bigger fractions',
    voice: '1/3 beats 7/8. With fractions, small numbers are the big ones.',
    origin: 'They learned that a bigger bottom means smaller pieces, then stretched it to cover every number in sight.',
    sources: ['clarke'],
    seen: 'Of the Australian Year 6 students who said 3/8 is more than 7/8, over a third explained it this way.',
    answer: (p) => comparing(p, (f) => [-f.d, -f.n]),
  },
  {
    id: 'frac-gap',
    topic: 'fractions',
    name: 'Counts how many pieces are missing',
    voice: '5/6 is one away from a whole. 7/8 is one away too, so they’re the same.',
    origin: 'Asking how close you are to a whole is a good instinct. It fails because the missing pieces are different sizes.',
    sources: ['clarke', 'b-frac-order'],
    seen: 'In interviews with 323 Year 6 students, 29% said 5/6 and 7/8 are the same, often because each is one piece short.',
    answer: (p) => comparing(p, (f) => [f.n - f.d], 'same'),
  },
  {
    id: 'frac-add-across',
    topic: 'fractions',
    name: 'Adds tops and adds bottoms',
    voice: '1/2 plus 1/3: one and one is two, two and three is five. 2/5.',
    origin: 'It is exactly how multiplying fractions works, and it looks tidier than the real method.',
    sources: ['siegler', 'erlwanger', 'mcintosh', 'rittle-johnson', 'b-frac-add'],
    answer(p) {
      const r = leftover(p, '+-');
      if (!r) return null;
      if (r.op === '+') return beside(r.whole, r.a.n + r.b.n, r.a.d + r.b.d);
      // Matching bottoms would leave nothing underneath, so the rule has no answer.
      if (r.a.d === r.b.d) return null;
      return beside(r.whole, Math.abs(r.a.n - r.b.n), Math.abs(r.a.d - r.b.d));
    },
  },
  {
    id: 'frac-common-bottom-only',
    topic: 'fractions',
    name: 'Changes the bottoms but not the tops',
    voice: 'The common bottom for 3 and 5 is 15. One and two is three. 3/15.',
    origin: 'They know the bottoms must match, which is most of the method. Keeping each fraction the same size gets dropped.',
    sources: ['rittle-johnson'],
    answer(p) {
      const r = leftover(p, '+-');
      return r ? beside(r.whole, plusMinus(r.op, r.a.n, r.b.n), Q.lcm(r.a.d, r.b.d)) : null;
    },
  },
  {
    id: 'frac-convert-then-add-both',
    topic: 'fractions',
    name: 'Matches the bottoms, then adds them too',
    voice: '5/15 and 6/15: eleven on top, thirty underneath.',
    origin: 'All the hard work is right. The last step falls back on adding everything in sight.',
    sources: ['rittle-johnson', 'malrulelib'],
    answer(p) {
      const r = leftover(p, '+');
      if (!r) return null;
      const m = Q.lcm(r.a.d, r.b.d);
      return beside(r.whole, (r.a.n * m) / r.a.d + (r.b.n * m) / r.b.d, 2 * m);
    },
  },
  {
    id: 'frac-mixed-swap',
    topic: 'fractions',
    name: 'Takes the smaller fraction from the larger',
    voice: '4 take away 1 is 3. You can’t take 3/5 from 1/5, so take 1/5 from 3/5. That’s 3 2/5.',
    origin: 'It is the same idea as taking the smaller digit from the larger, back again a few years later.',
    sources: ['uni-ctlm'],
    answer(p) {
      const r = leftover(p, '-');
      if (!r?.mixed) return null;
      const gap = Q.abs(Q.sub(Q.q(r.a.n, r.a.d), Q.q(r.b.n, r.b.d)));
      return beside(r.whole, gap.n, gap.d);
    },
  },
  {
    id: 'frac-mul-mixed-parts',
    topic: 'fractions',
    name: 'Multiplies the whole numbers and the fractions separately',
    voice: '2 times 3 is 6, and a half times a half is a quarter. 6 1/4.',
    origin: 'Dealing with the whole numbers and the fractions separately is a perfectly good way to add mixed numbers.',
    sources: ['b-frac-mul', 'bridges'],
    answer(p) {
      if (p.t !== 'arith' || p.op !== '×' || p.xs.length !== 2) return null;
      const [a, b] = p.xs;
      if (a?.k !== 'mixed' || b?.k !== 'mixed') return null;
      const f = Q.q(a.n * b.n, a.d * b.d);
      return beside(a.w * b.w, f.n, f.d);
    },
  },
  {
    id: 'frac-mul-keep-bottom',
    topic: 'fractions',
    name: 'Keeps a matching bottom when multiplying',
    voice: 'The bottoms already match, so 3/5 times 4/5 is 12/5.',
    origin: 'Keeping a matching bottom is the correct rule for adding.',
    sources: ['siegler', 'malrulelib'],
    seen: 'On × and ÷ questions, students did worse when the bottoms matched: 37% right, against 58% when they were different.',
    answer(p) {
      const r = plainPair(p, '×');
      if (!r) return null;
      // Different bottoms give no cue to keep, so they multiply as taught.
      return r.a.d === r.b.d ? written(r.a.n * r.b.n, r.a.d) : written(r.a.n * r.b.n, r.a.d * r.b.d);
    },
  },
  {
    id: 'frac-times-both',
    topic: 'fractions',
    name: 'Multiplies the top and the bottom by the whole number',
    voice: 'Whatever you do to the top, do to the bottom. 2/3 times 5 is 10/15.',
    origin: 'That sentence is the rule for finding an equivalent fraction. It keeps the size the same, which is the problem.',
    sources: ['rittle-johnson', 'b-frac-mul'],
    answer(p) {
      const r = pair(p, '×');
      if (!r) return null;
      const i = r.xs.findIndex((x) => x.k === 'int');
      if (i < 0) return null;
      const [f, k] = i === 0 ? [r.b, r.a.n] : [r.a, r.b.n];
      return written(f.n * k, f.d * k);
    },
  },
  {
    id: 'frac-times-bottom',
    topic: 'fractions',
    name: 'Multiplies the bottom instead of the top',
    voice: '2/3 times 5: the 5 goes with the 3, so 2/15.',
    origin: 'Dividing a fraction by a whole number does work this way. The two methods sit side by side in the same chapter.',
    sources: ['rittle-johnson'],
    answer(p) {
      const r = pair(p, '×');
      if (!r) return null;
      const i = r.xs.findIndex((x) => x.k === 'int');
      if (i < 0) return null;
      const [f, k] = i === 0 ? [r.b, r.a.n] : [r.a, r.b.n];
      return written(f.n, f.d * k);
    },
  },
  {
    id: 'frac-div-multiplies',
    topic: 'fractions',
    name: 'Multiplies instead of dividing',
    voice: 'Half divided by 6, so half of 6. That’s 3.',
    origin: '“Turn it upside down and multiply” leaves two things to remember, and only one of them stuck.',
    sources: ['b-frac-div', 'rittle-johnson', 'malrulelib'],
    answer(p) {
      const r = pair(p, '÷');
      return r ? written(r.a.n * r.b.n, r.a.d * r.b.d) : null;
    },
  },
  {
    id: 'frac-div-flips-first',
    topic: 'fractions',
    name: 'Flips the wrong fraction',
    voice: 'Turn the first one upside down, then multiply.',
    origin: 'They remember that something gets flipped. Without a reason, there’s no way to recall which.',
    sources: ['b-frac-div', 'otero', 'rittle-johnson'],
    answer(p) {
      const r = pair(p, '÷');
      return r ? written(r.a.d * r.b.n, r.a.n * r.b.d) : null;
    },
  },
  {
    id: 'frac-div-flips-then-divides',
    topic: 'fractions',
    name: 'Flips the first one but still divides',
    voice: 'Half upside down is 2. Then 2 divided by 6 is a third.',
    origin: 'Two half-remembered steps, each of them real, that don’t belong together.',
    sources: ['rittle-johnson'],
    answer(p) {
      const r = pair(p, '÷');
      return r ? written(r.a.d * r.b.d, r.a.n * r.b.n) : null;
    },
  },
  {
    id: 'frac-of-stops-at-one',
    topic: 'fractions',
    name: 'Finds one part and stops',
    voice: '3/5 of 120: 120 divided by 5 is 24.',
    origin: 'For a half, a third or a quarter, dividing by the bottom is the whole job.',
    sources: ['rittle-johnson', 'b-frac-of'],
    answer: (p) => (p.t === 'fracOf' ? num(Q.q(p.of, p.d)) : null),
  },
  {
    id: 'frac-of-other-part',
    topic: 'fractions',
    name: 'Finds the part that’s left over',
    voice: '3/5 of 120: that leaves two fifths, which is 48.',
    origin: 'Plenty of word problems do ask for what’s left. For a half, both parts are the same.',
    sources: ['rittle-johnson'],
    answer: (p) => (p.t === 'fracOf' && p.n < p.d ? num(Q.q((p.d - p.n) * p.of, p.d)) : null),
  },
  {
    id: 'frac-equiv-additive',
    topic: 'fractions',
    name: 'Adds or takes away to match fractions',
    voice: 'The bottom went from 15 to 10, that’s 5 less. So 9 take away 5 is 4.',
    origin: 'Keeping the difference the same feels fair. It is how matching works for lengths and for ages.',
    sources: ['rittle-johnson', 'b-frac-same', 'malrulelib'],
    answer: (p) => (p.t === 'proportion' ? num(Q.q(p.c + (p.b - p.d))) : null),
  },
  {
    id: 'frac-equiv-copy',
    topic: 'fractions',
    name: 'Thinks the tops must match',
    voice: 'The top is 9 on that side, so it’s 9 on this side.',
    origin: 'If a fraction is two separate numbers, an equals sign should mean the numbers agree.',
    sources: ['rittle-johnson'],
    answer: (p) => (p.t === 'proportion' ? num(Q.q(p.c)) : null),
  },
  {
    id: 'frac-to-dec-side-by-side',
    topic: 'fractions',
    name: 'Writes the two numbers after the point',
    voice: '3/5 is a three and a five, so 0.35.',
    origin: 'Both are ways to write a number less than one using two digits. Copying them across looks like the whole job.',
    sources: ['b-frac-dec'],
    answer(p) {
      if (p.t !== 'toDecimal' || p.n <= 0) return null;
      const digits = `${p.n}${p.d}`;
      return digits.length > 6 ? null : num(Q.q(Number(digits), 10 ** digits.length), `0.${digits}`);
    },
  },
  {
    id: 'frac-to-dec-top-only',
    topic: 'fractions',
    name: 'Puts the top number after the point',
    voice: 'The top is 9, so 9/100 is 0.9.',
    origin: 'It is right for every tenth, and tenths are where fractions and decimals first meet.',
    sources: ['lai-murray'],
    seen: 'For 9/100, 0.9 was one of the two most common wrong answers in both Hong Kong and Australia.',
    answer: (p) => (p.t === 'toDecimal' && p.n > 0 ? num(Q.q(p.n, 10 ** String(p.n).length), `0.${p.n}`) : null),
  },
  {
    id: 'frac-to-dec-bottom',
    topic: 'fractions',
    name: 'Puts the bottom number after the point',
    voice: 'One fifth is 0.5, one third is 0.3.',
    origin: 'The bottom number is the one that changes from one unit fraction to the next, so it seems to be the one that matters.',
    sources: ['girit'],
    seen: 'Some students think that 0.3 is 1/3 and 0.4 is 1/4, so they also think 0.3 is larger than 0.4.',
    answer: (p) => (p.t === 'toDecimal' && p.n === 1 ? num(Q.q(p.d, 10 ** String(p.d).length), `0.${p.d}`) : null),
  },
  {
    id: 'frac-to-dec-benny',
    topic: 'fractions',
    name: 'Adds the top and bottom, then places a point',
    voice: '2/10: two and ten is twelve, so 1.2.',
    origin: 'Benny’s own rule. He used it every time and explained it calmly. On paper it only ever showed up as wrong answers.',
    sources: ['erlwanger'],
    seen: 'Twelve of Benny’s conversions were printed in 1973. This one rule reproduces them all.',
    answer(p) {
      if (p.t !== 'toDecimal') return null;
      const s = p.n + p.d;
      const places = Math.max(1, String(s).length - 1);
      return num(Q.q(s, 10 ** places), Q.placePoint(s, places));
    },
  },
  {
    id: 'frac-cancel-digits',
    topic: 'fractions',
    name: 'Crosses out matching digits',
    voice: '13/39: cross out the 3s and you’re left with 1/9.',
    origin: 'Canceling matching things is right for factors, and for the zeros in 30/50. It even works on 16/64. Digits only look like factors.',
    sources: ['b-frac-same'],
    answer(p) {
      if (p.t !== 'simplify') return null;
      const [n, d] = [String(p.n), String(p.d)];
      for (const c of n) {
        if (!d.includes(c)) continue;
        const [a, b] = [n.replace(c, ''), d.replace(c, '')];
        if (a && b && Number(a) > 0 && Number(b) > 0) return asWritten(Number(a), Number(b));
      }
      const v = Q.q(p.n, p.d);
      return asWritten(v.n, v.d);
    },
  },
];
