import { Form } from '@/portal/form';
import { requireBoardUser } from '@/portal/session';
import { recoveryCodesStep } from '@/portal/sign-in/actions';
import { Top } from '@/portal/top';
import { ROLES } from '@/shared/roles/roles';

export const metadata = { title: 'Hesabım' };

export default async function AccountPage() {
  const user = await requireBoardUser();
  return (
    <>
      <Top current="/hesabim" />
      <main className="page">
        <h1>Hesabım</h1>
        <section className="card">
          <div><b>{user.name}</b><br /><span className="text-sm wrap-anywhere text-muted">{user.email} · {ROLES[user.role]}</span></div>
          <p className="text-sm text-muted">Adını, e-postanı veya rolünü bir yönetici değiştirebilir.</p>
        </section>
        <section className="card">
          <h2>Kurtarma kodları</h2>
          <p className="text-sm text-muted">E-posta çalışmadığında giriş yapmak için. Yeni kodlar eskilerin yerine geçer.</p>
          <Form action={recoveryCodesStep} button="Yeni kurtarma kodları" quiet />
        </section>
      </main>
    </>
  );
}
