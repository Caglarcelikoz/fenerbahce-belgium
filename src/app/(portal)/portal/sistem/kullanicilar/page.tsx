import { Form } from '@/portal/form';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { blockStep, changeEmailStep, changeUserStep, inviteStep, resetPasswordStep } from '@/portal/system/actions';
import { Top } from '@/portal/top';
import { ROLES } from '@/shared/roles/roles';

export const metadata = { title: 'Kullanıcılar' };

const roleOptions = Object.entries(ROLES).map(([value, label]) => <option key={value} value={value}>{label}</option>);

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
              <div className="columns">
                <label>Ad soyad<input name="name" maxLength={100} autoComplete="off" required /></label>
                <label>E-posta<input name="email" type="email" autoComplete="off" required /></label>
                <label>Rol<select name="role" required defaultValue=""><option value="" disabled>Seç</option>{roleOptions}</select></label>
              </div>
            </Form>
          </section>
        ) : <p className="muted">Kullanıcıları yalnızca yöneticiler değiştirebilir.</p>}
        <ul className="people">
          {users.map((user) => (
            <li key={user.id} className="card person">
              <header>
                <div><b>{user.name}{user.id === me.id && ' (sen)'}</b><span className="muted mail">{user.email} · {ROLES[user.role]}</span></div>
                {user.blockedAt ? <span className="badge stop">Engelli</span>
                  : user.passwordSetAt ? <span className="badge">Etkin</span>
                  : <span className="badge wait">Davet bekliyor</span>}
              </header>
              {mayEdit && (
                <details>
                  <summary>Değiştir</summary>
                  <div className="parts">
                    <Form action={changeUserStep} button="Kaydet">
                      <input type="hidden" name="id" value={user.id} />
                      <div className="columns">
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
                    <div className="columns">
                      <Form action={changeEmailStep} button="E-postayı değiştir" quiet>
                        <input type="hidden" name="id" value={user.id} />
                        <label>Yeni e-posta<input name="email" type="email" autoComplete="off" required /></label>
                      </Form>
                      {!user.blockedAt && (
                        <Form action={resetPasswordStep} button={user.passwordSetAt ? 'Parolayı sıfırla' : 'Daveti yeniden gönder'} quiet>
                          <input type="hidden" name="id" value={user.id} />
                          <p className="muted">{user.passwordSetAt ? 'Her yerde oturumu kapanır ve yeni parola için bir bağlantı alır.' : 'Eski bağlantı artık çalışmaz.'}</p>
                        </Form>
                      )}
                      {user.id !== me.id && (
                        <Form action={blockStep} button={user.blockedAt ? 'Engeli kaldır' : 'Engelle'} quiet>
                          <input type="hidden" name="id" value={user.id} />
                          <p className="muted">{user.blockedAt ? 'Yeniden giriş yapabilir.' : 'Hemen her yerden çıkar ve giriş yapamaz.'}</p>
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
