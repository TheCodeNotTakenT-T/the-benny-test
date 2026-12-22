/**
 * Exact fractions. A quiz marker that rounds is a quiz marker that lies, so
 * every answer in the engine is compared as a ratio of whole numbers.
 */
export interface Q {
  readonly n: number;
  readonly d: number;
}

/** Thrown when a rule asks for something with no exact answer (÷0, overflow). */
export class NotExact extends Error {}

export function gcd(a: number, b: number): number {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export const lcm = (a: number, b: number): number => (a && b ? Math.abs(a * b) / gcd(a, b) : 0);

export function q(n: number, d = 1): Q {
  if (d === 0) throw new NotExact('division by zero');
  if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d)) throw new NotExact('not a safe whole number');
  if (d < 0) {
    n = -n;
    d = -d;
  }
  const g = gcd(n, d) || 1;
  // `|| 0` turns -0 into 0 so that keys and equality behave.
  return { n: n / g || 0, d: d / g };
}

export const ZERO = q(0);
export const ONE = q(1);

export const add = (a: Q, b: Q): Q => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Q, b: Q): Q => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Q, b: Q): Q => q(a.n * b.n, a.d * b.d);
export const div = (a: Q, b: Q): Q => q(a.n * b.d, a.d * b.n);
export const neg = (a: Q): Q => q(-a.n, a.d);
export const abs = (a: Q): Q => q(Math.abs(a.n), a.d);
export const cmp = (a: Q, b: Q): number => Math.sign(a.n * b.d - b.n * a.d);
export const eq = (a: Q, b: Q): boolean => a.n === b.n && a.d === b.d;
export const toNumber = (a: Q): number => a.n / a.d;
export const isInt = (a: Q): boolean => a.d === 1;

export function pow(a: Q, k: number): Q {
  if (!Number.isInteger(k) || k < 0 || k > 12) throw new NotExact('exponent out of range');
  let r = ONE;
  for (let i = 0; i < k; i++) r = mul(r, a);
  return r;
}

/** Number of decimal places needed to write `a` exactly, or null if it never ends. */
export function decimalPlaces(a: Q): number | null {
  let d = a.d;
  let twos = 0;
  let fives = 0;
  while (d % 2 === 0) {
    d /= 2;
    twos++;
  }
  while (d % 5 === 0) {
    d /= 5;
    fives++;
  }
  return d === 1 ? Math.max(twos, fives) : null;
}

/** Writes `digits` with the point `places` from the right: (7, 2) becomes "0.07". */
export function placePoint(digits: number, places: number): string {
  const sign = digits < 0 ? '-' : '';
  const s = String(Math.abs(digits));
  if (places <= 0) return sign + s;
  const padded = s.padStart(places + 1, '0');
  return `${sign}${padded.slice(0, -places)}.${padded.slice(-places)}`;
}

/** Shortest exact way to write a value: 12, 0.35 or 11/15. */
export function showQ(a: Q): string {
  if (a.d === 1) return String(a.n);
  const p = decimalPlaces(a);
  if (p !== null && p <= 4) return placePoint(Math.round((a.n * 10 ** p) / a.d), p);
  return `${a.n}/${a.d}`;
}
