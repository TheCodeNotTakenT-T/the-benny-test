import type { AnchorHTMLAttributes } from 'react';
import { go, usePath } from './route.ts';

/** A real link that doesn't reload the page. */
export function Link({ to, ...rest }: { to: string } & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const here = usePath() === to.split(/[?#]/)[0];
  return (
    <a
      {...rest}
      href={to}
      aria-current={here ? 'page' : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        go(to);
      }}
    />
  );
}
