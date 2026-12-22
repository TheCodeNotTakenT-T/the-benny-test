/**
 * Fixes a quiz by changing as few numbers as possible.
 *
 * Greedy set cover over near neighbours of the teacher's own questions, then a
 * pass that takes back any change that turned out not to be needed. Whatever
 * it settles on is one change away from what the teacher wrote, and nothing
 * that was visible is allowed to disappear.
 */
import { type Audit, type Row, audit } from './audit.ts';
import { EXAMPLES } from './examples.ts';
import { pool, recipeFor, variants } from './generate.ts';
import { LIBRARY } from './library.ts';
import { parse } from './parse.ts';
import { type Problem, prompt, same, solve } from './problem.ts';
import { type Rule, run } from './rules/types.ts';

/**
 * `catch`: every misconception costs a student at least one mark.
 * `name`: also, no two misconceptions hand in the same paper.
 */
export type Goal = 'catch' | 'name';

export interface Edit {
  readonly index: number;
  readonly from: Problem;
  readonly to: Problem;
  /** Invisible before, and shown by this question now. */
  readonly catches: readonly Rule[];
  /** Pairs that used to hand in the same paper, and differ on this question now. */
  readonly separates: readonly (readonly [Rule, Rule])[];
}

export interface Repair {
  readonly before: Audit;
  readonly after: Audit;
  readonly edits: readonly Edit[];
  /** New questions, for ideas that no single change could bring out. */
  readonly added: readonly Problem[];
  /** Ideas that are right for this quiz and wrong elsewhere, with a question that shows each. */
  readonly elsewhere: readonly { readonly rule: Rule; readonly ask: Problem }[];
}

/** The wrong answer this rule gives, or '' if it is right or has nothing to say. */
function slip(rule: Rule, p: Problem): string {
  const a = run(rule, p);
  return a && !same(a, solve(p)) ? a.key : '';
}

interface Score {
  readonly caught: number;
  readonly papers: number;
}

function score(grid: readonly (readonly string[])[]): Score {
  let caught = 0;
  const papers = new Set<string>();
  for (const row of grid) {
    if (!row.some(Boolean)) continue;
    caught++;
    papers.add(row.join('|'));
  }
  return { caught, papers: papers.size };
}

export function repair(quiz: readonly Problem[], goal: Goal = 'catch', rules: readonly Rule[] = LIBRARY): Repair {
  const before = audit(quiz, rules);
  const start = before.problems;
  const live = [...before.caught, ...before.invisible].map((r) => r.rule);
  const problems = [...start];
  const grid = live.map((r) => problems.map((p) => slip(r, p)));
  const options = start.map((p) => variants(p).map((v) => ({ ...v, slips: live.map((r) => slip(r, v.problem)) })));
  const edited = new Set<number>();

  const better = (a: Score, b: Score): number => a.caught - b.caught || (goal === 'name' ? a.papers - b.papers : 0);
  const put = (i: number, slips: readonly string[]): void => slips.forEach((s, r) => (grid[r]![i] = s));
  const column = (i: number): string[] => grid.map((row) => row[i]!);
  const seen = (): boolean[] => grid.map((row) => row.some(Boolean));

  for (let now = score(grid); ; now = score(grid)) {
    const visible = seen();
    let best: { i: number; k: number; score: Score; cost: number } | null = null;
    for (let i = 0; i < problems.length; i++) {
      const old = column(i);
      options[i]!.forEach((o, k) => {
        put(i, o.slips);
        // A change may not hide anything that used to show.
        if (grid.every((row, r) => !visible[r] || row.some(Boolean))) {
          const s = score(grid);
          if (better(s, now) > 0) {
            const d = best ? better(s, best.score) : 1;
            if (d > 0 || (d === 0 && (o.cost < best!.cost || (o.cost === best!.cost && s.papers > best!.score.papers)))) best = { i, k, score: s, cost: o.cost };
          }
        }
      });
      put(i, old);
    }
    if (!best) break;
    const { i, k } = best as { i: number; k: number };
    const o = options[i]![k]!;
    put(i, o.slips);
    problems[i] = o.problem;
    edited.add(i);
  }

  // Take back anything a later change made unnecessary.
  for (const i of [...edited]) {
    const now = score(grid);
    const kept = column(i);
    put(i, live.map((r) => slip(r, start[i]!)));
    if (better(score(grid), now) < 0) put(i, kept);
    else {
      problems[i] = start[i]!;
      edited.delete(i);
    }
  }

  // A new question can bring up an idea the quiz never touched, so go round again.
  const added: Problem[] = [];
  let after = audit(problems, rules);
  for (let round = 0; after.invisible.length && round < 4; round++) {
    const more = extras([...problems, ...added], after.invisible.map((r) => r.rule));
    if (!more.length) break;
    added.push(...more);
    after = audit([...problems, ...added], rules);
  }
  if (goal === 'name') {
    for (let round = 0; after.twins.length && added.length < 4 && round < 4; round++) {
      const p = splitter([...problems, ...added], after);
      if (!p) break;
      added.push(p);
      after = audit([...problems, ...added], rules);
    }
  }
  const elsewhere = after.elsewhere.map(({ rule }) => ({ rule, ask: parse(EXAMPLES[rule.id]!.shows)! }));
  return { before, after, added, elsewhere, edits: [...edited].sort((a, b) => a - b).map((i) => explain(i, before, start[i]!, problems[i]!)) };
}

/** Questions to add when no single change to the teacher's own will do. */
function extras(problems: readonly Problem[], missing: readonly Rule[]): Problem[] {
  const kinds = [...new Set(problems.map(recipeFor))].filter((k): k is string => k !== null);
  const candidates = kinds.flatMap((k) => pool(k, 150, 7));
  const out: Problem[] = [];
  let left = [...missing];
  while (left.length && out.length < 5) {
    let best: { p: Problem; hits: Rule[]; size: number } | null = null;
    for (const p of candidates) {
      const hits = left.filter((r) => slip(r, p));
      const size = prompt(p).length;
      if (hits.length && (!best || hits.length > best.hits.length || (hits.length === best.hits.length && size < best.size))) best = { p, hits, size };
    }
    if (!best) break;
    const found = best;
    out.push(found.p);
    left = left.filter((r) => !found.hits.includes(r));
  }
  return out;
}

/** The question that breaks up the most pairs of twins. */
function splitter(problems: readonly Problem[], a: Audit): Problem | null {
  const kinds = [...new Set(problems.map(recipeFor))].filter((k): k is string => k !== null);
  let best: { p: Problem; split: number; size: number } | null = null;
  for (const p of kinds.flatMap((k) => pool(k, 150, 11))) {
    let split = 0;
    for (const g of a.twins) split += new Set(g.map((r) => slip(r.rule, p))).size - 1;
    const size = prompt(p).length;
    if (split && (!best || split > best.split || (split === best.split && size < best.size))) best = { p, split, size };
  }
  return best?.p ?? null;
}

function explain(index: number, before: Audit, from: Problem, to: Problem): Edit {
  const shows = (r: Row): string => slip(r.rule, to);
  const separates: [Rule, Rule][] = [];
  for (const g of before.twins) {
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) if (shows(g[i]!) !== shows(g[j]!)) separates.push([g[i]!.rule, g[j]!.rule]);
  }
  return { index, from, to, catches: before.invisible.filter(shows).map((r) => r.rule), separates };
}
