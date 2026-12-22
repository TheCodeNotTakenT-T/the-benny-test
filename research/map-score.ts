/**
 * Scores the predictions in out/map-predictions.json against the MAP dataset.
 *
 *   npx tsx research/map-score.ts research/raw/map-train.csv
 *
 * The CSV is https://huggingface.co/datasets/kaggle-map/data (MIT licence).
 */
import { readFileSync, writeFileSync } from 'node:fs';

function* csv(text: string): Generator<string[]> {
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); yield row; row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); yield row; }
}

/** "\( 5 \frac{2}{3} \)" becomes "5 2/3". */
const plain = (s: string): string =>
  s.replace(/\\\(|\\\)/g, '').replace(/\\frac\{(\d+)\}\{(\d+)\}/g, ' $1/$2').replace(/\s+/g, ' ').trim();

interface Pred { question: string; as: string; right: string[]; labels: { label: string; rule: string; predicted: string[]; blind: boolean }[] }

const file = process.argv[2];
if (!file) throw new Error('usage: tsx research/map-score.ts <train.csv>');
const [head, ...rows] = [...csv(readFileSync(file, 'utf8'))];
const at = (n: string): number => head!.indexOf(n);
const [Q, A, C, M] = [at('QuestionId'), at('MC_Answer'), at('Category'), at('Misconception')];
const data = rows.filter((r) => r.length === head!.length).map((r) => ({ q: r[Q]!, a: plain(r[A]!), right: r[C]!.startsWith('True'), wrongIdea: r[C]!.endsWith('Misconception'), label: r[M]! }));

const preds = JSON.parse(readFileSync('research/out/map-predictions.json', 'utf8')) as Pred[];
const pct = (a: number, b: number): number => (b ? Math.round((1000 * a) / b) / 10 : 0);

const pairs = preds.flatMap((p) =>
  p.labels.map((l) => {
    const mine = data.filter((d) => d.q === p.question && d.label === l.label);
    const counts: Record<string, number> = {};
    for (const d of mine) counts[d.a] = (counts[d.a] ?? 0) + 1;
    const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
    const hit = mine.filter((d) => l.predicted.includes(d.a)).length;
    const right = mine.filter((d) => p.right.includes(d.a)).length;
    return { question: p.question, as: p.as, label: l.label, rule: l.rule, blind: l.blind, predicted: l.predicted, rows: mine.length, hit, hitPct: pct(hit, mine.length), top, topMatches: l.predicted.includes(top), right, rightPct: pct(right, mine.length), counts };
  }),
);

const ideas = data.filter((d) => d.wrongIdea);
const hidden = ideas.filter((d) => d.right);
const byLabel = [...new Set(hidden.map((d) => `${d.q}|${d.label}`))].map((k) => ({ k, n: hidden.filter((d) => `${d.q}|${d.label}` === k).length })).sort((a, b) => b.n - a.n);

const visible = pairs.filter((p) => !p.blind);
const blind = pairs.filter((p) => p.blind);
const result = {
  rows: data.length,
  h1: { pairs: visible.length, topMatches: visible.filter((p) => p.topMatches).length, rows: visible.reduce((s, p) => s + p.rows, 0), hits: visible.reduce((s, p) => s + p.hit, 0) },
  h2: blind.map((p) => ({ as: p.as, label: p.label, rows: p.rows, right: p.right, rightPct: p.rightPct })),
  h3: { lowestBlind: Math.min(...blind.map((p) => p.rightPct)), highestVisible: Math.max(...visible.map((p) => p.rightPct)) },
  exploratory: { rowsShowingAMisconception: ideas.length, ofThoseCorrect: hidden.length, pct: pct(hidden.length, ideas.length), where: byLabel.slice(0, 10) },
  pairs,
};
writeFileSync('research/out/map-results.json', `${JSON.stringify(result, null, 2)}\n`);

for (const p of pairs) console.log(p.question, p.label.padEnd(40), `n=${String(p.rows).padStart(5)}`, `predicted ${(p.predicted.join('/') || '-').padEnd(8)}`, `${String(p.hitPct).padStart(5)}%`, `top=${p.top.padEnd(7)}`, `right=${String(p.rightPct).padStart(5)}%`, p.blind ? 'BLIND' : '');
console.log('\nH1', result.h1, pct(result.h1.hits, result.h1.rows) + '%');
console.log('H2', result.h2);
console.log('H3', result.h3);
console.log('Exploratory', result.exploratory);
