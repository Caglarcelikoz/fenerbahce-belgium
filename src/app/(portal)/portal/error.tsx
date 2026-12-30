'use client';

import { Door } from '@/portal/door';

export default function PortalError({ reset }: { reset: () => void }) {
  return (
    <Door title="Bir şeyler ters gitti" intro="İşlem tamamlanamadı. Birazdan tekrar dene.">
      <button onClick={reset}>Tekrar dene</button>
    </Door>
  );
}
