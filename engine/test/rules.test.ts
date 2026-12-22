import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../src/examples.ts';
import { LIBRARY, rule } from '../src/library.ts';
import { parse } from '../src/parse.ts';
import { type Problem, same, solve } from '../src/problem.ts';
import { run } from '../src/rules/types.ts';
import { SOURCES } from '../src/sources.ts';

const q = (text: string): Problem => {
  const p = parse(text);
  if (!p) throw new Error(`could not read: ${text}`);
  return p;
};
const says = (id: string, text: string): string | undefined => run(rule(id), q(text))?.text;

describe('the library', () => {
  it('has a unique id, a voice, an origin and a source for every rule', () => {
    expect(new Set(LIBRARY.map((r) => r.id)).size).toBe(LIBRARY.length);
    for (const r of LIBRARY) {
      expect(r.voice.length, r.id).toBeGreaterThan(10);
      expect(r.origin.length, r.id).toBeGreaterThan(20);
      expect(r.sources.length, r.id).toBeGreaterThan(0);
      for (const s of r.sources) expect(SOURCES[s], `${r.id} cites ${s}`).toBeDefined();
    }
  });

  it('has a worked example for every rule and no strays', () => {
    expect(Object.keys(EXAMPLES).sort()).toEqual(LIBRARY.map((r) => r.id).sort());
  });
});

describe.each(LIBRARY.map((r) => [r.id, r] as const))('%s', (id, r) => {
  const e = EXAMPLES[id]!;
  it(`shows on ${e.shows}`, () => {
    const a = run(r, q(e.shows));
    expect(a?.text).toBe(e.gives);
    expect(same(a!, solve(q(e.shows)))).toBe(false);
  });
  if (e.hides) {
    it(`hides on ${e.hides}`, () => {
      const a = run(r, q(e.hides!));
      expect(a).not.toBeNull();
      expect(same(a!, solve(q(e.hides!)))).toBe(true);
    });
  }
});

describe('Benny, 1973', () => {
  // Every answer below is one Benny gave Erlwanger, checked against the scanned pages.
  it.each([
    ['2/10', '1.2'], ['5/10', '1.5'], ['400/400', '8.00'], ['9/10', '1.9'], ['429/100', '5.29'], ['3/1000', '1.003'],
    ['27/15', '4.2'], ['1/8', '.9'], ['1/9', '1.0'], ['4/6', '1.0'], ['4/11', '1.5'], ['11/4', '1.5'],
  ])('writes %s as %s', (f, answer) => {
    const a = run(rule('frac-to-dec-benny'), q(`Write ${f} as a decimal`))!;
    const bare = (s: string): string => s.replace(/^0(?=\.)/, '');
    expect(bare(a.text)).toBe(answer);
  });

  it.each([
    ['.3 + .4', 7, 100], ['.44 + .44', 88, 10000], ['4 + 1.6', 2, 1], ['7.48 - 7', 741, 100], ['2 + .8', 1, 1], ['2 + .3', 5, 10],
    ['.7 × .5', 35, 100], ['8 × .4', 32, 10], ['.2 × .3 × .4', 24, 1000],
  ])('works out %s the same way', (text, n, d) => {
    const a = run(rule('dec-count-places'), q(text))!;
    expect(a.value!.n / a.value!.d).toBeCloseTo(n / d, 12);
  });
});

describe('two bugs, one answer', () => {
  it('52 - 27 cannot tell two different bugs apart, and 53 - 27 can', () => {
    expect(says('whole-sub-smaller-from-larger', '52 - 27')).toBe('35');
    expect(says('whole-sub-borrow-keep', '52 - 27')).toBe('35');
    expect(says('whole-sub-smaller-from-larger', '53 - 27')).toBe('34');
    expect(says('whole-sub-borrow-keep', '53 - 27')).toBe('36');
  });
});
