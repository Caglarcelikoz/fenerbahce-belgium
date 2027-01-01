import type { Payload } from 'payload';
import { momentOf } from '@/shared/matches/labels';
import { join } from '@/shared/events/registrations';
import { MAIN } from '@/shared/languages/languages';
import { text, body, p, seedPhoto } from './news';

/** Invented events, for this computer only. */
export async function seedEvents(payload: Payload) {
  const at = (days: number, time: string) => momentOf(new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10), time);
  const hall = await seedPhoto(payload, 'salon.jpg', 'Sarı lacivert süslenmiş salon', 7, 60);
  const { docs: [match] } = await payload.find({ collection: 'matches', where: { kickoff: { greater_than: new Date().toISOString() } }, sort: 'kickoff', limit: 1, depth: 0 });
  const online = { state: 'published' } as const;
  const { id: watch } = await payload.create({
    collection: 'events', locale: MAIN,
    data: { ...online, title: 'Maçı birlikte izliyoruz', photo: hall, startsAt: at(5, '18:00'), place: 'Dernek lokali, Brüksel', address: 'Örnek Sokak 1, 1000 Brüksel', match: match?.id, capacity: 60, perPerson: 4, body: body(p(text('Kapılar maçtan bir saat önce açılır. Çay bizden.'))) },
  });
  await payload.update({ collection: 'events', id: watch, locale: 'nl', data: { ...online, title: 'We kijken samen naar de match', body: body(p(text('De deuren gaan een uur voor de match open. De thee is van ons.'))) } });
  const { id: gala } = await payload.create({
    collection: 'events', locale: MAIN,
    data: {
      ...online, title: '20. yıl galası', startsAt: at(40, '19:30'), place: 'Örnek Salonu, Gent', address: 'Örnek Cadde 20, 9000 Gent', capacity: 3, perPerson: 2, price: 45, cancelUntil: at(33, '23:45'), body: body(p(text('Yemek, müzik ve yirmi yılın fotoğrafları.'))),
      questions: [{ label: 'Hangi yemeği istersin?', kind: 'choice', required: true, visible: true, choices: [{ label: 'Et' }, { label: 'Balık' }, { label: 'Vejetaryen' }] }, { label: 'Alerjin var mı?', kind: 'text', visible: true }],
    },
  });
  await payload.create({ collection: 'events', locale: MAIN, data: { ...online, title: 'Üyelere özel kahvaltı', startsAt: at(12, '10:00'), place: 'Dernek lokali, Brüksel', membersOnly: true, perPerson: 1, body: body(p(text('Yılın ilk kahvaltısı.'))) } });
  await payload.create({ collection: 'events', locale: MAIN, data: { ...online, title: 'Kış buluşması', startsAt: at(-20, '19:00'), place: 'Dernek lokali, Brüksel', perPerson: 4, body: body(p(text('Geçen ayın buluşması.'))) } });
  await payload.create({ collection: 'events', locale: MAIN, data: { title: 'Kadıköy yolculuğu', startsAt: at(60, '06:00'), place: 'Brüksel Havalimanı', perPerson: 4, body: body(p(text('Henüz taslak.'))) } });
  const guest = (event: number, name: string, places: number, meal?: string) =>
    join(payload, { event, language: MAIN, places, answers: meal ? [{ question: 'Hangi yemeği istersin?', answer: meal }] : [], who: { name, email: `${name.split(' ')[0].toLowerCase()}@example.com`, source: 'seed' } });
  await guest(watch, 'Misafir Deneme', 2);
  await guest(gala, 'Gala Deneme', 2, 'Balık');
  await guest(gala, 'Bekleyen Deneme', 2, 'Et');
}
