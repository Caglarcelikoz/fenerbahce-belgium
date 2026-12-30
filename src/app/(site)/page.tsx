import Image from 'next/image';
import { Scarves } from '@/site/coming-soon/scarves';

export default function ComingSoon() {
  return (
    <main>
      <Image className="logo" src="/logo.svg" width={108} height={108} alt="Belçika Fenerbahçeliler Derneği, 2007" loading="eager" />
      <Scarves />
      <div className="text">
        <h1>YAKINDA BURADAYIZ</h1>
        <div className="more">
          <p>2007’den beri birlikteyiz. 20. yılımızda yeni sitemiz burada açılıyor.</p>
          <a className="instagram" href="https://www.instagram.com/belcikafenerbahceliler_dernegi/" aria-label="Instagram: belcikafenerbahceliler_dernegi">
            <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="3.6" aria-hidden="true">
              <rect x="5" y="5" width="38" height="38" rx="11.5" />
              <circle cx="24" cy="24" r="8.8" />
              <circle cx="34.6" cy="13.4" r="2.6" fill="currentColor" stroke="none" />
            </svg>
            <span>@belcikafenerbahceliler_dernegi</span>
          </a>
        </div>
      </div>
    </main>
  );
}
