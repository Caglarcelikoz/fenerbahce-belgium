import type { Payload } from 'payload';
import { type Facts, matchTitle, momentOf, type Sport, US } from '@/shared/matches/labels';

/** Invented matches, for this computer only. */
export async function seedMatches(payload: Payload) {
  const day = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const match = (sport: Sport, days: number, time: string, home: string, away: string, competition: string, score?: [number, number]) => {
    const facts: Facts = { kickoff: momentOf(day(days), time), timeKnown: !!time, home, away, competition, venue: home === US ? 'Örnek Salonu, İstanbul' : null, homeScore: score?.[0] ?? null, awayScore: score?.[1] ?? null, state: score ? 'played' : 'scheduled' };
    return payload.create({ collection: 'matches', data: { sport, ...facts, title: matchTitle(facts), corrected: [], hidden: false } });
  };
  await match('football', -9, '18:00', US, 'Örnekspor', 'Türkiye Kupası', [3, 1]);
  await match('football', 12, '18:30', 'Hayalispor', US, 'Türkiye Kupası');
  await match('basketball', 5, '19:00', US, 'Deneme Basket', 'Türkiye Basketbol Ligi');
  await match('volleyball', 20, '', 'Uydurma Voleybol', US, 'Sultanlar Ligi');
}
