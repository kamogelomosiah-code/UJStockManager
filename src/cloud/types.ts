import type { Profile } from '../lib/types.ts';

export interface CloudUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

/** What the app needs from an account service. The server API implements it; a pretend version implements it for demos. */
export interface Cloud {
  /** Whether the server can send email (verification and reset-password). */
  capabilities: { email: boolean };
  /** Called now and whenever the user signs in or out. Returns an unsubscribe function. */
  onUser(callback: (user: CloudUser | null) => void): () => void;
  signUp(email: string, password: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  /** Emails a link to choose a new password. */
  resetPassword(email: string): Promise<void>;
  /** Sets the new password from the emailed link, and signs the user in. */
  confirmReset(token: string, password: string): Promise<void>;
  /** Confirms the address from the emailed link. */
  verifyEmail(token: string): Promise<void>;
  loadProfile(uid: string): Promise<Profile | null>;
  /** Merges these fields into the user's record. */
  saveProfile(uid: string, fields: Profile): Promise<void>;
}

/** Errors carry codes such as "auth/email-already-in-use"; the accounts server uses the same ones. */
export interface CloudError {
  code?: string;
}
