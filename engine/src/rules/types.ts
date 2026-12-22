import type { Answer, Problem } from '../problem.ts';
import { NotExact } from '../rational.ts';
import type { SourceId } from '../sources.ts';

export type Topic =
  | 'whole'
  | 'decimals'
  | 'fractions'
  | 'negatives'
  | 'order'
  | 'powers'
  | 'percent'
  | 'algebra'
  | 'shape'
  | 'data';

export const TOPICS: Record<Topic, string> = {
  whole: 'Whole numbers',
  decimals: 'Decimals',
  fractions: 'Fractions',
  negatives: 'Negative numbers',
  order: 'Order of operations',
  powers: 'Powers',
  percent: 'Percentages',
  algebra: 'Equations and algebra',
  shape: 'Area and perimeter',
  data: 'Averages',
};

export interface Rule {
  readonly id: string;
  readonly topic: Topic;
  /** Short name used on answer sheets. */
  readonly name: string;
  /** The rule as the student would say it. */
  readonly voice: string;
  /** Where it comes from. Every rule here was a good idea somewhere. */
  readonly origin: string;
  readonly sources: readonly SourceId[];
  /** Something a study actually observed, in our words. */
  readonly seen?: string;
  /**
   * What a student following this rule writes. `null` means the rule has
   * nothing to say about this question. Returning the right answer is not the
   * same thing: that is a blind spot.
   */
  readonly answer: (p: Problem) => Answer | null;
}

/** Runs a rule, treating "no exact answer" as silence. */
export function run(rule: Rule, p: Problem): Answer | null {
  try {
    return rule.answer(p);
  } catch (e) {
    if (e instanceof NotExact) return null;
    throw e;
  }
}
