import Link from 'next/link';
import type { Member } from '@/payload-types';
import { Badge } from '@/portal/badge';
import { Input } from '@/portal/field';
import { Form } from '@/portal/form';
import { payloadClient } from '@/portal/session';
import { linkedTo } from '@/shared/family/family';
import { dateText, memberNumberText } from '@/shared/members/labels';
import { memberStatus } from '@/shared/members/status';
import { linkFamilyStep, memberTaskStep, unlinkFamilyStep } from './actions';
import { StatusBadge } from './badges';

const AS = { child: 'Çocuğu', parent: 'Annesi veya babası' };

/** Who this member is linked to, and what the board still has to do for them. */
export async function Family({ member, mayEdit }: { member: Member; mayEdit: boolean }) {
  const payload = await payloadClient();
  const [people, { docs: tasks }] = await Promise.all([
    linkedTo(payload, member.id),
    payload.find({ collection: 'tasks', where: { and: [{ link: { equals: `/uyeler/${member.id}` } }, { done: { equals: false } }] }, sort: 'id', limit: 10, depth: 0 }),
  ]);
  const id = <input type="hidden" name="id" value={member.id} />;
  return (
    <>
      {tasks.map((task) => (
        <section key={task.id} className="card">
          <p><b>{task.title}</b> <span className="text-sm text-muted">Son gün: {dateText(task.dueOn)}</span></p>
          {mayEdit && <Form action={memberTaskStep} button="Tamamlandı" quiet>{id}<input type="hidden" name="title" value={task.title} /></Form>}
        </section>
      ))}
      <section className="card">
        <h2>Aile</h2>
        {people.length === 0 ? <p className="text-sm text-muted">Bağlı bir aile üyesi yok.</p> : (
          <ul>
            {people.map((person) => (
              <li key={person.link} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-line py-3 first:border-0 first:pt-0">
                <div className="wrap-anywhere">
                  <Link className="inline-flex min-h-6 items-center font-semibold" href={`/uyeler/${person.id}`}>{person.firstName} {person.lastName}</Link>
                  <span className="block text-sm text-muted">{[person.memberNumber && memberNumberText(person.memberNumber), person.feeType !== 'child' && person.validUntil && `${dateText(person.validUntil)} tarihine kadar`].filter(Boolean).join(' · ')}</span>
                </div>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  {person.as !== 'adult' && <Badge tone="plain">{AS[person.as]}</Badge>}
                  <StatusBadge state={memberStatus(person)} />
                  {mayEdit && <details><summary aria-label={`Bağı kaldır: ${person.firstName} ${person.lastName}`}>Bağı kaldır</summary><Form action={unlinkFamilyStep} button="Eminim, kaldır" quiet>{id}<input type="hidden" name="link" value={person.link} /></Form></details>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {mayEdit && !member.deactivatedOn && (
          <details>
            <summary>Aile üyesi bağla</summary>
            <div className="pt-2">
              <Form action={linkFamilyStep} button="Bağla">
                {id}
                <p className="text-sm text-muted">Bağ hemen kurulur, kimsenin onaylaması gerekmez. Bağlı yetişkinler birbirinin adını, fotoğrafını, numarasını ve üyelik durumunu görür ve isterse bağdan çıkabilir. Çocuğun kartını gösteren ve bilgilerini değiştiren anne veya babadır. İkisi de görsün istersen çocuğu her ikisine ayrı ayrı bağla.</p>
                <Input label="Diğer üyenin numarası" name="number" placeholder="BFBD12" autoComplete="off" maxLength={30} required />
              </Form>
            </div>
          </details>
        )}
      </section>
    </>
  );
}
