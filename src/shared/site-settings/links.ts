/** A page of our own site, written without language (`/haberler`), or a full https address. */
export const isOwnPage = (link: string) => /^\/(?!\/)[^\s\\]*$/.test(link);

export function checkLink(link: unknown): true | string {
  if (typeof link !== 'string' || !link) return 'Bir bağlantı yaz.';
  if (isOwnPage(link)) return /^\/(tr|nl|fr|en)(\/|$)/.test(link) ? 'Dili yazma: /tr/haberler yerine /haberler.' : true;
  return /^https:\/\/[^\s]+$/.test(link) && URL.canParse(link) ? true : 'Sitedeki bir sayfa için /haberler gibi, başka bir site için https:// ile yaz.';
}
