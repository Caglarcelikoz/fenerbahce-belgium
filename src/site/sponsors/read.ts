import 'server-only';
import config from '@payload-config';
import { getPayload } from 'payload';
import { type Language, pick, type Translated } from '@/shared/languages/languages';
import { keep } from '@/site/content';
import { type Photo, photosOf } from '@/site/news/read';

type Words = ReturnType<typeof pick>;
export type Sponsor = { id: number; name: string; city: string; sector: Words; text: Words; link: string | null; logo: Photo | null };
export type Benefit = { id: number; big: Words; text: Words; sponsor: Sponsor };

/** Everyone who is shown, and the benefits that belong to them. */
export const sponsorsAndBenefits = keep('sponsors', async (language: Language) => {
  const payload = await getPayload({ config });
  const all = { where: { visible: { equals: true } }, sort: ['position', 'id'], locale: 'all', depth: 0, pagination: false } as const;
  const [{ docs }, { docs: benefits }] = await Promise.all([payload.find({ collection: 'sponsors', ...all, sort: [...all.sort] }), payload.find({ collection: 'benefits', ...all, sort: [...all.sort] })]);
  const logos = await photosOf(payload, docs.map(({ logo }) => logo), language);
  const words = (value: unknown) => pick((value ?? {}) as Translated, language);
  const sponsors = docs.map(({ id, name, city, sector, text, link, logo }): Sponsor => ({ id, name, city: city ?? '', sector: words(sector), text: words(text), link: link || null, logo: logos[String(logo)] ?? null }));
  return {
    sponsors,
    benefits: benefits.flatMap(({ id, big, text, sponsor }): Benefit[] => {
      const shown = sponsors.find((one) => one.id === sponsor);
      return shown && words(big).text ? [{ id, big: words(big), text: words(text), sponsor: shown }] : [];
    }),
  };
});
