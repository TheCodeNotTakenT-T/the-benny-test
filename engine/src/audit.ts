/**
 * Runs a quiz the way a mutation tester runs a test suite: each misconception
 * is a small change to correct reasoning, and a question "catches" it when the
 * change alters the answer.
 */
import { pool, recipeFor, variants } from './generate.ts';
import { LIBRARY } from './library.ts';
import { type Answer, type Problem, same, solvable, solve } from './problem.ts';
import { type Rule, run } from './rules/types.ts';

/** What one question sees when a student holds one misconception. */
export interface Cell {
  /** The answer the student writes. */
  readonly answer: Answer;
  /** True when that answer is wrong, so the misconception shows. */
  readonly caught: boolean;
}

/** One misconception, acted out across the whole quiz. */
export interface Row {
  readonly rule: Rule;
  /** One entry per question. `null` where the idea never comes up. */
  readonly cells: readonly (Cell | null)[];
  readonly caught: number;
  readonly blind: number;
  /** Questions right, out of the whole quiz, for a student whose only problem is this. */
  readonly score: number;
}

export interface Audit {
  readonly problems: readonly Problem[];
  readonly right: readonly Answer[];
  /** Every misconception that comes up at least once, most visible first. */
  readonly rows: readonly Row[];
  readonly caught: readonly Row[];
  /** Comes up and never shows, only because of the numbers that were chosen. */
  readonly invisible: readonly Row[];
  /**
   * Comes up and never shows, because the idea is correct for this kind of
   * question. Counting decimal places is right for ×. Only a different kind of
   * question can catch it, so this is not held against the quiz.
   */
  readonly elsewhere: readonly Row[];
  /** Two or more misconceptions that hand in exactly the same paper. */
  readonly twins: readonly (readonly Row[])[];
}

export function rowFor(rule: Rule, problems: readonly Problem[], right: readonly Answer[]): Row | null {
  let caught = 0;
  let blind = 0;
  const cells = problems.map((p, i): Cell | null => {
    const answer = run(rule, p);
    if (!answer) return null;
    const wrong = !same(answer, right[i]!);
    if (wrong) caught++;
    else blind++;
    return { answer, caught: wrong };
  });
  return caught + blind ? { rule, cells, caught, blind, score: problems.length - caught } : null;
}

/** The paper this student hands in, as far as the wrong answers go. */
export const paper = (r: Row): string => r.cells.map((c) => (c?.caught ? c.answer.key : '')).join('|');

const reach = new Map<string, boolean>();

/** Could some question of the same kind as `p` catch this rule? */
export function catchable(rule: Rule, p: Problem): boolean {
  const catches = (x: Problem): boolean => {
    const a = run(rule, x);
    return a !== null && !same(a, solve(x));
  };
  if (catches(p)) return true;
  const kind = recipeFor(p);
  if (!kind) return variants(p).some((v) => catches(v.problem));
  const key = `${rule.id} ${kind}`;
  let known = reach.get(key);
  if (known === undefined) reach.set(key, (known = pool(kind, 250).some(catches)));
  return known;
}

export function audit(quiz: readonly Problem[], rules: readonly Rule[] = LIBRARY): Audit {
  const problems = quiz.filter(solvable);
  const right = problems.map(solve);
  const rows = rules
    .map((r) => rowFor(r, problems, right))
    .filter((r): r is Row => r !== null)
    .sort((a, b) => b.caught - a.caught || a.blind - b.blind);
  const caught = rows.filter((r) => r.caught > 0);
  const papers = new Map<string, Row[]>();
  for (const r of caught) papers.set(paper(r), [...(papers.get(paper(r)) ?? []), r]);
  const silent = rows.filter((r) => r.caught === 0);
  const byNumbers = (r: Row): boolean => r.cells.some((c, i) => c && catchable(r.rule, problems[i]!));
  return {
    problems,
    right,
    rows,
    caught,
    invisible: silent.filter(byNumbers),
    elsewhere: silent.filter((r) => !byNumbers(r)),
    twins: [...papers.values()].filter((g) => g.length > 1),
  };
}

/** Share of the misconceptions this kind of quiz could show that it does show. */
export const coverage = (a: Audit): number => a.caught.length / (a.caught.length + a.invisible.length || 1);

/** Misconceptions that still reach the pass mark. `mark` is a share, 0.8 by default. */
export const passing = (a: Audit, mark = 0.8): Row[] => [...a.caught, ...a.invisible].filter((r) => r.score / a.problems.length >= mark);

/** Misconceptions the answers would point to by name: caught, and with no twin. */
export function nameable(a: Audit): Row[] {
  const twinned = new Set(a.twins.flat());
  return a.caught.filter((r) => !twinned.has(r));
}
