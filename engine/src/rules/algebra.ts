import { linearText, median, middle, num, sum, words } from '../problem.ts';
import * as Q from '../rational.ts';
import type { Rule } from './types.ts';

export const algebraRules: Rule[] = [
  {
    id: 'equals-means-answer',
    topic: 'algebra',
    name: 'Thinks = means “write the answer”',
    voice: '8 plus 4 is 12, so 12 goes in the box.',
    origin: 'On almost every page of early arithmetic, the answer is the very next thing after the equals sign.',
    sources: ['elkjaer', 'falkner'],
    seen: '2,345 Danish students answered 8 + 4 = □ + 5. About one in seven wrote 12.',
    answer: (p) => (p.t === 'balance' ? num(Q.q(p.a + p.b)) : null),
  },
  {
    id: 'equals-add-everything',
    topic: 'algebra',
    name: 'Adds every number in sight',
    voice: '8, 4 and 5 make 17.',
    origin: 'All the signs are plus signs, and there is one empty box to fill.',
    sources: ['elkjaer', 'falkner'],
    seen: 'In the same Danish study, about one answer in six was 17.',
    answer: (p) => (p.t === 'balance' ? num(Q.q(p.a + p.b + p.c)) : null),
  },
  {
    id: 'solve-same-operation',
    topic: 'algebra',
    name: 'Uses the operation it can see',
    voice: 'It says plus 3, so 10 plus 3 is 13.',
    origin: 'Doing what the sign says has been right in every calculation until now.',
    sources: ['rittle-johnson', 'malrulelib'],
    answer(p) {
      if (p.t !== 'solve') return null;
      const { eq } = p;
      if (eq.form === 'x+a') return num(Q.q(eq.b + eq.a));
      if (eq.form === 'x-a') return num(Q.q(eq.b - eq.a));
      if (eq.form === 'ax') return num(Q.q(eq.b * eq.a));
      if (eq.form === 'x/a') return num(Q.q(eq.b, eq.a));
      return null;
    },
  },
  {
    id: 'solve-always-subtract',
    topic: 'algebra',
    name: 'Subtracts to undo everything',
    voice: '2y = 24, so take away the 2. y is 22.',
    origin: 'The first equations they solve are all “something plus something”, and subtracting undoes every one.',
    sources: ['rittle-johnson', 'booth'],
    answer(p) {
      if (p.t !== 'solve') return null;
      const { eq } = p;
      if (eq.form === 'x+a' || eq.form === 'ax') return num(Q.q(eq.b - eq.a));
      return null;
    },
  },
  {
    id: 'solve-letter-as-digit',
    topic: 'algebra',
    name: 'Treats the letter as a missing digit',
    voice: '2y = 24, so the y is hiding a 4.',
    origin: 'In puzzles with a smudged number, that is exactly how it works.',
    sources: ['rittle-johnson'],
    answer(p) {
      if (p.t !== 'solve' || p.eq.form !== 'ax' || p.letter === '□') return null;
      const [a, b] = [String(p.eq.a), String(p.eq.b)];
      return b.startsWith(a) && b.length > a.length ? num(Q.q(Number(b.slice(a.length)))) : null;
    },
  },
  {
    id: 'solve-divide-one-side-first',
    topic: 'algebra',
    name: 'Divides, but leaves one term out',
    voice: '2x + 6 = 20. Cut it in half: x + 6 = 10, so x is 4.',
    origin: 'Dividing both sides is right. The 6 is part of a side too, and it is easy to walk past.',
    sources: ['b-solve', 'malrulelib'],
    answer: (p) => (p.t === 'solve' && p.eq.form === 'ax+b' ? num(Q.sub(Q.q(p.eq.c, p.eq.a), Q.q(p.eq.b))) : null),
  },
  {
    id: 'algebra-squares-each-part',
    topic: 'algebra',
    name: 'Squares each part separately',
    voice: '(x + 3)² is x² + 3², so x² + 9.',
    origin: 'It works for (3x)² and for 2(x + 3). Sharing a power out over a plus looks just the same.',
    sources: ['malrulelib', 'b-expand-double'],
    answer: (p) => (p.t === 'expand' && p.form === 'square' ? words(`x² + ${p.b * p.b}`) : null),
  },
  {
    id: 'algebra-multiplies-first-only',
    topic: 'algebra',
    name: 'Multiplies only the first thing in the parentheses',
    voice: '2(x + 5) is 2x + 5.',
    origin: 'The 2 is touching the x. The 5 is on the far side of a plus sign, minding its own business.',
    sources: ['booth', 'b-expand'],
    answer: (p) => (p.t === 'expand' && p.form === 'bracket' ? words(linearText(p.a, p.b)) : null),
  },
  {
    id: 'algebra-joins-unlike',
    topic: 'algebra',
    name: 'Squashes everything into one term',
    voice: '3x + 4 is 7x.',
    origin: 'In arithmetic an answer never has a plus sign left in it, so 3x + 4 looks unfinished.',
    sources: ['booth', 'b-collect'],
    answer: (p) => (p.t === 'collect' ? words(linearText(p.a + p.b + p.c, 0)) : null),
  },
];

export const shapeRules: Rule[] = [
  {
    id: 'shape-mixes-area-perimeter',
    topic: 'shape',
    name: 'Mixes up area and perimeter',
    voice: 'Area is all the sides added together.',
    origin: 'Two new words, the same rectangle, the same two numbers, taught in the same week.',
    sources: ['tan-sisman', 'b-perimeter'],
    answer: (p) => (p.t === 'rect' ? num(Q.q(p.want === 'area' ? 2 * (p.w + p.h) : p.w * p.h)) : null),
  },
  {
    id: 'shape-adds-two-sides',
    topic: 'shape',
    name: 'Adds only the two sides it can see',
    voice: 'It says 5 and 3, so the perimeter is 8.',
    origin: 'Diagrams label two sides and leave the other two to be understood.',
    sources: ['b-perimeter'],
    answer: (p) => (p.t === 'rect' && p.want === 'perimeter' ? num(Q.q(p.w + p.h)) : null),
  },
];

export const dataRules: Rule[] = [
  {
    id: 'data-median-unsorted',
    topic: 'data',
    name: 'Takes the middle without sorting',
    voice: 'Five numbers, so the third one is the median. That’s 9.',
    origin: 'The median is “the middle one”. If the list was in order in every example, sorting never looked like a step.',
    sources: ['b-stats', 'cpalms'],
    answer: (p) => (p.t === 'stat' && p.want === 'median' ? num(middle(p.xs)) : null),
  },
  {
    id: 'data-mixes-mean-median',
    topic: 'data',
    name: 'Mixes up mean and median',
    voice: 'The mean is the one in the middle.',
    origin: 'Three words that start with m, all of them called “average”.',
    sources: ['b-stats', 'cpalms'],
    answer(p) {
      if (p.t !== 'stat') return null;
      if (p.want === 'mean') return num(median(p.xs));
      if (p.want === 'median') return num(Q.q(sum(p.xs), p.xs.length));
      return null;
    },
  },
  {
    id: 'data-range-end-minus-start',
    topic: 'data',
    name: 'Takes the first number from the last',
    voice: 'The range is the last one take away the first one.',
    origin: 'In a sorted list, the first is the smallest and the last is the biggest.',
    sources: ['cpalms'],
    answer: (p) => (p.t === 'stat' && p.want === 'range' ? num(Q.q(Math.abs(p.xs.at(-1)! - p.xs[0]!))) : null),
  },
  {
    id: 'data-range-is-largest',
    topic: 'data',
    name: 'Gives the biggest number as the range',
    voice: 'The range is how far it goes up to, so it’s 9.',
    origin: 'In everyday talk a range often means the limit. If the list starts at 0, the limit is the right answer.',
    sources: ['b-stats', 'b-range'],
    answer: (p) => (p.t === 'stat' && p.want === 'range' ? num(Q.q(Math.max(...p.xs))) : null),
  },
];
