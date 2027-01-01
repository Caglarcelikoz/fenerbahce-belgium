import type { Payload } from 'payload';

/** Invented headlines, for this computer only. */
export async function seedClubNews(payload: Payload) {
  const day = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const headlines = [
    { title: 'Örnek başlık: antrenmandan notlar', publishedOn: day(0), origin: 'source', guid: 'example-1' },
    { title: 'Örnek başlık: kadın basketbol takımımız deplasmanda kazandı', publishedOn: day(1), origin: 'source', guid: 'example-2' },
    { title: 'Örnek başlık: yeni sezon formaları tanıtıldı', publishedOn: day(3), origin: 'hand', featured: true },
  ] as const;
  for (const headline of headlines) await payload.create({ collection: 'club-news', data: { link: 'https://www.fenerbahce.org/', visible: true, ...headline } });
}
