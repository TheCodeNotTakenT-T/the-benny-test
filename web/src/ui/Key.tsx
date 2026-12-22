import { audit } from '../../../engine/src/audit.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import type { Problem } from '../../../engine/src/problem.ts';
import type { Rule } from '../../../engine/src/rules/types.ts';
import { useMemo } from 'react';
import { withEquals } from './Paper.tsx';
import { Typeset } from './Typeset.tsx';
import { lower } from './words.ts';

export interface Clue {
  readonly wrote: string;
  readonly ideas: readonly Rule[];
}

/** For each question, the wrong answers worth knowing and what each one points to. */
export function clues(problems: readonly Problem[], rules: readonly Rule[] = LIBRARY): { right: string; clues: Clue[]; misses: Rule[] }[] {
  const a = audit(problems, rules);
  return a.problems.map((_, i) => {
    const by = new Map<string, { wrote: string; ideas: Rule[] }>();
    for (const r of a.caught) {
      const c = r.cells[i];
      if (!c?.caught) continue;
      const at = by.get(c.answer.key) ?? { wrote: c.answer.text, ideas: [] };
      at.ideas.push(r.rule);
      by.set(c.answer.key, at);
    }
    return { right: a.right[i]!.text, clues: [...by.values()], misses: a.invisible.filter((r) => r.cells[i]).map((r) => r.rule) };
  });
}

const either = (ideas: readonly Rule[]): string => ideas.map((r, i) => (i ? lower(r.name) : r.name)).join(', or ');

/** An answer key that explains the wrong answers as well as giving the right ones. */
export function Key({ problems, rules }: { problems: readonly Problem[]; rules?: readonly Rule[] }) {
  const rows = useMemo(() => clues(problems, rules), [problems, rules]);
  return (
    <table className="key">
      <thead>
        <tr>
          <th scope="col">Question</th>
          <th scope="col">Answer</th>
          <th scope="col">If a student writes this, they may be thinking this</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            <th scope="row"><span className="key-no">{i + 1}</span> <Typeset line={withEquals(problems[i]!)} /></th>
            <td className="key-right"><Typeset line={r.right} /></td>
            <td>
              <ul>
                {r.clues.map((c) => (
                  <li key={c.wrote}>
                    <Typeset hand line={c.wrote} />
                    <span>{either(c.ideas)}</span>
                  </li>
                ))}
              </ul>
              {r.misses.length > 0 && <p className="key-miss">Right even if they’re thinking: {lower(either(r.misses))}</p>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
