/** Reads a table of answers copied from a spreadsheet, and sorts a class by what they seem to think. */
import { readAnswer } from '../../engine/src/answer.ts';
import { rng } from '../../engine/src/generate.ts';
import { type Diagnosis, type Finding, diagnose } from '../../engine/src/infer.ts';
import { rule } from '../../engine/src/library.ts';
import { type Line, parse, parseLine } from '../../engine/src/parse.ts';
import { type Problem, prompt, solve } from '../../engine/src/problem.ts';
import { repair } from '../../engine/src/repair.ts';
import { type Rule, run } from '../../engine/src/rules/types.ts';
import type { Evidence } from '../../engine/src/synth.ts';
import { DEMO } from './presets.ts';

export interface Pupil {
  readonly name: string;
  readonly answers: readonly string[];
}

export interface Class {
  readonly questions: readonly Line[];
  readonly pupils: readonly Pupil[];
}

/** One line of a spreadsheet: tabs when copied from one, commas (and quotes) when saved from one. */
export function cells(line: string, by: string): string[] {
  if (by === '\t') return line.split('\t').map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
  const out = [''];
  let quoted = false;
  for (const c of line) {
    if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) out.push('');
    else out[out.length - 1] += c;
  }
  return out.map((c) => c.trim());
}

/** First row: the questions. Every other row: a name, then that student's answers. */
export function readClass(text: string): Class {
  const by = text.includes('\t') ? '\t' : ',';
  const rows = text.split(/\r?\n/).filter((l) => l.trim()).map((l) => cells(l, by));
  const [head = [], ...rest] = rows;
  return {
    questions: head.slice(1).map((q) => parseLine(q)),
    pupils: rest.map(([name = '', ...answers]) => ({ name, answers })),
  };
}

export interface Read {
  readonly pupil: Pupil;
  readonly d: Diagnosis;
  /** Answers we couldn't read, or to questions we couldn't. */
  readonly skipped: number;
}

export function readPupil(c: Class, pupil: Pupil): Read {
  let skipped = 0;
  const evidence = c.questions.flatMap(({ problem }, i): Evidence[] => {
    const raw = pupil.answers[i] ?? '';
    const wrote = problem && raw ? readAnswer(problem, raw) : null;
    if (!wrote) skipped++;
    return problem && wrote ? [{ problem, wrote }] : [];
  });
  return { pupil, d: diagnose(evidence), skipped };
}

export interface Group {
  readonly id: string;
  readonly finding: Finding;
  readonly d: Diagnosis;
  readonly names: readonly string[];
}

/** Students who seem to share an idea, biggest group first. One student can be in two groups. */
export function groups(reads: readonly Read[]): Group[] {
  const by = new Map<string, { finding: Finding; d: Diagnosis; names: string[] }>();
  for (const { pupil, d } of reads) {
    for (const f of d.findings) {
      const g = by.get(f.theory.id) ?? { finding: f, d, names: [] };
      g.names.push(pupil.name);
      by.set(f.theory.id, g);
    }
  }
  return [...by].map(([id, g]) => ({ id, ...g })).sort((a, b) => b.names.length - a.names.length);
}

/** A made-up class. Each student understands everything except, perhaps, one thing. */
const PUPILS: readonly (readonly [string, string | null])[] = [
  ['Aaliyah', 'frac-common-bottom-only'], ['Ben', 'whole-sub-smaller-from-larger'], ['Carlos', 'order-left-to-right'], ['Chloe', null],
  ['Daniel', 'dec-split-at-point'], ['Elena', 'percent-means-divide'], ['Fatima', 'frac-common-bottom-only'], ['Grace', 'frac-add-across'],
  ['Hassan', 'dec-split-at-point'], ['Isla', 'order-left-to-right'], ['Jamal', null], ['Kofi', 'power-as-times'],
  ['Leila', 'whole-sub-smaller-from-larger'], ['Lucas', 'percent-means-divide'], ['Maya', 'dec-split-at-point'], ['Noah', 'frac-add-across'],
  ['Olivia', null], ['Priya', 'order-left-to-right'], ['Quinn', 'dec-split-at-point'], ['Rosa', 'whole-sub-smaller-from-larger'],
  ['Sam', 'power-as-times'], ['Tariq', null], ['Uma', 'order-left-to-right'], ['Wei', 'percent-means-divide'],
];
/** Students who also make one careless slip, and on which question. */
const SLIPS: Record<string, number> = { Jamal: 1, Elena: 4 };

const writes = (r: Rule | null, p: Problem): string => (r ? run(r, p)?.text : null) ?? solve(p).text;

/** The same made-up class sitting whatever quiz you give them, as a spreadsheet. */
export function sampleClass(quiz: readonly Problem[]): string {
  const luck = rng(11);
  const row = ([name, id]: (typeof PUPILS)[number]): string =>
    [name, ...quiz.map((p, i) => {
      const text = writes(id ? rule(id) : null, p);
      return SLIPS[name] === i ? text.replace(/\d$/, (x) => String((Number(x) + 1 + Math.floor(luck() * 3)) % 10)) : text;
    })].join('\t');
  return [['Student', ...quiz.map(prompt)].join('\t'), ...PUPILS.map(row)].join('\n');
}

export interface Outcome {
  readonly groups: readonly { readonly idea: string; readonly voice: string; readonly names: readonly string[] }[];
  /** Students the results say nothing about. `unseen` ones do hold a wrong idea. */
  readonly quiet: readonly { readonly name: string; readonly unseen: boolean }[];
}

/** What a teacher would learn about the made-up class from the sample quiz, before and after it's fixed. */
export function compareClass(): { readonly before: Outcome; readonly after: Outcome } {
  const quiz = DEMO.map((q) => parse(q));
  const outcome = (problems: readonly Problem[]): Outcome => {
    const c = readClass(sampleClass(problems));
    const found = groups(c.pupils.map((p) => readPupil(c, p)));
    const named = new Set(found.flatMap((g) => g.names));
    return {
      groups: found.map((g) => ({ idea: g.finding.theory.rule!.name, voice: g.finding.theory.rule!.voice, names: g.names })),
      quiet: PUPILS.filter(([name]) => !named.has(name)).map(([name, id]) => ({ name, unseen: id !== null })),
    };
  };
  return { before: outcome(quiz), after: outcome(repair(quiz).after.problems) };
}
