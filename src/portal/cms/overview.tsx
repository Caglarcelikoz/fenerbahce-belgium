import Link from 'next/link';
import { redirect } from 'next/navigation';
import { mayI, payloadClient, requireBoardUser } from '@/portal/session';
import { MAIN, pick, type Translated } from '@/shared/languages/languages';
import { textStates } from '@/shared/languages/states';
import { dateText } from '@/shared/members/labels';
import { clubNewsSilent, SILENT } from './club-source';
import { LanguageBadges } from './language-badges';

const LOOK_BACK = 100;
const SHOWN = 6; // of each kind, so one never hides another

type Unfinished = { kind: 'news' | 'events' | 'pages'; id: number; publishOn?: string; title?: Translated; state?: Record<string, string> };
const KINDS = { news: 'Haber', events: 'Etkinlik', pages: 'Sayfa' };

/** The first screen of the CMS: what people do most, and what is not finished yet. */
export async function Overview() {
  const [user, payload, sees, mayWrite, maySet] = await Promise.all([requireBoardUser(), payloadClient(), mayI('content', 'view'), mayI('content', 'edit'), mayI('settings', 'view')]);
  if (!sees && !maySet) redirect('/');
  const all = { locale: 'all', limit: LOOK_BACK, depth: 0, user, overrideAccess: false } as const;
  const now = new Date().toISOString();
  const [news, events, pages] = sees ? await Promise.all([payload.find({ collection: 'news', sort: '-publishOn', select: { title: true, state: true, publishOn: true }, ...all }), payload.find({ collection: 'events', where: { startsAt: { greater_than: now } }, sort: 'startsAt', select: { title: true, state: true }, ...all }), payload.find({ collection: 'pages', sort: '-updatedAt', select: { title: true, state: true }, ...all })]) : [{ docs: [] }, { docs: [] }, { docs: [] }];
  const open = (kind: Unfinished['kind'], { docs }: { docs: object[] }) => docs.map((doc) => ({ ...doc, kind }) as Unfinished).filter((doc) => textStates(doc).some(([, state]) => state !== 'published'));
  const unfinished = [open('pages', pages), open('events', events), open('news', news)];
  const shown = unfinished.flatMap((docs) => docs.slice(0, SHOWN));
  const more = unfinished.flat().length - shown.length;
  const silent = await clubNewsSilent();
  return (
    <div className="overview">
      <h1>İçerik özeti</h1>
      <p>Sitede görünen her şey buradan yönetilir.</p>
      {silent && <p className="cms-note cms-warning">{SILENT} <Link href={maySet ? '/cms/globals/club-news-source' : '/cms/collections/club-news'} prefetch={false}>Bak</Link></p>}
      {mayWrite && (
        <p className="overview-buttons">
          <Link href={`/cms/collections/news/create?locale=${MAIN}`} prefetch={false}>Yeni haber</Link>
          <Link href={`/cms/collections/events/create?locale=${MAIN}`} prefetch={false}>Yeni etkinlik</Link>
          <Link href={`/cms/collections/pages/create?locale=${MAIN}`} prefetch={false}>Yeni sayfa</Link>
          <Link href={`/cms/collections/photos/create?locale=${MAIN}`} prefetch={false}>Fotoğraf yükle</Link>
          <Link href={`/cms/globals/home?locale=${MAIN}`} prefetch={false}>Ana sayfayı düzenle</Link>
        </p>
      )}
      {sees && (
        <section>
          <h2>Tamamlanacak içerik ve çeviriler</h2>
          {shown.length ? (
            <ul>
              {shown.map((doc) => {
                const first = textStates(doc).find(([, state]) => state !== 'published')![0];
                return (
                  <li key={`${doc.kind}${doc.id}`}>
                    <div>
                      <Link href={`/cms/collections/${doc.kind}/${doc.id}?locale=${first}`} prefetch={false}>{pick(doc.title, MAIN).text || 'Başlıksız'}</Link>
                      <span>{KINDS[doc.kind]}{doc.state?.[MAIN] === 'published' && doc.publishOn && doc.publishOn > now && ` · ${dateText(doc.publishOn)} tarihinde yayında`}</span>
                    </div>
                    <LanguageBadges doc={doc} open />
                  </li>
                );
              })}
            </ul>
          ) : <p>Her şey yayında.</p>}
          {more > 0 && <p>{more} metin daha var: <Link href="/cms/collections/news" prefetch={false}>Haberler</Link>, <Link href="/cms/collections/events" prefetch={false}>Etkinlikler</Link>, <Link href="/cms/collections/pages" prefetch={false}>Sayfalar</Link></p>}
        </section>
      )}
    </div>
  );
}
