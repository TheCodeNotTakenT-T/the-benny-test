/** Splits a line of plain-text math into the pieces a textbook would set. */
export type Token =
  | { readonly k: 'frac'; readonly whole?: string; readonly top: string; readonly bottom: string }
  | { readonly k: 'power'; readonly s: string }
  | { readonly k: 'num'; readonly s: string }
  | { readonly k: 'blank' }
  | { readonly k: 'text'; readonly s: string };

const SUPS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const PIECES = /(\d+) (\d+)\/(\d+)|(-?\d+|□)\/(\d+)|([⁰¹²³⁴⁵⁶⁷⁸⁹]+)|(\d*\.\d+|\d+)|(□)/g;

export function tokens(line: string): Token[] {
  const out: Token[] = [];
  let at = 0;
  const text = (s: string): void => {
    if (s) out.push({ k: 'text', s: s.replace(/-/g, '−') });
  };
  for (const m of line.matchAll(PIECES)) {
    text(line.slice(at, m.index));
    at = m.index + m[0].length;
    if (m[1]) out.push({ k: 'frac', whole: m[1], top: m[2]!, bottom: m[3]! });
    else if (m[4]) out.push({ k: 'frac', top: m[4].replace('-', '−'), bottom: m[5]! });
    else if (m[6]) out.push({ k: 'power', s: [...m[6]].map((c) => SUPS.indexOf(c)).join('') });
    else if (m[7]) out.push({ k: 'num', s: m[7] });
    else out.push({ k: 'blank' });
  }
  text(line.slice(at));
  return out;
}

const numbers = (t: Token): string[] => (t.k === 'frac' ? [t.whole ?? '', t.top, t.bottom] : t.k === 'num' || t.k === 'power' ? [t.s] : []);

/**
 * Which numbers differ between two versions of a question: one list per token,
 * lined up with the token's own numbers. When the shapes don't match, all of them.
 */
export function changed(line: string, was: string): boolean[][] {
  const [now, before] = [tokens(line), tokens(was)];
  const alike = now.length === before.length && now.every((t, i) => t.k === before[i]!.k);
  return now.map((t, i) => numbers(t).map((n, j) => !alike || numbers(before[i]!)[j] !== n));
}

/** What a screen reader should say. */
export const spoken = (line: string): string => line.replace(/-/g, '−').replace(/□/g, 'blank');
