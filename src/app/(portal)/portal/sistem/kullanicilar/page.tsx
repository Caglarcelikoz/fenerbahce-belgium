import { Badge } from '@/portal/badge';
import { Input } from '@/portal/field';
import { Form } from '@/portal/form';
import { Select } from '@/portal/select';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { blockStep, changeEmailStep, changeUserStep, inviteStep, resetPasswordStep } from '@/portal/system/actions';
import { Top } from '@/portal/top';
import { memberNumberText } from '@/shared/members/labels';
import { ROLES } from '@/shared/roles/roles';

export const metadata = { title: 'Kullanıcılar' };

const roles = Object.entries(ROLES);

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
  const memberChoices = [['', 'Bağlı değil'], ...members.map(({ id, firstName, lastName, memberNumber }) => [String(id), `${lastName} ${firstName}${memberNumber ? `, ${memberNumberText(memberNumber)}` : ''}`])] as [string, string][];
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
                <Input label="Ad soyad" name="name" maxLength={100} autoComplete="off" required />
                <Input label="E-posta" name="email" type="email" autoComplete="off" required />
                <Select name="role" label="Rol" options={roles} placeholder="Seç" required />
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
                        <Input key={user.name} label="Ad soyad" name="name" maxLength={100} autoComplete="off" required defaultValue={user.name} />
                        <Select key={`role-${user.role}`} name="role" label="Rol" options={roles} defaultValue={user.role} />
                        <Select key={`member-${user.member}`} name="member" label="Üye kaydı" options={memberChoices} defaultValue={String(user.member ?? '')} />
                      </div>
                    </Form>
                    <div className="fields border-t border-line pt-4.5">
                      <Form action={changeEmailStep} button="E-postayı değiştir" quiet>
                        <input type="hidden" name="id" value={user.id} />
                        <Input label="Yeni e-posta" name="email" type="email" autoComplete="off" required />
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
