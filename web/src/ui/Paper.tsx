import type { Answer, Problem } from '../../../engine/src/problem.ts';
import { prompt } from '../../../engine/src/problem.ts';
import type { Row } from '../../../engine/src/audit.ts';
import { Cross, Tick } from './Marks.tsx';
import { Typeset } from './Typeset.tsx';

/** Questions that read naturally with "= answer" on the end. */
const SUM = new Set<Problem['t']>(['arith', 'expr', 'power', 'percentOf', 'fracOf']);
export const withEquals = (p: Problem): string => (SUM.has(p.t) ? `${prompt(p)} =` : p.t === 'solve' && p.letter === '□' ? prompt(p).replace('Solve ', '') : prompt(p));

export interface Sat {
  readonly problems: readonly Problem[];
  readonly right: readonly Answer[];
}

/**
 * The quiz, filled in by one imaginary student. A pink tick is a right answer
 * that came from the wrong idea.
 */
export function Paper({ quiz, student, was, point, onPoint }: {
  quiz: Sat;
  student: Row | null;
  /** The question as it was before it was fixed, or null for one that was added. */
  was?: readonly (Problem | null | undefined)[] | undefined;
  point?: number | null;
  onPoint?: ((i: number | null) => void) | undefined;
}) {
  const score = student ? quiz.problems.length - student.caught : null;
  return (
    <div className="paper">
      <dl className="paper-head">
        <div>
          <dt>Student</dt>
          <dd>{student ? student.rule.name : 'Pick a row to see their answers'}</dd>
        </div>
        <div className="paper-score">
          <dt>Score</dt>
          <dd>{score === null ? '' : `${score} out of ${quiz.problems.length}`}</dd>
        </div>
      </dl>
      <ol className={quiz.problems.length > 14 ? 'questions questions-many' : 'questions'}>
        {quiz.problems.map((p, i) => {
          const cell = student?.cells[i];
          const before = was?.[i];
          return (
            <li key={i} className={point === i ? 'pointed' : undefined} onMouseEnter={() => onPoint?.(i)} onMouseLeave={() => onPoint?.(null)}>
              <span className="q">
                {before === null ? <mark><Typeset line={withEquals(p)} /></mark> : <Typeset line={withEquals(p)} was={before ? withEquals(before) : undefined} />}
              </span>
              {student && (
                <span className="a" key={`${student.rule.id} ${prompt(p)}`}>
                  <Typeset hand line={(cell?.answer ?? quiz.right[i]!).text} />
                  {cell?.caught ? <Cross /> : <Tick hidden={Boolean(cell)} />}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
