import { sql } from '@payloadcms/db-postgres';
import { APIError, type PayloadRequest } from 'payload';
import { databaseOf } from '@/shared/database';
import { MAIN } from '@/shared/languages/languages';

/** A screen of the CMS that shows this file. */
export type Use = { kind: string; title: string; href: string };

const KINDS = { news: 'Haber', events: 'Etkinlik', pages: 'Sayfa', story: '20 yılın hikâyesi', sponsors: 'Sponsor' } as const;
type Row = { kind: keyof typeof KINDS; id: number; title: string | null };

const named = (rows: unknown): Use[] => (rows as Row[]).map(({ kind, id, title }) => ({ kind: KINDS[kind], title: title || 'Başlıksız', href: kind === 'story' ? '/cms/globals/story' : `/cms/collections/${kind}/${id}` }));

/** Everywhere this photo stands: on top of news, an event or a page, inside their text in any language, in the story, and as a logo. */
export async function usesOfPhoto(req: PayloadRequest, id: number): Promise<Use[]> {
  const db = await databaseOf(req.payload, req);
  const inText = sql`jsonb_build_object('id', ${id}::int)`;
  const { rows } = await db.execute(sql`
    SELECT 'news' AS kind, n.id, t.title FROM news n LEFT JOIN news_locales t ON t._parent_id = n.id AND t._locale = ${MAIN}
      WHERE n.photo_id = ${id} OR EXISTS (SELECT 1 FROM news_locales w WHERE w._parent_id = n.id AND jsonb_path_exists(w.body, '$.** ? (@.type == "upload" && @.value == $id)', ${inText}))
    UNION ALL
    SELECT 'pages', p.id, t.title FROM pages p LEFT JOIN pages_locales t ON t._parent_id = p.id AND t._locale = ${MAIN}
      WHERE p.photo_id = ${id} OR EXISTS (SELECT 1 FROM pages_locales w WHERE w._parent_id = p.id AND jsonb_path_exists(w.body, '$.** ? (@.type == "upload" && @.value == $id)', ${inText}))
    UNION ALL
    SELECT 'events', e.id, t.title FROM events e LEFT JOIN events_locales t ON t._parent_id = e.id AND t._locale = ${MAIN}
      WHERE e.photo_id = ${id} OR EXISTS (SELECT 1 FROM events_locales w WHERE w._parent_id = e.id AND jsonb_path_exists(w.body, '$.** ? (@.type == "upload" && @.value == $id)', ${inText}))
    UNION ALL
    SELECT 'story', m._parent_id, m.year || ' · ' || coalesce(t.title, '') FROM story_moments m LEFT JOIN story_moments_locales t ON t._parent_id = m.id AND t._locale = ${MAIN} WHERE m.photo_id = ${id}
    UNION ALL
    SELECT 'sponsors', id, name FROM sponsors WHERE logo_id = ${id}
    ORDER BY 1, 2`);
  return named(rows);
}

export async function usesOfDocument(req: PayloadRequest, id: number): Promise<Use[]> {
  const db = await databaseOf(req.payload, req);
  const { rows } = await db.execute(sql`
    SELECT DISTINCT 'pages' AS kind, p.id, t.title FROM pages_rels r JOIN pages p ON p.id = r.parent_id LEFT JOIN pages_locales t ON t._parent_id = p.id AND t._locale = ${MAIN}
    WHERE r.documents_id = ${id} ORDER BY p.id`);
  return named(rows);
}

/** Stops the removal of a file that visitors still see, and says where it is. */
export function refuseWhenUsed(uses: Use[], what: string) {
  if (!uses.length) return;
  const places = uses.slice(0, 5).map(({ kind, title }) => `${kind} “${title}”`).join(', ');
  throw new APIError(`${what} sitede kullanılıyor: ${places}${uses.length > 5 ? ` ve ${uses.length - 5} yer daha` : ''}. Önce oradan çıkar, sonra sil.`, 400, null, true);
}
