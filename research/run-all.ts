/**
 * Runs every simulated experiment behind the numbers on the site and in the README,
 * and writes research/out/results.json. The site imports that file, so no number
 * is typed by hand. Takes a few minutes. Same seeds, same results.
 *
 *   npm run research            everything
 *   npm run research -- quick   small samples, to check that it runs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { audit, coverage, nameable, passing } from '../engine/src/audit.ts';
import { readAnswer } from '../engine/src/answer.ts';
import { EXAMPLES } from '../engine/src/examples.ts';
import { KINDS, type Rng, pool, random, recipeFor, rng } from '../engine/src/generate.ts';
import { type Theory, askedOf, diagnose, relatives } from '../engine/src/infer.ts';
import { LIBRARY } from '../engine/src/library.ts';
import { parse, parseQuiz } from '../engine/src/parse.ts';
import { ask } from '../engine/src/probe.ts';
import { type Problem, num, prompt, same, solve } from '../engine/src/problem.ts';
import { repair } from '../engine/src/repair.ts';
import { type Rule, run } from '../engine/src/rules/types.ts';
import { type Evidence, familyOf } from '../engine/src/synth.ts';
import { DEMO } from '../web/src/presets.ts';

const QUICK = process.argv.includes('quick');
const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
const pct = (a: number, b: number): number => (b ? Math.round((1000 * a) / b) / 10 : 0);
const mean = (xs: readonly number[]): number => Math.round((100 * xs.reduce((a, b) => a + b, 0)) / (xs.length || 1)) / 100;
const evidence = (rows: readonly (readonly string[])[]): Evidence[] =>
  rows.map(([q, a]) => { const problem = parse(q!); return { problem, wrote: readAnswer(problem, a!)! }; });
const say = (what: string, value: unknown): void => console.log(`${what}: ${JSON.stringify(value)}`);

/** Every answer Benny gave that Erlwanger printed, in the order they appear. */
const CONVERSIONS = ['2/10=1.2', '5/10=1.5', '400/400=8.00', '9/10=1.9', '429/100=5.29', '3/1000=1.003', '27/15=4.2', '1/8=.9', '1/9=1.0', '4/6=1.0', '4/11=1.5', '11/4=1.5']
  .map((s) => s.split('=')).map(([q, a]) => [`${q} as a decimal`, a!] as const);
const DECIMALS = [['.3 + .4', '.07'], ['.44 + .44', '.0088'], ['4 + 1.6', '2.0'], ['7.48 - 7', '7.41'], ['2 + .8', '1.0'], ['2 + .3', '.5'], ['.7 × .5', '.35'], ['8 × .4', '3.2']] as const;

/** Benny's rules, with ours switched off. */
function benny() {
  const all = evidence(CONVERSIONS);
  const whole = diagnose(all, { rules: [] });
  const two = diagnose(all.slice(0, 2), { rules: [] }).findings[0]!.theory;
  const dec = diagnose(evidence(DECIMALS), { rules: [] });
  return {
    conversions: { given: all.length, explained: whole.findings[0]!.fits.length, says: whole.findings[0]!.theory.found!.says, tried: whole.findings[0]!.theory.found!.tried },
    fromTwo: { says: two.found!.says, predicts: all.slice(2).filter((e) => same(two.answer(e.problem)!, e.wrote.answer)).length, of: all.length - 2 },
    decimals: { given: DECIMALS.length, explained: dec.findings[0]!.fits.length + dec.findings[0]!.hides.length, hidden: dec.findings[0]!.hides.length, says: dec.findings[0]!.theory.found!.says },
  };
}

type Paper = { url: string; rows: [string, string][] };
interface Ks2 { papers: Record<string, Paper>; placeValueErrors: { rows: [string, string, string][] } }

/** Three years of England's national test for ten and eleven year olds. */
function national() {
  const data = read<Ks2>('data/ks2.json');
  const years = Object.entries(data.papers).map(([year, { rows }]) => {
    const lines = rows.map(([q]) => parseQuiz(q)[0]!);
    const usable = lines.flatMap((l, i) => (l.problem ? [{ problem: l.problem, official: rows[i]![1] }] : []));
    const a = audit(usable.map((u) => u.problem));
    const fix = repair(usable.map((u) => u.problem));
    return {
      year,
      questions: rows.length,
      read: usable.length,
      agreesWithMarkScheme: usable.filter((u) => same(readAnswer(u.problem, u.official)!.answer, solve(u.problem))).length,
      possible: a.caught.length + a.invisible.length,
      caught: a.caught.length,
      pct: pct(a.caught.length, a.caught.length + a.invisible.length),
      hidden: a.invisible.map((r) => ({ id: r.rule.id, where: r.cells.flatMap((c, i) => (c ? [prompt(a.problems[i]!)] : [])) })),
      afterRepair: { caught: fix.after.caught.length, possible: fix.after.caught.length + fix.after.invisible.length, changed: fix.edits.map((e) => [prompt(e.from), prompt(e.to)]), added: fix.added.map(prompt) },
    };
  });
  const everyYear = years[0]!.hidden.map((h) => h.id).filter((id) => years.every((y) => y.hidden.some((h) => h.id === id)));
  const shift = LIBRARY.find((r) => r.id === 'whole-mul-no-shift')!;
  const errors = data.placeValueErrors.rows;
  return {
    years,
    everyYear,
    // The markers' own examples of a place value error, against our rule for it.
    placeValueErrors: { listed: errors.length, reproduced: errors.filter(([, q, wrong]) => run(shift, parse(q))!.text === wrong).length },
  };
}

/** Ten questions of ten different kinds, with nobody choosing the numbers. */
function randomQuiz(r: Rng): Problem[] {
  const kinds = [...KINDS];
  const quiz: Problem[] = [];
  while (quiz.length < 10) quiz.push(random(kinds.splice(Math.floor(r() * kinds.length), 1)[0]!, r));
  return quiz;
}

function randomQuizzes(count: number) {
  const r = rng(2026);
  const rows = Array.from({ length: count }, () => {
    const fix = repair(randomQuiz(r));
    return { before: coverage(fix.before), after: coverage(fix.after), hidden: fix.before.invisible.length, changed: fix.edits.length, added: fix.added.length };
  });
  return {
    quizzes: count,
    caughtBefore: pct(rows.reduce((a, x) => a + x.before, 0), count),
    caughtAfter: pct(rows.reduce((a, x) => a + x.after, 0), count),
    withAHiddenIdea: pct(rows.filter((x) => x.hidden).length, count),
    hiddenPerQuiz: mean(rows.map((x) => x.hidden)),
    changedPerQuiz: mean(rows.map((x) => x.changed)),
    addedPerQuiz: mean(rows.map((x) => x.added)),
  };
}

/** The kinds of slip people make when they know perfectly well what to do. */
function slipOn(p: Problem, r: Rng): string {
  const right = solve(p);
  if (!right.value) return `${right.text}1`;
  const { n, d } = right.value;
  const off = [1, -1, 2, 10][Math.floor(r() * 4)]!;
  return num({ n: n + off, d }).text;
}

/** One student's whole paper: one wrong idea (or none), and now and then a slip. */
function paperBy(rule: Rule | null, quiz: readonly Problem[], slips: number, r: Rng): Evidence[] {
  return quiz.flatMap((problem) => {
    const meant = (rule && run(rule, problem)) ?? solve(problem);
    const wrote = readAnswer(problem, r() < slips ? slipOn(problem, r) : meant.text);
    return wrote ? [{ problem, wrote }] : [];
  });
}

/** Students who understand everything and slip on one question in ten. Do we accuse them? */
function falseAlarms(count: number, slips: number) {
  const r = rng(77);
  let slipped = 0;
  let accused = 0;
  let blamed = 0;
  for (let i = 0; i < count; i++) {
    const d = diagnose(paperBy(null, randomQuiz(r), slips, r));
    slipped += d.responses.filter((x) => !x.right).length;
    blamed += new Set(d.findings.flatMap((f) => f.fits)).size;
    if (d.findings.length) accused++;
  }
  return { papers: count, slips, wrongAnswers: slipped, takenForAnIdea: blamed, pctOfWrongAnswers: pct(blamed, slipped), papersWithAFinding: pct(accused, count) };
}

/**
 * The whole tool, end to end. Everyone holds one idea the quiz touches, and sits
 * it once. How often do we name that idea, on the quiz as written and as fixed?
 */
function oneSitting(count: number, slips: number) {
  const r = rng(4242);
  const named = { asWritten: 0, fixed: 0, fixedToTellApart: 0 };
  let students = 0;
  for (let i = 0; i < count; i++) {
    const quiz = randomQuiz(r);
    const fix = repair(quiz, 'catch');
    const versions = { asWritten: fix.before.problems, fixed: fix.after.problems, fixedToTellApart: repair(quiz, 'name').after.problems };
    for (const { rule } of [...fix.before.caught, ...fix.before.invisible]) {
      students++;
      for (const [version, problems] of Object.entries(versions) as [keyof typeof versions, readonly Problem[]][]) {
        const d = diagnose(paperBy(rule, problems, slips, rng(6007 * students + 1)));
        if (d.findings.some((f) => f.theory.rule === rule)) named[version]++;
      }
    }
  }
  return { quizzes: count, students, slips, asWritten: pct(named.asWritten, students), fixed: pct(named.fixed, students), fixedToTellApart: pct(named.fixedToTellApart, students) };
}

const wrongFor = (rule: Rule, p: Problem): boolean => { const a = run(rule, p); return a !== null && !same(a, solve(p)); };
const reads = (rule: Rule, p: Problem): boolean => readAnswer(p, run(rule, p)!.text) !== null;
const kindFor = (rule: Rule): string => recipeFor(parse(EXAMPLES[rule.id]!.shows))!;

/** Does this theory write what the student would write, on questions it has not seen? */
function predicts(t: Theory, rule: Rule, on: readonly Problem[]): boolean {
  const tested = on.filter((p) => run(rule, p));
  const agree = tested.filter((p) => same(t.answer(p) ?? solve(p), run(rule, p)!)).length;
  return agree >= 0.95 * tested.length;
}

/** Take a rule out of the library. Can the search find it again from answers alone? */
function rediscovery(sizes: readonly number[]) {
  const detail = LIBRARY.map((rule) => {
    const kind = kindFor(rule);
    const shown = pool(kind, 300, 71).filter((p) => wrongFor(rule, p) && reads(rule, p));
    const id = familyOf(parse(EXAMPLES[rule.id]!.shows)).id;
    const same_ = shown.filter((p) => familyOf(p).id === id);
    const fresh = pool(kind, 120, 1234).filter((p) => familyOf(p).id === id && !same_.slice(0, 8).some((s) => prompt(s) === prompt(p))).slice(0, 40);
    const from = sizes.map((k) => {
      const given = same_.slice(0, k).map((problem): Evidence => ({ problem, wrote: readAnswer(problem, run(rule, problem)!.text)! }));
      const top = diagnose(given, { rules: LIBRARY.filter((r) => r !== rule) }).findings[0];
      return { k, found: Boolean(top && predicts(top.theory, rule, fresh)), says: top?.theory.found?.says ?? top?.theory.rule?.name ?? null };
    });
    return { id: rule.id, from };
  });
  return { rules: LIBRARY.length, sizes: sizes.map((k, i) => ({ answers: k, found: detail.filter((d) => d.from[i]!.found).length })), detail };
}

/**
 * A student who holds one idea and slips now and then. Which next question gets
 * there soonest: the one the tool picks, or any question of the same kind?
 * `listed: false` takes the student's idea out of the library first.
 */
function asking(listed: boolean, students: number, most: number, slips: number) {
  const tally = { chosen: Array<number>(most).fill(0), random: Array<number>(most).fill(0) };
  let n = 0;
  for (const rule of LIBRARY) {
    const kind = kindFor(rule);
    const shown = pool(kind, 300, 9).filter((p) => wrongFor(rule, p) && reads(rule, p));
    const rules = listed ? LIBRARY : LIBRARY.filter((r) => r !== rule);
    for (let s = 0; s < students; s++) {
      const first = shown[(s * 7) % shown.length]!;
      const near = relatives(first, 60, 17);
      const fresh = relatives(first, 60, 4321).slice(0, 80);
      if (!fresh.some((p) => run(rule, p))) continue;
      n++;
      // Each student has their own luck, and it is the same whichever way we ask.
      const luck = rng(7919 * n + 13);
      const slipsAt = Array.from({ length: most }, () => luck() < slips);
      for (const how of ['chosen', 'random'] as const) {
        const r = rng(104729 * n + 7);
        const given: Evidence[] = [{ problem: first, wrote: readAnswer(first, run(rule, first)!.text)! }];
        for (let k = 0; k < most; k++) {
          const d = diagnose(given, { rules });
          const top = d.findings[0];
          if (top && predicts(top.theory, rule, fresh)) tally[how][k]!++;
          if (k === most - 1) break;
          const asked = askedOf(d);
          const left = near.filter((p) => !asked.has(prompt(p)));
          const about = top ?? d.unexplained[0];
          const pick = how === 'chosen' && about !== undefined ? ask(d, about, { rules, from: left })?.problem : undefined;
          const p = pick ?? left[Math.floor(r() * left.length)]!;
          const right = solve(p);
          const meant = run(rule, p) ?? right;
          const wrote = slipsAt[k] && right.value ? readAnswer(p, num({ n: right.value.n + right.value.d, d: right.value.d }).text) : readAnswer(p, meant.text);
          given.push({ problem: p, wrote: wrote ?? { text: meant.text, answer: meant, lit: null } });
        }
      }
    }
  }
  return { students: n, slips, byQuestions: tally.chosen.map((c, i) => ({ answers: i + 1, chosen: pct(c, n), random: pct(tally.random[i]!, n) })) };
}

/** The sample quiz on the site. We picked these numbers to be blind. */
function demo() {
  const quiz = DEMO.map((q) => parse(q));
  const fix = repair(quiz);
  return {
    questions: quiz.length,
    caught: fix.before.caught.length,
    possible: fix.before.caught.length + fix.before.invisible.length,
    passBefore: passing(fix.before).length,
    after: { caught: fix.after.caught.length, possible: fix.after.caught.length + fix.after.invisible.length, changed: fix.edits.length, added: fix.added.length, pass: passing(fix.after).length, nameable: nameable(fix.after).length },
  };
}

interface MapPair { rows: number; topMatches: boolean; blind: boolean }
interface MapOut { rows: number; h1: { rows: number; hits: number }; h2: unknown; h3: unknown; exploratory: { rowsShowingAMisconception: number; ofThoseCorrect: number; pct: number }; pairs: MapPair[] }

/** Scored separately, because the raw data isn't ours to copy into this repo. */
function published() {
  const map = read<MapOut>('out/map-results.json');
  const visible = map.pairs.filter((p) => !p.blind && p.rows > 0);
  const { detail: _, ...mae } = read<Record<string, unknown>>('out/mae-results.json');
  const { usable, libraryHits } = read<{ usable: number; libraryHits: number }>('out/mae-latest.json');
  const { rowsShowingAMisconception, ofThoseCorrect, pct: share } = map.exploratory;
  return {
    map: { rows: map.rows, pairs: visible.length, matched: visible.filter((p) => p.topMatches).length, h1Rows: map.h1.rows, h1Hits: map.h1.hits, h1Pct: pct(map.h1.hits, map.h1.rows), blind: map.h2, h3: map.h3, exploratory: { rowsShowingAMisconception, ofThoseCorrect, pct: share } },
    mae,
    maeLatest: { usable, libraryHits },
  };
}

const started = Date.now();
const out = { rules: LIBRARY.length, benny: benny(), demo: demo(), national: national(), random: randomQuizzes(QUICK ? 10 : 300), falseAlarms: falseAlarms(QUICK ? 40 : 1000, 0.1), oneSitting: oneSitting(QUICK ? 4 : 100, 0.05), rediscovery: rediscovery(QUICK ? [3] : [2, 3, 4, 6]), asking: { listed: asking(true, QUICK ? 1 : 5, QUICK ? 3 : 7, 0.05), unlisted: asking(false, QUICK ? 1 : 5, QUICK ? 3 : 7, 0.05) }, published: published() };
say('benny', out.benny);
say('demo', out.demo);
for (const y of out.national.years) say(`paper ${y.year}`, { ...y, hidden: y.hidden.map((h) => h.id) });
say('hidden every year', out.national.everyYear);
say('place value errors', out.national.placeValueErrors);
say('random quizzes', out.random);
say('false alarms', out.falseAlarms);
say('one sitting', out.oneSitting);
say('rediscovery', out.rediscovery.sizes);
say('asking, idea in the library', out.asking.listed);
say('asking, idea not in the library', out.asking.unlisted);
if (!QUICK) writeFileSync(new URL('out/results.json', import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
console.log(`${Math.round((Date.now() - started) / 1000)} s`);
