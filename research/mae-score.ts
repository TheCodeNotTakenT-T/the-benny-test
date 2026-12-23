/**
 * Scores the engine on MaE. See PREREGISTRATION.md, part two.
 *
 * out/mae-results.json is the one held-out run, and nothing writes to it any
 * more. This writes out/mae-latest.json, so the two can be compared.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { readAnswer } from '../engine/src/answer.ts';
import { diagnose } from '../engine/src/infer.ts';
import { LIBRARY } from '../engine/src/library.ts';
import { parseLine } from '../engine/src/parse.ts';
import { type Problem, prompt, same, solve } from '../engine/src/problem.ts';
import { run } from '../engine/src/rules/types.ts';
import type { Evidence } from '../engine/src/synth.ts';

interface Row {
  'Misconception ID': string;
  Misconception: string;
  Question: string;
  'Incorrect Answer': string;
  'Correct Answer': string;
}

const rows = JSON.parse(readFileSync(process.argv[2] ?? 'research/raw/mae.json', 'utf8')) as Row[];

/** The whole question, or the first line or sentence of it that reads as a question. */
function read(q: string): Problem | null {
  for (const part of [q, ...q.split(/\n|(?<=[.?:;])\s+/)]) {
    const p = parseLine(part).problem;
    if (p) return p;
  }
  return null;
}

/** The dataset records working, such as "2/3 × 4 = 8/12". The answer is what comes last. */
function final(p: Problem, text: string): string {
  const line = text.trim().split(/\n/).at(-1)!;
  const sides = /^(.+?)\s*([<>])\s*(.+)$/.exec(line);
  if (p.t === 'compare' && sides) return (sides[2] === '>') === (p.want === 'largest') ? sides[1]! : sides[3]!;
  return line.split('=').at(-1)!.trim();
}

interface Item extends Evidence {
  id: string;
}

let readable = 0;
let agree = 0;
const items: Item[] = [];
for (const r of rows) {
  const problem = read(r.Question);
  if (!problem) continue;
  readable++;
  const right = readAnswer(problem, final(problem, r['Correct Answer']));
  if (right && same(right.answer, solve(problem))) agree++;
  const wrote = readAnswer(problem, final(problem, r['Incorrect Answer']));
  // If our answer to the question is not theirs, we have misread it. Leave it out.
  if (!right || !same(right.answer, solve(problem)) || !wrote || same(wrote.answer, solve(problem))) continue;
  items.push({ id: r['Misconception ID'], problem, wrote });
}

const hits = (e: Evidence): string[] => LIBRARY.filter((x) => { const a = run(x, e.problem); return a && same(a, e.wrote.answer); }).map((x) => x.id);
const library = items.map((e) => ({ id: e.id, question: prompt(e.problem), wrote: e.wrote.text, right: solve(e.problem).text, rules: hits(e) }));

let pairs = 0;
let lucky = 0;
for (const a of items) for (const b of items) {
  if (a === b) continue;
  const wrote = readAnswer(a.problem, b.wrote.text);
  if (!wrote || same(wrote.answer, solve(a.problem))) continue;
  pairs++;
  if (hits({ problem: a.problem, wrote }).length) lucky++;
}

const byId = new Map<string, Item[]>();
for (const e of items) byId.set(e.id, [...(byId.get(e.id) ?? []), e]);
const sets = [...byId].filter(([, es]) => es.length >= 2).map(([id, es]) => {
  const d = diagnose(es);
  const best = d.findings[0];
  return { id, examples: es.length, explained: best?.fits.length ?? 0, by: best ? (best.theory.rule?.id ?? best.theory.found!.says) : null, documented: Boolean(best?.theory.rule) };
});

const out = {
  examples: rows.length,
  misconceptions: new Set(rows.map((r) => r['Misconception ID'])).size,
  readable,
  rightAnswerAgrees: agree,
  usable: items.length,
  usableMisconceptions: byId.size,
  libraryHits: library.filter((x) => x.rules.length).length,
  chance: { pairs, hits: lucky },
  sets: { tested: sets.length, explained: sets.filter((s) => s.explained >= 2).length },
  detail: { library, sets },
};
writeFileSync('research/out/mae-latest.json', `${JSON.stringify(out, null, 1)}\n`);
const { detail: _, ...top } = out;
console.log(JSON.stringify(top, null, 1));
