import type { Payload } from 'payload';
import { type Language, LANGUAGE_CODES, MAIN } from '@/shared/languages/languages';
import { body, heading, p, seedPhoto, text } from './news';

const says = (tr: string, nl: string, fr: string, en: string) => ({ tr, nl, fr, en });

const pages = [
  { address: 'hakkimizda', story: true, title: says('Hakkımızda', 'Over ons', 'À propos', 'About us') },
  { address: 'yonetim-kurulu', story: false, title: says('Yönetim kurulu', 'Bestuur', 'Conseil d’administration', 'Board') },
  { address: 'tuzuk', story: false, title: says('Tüzük', 'Statuten', 'Statuts', 'Bylaws') },
  { address: 'gizlilik', story: false, title: says('Gizlilik', 'Privacy', 'Confidentialité', 'Privacy') },
];

/** The pages the menus and the application form point to, as drafts with only a title. The board writes the rest. */
export async function fillPages(payload: Payload) {
  if ((await payload.count({ collection: 'pages' })).totalDocs) return false;
  for (const { title, ...page } of pages) {
    const { id } = await payload.create({ collection: 'pages', locale: MAIN, data: { ...page, title: title[MAIN] } });
    for (const locale of LANGUAGE_CODES.filter((code): code is Exclude<Language, 'tr'> => code !== MAIN)) await payload.update({ collection: 'pages', id, locale, data: { title: title[locale] } });
  }
  return true;
}

/** The smallest PDF that opens, with one line of text. */
function examplePdf(line: string) {
  const content = `BT /F1 24 Tf 60 760 Td (${line}) Tj ET`;
  const objects = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>', `<</Length ${content.length}>>stream\n${content}\nendstream`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  let file = '%PDF-1.4\n';
  const places = objects.map((object, i) => { const at = file.length; file += `${i + 1} 0 obj${object}endobj\n`; return at; });
  const table = file.length;
  file += `xref\n0 6\n0000000000 65535 f \n${places.map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size 6/Root 1 0 R>>\nstartxref\n${table}\n%%EOF`;
  return Buffer.from(file, 'latin1');
}

/** Example texts on those pages, for this computer only. */
export async function seedPages(payload: Payload) {
  const { docs } = await payload.find({ collection: 'pages', locale: MAIN, depth: 0, pagination: false });
  const publish = async (address: string, locale: Language, data: object) => payload.update({ collection: 'pages', id: docs.find((page) => page.address === address)!.id, locale, data: { ...data, state: 'published' } });
  const wide: [number, number] = [2400, 1200];
  const [square, bar, gala] = [await seedPhoto(payload, 'meydan.jpg', 'Sarı lacivert meydan', 7, 12, wide), await seedPhoto(payload, 'lokal.jpg', 'Lokalde bir maç gecesi', 11, -20, wide), await seedPhoto(payload, 'gala.jpg', 'Gala gecesi', 4, 40, wide)];
  await publish('hakkimizda', MAIN, { photo: square, body: body(p(text('2007’den beri Belçika’daki Fenerbahçelileri bir araya getiriyoruz. Maçları birlikte izliyor, deplasmana birlikte gidiyoruz. (örnek metin)')), heading('h2', 'Kimler üye olabilir?'), p(text('Belçika’da ya da yakınında yaşayan her Fenerbahçeli üye olabilir. (örnek metin)'))) });
  await publish('hakkimizda', 'nl', { body: body(p(text('Sinds 2007 brengen we de Fenerbahçe-supporters van België samen. We kijken samen en reizen samen. (voorbeeldtekst)'))) });

  const data = examplePdf('Ornek belge');
  const { id } = await payload.create({ collection: 'documents', locale: MAIN, data: { name: 'Örnek tüzük (PDF)' }, file: { data, name: 'ornek-tuzuk.pdf', mimetype: 'application/pdf', size: data.length } });
  await publish('tuzuk', MAIN, { documents: [id], body: body(p(text('Derneğin tüzüğü üç dilde yazılmıştır. Farklılık olursa Türkçe metin geçerlidir. (örnek metin)'))) });
  await publish('gizlilik', MAIN, { body: body(p(text('Gizlilik metni, hukuki kontrolden sonra burada yer alacak. (örnek metin)')), p(text('İl haritası: © EuroGeographics for the administrative boundaries'))) });

  const moments = [
    { year: '2007', photo: bar, title: says('Bir masa, yedi kişi', 'Eén tafel, zeven mensen', 'Une table, sept personnes', 'One table, seven people'), text: says('Derneğin ilk toplantısı. (örnek metin)', 'De eerste vergadering van de vereniging. (voorbeeldtekst)', 'La première réunion de l’association. (texte d’exemple)', 'The first meeting of the association. (example text)') },
    { year: '2014', photo: square, title: says('Meydanlar sarı lacivert', 'Pleinen in geel en blauw', 'Les places en jaune et bleu', 'Squares in yellow and navy'), text: says('Şampiyonluk Brüksel sokaklarında kutlanıyor. (örnek metin)', 'De titel wordt gevierd in de straten van Brussel. (voorbeeldtekst)', 'Le titre est fêté dans les rues de Bruxelles. (texte d’exemple)', 'The title is celebrated in the streets of Brussels. (example text)') },
    { year: '2027', photo: gala, title: says('20. yıl', '20 jaar', '20 ans', '20 years'), text: says('Yeni site, dijital kart ve büyük gala. (örnek metin)', 'Nieuwe site, digitale kaart en een groot gala. (voorbeeldtekst)', 'Nouveau site, carte numérique et grand gala. (texte d’exemple)', 'A new site, a digital card and a big gala. (example text)') },
  ];
  let story = await payload.updateGlobal({ slug: 'story', locale: MAIN, data: { moments: moments.map(({ title, text, ...rest }) => ({ ...rest, title: title.tr, text: text.tr, visible: true })) }, depth: 0 });
  for (const locale of ['nl', 'fr', 'en'] satisfies Language[]) story = await payload.updateGlobal({ slug: 'story', locale, depth: 0, data: { moments: (story.moments ?? []).map((row, i) => ({ ...row, title: moments[i].title[locale], text: moments[i].text[locale] })) } });
}
