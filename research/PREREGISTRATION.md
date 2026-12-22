# Predictions written before looking at the data

Dataset: MAP (Rittle-Johnson et al., 2025). 36,696 rows, 15 questions from real UK
students on the Eedi platform. Each row has the option the student chose, a written
explanation, and the misconception that trained raters saw in the explanation.

## What we had seen when this was written

- The wording of the 15 questions and their answer options.
- The names and definitions of the labels, from Table 1 of the paper.
- Not seen: any row's label, any student's explanation, any count.

The commit that adds this file contains the predictions and no results. Results come
in a later commit.

## The predictions

`research/out/map-predictions.json`, produced by `research/map-predict.ts`. Nine of the
fifteen questions are of a kind the engine can read. For each label on those
questions we name the matching library rule, and the engine works out which option a
student following that rule would choose. That gives 22 pairs: 20 where the wrong idea
should show as a wrong answer, and 2 where it should hide behind the right one.

**H1, the rules are faithful.** For each of the 20 visible pairs, the predicted option is
the one most often chosen by students given that label on that question.

**H2, blind spots are real.** For each of the 2 blind pairs, most students given that
label chose the *correct* answer:

- "Which number is the greatest: 6, 6.0001, 6.079, 6.2?" and *shorter decimals are bigger*
- "(−8) − (−5)" and *work without the signs, then put the minus back*

**H3, the engine knows where to look.** The share of right answers is higher in both
blind pairs than in every one of the 20 visible pairs.

**Exploratory, no prediction.** Across all 15 questions, how many explanations that show a
misconception come with a correct answer?

## What this can and can't show

- H1 is a weak test on its own. The raters' labels were written with these questions in
  mind, so a good match says our rules mean what the labels mean. It does not say the
  rules cover other questions.
- H2 and H3 are the ones that could embarrass us. Nothing in the label definitions says
  that a student holding the idea gets the question right.
- About 27% of the explanations are machine paraphrases of real ones, according to the
  paper, so rows are not independent students. We report counts as rows.
- Students chose from four options. A student whose rule gives an answer that isn't
  offered has to do something else.

---

# Part two: a held-out check, scored once

Dataset: MaE (Otero, Druga & Lan, 2024). 55 algebra misconceptions, four worked examples
each, 220 in all, collected by other people from other papers.

## What we had seen when this was written

- The paper, the field names, and the descriptions of roughly the first 23 misconceptions.
- Not seen: any question, any wrong answer, any count.
- The library was finished first (74 rules). No rule was added or changed after scoring.

## What we measure

For each example, `research/mae-score.ts` tries to read the question with the same parser
teachers use, unchanged. We expect most to fail: many are word problems, graphs or
diagrams, which this tool doesn't claim to read.

1. **Reach.** How many of the 220 can be read and marked, with a wrong answer we can read?
2. **Library.** Of those, how often does at least one documented rule give exactly the
   wrong answer in the dataset?
3. **Chance.** The same count when each question is paired with the wrong answers from the
   other readable questions. If the library matched anything put in front of it, this
   would be high too.
4. **Either.** How often the library or the rule search accounts for at least two examples
   of one misconception, taking that misconception's readable examples together.

No target is set. The first run is the one we report, whatever it says.

### What happened on the first run

It scored nothing at all: 70 questions read, 0 usable. The dataset records wrong answers
as a line of working ("a/b × c = d/e"), and the scorer expected a bare answer. We looked
at the shape of that field with every digit and letter masked, changed the scorer to take
whatever follows the last equals sign, and ran it again. The engine, the parser and the
library were not touched. The second run is the one reported.

### What changed after that run

The text above is as it was written. "No rule was added or changed after scoring" stopped
being true, so here is what moved:

- **The rule search now pays for every rule it tries** (commit `33bc859`). This one did come
  from looking at the run: the search had announced a two-part rule, picked from thousands,
  on the strength of two answers. The change makes it more cautious, and costs it one set.
- **Two decimal rules now give no answer when theirs would be below zero.** That came from
  34.3 − 26.44 in a national test paper, not from MaE.
- **Names, wording and sources were corrected.** No rule was added, and none was changed
  because of a miss in MaE.

Scoring again with the final code gives the same 27 of 51 examples and the same 16 of
2,538 by chance. It explains 10 of the 16 sets instead of 11. `out/mae-results.json` holds
the original run, and that is what the site shows. The MAP predictions come out identical.
