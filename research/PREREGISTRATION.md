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
