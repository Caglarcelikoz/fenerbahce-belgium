'use client';

import { useFormFields, useLocale } from '@payloadcms/ui';
import { isLanguage, MAIN } from '@/shared/languages/languages';
import { definition, examples, fill, firstWords, type Message, PLACEHOLDERS, unknownIn } from '@/shared/messages/messages';

/** Which words fill themselves in, and how the message looks with an example. */
export function MessagePreview({ message }: { message: Message }) {
  const { code } = useLocale();
  const first = firstWords(message, isLanguage(code) ? code : MAIN);
  const [subject, text] = useFormFields(([fields]) => [fields?.[`${message}Subject`]?.value, fields?.[`${message}Text`]?.value]).map((value) => (typeof value === 'string' ? value : ''));
  const unknown = [...new Set([...unknownIn(message, subject), ...unknownIn(message, text)])];
  const show = (words: string) => fill(words, examples(message));
  return (
    <div style={{ display: 'grid', gap: 12, marginBottom: 12 }}>
      <div>
        <b>Kendiliğinden dolan alanlar</b>
        <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {definition(message).uses.map((name) => <li key={name}><code>{`{${name}}`}</code> {PLACEHOLDERS[name].label}</li>)}
        </ul>
      </div>
      {unknown.length > 0 && <p role="alert" style={{ margin: 0, padding: '10px 12px', borderRadius: 6, background: '#FCE9EA', color: '#A81420' }}>Uyarı: {unknown.join(', ')} bilinmiyor ve dolmaz.</p>}
      <section aria-label={`${definition(message).name}: önizleme`} style={{ maxWidth: 560, borderTop: '8px solid #FFD400', borderRadius: 10, background: '#fff', color: '#07132F', boxShadow: '0 0 0 1px #C9CFDD', padding: '16px 20px', overflowWrap: 'anywhere' }}>
        <b style={{ display: 'block', marginBottom: 10 }}>{show(subject || first.subject)}</b>
        <div style={{ whiteSpace: 'pre-wrap' }}>{show(text || first.text)}</div>
      </section>
    </div>
  );
}
