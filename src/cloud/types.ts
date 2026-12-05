import type { Profile } from '../lib/types.ts';

export interface CloudUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

/** What the app needs from an account service. Firebase implements it; a test double implements it too. */
export interface Cloud {
  /** Called now and whenever the user signs in or out. Returns an unsubscribe function. */
  onUser(callback: (user: CloudUser | null) => void): () => void;
  signUp(email: string, password: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
  loadProfile(uid: string): Promise<Profile | null>;
  /** Merges these fields into the user's record. */
  saveProfile(uid: string, fields: Profile): Promise<void>;
}

/** Errors carry Firebase-style codes such as "auth/email-already-in-use". */
export interface CloudError {
  code?: string;
}
