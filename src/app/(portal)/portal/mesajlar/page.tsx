import Link from 'next/link';
import type { Where } from 'payload';
import { Form } from '@/portal/form';
import { sentByHandStep, tryAgainStep, trySendStep } from '@/portal/messages/actions';
import { mayI, payloadClient, requireLevel } from '@/portal/session';
import { Top } from '@/portal/top';
import { MESSAGE_STATES, type MessageState } from '@/shared/collections/messages';
import { isLanguage, LANGUAGES_IN_TURKISH } from '@/shared/languages/languages';
import { definition, isMessage, MEMBER_MESSAGES } from '@/shared/messages/messages';
import { whatsappLink } from '@/shared/messages/whatsapp';

export const metadata = { title: 'Mesajlar' };

const time = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Brussels' });
const TONE: Record<MessageState, string> = { sent: 'text-green', failed: 'text-red', waiting: 'text-muted', 'by-hand': 'text-[#5C4700]' };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireLevel('members', 'view');
  const [payload, mayEdit, seesTexts, mayTry, query] = [await payloadClient(), await mayI('members', 'edit'), await mayI('rules', 'view'), await mayI('rules', 'edit'), await searchParams];
  const get = (name: string) => (typeof query[name] === 'string' ? query[name].trim().slice(0, 100) : '');
  const person = get('kisi');
  const state = Object.keys(MESSAGE_STATES).find((name) => name === get('durum')) ?? '';

  const and: Where[] = [];
  if (person) and.push({ or: [{ name: { like: person } }, { email: { like: person } }] });
  if (state) and.push({ status: { equals: state } });
  const page = Math.min(Math.max(Math.trunc(Number(get('sayfa'))) || 1, 1), 10_000);
  const found = await payload.find({ collection: 'sent-messages', where: { and }, sort: ['-createdAt', '-id'], limit: 50, page, depth: 0, user: me, overrideAccess: false });
  // Only who has to send a message by hand gets to see its text.
  const byHand = found.docs.filter(({ status }) => mayEdit && status === 'by-hand').map(({ id }) => id);
  const { docs: withText } = byHand.length ? await payload.find({ collection: 'sent-messages', where: { id: { in: byHand } }, pagination: false, depth: 0, select: { text: true } }) : { docs: [] };
  const texts = new Map(withText.map(({ id, text }) => [id, text ?? '']));

  const link = (number: number) => `/mesajlar?${new URLSearchParams(Object.entries({ kisi: person, durum: state, sayfa: String(number) }).filter(([, value]) => value))}`;
  return (
    <>
      <Top current="/mesajlar" />
      <main className="page">
        <div>
          <h1>Mesajlar</h1>
          <p className="text-sm text-muted">Kime hangi otomatik mesaj gitti. E-postası olmayanlara mesajı sen WhatsApp ile gönderirsin.</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Payload has its own root layout, so this is always a full page load */}
        {seesTexts && <p className="links"><a href="/cms/globals/messages">Mesaj metinleri</a></p>}
        {mayTry && (
          <details className="card block py-3">
            <summary>Kendine deneme gönder</summary>
            <div className="pt-2 pb-3"><Form action={trySendStep} button="Deneme gönder" quiet>
              <div className="fields">
                <label>Mesaj<select name="message">{MEMBER_MESSAGES.map((key) => <option key={key} value={key}>{definition(key).name}</option>)}</select></label>
                <label>Dil<select name="language">{Object.entries(LANGUAGES_IN_TURKISH).map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
              </div>
            </Form></div>
          </details>
        )}
        <form className="card">
          <div className="fields">
            <label>Ad veya e-posta<input name="kisi" defaultValue={person} maxLength={100} /></label>
            <label>Durum<select name="durum" defaultValue={state}><option value="">Hepsi</option>{Object.entries(MESSAGE_STATES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <button>Filtrele</button>
          </div>
        </form>
        {found.docs.length === 0 ? <p className="card">Mesaj bulunamadı.</p> : (
          <ul className="card gap-0 py-2">
            {found.docs.map((row) => (
              <li key={row.id} className="grid grid-cols-1 gap-x-3.5 gap-y-1 border-t border-line py-3 wrap-anywhere first:border-0 sm:grid-cols-[150px_minmax(0,1fr)]">
                <time className="text-muted tabular-nums" dateTime={row.createdAt}>{time.format(new Date(row.createdAt))}</time>
                <div className="grid gap-1">
                  <div><b>{row.name}</b> · {isMessage(row.message) ? definition(row.message).name : row.message} · <span className={`font-semibold ${TONE[row.status]}`}>{MESSAGE_STATES[row.status]}</span></div>
                  <span className="text-sm text-muted">{row.email ?? row.phone ?? 'E-posta ve telefon yok'} · {isLanguage(row.language) ? LANGUAGES_IN_TURKISH[row.language] : row.language}</span>
                  {row.error && row.status !== 'sent' && <span className="text-sm">{row.error}</span>}
                  {mayEdit && row.status === 'failed' && <div className="justify-self-start"><Form action={tryAgainStep} button="Tekrar gönder" quiet><input type="hidden" name="id" value={row.id} /></Form></div>}
                  {texts.has(row.id) && (
                    <div className="mt-1 grid gap-3 rounded-lg bg-back p-3.5">
                      <p className="text-sm whitespace-pre-wrap">{texts.get(row.id)}</p>
                      <div className="flex flex-wrap gap-2.5">
                        <a className="button" href={whatsappLink(row.phone, texts.get(row.id)!)} target="_blank" rel="noreferrer">WhatsApp’ta aç</a>
                        <Form action={sentByHandStep} button="Gönderdim" quiet><input type="hidden" name="id" value={row.id} /></Form>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {found.totalPages > 1 && (
          <nav className="links" aria-label="Sayfalar">
            {found.hasPrevPage && <Link href={link(page - 1)}>Daha yeni</Link>}
            <span>Sayfa {page} / {found.totalPages}</span>
            {found.hasNextPage && <Link href={link(page + 1)}>Daha eski</Link>}
          </nav>
        )}
      </main>
    </>
  );
}
