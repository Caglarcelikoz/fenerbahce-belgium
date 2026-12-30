import Link from 'next/link';
import { Door } from '@/portal/door';
import { Form } from '@/portal/form';
import { forgotStep } from '@/portal/sign-in/actions';

export const metadata = { title: 'Parolamı unuttum' };

export default function ForgotPage() {
  return (
    <Door title="Parolamı unuttum" intro="E-postana yeni parola belirlemen için bir bağlantı göndeririz.">
      <Form action={forgotStep} button="Bağlantı gönder" once email={{ label: 'E-posta', autoFocus: true }} />
      <p className="links"><Link href="/giris">Girişe dön</Link></p>
    </Door>
  );
}
