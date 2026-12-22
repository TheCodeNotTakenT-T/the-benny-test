import ks2 from '../../research/data/ks2.json';

/** The sample quiz. Its numbers were picked by us to be as unhelpful as possible. */
export const DEMO: readonly string[] = [
  '58 - 27',
  '43 + 25',
  '0.5 + 0.2',
  '4 × 0.2',
  '1/5 + 2/5',
  '3/5 × 2/3',
  '10% of 60',
  '2²',
  '3 × 4 + 2',
  'Area of a 3 by 6 rectangle',
];

/** Paper 1 (arithmetic) of England's key stage 2 test, newest first. */
export const NATIONAL: readonly { year: string; url: string; questions: readonly string[] }[] = Object.entries(ks2.papers)
  .map(([year, { url, rows }]) => ({ year, url, questions: rows.map(([q]) => q!) }))
  .reverse();
export const NATIONAL_CREDIT = { text: ks2.attribution, licence: ks2.licence };
