import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mayI, payloadClient, requireBoardUser } from '@/portal/session';
import { MAIN, pick, type Translated } from '@/shared/languages/languages';
import { textStates } from '@/shared/languages/states';
import { dateText } from '@/shared/members/labels';
import { LanguageBadges } from './language-badges';

const LOOK_BACK = 100;
const SHOWN = 10;

/** The first screen of the CMS: what people do most, and what is not finished yet. */
export async function Overview() {
  const [user, payload, sees, mayWrite, maySet] = await Promise.all([requireBoardUser(), payloadClient(), mayI('content', 'view'), mayI('content', 'edit'), mayI('settings', 'view')]);
  if (!sees && !maySet) redirect('/');
  const news = sees ? (await payload.find({ collection: 'news', locale: 'all', sort: '-publishOn', limit: LOOK_BACK, depth: 0, select: { title: true, state: true, publishOn: true }, user, overrideAccess: false })).docs : [];
  const unfinished = news.map((doc) => doc as unknown as { id: number; publishOn: string; title?: Translated; state?: Record<string, string> }).filter((doc) => textStates(doc).some(([, state]) => state !== 'published'));
  const now = new Date().toISOString();
  return (
    <div className="overview">
      <h1>İçerik özeti</h1>
      <p>Sitede görünen her şey buradan yönetilir.</p>
      {mayWrite && (
        <p className="overview-buttons">
          <Link href={`/cms/collections/news/create?locale=${MAIN}`} prefetch={false}>Yeni haber</Link>
          <Link href={`/cms/collections/photos/create?locale=${MAIN}`} prefetch={false}>Fotoğraf yükle</Link>
          <Link href={`/cms/globals/home?locale=${MAIN}`} prefetch={false}>Ana sayfayı düzenle</Link>
        </p>
      )}
      {sees && (
        <section>
          <h2>Tamamlanacak içerik ve çeviriler</h2>
          {unfinished.length ? (
            <ul>
              {unfinished.slice(0, SHOWN).map((doc) => {
                const first = textStates(doc).find(([, state]) => state !== 'published')![0];
                return (
                  <li key={doc.id}>
                    <div>
                      <Link href={`/cms/collections/news/${doc.id}?locale=${first}`} prefetch={false}>{pick(doc.title, MAIN).text || 'Başlıksız haber'}</Link>
                      <span>Haber{doc.state?.[MAIN] === 'published' && doc.publishOn > now && ` · ${dateText(doc.publishOn)} tarihinde yayında`}</span>
                    </div>
                    <LanguageBadges doc={doc} open />
                  </li>
                );
              })}
            </ul>
          ) : <p>Her şey yayında.</p>}
          {unfinished.length > SHOWN && <p>{unfinished.length - SHOWN} haber daha var. <Link href="/cms/collections/news" prefetch={false}>Bütün haberler</Link></p>}
        </section>
      )}
    </div>
  );
}
