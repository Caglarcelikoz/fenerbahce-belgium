import type { Language } from '@/shared/languages/languages';

type Text = Record<Language, string> & { where: string };

/**
 * Every fixed text of the site. The board can change them in the CMS; until then these apply.
 * Dutch, French and English are drafts until someone marks them as checked there.
 */
export const TEXTS = {
  skip: { where: 'Klavye ve ekran okuyucu', tr: 'İçeriğe geç', nl: 'Naar de inhoud', fr: 'Aller au contenu', en: 'Skip to content' },
  menu: { where: 'Üst menü, telefonda', tr: 'Menü', nl: 'Menu', fr: 'Menu', en: 'Menu' },
  languages: { where: 'Dil seçimi, ekran okuyucu', tr: 'Dil', nl: 'Taal', fr: 'Langue', en: 'Language' },
  signIn: { where: 'Üst menü', tr: 'Üye girişi', nl: 'Inloggen', fr: 'Connexion', en: 'Sign in' },
  join: { where: 'Üst menüdeki sarı düğme', tr: 'Üye ol', nl: 'Word lid', fr: 'Devenir membre', en: 'Join' },
  notTranslated: { where: 'Çevirisi olmayan sayfa', tr: 'Bu sayfa henüz çevrilmedi.', nl: 'Deze pagina is nog niet vertaald. Je leest de Turkse tekst.', fr: 'Cette page n’est pas encore traduite. Vous lisez le texte turc.', en: 'This page is not translated yet. You are reading the Turkish text.' },
  notFoundTitle: { where: 'Sayfa bulunamadı', tr: 'Sayfa bulunamadı', nl: 'Pagina niet gevonden', fr: 'Page introuvable', en: 'Page not found' },
  notFoundText: { where: 'Sayfa bulunamadı', tr: 'Bu adreste bir sayfa yok.', nl: 'Op dit adres staat geen pagina.', fr: 'Il n’y a pas de page à cette adresse.', en: 'There is no page at this address.' },
  home: { where: 'Sayfa bulunamadı', tr: 'Ana sayfaya dön', nl: 'Naar de startpagina', fr: 'Retour à l’accueil', en: 'Back to the home page' },
} satisfies Record<string, Text>;

export type TextKey = keyof typeof TEXTS;
export const TEXT_KEYS = Object.keys(TEXTS) as TextKey[];
export type Texts = Record<TextKey, string>;
