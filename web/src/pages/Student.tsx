import { useMemo, useState } from 'react';
import { readAnswer } from '../../../engine/src/answer.ts';
import { audit } from '../../../engine/src/audit.ts';
import { diagnose } from '../../../engine/src/infer.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import { parseLine } from '../../../engine/src/parse.ts';
import { ask } from '../../../engine/src/probe.ts';
import { type Problem, prompt, same, solve } from '../../../engine/src/problem.ts';
import type { Evidence } from '../../../engine/src/synth.ts';
import { SAMPLES } from '../samples.ts';
import { FindingView, Next } from '../ui/Finding.tsx';
import { Cross, Tick } from '../ui/Marks.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { list, minus } from '../ui/words.ts';

interface Item {
  readonly id: number;
  readonly q: string;
  readonly a: string;
}

let last = 0;
const item = (q = '', a = ''): Item => ({ id: ++last, q, a });
const OWN = 'own';

/** What we could make of one line: a question, an answer, or the reason why not. */
function check({ q, a }: Item): { evidence: Evidence | null; right: boolean; why: string | null } {
  if (!q.trim()) return { evidence: null, right: false, why: null };
  const { problem, why } = parseLine(q);
  if (!problem) return { evidence: null, right: false, why: why ?? 'This tool can’t grade that yet' };
  if (!a.trim()) return { evidence: null, right: false, why: null };
  const wrote = readAnswer(problem, a);
  if (!wrote) return { evidence: null, right: false, why: 'That answer isn’t a number this can read' };
  return { evidence: { problem, wrote }, right: same(wrote.answer, solve(problem)), why: null };
}

const fromHash = (): string => SAMPLES.find((s) => `#${s.id}` === window.location.hash)?.id ?? SAMPLES[0]!.id;

export function Student() {
  const [sample, setSample] = useState(fromHash);
  const start = SAMPLES.find((s) => s.id === sample)!;
  const [items, setItems] = useState<readonly Item[]>(() => start.rows.map(([q, a]) => item(q, a)));
  const [bare, setBare] = useState(Boolean(start.bare));

  const checked = useMemo(() => items.map(check), [items]);
  const evidence = useMemo(() => checked.flatMap((c) => (c.evidence ? [c.evidence] : [])), [checked]);
  const rules = useMemo(() => (bare ? [] : LIBRARY), [bare]);
  const d = useMemo(() => diagnose(evidence, { rules }), [evidence, rules]);
  const unsure = d.findings.length ? undefined : d.unexplained[0];
  const next = useMemo(() => (unsure === undefined ? null : ask(d, unsure, { rules })), [d, unsure, rules]);

  const choose = (id: string): void => {
    const s = SAMPLES.find((x) => x.id === id);
    setSample(id);
    setItems(s ? s.rows.map(([q, a]) => item(q, a)) : [item(), item(), item()]);
    setBare(Boolean(s?.bare));
    window.history.replaceState(null, '', s ? `#${id}` : window.location.pathname);
  };
  const edit = (id: number, change: Partial<Item>): void => setItems(items.map((x) => (x.id === id ? { ...x, ...change } : x)));
  const add = (p: Problem, wrote: string): void => setItems([...items.filter((x) => x.q.trim()), item(prompt(p), wrote)]);
  const about = SAMPLES.find((s) => s.id === sample)?.about;

  return (
    <div className="wrap page">
      <div className="page-head">
        <h1>Read a student’s answers</h1>
        <p className="lede">Type in a few questions and exactly what they wrote. This works out the rule they’re following, even one nobody has written down.</p>
        <fieldset className="choice">
          <legend className="sr">Whose answers</legend>
          {SAMPLES.map((s) => (
            <button key={s.id} type="button" aria-pressed={sample === s.id} onClick={() => choose(s.id)}>{s.name}</button>
          ))}
          <button type="button" aria-pressed={sample === OWN} onClick={() => choose(OWN)}>Your student</button>
        </fieldset>
        {about && <p className="small soft">{about}</p>}
      </div>

      <div className="reading band-s">
        <div className="answers">
          <div className="answers-head"><span>Question</span><span>They wrote</span></div>
          <ol>
            {items.map((x, i) => {
              const c = checked[i]!;
              const hides = c.right && d.findings.some((f) => f.hides.some((h) => d.responses[h]!.problem === c.evidence!.problem));
              return (
                <li key={x.id}>
                  <input className="answers-q" aria-label={`Question ${i + 1}`} value={minus(x.q)} placeholder="1/2 + 1/3" spellCheck={false} onChange={(e) => edit(x.id, { q: e.target.value })} />
                  <input className="answers-a hand" aria-label={`Answer ${i + 1}`} value={minus(x.a)} placeholder="2/5" spellCheck={false} autoComplete="off" onChange={(e) => edit(x.id, { a: e.target.value })} />
                  <span className="answers-mark">{c.evidence && (c.right ? <Tick hidden={hides} /> : <Cross />)}</span>
                  <button type="button" className="answers-x" aria-label={`Remove line ${i + 1}`} onClick={() => setItems(items.filter((y) => y.id !== x.id))}>×</button>
                  {c.why && <p className="answers-why">{c.why}</p>}
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn btn-open btn-small" onClick={() => setItems([...items, item()])}>Add a line</button>
          <label className="switch">
            <input type="checkbox" checked={!bare} onChange={(e) => setBare(!e.target.checked)} />
            <span>
              Use our list of {LIBRARY.length} known ideas
              <span className="soft small">{bare ? 'It’s off, so everything here is worked out from the answers alone.' : 'Turn it off to see what it can work out from the answers alone.'}</span>
            </span>
          </label>
        </div>

        <div aria-live="polite">
          {d.findings.map((f) => <FindingView key={f.theory.id} d={d} f={f} rules={rules} onAnswer={add} />)}
          {!evidence.length && <p className="lede soft">Fill in a question and an answer to begin. Two or three answers of the same kind work best.</p>}
          {evidence.length > 0 && !d.findings.length && unsure === undefined && <AllRight problems={evidence.map((e) => e.problem)} />}
          {unsure !== undefined && (
            <article className="finding">
              <h2>No rule explains this yet.</h2>
              <p>
                <Typeset line={prompt(d.responses[unsure]!.problem)} /> gave <Typeset hand line={d.responses[unsure]!.wrote.text} />. It may be an ordinary slip.
                One more question like it will tell you which.
              </p>
              {next && <Next probe={next} theory={null} onAnswer={add} />}
            </article>
          )}
          {d.findings.length > 0 && d.unexplained.length > 0 && (
            <p className="soft">
              Not explained by {d.findings.length === 1 ? 'this' : 'these'}: {d.unexplained.map((i) => (
                <span key={i} className="loose"><Typeset line={prompt(d.responses[i]!.problem)} /> <Typeset hand line={d.responses[i]!.wrote.text} /></span>
              ))}. {d.unexplained.length === 1 ? 'It may be a slip.' : 'They may be slips.'}
            </p>
          )}
          {d.findings.length > 0 && (
            <p className="small soft caution">
              Finding the rule is a start, not a cure. The researcher saw Benny twice a week for eight weeks. Five weeks later he still wrote .07 for .3 + .4.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/** A perfect paper still has things it can't rule out. */
function AllRight({ problems }: { problems: readonly Problem[] }) {
  const hidden = useMemo(() => audit(problems).invisible.map((r) => r.rule.name), [problems]);
  return (
    <article className="finding">
      <h2>All right so far.</h2>
      {hidden.length > 0
        ? <p>These questions can’t rule out {hidden.length === 1 ? 'one wrong idea' : `${hidden.length} wrong ideas`}, though: {list(hidden.slice(0, 6).map((n) => `“${n}”`))}{hidden.length > 6 && ' and more'}.</p>
        : <p>These questions would have shown every wrong idea we know that comes up on them.</p>}
    </article>
  );
}
