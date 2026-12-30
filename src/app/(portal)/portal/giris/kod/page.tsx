import Link from 'next/link';
import { Door } from '@/portal/door';
import { Form } from '@/portal/form';
import { codeStep } from '@/portal/sign-in/actions';

export const metadata = { title: 'Giriş kodu' };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ devam?: string | string[] }> }) {
  const { devam } = await searchParams;
  return (
    <Door title="Kodu yaz" intro="E-postana 6 haneli bir kod gönderdik. Kod 10 dakika geçerlidir.">
      <Form action={codeStep} button="Giriş yap">
        <label>Kod<input className="text-center text-xl tracking-[.16em] tabular-nums" name="code" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} required autoFocus /></label>
        {typeof devam === 'string' && <input type="hidden" name="devam" value={devam} />}
      </Form>
      <p className="text-sm text-muted">E-posta gelmedi mi? Spam klasörüne bak veya kurtarma kodlarından birini yaz.</p>
      <p className="links"><Link href="/giris">Baştan başla</Link></p>
    </Door>
  );
}
