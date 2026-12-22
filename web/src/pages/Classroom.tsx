import { useEffect, useMemo, useState } from 'react';
import { audit } from '../../../engine/src/audit.ts';
import { recipeFor } from '../../../engine/src/generate.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import { parse } from '../../../engine/src/parse.ts';
import { ask } from '../../../engine/src/probe.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import { repair } from '../../../engine/src/repair.ts';
import { clash } from '../../../engine/src/sense.ts';
import { type Class, type Group, type Read, groups, readClass, readPupil, sampleClass } from '../classroom.ts';
import { DEMO } from '../presets.ts';
import { nameOf } from '../ui/Finding.tsx';
import { Link } from '../ui/Link.tsx';
import { withEquals } from '../ui/Paper.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { count, list, minus } from '../ui/words.ts';

type Which = 'before' | 'after' | 'own';

const HINT = 'Student\t43 + 25\t1/2 + 1/3\t20% of 60\nAna\t68\t2/5\t12\nBo\t68\t5/6\t3';

/** Reads the papers a few at a time, so the page never freezes on a big class. */
function useReads(c: Class): readonly Read[] | null {
  const [reads, setReads] = useState<readonly Read[] | null>(null);
  useEffect(() => {
    let live = true;
    const done: Read[] = [];
    setReads(null);
    const step = (): void => {
      if (!live) return;
      const stop = performance.now() + 24;
      while (done.length < c.pupils.length && performance.now() < stop) done.push(readPupil(c, c.pupils[done.length]!));
      if (done.length < c.pupils.length) setTimeout(step);
      else setReads(done);
    };
    step();
    return () => { live = false; };
  }, [c]);
  return reads;
}

export function Classroom() {
  const quiz = useMemo(() => {
    const before = DEMO.map((q) => parse(q));
    return { before, after: repair(before).after.problems };
  }, []);
  const [which, setWhich] = useState<Which>('before');
  const [own, setOwn] = useState('');
  const text = useMemo(() => (which === 'own' ? own : sampleClass(quiz[which])), [which, own, quiz]);
  const c = useMemo(() => readClass(text), [text]);
  const reads = useReads(c);
  const problems = useMemo(() => c.questions.flatMap((l): Problem[] => (l.problem ? [l.problem] : [])), [c]);
  const unread = c.questions.filter((l) => !l.problem);

  return (
    <div className="wrap page">
      <div className="page-head">
        <h1>Read a whole class</h1>
        <p className="lede">Copy your class’s answers out of a spreadsheet. You get back groups of students who share an idea, and what to ask each group.</p>
        <fieldset className="choice">
          <legend className="sr">Which class</legend>
          <button type="button" aria-pressed={which === 'before'} onClick={() => setWhich('before')}>Sample class, quiz as written</button>
          <button type="button" aria-pressed={which === 'after'} onClick={() => setWhich('after')}>Same class, fixed quiz</button>
          <button type="button" aria-pressed={which === 'own'} onClick={() => setWhich('own')}>Your class</button>
        </fieldset>
        {which === 'own' ? (
          <div className="editor">
            <label htmlFor="table">First row: the questions. Then one row per student: a name, then their answers. It stays on this page and is never uploaded.</label>
            <textarea id="table" className="table-in" value={own} placeholder={HINT} rows={7} wrap="off" spellCheck={false} onChange={(e) => setOwn(e.target.value)} />
          </div>
        ) : (
          <p className="small soft">These 24 students are made up, and so are their answers. They took <Link to="/">the quiz on the front page</Link>, {which === 'before' ? 'exactly as it was written' : 'after we changed it'}.</p>
        )}
        {unread.length > 0 && <p className="unread">{count(unread.length, 'question')} left out: {list(unread.map((l) => `“${l.raw.trim()}”`))}</p>}
      </div>
      {c.pupils.length > 0 && problems.length > 0 && (reads ? <Results reads={reads} problems={problems} /> : <p className="band-s lede soft">Reading {c.pupils.length} students’ answers…</p>)}
    </div>
  );
}

function Results({ reads, problems }: { reads: readonly Read[]; problems: readonly Problem[] }) {
  const all = groups(reads);
  const perfect = reads.filter((r) => r.d.responses.every((x) => x.right));
  const slips = reads.filter((r) => !r.d.findings.length && r.d.unexplained.length);
  const inGroups = new Set(all.flatMap((g) => g.names)).size;
  const hidden = useMemo(() => audit(problems).invisible.length, [problems]);
  return (
    <section className="band-s" aria-live="polite">
      <h2>{all.length ? `${count(all.length, 'conversation')} to have, with ${inGroups} of your ${reads.length} students.` : 'No shared ideas showed up.'}</h2>
      <ol className="groups">{all.map((g) => <GroupView key={g.id} g={g} />)}</ol>
      <dl className="rest">
        {perfect.length > 0 && (
          <div>
            <dt>Everything right</dt>
            <dd>
              <p className="names">{perfect.map((r) => r.pupil.name).join(', ')}</p>
              {hidden > 0 ? (
                <p className="warn">
                  Don’t relax yet. This quiz can’t see {hidden} of the wrong ideas that come up on it, so some of these {perfect.length} may hold one. <Link to="/quiz">Check the quiz</Link>
                </p>
              ) : <p className="soft">This quiz would have shown every one of our {LIBRARY.length} ideas that comes up on it.</p>}
            </dd>
          </div>
        )}
        {slips.length > 0 && (
          <div>
            <dt>Probably a slip</dt>
            <dd>
              {slips.map((r) => (
                <p key={r.pupil.name}>
                  <span className="names">{r.pupil.name}</span>: {r.d.unexplained.map((i) => <span key={i} className="loose"><Typeset line={withEquals(r.d.responses[i]!.problem)} /> <Typeset hand line={r.d.responses[i]!.wrote.text} /></span>)}
                </p>
              ))}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

function GroupView({ g }: { g: Group }) {
  const { theory } = g.finding;
  const at = g.d.responses[g.finding.fits[0]!]!;
  const kind = recipeFor(at.problem);
  const real = useMemo(() => (kind ? clash(theory, [kind]) : null), [theory, kind]);
  const next = useMemo(() => ask(g.d, g.finding), [g]);
  const theirs = next?.predictions.find((p) => p.theories.some((t) => t.id === theory.id));
  return (
    <li className="group">
      <div className="group-who">
        <p className="group-n">{g.names.length}</p>
        <p className="names">{g.names.join(', ')}</p>
      </div>
      <div className="group-what">
        <h3>{theory.rule ? <>“{minus(theory.rule.voice)}”</> : nameOf(theory)}</h3>
        <p><Typeset line={withEquals(at.problem)} /> <Typeset hand line={at.wrote.text} /></p>
        {next && theirs && !theirs.right && (
          <p className="small soft">To be sure, ask <Typeset line={prompt(next.problem)} />. With this idea they’ll write <Typeset hand line={theirs.answer.text} />.</p>
        )}
      </div>
      {real && (
        <div className="group-ask">
          <p className="small soft">Ask them this out loud</p>
          <p className="real-ask">{minus(real.scene.ask)}</p>
          <p className="small">Their way gives <Typeset hand line={real.says.text} />. {minus(real.why)}</p>
        </div>
      )}
    </li>
  );
}
