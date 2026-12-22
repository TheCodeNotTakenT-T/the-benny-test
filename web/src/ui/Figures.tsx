/** The charts on the evidence page, drawn with the same bubbles as the answer sheet. */
import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';

interface Shown { readonly text: string; readonly x: number; readonly y: number }

/**
 * Says what a mark stands for when you point at it, tap it, or step through the
 * marks with the arrow keys. Every chart also has its numbers in a table.
 */
export function Tips({ label, children }: { label: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const at = useRef(-1);
  const [tip, setTip] = useState<Shown | null>(null);
  const show = (el: Element | null | undefined): void => {
    if (!el || !box.current) return setTip(null);
    const [a, b] = [box.current.getBoundingClientRect(), el.getBoundingClientRect()];
    setTip({ text: el.getAttribute('data-tip')!, x: Math.min(Math.max(b.left + b.width / 2 - a.left, 116), a.width - 116), y: b.top - a.top });
  };
  const step = (e: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (e.key === 'Escape') setTip(null);
    if (!by) return;
    e.preventDefault();
    const marks = [...box.current!.querySelectorAll('[data-tip]')];
    at.current = Math.min(Math.max(at.current + by, 0), marks.length - 1);
    show(marks[at.current]);
  };
  return (
    <div className="tips" ref={box} onPointerOver={(e) => show((e.target as Element).closest('[data-tip]'))} onPointerLeave={() => setTip(null)}>
      <div role="img" aria-label={label} tabIndex={0} onKeyDown={step} onBlur={() => { at.current = -1; setTip(null); }}>{children}</div>
      <div role="status" className={tip ? 'tip' : 'sr'} style={tip ? { left: tip.x, top: tip.y } : undefined}>{tip?.text}</div>
    </div>
  );
}

export interface Mark { readonly seen: boolean; readonly tip: string }

/** One bubble for each thing counted. Filled in when it was seen, pink and empty when it wasn't. */
export function Bubbles({ marks, label, small }: { marks: readonly Mark[]; label: string; small?: boolean }) {
  return (
    <Tips label={label}>
      <span className={small ? 'bubbles bubbles-small' : 'bubbles'}>
        {marks.map((m, i) => <span key={i} className={m.seen ? 'bubble bubble-in' : 'bubble'} data-tip={m.tip} />)}
      </span>
    </Tips>
  );
}

export function BubbleKey({ seen, missed }: { seen: string; missed: string }) {
  return (
    <ul className="sheet-key fig-key">
      <li><span className="bubble" />{missed}</li>
      <li><span className="bubble bubble-in" />{seen}</li>
    </ul>
  );
}

/** Shares of a whole, one bar each. The number is always written out, so there is no axis to read. */
export function Bars({ rows }: { rows: readonly { readonly label: ReactNode; readonly pct: number; readonly says?: string; readonly hidden?: boolean }[] }) {
  return (
    <dl className="bars">
      {rows.map((r, i) => (
        <div key={i}>
          <dt>{r.label}</dt>
          <dd>
            <span className="bar-track"><span className={r.hidden ? 'bar bar-hidden' : 'bar'} style={{ width: `${r.pct}%` }} /></span>
            <span className="bar-n">{r.says ?? `${Math.round(r.pct)}%`}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The numbers behind a chart, for anyone who would rather read them. */
export function Numbers({ head, rows }: { head: readonly string[]; rows: readonly (readonly ReactNode[])[] }) {
  return (
    <details className="numbers">
      <summary>Show the numbers</summary>
      <div className="numbers-in">
        <table>
          <thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j ? <td key={j}>{c}</td> : <th key={j} scope="row">{c}</th>))}</tr>)}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setWidth(Math.floor(e!.contentRect.width)));
    watch.observe(ref.current!);
    return () => watch.disconnect();
  }, []);
  return [ref, width];
}

export interface Step { readonly answers: number; readonly chosen: number; readonly random: number }

/** Two ways of asking, answer by answer. */
export function Asked({ title, steps }: { title: string; steps: readonly Step[] }) {
  const [ref, w] = useWidth();
  const [at, setAt] = useState<number | null>(null);
  const [h, left, right, top, bottom] = [250, 42, 14, 12, 30];
  const x = (i: number): number => left + (i * (w - left - right)) / (steps.length - 1);
  const y = (v: number): number => top + (1 - v / 100) * (h - top - bottom);
  const path = (k: 'chosen' | 'random'): string => steps.map((s, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(s[k]).toFixed(1)}`).join('');
  const nearest = (clientX: number): number => {
    const { left: from } = ref.current!.getBoundingClientRect();
    return Math.min(Math.max(Math.round(((clientX - from - left) / (w - left - right)) * (steps.length - 1)), 0), steps.length - 1);
  };
  const keys = (e: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    setAt((i) => Math.min(Math.max((i ?? -by) + by, 0), steps.length - 1));
  };
  const s = at === null ? null : steps[at]!;
  const end = steps.at(-1)!;
  // The note goes wherever the lines aren't: under them once they are high, above them before that.
  const low = s ? Math.min(s.chosen, s.random) : 0;
  const under = low > 45;
  return (
    <div className="asked">
      <h3>{title}</h3>
      <div
        ref={ref} className="tips" tabIndex={0} role="img"
        aria-label={`Line chart. After ${end.answers} answers, the tool’s questions find the idea for ${end.chosen}% of students, and random questions for ${end.random}%. The table below has every point.`}
        onPointerMove={(e) => setAt(nearest(e.clientX))} onPointerDown={(e) => setAt(nearest(e.clientX))} onPointerLeave={() => setAt(null)} onBlur={() => setAt(null)} onKeyDown={keys}
      >
        {w > 0 && (
          <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`}>
            {[0, 50, 100].map((v) => (
              <g key={v}>
                <line x1={left} x2={w - right} y1={y(v)} y2={y(v)} className="grid" />
                <text x={left - 8} y={y(v) + 4} textAnchor="end">{v}%</text>
              </g>
            ))}
            {steps.map((p, i) => <text key={i} x={x(i)} y={h - 8} textAnchor="middle">{p.answers}</text>)}
            {at !== null && <line x1={x(at)} x2={x(at)} y1={top} y2={h - bottom} className="cursor" />}
            {(['random', 'chosen'] as const).map((k) => (
              <g key={k} className={`line-${k}`}>
                <path d={path(k)} />
                {steps.map((p, i) => <circle key={i} cx={x(i)} cy={y(p[k])} r={at === i ? 5.5 : 4} />)}
              </g>
            ))}
          </svg>
        )}
        {s && at !== null && (
          <div className={under ? 'tip tip-rows tip-under' : 'tip tip-rows'} style={{ left: Math.min(Math.max(x(at) + (under ? 100 : 0), 92), w - 92), top: under ? y(low) : y(62) }}>
            <span>After {s.answers === 1 ? 'one answer' : `${s.answers} answers`}</span>
            <span><b>{s.chosen}%</b> with its questions</span>
            <span><b>{s.random}%</b> with random ones</span>
          </div>
        )}
      </div>
    </div>
  );
}
