/**
 * A sample of what research/deepmind.py makes: twelve questions of every kind.
 * Most are kinds this tool can't grade. It has to leave those out, however much
 * they look like something it can.
 */
import { expect, it } from 'vitest';
import published from '../../research/out/reader-check.json';
import { parseLine } from '../src/parse.ts';
import { prompt, solve } from '../src/problem.ts';
import sample from './deepmind.json';

it('never takes one of DeepMind’s questions for something it isn’t', () => {
  let read = 0;
  for (const [q, a] of sample as [string, string][]) {
    const { problem } = parseLine(q);
    if (!problem) continue;
    read++;
    const { n, d } = solve(problem).value!;
    const [top, bottom = '1'] = a.split('/');
    const theirs = Number(top) / Number(bottom);
    expect(Math.abs(n / d - theirs), `${q} read as ${prompt(problem)}`).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(theirs)));
  }
  expect(read).toBeGreaterThan(60);
});

it('got every question right that it accepted from the full set', () => {
  expect(published.read).toBeGreaterThan(1000);
  expect(published.agree).toBe(published.read);
});
