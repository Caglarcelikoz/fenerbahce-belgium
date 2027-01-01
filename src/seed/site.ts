import type { Payload } from 'payload';
import { type Language, MAIN } from '@/shared/languages/languages';

const says = (tr: string, nl: string, fr: string, en: string) => ({ tr, nl, fr, en });

const header = [
  { link: '/sayfa/hakkimizda', label: says('Dernek', 'Vereniging', 'Association', 'About') },
  { link: '/haberler', label: says('Haberler', 'Nieuws', 'Actualités', 'News') },
  { link: '/maclar', label: says('Maçlar', 'Matchen', 'Matchs', 'Matches') },
  { link: '/etkinlikler', label: says('Etkinlikler', 'Activiteiten', 'Événements', 'Events') },
  { link: '/galeri', label: says('Galeri', 'Galerij', 'Galerie', 'Gallery') },
  { link: '/avantajlar', label: says('Avantajlar', 'Voordelen', 'Avantages', 'Benefits') },
];
const footer = [
  { link: '/sayfa/tuzuk', label: says('Tüzük', 'Statuten', 'Statuts', 'Bylaws') },
  { link: '/sayfa/gizlilik', label: says('Gizlilik', 'Privacy', 'Confidentialité', 'Privacy') },
  { link: '/iletisim', label: says('İletişim', 'Contact', 'Contact', 'Contact') },
  { link: '/cerezler', label: says('Çerezler', 'Cookies', 'Cookies', 'Cookies') },
];
const name = says('Fenerbahçe Belçika', 'Fenerbahçe België', 'Fenerbahçe Belgique', 'Fenerbahçe Belgium');
const title = says('Belçika’daki Fenerbahçeliler bir arada', 'Alle Fenerbahçe-supporters in België samen', 'Les supporters de Fenerbahçe en Belgique, ensemble', 'Fenerbahçe supporters in Belgium, together');
const text = says(
  'Maçları birlikte izliyor, deplasmana birlikte gidiyor, Fenerbahçe sevgisini 2007’den beri Belçika’da yaşatıyoruz.',
  'We kijken samen, reizen samen en delen onze liefde voor Fenerbahçe sinds 2007.',
  'Nous regardons les matchs ensemble, voyageons ensemble et partageons notre amour de Fenerbahçe depuis 2007.',
  'We watch together, travel together and have shared our love of Fenerbahçe since 2007.',
);

/** The first menus and texts, with invented contact details. Returns false when someone already filled them in. */
export async function fillSite(payload: Payload) {
  const saved = await payload.findGlobal({ slug: 'home', locale: MAIN });
  if (saved.title) return false;

  let menus = await payload.updateGlobal({
    slug: 'menus',
    locale: MAIN,
    data: { header: header.map(({ link, label }) => ({ link, label: label.tr, visible: true })), footer: footer.map(({ link, label }) => ({ link, label: label.tr, visible: true })) },
  });
  await payload.updateGlobal({
    slug: 'site-settings',
    locale: MAIN,
    data: {
      name: name.tr, legalName: 'Belçika Fenerbahçeliler Derneği', legalForm: 'VZW', register: 'RPR Brussel', address: 'Örnek Sokak 1, 1000 Brüksel', companyNumber: 'BE 0000.000.000', email: 'info@example.com',
      socials: [{ label: 'Instagram', url: 'https://www.instagram.com/belcikafenerbahceliler_dernegi/' }],
      yellow: '#FFD400', navy: '#07132F',
      bar: { visible: false, link: '/etkinlikler', text: 'Örnek duyuru: üye kartları lokalde dağıtılıyor' },
    },
  });
  await payload.updateGlobal({ slug: 'home', locale: MAIN, data: { title: title.tr, text: text.tr } });

  for (const locale of ['nl', 'fr', 'en'] satisfies Language[]) {
    // The rows keep their id, so each language fills in the same link.
    const rows = (saved: typeof menus.header, source: typeof header) => (saved ?? []).map((row, i) => ({ ...row, label: source[i].label[locale] }));
    menus = await payload.updateGlobal({ slug: 'menus', locale, data: { header: rows(menus.header, header), footer: rows(menus.footer, footer) } });
    await payload.updateGlobal({ slug: 'site-settings', locale, data: { name: name[locale] } });
    await payload.updateGlobal({ slug: 'home', locale, data: { title: title[locale], text: text[locale] } });
  }
  return true;
}
