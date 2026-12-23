import { useCallback, useEffect, useMemo, useState } from 'react';
import { LIBRARY } from '../../../engine/src/library.ts';
import { parseQuiz } from '../../../engine/src/parse.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import type { Rule } from '../../../engine/src/rules/types.ts';
import { DEMO, NATIONAL, NATIONAL_CREDIT } from '../presets.ts';
import { Check, type Checked } from '../ui/Check.tsx';
import { Key } from '../ui/Key.tsx';
import { withEquals } from '../ui/Paper.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { list, minus } from '../ui/words.ts';

const PRESETS: { id: string; name: string; text: string; about?: string; credit?: string }[] = [
  { id: 'sample', name: 'Our sample', text: DEMO.join('\n'), about: 'Ten questions with numbers we picked to be as unhelpful as possible.' },
  ...NATIONAL.map(({ year, questions }) => ({
    id: year,
    name: `England ${year}`,
    text: questions.join('\n'),
    about: `The arithmetic test that ten and eleven year olds across England took in ${year}.`,
    credit: NATIONAL_CREDIT.text,
  })),
  { id: 'own', name: 'Paste your own', text: '' },
];

const HINT = `1. 43 + 25
2. 1/2 + 1/3
3. 20% of 60
4. Which is larger, 0.45 or 0.6?
5. 2 + 3 × 4
6. Solve 2x + 6 = 20`;

/** How many left-out lines to quote for each reason. */
const QUOTES = 4;

/** A quiz can travel in the link. It stays after the #, which browsers never send to a server. */
const fromLink = (): string | null => {
  const m = /^#q=(.*)$/.exec(window.location.hash);
  try {
    return m ? decodeURIComponent(m[1]!) : null;
  } catch {
    return null;
  }
};

export function Quiz() {
  const linked = useMemo(fromLink, []);
  const [preset, setPreset] = useState(linked ? 'own' : 'sample');
  const [text, setText] = useState(linked ?? PRESETS[0]!.text);
  const [editing, setEditing] = useState(Boolean(linked));
  const [out, setOut] = useState<readonly Rule[]>([]);
  const [now, setNow] = useState<Checked | null>(null);
  const [copied, setCopied] = useState('');

  const lines = useMemo(() => parseQuiz(text), [text]);
  // Compare by content, so that typing a space doesn't throw away a fix.
  const code = lines.flatMap((l) => (l.problem ? [prompt(l.problem)] : [])).join('\n');
  const problems = useMemo(() => lines.flatMap((l): Problem[] => (l.problem ? [l.problem] : [])), [code]);
  const unread = lines.filter((l) => !l.problem);
  const reasons = [...new Set(unread.map((l) => l.why!))].map((why) => ({ why, quotes: unread.filter((l) => l.why === why).map((l) => l.raw.trim()) }));
  const rules = useMemo(() => LIBRARY.filter((r) => !out.includes(r)), [out]);
  const onChange = useCallback((c: Checked) => setNow(c), []);
  const { about, credit } = PRESETS.find((p) => p.id === preset)!;

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(''), 2500);
    return () => clearTimeout(t);
  }, [copied]);

  const choose = (id: string): void => {
    const p = PRESETS.find((x) => x.id === id)!;
    setPreset(id);
    setText(p.text);
    setEditing(id === 'own');
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  };
  const copy = (what: string, s: string): void => void navigator.clipboard.writeText(s).then(() => setCopied(what), () => setCopied('failed'));
  const quiz = now?.problems ?? problems;
  const plain = quiz.map((p, i) => `${i + 1}. ${minus(withEquals(p))}`).join('\n');

  return (
    <div className="wrap page">
      <div className="page-head no-print">
        <h1>Check a quiz</h1>
        <p className="lede">Find the wrong ideas that would get a perfect score on it, then change as few numbers as possible so they don’t.</p>
        <fieldset className="choice">
          <legend className="sr">Which quiz</legend>
          {PRESETS.map((p) => (
            <button key={p.id} type="button" aria-pressed={preset === p.id} onClick={() => choose(p.id)}>{p.name}</button>
          ))}
        </fieldset>
        {about && <p className="small soft">{about}{credit && <><br /><a href={NATIONAL_CREDIT.licence}>{credit}</a>.</>}</p>}
        {editing ? (
          <div className="editor">
            <label htmlFor="questions">One question per line. Nothing you type leaves this page.</label>
            <textarea id="questions" value={text} placeholder={HINT} rows={Math.max(7, Math.min(16, text.split('\n').length + 1))} spellCheck={false} onChange={(e) => { setText(e.target.value); setPreset('own'); }} />
          </div>
        ) : (
          <p><button type="button" className="link" onClick={() => setEditing(true)}>Edit the questions</button></p>
        )}
        {unread.length > 0 && (
          <div className="unread">
            <p><strong>{unread.length === 1 ? 'One line is' : `${unread.length} lines are`} left out,</strong> because this tool only counts what it can grade for certain.</p>
            <ul>
              {reasons.map(({ why, quotes }) => (
                <li key={why}>
                  {quotes.slice(0, QUOTES).map((q, i) => <span key={i}>{i > 0 && ', '}<q>{q}</q></span>)}{quotes.length > QUOTES && ` and ${quotes.length - QUOTES} more`}
                  <span className="unread-why soft">{why}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {problems.length > 0 ? (
        <>
          <section className="no-print band-s">
            <Check
              key={preset === 'own' ? 'own' : preset}
              problems={problems}
              rules={rules}
              onChange={onChange}
              onLeaveOut={(r) => setOut([...out, r])}
              title={(hidden, all, fixed) =>
                hidden
                  ? `${hidden} of ${all} wrong ideas ${hidden === 1 ? 'gets' : 'get'} a perfect score ${fixed ? 'even now' : 'on this quiz'}.`
                  : fixed ? `Now all ${all} wrong ideas get something wrong.` : `All ${all} wrong ideas that come up get something wrong. Nice quiz.`}
            />
            {out.length > 0 && (
              <p className="small left-out">
                Left out: {out.map((r) => (
                  <span key={r.id}>{r.name} <button type="button" className="link" onClick={() => setOut(out.filter((x) => x !== r))}>put back</button></span>
                ))}
              </p>
            )}
          </section>
          <ol className="print-quiz">{quiz.map((p, i) => <li key={i}><Typeset line={withEquals(p)} /></li>)}</ol>
          <section className="band-s" id="key">
            <div className="split">
              <div>
                <h2>Answer key</h2>
                <p>It has the right answers, and what the wrong ones are telling you.</p>
              </div>
              <div className="row no-print">
                <button type="button" className="btn" onClick={() => window.print()}>Print quiz and key</button>
                <button type="button" className="btn btn-open" onClick={() => copy('quiz', plain)}>{copied === 'quiz' ? 'Copied' : 'Copy quiz'}</button>
                <button type="button" className="btn btn-open" onClick={() => copy('link', `${window.location.origin}/quiz#q=${encodeURIComponent(quiz.map(prompt).join('\n'))}`)}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
              </div>
            </div>
            <Key problems={quiz} rules={rules} />
          </section>
        </>
      ) : (
        <p className="band-s soft">{list(['Whole numbers', 'fractions', 'decimals', 'negatives', 'percentages', 'powers', 'order of operations', 'simple equations', 'area', 'perimeter', 'averages'])} all work. Word problems and diagrams don’t yet.</p>
      )}
    </div>
  );
}
