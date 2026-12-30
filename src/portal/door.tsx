import Image from 'next/image';
import logo from '../../public/logo.svg';

/** The frame around every page before signing in. */
export function Door({ title, intro, children }: { title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-svh content-center justify-items-center gap-5 px-4 py-6">
      <Image src={logo} width={76} height={76} alt="Belçika Fenerbahçeliler Derneği" loading="eager" />
      <div className="card max-w-105 border-t-8 border-yellow">
        <h1>{title}</h1>
        {intro && <p className="text-sm text-muted">{intro}</p>}
        {children}
      </div>
    </main>
  );
}
