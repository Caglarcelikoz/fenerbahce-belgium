const Icon = () => (
  <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="mt-px flex-none"><circle cx="10" cy="10" r="8" /><path d="M10 6v4.5M10 13.8v.1" /></svg>
);

/** What is wrong with one field, right below it. */
export const Problem = ({ id, children }: { id?: string; children: string }) => <p id={id} className="flex gap-1.5 text-sm font-semibold text-red"><Icon />{children}</p>;

/** What is wrong with the whole form. */
export const Failure = ({ children }: { children?: string }) => <span className="flex gap-2 rounded-lg border-2 border-red bg-red-pale px-3.5 py-3 font-semibold text-red"><Icon />{children}</span>;
