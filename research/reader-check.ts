/**
 * Does the reader ever take a question for something it isn't? This gives it
 * thousands of questions that other people's software made, most of them kinds
 * it can't grade, and compares its answers with theirs.
 *
 *   python research/deepmind.py questions.jsonl
 *   npx tsx research/reader-check.ts questions.jsonl
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseLine } from '../engine/src/parse.ts';
import { type Answer, prompt, solve } from '../engine/src/problem.ts';

interface Row { kind: string; q: string; a: string }

const file = process.argv[2];
if (!file) throw new Error('usage: tsx research/reader-check.ts <questions.jsonl>');
const rows = readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l) as Row);

/** Compared as whole fractions, because some of these answers have twenty digits. */
function equal({ value }: Answer, theirs: string): boolean {
  const m = /^(-?\d+)(?:\.(\d+)|\/(\d+))?$/.exec(theirs);
  if (!value || !m) return false;
  const [, whole, dec = '', bottom = '1'] = m;
  return BigInt(value.n) * BigInt(bottom) * 10n ** BigInt(dec.length) === BigInt(whole! + dec) * BigInt(value.d);
}

const kinds = new Map<string, { asked: number; read: number }>();
let agree = 0;
for (const { kind, q, a } of rows) {
  const k = kinds.get(kind) ?? { asked: 0, read: 0 };
  kinds.set(kind, k);
  k.asked++;
  const { problem } = parseLine(q);
  if (!problem) continue;
  k.read++;
  if (equal(solve(problem), a)) agree++;
  else console.log(`MISREAD ${q}\n   as ${prompt(problem)}, which is ${solve(problem).text}, not ${a}`);
}
const read = [...kinds.values()].reduce((sum, k) => sum + k.read, 0);
const out = { questions: rows.length, kinds: kinds.size, kindsRead: [...kinds.values()].filter((k) => k.read).length, read, agree };
writeFileSync('research/out/reader-check.json', `${JSON.stringify(out, null, 1)}\n`);
for (const [kind, k] of kinds) if (k.read) console.log(`${kind}: read ${k.read} of ${k.asked}`);
console.log(out);
