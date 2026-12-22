/**
 * For every rule: a question that shows it, what the student writes, and a
 * question where it hides behind a right answer. No `hides` means the rule
 * can't get any ordinary question of its kind right.
 *
 * Checked by engine/test/rules.test.ts, and shown in the field guide.
 */
export interface Example {
  readonly shows: string;
  readonly gives: string;
  readonly hides?: string;
}

export const EXAMPLES: Record<string, Example> = {
  'whole-add-no-carry': { shows: '47 + 38', gives: '715', hides: '43 + 25' },
  'whole-add-drop-carry': { shows: '47 + 38', gives: '75', hides: '43 + 25' },
  'whole-sub-smaller-from-larger': { shows: '53 - 27', gives: '34', hides: '58 - 27' },
  'whole-sub-borrow-keep': { shows: '53 - 27', gives: '36', hides: '58 - 27' },
  'whole-sub-zero-minus': { shows: '50 - 27', gives: '37', hides: '52 - 27' },
  'whole-sub-across-zero': { shows: '304 - 127', gives: '277', hides: '354 - 127' },
  'whole-mul-matching-columns': { shows: '23 × 14', gives: '212', hides: '20 × 30' },
  'whole-mul-no-shift': { shows: '23 × 14', gives: '115' },

  'dec-longer-larger': { shows: 'Which is largest: 0.45, 0.6?', gives: '0.45', hides: 'Which is largest: 0.65, 0.4?' },
  'dec-digits-as-whole': { shows: 'Which is largest: 0.12, 0.8?', gives: '0.12', hides: 'Which is largest: 0.3, 0.7?' },
  'dec-shorter-larger': { shows: 'Which is largest: 0.45, 0.3?', gives: '0.3', hides: 'Which is largest: 0.6, 0.45?' },
  'dec-whole-beats': { shows: 'Which is largest: 6, 6.2?', gives: '6', hides: 'Which is largest: 7, 6.2?' },
  'dec-split-at-point': { shows: '0.5 + 0.7', gives: '0.12', hides: '0.5 + 0.2' },
  'dec-count-places': { shows: '0.3 + 0.4', gives: '0.07', hides: '0.3 × 0.4' },
  'dec-right-align': { shows: '6 + 0.32', gives: '0.38', hides: '0.46 + 0.32' },
  'dec-mul-line-up': { shows: '0.6 × 0.7', gives: '4.2', hides: '6 × 0.7' },
  'dec-mul-after-point': { shows: '3 × 0.6', gives: '0.18', hides: '4 × 0.2' },
  'dec-times-ten-add-zero': { shows: '3.4 × 10', gives: '3.40', hides: '34 × 10' },
  'dec-div-ignore-point': { shows: '6 ÷ 0.3', gives: '2', hides: '0.6 ÷ 0.3' },

  'frac-bigger-bottom': { shows: 'Which is largest: 1/8, 1/4?', gives: '1/8', hides: 'Which is largest: 1/2, 3/4?' },
  'frac-bigger-top': { shows: 'Which is largest: 5/9, 3/4?', gives: '5/9', hides: 'Which is largest: 3/7, 5/7?' },
  'frac-smaller-numbers': { shows: 'Which is largest: 1/3, 7/8?', gives: '1/3', hides: 'Which is largest: 1/3, 1/8?' },
  'frac-gap': { shows: 'Which is largest: 5/6, 7/8?', gives: 'the same', hides: 'Which is largest: 3/4, 5/8?' },
  'frac-add-across': { shows: '1/2 + 1/3', gives: '2/5', hides: '4/6 - 3/9' },
  'frac-common-bottom-only': { shows: '1/3 + 2/5', gives: '3/15', hides: '1/5 + 2/5' },
  'frac-convert-then-add-both': { shows: '1/3 + 2/5', gives: '11/30' },
  'frac-mul-keep-bottom': { shows: '3/5 × 4/5', gives: '12/5', hides: '3/5 × 2/3' },
  'frac-times-both': { shows: '2/3 × 5', gives: '10/15' },
  'frac-times-bottom': { shows: '2/3 × 5', gives: '2/15' },
  'frac-div-multiplies': { shows: '1/2 ÷ 6', gives: '6/2' },
  'frac-div-flips-first': { shows: '1/2 ÷ 6', gives: '12', hides: '2/3 ÷ 4/6' },
  'frac-div-flips-then-divides': { shows: '1/2 ÷ 6', gives: '2/6' },
  'frac-of-stops-at-one': { shows: '3/5 of 120', gives: '24', hides: '1/5 of 120' },
  'frac-of-other-part': { shows: '3/5 of 120', gives: '48', hides: '1/2 of 120' },
  'frac-equiv-additive': { shows: '□/10 = 9/15', gives: '4', hides: '□/10 = 5/5' },
  'frac-equiv-copy': { shows: '□/10 = 9/15', gives: '9' },
  'frac-to-dec-side-by-side': { shows: 'Write 3/5 as a decimal', gives: '0.35' },
  'frac-to-dec-top-only': { shows: 'Write 9/100 as a decimal', gives: '0.9', hides: 'Write 3/10 as a decimal' },
  'frac-to-dec-bottom': { shows: 'Write 1/5 as a decimal', gives: '0.5', hides: 'Write 1/10 as a decimal' },
  'frac-mixed-swap': { shows: '4 1/5 - 1 3/5', gives: '3 2/5', hides: '4 3/5 - 1 1/5' },
  'frac-mul-mixed-parts': { shows: '2 1/2 × 3 1/2', gives: '6 1/4' },
  'whole-div-skip-zero': { shows: '612 ÷ 6', gives: '12', hides: '846 ÷ 6' },
  'frac-to-dec-benny': { shows: 'Write 2/10 as a decimal', gives: '1.2', hides: 'Write 9/6 as a decimal' },
  'frac-cancel-digits': { shows: 'Simplify 13/39', gives: '1/9', hides: 'Simplify 16/64' },

  'neg-two-make-positive': { shows: '-3 + (-5)', gives: '8', hides: '-3 × (-5)' },
  'neg-sign-later': { shows: '-8 + 5', gives: '-13', hides: '-3 + (-5)' },
  'neg-swap-to-fit': { shows: '3 - 8', gives: '5' },
  'neg-ignore-sign-compare': { shows: 'Which is largest: -7, -3?', gives: '-7', hides: 'Which is largest: -3, 7?' },

  'order-left-to-right': { shows: '2 + 3 × 4', gives: '20', hides: '3 × 4 + 2' },
  'order-add-before-subtract': { shows: '10 - 3 + 2', gives: '5', hides: '10 + 3 - 2' },
  'order-multiply-before-divide': { shows: '12 ÷ 2 × 3', gives: '2', hides: '12 × 3 ÷ 2' },
  'order-ignore-brackets': { shows: '2 × (3 + 4)', gives: '10', hides: '2 + (3 × 4)' },
  'order-times-before-power': { shows: '2 × 3²', gives: '36', hides: '3² × 2' },

  'power-as-times': { shows: '3²', gives: '6', hides: '2²' },
  'power-swapped': { shows: '2³', gives: '9', hides: '2⁴' },

  'percent-means-divide': { shows: '20% of 60', gives: '3', hides: '10% of 60' },
  'percent-sign-ignored': { shows: '20% of 50', gives: '20', hides: '20% of 100' },
  'percent-change-as-amount': { shows: 'Decrease 50 by 20%', gives: '30', hides: 'Decrease 100 by 20%' },
  'percent-change-stops-early': { shows: 'Increase 80 by 30%', gives: '24', hides: 'Decrease 80 by 50%' },

  'equals-means-answer': { shows: '8 + 4 = □ + 5', gives: '12' },
  'equals-add-everything': { shows: '8 + 4 = □ + 5', gives: '17' },
  'solve-same-operation': { shows: 'Solve x + 3 = 10', gives: '13' },
  'solve-always-subtract': { shows: 'Solve 2y = 24', gives: '22', hides: 'Solve 2x = 4' },
  'solve-letter-as-digit': { shows: 'Solve 2y = 24', gives: '4' },
  'solve-divide-one-side-first': { shows: 'Solve 2x + 6 = 20', gives: '4' },
  'algebra-squares-each-part': { shows: 'Expand (x + 3)²', gives: 'x² + 9' },
  'algebra-multiplies-first-only': { shows: 'Expand 2(x + 5)', gives: '2x + 5' },
  'algebra-joins-unlike': { shows: 'Simplify 3x + 4', gives: '7x', hides: 'Simplify 3x + 2x' },

  'shape-mixes-area-perimeter': { shows: 'Area of a 3 by 5 rectangle', gives: '16', hides: 'Area of a 3 by 6 rectangle' },
  'shape-adds-two-sides': { shows: 'Perimeter of a 5 by 3 rectangle', gives: '8' },

  'data-median-unsorted': { shows: 'Find the median of 7, 2, 9, 3, 5', gives: '9', hides: 'Find the median of 2, 3, 5, 7, 9' },
  'data-mixes-mean-median': { shows: 'Find the mean of 1, 2, 9', gives: '2', hides: 'Find the mean of 2, 4, 6' },
  'data-range-end-minus-start': { shows: 'Find the range of 4, 9, 1, 6', gives: '2', hides: 'Find the range of 1, 4, 6, 9' },
  'data-range-is-largest': { shows: 'Find the range of 2, 5, 9', gives: '9', hides: 'Find the range of 0, 3, 7' },
};
