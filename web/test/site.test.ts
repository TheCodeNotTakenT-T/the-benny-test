import { describe, expect, it } from 'vitest';
import { audit } from '../../engine/src/audit.ts';
import { LIBRARY } from '../../engine/src/library.ts';
import { parse, parseQuiz } from '../../engine/src/parse.ts';
import { repair } from '../../engine/src/repair.ts';
import { SOURCES, type SourceId } from '../../engine/src/sources.ts';
import { diagnose } from '../../engine/src/infer.ts';
import { readAnswer } from '../../engine/src/answer.ts';
import classJson from '../../research/out/class.json';
import results from '../../research/out/results.json';
import { cells, compareClass, groups, readClass, readPupil, sampleClass } from '../src/classroom.ts';
import { DEMO, NATIONAL } from '../src/presets.ts';
import { SAMPLES } from '../src/samples.ts';
import { short } from '../src/ui/Sources.tsx';
import { changed, tokens } from '../src/ui/typeset.ts';

describe('typesetting', () => {
  it('stacks fractions, raises powers and keeps mixed numbers together', () => {
    expect(tokens('2 1/2 × 3/4')).toEqual([{ k: 'frac', whole: '2', top: '1', bottom: '2' }, { k: 'text', s: ' × ' }, { k: 'frac', top: '3', bottom: '4' }]);
    expect(tokens('3² =')).toEqual([{ k: 'num', s: '3' }, { k: 'power', s: '2' }, { k: 'text', s: ' =' }]);
    expect(tokens('□/10 = 9/15')[0]).toEqual({ k: 'frac', top: '□', bottom: '10' });
  });
  it('marks only the numbers that changed', () => {
    expect(changed('1/6 + 2/5', '1/5 + 2/5')).toEqual([[false, false, true], [], [false, false, false]]);
    expect(changed('45 + 25', '43 + 25')).toEqual([[true], [], [false]]);
  });
});

describe('reading a class', () => {
  it('reads tabs from a spreadsheet and quotes from a CSV file', () => {
    expect(cells('Ana\t68\t2/5', '\t')).toEqual(['Ana', '68', '2/5']);
    expect(cells('Student,"Which is largest: 0.45, 0.6?",3²', ',')).toEqual(['Student', 'Which is largest: 0.45, 0.6?', '3²']);
  });
  it('copes with blanks, unreadable answers and questions it can’t mark', () => {
    const c = readClass('Student\t43 + 25\tDraw a triangle\t1/2 + 1/3\nAna\t68\tyes\t2/5\nBo\t\t\tdunno');
    const [ana, bo] = c.pupils.map((p) => readPupil(c, p));
    expect(ana!.d.findings[0]!.theory.rule!.id).toBe('frac-add-across');
    expect(ana!.skipped).toBe(1);
    expect(bo!.d.responses).toHaveLength(0);
  });
  it('shows far more on the fixed quiz than on the original, with the same class', () => {
    const before = DEMO.map((q) => parse(q));
    const read = (quiz: typeof before) => { const c = readClass(sampleClass(quiz)); return groups(c.pupils.map((p) => readPupil(c, p))); };
    const [a, b] = [read(before), read([...repair(before).after.problems])];
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(7);
    expect(new Set(b.flatMap((g) => g.names)).size).toBe(20);
  });
});

describe('what the site says', () => {
  it('has a readable name for every source', () => {
    for (const id of Object.keys(SOURCES) as SourceId[]) expect(short(id), id).toMatch(/^\p{L}.{2,}/u);
    expect(short('brown-burton')).toBe('Brown & Burton (1978)');
    expect(short('siegler')).toBe('Siegler et al. (2020)');
    expect(short('erlwanger')).toBe('Erlwanger (1973)');
  });
  it('keeps the promises made by the sample papers', () => {
    const read = (id: string) => {
      const s = SAMPLES.find((x) => x.id === id)!;
      return diagnose(s.rows.map(([q, a]) => { const problem = parse(q); return { problem, wrote: readAnswer(problem, a)! }; }), { rules: s.bare ? [] : LIBRARY });
    };
    expect(read('benny').findings[0]!.fits).toHaveLength(12);
    expect(read('subtract').findings[0]!.rivals.map((r) => r.theory.rule?.id)).toContain('whole-sub-zero-minus');
    expect(read('new').findings[0]!.theory.rule).toBeNull();
    expect(read('slip').findings).toHaveLength(0);
  });
  it('lists three national papers', () => expect(NATIONAL.map((p) => p.year)).toEqual(['2026', '2025', '2024']));
});

/** The figures the site quotes were saved earlier. These catch them going stale when a rule changes. */
describe('the saved results', () => {
  it('has the same made-up class as the tool gives today', () => expect(compareClass()).toEqual(classJson));
  it('has the sample quiz right', () => {
    const quiz = DEMO.map((q) => parse(q));
    const [before, { edits, added, after }] = [audit(quiz), repair(quiz)];
    expect(results.demo).toMatchObject({
      questions: quiz.length, caught: before.caught.length, possible: before.caught.length + before.invisible.length,
      after: { caught: after.caught.length, changed: edits.length, added: added.length },
    });
    expect(results.rules).toBe(LIBRARY.length);
  });
  it.each(NATIONAL)('has the $year national test right', ({ year, questions }) => {
    const problems = questions.flatMap((q) => parseQuiz(q).flatMap((l) => (l.problem ? [l.problem] : [])));
    const { caught, invisible } = audit(problems);
    const saved = results.national.years.find((y) => y.year === year)!;
    expect({ read: problems.length, caught: caught.length, hidden: invisible.map((r) => r.rule.id).sort() })
      .toEqual({ read: saved.read, caught: saved.caught, hidden: saved.hidden.map((h) => h.id).sort() });
  });
});
