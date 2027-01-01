import Link from 'next/link';
import { dateText } from '@/shared/members/labels';
import type { Language } from '@/shared/languages/languages';
import { fill } from '@/shared/messages/messages';
import { payCode } from '@/shared/payments/pay-link';
import type { Texts } from '@/shared/site-settings/texts';

/** What happens without a payment, in the same plain words everywhere (M10). */
export const payWarning = (texts: Texts, validUntil: string | null | undefined, lapsed: boolean) =>
  validUntil ? fill(lapsed ? texts.payWarnEnded : texts.payWarnEnds, { tarih: dateText(validUntil) }) : texts.payWarnFirst;

export const Renewal = ({ member, validUntil, lapsed, texts, language }: { member: number; validUntil?: string | null; lapsed: boolean; texts: Texts; language: Language }) => (
  <div className="grid justify-items-start gap-4 rounded-xl bg-yellow px-5 py-4">
    <p className="text-lg font-semibold">{payWarning(texts, validUntil, lapsed)}</p>
    <Link className="button" href={`/${language}/odeme/${payCode(member)}`} prefetch={false}>{texts.mePay}</Link>
  </div>
);
