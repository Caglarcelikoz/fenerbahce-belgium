import type { Language } from '@/shared/languages/languages';

/** The words of news and of pages. On a page of their own in the CMS, because one page holds fewer than 100 translated fields. */
export const CONTENT_TEXTS = {
  neTitle: { tr: 'Haberler', nl: 'Nieuws', fr: 'Actualités', en: 'News' },
  neText: { tr: 'Dernekten haberler: maç geceleri, etkinlikler ve deplasmanlar.', nl: 'Nieuws van de vereniging: matchavonden, activiteiten en verplaatsingen.', fr: 'Les nouvelles de l’association : soirées de match, activités et déplacements.', en: 'News from the association: match nights, events and away trips.' },
  neAssociation: { tr: 'Dernek', nl: 'Vereniging', fr: 'Association', en: 'Association' },
  neEvent: { tr: 'Etkinlik', nl: 'Activiteit', fr: 'Activité', en: 'Event' },
  neMatch: { tr: 'Maç', nl: 'Match', fr: 'Match', en: 'Match' },
  neAway: { tr: 'Deplasman', nl: 'Verplaatsing', fr: 'Déplacement', en: 'Away trip' },
  neEmpty: { tr: 'Henüz haber yok.', nl: 'Er is nog geen nieuws.', fr: 'Il n’y a pas encore d’actualités.', en: 'There is no news yet.' },
  neShare: { tr: 'WhatsApp’ta paylaş', nl: 'Deel op WhatsApp', fr: 'Partager sur WhatsApp', en: 'Share on WhatsApp' },
  neAll: { tr: 'Tüm haberler', nl: 'Alle berichten', fr: 'Toutes les actualités', en: 'All news' },
  neNewer: { tr: 'Daha yeni', nl: 'Nieuwere berichten', fr: 'Plus récentes', en: 'Newer' },
  neOlder: { tr: 'Daha eski', nl: 'Oudere berichten', fr: 'Plus anciennes', en: 'Older' },
  neVideo: { tr: 'Videoyu oynat', nl: 'Video afspelen', fr: 'Lire la vidéo', en: 'Play video' },
  neVideoText: { tr: 'Video YouTube’dan yüklenir. YouTube bu sırada çerez kullanabilir.', nl: 'De video komt van YouTube. YouTube kan dan cookies gebruiken.', fr: 'La vidéo vient de YouTube, qui peut alors utiliser des cookies.', en: 'The video comes from YouTube, which may then use cookies.' },
  pgDocuments: { tr: 'Belgeler', nl: 'Documenten', fr: 'Documents', en: 'Documents' },
  pgStory: { tr: 'Derneğimizin hikâyesi', nl: 'Het verhaal van onze vereniging', fr: 'L’histoire de notre association', en: 'The story of our association' },
} satisfies Record<string, Record<Language, string>>;

export type ContentTextKey = keyof typeof CONTENT_TEXTS;
export const CONTENT_TEXT_KEYS = Object.keys(CONTENT_TEXTS) as ContentTextKey[];
export type ContentTexts = Record<ContentTextKey, string>;
