# How the list of wrong ideas was made

There are 74 rules in `engine/src/rules/`. Each one is a short function that takes a
question and returns what a student with that idea would write. This file says where the
rules come from, what we checked, and what we got wrong on the way.

## What a rule needs before it goes in

1. **A source.** Someone has to have seen students do it, or teach against it. The
   citation is in `engine/src/sources.ts`, with a note of how far we checked it.
2. **A reason it makes sense.** If we can't say why a sensible student would believe it,
   we probably have the rule wrong. This is the `origin` line, and it is ours, not the
   source's.
3. **A question that shows it.** `engine/src/examples.ts` has one for every rule, with the
   answer the student gives.
4. **A question that hides it**, if there is one. 56 rules have one. For the other 18
   we tried hundreds of questions, and the rule got every one wrong.

`engine/test/rules.test.ts` checks 3 and 4 for all 74.

## How far we checked the sources

| | Sources | What it means |
| --- | ---: | --- |
| Read | 44 | We read the passage that describes the mistake. |
| Abstract | 5 | We read the abstract only. |
| Via | 2 | We read about it in another source, which is named. |

73 of the 74 rules cite at least one source we read. The other one, *Leaves the zero out of
the middle*, rests on the abstract of a study of 75 fourth graders.

60 rules cite research. The other 14 cite teaching material, mostly Craig Barton's
probing questions, which print the mistakes teachers should expect.

## Rules we corrected

Writing a rule as code forces it to say exactly what happens on every question, and
several descriptions we started from turned out to be wrong or vague. These changed after
we checked them against the source or against real answers:

- **Writes the two numbers after the point.** 3/5 becomes 0.35. We first had 3.5, which is
  a different mistake.
- **Smaller numbers make bigger fractions.** This started as "a smaller bottom number means
  a bigger fraction", which is not wrong enough: it is true when the tops match.
- **Counts how many pieces are missing.** Students say 5/6 and 7/8 are *the same*. Our first
  version made them pick one.
- **Keeps a matching bottom when multiplying.** It only applies when the bottoms match.
- **Multiplies before using the power.** Only a number written in front of the power gets
  pulled in. 2 × 3² becomes 6², but 3² × 2 is safe.
- **Adds tops and adds bottoms.** On subtraction it takes tops from tops and bottoms from
  bottoms. Equal bottoms would leave a zero underneath, which no student writes, so the rule
  now stays quiet there.
- **Whole numbers beat decimals.** With no whole number in the list, the student falls back
  on comparing properly.
- **Counts up the decimal places** and **Lines up the last digits.** On some subtractions
  these gave negative answers. A student would notice, so the rules now stay quiet there. We
  saw this on 34.3 − 26.44 in a national paper, after the MaE check described in
  `PREREGISTRATION.md`. The check gives the same score with and without the change.

## Rules we added after the first version

- `frac-div-flips-then-divides`, `frac-of-other-part` and `frac-times-bottom` name three of
  the labels in the MAP paper. We added them after reading the label definitions and before
  looking at any student's answer.
- `whole-div-skip-zero`, `frac-mixed-swap` and `frac-mul-mixed-parts` were missing when we ran
  England's national papers through the tool. Long division and mixed numbers came up on
  every paper, and we had nothing to say about them.
- `dec-div-ignore-point`, `frac-to-dec-bottom`, `percent-change-stops-early` and
  `data-range-is-largest` filled gaps in kinds of question we could already read.

No rule was added or changed because of an example in the MaE collection.

## Rules we left out

- Anything we could only support with a memory of having seen it.
- Mistakes that are slips rather than ideas, such as misreading a digit. The tool treats
  those as slips, and says so.
- Mistakes about words, graphs and diagrams, because the parser can't read them.

## What this list isn't

It isn't complete, and it doesn't say how common each idea is. Studies count these things in
different ways, with different ages, in different countries. Where a study gives a number
that means something on its own, the rule repeats it in its `seen` line.
