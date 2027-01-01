import Link from 'next/link';
import { Door } from '@/portal/door';
import { Input } from '@/portal/field';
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
        <Input label="Yeni parola" name="password" type="password" autoComplete="new-password" minLength={PASSWORD_LENGTH} required autoFocus />
        <Input label="Yeni parola, tekrar" name="again" type="password" autoComplete="new-password" minLength={PASSWORD_LENGTH} required />
      </Form>
      <p className="links"><Link href="/parola">Yeni bağlantı iste</Link></p>
    </Door>
  );
}
