/** England's national papers, 2024 to 2026, checked against the official mark schemes. */
import { describe, expect, it } from 'vitest';
import ks2 from '../../research/data/ks2.json';
import { readAnswer } from '../src/answer.ts';
import { rule } from '../src/library.ts';
import { parse, parseLine } from '../src/parse.ts';
import { same, solve } from '../src/problem.ts';
import { run } from '../src/rules/types.ts';

describe.each(Object.entries(ks2.papers))('the %s paper', (_, { rows }) => {
  const readable = rows.filter(([q]) => parseLine(q!).problem);

  it('can be read almost entirely, and the rest is left out, not guessed at', () => {
    expect(rows).toHaveLength(36);
    expect(readable.length).toBeGreaterThanOrEqual(34);
    for (const [q] of rows) if (!parseLine(q!).problem) expect(parseLine(q!).why).toBeTruthy();
  });

  it.each(readable.map(([q, a]) => [q!, a!] as const))('%s is %s', (q, official) => {
    const p = parse(q);
    expect(same(readAnswer(p, official)!.answer, solve(p))).toBe(true);
  });
});

it.each(ks2.placeValueErrors.rows as [string, string, string][])('%s: the markers’ own example of a place value error, %s = %s', (_, q, wrong) => {
  expect(run(rule('whole-mul-no-shift'), parse(q))!.text).toBe(wrong);
});
