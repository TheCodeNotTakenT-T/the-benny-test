import { useState } from 'react';
import { EXAMPLES } from '../../../engine/src/examples.ts';
import { LIBRARY } from '../../../engine/src/library.ts';
import { parse } from '../../../engine/src/parse.ts';
import { solve } from '../../../engine/src/problem.ts';
import { type Rule, TOPICS, type Topic } from '../../../engine/src/rules/types.ts';
import { Cross, Tick } from '../ui/Marks.tsx';
import { withEquals } from '../ui/Paper.tsx';
import { Sources } from '../ui/Sources.tsx';
import { Typeset } from '../ui/Typeset.tsx';
import { minus } from '../ui/words.ts';

const topics = Object.keys(TOPICS) as Topic[];

export function Ideas() {
  const [topic, setTopic] = useState<Topic | null>(null);
  return (
    <div className="wrap page">
      <div className="page-head">
        <h1>{LIBRARY.length} wrong ideas that make sense</h1>
        <p className="lede">Every one of these was a good idea somewhere. Here is what each one sounds like, a question that shows it, and a question that hides it.</p>
        <fieldset className="choice">
          <legend className="sr">Topic</legend>
          <button type="button" aria-pressed={!topic} onClick={() => setTopic(null)}>All</button>
          {topics.map((t) => <button key={t} type="button" aria-pressed={topic === t} onClick={() => setTopic(t)}>{TOPICS[t]}</button>)}
        </fieldset>
      </div>
      {topics.filter((t) => !topic || t === topic).map((t) => (
        <section key={t} className="band-s">
          <h2>{TOPICS[t]}</h2>
          <ul className="ideas">{LIBRARY.filter((r) => r.topic === t).map((r) => <Idea key={r.id} r={r} />)}</ul>
        </section>
      ))}
    </div>
  );
}

function Idea({ r }: { r: Rule }) {
  const { shows, gives, hides } = EXAMPLES[r.id]!;
  return (
    <li className="idea" id={r.id}>
      <div className="idea-what">
        <h3>{r.name}</h3>
        <p className="idea-voice">“{minus(r.voice)}”</p>
        <p>{minus(r.origin)}</p>
        {r.seen && <p>{minus(r.seen)}</p>}
        <Sources ids={r.sources} />
      </div>
      <div className="idea-q">
        <p className="small soft">Shows it</p>
        <p><Typeset line={withEquals(parse(shows))} /> <span className="loose"><Typeset hand line={gives} /> <Cross /></span></p>
      </div>
      <div className="idea-q">
        <p className="small soft">{hides ? 'Hides it' : 'Nothing hides it'}</p>
        {hides
          ? <p><Typeset line={withEquals(parse(hides))} /> <span className="loose"><Typeset hand line={solve(parse(hides)).text} /> <Tick hidden /></span></p>
          : <p className="small">We tried hundreds, and it got every one wrong.</p>}
      </div>
    </li>
  );
}
