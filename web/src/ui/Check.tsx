import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type Row, audit } from '../../../engine/src/audit.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import { type Repair, repair } from '../../../engine/src/repair.ts';
import type { Rule } from '../../../engine/src/rules/types.ts';
import { EXAMPLES } from '../../../engine/src/examples.ts';
import { parse } from '../../../engine/src/parse.ts';
import { Cross } from './Marks.tsx';
import { Paper, withEquals } from './Paper.tsx';
import { Sheet, SheetKey, inOrder } from './Sheet.tsx';
import { Typeset } from './Typeset.tsx';
import { count, inWords, list, minus } from './words.ts';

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
  const [view, setView] = useState<'before' | 'after'>('before');
  /** Changes the teacher turned down: question numbers, or added questions as text. */
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set());
  const [picked, setPicked] = useState<string | null>(null);
  const [point, setPoint] = useState<number | null>(null);

  useEffect(() => { setFix(null); setView('before'); setMine(new Set()); setPicked(null); }, [problems, rules]);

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
            <button type="button" className="btn" disabled={!before.invisible.length} onClick={() => { setFix(repair(before.problems, 'catch', rules)); setView('after'); }}>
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
      {fix && <Changes fix={fix} mine={mine} setMine={setMine} />}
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

function Changes({ fix, mine, setMine }: { fix: Repair; mine: ReadonlySet<string>; setMine: (s: ReadonlySet<string>) => void }) {
  const flip = (key: string): void => {
    const next = new Set(mine);
    if (!next.delete(key)) next.add(key);
    setMine(next);
  };
  const kept = fix.edits.filter((e) => !mine.has(String(e.index))).length;
  const extra = fix.added.filter((p) => !mine.has(prompt(p))).length;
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
              <span className="changes-why">For ideas that no single change could bring out</span>
              <button type="button" className="link small" onClick={() => flip(prompt(p))}>{off ? 'Add it' : 'Leave it out'}</button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
