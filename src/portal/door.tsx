import Image from 'next/image';
import logo from '../../public/logo.svg';

/** The frame around every page before signing in. */
export function Door({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <main className="door">
      <Image src={logo} width={76} height={76} alt="Belçika Fenerbahçeliler Derneği" loading="eager" />
      <div className="card">
        <h1>{title}</h1>
        {intro && <p className="muted">{intro}</p>}
        {children}
      </div>
    </main>
  );
}
