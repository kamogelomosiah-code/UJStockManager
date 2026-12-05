/** Home-page images in public/backgrounds. One is chosen per day of the year. To use your own photos, add files and list them here. */
export const BACKGROUNDS: string[] = Array.from({ length: 24 }, (_, i) => `backgrounds/bg-${String(i + 1).padStart(2, '0')}.svg`);
