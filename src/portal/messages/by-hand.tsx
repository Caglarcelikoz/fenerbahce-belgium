import { Form } from '@/portal/form';
import { whatsappLink } from '@/shared/messages/whatsapp';
import { sentByHandStep } from './actions';

/** A message to someone without email, which a Board User sends with WhatsApp. */
export const ByHand = ({ id, phone, text }: { id: number; phone?: string | null; text: string }) => (
  <div className="mt-1 grid grid-cols-1 gap-3 wrap-anywhere rounded-lg bg-back p-3.5">
    <p className="text-sm whitespace-pre-wrap">{text}</p>
    <div className="flex flex-wrap gap-2.5">
      <a className="button" href={whatsappLink(phone, text)} target="_blank" rel="noreferrer">WhatsApp’ta aç</a>
      <Form action={sentByHandStep} button="Gönderdim" quiet><input type="hidden" name="id" value={id} /></Form>
    </div>
  </div>
);
