import { type Area } from '@/shared/roles/roles';

// Every place of the portal, its own pages and the CMS pages together, so both show the same menu.

/** Numbers behind a place: what waits for someone. */
export type Waiting = Partial<Record<'applications' | 'messages' | 'imported', number>>;

export type Place = {
  href: string;
  label: string;
  /** Who may see it: whoever may see one of these areas. Without areas everyone. */
  areas?: Area[];
  /** Needs every one of these as well. */
  also?: Area;
  waiting?: keyof Waiting;
  /** Another address that belongs here. */
  owns?: string;
};
type Group = { label: string; places: Place[] };
export type Section = { key: 'board' | 'content' | 'system'; label: string; groups: Group[] };

const collection = (slug: string, label: string, area: Area): Place => ({ href: `/cms/collections/${slug}`, label, areas: [area] });
const global = (slug: string, label: string, area: Area): Place => ({ href: `/cms/globals/${slug}`, label, areas: [area] });

export const SECTIONS: Section[] = [
  {
    key: 'board', label: 'Yönetim', groups: [
      {
        label: 'Üyeler', places: [
          { href: '/', label: 'Genel bakış' },
          { href: '/basvurular', label: 'Başvurular', areas: ['members'], waiting: 'applications' },
          { href: '/uyeler', label: 'Üyeler', areas: ['members'], owns: '/cms/collections/members' },
          { href: '/uyeler/aktarim', label: 'Excel listesi', areas: ['members'], also: 'payments', waiting: 'imported' },
          { href: '/mesajlar', label: 'Mesajlar', areas: ['members'], waiting: 'messages' },
        ],
      },
      { label: 'Aidat', places: [{ href: '/aidat', label: 'Ödemeler', areas: ['payments'] }, { href: '/aidat/bekleyenler', label: 'Ödeme bekleyenler', areas: ['payments'], also: 'members' }, { href: '/aidat/sponsorlar', label: 'Sponsor ödemeleri', areas: ['payments'] }] },
      { label: 'Maç ve etkinlik', places: [{ href: '/maclar', label: 'Maçlar', areas: ['tickets'] }, { href: '/etkinlikler', label: 'Etkinlik kayıtları', areas: ['door'] }] },
      {
        label: 'Kurallar', places: [
          collection('fees', 'Aidat tutarları', 'rules'), global('payment-details', 'Banka hesabı', 'rules'), global('renewal-rules', 'Yenileme hatırlatmaları', 'rules'),
          global('application-form', 'Başvuru formu', 'rules'), global('identity-rules', 'Kimlik fotokopisi', 'rules'), global('messages', 'Mesaj metinleri', 'rules'),
        ],
      },
    ],
  },
  {
    key: 'content', label: 'İçerik', groups: [
      { label: 'İçerik', places: [{ href: '/cms', label: 'İçerik özeti', areas: ['content', 'settings'] }, global('home', 'Ana sayfa', 'content'), collection('news', 'Haberler', 'content'), collection('events', 'Etkinlikler', 'content'), collection('club-news', 'Kulüp haberleri', 'content'), collection('pages', 'Sayfalar', 'content'), global('story', '20 yılın hikâyesi', 'content'), collection('sponsors', 'Sponsorlar', 'content'), collection('benefits', 'Üye avantajları', 'content'), collection('photos', 'Fotoğraflar', 'content'), collection('documents', 'Belgeler', 'content')] },
      {
        label: 'Site ayarları', places: [
          global('site-settings', 'Dernek ve görünüm', 'settings'), global('menus', 'Menüler', 'settings'), global('site-texts', 'Sabit metinler', 'settings'), global('content-texts', 'Haber ve sayfa metinleri', 'settings'),
          global('event-texts', 'Etkinlik metinleri', 'settings'), global('member-texts', 'Üye kartı ve üyelik metinleri', 'settings'), global('application-texts', 'Başvuru formu metinleri', 'settings'), global('club-news-source', 'Kulüp haber kaynağı', 'settings'), global('match-source', 'Maç kaynağı', 'settings'),
        ],
      },
    ],
  },
  {
    key: 'system', label: 'Sistem', groups: [
      { label: 'Sistem', places: [{ href: '/sistem/kullanicilar', label: 'Kullanıcılar', areas: ['system'] }, { href: '/sistem/roller', label: 'Roller', areas: ['system'] }, { href: '/sistem/kayitlar', label: 'Kayıtlar', areas: ['system'] }] },
    ],
  },
];

/** Only what this person can open. The pages check again for themselves. */
export function openTo(sees: (area: Area) => boolean): Section[] {
  const open = ({ areas, also }: Place) => (!areas || areas.some(sees)) && (!also || sees(also));
  return SECTIONS.map((section) => ({ ...section, groups: section.groups.map((group) => ({ ...group, places: group.places.filter(open) })).filter(({ places }) => places.length) })).filter(({ groups }) => groups.length);
}

const START = ['/', '/cms'];
const covers = (address: string, path: string) => path === address || (!START.includes(address) && path.startsWith(`${address}/`));

/** The place a page belongs to. The longest address wins: /aidat/bekleyenler is not /aidat. */
export function placeOf(sections: Section[], path: string) {
  const all = sections.flatMap((section) => section.groups.flatMap(({ places }) => places.map((place) => ({ section, place }))));
  return all.filter(({ place }) => covers(place.href, path) || (place.owns && covers(place.owns, path))).sort((a, b) => b.place.href.length - a.place.href.length)[0];
}
