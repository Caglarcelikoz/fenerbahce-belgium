'use client';

import { usePathname } from 'next/navigation';

/** Works without script too. Closes when another page opens, and with Escape. */
export function MobileMenu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details
      key={usePathname()}
      className="mobile"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}
    >
      <summary aria-label={label}>
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
      </summary>
      <div>{children}</div>
    </details>
  );
}
