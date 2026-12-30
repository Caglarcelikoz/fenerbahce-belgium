import Link from 'next/link';
import { Door } from '@/portal/door';
import { Form } from '@/portal/form';
import { setPasswordStep } from '@/portal/sign-in/actions';
import { PASSWORD_LENGTH } from '@/portal/sign-in/accounts';

export const metadata = { title: 'Parola belirle' };

// The link is only judged when the form is sent, because mail programs open links by themselves.
export default async function PasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <Door title="Parola belirle" intro={`En az ${PASSWORD_LENGTH} karakter. Uzun bir cümle hem kolay hem güvenlidir.`}>
      <Form action={setPasswordStep} button="Parolayı kaydet" once after={<Link className="button" href="/giris">Giriş yap</Link>}>
        <input type="hidden" name="token" value={token} />
        <label>Yeni parola<input name="password" type="password" autoComplete="new-password" minLength={PASSWORD_LENGTH} required autoFocus /></label>
        <label>Yeni parola, tekrar<input name="again" type="password" autoComplete="new-password" minLength={PASSWORD_LENGTH} required /></label>
      </Form>
      <p className="links"><Link href="/parola">Yeni bağlantı iste</Link></p>
    </Door>
  );
}
