import { Form } from '@/portal/form';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { blockStep, changeEmailStep, changeUserStep, inviteStep, resetPasswordStep } from '@/portal/system/actions';
import { Top } from '@/portal/top';
import { ROLES } from '@/shared/roles/roles';

export const metadata = { title: 'Kullanıcılar' };

const roleOptions = Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>);

const BADGE = {
  good: 'bg-green-pale text-green',
  wait: 'bg-[#FFF3BF] text-[#5C4700]',
  stop: 'bg-red-pale text-red',
};
const Badge = ({ tone, children }: { tone: keyof typeof BADGE; children: string }) => (
  <span className={`self-start rounded-md px-2.25 py-0.5 text-xs font-semibold ${BADGE[tone]}`}>{children}</span>
);

export default async function UsersPage() {
  const me = await requireLevel('system', 'view');
  const payload = await payloadClient();
  const mayEdit = await mayI('system', 'edit');
  const [{ docs: users }, { docs: members }] = await Promise.all([
    payload.find({ collection: 'board-users', sort: 'name', pagination: false, depth: 0, user: me, overrideAccess: false }),
    mayEdit
      ? payload.find({ collection: 'members', sort: 'lastName', pagination: false, depth: 0, select: { firstName: true, lastName: true, memberNumber: true }, user: me, overrideAccess: false })
      : { docs: [] },
  ]);
  return (
    <>
      <Top current="/sistem/kullanicilar" />
      <main className="page">
        <h1>Kullanıcılar</h1>
        {mayEdit ? (
          <section className="card">
            <h2>Yeni kullanıcı davet et</h2>
            <Form action={inviteStep} button="Davet gönder">
              <div className="fields">
                <label>Ad soyad<input name="name" maxLength={100} autoComplete="off" required /></label>
                <label>E-posta<input name="email" type="email" autoComplete="off" required /></label>
                <label>Rol<select name="role" required defaultValue=""><option value="" disabled>Seç</option>{roleOptions}</select></label>
              </div>
            </Form>
          </section>
        ) : <p className="text-sm text-muted">Kullanıcıları yalnızca yöneticiler değiştirebilir.</p>}
        <ul className="grid gap-3">
          {users.map((user) => (
            <li key={user.id} className="card gap-2.5">
              <header className="flex flex-wrap justify-between gap-x-3.5 gap-y-1">
                <div><b className="block">{user.name}{user.id === me.id && ' (sen)'}</b><span className="text-sm wrap-anywhere text-muted">{user.email} · {ROLES[user.role]}</span></div>
                {user.blockedAt ? <Badge tone="stop">Engelli</Badge>
                  : user.passwordSetAt ? <Badge tone="good">Etkin</Badge>
                  : <Badge tone="wait">Davet bekliyor</Badge>}
              </header>
              {mayEdit && (
                <details>
                  <summary>Değiştir</summary>
                  <div className="grid gap-5">
                    <Form action={changeUserStep} button="Kaydet">
                      <input type="hidden" name="id" value={user.id} />
                      <div className="fields">
                        <label>Ad soyad<input key={user.name} name="name" maxLength={100} autoComplete="off" required defaultValue={user.name} /></label>
                        <label>Rol<select key={user.role} name="role" defaultValue={user.role}>{roleOptions}</select></label>
                        <label>
                          Üye kaydı
                          <select key={String(user.member)} name="member" defaultValue={String(user.member ?? '')}>
                            <option value="">Bağlı değil</option>
                            {members.map((member) => (
                              <option key={member.id} value={member.id}>{member.lastName} {member.firstName}{member.memberNumber ? `, BFBD${member.memberNumber}` : ''}</option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </Form>
                    <div className="fields border-t border-line pt-4.5">
                      <Form action={changeEmailStep} button="E-postayı değiştir" quiet>
                        <input type="hidden" name="id" value={user.id} />
                        <label>Yeni e-posta<input name="email" type="email" autoComplete="off" required /></label>
                      </Form>
                      {!user.blockedAt && (
                        <Form action={resetPasswordStep} button={user.passwordSetAt ? 'Parolayı sıfırla' : 'Daveti yeniden gönder'} quiet>
                          <input type="hidden" name="id" value={user.id} />
                          <p className="text-sm text-muted">{user.passwordSetAt ? 'Her yerde oturumu kapanır ve yeni parola için bir bağlantı alır.' : 'Eski bağlantı artık çalışmaz.'}</p>
                        </Form>
                      )}
                      {user.id !== me.id && (
                        <Form action={blockStep} button={user.blockedAt ? 'Engeli kaldır' : 'Engelle'} quiet>
                          <input type="hidden" name="id" value={user.id} />
                          <p className="text-sm text-muted">{user.blockedAt ? 'Yeniden giriş yapabilir.' : 'Hemen her yerden çıkar ve giriş yapamaz.'}</p>
                        </Form>
                      )}
                    </div>
                  </div>
                </details>
              )}
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
