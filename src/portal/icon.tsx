const PATHS = { down: 'm5 7.5 5 5 5-5', close: 'm6 6 8 8m0-8-8 8', check: 'm4.5 10.5 3.5 3.5 7.5-8', search: 'm17 17-4-4m1.5-4a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0Z' };

export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="size-5 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>
);
