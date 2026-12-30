import { requireBoardUser } from '@/portal/session';
import { Top } from '@/portal/top';

// A plain start. FB-33 builds the real one.
export default async function StartPage() {
  const user = await requireBoardUser();
  return (
    <>
      <Top current="/" />
      <main className="page">
        <h1>Merhaba {user.name}</h1>
        <div className="card">
          <p>Yönetim paneli yapım aşamasında. Şimdilik kullanıcıları yönetebilir ve içerik ekranını açabilirsin.</p>
        </div>
      </main>
    </>
  );
}
