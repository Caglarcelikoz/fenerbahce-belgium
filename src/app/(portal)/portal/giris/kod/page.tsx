import Link from 'next/link';
import { Door } from '@/portal/door';
import { Input } from '@/portal/field';
import { Form } from '@/portal/form';
import { codeStep } from '@/portal/sign-in/actions';

export const metadata = { title: 'Giriş kodu' };

export default async function CodePage({ searchParams }: { searchParams: Promise<{ devam?: string | string[] }> }) {
  const { devam } = await searchParams;
  return (
    <Door title="Kodu yaz" intro="E-postana 6 haneli bir kod gönderdik. Kod 10 dakika geçerlidir.">
      <Form action={codeStep} button="Giriş yap">
        <Input label="Kod" className="text-center text-xl tracking-[.16em] tabular-nums" name="code" autoComplete="one-time-code" inputMode="numeric" maxLength={12} required autoFocus />
        <label className="flex min-h-11 items-center gap-2.5 font-normal"><input className="size-5 min-h-0 shrink-0 accent-navy" type="checkbox" name="remember" /><span>Bu cihazı 14 gün hatırla<br /><span className="text-muted">Ortak bir bilgisayarda işaretleme.</span></span></label>
        {typeof devam === 'string' && <input type="hidden" name="devam" value={devam} />}
      </Form>
      <p className="text-sm text-muted">E-posta gelmedi mi? Spam klasörüne bak. Orada da yoksa bir yönetici e-posta adresini değiştirebilir.</p>
      <p className="links"><Link href="/giris">Baştan başla</Link></p>
    </Door>
  );
}
