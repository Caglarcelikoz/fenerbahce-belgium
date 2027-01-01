import { describe, expect, it, vi } from 'vitest';
import { openTo, placeOf, SECTIONS } from './places';

vi.stubEnv('PORTAL_URL', 'http://portal.localhost');
const { collections, globals } = await import('@/shared/collections');

const all = SECTIONS.flatMap(({ groups }) => groups.flatMap(({ places }) => places));

describe('menu of the portal', () => {
  it('reaches every screen of the CMS, with the area that guards it', () => {
    const screens = [
      ...collections.filter(({ admin }) => admin?.hidden !== true).map((entity) => ({ href: `/cms/collections/${entity.slug}`, area: entity.custom?.area })),
      ...globals.filter(({ admin }) => admin?.hidden !== true).map((entity) => ({ href: `/cms/globals/${entity.slug}`, area: entity.custom?.area })),
    ];
    expect(screens.length).toBeGreaterThan(10);
    for (const { href, area } of screens) {
      const place = all.find((one) => one.href === href || one.owns === href);
      expect(place, href).toBeDefined();
      expect(place!.areas, href).toEqual([area]);
    }
    for (const { href } of all.filter((place) => /^\/cms\/./.test(place.href))) expect(screens.map((screen) => screen.href)).toContain(href);
  });

  it('leaves out what someone may not see, also an empty section', () => {
    const editor = openTo((area) => area === 'content');
    expect(editor.map(({ key }) => key)).toEqual(['board', 'content']);
    expect(editor[1].groups.map(({ label }) => label)).toEqual(['İçerik']);
    const treasurer = openTo((area) => area === 'payments')[0].groups.flatMap(({ places }) => places.map(({ href }) => href));
    expect(treasurer).toEqual(['/', '/aidat', '/aidat/sponsorlar']);
  });

  it('knows where a page belongs', () => {
    const at = (path: string) => placeOf(SECTIONS, path)?.place.label;
    expect(at('/')).toBe('Genel bakış');
    expect(at('/uyeler/12')).toBe('Üyeler');
    expect(at('/cms/collections/members/12')).toBe('Üyeler');
    expect(at('/aidat/bekleyenler')).toBe('Ödeme bekleyenler');
    expect(at('/cms')).toBe('İçerik özeti');
    expect(at('/cms/collections/news/create')).toBe('Haberler');
    expect(placeOf(SECTIONS, '/cms/collections/fees')?.section.key).toBe('board');
    expect(at('/hesabim')).toBeUndefined();
    expect(at('/uyelerim')).toBeUndefined();
  });
});
