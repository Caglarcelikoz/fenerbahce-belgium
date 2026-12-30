export const metadata = { title: 'Sayfa bulunamadı | Belçika Fenerbahçeliler Derneği' };

export default function NotFound() {
  return (
    <main className="missing">
      <h1>SAYFA BULUNAMADI</h1>
      <p>Bu adreste bir sayfa yok.</p>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load also works when the address belongs to nothing */}
      <a href="/">Ana sayfaya dön</a>
    </main>
  );
}
