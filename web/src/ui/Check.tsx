import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Row, audit } from '../../../engine/src/audit.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import { type Goal, type Repair, repair } from '../../../engine/src/repair.ts';
import type { Rule } from '../../../engine/src/rules/types.ts';
import { EXAMPLES } from '../../../engine/src/examples.ts';
import { parse } from '../../../engine/src/parse.ts';
import { Cross } from './Marks.tsx';
import { Paper, withEquals } from './Paper.tsx';
import { Sheet, SheetKey, inOrder } from './Sheet.tsx';
import { Typeset } from './Typeset.tsx';
import { count, inWords, list, lower, minus } from './words.ts';

export interface Checked {
  /** The quiz as it stands, with the changes the teacher has kept. */
  readonly problems: readonly Problem[];
  readonly fixed: boolean;
}

/**
 * The heart of the site: a quiz, the wrong ideas that take it, and one button
 * that makes them show. Used on the front page and on "Check a quiz".
 */
export function Check({ problems, rules = LIBRARY, title, children, onChange, onLeaveOut }: {
  problems: readonly Problem[];
  rules?: readonly Rule[];
  /** Turns the numbers into a headline. */
  title: (hidden: number, all: number, fixed: boolean) => ReactNode;
  /** Extra controls next to the button. */
  children?: ReactNode;
  onChange?: (c: Checked) => void;
  /** Lets the teacher drop an idea their class hasn't met. */
  onLeaveOut?: (rule: Rule) => void;
}) {
  const before = useMemo(() => audit(problems, rules), [problems, rules]);
  const [fix, setFix] = useState<Repair | null>(null);
  const [goal, setGoal] = useState<Goal>('catch');
  const [view, setView] = useState<'before' | 'after'>('before');
  /** Changes the teacher turned down: question numbers, or added questions as text. */
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set());
  const [picked, setPicked] = useState<string | null>(null);
  const [point, setPoint] = useState<number | null>(null);

  useEffect(() => { setFix(null); setView('before'); setMine(new Set()); setPicked(null); }, [problems, rules]);
  const mend = (g: Goal): void => { setFix(repair(before.problems, g, rules)); setGoal(g); setMine(new Set()); setView('after'); };

  const now = useMemo(() => {
    if (!fix) return null;
    const edits = new Map(fix.edits.filter((e) => !mine.has(String(e.index))).map((e) => [e.index, e.to]));
    const kept = before.problems.map((p, i) => edits.get(i) ?? p);
    const added = fix.added.filter((p) => !mine.has(prompt(p)));
    const was: (Problem | null | undefined)[] = [...before.problems.map((p, i) => (edits.has(i) ? p : undefined)), ...added.map(() => null)];
    return { audit: audit([...kept, ...added], rules), was };
  }, [fix, mine, before, rules]);

  const after = view === 'after' && now !== null;
  const shown = after ? now.audit : before;
  const rows = useMemo(() => new Map(shown.rows.map((r) => [r.rule.id, r] as const)), [shown]);
  const order = useMemo(() => {
    const ids = inOrder(before).map((r) => r.rule.id);
    const extra = now ? inOrder(now.audit).map((r) => r.rule.id).filter((id) => !ids.includes(id)) : [];
    return after ? [...ids, ...extra] : ids;
  }, [before, now, after]);
  const wasHidden = useMemo(() => new Set(before.invisible.map((r) => r.rule.id)), [before]);
  const student: Row | null = rows.get(picked ?? '') ?? rows.get(before.invisible[0]?.rule.id ?? order[0] ?? '') ?? null;
  const hidden = shown.invisible.length;
  const all = shown.caught.length + hidden;

  useEffect(() => { onChange?.({ problems: shown.problems, fixed: after }); }, [shown, after, onChange]);

  if (!all) return <p className="lede">None of the {rules.length} wrong ideas come up on these questions, so there is nothing to catch.</p>;

  const many = before.problems.length > 14;
  const sheet = (
    <div className={many ? 'sheet-first sheet-many' : 'sheet-first'}>
      <Sheet rows={rows} order={order} count={shown.problems.length} picked={student?.rule.id ?? null} onPick={setPicked} point={point} onPoint={setPoint} fresh={after ? wasHidden : undefined} />
      <div className="check-foot">
        <SheetKey />
        <div className="row">
          {fix ? (
            <div className="choice" role="group" aria-label="Which quiz to show">
              <button type="button" aria-pressed={!after} onClick={() => setView('before')}>Before</button>
              <button type="button" aria-pressed={after} onClick={() => setView('after')}>After</button>
            </div>
          ) : (
            <button type="button" className="btn" disabled={!before.invisible.length} onClick={() => mend('catch')}>
              Fix the quiz
            </button>
          )}
          {children}
        </div>
      </div>
    </div>
  );
  const paper = (
    <div>
      <Paper quiz={shown} student={student} was={after ? now.was : undefined} point={point} onPoint={setPoint} />
      {student && <Voice rule={student.rule} onLeaveOut={onLeaveOut} />}
    </div>
  );

  return (
    <div>
      <div className="verdict" aria-live="polite">
        <h2>{title(hidden, all, after)}</h2>
      </div>
      <div className={many ? 'check check-many' : 'check'}>
        {many ? <>{sheet}{paper}</> : <>{paper}{sheet}</>}
      </div>
      {fix && <Changes fix={fix} mine={mine} setMine={setMine} goal={goal} onGoal={mend} />}
      {before.elsewhere.length > 0 && <Elsewhere rules={before.elsewhere.map((r) => r.rule)} />}
    </div>
  );
}

/** What the student would say, and a question that would bring it out. */
function Voice({ rule, onLeaveOut }: { rule: Rule; onLeaveOut: ((rule: Rule) => void) | undefined }) {
  const { shows, gives } = EXAMPLES[rule.id]!;
  return (
    <div className="said">
      <p>“{minus(rule.voice)}”</p>
      <p className="small soft">
        Shows up on <Typeset line={withEquals(parse(shows))} /> <Typeset hand line={gives} /> <Cross />
      </p>
      {onLeaveOut && (
        <p className="small">
          <button type="button" className="link" onClick={() => onLeaveOut(rule)}>My class hasn’t met this yet, leave it out</button>
        </p>
      )}
    </div>
  );
}

/** Ideas this quiz can't be blamed for missing. */
function Elsewhere({ rules }: { rules: readonly Rule[] }) {
  return (
    <p className="small soft note">
      Not counted, because {rules.length === 1 ? 'it’s' : 'they’re'} right for every question here:{' '}
      {rules.map((r, i) => <span key={r.id}>{i > 0 && ', '}“{lower(r.name)}”, which goes wrong on <Typeset line={minus(EXAMPLES[r.id]!.shows)} /></span>)}.
    </p>
  );
}

function Changes({ fix, mine, setMine, goal, onGoal }: { fix: Repair; mine: ReadonlySet<string>; setMine: (s: ReadonlySet<string>) => void; goal: Goal; onGoal: (g: Goal) => void }) {
  const flip = (key: string): void => {
    const next = new Set(mine);
    if (!next.delete(key)) next.add(key);
    setMine(next);
  };
  const kept = fix.edits.filter((e) => !mine.has(String(e.index))).length;
  const extra = fix.added.filter((p) => !mine.has(prompt(p))).length;
  const twins = fix.after.twins.map((g) => list(g.map((r) => `“${lower(r.rule.name)}”`)));
  return (
    <section className="changes">
      <h3>
        {kept ? `${count(kept, 'question')} changed` : 'No questions changed'}
        {extra ? `, ${inWords(extra)} added` : ''}
      </h3>
      <ul>
        {fix.edits.map((e) => {
          const off = mine.has(String(e.index));
          return (
            <li key={e.index} className={off ? 'off' : undefined}>
              <span className="changes-no">{e.index + 1}</span>
              <span className="changes-q">
                <s><Typeset line={prompt(e.from)} /></s> <Typeset line={prompt(e.to)} was={prompt(e.from)} />
              </span>
              <span className="changes-why">{e.catches.length ? <>Shows {list(e.catches.map((r) => `“${lower(r.name)}”`))}</> : 'Keeps other ideas showing'}</span>
              <button type="button" className="link small" onClick={() => flip(String(e.index))}>{off ? 'Use the change' : 'Keep mine'}</button>
            </li>
          );
        })}
        {fix.added.map((p) => {
          const off = mine.has(prompt(p));
          return (
            <li key={prompt(p)} className={off ? 'off' : undefined}>
              <span className="changes-no">New</span>
              <span className="changes-q"><mark><Typeset line={prompt(p)} /></mark></span>
              <span className="changes-why">{shownBy(p, fix)}</span>
              <button type="button" className="link small" onClick={() => flip(prompt(p))}>{off ? 'Add it' : 'Leave it out'}</button>
            </li>
          );
        })}
      </ul>
      {goal === 'name' ? (
        <p className="changes-more">
          {twins.length ? `These still give the same wrong answers as each other: ${twins.join('; ')}. ` : 'Every idea now gives its own set of wrong answers, so you can tell them apart. '}
          <button type="button" className="link" onClick={() => onGoal('catch')}>Go back to fewer changes</button>
        </p>
      ) : twins.length > 0 && (
        <p className="changes-more">
          You’d see that something is wrong, but some ideas still give exactly the same wrong answers: {twins.join('; ')}.{' '}
          <button type="button" className="link" onClick={() => onGoal('name')}>Tell them apart too</button>
        </p>
      )}
    </section>
  );
}

/** Why a question was added: the ideas only it brings out, or the ones it tells apart. */
function shownBy(p: Problem, fix: Repair): string {
  const i = fix.after.problems.indexOf(p);
  const only = fix.after.caught.filter((r) => r.caught === 1 && r.cells[i]?.caught).map((r) => `“${lower(r.rule.name)}”`);
  if (only.length) return `Shows ${list(only)}`;
  return fix.before.twins.length > fix.after.twins.length ? 'Tells apart ideas that gave the same answers' : 'For ideas that no single change could bring out';
}
