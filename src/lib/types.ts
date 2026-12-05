export type TextSize = 'small' | 'medium' | 'large';
export type Theme = 'light' | 'dark';

/** Reader settings. `updatedAt` is 0 until the user changes something, so a synced copy always wins over untouched defaults. */
export interface Prefs {
  textSize: TextSize;
  theme: Theme;
  name: string;
  updatedAt: number;
}

/** Where the user stopped reading. */
export interface Place {
  book: string;
  chapter: number;
  verse: number;
  updatedAt: number;
}

/** One saved record per user in MasterAPI (bible-profile-<uid>). Every field is optional because a new account has none. */
export interface Profile {
  name?: string;
  lastBook?: string;
  lastChapter?: number;
  lastVerse?: number;
  /** When the place was saved (ms since 1970). The newest place wins across devices. */
  updatedAt?: number;
  textSize?: TextSize;
  theme?: Theme;
  /** When settings were last changed. */
  prefsUpdatedAt?: number;
}
