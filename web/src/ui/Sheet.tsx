import type { Audit, Row } from '../../../engine/src/audit.ts';

const first = (r: Row): number => r.cells.findIndex(Boolean);

/** Rows in the order the quiz brings them up, so the sheet reads like a staircase. */
export const inOrder = (a: Audit): Row[] =>
  [...a.caught, ...a.invisible].sort((x, y) => first(x) - first(y) || x.rule.id.localeCompare(y.rule.id));

/**
 * An answer sheet with one line per wrong idea and one bubble per question.
 * Pencil means the question catches the idea. Pink is the ink a real answer
 * sheet is printed in, chosen because the scanner can't see it.
 */
export function Sheet({ rows, order, count, picked, onPick, point, onPoint, fresh }: {
  /** The sheet as it stands now, by rule id. */
  rows: ReadonlyMap<string, Row>;
  /** Fixed order, so that nothing jumps about when the quiz changes. */
  order: readonly string[];
  count: number;
  picked: string | null;
  onPick: (id: string) => void;
  point: number | null;
  onPoint: (i: number | null) => void;
  /** Rows that could not be seen before the fix. */
  fresh?: ReadonlySet<string> | undefined;
}) {
  return (
    <div className="sheet-scroll" tabIndex={0} role="group" aria-label="Answer sheet">
      <table className="sheet" style={{ ['--n' as string]: count }}>
        <colgroup>
          <col />
          {Array.from({ length: count }, (_, i) => <col key={i} className="col-cell" />)}
          <col className="col-end" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col" className="sheet-idea"><span className="sr">Wrong idea</span></th>
            {Array.from({ length: count }, (_, i) => (
              <th key={i} scope="col" className={point === i ? 'pointed' : undefined} onMouseEnter={() => onPoint(i)} onMouseLeave={() => onPoint(null)}>
                <span className="sr">Question </span>{i + 1}
              </th>
            ))}
            <th scope="col" className="sheet-end"><span className="sr">Result</span></th>
          </tr>
        </thead>
        <tbody>
          {order.map((id) => {
            const r = rows.get(id);
            if (!r) return null;
            // Newly caught ideas are penciled in, one question after another.
            const now = r.caught > 0 && fresh?.has(id);
            return (
              <tr key={id} className={`${r.caught ? 'seen' : 'unseen'}${picked === id ? ' picked' : ''}`} onClick={() => onPick(id)}>
                <th scope="row" className="sheet-idea">
                  <button type="button" aria-pressed={picked === id} onClick={(e) => { e.stopPropagation(); onPick(id); }}>{r.rule.name}</button>
                </th>
                {Array.from({ length: count }, (_, i) => {
                  const c = r.cells[i];
                  return (
                    <td key={i} className={point === i ? 'pointed' : undefined} onMouseEnter={() => onPoint(i)} onMouseLeave={() => onPoint(null)}>
                      {c ? (
                        <span className={c.caught ? `bubble bubble-in${now ? ' bubble-now' : ''}` : 'bubble'} style={now ? { ['--i' as string]: i } : undefined}>
                          <span className="sr">{c.caught ? `wrong, ${c.answer.text}` : 'right, idea hidden'}</span>
                        </span>
                      ) : null}
                    </td>
                  );
                })}
                <td className="sheet-end">
                  {r.caught ? <span className={now ? 'now' : undefined} style={now ? { ['--i' as string]: r.cells.findIndex((c) => c?.caught) } : undefined}>loses {r.caught}</span> : 'perfect score'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function SheetKey() {
  return (
    <ul className="sheet-key">
      <li><span className="bubble bubble-in" /> This question gives the idea away.</li>
      <li><span className="bubble" /> The idea comes up, but the answer is still right.</li>
    </ul>
  );
}
