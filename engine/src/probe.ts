/**
 * Picks the next question to ask. A good one splits the theories still in the
 * running, so that whatever the student writes rules some of them out.
 */
import { type Answer, type Problem, prompt, same, solve } from './problem.ts';
import type { Theory, Weighed } from './infer.ts';

export interface Prediction {
  readonly answer: Answer;
  readonly right: boolean;
  readonly theories: readonly Theory[];
  readonly share: number;
}

export interface Probe {
  readonly problem: Problem;
  /** What each theory says the student will write, likeliest first. */
  readonly predictions: readonly Prediction[];
  /** How much the answer is expected to tell us, in bits. */
  readonly bits: number;
}

export function predict(problem: Problem, field: readonly Weighed[]): Probe {
  const right = solve(problem);
  const groups = new Map<string, { answer: Answer; theories: Theory[]; share: number }>();
  for (const { theory, share } of field) {
    // A theory with nothing to say here leaves the student to get it right.
    const answer = theory.answer(problem) ?? right;
    const g = groups.get(answer.key) ?? { answer, theories: [], share: 0 };
    g.theories.push(theory);
    g.share += share;
    groups.set(answer.key, g);
  }
  const total = field.reduce((a, f) => a + f.share, 0) || 1;
  const predictions = [...groups.values()].map((g) => ({ ...g, share: g.share / total, right: same(g.answer, right) })).sort((a, b) => b.share - a.share);
  return { problem, predictions, bits: predictions.reduce((a, g) => a - g.share * Math.log2(g.share || 1), 0) };
}

const digits = (p: Problem): number => prompt(p).replace(/\D/g, '').length;

/** The most telling question in `from` that has not been asked, or null if none would help. */
export function nextQuestion(field: readonly Weighed[], from: readonly Problem[], asked: ReadonlySet<string> = new Set()): Probe | null {
  let best: { probe: Probe; worth: number } | null = null;
  for (const p of from) {
    if (asked.has(prompt(p))) continue;
    const probe = predict(p, field);
    // Prefer short questions, and ones where a wrong idea can't pass for a right one.
    const masked = probe.predictions.find((g) => g.right && g.theories.length > 0)?.share ?? 0;
    const worth = probe.bits - 0.02 * digits(p) - 0.05 * masked;
    if (probe.bits > 0.05 && (!best || worth > best.worth)) best = { probe, worth };
  }
  return best?.probe ?? null;
}

/** With one theory left, the plainest question that would prove it wrong. */
export function testOf(theory: Theory, from: readonly Problem[], asked: ReadonlySet<string> = new Set()): Probe | null {
  const usable = from.filter((p) => {
    const a = theory.answer(p);
    return a && !same(a, solve(p)) && !asked.has(prompt(p));
  });
  const first = usable.sort((a, b) => digits(a) - digits(b))[0];
  return first ? predict(first, [{ theory, share: 1 }]) : null;
}
