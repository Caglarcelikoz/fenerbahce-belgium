import { requireBoardUser } from '@/portal/session';
import { Top } from '@/portal/top';
import { ROLES } from '@/shared/roles/roles';

// A plain start. FB-33 builds the real one.
export default async function StartPage() {
  const user = await requireBoardUser();
  return (
    <>
      <Top current="/" />
      <main className="page">
        <h1>Merhaba {user.name}</h1>
        <div className="card">
          <p>Rolün: <b>{ROLES[user.role]}</b>. Yönetim paneli yapım aşamasında. Yukarıda açabildiğin bölümleri görürsün.</p>
        </div>
      </main>
    </>
  );
}
