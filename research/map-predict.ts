/**
 * Writes down, before any label is read, what the library predicts for the
 * MAP dataset. Run once and commit; map-score.py compares it with the data.
 *
 * Input here is limited to question wording and answer options.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { rule } from '../engine/src/library.ts';
import { parse } from '../engine/src/parse.ts';
import { type Answer, same, solve } from '../engine/src/problem.ts';
import { run } from '../engine/src/rules/types.ts';

interface Ask {
  id: string;
  /** The question typed the way the engine reads it. */
  as: string;
  options: string[];
  /** Dataset label -> the library rule that means the same thing. */
  labels: Record<string, string>;
  note?: string;
}

const ASKED: Ask[] = [
  { id: '31774', as: '1/2 ÷ 6', options: ['3', '1/12', '1/3', '6/2'], labels: { Mult: 'frac-div-multiplies', FlipChange: 'frac-div-flips-then-divides' }, note: '3 and 6/2 are the same number, so either counts.' },
  { id: '31777', as: '3/5 of 120', options: ['24', '48', '60', '72'], labels: { Incomplete: 'frac-of-stops-at-one', Wrong_fraction: 'frac-of-other-part' } },
  { id: '31778', as: '□/10 = 9/15', options: ['3', '4', '6', '9'], labels: { Additive: 'frac-equiv-additive', WNB: 'frac-equiv-copy' } },
  { id: '32829', as: 'Solve 2y = 24', options: ['12', '22', '4', '48'], labels: { Not_variable: 'solve-letter-as-digit', Adding_terms: 'solve-always-subtract', Inverse_operation: 'solve-same-operation' } },
  { id: '32833', as: '2/3 × 5', options: ['3 1/3', '5 2/3', '10/15', '2/15'], labels: { Duplication: 'frac-times-both', Inversion: 'frac-times-bottom' } },
  { id: '32835', as: 'Which is largest: 6, 6.0001, 6.079, 6.2?', options: ['6', '6.0001', '6.079', '6.2'], labels: { Whole_numbers_larger: 'dec-whole-beats', Longer_is_bigger: 'dec-longer-larger', Ignores_zeroes: 'dec-digits-as-whole', Shorter_is_bigger: 'dec-shorter-larger' } },
  { id: '33471', as: '5/8 of 24', options: ['15', '3', '8', '9'], labels: { Incomplete: 'frac-of-stops-at-one', Wrong_fraction: 'frac-of-other-part' }, note: 'Asked as “3/8 are yellow, how many are green?”, which is 5/8 of 24.' },
  { id: '33472', as: '1/3 + 2/5', options: ['11/15', '11/30', '3/15', '3/8'], labels: { Adding_across: 'frac-add-across', 'Denominator-only_change': 'frac-common-bottom-only', Incorrect_equivalent_fraction_addition: 'frac-convert-then-add-both' } },
  { id: '89443', as: '-8 - (-5)', options: ['-13', '-3', '13', '3'], labels: { Tacking: 'neg-sign-later', Positive: 'neg-two-make-positive' } },
];

const read = (text: string): Answer => {
  // Options are plain numbers, so asking for "n + 0" reads any of them.
  const p = parse(`${text} + 0`);
  if (!p) throw new Error(`unreadable option ${text}`);
  return solve(p);
};

const predictions = ASKED.map((a) => {
  const p = parse(a.as);
  if (!p) throw new Error(`unreadable question ${a.as}`);
  const right = solve(p);
  const matching = (x: Answer): string[] => a.options.filter((o) => same(read(o), x));
  return {
    question: a.id,
    as: a.as,
    note: a.note,
    right: matching(right),
    labels: Object.entries(a.labels).map(([label, id]) => {
      const answer = run(rule(id), p)!;
      return { label, rule: id, predicted: matching(answer), blind: same(answer, right) };
    }),
  };
});

mkdirSync('research/out', { recursive: true });
writeFileSync('research/out/map-predictions.json', `${JSON.stringify(predictions, null, 2)}\n`);
for (const p of predictions) for (const l of p.labels) console.log(p.question, p.as.padEnd(42), l.label.padEnd(40), (l.predicted.join(' or ') || 'NO OPTION').padEnd(10), l.blind ? 'BLIND' : '');
