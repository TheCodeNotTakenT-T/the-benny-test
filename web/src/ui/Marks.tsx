/** Pen marks. `hidden` is a tick on an answer that is right for the wrong reason. */
export function Tick({ hidden = false, draw = false }: { hidden?: boolean; draw?: boolean }) {
  return (
    <svg className={`tick${hidden ? ' tick-hidden' : ''}${draw ? ' draw' : ''}`} viewBox="0 0 24 24" role="img" aria-label={hidden ? 'right answer, wrong idea' : 'right'}>
      <path d="M3.5 13.2c2 1.6 3.6 3.6 4.9 6.1C11 12.600 14.900 7.400 20.600 3.400" pathLength={1} />
    </svg>
  );
}

export function Cross({ draw = false }: { draw?: boolean }) {
  return (
    <svg className={`cross${draw ? ' draw' : ''}`} viewBox="0 0 24 24" role="img" aria-label="wrong">
      <path d="M4.600 4.200C9 9 14 14.300 19.700 19.800" pathLength={1} />
      <path d="M19 4.600C14.300 9.300 9.400 14.200 4.300 19.300" pathLength={1} />
    </svg>
  );
}

/** The B on an answer sheet. */
export function Logo() {
  return (
    <svg className="logo" viewBox="0 0 40 28" aria-hidden="true">
      <rect x="1.5" y="1.500" width="37" height="25" rx="12.500" />
      <path d="M15.500 7.200h5.300c2.400 0 3.900 1.200 3.900 3.200 0 1.500-.8 2.500-2.200 2.900 1.800.3 2.900 1.500 2.900 3.400 0 2.500-1.800 4.100-4.700 4.100h-5.200zm2.800 5.300h2.100c1.100 0 1.700-.5 1.700-1.500s-.6-1.500-1.700-1.500h-2.100zm0 6h2.300c1.200 0 1.900-.6 1.900-1.700s-.7-1.700-1.900-1.700h-2.300z" />
    </svg>
  );
}
