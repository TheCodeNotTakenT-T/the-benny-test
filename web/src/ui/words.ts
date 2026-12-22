/** Small helpers for putting numbers and lists into sentences. */
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export const inWords = (n: number): string => WORDS[n] ?? String(n);
export const Cap = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);
/** "one question", "3 questions" */
export const count = (n: number, thing: string): string => `${Cap(inWords(n))} ${thing}${n === 1 ? '' : 's'}`;
export const list = (xs: readonly string[]): string => (xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
/** For using a rule's name inside a sentence. */
export const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0]!.toLowerCase() + s.slice(1) : s);
/** Hyphens standing in for minus signs become real ones. */
export const minus = (s: string): string => s.replace(/(^|[\s(])-(?=[\d.])/g, '$1−').replace(/(\d) - (?=\d)/g, '$1 − ');
