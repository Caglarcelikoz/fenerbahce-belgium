import { sql } from '@payloadcms/db-postgres';
import { createLocalReq, type Payload } from 'payload';
import { giveFile, storeFile } from '@/shared/files/private-files';
import { saveNumber } from '@/shared/identity/records';
import type { Language } from '@/shared/languages/languages';
import { storedDay, today } from '@/shared/members/periods';
import type { Province } from '@/shared/members/places';
import { together } from '@/shared/members/register';
import { queueMessage } from '@/shared/messages/send';
import { addReferences } from '@/shared/references/references';
import { fingerprint } from '@/shared/secrets';
import type { Problems, readApplication } from './read';

const ANSWER_WITHIN_DAYS = 7;
/** Per hour. High, because at a meeting many people share one connection. */
const PER_SOURCE = 25;
/** Per day. The confirmation goes to an address that nobody checked, so it must not become a way to bother someone. */
const PER_ADDRESS = 3;
const PER_DAY = 300;

type Application = ReturnType<typeof readApplication> & {
  answers: { question: string; answer: string }[];
  key: string;
  source: string;
  language: Language;
  bylawsVersion: string;
  portrait: Buffer;
  copy: Buffer;
};

const alreadyHere = async (payload: Payload, key: string) => (await payload.count({ collection: 'applications', where: { key: { equals: key } } })).totalDocs > 0;

async function tooMany(payload: Payload, source: string, email: string) {
  const { rows: [row] } = await payload.db.drizzle.execute(sql`
    SELECT count(*) FILTER (WHERE source = ${source} AND created_at > now() - interval '1 hour') >= ${PER_SOURCE}
      OR count(*) FILTER (WHERE email = ${email}) >= ${PER_ADDRESS} OR count(*) >= ${PER_DAY} AS full
    FROM applications WHERE created_at > now() - interval '1 day'`);
  return row.full === true;
}

/** Takes in an application that `readApplication` found complete. All of it is saved, or nothing. Sent twice, the second one does nothing. */
export async function receive(payload: Payload, { data: { references, ...data }, numbers, answers, key, language, bylawsVersion, ...rest }: Application): Promise<{ done: true } | { problems: Problems } | { tooMany: true }> {
  if (await alreadyHere(payload, key)) return { done: true };
  const source = fingerprint('source', rest.source);
  if (await tooMany(payload, source, data.email)) return { tooMany: true };

  // Whatever is left behind when this stops halfway belongs to nobody and is gone within two hours.
  const [portrait, copy] = [await storeFile(payload, 'portrait', rest.portrait), await storeFile(payload, 'identity', rest.copy)];
  if (!portrait || !copy) return { problems: { ...(!portrait && { portrait: 'photo' }), ...(!copy && { copy: 'copy' }) } };

  const req = await createLocalReq({}, payload);
  try {
    await together(req, async () => {
      const application = await payload.create({
        collection: 'applications', depth: 0, req,
        data: { ...data, birthDate: storedDay(data.birthDate), province: data.province as Province | null, country: data.country as 'BE', language, answers, bylawsVersion, key, source },
      });
      const { id } = application;
      const owner = { application: id };
      await giveFile(payload, portrait, owner, req);
      await giveFile(payload, copy, owner, req);
      for (const { kind, number } of numbers) await saveNumber(payload, req, owner, kind, number);
      const dueOn = storedDay(new Date(Date.parse(today()) + ANSWER_WITHIN_DAYS * 86_400_000).toISOString().slice(0, 10));
      await payload.create({ collection: 'tasks', data: { title: 'Yeni üyelik başvurusunu incele', link: `/basvurular/${id}`, dueOn, done: false }, req });
      await queueMessage(payload, { message: 'applicationReceived', cause: String(id), to: { name: `${data.firstName} ${data.lastName}`, email: data.email, phone: data.phone, language }, values: { ad: data.firstName }, req });
      await addReferences(payload, req, application, references);
    });
  } catch (error) {
    if (!(await alreadyHere(payload, key))) throw error; // else the same form arrived twice at the same moment
  }
  return { done: true };
}

/** Every hour. Where an application came from only matters while it can still count against the limit. */
export const forgetSources = (payload: Payload) => payload.db.drizzle.execute(sql`UPDATE applications SET source = NULL WHERE source IS NOT NULL AND created_at < now() - interval '1 day'`);
