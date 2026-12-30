import { Form } from '@/portal/form';
import { payloadClient, requireBoardUser } from '@/portal/session';
import { changeEmailStep, inviteStep, recoveryCodesStep, resetPasswordStep } from '@/portal/sign-in/actions';
import { Top } from '@/portal/top';

export const metadata = { title: 'Kullanıcılar' };

export default async function UsersPage() {
  const me = await requireBoardUser();
  const { docs } = await (await payloadClient()).find({ collection: 'board-users', sort: 'name', limit: 100, depth: 0, user: me, overrideAccess: false });
  return (
    <>
      <Top current="/kullanicilar" />
      <main className="page">
        <h1>Kullanıcılar</h1>
        <section className="card">
          <h2>Yeni kullanıcı davet et</h2>
          <Form action={inviteStep} button="Davet gönder">
            <div className="columns">
              <label>Ad soyad<input name="name" maxLength={100} autoComplete="off" required /></label>
              <label>E-posta<input name="email" type="email" autoComplete="off" required /></label>
            </div>
          </Form>
        </section>
        <ul className="people">
          {docs.map((user) => (
            <li key={user.id} className="card person">
              <header>
                <div><b>{user.name}{user.id === me.id && ' (sen)'}</b><span className="muted mail">{user.email}</span></div>
                <span className={user.passwordSetAt ? 'badge' : 'badge wait'}>{user.passwordSetAt ? 'Etkin' : 'Davet bekliyor'}</span>
              </header>
              <details>
                <summary>Değiştir</summary>
                <div className="columns">
                  <Form action={changeEmailStep} button="E-postayı değiştir" quiet>
                    <input type="hidden" name="id" value={user.id} />
                    <label>Yeni e-posta<input name="email" type="email" autoComplete="off" required /></label>
                  </Form>
                  <Form action={resetPasswordStep} button={user.passwordSetAt ? 'Parolayı sıfırla' : 'Daveti yeniden gönder'} quiet>
                    <input type="hidden" name="id" value={user.id} />
                    <p className="muted">{user.passwordSetAt ? 'Her yerde oturumu kapanır ve yeni parola için bir bağlantı alır.' : 'Eski bağlantı artık çalışmaz.'}</p>
                  </Form>
                  {user.id === me.id && (
                    <Form action={recoveryCodesStep} button="Yeni kurtarma kodları" quiet>
                      <p className="muted">E-posta çalışmadığında giriş yapmak için.</p>
                    </Form>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
