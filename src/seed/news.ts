import type { Payload } from 'payload';
import sharp from 'sharp';
import { startStandIn } from '@/shared/files/stand-in';
import { MAIN } from '@/shared/languages/languages';
import type { Node } from '@/shared/rich-text/nodes';

// Invented news with drawn pictures, for this computer only.

const part = (type: string, more: object = {}, children?: Node[]): Node => ({ type, version: 1, ...(children && { children, direction: 'ltr', format: '', indent: 0 }), ...more });
const text = (words: string, format = 0) => part('text', { text: words, format, detail: 0, mode: 'normal', style: '' });
const p = (...children: Node[]) => part('paragraph', { textFormat: 0 }, children);
const heading = (tag: string, words: string) => part('heading', { tag }, [text(words)]);
const list = (listType: 'bullet' | 'number', items: string[]) => part('list', { listType, tag: listType === 'number' ? 'ol' : 'ul', start: 1 }, items.map((words, i) => part('listitem', { value: i + 1 }, [text(words)])));
const block = (blockType: string, fields: object) => part('block', { format: '', version: 2, fields: { id: blockType.padEnd(24, '0'), blockName: '', blockType, ...fields } });
const body = (...children: Node[]) => ({ root: part('root', {}, children) }) as never;

/** Scarves in the colours of the club, standing upright as a phone photo does. */
const picture = (stripes: number, turned: number) => {
  const bands = Array.from({ length: stripes }, (_, i) => `<rect x="${-800 + i * (3600 / stripes)}" y="-800" width="${1800 / stripes}" height="4000" fill="#FFD400"/>`).join('');
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="2400"><rect width="1800" height="2400" fill="#07132F"/><g transform="rotate(${turned} 900 1200)">${bands}</g><circle cx="900" cy="800" r="330" fill="#fff"/></svg>`)).jpeg().toBuffer();
};

export async function seedNews(payload: Payload) {
  startStandIn(); // a running site already has one; then this does nothing
  await new Promise((ready) => setTimeout(ready, 200));
  const photo = async (name: string, alt: string, stripes: number, turned: number) => {
    const data = await picture(stripes, turned);
    return (await payload.create({ collection: 'photos', locale: MAIN, data: { alt }, file: { data, name, mimetype: 'image/jpeg', size: data.length } })).id;
  };
  const [scarves, flags] = [await photo('atkilar.jpg', 'Sarı lacivert atkılar', 9, 20), await photo('bayraklar.jpg', 'Sarı lacivert bayraklar', 5, -35)];
  const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString();

  const { id } = await payload.create({
    collection: 'news', locale: MAIN,
    data: {
      title: 'Derbi gecesinde lokal doldu taştı', photo: scarves, category: 'match', publishOn: day(-1), state: 'published',
      body: body(
        p(text('Derbi gecesinde '), text('yüzden fazla taraftar', 1), text(' lokalde buluştu. Kapılar saat 18.00’de açıldı ve ilk düdükten önce oturacak yer kalmamıştı.')),
        heading('h2', 'Gecenin programı'),
        list('number', ['Kapı açılışı ve çay', 'Birlikte marşlar', 'Maç']),
        part('quote', {}, [text('Kadıköy’de değildik ama ses oraya gitti.')]),
        part('upload', { format: '', relationTo: 'photos', value: flags, id: 'f'.repeat(24), fields: { caption: 'Salonun girişi' } }),
        heading('h3', 'Sıradaki maçlar'),
        block('table', { cells: 'Maç | Gün | Yer\nFenerbahçe - Örnekspor | Cumartesi | Lokal\nÖrnek FK - Fenerbahçe | Çarşamba | Lokal', header: true }),
        block('video', { url: 'https://www.youtube.com/watch?v=aaaaaaaaaaa', title: 'Geceden kısa bir video (örnek)' }),
        part('horizontalrule'),
        p(text('Sen de gelmek istersen '), part('link', { version: 3, id: 'e'.repeat(24), fields: { linkType: 'custom', url: '/etkinlikler', newTab: false } }, [text('etkinliklere')]), text(' bak.')),
        block('button', { label: 'Üye ol', url: '/uye-ol' }),
      ),
    },
  });
  await payload.update({
    collection: 'news', id, locale: 'nl',
    data: { title: 'Lokaal barstensvol op de derby-avond', state: 'published', body: body(p(text('Meer dan honderd supporters kwamen samen in ons lokaal. Voor de aftrap was er geen stoel meer vrij.')), heading('h2', 'Volgende keer'), p(text('Kom op tijd, want de deuren gaan om 18.00 uur open.'))) },
  });
  await payload.create({ collection: 'news', locale: MAIN, data: { title: 'Üye kartları lokalde dağıtılıyor', photo: flags, category: 'association', publishOn: day(-6), state: 'published', body: body(p(text('Kartını cumartesi günleri saat 14.00 ile 17.00 arasında lokalden alabilirsin.'))) } });
  await payload.create({ collection: 'news', locale: MAIN, data: { title: 'Kadıköy yolculuğu için kayıtlar', category: 'away', publishOn: day(14), state: 'published', body: body(p(text('İki hafta sonra görünecek örnek bir haber.'))) } });
  await payload.create({ collection: 'news', locale: MAIN, data: { title: 'Yaz buluşması', category: 'event', publishOn: day(0), state: 'draft', body: body(p(text('Henüz taslak.'))) } });
}
