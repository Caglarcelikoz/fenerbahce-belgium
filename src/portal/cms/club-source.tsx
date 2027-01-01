import Link from 'next/link';
import { mayI, payloadClient } from '@/portal/session';
import { isSilent } from '@/shared/club-news/feed';

/** Whether the headlines of the club stopped coming in. */
export const clubNewsSilent = async () => isSilent(await (await payloadClient()).findGlobal({ slug: 'club-news-source', depth: 0 }), new Date());

export const SILENT = 'Kulüp haberleri 48 saatten uzun süredir güncellenemiyor. Eski başlıklar sitede kalır.';

/** Above the list: whether new headlines come in by themselves. */
export async function ClubSourceState() {
  const [payload, maySet] = [await payloadClient(), await mayI('settings', 'view')];
  const source = await payload.findGlobal({ slug: 'club-news-source', depth: 0 });
  const silent = isSilent(source, new Date());
  const last = source.succeededAt && new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' }).format(new Date(source.succeededAt));
  return (
    <p className={silent ? 'cms-note cms-warning' : 'cms-note'}>
      {!source.active ? 'Otomatik güncelleme kapalı. Otomatik gelen başlıklar sitede görünmez.' : silent ? SILENT : last ? `Son güncelleme: ${last}.` : 'Başlıklar henüz alınmadı.'}
      {maySet && <> <Link href="/cms/globals/club-news-source" prefetch={false}>Kaynak ayarı</Link></>}
    </p>
  );
}
