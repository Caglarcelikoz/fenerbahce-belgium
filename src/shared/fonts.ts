import localFont from 'next/font/local';

export const inter = localFont({ src: '../fonts/inter.woff2', weight: '100 900', variable: '--font-inter' });

// The first file has no ğ, ş or İ. This one has them, and a browser fetches it only for a page that uses them.
// It comes before the first one in the CSS, because next/font puts a system font right behind each of its own.
export const interMore = localFont({
  src: '../fonts/inter-ext.woff2', weight: '100 900', variable: '--font-inter-more', preload: false, adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF' }],
});
