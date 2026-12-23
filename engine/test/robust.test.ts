import { describe, expect, it } from 'vitest';
import { readAnswer } from '../src/answer.ts';
import { KINDS, type Rng, random, recipeFor, rng } from '../src/generate.ts';
import { diagnose } from '../src/infer.ts';
import { LIBRARY } from '../src/library.ts';
import { parse as parseOne } from '../src/parse.ts';
import { ask } from '../src/probe.ts';
import { type Problem, num, solve } from '../src/problem.ts';
import { run } from '../src/rules/types.ts';
import { clash } from '../src/sense.ts';
import type { Evidence } from '../src/synth.ts';

const oneOf = <T>(xs: readonly T[], r: Rng): T => xs[Math.floor(r() * xs.length)]!;

/** Whatever this student feels like writing: one of our ideas, a slip, or the right answer. */
function scribble(p: Problem, r: Rng): string {
  const right = solve(p);
  const x = r();
  if (x < 0.25) return right.text;
  if (x < 0.75) {
    const ideas = LIBRARY.flatMap((rule) => run(rule, p) ?? []);
    if (ideas.length) return oneOf(ideas, r).text;
  }
  return right.value ? num({ n: right.value.n + Math.floor(r() * 9) - 4, d: right.value.d }).text : right.text;
}

describe('papers nobody planned for', () => {
  it('reads any mixture of questions and answers without falling over', () => {
    const r = rng(90210);
    let findings = 0;
    for (let paper = 0; paper < 40; paper++) {
      const evidence = Array.from({ length: 14 }, (): Evidence[] => {
        const problem = random(oneOf(KINDS, r), r);
        const wrote = readAnswer(problem, scribble(problem, r));
        return wrote ? [{ problem, wrote }] : [];
      }).flat();
      const d = diagnose(evidence);
      findings += d.findings.length;
      for (const f of d.findings) {
        ask(d, f);
        clash(f.theory, f.fits.flatMap((i) => recipeFor(evidence[i]!.problem) ?? []));
      }
      for (const i of d.unexplained) ask(d, i);
    }
    expect(findings).toBeGreaterThan(40);
  });

  it('leaves out an answer too long to hold exactly', () => {
    for (const line of ['3/4 + 1/2', 'Which is larger: 1/2 or 1/3?', 'Simplify 6/8', '3x + 4', '9 × 7']) {
      const p = parseOne(line);
      for (const text of ['12345678901234567890/3', '1/99999999999999999999', '99999999999999999 1/2', '1/0', '0.12345678901234567']) {
        const wrote = readAnswer(p, text);
        expect(() => diagnose(wrote ? [{ problem: p, wrote }] : []), `${line} ${text}`).not.toThrow();
      }
    }
  });

  it('keeps a found rule to the kind of question it was found on', () => {
    // Two wrong decimal comparisons and a fraction comparison on one paper used to crash the search.
    const rows = [['Which is larger: 0.45 or 0.6?', '0.45'], ['Which is larger: 0.3 or 0.125?', '0.125'], ['Which is larger: 1/2 or 1/3?', '1/2']] as const;
    const evidence = rows.map(([q, a]): Evidence => { const problem = parseOne(q); return { problem, wrote: readAnswer(problem, a)! }; });
    const d = diagnose(evidence, { rules: [] });
    expect(d.findings[0]?.fits).toEqual([0, 1]);
    expect(d.findings[0]!.theory.answer(evidence[2]!.problem)).toBeNull();
  });
});
