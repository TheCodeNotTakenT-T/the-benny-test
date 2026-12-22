import { Fragment } from 'react';
import { changed, spoken, tokens } from './typeset.ts';

const Part = ({ s, lit }: { s: string; lit?: boolean | undefined }) => (lit ? <mark>{s}</mark> : <>{s}</>);

/** A line of math set the way a textbook would set it. `was` highlights the numbers that changed. */
export function Typeset({ line, was, hand }: { line: string; was?: string | undefined; hand?: boolean }) {
  const diff = was === undefined ? null : changed(line, was);
  return (
    <span className={hand ? 'math hand' : 'math'} role="math" aria-label={spoken(line)}>
      {tokens(line).map((t, i) => {
        const lit = diff?.[i];
        switch (t.k) {
          case 'frac':
            return (
              <Fragment key={i}>
                {t.whole && <Part s={t.whole} lit={lit?.[0]} />}
                <span className="frac">
                  <span>{t.top === '□' ? <span className="blank" /> : <Part s={t.top} lit={lit?.[1]} />}</span>
                  <span><Part s={t.bottom} lit={lit?.[2]} /></span>
                </span>
              </Fragment>
            );
          case 'power':
            return <sup key={i}><Part s={t.s} lit={lit?.[0]} /></sup>;
          case 'num':
            return <Part key={i} s={t.s} lit={lit?.[0]} />;
          case 'blank':
            return <span key={i} className="blank" />;
          case 'text':
            return <Fragment key={i}>{t.s}</Fragment>;
        }
      })}
    </span>
  );
}
