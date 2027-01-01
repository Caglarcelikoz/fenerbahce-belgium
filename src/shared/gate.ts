import { createHmac, timingSafeEqual } from 'node:crypto';

// Until launch (FB-38) everything online stays behind one shared password. On a builder's computer there is no gate.

type Settings = Record<string, string | undefined>;
/** `locked`: online without a usable password, so nothing is shown at all. */
export type Gate = { state: 'open' } | { state: 'locked' } | { state: 'closed'; password: string; pass: string };

export const GATE_PATH = '/onizleme';
export const GATE_COOKIE = 'onizleme';
export const GATE_DAYS = 30;
export const SHORTEST = 16; // there is no limit on attempts, so a short password could be guessed

export function gateFor({ VERCEL, SITE_OPEN, SITE_PASSWORD, PAYLOAD_SECRET }: Settings): Gate {
  if (SITE_OPEN === 'yes' || (!VERCEL && !SITE_PASSWORD)) return { state: 'open' };
  if (!PAYLOAD_SECRET || !SITE_PASSWORD || SITE_PASSWORD.length < SHORTEST) return { state: 'locked' };
  // Another password makes every earlier pass worthless.
  return { state: 'closed', password: SITE_PASSWORD, pass: digest(PAYLOAD_SECRET, `gate:${SITE_PASSWORD}`) };
}

const digest = (key: string, text: string) => createHmac('sha256', key).update(text).digest('hex');

/** Takes equally long for every wrong answer. */
export const same = (given: string | undefined, right: string) => timingSafeEqual(Buffer.from(digest('same', given ?? '')), Buffer.from(digest('same', right)));

/** Where someone wanted to go. Never another website. */
export function ownAddress(wanted: string | null, base: string) {
  const start = new URL('/', base);
  if (!wanted?.startsWith('/')) return start;
  try {
    const url = new URL(wanted, base);
    return url.origin === start.origin && url.pathname !== GATE_PATH ? url : start;
  } catch {
    return start;
  }
}

export const escape = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);

/** A page of its own, because nothing of the site may load before the password. */
export const gatePage = ({ next, wrong }: { next: string; wrong: boolean }) => `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Önizleme</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;display:grid;place-content:center;justify-items:center;padding:24px 16px;background:#EEF1F7;color:#07132F;font:16px/1.5 "Helvetica Neue",Arial,sans-serif}
main{width:min(420px,100vw - 32px);padding:26px 24px;border-top:8px solid #FFD400;border-radius:14px;background:#fff}
h1{margin:0 0 8px;font-size:26px;line-height:1.2}p{margin:0 0 16px;color:#4B556B}
label{display:grid;gap:5px;font-weight:600}
input,button{width:100%;min-height:48px;border-radius:8px;font:inherit}
input{padding:0 12px;border:1.5px solid #7E879B}
button{margin-top:14px;border:0;background:#07132F;color:#fff;font-weight:700;cursor:pointer}
:focus-visible{outline:3px solid #2F6BFF;outline-offset:2px}
.wrong{padding:11px 13px;border-radius:8px;background:#FCE9EA;color:#A81420}
</style></head><body><main>
<h1>Önizleme</h1><p>Site henüz yayında değil. Devam etmek için ortak parolayı yaz.</p>
${wrong ? '<p class="wrong" role="alert">Parola hatalı. Tekrar dene.</p>' : ''}
<form method="post" action="${GATE_PATH}"><input type="hidden" name="next" value="${escape(next)}">
<label>Parola<input name="password" type="password" autocomplete="current-password" required autofocus></label><button>Devam et</button></form>
</main></body></html>`;
