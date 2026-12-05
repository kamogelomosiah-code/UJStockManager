/** Settings that differ per deployment. Everything comes from VITE_* variables at build time (see .env.example). */
export const APP_NAME: string = import.meta.env.VITE_APP_NAME || 'Daily Bible';

/** The translation the reader uses. Every translation in public/bibles is public domain or openly licensed. */
export const DEFAULT_TRANSLATION = 'BSB';

/**
 * Where the accounts API lives. Empty means "the same site" (when the app is served by `npm start`, e.g. on Render).
 * Set VITE_API_URL when the app is hosted somewhere else, such as GitHub Pages, to the address of the Render service.
 */
export const API_URL: string = ((import.meta.env.VITE_API_URL as string | undefined) || '').replace(/\/$/, '');
