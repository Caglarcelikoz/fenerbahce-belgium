import Link from 'next/link';
import { MatchForm } from '@/portal/matches/form';
import { requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { US } from '@/shared/matches/labels';

export const metadata = { title: 'Elle maç ekle' };

export default async function NewMatchPage() {
  await requireLevel('tickets', 'edit');
  return (
    <>
      <Top current="/maclar" />
      <main className="page">
        <p className="links"><Link href="/maclar">← Maçlar</Link></p>
        <div>
          <h1>Elle maç ekle</h1>
          <p className="text-sm text-muted">Otomatik gelmeyen maçlar için: Türkiye Kupası, basketbol, voleybol ve diğer branşlar.</p>
        </div>
        <section className="card"><MatchForm first={{ day: '', time: '', home: US, away: '', competition: '', venue: '', state: 'scheduled', homeScore: '', awayScore: '' }} /></section>
      </main>
    </>
  );
}
