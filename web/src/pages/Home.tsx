import { useState } from 'react';
import { type Problem, solve, same } from '../../../engine/src/problem.ts';
import { rule } from '../../../engine/src/library.ts';
import { parse } from '../../../engine/src/parse.ts';
import { DEMO } from '../presets.ts';
import { Check } from '../ui/Check.tsx';
import { Link } from '../ui/Link.tsx';
import { Cross, Tick } from '../ui/Marks.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { LIBRARY } from '../../../engine/src/library.ts';

const TIMES = rule('power-as-times');
const quiz = DEMO.map((q) => parse(q));

function Hero() {
  const [base, setBase] = useState(2);
  const p: Problem = { t: 'power', base, exp: 2 };
  const wrote = TIMES.answer(p)!;
  const right = same(wrote, solve(p));
  return (
    <section className="hero wrap">
      <p className="hero-q" aria-live="polite">
        <span className="math">{base === 2 ? base : <mark>{base}</mark>}<sup>2</sup> =</span>
        <span className="hero-a" key={base}>
          <Typeset hand line={wrote.text} />
          {right ? <Tick hidden draw /> : <Cross draw />}
        </span>
      </p>
      <div className="hero-text">
        <div>
          <h1>{right ? 'This answer is right. The thinking isn’t.' : 'Same thinking. Now you can see it.'}</h1>
          <p className="lede">
            {right
              ? 'This student believes the little 2 means “times 2”. On this question that gives the right answer, so they get the mark and nobody finds out.'
              : 'One number changed, and the wrong idea turned into a wrong answer. That is the whole trick.'}
          </p>
          <fieldset className="choice">
            <legend className="small">Change the big number</legend>
            {[2, 3, 4, 5].map((b) => (
              <button key={b} type="button" aria-pressed={b === base} onClick={() => setBase(b)}>{b}</button>
            ))}
          </fieldset>
        </div>
        <div className="hero-pitch">
          <p>
            The Benny Test finds the questions on your math quiz that wrong ideas get right. It has {LIBRARY.length} wrong ideas, all from
            published sources, take your quiz. You see which ones get away with it. Then it changes as few numbers as it can so that they don’t.
          </p>
          <div className="row">
            <Link to="/quiz" className="btn">Check your quiz</Link>
            <Link to="/student" className="btn btn-open">Read a student’s answers</Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Home() {
  return (
    <>
      <Hero />
      <section className="wrap band" id="try">
        <Check
          problems={quiz}
          title={(hidden, all, fixed) => (fixed ? (hidden ? `${hidden} of ${all} wrong ideas still get full marks.` : `Now all ${all} of them get something wrong.`) : `${hidden} of ${all} wrong ideas get full marks on this quiz.`)}
        />
        <p className="small soft note">
          We picked this quiz’s numbers to be as unhelpful as possible. Real tests do better. England’s national papers catch about four in five. <Link to="/evidence">See how we checked</Link>
        </p>
      </section>
    </>
  );
}
