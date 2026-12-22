import { describe, expect, it } from 'vitest';
import { readAnswer } from '../src/answer.ts';
import { EXAMPLES } from '../src/examples.ts';
import { kindOf, pool, recipeFor } from '../src/generate.ts';
import { askedOf, diagnose, documented, relatives } from '../src/infer.ts';
import { LIBRARY, rule } from '../src/library.ts';
import { parse } from '../src/parse.ts';
import { ask, nextQuestion } from '../src/probe.ts';
import { prompt, same, solve } from '../src/problem.ts';
import { run } from '../src/rules/types.ts';
import { SCENE_KINDS, clash, scenes } from '../src/sense.ts';
import type { Evidence } from '../src/synth.ts';

const paper = (rows: readonly (readonly [string, string])[]): Evidence[] =>
  rows.map(([q, a]) => {
    const problem = parse(q)!;
    return { problem, wrote: readAnswer(problem, a)! };
  });

/** Every conversion and decimal sum Benny gave, copied from Erlwanger (1973). */
const CONVERSIONS = paper([
  ['2/10 as a decimal', '1.2'], ['5/10 as a decimal', '1.5'], ['400/400 as a decimal', '8.00'], ['9/10 as a decimal', '1.9'],
  ['429/100 as a decimal', '5.29'], ['3/1000 as a decimal', '1.003'], ['27/15 as a decimal', '4.2'], ['1/8 as a decimal', '.9'],
  ['1/9 as a decimal', '1.0'], ['4/6 as a decimal', '1.0'], ['4/11 as a decimal', '1.5'], ['11/4 as a decimal', '1.5'],
]);
const DECIMALS = paper([
  ['.3 + .4', '.07'], ['.44 + .44', '.0088'], ['4 + 1.6', '2.0'], ['7.48 - 7', '7.41'],
  ['2 + .8', '1.0'], ['2 + .3', '.5'], ['.7 × .5', '.35'], ['8 × .4', '3.2'],
]);

describe('Benny, with the library switched off', () => {
  it('finds his conversion rule from his answers', () => {
    const d = diagnose(CONVERSIONS, { rules: [] });
    expect(d.findings).toHaveLength(1);
    expect(d.findings[0]!.fits).toHaveLength(12);
    expect(d.findings[0]!.theory.found!.says).toBe('Adds the two numbers, then puts the point after the first digit.');
    expect(d.unexplained).toEqual([]);
  });

  it('finds one rule behind his adding, subtracting and multiplying', () => {
    const d = diagnose(DECIMALS, { rules: [] });
    expect(d.findings).toHaveLength(1);
    expect(d.findings[0]!.breaks).toEqual([]);
    expect(d.findings[0]!.theory.found!.says).toMatch(/as many decimal places as the numbers have altogether/);
    // His multiplication was right, which is how the rule stayed hidden.
    expect(d.findings[0]!.hides).toHaveLength(2);
  });

  it('needs only two conversions before it can say what he will write next', () => {
    const d = diagnose(CONVERSIONS.slice(0, 2), { rules: [] });
    const f = d.findings[0]!;
    const next = nextQuestion([{ theory: f.theory, share: f.share }, ...f.rivals], relatives(CONVERSIONS[0]!.problem), askedOf(d))!;
    expect(next.predictions.length).toBeGreaterThan(1);
  });

  it('recognises both rules by name with the library on', () => {
    const d = diagnose([...CONVERSIONS, ...DECIMALS]);
    expect(d.findings.map((f) => f.theory.rule?.id).sort()).toEqual(['dec-count-places', 'frac-to-dec-benny']);
  });
});

describe('diagnosis', () => {
  it.each(LIBRARY.map((r) => [r.id, r] as const))('%s: explains every wrong answer it causes', (_, r) => {
    const kind = recipeFor(parse(EXAMPLES[r.id]!.shows)!)!;
    const asked = pool(kind, 250, 21).filter((p) => { const a = run(r, p); return a && !same(a, solve(p)); }).slice(0, 4);
    const evidence = asked.flatMap((problem) => { const wrote = readAnswer(problem, run(r, problem)!.text); return wrote ? [{ problem, wrote }] : []; });
    expect(asked.length).toBeGreaterThan(1);
    expect(evidence.length, 'the answers a rule gives can be read back').toBe(asked.length);
    const d = diagnose(evidence);
    expect(d.unexplained).toEqual([]);
    // Whatever it settles on, the true rule is the answer or still in the running, or behaves the same here.
    const top = d.findings[0]!;
    const field = [top.theory, ...top.rivals.map((x) => x.theory)];
    expect(field.some((t) => t.rule?.id === r.id || asked.every((p) => same(t.answer(p)!, run(r, p)!)))).toBe(true);
  });

  it('leaves a perfect paper alone', () => {
    const d = diagnose(paper([['1/2 + 1/3', '5/6'], ['43 + 25', '68'], ['3²', '9']]));
    expect(d.findings).toEqual([]);
    expect(d.unexplained).toEqual([]);
  });

  it('calls a slip a slip', () => {
    const d = diagnose(paper([['43 + 25', '69'], ['58 - 27', '31'], ['12 × 14', '168'], ['20% of 50', '10']]));
    expect(d.findings).toEqual([]);
    expect(d.unexplained).toEqual([0]);
  });

  it('notices when a rule is used only some of the time', () => {
    const d = diagnose(paper([['1/2 + 1/3', '2/5'], ['1/4 + 1/2', '3/4'], ['2/3 + 1/4', '3/7'], ['1/5 + 2/5', '3/5'], ['3/8 + 1/3', '4/11'], ['1/6 + 1/2', '2/3']]));
    expect(d.findings[0]!.theory.rule?.id).toBe('frac-add-across');
    expect(d.findings[0]!.always).toBe(false);
  });

  it('finds two separate ideas on one paper', () => {
    const d = diagnose(paper([['1/2 + 1/3', '2/5'], ['2/3 + 1/4', '3/7'], ['3²', '6'], ['5²', '10'], ['43 + 25', '68']]));
    expect(d.findings.map((f) => f.theory.rule?.id).sort()).toEqual(['frac-add-across', 'power-as-times']);
  });

  it('finds a rule that is in nobody’s list', () => {
    const d = diagnose(paper([['20% of 60', '26'], ['30% of 50', '35'], ['25% of 100', '35']]));
    expect(d.findings[0]!.theory.rule).toBeNull();
    expect(d.findings[0]!.theory.found!.says).toBe('Divides the amount by 10, then adds the percentage.');
  });

  it('will not announce an unknown rule from a single answer', () => {
    expect(diagnose(paper([['20% of 60', '26']])).findings).toEqual([]);
  });

  // The first run on held-out data announced a rule for the top and another for
  // the bottom, found among thousands, on the strength of two answers.
  it('does not mistake a coincidence for a rule', () => {
    const d = diagnose(paper([['6/10 ÷ 2/4', '3/2'], ['7/5 ÷ 3/2', '2/2']]));
    expect(d.findings.filter((f) => !f.theory.rule)).toEqual([]);
  });

  it('counts how many rules it tried', () => {
    const f = diagnose(CONVERSIONS, { rules: [] }).findings[0]!.theory.found!;
    expect(f.tried).toBeGreaterThan(100);
    expect(f.cost).toBeGreaterThan(5);
  });

  it('asks a question that splits theories that agree so far', () => {
    const d = diagnose(paper([['52 - 27', '35'], ['63 - 48', '25']]));
    const f = d.findings[0]!;
    expect(f.rivals.length).toBeGreaterThan(0);
    const next = nextQuestion([{ theory: f.theory, share: f.share }, ...f.rivals], relatives(parse('52 - 27')!), askedOf(d))!;
    expect(next.predictions.length).toBeGreaterThan(1);
    expect(next.bits).toBeGreaterThan(0.5);
  });
});

describe('choosing the next question', () => {
  it('has something useful to ask after one odd answer it can’t explain', () => {
    const d = diagnose(paper([['20% of 60', '26']]));
    expect(d.unexplained).toEqual([0]);
    const next = ask(d, 0)!;
    expect(next.bits).toBeGreaterThan(1);
    // The likeliest wrong ideas must not all hide behind the right answer.
    expect(next.predictions.find((x) => x.right)!.share).toBeLessThan(0.6);
  });

  it('never repeats a question', () => {
    const rows: [string, string][] = [['1/2 + 1/3', '2/5']];
    const seen = new Set(['1/2 + 1/3']);
    for (let i = 0; i < 6; i++) {
      const d = diagnose(paper(rows));
      const q = prompt(ask(d, d.findings[0] ?? 0)!.problem);
      expect(seen.has(q)).toBe(false);
      seen.add(q);
      rows.push([q, run(rule('frac-add-across'), parse(q))!.text]);
    }
    expect(diagnose(paper(rows)).findings[0]!.theory.rule!.id).toBe('frac-add-across');
  });
});

describe('real situations', () => {
  it.each(SCENE_KINDS)('%s: never casts doubt on the right answer', (kind) => {
    const all = scenes(kind, 600, 8);
    expect(all.length).toBeGreaterThan(20);
    for (const s of all) {
      expect(recipeFor(s.problem) ?? kindOf(s.problem), s.ask).toBe(kind);
      expect(s.doubt(solve(s.problem)), `${prompt(s.problem)}: ${s.ask}`).toBeNull();
      expect(s.ask).not.toMatch(/undefined|NaN|(?<![\d.])1 (meters|degrees|liters|cups)\b/);
    }
  });

  it.each(LIBRARY.map((r) => [r.id, r] as const))('%s: meets a situation it cannot survive', (_, r) => {
    const c = clash(documented(r), [recipeFor(parse(EXAMPLES[r.id]!.shows)!)!])!;
    expect(c).not.toBeNull();
    expect(same(c.says, solve(c.scene.problem))).toBe(false);
    expect(c.why).not.toMatch(/undefined|NaN/);
  });

  it('works for rules found by searching, too', () => {
    const d = diagnose(CONVERSIONS, { rules: [] });
    const c = clash(d.findings[0]!.theory, ['toDecimal'])!;
    expect(c.why.length).toBeGreaterThan(10);
  });

  it('gives Benny’s decimal rule the kind of question that troubled him', () => {
    const c = clash(documented(rule('dec-count-places')), ['+:dec'])!;
    expect(c.why).toMatch(/all by itself|shorter than|longer than that/);
  });
});
