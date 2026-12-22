// @vitest-environment happy-dom
import { act, createElement, type ComponentType } from 'react';
import { type Root, createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Classroom } from '../src/pages/Classroom.tsx';
import { Evidence } from '../src/pages/Evidence.tsx';
import { Home } from '../src/pages/Home.tsx';
import { Ideas } from '../src/pages/Ideas.tsx';
import { Quiz } from '../src/pages/Quiz.tsx';
import { Student } from '../src/pages/Student.tsx';
import { Oops } from '../src/ui/Oops.tsx';

/**
 * Uses the pages the way a visitor does. The first version of "Your student"
 * went blank when you clicked it, and only clicking it could have told us.
 */
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root;
let box: HTMLElement;

beforeEach(() => {
  window.history.replaceState(null, '', '/');
  window.print = vi.fn();
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(() => { act(() => root.unmount()); box.remove(); });

const open = (page: ComponentType): void => act(() => root.render(createElement(page)));
const settle = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 30)); });
const controls = (): HTMLElement[] => [...box.querySelectorAll<HTMLElement>('button, summary, input[type=checkbox], .sheet tbody tr')];
const button = (text: string): HTMLElement => [...box.querySelectorAll<HTMLElement>('button')].find((b) => b.textContent!.includes(text))!;
const type = (el: Element, value: string): void => act(() => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

describe('every page', () => {
  it.each(Object.entries({ Home, Quiz, Student, Classroom, Ideas, Evidence }))('%s survives a click on everything', async (_, page) => {
    open(page);
    await settle();
    const count = controls().length;
    for (let i = 0; i < count; i++) {
      const el = controls()[i];
      if (el) act(() => el.click());
      expect(box.querySelector('h1'), `after control ${i}: ${el?.textContent}`).not.toBeNull();
    }
    await settle();
    expect(box.querySelector('h1')).not.toBeNull();
  });
});

describe('the main jobs', () => {
  it('fixes the sample quiz and says so', () => {
    open(Home);
    expect(box.textContent).toContain('16 of 20 wrong ideas get a perfect score on this quiz.');
    act(() => button('Fix the quiz').click());
    expect(box.textContent).toContain('Now all 20 of them get something wrong.');
    expect(box.querySelectorAll('.bubble-now').length).toBeGreaterThanOrEqual(16);
  });
  it('checks a quiz someone pastes, and says what it left out', () => {
    open(Quiz);
    act(() => button('Paste your own').click());
    type(box.querySelector('textarea')!, '2^2\nDraw a triangle\n43 + 25');
    expect(box.textContent).toContain('Draw a triangle');
    expect(box.querySelectorAll('.key tbody tr')).toHaveLength(2);
  });
  it('works out Benny’s rule from two answers typed in by hand, with the list off', () => {
    open(Student);
    act(() => button('Your student').click());
    act(() => box.querySelector<HTMLElement>('.switch input')!.click());
    const [q, a] = ['.answers-q', '.answers-a'].map((s) => [...box.querySelectorAll(s)]) as [Element[], Element[]];
    [['2/10 as a decimal', '1.2'], ['5/10 as a decimal', '1.5']].forEach(([ask, wrote], i) => { type(q[i]!, ask!); type(a[i]!, wrote!); });
    expect(box.querySelector('.finding h2')!.textContent).toBe('Adds the two numbers, then puts the point after the first digit.');
  });
  it('groups the made-up class', async () => {
    open(Classroom);
    act(() => button('Same class, fixed quiz').click());
    await vi.waitFor(async () => { await settle(); expect(box.textContent).toContain('Seven conversations to have, with 20 of your 24 students.'); }, 20_000);
    expect(box.querySelectorAll('.group-ask')).toHaveLength(7);
  });
  it('says so when a page breaks, and lets you start again', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    let broken = true;
    const Page = (): string => { if (broken) throw new Error('oh no'); return 'fine now'; };
    act(() => root.render(createElement(Oops, null, createElement(Page))));
    expect(box.textContent).toContain('This page broke');
    broken = false;
    act(() => button('Start the page again').click());
    expect(box.textContent).toBe('fine now');
    quiet.mockRestore();
  });
});
