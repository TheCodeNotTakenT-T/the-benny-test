/**
 * Numbers as they are written on the page.
 *
 * Most wrong ideas are ideas about notation, not about quantity. "0.30 is
 * bigger than 0.3" is a sentence about how many digits there are. So a literal
 * keeps its written form, and only turns into a value when asked.
 */
import { type Q, add, q } from './rational.ts';

export type Lit =
  | { readonly k: 'int'; readonly v: number }
  | { readonly k: 'dec'; readonly neg: boolean; readonly whole: string; readonly frac: string }
  | { readonly k: 'frac'; readonly n: number; readonly d: number }
  | { readonly k: 'mixed'; readonly w: number; readonly n: number; readonly d: number };

export const int = (v: number): Lit => ({ k: 'int', v });
export const frac = (n: number, d: number): Lit => ({ k: 'frac', n, d });
export const mixed = (w: number, n: number, d: number): Lit => ({ k: 'mixed', w, n, d });

export function dec(text: string): Lit {
  const m = /^(-?)(\d*)\.(\d+)$/.exec(text);
  if (!m) throw new Error(`not a decimal: ${text}`);
  return { k: 'dec', neg: m[1] === '-', whole: m[2] || '0', frac: m[3]! };
}

export function value(l: Lit): Q {
  switch (l.k) {
    case 'int':
      return q(l.v);
    case 'dec': {
      const v = q(Number(l.whole + l.frac), 10 ** l.frac.length);
      return l.neg ? q(-v.n, v.d) : v;
    }
    case 'frac':
      return q(l.n, l.d);
    case 'mixed':
      return add(q(l.w), q(l.n, l.d));
  }
}

const group = (v: number): string => {
  const s = String(Math.abs(v));
  const g = s.length > 4 ? s.replace(/\B(?=(\d{3})+$)/g, ',') : s;
  return v < 0 ? `-${g}` : g;
};

export function show(l: Lit): string {
  switch (l.k) {
    case 'int':
      return group(l.v);
    case 'dec':
      return `${l.neg ? '-' : ''}${l.whole}.${l.frac}`;
    case 'frac':
      return `${l.n}/${l.d}`;
    case 'mixed':
      return `${l.w} ${l.n}/${l.d}`;
  }
}

/** Reads one number. Returns null rather than guessing, or if the number is too long to hold exactly. */
export function parseLit(raw: string): Lit | null {
  const l = readLit(raw);
  try {
    return l && value(l) && l;
  } catch {
    return null;
  }
}

function readLit(raw: string): Lit | null {
  const s = raw.trim().replace(/[−–]/g, '-');
  let m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[3]) === 0 ? null : mixed(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(-?\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[2]) === 0 ? null : frac(Number(m[1]), Number(m[2]));
  if (/^-?\d{1,3}(,\d{3})+$/.test(s) || /^-?\d+$/.test(s)) {
    const v = Number(s.replace(/,/g, ''));
    return Number.isSafeInteger(v) ? int(v || 0) : null;
  }
  const plain = s.replace(/(\d),(?=\d{3})/g, '$1');
  if (/^-?\d*\.\d+$/.test(plain) && plain.length < 14) return dec(plain);
  return null;
}

/** Digits as a whole number, the way a child who ignores the point reads them. */
export const digitsOf = (l: Lit): number =>
  l.k === 'int' ? Math.abs(l.v) : l.k === 'dec' ? Number(l.whole + l.frac) : NaN;

/** How many digits are written after the decimal point. */
export const placesOf = (l: Lit): number => (l.k === 'dec' ? l.frac.length : 0);

export const isWhole = (l: Lit): l is Extract<Lit, { k: 'int' }> => l.k === 'int';
export const isDecimalish = (l: Lit): boolean => l.k === 'dec' || l.k === 'int';

/** Any literal as one (possibly top-heavy) fraction, for rules about tops and bottoms. */
export function asFrac(l: Lit): { n: number; d: number } | null {
  switch (l.k) {
    case 'int':
      return { n: l.v, d: 1 };
    case 'frac':
      return { n: l.n, d: l.d };
    case 'mixed':
      return { n: l.w * l.d + l.n, d: l.d };
    case 'dec':
      return null;
  }
}
