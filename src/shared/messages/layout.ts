const escape = (text: string) => text.replace(/[&<>"']/g, (sign) => `&#${sign.charCodeAt(0)};`);
const LINK = /https?:\/\/[^\s<>"']+/g;

function withLinks(text: string) {
  let [html, from] = ['', 0];
  for (const { 0: url, index } of text.matchAll(LINK)) {
    html += `${escape(text.slice(from, index))}<a href="${escape(url)}" style="color:#07132F;font-weight:600">${escape(url)}</a>`;
    from = index + url.length;
  }
  return html + escape(text.slice(from));
}

/** The same words in our colours. Nothing is loaded from outside, so nobody can see whether a message was opened. */
export const asHtml = (text: string, language: string) => `<!doctype html>
<html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:24px 12px;background:#EEF1F7">
<div style="max-width:560px;margin:0 auto;border-top:8px solid #FFD400;border-radius:12px;background:#fff;color:#07132F;font:16px/1.6 Helvetica,Arial,sans-serif;overflow-wrap:anywhere">
<div style="padding:24px 24px 8px">${text.trim().split(/\n{2,}/).map((part) => `<p style="margin:0 0 16px">${withLinks(part).replaceAll('\n', '<br>')}</p>`).join('\n')}</div>
<p style="margin:0;padding:14px 24px;border-top:1px solid #C9CFDD;color:#4B556B;font-size:14px">Belçika Fenerbahçeliler Derneği</p>
</div></body></html>`;
