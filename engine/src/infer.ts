/**
 * Reads one student's answers and works out what they believe.
 *
 * Every theory is a rule that can be run: a documented misconception, or one
 * the search in `synth.ts` came up with. A theory earns credit for each answer
 * it reproduces, right or wrong, and pays for each one it gets wrong and for
 * being complicated. Theories are added one at a time while that pays off, so
 * a student can hold several at once, and an ordinary slip stays a slip.
 */
import type { Wrote } from './answer.ts';
import { KINDS, pool, random, rng } from './generate.ts';
import { LIBRARY } from './library.ts';
import { type Answer, type Problem, prompt, same, solve } from './problem.ts';
import { type Rule, run } from './rules/types.ts';
import { type Evidence, type Found, familyOf, synthesise } from './synth.ts';

export interface Theory {
  readonly id: string;
  /** The documented misconception, if this is one. */
  readonly rule: Rule | null;
  /** The rule as found by searching, if the search reached it. Can show working. */
  readonly found: Found | null;
  /** Log of how likely we think this is before seeing any answers. */
  readonly prior: number;
  readonly answer: (p: Problem) => Answer | null;
}

export interface Response extends Evidence {
  readonly right: boolean;
}

export interface Finding {
  readonly theory: Theory;
  /** False when the student does this some of the time and gets others right. */
  readonly always: boolean;
  /** Wrong answers this theory reproduces exactly. */
  readonly fits: readonly number[];
  /** Right answers it predicts too: questions that could not have shown it. */
  readonly hides: readonly number[];
  /** Questions it speaks to where the student did something else. */
  readonly breaks: readonly number[];
  /** Belief in this theory against others that explain the same answers. */
  readonly share: number;
  readonly rivals: readonly Weighed[];
}

export interface Weighed {
  readonly theory: Theory;
  readonly share: number;
}

export interface Diagnosis {
  readonly responses: readonly Response[];
  readonly findings: readonly Finding[];
  /** Wrong answers that no theory accounts for. */
  readonly unexplained: readonly number[];
}

/** Chance of a careless slip on any one question. */
const SLIP = 0.08;
/** Roughly how many different wrong answers a slip might produce. */
const WAYS = 12;
/** How often a student who only sometimes uses a rule uses it. */
const HALF = 0.55;

const MISS = SLIP / WAYS;
const DOCUMENTED = -3.2;
const UNDOCUMENTED = -2.6;
const SOMETIMES = -1.4;

const kindsOf = new Map<string, string[]>();
function kindsIn(family: string): string[] {
  if (!kindsOf.size) {
    for (const k of KINDS) {
      const r = rng(3);
      const ids = new Set(Array.from({ length: 6 }, () => familyOf(random(k, r)).id));
      for (const id of ids) kindsOf.set(id, [...(kindsOf.get(id) ?? []), k]);
    }
  }
  return kindsOf.get(family) ?? [];
}

/** Questions one rule would be expected to cover, all in the same family as `p`. */
export function relatives(p: Problem, each = 40, seed = 5): Problem[] {
  const id = familyOf(p).id;
  return kindsIn(id).flatMap((k) => pool(k, each, seed)).filter((x) => familyOf(x).id === id);
}

export const documented = (rule: Rule): Theory => ({ id: rule.id, rule, found: null, prior: DOCUMENTED, answer: (p) => run(rule, p) });

/** Everything a theory would write on a set of questions, null where it has nothing to say. */
type Sheet = readonly (string | null)[];
const sheet = (t: Theory, on: readonly Problem[]): Sheet => on.map((p) => t.answer(p)?.key ?? null);

/** Two theories that would hand in the same paper on any quiz of this kind. */
function alike(a: Sheet, b: Sheet): boolean {
  let both = 0;
  let agree = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === null || b[i] === null) continue;
    both++;
    if (a[i] === b[i]) agree++;
  }
  return both >= Math.min(8, a.length / 2) && agree / both > 0.97;
}

function searched(responses: readonly Response[], known: Theory[]): Theory[] {
  const families = new Map<string, Response[]>();
  for (const r of responses) {
    const id = familyOf(r.problem).id;
    families.set(id, [...(families.get(id) ?? []), r]);
  }
  const out: Theory[] = [];
  for (const [family, group] of families) {
    const wrong = group.filter((r) => !r.right);
    if (!wrong.length) continue;
    const near = relatives(group[0]!.problem);
    const probes = near.slice(0, 24);
    const found = new Map<string, Found>();
    for (const set of wrong.length < group.length ? [group, wrong] : [group]) for (const f of synthesise(set, probes).slice(0, 40)) if (!found.has(f.says)) found.set(f.says, f);
    const right = near.map((p) => solve(p).key);
    const sheets = known.map((k) => sheet(k, near));
    const kept: { theory: Theory; sheet: Sheet }[] = [];
    for (const f of [...found.values()].sort((a, b) => a.cost - b.cost)) {
      const t: Theory = { id: `${family}: ${f.says}`, rule: null, found: f, prior: UNDOCUMENTED - f.cost * Math.LN2, answer: f.answer };
      const mine = sheet(t, near);
      if (mine.every((key, i) => key === null || key === right[i])) continue;
      const twin = sheets.findIndex((s) => alike(s, mine));
      if (twin >= 0) {
        // The same idea, already in the library. Keep the working that came with it.
        if (!known[twin]!.found) known[twin] = { ...known[twin]!, found: f };
        continue;
      }
      if (!kept.some((k) => alike(k.sheet, mine))) kept.push({ theory: t, sheet: mine });
    }
    out.push(...kept.slice(0, 16).map((k) => k.theory));
  }
  return out;
}

interface Held {
  readonly theory: Theory;
  readonly always: boolean;
}

/** How well a set of beliefs accounts for the whole paper. */
function weigh(held: readonly Held[], responses: readonly Response[], said: (t: Theory) => readonly (Answer | null)[]): number {
  let total = 0;
  for (const h of held) total += h.theory.prior + (h.always ? 0 : SOMETIMES);
  responses.forEach((r, i) => {
    const speak = held.filter((h) => said(h.theory)[i]);
    if (!speak.length) {
      total += Math.log(r.right ? 1 - SLIP : MISS);
      return;
    }
    let p = 0;
    for (const h of speak) {
      const use = h.always ? 1 : HALF;
      if (same(said(h.theory)[i]!, r.wrote.answer)) p += use;
      if (r.right) p += 1 - use;
    }
    total += Math.log((p / speak.length) * (1 - SLIP) + MISS);
  });
  return total;
}

export function diagnose(evidence: readonly Evidence[], options: { rules?: readonly Rule[]; search?: boolean } = {}): Diagnosis {
  const responses = evidence.map((e): Response => ({ ...e, right: same(e.wrote.answer, solve(e.problem)) }));
  const wrong = responses.flatMap((r, i) => (r.right ? [] : [i]));
  if (!wrong.length) return { responses, findings: [], unexplained: [] };

  const known = (options.rules ?? LIBRARY).map(documented).filter((t) => wrong.some((i) => { const a = t.answer(responses[i]!.problem); return a && same(a, responses[i]!.wrote.answer); }));
  const extra = options.search === false ? [] : searched(responses, known);
  const theories = [...known, ...extra];
  const cache = new Map<Theory, (Answer | null)[]>();
  const said = (t: Theory): (Answer | null)[] => {
    let a = cache.get(t);
    if (!a) cache.set(t, (a = responses.map((r) => t.answer(r.problem))));
    return a;
  };
  const hits = (t: Theory): number[] => wrong.filter((i) => { const a = said(t)[i]; return a && same(a, responses[i]!.wrote.answer); });

  let held: Held[] = [];
  let now = weigh(held, responses, said);
  for (;;) {
    let best: { held: Held[]; score: number } | null = null;
    for (const theory of theories) {
      if (held.some((h) => h.theory === theory)) continue;
      // One answer is never enough to announce a rule nobody has heard of.
      if (!theory.rule && hits(theory).length < 2) continue;
      for (const always of [true, false]) {
        const next = [...held, { theory, always }];
        const score = weigh(next, responses, said);
        if (!best || score > best.score) best = { held: next, score };
      }
    }
    if (!best || best.score <= now + 0.3) break;
    ({ held, score: now } = best);
  }

  const covered = new Set<number>();
  const findings = held.map((h): Finding => {
    const fits = hits(h.theory);
    fits.forEach((i) => covered.add(i));
    const others = held.filter((x) => x !== h);
    const field = theories
      .filter((t) => t === h.theory || (!others.some((o) => o.theory === t) && hits(t).some((i) => fits.includes(i))))
      .map((theory) => ({ theory, score: Math.max(...[true, false].map((always) => weigh([...others, { theory, always }], responses, said))) }));
    const top = Math.max(...field.map((f) => f.score));
    const mass = field.reduce((a, f) => a + Math.exp(f.score - top), 0);
    const shares = field.map((f) => ({ theory: f.theory, share: Math.exp(f.score - top) / mass })).sort((a, b) => b.share - a.share);
    const does = (test: (a: Answer, r: Response) => boolean): number[] => responses.flatMap((r, i) => { const a = said(h.theory)[i]; return a && test(a, r) ? [i] : []; });
    return {
      ...h,
      fits,
      hides: does((a, r) => r.right && same(a, r.wrote.answer)),
      breaks: does((a, r) => !same(a, r.wrote.answer)),
      share: shares.find((s) => s.theory === h.theory)!.share,
      rivals: shares.filter((s) => s.theory !== h.theory && s.share >= 0.04).slice(0, 5),
    };
  });
  return { responses, findings: findings.sort((a, b) => b.fits.length - a.fits.length), unexplained: wrong.filter((i) => !covered.has(i)) };
}

/**
 * Every rule still worth considering for the answers around response `i`,
 * including ones too flimsy to announce. One odd answer proves nothing, but it
 * already rules out most of what a student might be thinking, and that is
 * enough to choose a good next question.
 */
export function leads(d: Diagnosis, i: number, options: { rules?: readonly Rule[]; most?: number } = {}): Weighed[] {
  const about = d.responses[i]!.problem;
  const id = familyOf(about).id;
  const group = d.responses.filter((r) => familyOf(r.problem).id === id);
  const wrong = group.filter((r) => !r.right);
  const gives = (a: Answer | null, r: Response): boolean => a !== null && same(a, r.wrote.answer);
  const theories = [
    ...(options.rules ?? LIBRARY).map(documented).filter((t) => wrong.some((r) => gives(t.answer(r.problem), r))),
    ...synthesise(wrong, relatives(about).slice(0, 24)).slice(0, options.most ?? 150)
      .map((f): Theory => ({ id: `${id}: ${f.says}`, rule: null, found: f, prior: UNDOCUMENTED - f.cost * Math.LN2, answer: f.answer })),
  ];
  const scored = theories.map((theory) => ({ theory, score: weigh([{ theory, always: true }], group, (t) => group.map((r) => t.answer(r.problem))) }));
  const top = Math.max(...scored.map((x) => x.score));
  const mass = scored.reduce((a, x) => a + Math.exp(x.score - top), 0);
  return scored.map((x) => ({ theory: x.theory, share: Math.exp(x.score - top) / mass })).sort((a, b) => b.share - a.share);
}

/** Questions already on the paper, so that we never ask one twice. */
export const askedOf = (d: Diagnosis): Set<string> => new Set(d.responses.map((r) => prompt(r.problem)));

export type { Wrote };
