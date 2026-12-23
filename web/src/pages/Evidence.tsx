import { type ReactNode, useMemo } from 'react';
import map from '../../../research/out/map-results.json';
import reader from '../../../research/out/reader-check.json';
import results from '../../../research/out/results.json';
import { audit } from '../../../engine/src/audit.ts';
import { rule } from '../../../engine/src/library.ts';
import { parse, parseLine } from '../../../engine/src/parse.ts';
import { type Problem, prompt } from '../../../engine/src/problem.ts';
import { NATIONAL, NATIONAL_CREDIT } from '../presets.ts';
import { Asked, Bars, BubbleKey, Bubbles, type Mark, Numbers } from '../ui/Figures.tsx';
import { Link } from '../ui/Link.tsx';
import { Tick } from '../ui/Marks.tsx';
import { withEquals } from '../ui/Paper.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { inWords, list, minus } from '../ui/words.ts';

const { published, national, benny, rediscovery, oneSitting, falseAlarms, asking, random } = results;
const { mae, maeLatest } = published;
const n = (x: number): string => x.toLocaleString('en-US');

type Pair = (typeof map.pairs)[number];
const pairs = map.pairs.filter((p) => p.rows > 0);
const visible = pairs.filter((p) => !p.blind);
const missed = visible.filter((p) => !p.topMatches);
const [tacking, shorter] = ['neg-sign-later', 'dec-shorter-larger'].map((id) => pairs.find((p) => p.rule === id)!) as [Pair, Pair];

function Proof({ id, title, children, figure }: { id: string; title: string; children: ReactNode; figure: ReactNode }) {
  return (
    <section className="proof" id={id}>
      <div className="proof-text"><h2>{title}</h2>{children}</div>
      <div className="proof-fig">{figure}</div>
    </section>
  );
}

/** The predictions we committed before looking, against what students chose. */
function Match() {
  const questions = [...new Set(visible.map((p) => p.as))];
  return (
    <table className="match">
      <thead>
        <tr><th scope="col">Question</th><th scope="col">What their explanation showed</th><th scope="col">Our rule’s answer</th><th scope="col">Students with that idea who chose it</th></tr>
      </thead>
      {questions.map((q) => (
        <tbody key={q}>
          {visible.filter((p) => p.as === q).sort((a, b) => b.rows - a.rows).map((p, i, all) => (
            <tr key={p.rule} className={p.topMatches ? undefined : 'missed'}>
              {i === 0 && <th scope="rowgroup" rowSpan={all.length}><Typeset line={q} /></th>}
              <td>{rule(p.rule).name}</td>
              <td><Typeset hand line={p.predicted[0]!} /></td>
              <td className="match-bar">
                <div>
                  <span className="bar-track"><span className="bar" style={{ width: `${p.hitPct}%` }} /></span>
                  <span className="bar-n">{Math.round(p.hitPct)}%</span>
                </div>
                <span className="match-count">{p.hit} of {p.rows}</span>
              </td>
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function NationalTest() {
  const years = useMemo(() => [...NATIONAL].reverse().map(({ year, url, questions }) => {
    const a = audit(questions.flatMap((q): Problem[] => { const { problem } = parseLine(q); return problem ? [problem] : []; }));
    const on = (test: (caught: boolean) => boolean, r: (typeof a.rows)[number]): string[] => r.cells.flatMap((c, i) => (c && test(c.caught) ? [prompt(a.problems[i]!)] : []));
    const marks: Mark[] = [
      ...a.caught.map((r) => ({ seen: true, tip: minus(`${r.rule.name}. Shows on ${on((c) => c, r)[0]}`) })),
      ...a.invisible.map((r) => ({ seen: false, tip: minus(`${r.rule.name}. Gets ${list(on((c) => !c, r).slice(0, 3))} right`) })),
    ];
    return { year, url, marks, caught: a.caught.length, hidden: a.invisible.map((r) => ({ id: r.rule.id, on: on((c) => !c, r) })) };
  }), []);
  const ids = [...new Set(years.flatMap((y) => y.hidden.map((h) => h.id)))].sort((a, b) => times(b) - times(a));
  function times(id: string): number { return years.filter((y) => y.hidden.some((h) => h.id === id)).length; }
  return (
    <>
      <dl>
        {years.map((y) => (
          <div className="strip" key={y.year}>
            <dt><a href={y.url}>{y.year}</a></dt>
            <dd><Bubbles marks={y.marks} label={`${y.year}: ${y.caught} of the ${y.marks.length} wrong ideas that come up would lose at least one point.`} /></dd>
            <dd className="strip-n">{y.caught} of {y.marks.length}</dd>
          </div>
        ))}
      </dl>
      <BubbleKey seen="Would lose at least one point" missed="Would get a perfect score" />
      <Numbers
        head={['Wrong idea', ...years.map((y) => `Hidden by, ${y.year}`)]}
        rows={ids.map((id) => [rule(id).name, ...years.map((y) => { const h = y.hidden.find((x) => x.id === id); return h ? h.on.map((q, i) => <span key={q}>{i > 0 && ', '}<Typeset line={q} /></span>) : ''; })])}
      />
      <p className="small soft">{NATIONAL_CREDIT.text}. <a href={NATIONAL_CREDIT.licence}>Read the license</a></p>
    </>
  );
}

const repeat = (count: number, mark: Mark): Mark[] => Array.from({ length: count }, () => mark);

export function Evidence() {
  const papers = national.years;
  const extra = papers.map((y) => y.afterRepair.changed.length + y.afterRepair.added.length);
  const read = papers.reduce((a, y) => a + y.read, 0);
  const [listed, unlisted] = [asking.listed, asking.unlisted];
  return (
    <div className="wrap page">
      <div className="page-head">
        <h1>Does it work?</h1>
        <p className="lede">
          We checked it on real students’ answers, three years of a national test and thousands of simulated students. Nobody has used it in a classroom yet. The end of this page says <a href="#open">what that leaves open</a> and <a href="#plan">how we’d find out</a>.
        </p>
      </div>

      <Proof
        id="real" title="Real students do get credit for wrong ideas"
        figure={
          <>
            {([[tacking, 'Leave the signs out, then put a minus back'], [shorter, 'Shorter decimals are bigger']] as const).map(([p, idea]) => (
              <div className="shown" key={p.rule}>
                <p className="shown-q"><Typeset line={withEquals(parse(p.as))} /> <Typeset hand line={minus(p.predicted[0]!)} /> <Tick hidden /></p>
                <p className="small soft">“{idea}.” {p.right} of {p.rows} were marked right.</p>
                <Bubbles
                  small label={`${p.right} of ${p.rows} explanations that showed this wrong idea came with the right answer.`}
                  marks={[...repeat(p.right, { seen: false, tip: `Wrong idea, right answer: ${minus(p.predicted[0]!)}` }), ...repeat(p.rows - p.right, { seen: true, tip: 'Wrong idea, wrong answer' })]}
                />
              </div>
            ))}
            <BubbleKey missed="Wrong idea, marked right" seen="Wrong idea, marked wrong" />
            <p className="small soft">
              Each bubble is one written explanation. Data: <a href="https://aclanthology.org/2025.aimecon-wip.3/">Rittle-Johnson et al. (2025)</a>, {n(published.map.rows)} explanations of answers to 15 questions, with the ideas labeled by trained raters. About 27% are a machine’s rewording of a student’s explanation, so this counts explanations, not separate students.
            </p>
          </>
        }
      >
        <p>
          Researchers asked students a math question, asked them to explain their thinking, and labeled the wrong ideas in what they wrote. On <Typeset line="-8 - (-5)" />, {tacking.rows} explanations came from students who leave the signs out, do 8 − 5, and put a minus back at the end.
        </p>
        <p>That gives −3. So does doing it properly. <strong>{tacking.right} of the {tacking.rows} were marked right.</strong></p>
        <p>
          We had predicted this before looking at any student’s answer, from our rules alone. We predicted it for one other question too: which is largest, 6, 6.0001, 6.079 or 6.2? Of {shorter.rows} explanations saying that shorter decimals are bigger, {shorter.right} came with the right answer.
        </p>
      </Proof>

      <Proof id="rules" title="Our rules predict what students choose" figure={<Match />}>
        <p>
          For {visible.length} more pairs of question and idea in the same data, the wrong idea should lead to a wrong answer. We wrote down which one before looking.
        </p>
        <p><strong>In {visible.length - missed.length} of the {visible.length}, it was the answer those students chose most.</strong> Taken together, {n(published.map.h1Hits)} of {n(published.map.h1Rows)} explanations matched.</p>
        {missed.map((p) => (
          <p key={p.rule}>The miss is marked in yellow. On <Typeset line={p.as} /> we expected students who flip the first fraction to choose <Typeset line={p.predicted[0]!} />. More of them chose {p.top}.</p>
        ))}
        <p className="small soft">This shows that our rules mean what the raters meant. The raters wrote their labels with these questions in mind, so it can’t show that the rules cover other questions. We also listed one more pair, but nobody in the data showed that idea on that question.</p>
      </Proof>

      <Proof id="national" title="A national test misses about one idea in five" figure={<NationalTest />}>
        <p>
          Every May, ten and eleven year olds in England take the same arithmetic test. We gave the last three to our {inWords(results.rules)} ideas. Each bubble is an idea that comes up on that year’s test. An empty one would have gotten a perfect score.
        </p>
        <p>
          That isn’t a fault in the test. Its job is to give a score, not to find out what a child thinks. If you do want to know what they think, {inWords(Math.min(...extra))} or {inWords(Math.max(...extra))} changed or added questions are enough to show every idea.
        </p>
        <p className="small soft">
          We checked that we had read the tests properly. Our answers agree with the official answer keys on all {read} questions the tool can read, out of {papers.reduce((a, y) => a + y.questions, 0)}. The keys also print {inWords(national.placeValueErrors.listed)} examples of a common long multiplication mistake, and our rule for it gives the same wrong answer in all {inWords(national.placeValueErrors.reproduced)}.
        </p>
      </Proof>

      <Proof
        id="unlisted" title="It found Benny’s rule without being told"
        figure={
          <>
            <p>Ideas it found again after we took them off our list</p>
            <Bars rows={rediscovery.sizes.map((s) => ({ label: `From ${inWords(s.answers)} wrong answers`, pct: (100 * s.found) / rediscovery.rules, says: `${s.found} of ${rediscovery.rules}` }))} />
          </>
        }
      >
        <p>
          We switched our list off and gave it the twelve fractions that Benny turned into decimals in the 1973 study. It tried {n(benny.conversions.tried)} rules and came back with his: “{benny.conversions.says.replace(/\.$/, '')}.” That explains all {inWords(benny.conversions.explained)}.
        </p>
        <p><strong>Two answers were enough.</strong> The rule it finds from the first two predicts the other {inWords(benny.fromTwo.predicts)}.</p>
        <p>His rule for calculating with decimals explains all {inWords(benny.decimals.explained)} answers that were printed, including the {inWords(benny.decimals.hidden)} that were right.</p>
        <p>Then we took each of our own ideas off the list, one at a time, and asked it to find that idea from wrong answers alone.</p>
        <p><Link to="/student#benny" className="btn btn-open">Watch it read Benny’s answers</Link></p>
      </Proof>

      <Proof
        id="fix" title="A fixed quiz finds more of the students"
        figure={
          <>
            <p>How often one ten-question quiz names the student’s idea</p>
            <Bars
              rows={[
                { label: 'The quiz as written', pct: oneSitting.asWritten },
                { label: 'After changing as few numbers as possible', pct: oneSitting.fixed },
                { label: 'After changing enough to tell ideas apart as well', pct: oneSitting.fixedToTellApart },
              ]}
            />
            <p className="small soft">{n(oneSitting.students)} simulated students on {oneSitting.quizzes} random quizzes. Each has one idea that comes up on the quiz and slips on one question in twenty.</p>
          </>
        }
      >
        <p>
          We made {random.quizzes} quizzes with nobody choosing the numbers. {Math.round(random.withAHiddenIdea)}% of them hid at least one wrong idea. Fixing one took {random.changedPerQuiz} changed questions and {random.addedPerQuiz} new ones on average, and after that every idea cost a student at least one point.
        </p>
        <p>Then we had students with each idea take the quizzes, and asked the tool what they were thinking.</p>
        <p>
          It should also leave students alone when nothing is wrong. We simulated {n(falseAlarms.papers)} more who understand everything and slip on one question in ten. <strong>{falseAlarms.papersWithAFinding}% came back with an idea they don’t have.</strong> That is why it always gives you another question to ask first.
        </p>
      </Proof>

      <Proof
        id="ask" title="The question it asks next is a good one"
        figure={
          <>
            <ul className="line-key">
              <li><svg aria-hidden="true"><line x1="1" x2="29" y1="5" y2="5" className="key-chosen" /></svg>The question it picks</li>
              <li><svg aria-hidden="true"><line x1="1" x2="29" y1="5" y2="5" className="key-random" /></svg>Any question of the same kind</li>
            </ul>
            <div className="asked-pair">
              <Asked title="The idea is on our list" steps={listed.byQuestions} />
              <Asked title="Nobody has listed the idea" steps={unlisted.byQuestions} />
            </div>
            <p className="small soft">Left to right: how many answers it has seen. Up: students whose idea it has right, meaning it predicts at least 95% of what they would write on questions it hasn’t seen. {n(listed.students)} simulated students in each chart.</p>
            <Numbers
              head={['Answers seen', 'On our list: its question', 'On our list: any question', 'Not listed: its question', 'Not listed: any question']}
              rows={listed.byQuestions.map((s, i) => [s.answers, `${s.chosen}%`, `${s.random}%`, `${unlisted.byQuestions[i]!.chosen}%`, `${unlisted.byQuestions[i]!.random}%`])}
            />
          </>
        }
      >
        <p>Two different ideas often give the same wrong answer. The tool works out which question would tell them apart, and what each answer would mean.</p>
        <Asking />
      </Proof>

      <Proof
        id="unprepared" title="It explains about half of the mistakes we hadn’t prepared for"
        figure={
          <>
            <Bubbles
              label={`One of our rules gives the same wrong answer in ${mae.libraryHits} of ${mae.usable} examples.`}
              marks={[...repeat(mae.libraryHits, { seen: true, tip: 'One of our rules gives exactly this wrong answer' }), ...repeat(mae.usable - mae.libraryHits, { seen: false, tip: 'None of our rules gives this wrong answer' })]}
            />
            <BubbleKey seen={`Same wrong answer as one of our rules (${mae.libraryHits})`} missed={`Not explained (${mae.usable - mae.libraryHits})`} />
            <p>What it couldn’t explain, and what we’ll work on next:</p>
            <dl className="working">
              {MISSES.map(([q, a, what]) => <div key={q}><dt><Typeset line={`${q} =`} /> <Typeset hand line={a} /></dt><dd>{what}</dd></div>)}
            </dl>
          </>
        }
      >
        <p>
          We wanted a test we couldn’t have tuned for. So we finished our list first, then scored it once against a collection of algebra mistakes put together by other researchers (<a href="https://arxiv.org/abs/2412.03765">Otero, Druga &amp; Lan, 2024</a>).
        </p>
        <p>Of its {mae.examples} examples, most are word problems, graphs and diagrams, which this tool doesn’t read. That left {mae.usable}. <strong>For {mae.libraryHits} of them, one of our rules gives the very same wrong answer.</strong> Pairing questions with each other’s wrong answers gives a match {((100 * mae.chance.hits) / mae.chance.pairs).toFixed(1)}% of the time, so this isn’t luck.</p>
        <p>Since then, the tool has learned to read {inWords(maeLatest.usable - mae.usable)} more of them. It explains {inWords(maeLatest.libraryHits - mae.libraryHits)} of those, which makes {maeLatest.libraryHits} of {maeLatest.usable}. We haven’t added rules for the ones it missed. If we had, these numbers would mean nothing.</p>
      </Proof>

      <section className="proof" id="open">
        <div className="proof-text"><h2>What we don’t know yet</h2></div>
        <ul className="plain-list">
          <li><strong>Whether it helps a class.</strong> Apart from Benny and the students in the published data above, every student on this site is simulated.</li>
          <li><strong>How it copes with students who change their minds.</strong> Ours slip, but they always go back to the same idea. Real students switch between ideas, sometimes on the same page.</li>
          <li><strong>What it doesn’t know about.</strong> {results.rules} ideas is a start, not a full list. It reads number questions, simple equations, rectangles and averages. It can’t read word problems, graphs or diagrams, so it leaves them out. We gave it {n(reader.questions)} questions made with <a href="https://github.com/google-deepmind/mathematics_dataset">DeepMind’s question generator</a>, most of them kinds it can’t grade. It accepted {n(reader.read)}, and got every one right.</li>
          <li><strong>Whether teachers will like its changes.</strong> It keeps each question the same kind and size, but it doesn’t know that you wanted friendly numbers on a Monday morning. That’s why you can turn down any change.</li>
        </ul>
      </section>

      <section className="proof" id="plan">
        <div className="proof-text">
          <h2>How we’d find out</h2>
          <p>A six-week pilot with about five teachers of grades 4 to 7, on topics they already plan to teach.</p>
        </div>
        <table className="plan">
          <tbody>
            <tr><th scope="row">Does the fix find more?</th><td>Teachers write their quizzes as usual. Half of each class, chosen at random, takes the quiz as written, and half takes the fixed one. Then someone who doesn’t know who took which asks every student to explain two answers.</td></tr>
            <tr><th scope="row">Does finding it help?</th><td>For half of the topics, teachers get the groups and the question to ask each one. For the other half they get scores, as they do now. Two weeks later, everyone answers new questions that show the same ideas.</td></tr>
            <tr><th scope="row">Is it worth their time?</th><td>We’d count the minutes it takes, and which changes teachers turn down and why.</td></tr>
            <tr><th scope="row">What would change our mind</th><td>If explanations back up fewer than four in five of the ideas it names, it isn’t ready for a classroom. If the fixed quiz doesn’t bring out more ideas that hold up, our main claim is wrong. If teachers turn down most of its changes, the fix is wrong, however neat the logic.</td></tr>
            <tr><th scope="row">Privacy</th><td>Nothing a teacher pastes leaves their browser. In the pilot, students would have code numbers, and schools and families would agree first.</td></tr>
          </tbody>
        </table>
      </section>

      <section className="proof" id="check">
        <div className="proof-text"><h2>Check our numbers</h2></div>
        <div className="plain-list">
          <p>England’s three national tests and Benny’s answers are built into this site. Pick a test on <Link to="/quiz">Check a quiz</Link>, or open <Link to="/student#benny">Benny’s answers</Link>, and your browser works out the result in front of you.</p>
          <p>The simulated results come from one set of experiments that gives the same numbers every time it runs. This page reads them from the file it writes, so none of them were typed by hand.</p>
        </div>
      </section>
    </div>
  );
}

/** A few of the mistakes in the held-out collection that no rule of ours makes. */
const MISSES = [
  ['60 - 1.35', '59.35', 'Subtracts the whole number and keeps the decimal part'],
  ['-8 + 6', '2', 'Loses track of the sign'],
  ['6 - 1 1/4', '5 1/4', 'Subtracts the whole number and keeps the fraction'],
] as const;

function Asking() {
  const at = (s: typeof asking.listed, k: number) => s.byQuestions[k]!;
  const [l, u] = [at(asking.listed, 1), at(asking.unlisted, 3)];
  return (
    <>
      <p>For ideas on our list, one question settles it. After two answers it was right about {l.chosen}% of students, against {l.random}% when the second question was random.</p>
      <p>When the idea isn’t on the list, the choice matters more. After {inWords(u.answers)} answers, its own questions had found the rule for {u.chosen}% of students, and random ones for {u.random}%. About a third it never finds, because their rule isn’t one our search can put together.</p>
    </>
  );
}
