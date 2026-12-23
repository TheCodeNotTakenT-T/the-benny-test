import { useState } from 'react';
import classes from '../../../research/out/class.json';
import { benny, national, oneSitting, published } from '../../../research/out/results.json';
import { type Problem, solve, same } from '../../../engine/src/problem.ts';
import { rule } from '../../../engine/src/library.ts';
import { parse } from '../../../engine/src/parse.ts';
import { DEMO } from '../presets.ts';
import { Check } from '../ui/Check.tsx';
import { VIDEO } from '../ui/Foot.tsx';
import { Link } from '../ui/Link.tsx';
import { Cross, Tick } from '../ui/Marks.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { count, inWords, minus } from '../ui/words.ts';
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
              ? 'This student believes the little 2 means “times 2”. On this question that gives the right answer, so they get credit and nobody finds out.'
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
          <p className="small"><a href={VIDEO}>Watch the two-minute video</a></p>
        </div>
      </div>
    </section>
  );
}

/** Answers Benny gave in the 1973 study, and whether they were right. */
const BENNYS = [['2/10 =', '1.2'], ['4/11 =', '1.5'], ['11/4 =', '1.5'], ['.3 + .4 =', '.07'], ['.7 × .5 =', '.35', 'right']] as const;

function Benny() {
  return (
    <section className="band benny">
      <div className="wrap">
        <ul className="benny-work" aria-label="Five of Benny’s answers">
          {BENNYS.map(([q, a, right]) => (
            <li key={q}><Typeset line={q} /> <span className="loose"><Typeset hand line={a} /> {right ? <Tick hidden /> : <Cross />}</span></li>
          ))}
        </ul>
        <div className="benny-text">
          <h2>The student it’s named after</h2>
          <div>
            <p>In 1973 Stanley Erlwanger published a study of one student. Benny was twelve and doing well. His teacher thought of him as one of her best math students. In his class you moved up when you got 80% on a test, and hardly anyone had moved up more often.</p>
            <p>Benny also thought that 2/10 is 1.2, because two and ten is twelve and then you put in a point. He thought 4/11 and 11/4 were the same number. He had made up rules of his own, and they got enough answers right that nobody asked.</p>
          </div>
          <div>
            <p>Erlwanger worked with him twice a week for eight weeks. Five weeks after that, Benny still said that <span className="loose">.3 + .4</span> is .07.</p>
            <p><strong>A score couldn’t find Benny. The right question could have.</strong> Give our tool two of his answers and it works out his rule, without having it on a list, and predicts the other {inWords(benny.fromTwo.predicts)}.</p>
            <p className="row"><Link to="/student#benny" className="btn btn-open">Read Benny’s answers</Link></p>
          </div>
        </div>
      </div>
    </section>
  );
}

function ClassSide({ title, r }: { title: string; r: (typeof classes)['before'] }) {
  const found = r.groups.reduce((a, g) => a + g.names.length, 0);
  const unseen = r.quiet.filter((q) => q.unseen).length;
  return (
    <div className="side">
      <h3>{title}</h3>
      <p className="side-says">{count(r.groups.length, 'conversation')} to have, with {found} students</p>
      <ul>
        {r.groups.map((g) => (
          <li key={g.idea}><span className="names">{g.names.join(', ')}</span><span>“{minus(g.voice)}”</span></li>
        ))}
        <li className={unseen ? 'side-unseen' : undefined}>
          <span className="names">{r.quiet.map((q) => q.name).join(', ')}</span>
          <span>{unseen ? <>Nothing to report. But {unseen} of these {r.quiet.length} hold a wrong idea, and the quiz never showed it.</> : <>Nothing to report, and there is nothing to find.</>}</span>
        </li>
      </ul>
    </div>
  );
}

function SameClass() {
  return (
    <section className="wrap band">
      <div className="split">
        <div>
          <h2>Same class, two quizzes</h2>
          <p>Here are 24 students we made up. They take the quiz above, then the fixed one. Paste in a spreadsheet of your own class’s answers and you get the same thing back, with a question to ask each group.</p>
        </div>
        <Link to="/class" className="btn btn-open">Read a class</Link>
      </div>
      <div className="sides">
        <ClassSide title="The quiz as written" r={classes.before} />
        <ClassSide title="The quiz after the fix" r={classes.after} />
      </div>
    </section>
  );
}

function Checked() {
  const real = published.map.blind.find((b) => b.label === 'Tacking')!;
  const share = national.years.map((y) => y.pct);
  return (
    <section className="wrap band checked">
      <div>
        <h2>Does it work?</h2>
        <p>Nobody has used it in a classroom yet. This is what we could check without one.</p>
        <p className="row"><Link to="/evidence" className="btn btn-open">See the evidence</Link></p>
      </div>
      <ul>
        <li><strong>Real students get credit for wrong ideas.</strong> In published data, {real.rows} explanations of (−8) − (−5) showed the same wrong idea. {real.right} of them came with the right answer.</li>
        <li><strong>Real tests have blind spots.</strong> Each of England’s last three national arithmetic tests would show about {Math.round(share.reduce((a, b) => a + b, 0) / share.length)}% of the wrong ideas that come up on it.</li>
        <li><strong>Our rules think like students.</strong> We wrote down what students with each idea would choose, then looked. We were right for {published.map.matched} of {published.map.pairs}.</li>
        <li><strong>The fix finds more.</strong> With simulated students, one random quiz names the student’s idea {Math.round(oneSitting.asWritten)}% of the time. After the fix it’s {Math.round(oneSitting.fixed)}%.</li>
      </ul>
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
          title={(hidden, all, fixed) => (fixed ? (hidden ? `${hidden} of ${all} wrong ideas still get a perfect score.` : `Now all ${all} of them get something wrong.`) : `${hidden} of ${all} wrong ideas get a perfect score on this quiz.`)}
        />
        <p className="small soft note">
          We picked this quiz’s numbers to be as unhelpful as possible. Real tests do better. England’s national tests catch about four in five. <Link to="/evidence">See how we checked</Link>
        </p>
      </section>
      <Benny />
      <SameClass />
      <Checked />
    </>
  );
}
