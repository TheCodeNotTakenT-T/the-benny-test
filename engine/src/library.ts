import { algebraRules, dataRules, shapeRules } from './rules/algebra.ts';
import { decimalRules } from './rules/decimals.ts';
import { fractionRules } from './rules/fractions.ts';
import { negativeRules, orderRules, percentRules, powerRules } from './rules/numbers.ts';
import type { Rule } from './rules/types.ts';
import { whole } from './rules/whole.ts';

/** Every misconception the tool knows how to act out. */
export const LIBRARY: readonly Rule[] = [
  ...whole,
  ...decimalRules,
  ...fractionRules,
  ...negativeRules,
  ...orderRules,
  ...powerRules,
  ...percentRules,
  ...algebraRules,
  ...shapeRules,
  ...dataRules,
];

const byId = new Map(LIBRARY.map((r) => [r.id, r]));

export function rule(id: string): Rule {
  const r = byId.get(id);
  if (!r) throw new Error(`No rule called ${id}`);
  return r;
}
