'use client';

import { usePathname } from 'next/navigation';

/** Works without script too. Closes when another page opens, and with Escape. */
export function MobileMenu({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <details
      key={usePathname()}
      className="lg:hidden"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}
    >
      <summary className="grid size-11 cursor-pointer list-none place-items-center [&::-webkit-details-marker]:hidden" aria-label={label}>
        <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
      </summary>
      <div className="absolute inset-x-0 top-full z-5 grid border-t border-white/20 bg-navy px-side pt-2 pb-4.5 *:min-h-12.5 *:border-b *:border-white/12 *:text-lg">{children}</div>
    </details>
  );
}
