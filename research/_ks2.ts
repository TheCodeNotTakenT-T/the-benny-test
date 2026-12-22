import { readFileSync } from 'node:fs';
import { audit, coverage } from '../engine/src/audit.ts';
import { parseQuiz } from '../engine/src/parse.ts';
import { readAnswer } from '../engine/src/answer.ts';
import { same, solve, prompt } from '../engine/src/problem.ts';
const { papers } = JSON.parse(readFileSync('research/data/ks2.json', 'utf8')) as { papers: Record<string, { rows: [string, string][] }> };
for (const [year, { rows }] of Object.entries(papers)) {
  const lines = rows.map(([q]) => parseQuiz(q)[0]!);
  const bad = lines.filter((l) => !l.problem);
  let wrong = 0;
  lines.forEach((l, i) => { if (l.problem && !same(readAnswer(l.problem, rows[i]![1])!.answer, solve(l.problem))) { wrong++; console.log('MISMATCH', rows[i], solve(l.problem).text); } });
  const ps = lines.flatMap((l) => (l.problem ? [l.problem] : []));
  const a = audit(ps);
  console.log(`\n${year}: read ${ps.length} of ${rows.length}; mismatches with the mark scheme: ${wrong}`);
  for (const b of bad) console.log('   not read:', b.raw, '-', b.why);
  console.log(`   catches ${a.caught.length} of ${a.caught.length + a.invisible.length} (${(coverage(a) * 100).toFixed(0)}%), elsewhere ${a.elsewhere.length}`);
  for (const r of a.invisible) console.log('   CANNOT SEE', r.rule.id, '|', r.cells.map((c, i) => (c ? prompt(ps[i]!) : '')).filter(Boolean).join('; '));
  for (const r of a.elsewhere) console.log('   elsewhere', r.rule.id);
  const once = a.caught.filter((r) => r.caught === 1);
  console.log(`   caught by a single question only: ${once.length}: ${once.map((r) => r.rule.id).join(', ')}`);
}
