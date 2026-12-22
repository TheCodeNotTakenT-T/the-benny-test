import { useSyncExternalStore } from 'react';

const listeners = new Set<() => void>();
const tell = (): void => listeners.forEach((f) => f());
if (typeof window !== 'undefined') window.addEventListener('popstate', tell);

const subscribe = (f: () => void): (() => void) => {
  listeners.add(f);
  return () => listeners.delete(f);
};

export const usePath = (): string => useSyncExternalStore(subscribe, () => window.location.pathname);

export function go(to: string): void {
  if (to !== window.location.pathname + window.location.search + window.location.hash) window.history.pushState(null, '', to);
  tell();
  const id = window.location.hash.slice(1);
  if (id && !id.includes('=')) document.getElementById(id)?.scrollIntoView();
  else window.scrollTo(0, 0);
}
