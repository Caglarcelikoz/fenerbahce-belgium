import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic'; // do not cache a page for every mistyped address

// Every site address without a page of its own.
export default function UnknownPage() {
  notFound();
}
