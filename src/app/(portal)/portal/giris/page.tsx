import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Door } from '@/portal/door';
import { Input } from '@/portal/field';
import { Form } from '@/portal/form';
import { currentBoardUser } from '@/portal/session';
import { passwordStep } from '@/portal/sign-in/actions';

export const metadata = { title: 'Giriş' };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ devam?: string | string[] }> }) {
  if (await currentBoardUser()) redirect('/');
  const { devam } = await searchParams;
  return (
    <Door title="Yönetim girişi" intro="Parolandan sonra e-postana bir kod göndeririz.">
      <Form action={passwordStep} button="Devam et" email={{ label: 'E-posta', autoFocus: true }}>
        <Input label="Parola" name="password" type="password" autoComplete="current-password" required />
        {typeof devam === 'string' && <input type="hidden" name="devam" value={devam} />}
      </Form>
      <p className="links"><Link href="/parola">Parolamı unuttum</Link></p>
    </Door>
  );
}
