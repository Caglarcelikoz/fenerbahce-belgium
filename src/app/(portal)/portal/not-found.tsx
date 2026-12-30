import Link from 'next/link';
import { Door } from '@/portal/door';

export default function NotFound() {
  return (
    <Door title="Sayfa bulunamadı" intro="Bu adreste bir sayfa yok.">
      <p className="links"><Link href="/">Başlangıca dön</Link></p>
    </Door>
  );
}
