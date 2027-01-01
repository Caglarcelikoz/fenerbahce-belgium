import Link from 'next/link';
import { mayI, payloadClient, requireBoardUser } from '@/portal/session';
import { clubNewsSilent, SILENT } from '@/portal/cms/club-source';
import { Top } from '@/portal/top';
import { dateText } from '@/shared/members/labels';
import { MATCHES_SILENT } from '@/shared/matches/labels';
import { ROLES } from '@/shared/roles/roles';
import { isSilent } from '@/shared/source-state';

// A plain start. FB-33 builds the real one.
export default async function StartPage() {
  const user = await requireBoardUser();
  const payload = await payloadClient();
  const [seesMembers, seesMatches] = [await mayI('members', 'view'), await mayI('tickets', 'view')];
  const [tasks, byHand] = await Promise.all([
    seesMembers || seesMatches ? payload.find({ collection: 'tasks', where: { done: { equals: false } }, sort: 'dueOn', limit: 20, depth: 0, user, overrideAccess: false }).then(({ docs }) => docs) : [],
    seesMembers ? payload.count({ collection: 'sent-messages', where: { status: { equals: 'by-hand' } }, user, overrideAccess: false }).then(({ totalDocs }) => totalDocs) : 0,
  ]);
  const silent = (await mayI('content', 'view')) && (await clubNewsSilent());
  const matchesSilent = seesMatches && isSilent(await payload.findGlobal({ slug: 'match-source', depth: 0 }), new Date());
  return (
    <>
      <Top current="/" />
      <main className="page">
        <h1>Merhaba {user.name}</h1>
        <div className="card">
          <p>Rolün: <b>{ROLES[user.role]}</b>. Yönetim paneli yapım aşamasında. Menüde açabildiğin bölümleri görürsün.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
        {silent && <p className="card text-sm">{SILENT} <a href="/cms/collections/club-news">Kulüp haberlerine bak</a></p>}
        {matchesSilent && <p className="card block text-sm">{MATCHES_SILENT} <Link href="/maclar">Maçlara bak</Link></p>}
        {(tasks.length > 0 || byHand > 0) && (
          <section className="card">
            <h2>Yapılacaklar</h2>
            <ul>
              {byHand > 0 && <li><Link className="inline-flex min-h-11 items-center font-semibold" href="/mesajlar?durum=by-hand">{byHand} mesaj WhatsApp ile gönderilmeyi bekliyor</Link></li>}
              {tasks.map((task) => (
                <li key={task.id} className="flex flex-wrap items-center justify-between gap-x-4 border-t border-line first:border-0">
                  <Link className="inline-flex min-h-11 items-center font-semibold" href={task.link}>{task.title}</Link>
                  <span className="text-sm text-muted">Son gün: {dateText(task.dueOn)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
