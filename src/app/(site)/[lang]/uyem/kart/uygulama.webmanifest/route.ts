import { isLanguage, MAIN } from '@/shared/languages/languages';
import { memberTexts, shell } from '@/site/content';

/** What a phone needs to put the card on the home screen. Holds nothing about the member. */
export async function GET(_: Request, { params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  const language = isLanguage(lang) ? lang : MAIN;
  const [{ name, colours }, { caApp }] = await Promise.all([shell(language), memberTexts(language)]);
  const icon = (size: number, purpose: string) => ({ src: `/card-${size}.png`, sizes: `${size}x${size}`, type: 'image/png', purpose });
  return Response.json({
    id: '/uyem/kart', name: caApp, short_name: name, lang: language, start_url: `/${language}/uyem/kart`, scope: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: colours.navy,
    icons: [icon(192, 'any'), icon(512, 'any'), icon(512, 'maskable')],
  }, { headers: { 'content-type': 'application/manifest+json' } });
}
