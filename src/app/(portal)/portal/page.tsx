import Link from 'next/link';
import { mayI, payloadClient, requireBoardUser } from '@/portal/session';
import { Top } from '@/portal/top';
import { dateText } from '@/shared/members/labels';
import { ROLES } from '@/shared/roles/roles';

// A plain start. FB-33 builds the real one.
export default async function StartPage() {
  const user = await requireBoardUser();
  const payload = await payloadClient();
  const [tasks, byHand] = (await mayI('members', 'view'))
    ? await Promise.all([
        payload.find({ collection: 'tasks', where: { done: { equals: false } }, sort: 'dueOn', limit: 20, depth: 0, user, overrideAccess: false }).then(({ docs }) => docs),
        payload.count({ collection: 'sent-messages', where: { status: { equals: 'by-hand' } }, user, overrideAccess: false }).then(({ totalDocs }) => totalDocs),
      ])
    : [[], 0];
  return (
    <>
      <Top current="/" />
      <main className="page">
        <h1>Merhaba {user.name}</h1>
        <div className="card">
          <p>Rolün: <b>{ROLES[user.role]}</b>. Yönetim paneli yapım aşamasında. Yukarıda açabildiğin bölümleri görürsün.</p>
        </div>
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
