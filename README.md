# The Benny Test

**Find the questions on your math quiz that wrong ideas get right. Then change as few numbers as possible to fix it.**

You can [try it](https://the-benny-test.vercel.app), [watch the two-minute video](https://youtu.be/EAVi3fZeYyU) or [read the evidence](https://the-benny-test.vercel.app/evidence).

![A right answer from a wrong idea: 2² = 4, from a student who thinks ² means "times 2"](web/public/og.png)

A student who thinks the little 2 in 2² means "times 2" writes 4, and 4 is right. They get credit, and nobody finds out until much later. Ask 3² instead and the same idea gives 6.

Teachers write questions like 2² all the time without knowing it, because you can't see what a question hides by looking at it. This tool can.

## What it does

**Before the quiz.** Paste your questions. 74 wrong ideas, all from published sources, take the quiz, and you see which ones would get a perfect score. One click changes as few numbers as it can so that every idea costs at least one point. You can turn down any change, and you get an answer key that says what each wrong answer points to.

**After the quiz.** Paste your class's answers from a spreadsheet. You get groups of students who share an idea, and something to ask each group out loud: a real situation where their own rule gives an answer they won't believe.

**With one student.** Type in what they wrote. If their idea is on the list, you see it. If it isn't, the tool searches thousands of small rules for the simplest one that explains their answers. Either way it picks the next question to ask, and says what each answer to it would mean.

Everything runs in the browser. There is no server and no account, and the site is served with a rule that stops the browser from sending anything anywhere.

## Why "Benny"

Benny was twelve when Stanley Erlwanger wrote about him in 1973. His teacher thought of him as one of her best math students. He believed that 2/10 is 1.2, because two and ten is twelve and then you put in a point. Enough of his answers were right that nobody asked.

Switch our list off, give the tool two of Benny's answers, and it works out his rule and predicts the other ten.

## How it works

The idea comes from software testing. Programmers check their tests by planting bugs on purpose and seeing which ones the tests miss. It's called mutation testing. Here the quiz is the test, and students' wrong ideas are the bugs.

| Software | Here | Code |
| --- | --- | --- |
| Mutants | 74 wrong ideas, each a small function from a question to the answer a student would write | [`rules/`](engine/src/rules) |
| Which mutants survive? | Which ideas get a perfect score | [`audit.ts`](engine/src/audit.ts) |
| Program repair | Change the fewest numbers so that every idea shows, and hide nothing that showed before | [`repair.ts`](engine/src/repair.ts) |
| Fault localization | Weigh every idea against a student's answers, leaving room for slips | [`infer.ts`](engine/src/infer.ts) |
| Program synthesis | Search for the shortest rule that explains answers nothing on the list explains | [`synth.ts`](engine/src/synth.ts) |
| Choosing the next test | Ask the question that best splits the ideas still possible | [`probe.ts`](engine/src/probe.ts) |

The rule search counts its own guesses. If you try ten thousand rules, one of them will fit two answers by luck, so a rule has to be short enough, or fit enough answers, to pay for the size of the search that found it.

There is no AI model in it. Every step is arithmetic you can check, and it gives the same answer every time.

## Does it work?

The [evidence page](https://the-benny-test.vercel.app/evidence) has the details, including where it fell short.

| What we asked | What we found |
| --- | --- |
| Do real students get credit for wrong ideas? | Yes. Before looking at any student's answers, we predicted that (−8) − (−5) would hide one. In a public dataset, 162 of the 290 explanations that showed it were marked right. |
| Do our rules match what students do? | On 19 other pairs of question and idea, the answer we had predicted was the one students chose most in 18. |
| Do official tests have blind spots? | England's last three national arithmetic tests each miss about one in five of the ideas that come up on them. Five or six changed or added questions are enough to show the rest. |
| Does fixing a quiz help? | With 1,722 simulated students on 100 random quizzes, the tool named the student's idea 68% of the time on the quiz as written, and 91% after the fix. |
| Does it blame students who only slipped? | Rarely: 1.9% of 1,000 simulated students who understand everything but slip on one question in ten. |
| Does it misread questions? | It would rather leave one out. We gave it 22,529 questions made with [DeepMind's question generator](https://github.com/google-deepmind/mathematics_dataset), most of them kinds it can't grade. It accepted 3,253, and got every one right. |
| What if the idea isn't on the list? | With its rule deleted, the search rebuilt 49 of the 74 ideas from three answers. |
| What about mistakes we hadn't prepared for? | For 27 of 51 examples collected by other researchers, one of our rules gives exactly the same wrong answer. By chance it would be 0.6%. |

Nobody has used it in a classroom yet. The evidence page says what that leaves open, and how we'd run a pilot to find out.

## Run it

You need Node 22 or newer.

```sh
npm install
npm run dev        # the site
npm test           # 786 tests, about 20 seconds
npm run research   # every simulated result on the evidence page, a few minutes
```

`engine/` has no dependencies and can be used on its own:

```ts
import { audit, diagnose, parse, readAnswer, repair } from './engine/src/index.ts';

const quiz = ['2²', '1/5 + 2/5', '10% of 60'].map((q) => parse(q));

audit(quiz).invisible.map((r) => r.rule.name);
// the ideas that would get a perfect score

repair(quiz).after.problems;
// the same quiz, with the fewest numbers changed
```

## What's where

- `engine/src` is the engine, `engine/test` its tests. `national.test.ts` checks our answers against England's official answer keys.
- `web/src` is the site.
- `research/` has the experiments. `PREREGISTRATION.md` says what we predicted before looking at any student's data, and the commit history shows the order. `LIBRARY.md` says where the wrong ideas come from and which ones we got wrong at first.

## What it can't do

- It reads number questions, simple equations, rectangles and averages. It can't read word problems, graphs or diagrams. If there is a single word in a question it doesn't know, it leaves the question out and says so, because a wrong guess would be worse.
- 74 ideas is a start. Decimal subtraction and signs on negative numbers are the biggest gaps we know of.
- It can be wrong about a student. That's why it gives you a question to ask before you act.

## Who we built on

- **Brown and Burton (1978)** turned students' subtraction mistakes into programs in BUGGY, and used them to judge how well a test tells mistakes apart. That is the root of this whole approach.
- **Erlwanger (1973)** listened to Benny.
- **MalruleLib** (Chen, Liu and Sonkar, 2026) has 101 mistakes as running code, for testing language models.
- **Prasad, Greenman, Nelson and Krishnamurthi (2024)** used mutation testing on ideas when teaching programming.
- **Craig Barton's** probing questions taught us what teachers already know about these mistakes.
- Data: **MAP** (Rittle-Johnson et al., 2025) and **MaE** (Otero, Druga and Lan, 2024). England's test papers contain material developed by the Standards and Testing Agency, under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/).

What we haven't seen anyone do is take a teacher's own quiz, across topics, show what it can't see, and make the smallest fix.

The code is under the [MIT License](LICENSE), and [NOTICE.md](NOTICE.md) lists what isn't ours.
