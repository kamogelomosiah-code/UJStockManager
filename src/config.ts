/** Settings that differ per deployment. Everything comes from VITE_* variables at build time (see .env.example). */
export const APP_NAME: string = import.meta.env.VITE_APP_NAME || 'Daily Bible';

/** The translation the reader uses. All translations in public/bibles are public domain. */
export const DEFAULT_TRANSLATION = 'BSB';

/** Firebase web-app settings (from the Firebase console). They identify the project and are safe to publish. */
export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: import.meta.env.VITE_FIREBASE_APP_ID as string | undefined,
};

/** Accounts are on when Firebase is configured; otherwise the app works without sign-in. */
export const accountsConfigured = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId) || import.meta.env.VITE_CLOUD === 'memory';
