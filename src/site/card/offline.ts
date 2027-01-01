import { escape } from '@/shared/gate';
import type { Language } from '@/shared/languages/languages';
import type { MemberTexts } from '@/shared/site-settings/member-texts';

type Card = { language: Language; texts: MemberTexts; colours: { navy: string; yellow: string }; name: string; number: string; photo: string | null; qr: { size: number; path: string } };

/** The card in one file, so it opens from the phone itself. It says nothing about the status. */
export const offlineCard = ({ language, texts, colours, name, number, photo, qr }: Card) => `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><meta name="theme-color" content="${colours.navy}"><title>${escape(texts.caTitle)}</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100svh;padding:20px 18px;display:grid;justify-items:center;align-content:start;gap:16px;background:#fff;color:${colours.navy};font:16px/1.5 "Helvetica Neue",Arial,sans-serif}
main{width:min(420px,100%);border:2px solid ${colours.navy};border-radius:16px;overflow:hidden}
.status{margin:0;padding:14px 20px;background:#D3DCF0}.status b{display:block;font-size:18px;line-height:1.35}
.who{display:flex;gap:16px;align-items:center;padding:16px 20px 0}.who img{width:84px;height:112px;flex:none;border-radius:8px;object-fit:cover}
h1{margin:0;font-size:25px;line-height:1.15;overflow-wrap:anywhere}.who p{margin:4px 0 0;font-size:18px;font-weight:600}
svg{display:block;width:100%;max-width:340px;margin:auto}
button{min-height:48px;padding:0 22px;border:0;border-radius:8px;background:${colours.navy};color:#fff;font:600 17px/1 inherit;font-family:inherit;cursor:pointer}
:focus-visible{outline:3px solid ${colours.yellow};outline-offset:3px}
</style></head><body><main>
<p class="status" role="status"><b>${escape(texts.caOffline)}</b>${escape(texts.caOfflineText)}</p>
<div class="who">${photo ? `<img src="${photo}" alt="">` : ''}<div><h1>${escape(name)}</h1><p>${escape(number)}</p></div></div>
<svg viewBox="0 0 ${qr.size} ${qr.size}" shape-rendering="crispEdges" role="img" aria-label="${escape(texts.caTitle)}"><path d="${qr.path}"/></svg>
</main><button onclick="location.reload()">${escape(texts.caRetry)}</button>
<script>addEventListener('online',()=>location.reload())</script></body></html>`;
