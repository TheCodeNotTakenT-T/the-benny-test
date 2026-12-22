import { describe, expect, it } from 'vitest';
import { audit, nameable, passing } from '../src/audit.ts';
import { EXAMPLES } from '../src/examples.ts';
import { KINDS, kindOf, pool, variants } from '../src/generate.ts';
import { LIBRARY } from '../src/library.ts';
import { parse, parseQuiz } from '../src/parse.ts';
import { type Problem, prompt, same, solvable, solve } from '../src/problem.ts';
import { repair } from '../src/repair.ts';
import { run } from '../src/rules/types.ts';

const q = (text: string): Problem => parse(text)!;
const quiz = (...lines: string[]): Problem[] => lines.map(q);
const everything = KINDS.flatMap((k) => pool(k, 200));

describe('generated questions', () => {
  it('every kind can be made, solved, printed and read back unchanged', () => {
    for (const p of everything) {
      expect(solvable(p)).toBe(true);
      const back = parse(prompt(p));
      expect(back, prompt(p)).not.toBeNull();
      expect(prompt(back!)).toBe(prompt(p));
      expect(same(solve(back!), solve(p)), prompt(p)).toBe(true);
    }
  });
});

describe('every rule, over thousands of questions', () => {
  it.each(LIBRARY.map((r) => [r.id, r] as const))('%s can be caught, and hides only where we say it can', (id, r) => {
    let caught = 0;
    let blind = 0;
    for (const p of everything) {
      const a = run(r, p);
      if (!a) continue;
      if (same(a, solve(p))) blind++;
      else caught++;
    }
    expect(caught, 'caught').toBeGreaterThan(0);
    // A rule with no `hides` example claims it can never get a question right.
    if (!EXAMPLES[id]!.hides) expect(blind, 'blind').toBe(0);
  });
});

describe('audit', () => {
  it('gives a perfect score to a student who thinks ² means times 2, if the question is 2²', () => {
    const a = audit(quiz('2²', '10% of 60'));
    expect(a.invisible.map((r) => r.rule.id)).toContain('power-as-times');
    expect(a.invisible.map((r) => r.rule.id)).toContain('percent-means-divide');
    expect(passing(a).map((r) => r.rule.id)).toContain('power-as-times');
  });

  it('spots two misconceptions that hand in the same paper', () => {
    const a = audit(quiz('52 - 27'));
    expect(a.twins.some((g) => g.map((r) => r.rule.id).sort().join() === 'whole-sub-borrow-keep,whole-sub-smaller-from-larger')).toBe(true);
  });
});

describe('ideas that are right here and wrong elsewhere', () => {
  it('does not blame a multiplication quiz for missing Benny’s place counting', () => {
    const a = audit(quiz('0.3 × 0.4', '0.7 × 0.5'));
    expect(a.elsewhere.map((r) => r.rule.id)).toContain('dec-count-places');
    expect(a.invisible.map((r) => r.rule.id)).not.toContain('dec-count-places');
  });
});

describe('variants', () => {
  it('stay the same kind of question and never repeat the original', () => {
    for (const p of KINDS.flatMap((k) => pool(k, 6))) {
      const vs = variants(p);
      for (const v of vs) {
        expect(prompt(v.problem)).not.toBe(prompt(p));
        if (p.t !== 'expr') expect(kindOf(v.problem)).toBe(kindOf(p));
      }
      expect(new Set(vs.map((v) => prompt(v.problem))).size).toBe(vs.length);
    }
  });
});

describe('repair', () => {
  it.each(Object.entries(EXAMPLES).filter(([, e]) => e.hides).map(([id, e]) => [id, e.hides!] as const))(
    'brings %s out of hiding (%s)',
    (id, hides) => {
      const r = repair([q(hides)]);
      const outcome = `after: ${r.after.problems.map(prompt).join(' ; ')}`;
      if (r.before.elsewhere.some((x) => x.rule.id === id)) {
        // Right for this kind of question, so the fix is a different kind.
        const ask = r.elsewhere.find((x) => x.rule.id === id)!.ask;
        expect(audit([ask]).caught.map((x) => x.rule.id)).toContain(id);
        return;
      }
      expect(r.after.caught.map((x) => x.rule.id), outcome).toContain(id);
      expect(r.after.invisible, outcome).toHaveLength(0);
      // One question can't show two opposite ideas, so sometimes a second is added.
      expect(r.edits.length + r.added.length, outcome).toBeLessThanOrEqual(3);
    },
  );

  it('never hides something that used to show, and leaves a good quiz alone', () => {
    const good = quiz('53 - 27', '304 - 127', '50 - 27');
    const r = repair(good);
    expect(r.edits).toHaveLength(0);
    expect(r.added).toHaveLength(0);
  });

  it('every change it keeps is needed', () => {
    const start = quiz('2²', '10% of 60', '3 × 4 + 2', 'Area of a 3 by 6 rectangle', 'Find the mean of 2, 4, 6', '58 - 27', '4 × 0.2');
    const r = repair(start);
    expect(r.after.invisible).toHaveLength(0);
    for (const e of r.edits) {
      const without = r.after.problems.map((p, i) => (i === e.index ? e.from : p));
      expect(audit(without).invisible.length, prompt(e.to)).toBeGreaterThan(0);
    }
  });

  it('can also make the answers name the misconception', () => {
    const r = repair(quiz('52 - 27', '64 - 38'), 'name');
    const names = nameable(r.after).map((x) => x.rule.id);
    expect(names).toContain('whole-sub-borrow-keep');
    expect(names).toContain('whole-sub-smaller-from-larger');
  });
});

describe('reading a quiz', () => {
  it('keeps the order and explains what it skipped', () => {
    const lines = parseQuiz('1) 2²\n2) What is your name?\n3) 10% of 60');
    expect(lines.filter((l) => l.problem)).toHaveLength(2);
    expect(lines.find((l) => !l.problem)?.why).toBeTruthy();
  });
});
