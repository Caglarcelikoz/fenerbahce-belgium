import type { Payload } from 'payload';
import { MAIN } from '@/shared/languages/languages';

// Invented companies, for this computer only. The last one has no logo on purpose.

const logo = (name: string, colour: string, shape: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><g fill="${colour}">${shape}<text x="112" y="74" font-family="Helvetica, Arial, sans-serif" font-size="34" font-weight="700">${name}</text></g></svg>`;
const SPONSORS = [
  { name: 'Örnek Fırın', sector: ['Fırın', 'Bakkerij'], city: 'Gent', colour: '#A4501C', shape: '<path d="M20 78q0-44 36-44t36 44z"/>', amount: 500, state: 'paid' },
  { name: 'Lale Deneme', sector: ['Seyahat', 'Reizen'], city: 'Brüksel', colour: '#C0214B', shape: '<path d="M56 24q34 20 22 62H34q-12-42 22-62z"/>', amount: 750, state: 'pledged' },
  { name: 'Örnek Bouw', sector: ['İnşaat', 'Bouw'], city: 'Genk', colour: '#33363F', shape: '<path d="M22 90V52l34-26 34 26v38z"/>', amount: 1000, state: 'cancelled' },
  { name: 'Deneme Optik', sector: ['Optik', 'Optiek'], city: 'Antwerpen', colour: null, shape: '', amount: 300, state: 'paid' },
] as const;
const BENEFITS = [{ of: 0, big: ['%10', '10%'], text: ['Hafta sonu kahvaltısında', 'Op het weekendontbijt'] }, { of: 1, big: ['50 €', '€ 50'], text: ['İstanbul uçuşlarında indirim', 'Korting op vluchten naar Istanbul'] }, { of: 3, big: ['%20', '20%'], text: ['Gözlük camlarında', 'Op brillenglazen'] }];

export async function seedSponsors(payload: Payload) {
  const year = new Date().getFullYear();
  const ids: number[] = [];
  for (const [i, { name, sector, city, colour, shape, amount, state }] of SPONSORS.entries()) {
    const data = Buffer.from(logo(name, colour ?? '', shape));
    const file = { data, name: `logo-${i}.svg`, mimetype: 'image/svg+xml', size: data.length };
    const photo = colour ? (await payload.create({ collection: 'photos', locale: MAIN, data: { alt: `${name} logosu`, people: 'none' }, file })).id : null;
    const { id } = await payload.create({ collection: 'sponsors', locale: MAIN, data: { name, sector: sector[0], city, logo: photo, link: 'https://example.com', position: (i + 1) * 10, visible: true } });
    await payload.update({ collection: 'sponsors', id, locale: 'nl', data: { sector: sector[1] } });
    await payload.create({ collection: 'sponsor-contributions', data: { sponsor: id, year, amount, state, paidOn: state === 'paid' ? new Date(Date.now() - 86_400_000).toISOString() : null, agreed: 'Panoda logo' } });
    ids.push(id);
  }
  for (const [i, { of, big, text }] of BENEFITS.entries()) {
    const { id } = await payload.create({ collection: 'benefits', locale: MAIN, data: { sponsor: ids[of], big: big[0], text: text[0], position: (i + 1) * 10, visible: true } });
    await payload.update({ collection: 'benefits', id, locale: 'nl', data: { big: big[1], text: text[1] } });
  }
}
