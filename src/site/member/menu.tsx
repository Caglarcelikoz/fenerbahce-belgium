'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function MemberMenu({ label, items }: { label: string; items: [href: string, text: string][] }) {
  const path = usePathname();
  return (
    <nav className="flex flex-wrap gap-x-6" aria-label={label}>
      {items.map(([href, text]) => <Link key={href} className="inline-flex min-h-11 items-center border-b-4 border-transparent font-semibold no-underline hover:border-navy aria-[current=page]:border-yellow" href={href} prefetch={false} aria-current={path === href ? 'page' : undefined}>{text}</Link>)}
    </nav>
  );
}
