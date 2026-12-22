/** Reads what a student wrote as their answer. */
import { type Lit, parseLit, value } from './literal.ts';
import { type Answer, type Problem, asWritten, num, words } from './problem.ts';

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

export interface Wrote {
  readonly text: string;
  readonly answer: Answer;
  /** The number as written, when the answer is a number. */
  readonly lit: Lit | null;
}

/** Returns null for an empty or unreadable answer. Never guesses. */
export function readAnswer(p: Problem, raw: string): Wrote | null {
  const text = raw
    .trim()
    .replace(/[−–]/g, '-')
    .replace(/^[a-zA-Z□]\s*=\s*/, '')
    .replace(/^[£$€]\s*/, '')
    .replace(/\s*(%|cm²|cm2|cm|m²|m)$/, '');
  if (!text) return null;
  if (p.t === 'compare' && /^(they'?re |they are |both )?(the )?(same|equal)$/i.test(text)) return { text, lit: null, answer: words('the same') };
  if (p.t === 'expand' || p.t === 'collect') {
    const tidy = text
      .replace(/\^(\d)/g, (_, d: string) => SUP[d]!)
      .replace(/\s+/g, '')
      .replace(/([+-])/g, ' $1 ')
      .trim()
      .toLowerCase()
      .replace(/\b1x/g, 'x');
    return { text, lit: parseLit(tidy), answer: words(tidy) };
  }
  const lit = parseLit(text);
  if (!lit) return null;
  if (p.t === 'simplify') {
    if (lit.k === 'frac') return { text, lit, answer: asWritten(lit.n, lit.d) };
    if (lit.k === 'int') return { text, lit, answer: asWritten(lit.v, 1) };
  }
  return { text, lit, answer: num(value(lit), text) };
}
