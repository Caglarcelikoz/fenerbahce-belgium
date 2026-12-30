export const COLOURS = { yellow: '#FFD400', navy: '#07132F' } as const;

export const isColour = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

function brightness(colour: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(colour.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** From 1 (the same) to 21 (black on white), as in the accessibility guidelines (WCAG). */
export function contrast(one: string, other: string) {
  const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
  return (light + 0.05) / (dark + 0.05);
}

/** What normal text needs to be readable for people with poor sight. */
export const ENOUGH = 4.5;

/** The pairs of the site in which one colour carries text in the other. */
export const pairs = ({ yellow, navy }: { yellow: string; navy: string }) => [
  { label: 'Sarı üzerinde lacivert yazı', back: yellow, text: navy },
  { label: 'Lacivert üzerinde beyaz yazı', back: navy, text: '#FFFFFF' },
];
