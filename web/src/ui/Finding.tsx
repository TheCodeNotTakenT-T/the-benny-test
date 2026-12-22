import { useMemo } from 'react';
import type { Diagnosis, Finding, Theory } from '../../../engine/src/infer.ts';
import { recipeFor } from '../../../engine/src/generate.ts';
import { type Probe, UNDERSTANDS, ask } from '../../../engine/src/probe.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import type { Rule } from '../../../engine/src/rules/types.ts';
import { clash } from '../../../engine/src/sense.ts';
import { Sources } from './Sources.tsx';
import { withEquals } from './Paper.tsx';
import { Typeset } from './Typeset.tsx';
import { count, inWords, list, minus } from './words.ts';

export const nameOf = (t: Theory): string => t.rule?.name ?? t.found!.says.replace(/\.$/, '');

/** How sure we are allowed to sound. */
function strength(f: Finding, d: Diagnosis): string {
  const wrong = f.fits.length;
  const close = f.rivals.filter((r) => r.share > 0.15);
  const fits = `Fits ${wrong === 1 ? 'one wrong answer' : wrong === 2 ? 'both wrong answers' : `all ${inWords(wrong)} wrong answers`}`;
  const missed = d.responses.filter((r) => !r.right).length - wrong;
  const start = missed ? `Fits ${inWords(wrong)} of ${inWords(wrong + missed)} wrong answers` : fits;
  const right = f.hides.length ? `, and ${f.hides.length === 1 ? 'one that was' : `${inWords(f.hides.length)} that were`} marked right` : '';
  if (close.length) return `${start}${right}. So ${close.length === 1 ? 'does one other idea' : `do ${inWords(close.length)} other ideas`}: ${list(close.map((r) => `“${nameOf(r.theory)}”`))}.`;
  if (wrong === 1) return 'Fits one answer. That is a hint and no more, so ask another.';
  return `${start}${right}.`;
}

export function FindingView({ d, f, rules, onAnswer }: { d: Diagnosis; f: Finding; rules: readonly Rule[]; onAnswer: (p: Problem, wrote: string) => void }) {
  const { rule, found } = f.theory;
  const worked = found ? f.fits.slice(0, 3).map((i) => d.responses[i]!) : [];
  const next = useMemo(() => ask(d, f, { rules }), [d, f, rules]);
  const kinds = [...new Set(f.fits.map((i) => recipeFor(d.responses[i]!.problem)))].filter((k): k is string => k !== null);
  const real = useMemo(() => clash(f.theory, kinds), [f, kinds.join()]);
  return (
    <article className="finding">
      <p className="finding-lead">{f.always ? 'This student seems to' : 'Some of the time, this student seems to'} {rule ? 'think' : 'do this'}</p>
      <h2>{rule ? <>“{minus(rule.voice)}”</> : found!.says}</h2>
      <p>
        {strength(f, d)}
        {!f.always && ' They get other questions like these right, so it may be a habit they are growing out of.'}
        {!rule && found && ` This isn’t from a list. We tried ${found.tried.toLocaleString('en-US')} rules, and this is the simplest one that fits.`}
      </p>
      {worked.length > 0 && (
        <dl className="working">
          {worked.map((r) => (
            <div key={prompt(r.problem)}>
              <dt><Typeset line={withEquals(r.problem)} /></dt>
              <dd className="hand-lines">{found!.steps(r.problem).map((s, i) => <span key={i}><Typeset hand line={s} /></span>)}</dd>
            </div>
          ))}
        </dl>
      )}
      {rule && (
        <p>
          <strong>Why it makes sense to them.</strong> {rule.origin} <Sources ids={rule.sources} />
        </p>
      )}
      {next && <Next probe={next} theory={f.theory} onAnswer={onAnswer} />}
      {real && (
        <section className="real">
          <h3>Then, before you explain anything, ask this out loud</h3>
          <p className="real-ask">{minus(real.scene.ask)}</p>
          <p>Worked out their way, the answer is <Typeset hand line={real.says.text} />. {minus(real.why)} Let them be the one to notice.</p>
        </section>
      )}
    </article>
  );
}

/** What one possible answer would tell you. */
function meaning(right: boolean, mine: boolean, others: readonly Theory[]): string {
  if (right && mine) return 'The right answer, and this idea gives it too';
  if (mine) return 'It’s this idea';
  const named = others.find((t) => t.rule);
  if (right) return named ? `The right answer, which would point to “${nameOf(named)}” instead` : 'They have it right, so look again';
  return nameOf(named ?? others[0]!);
}

/** The most telling question to ask next, with what each answer would mean. */
export function Next({ probe, theory, onAnswer }: { probe: Probe; theory: Theory | null; onAnswer: (p: Problem, wrote: string) => void }) {
  const has = (ts: readonly Theory[]): boolean => ts.some((t) => t.id === theory?.id);
  const groups = [...probe.predictions].sort((a, b) => Number(has(b.theories)) - Number(has(a.theories)) || Number(b.right) - Number(a.right) || b.share - a.share);
  const shown = groups.filter((g) => g.right || has(g.theories) || g.share > 0.02).slice(0, 5);
  return (
    <section className="next">
      <h3>Ask this next</h3>
      <p className="next-q"><Typeset line={withEquals(probe.problem)} /></p>
      <ul>
        {shown.map((g) => {
          const others = g.theories.filter((t) => t !== UNDERSTANDS);
          const mine = has(others);
          return (
            <li key={g.answer.key}>
              <button type="button" onClick={() => onAnswer(probe.problem, g.answer.text)} aria-label={`They wrote ${g.answer.text}`}>
                <Typeset hand line={g.answer.text} />
              </button>
              <span>
                {meaning(g.right, mine, others)}
              </span>
            </li>
          );
        })}
      </ul>
      <form onSubmit={(e) => { e.preventDefault(); const box = e.currentTarget.elements.namedItem('other') as HTMLInputElement; if (box.value.trim()) { onAnswer(probe.problem, box.value); box.value = ''; } }}>
        <label>Something else <input name="other" className="hand" autoComplete="off" size={7} /></label>
        <button type="submit" className="btn btn-open btn-small">Add it</button>
      </form>
    </section>
  );
}

export const summary = (d: Diagnosis): string => {
  const wrong = d.responses.filter((r) => !r.right).length;
  return wrong ? `${count(wrong, 'wrong answer')} out of ${d.responses.length}` : 'Every answer is right';
};
