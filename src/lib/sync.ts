import type { Place, Prefs, Profile } from './types.ts';

const SIZES = ['small', 'medium', 'large'];
const THEMES = ['light', 'dark'];

export function placeFromProfile(p: Profile | null): Place | null {
  if (!p?.lastBook || !Number.isInteger(p.lastChapter) || !(p.lastChapter! >= 1)) return null;
  return {
    book: p.lastBook,
    chapter: p.lastChapter!,
    verse: Number.isInteger(p.lastVerse) && p.lastVerse! >= 1 ? p.lastVerse! : 1,
    updatedAt: Number(p.updatedAt) || 0,
  };
}

export function profileFromPlace(pl: Place): Profile {
  return { lastBook: pl.book, lastChapter: pl.chapter, lastVerse: pl.verse, updatedAt: pl.updatedAt };
}

export function profileFromPrefs(pr: Prefs): Profile {
  return { name: pr.name, textSize: pr.textSize, theme: pr.theme, prefsUpdatedAt: pr.updatedAt };
}

export interface Reconciled {
  place: Place | null;
  prefs: Prefs;
  /** The device is newer than the account, so the account should be updated. */
  pushPlace: boolean;
  pushPrefs: boolean;
}

/** Signing in: keep whichever of the device's and the account's data is newer, separately for place and settings. */
export function reconcile(local: { place: Place | null; prefs: Prefs }, remote: Profile | null): Reconciled {
  const remotePlace = placeFromProfile(remote);
  let place = local.place;
  let pushPlace = false;
  if (remotePlace && (!local.place || remotePlace.updatedAt > local.place.updatedAt)) place = remotePlace;
  else if (local.place && (!remotePlace || local.place.updatedAt > remotePlace.updatedAt)) pushPlace = true;

  let prefs = local.prefs;
  let pushPrefs = false;
  const remotePrefsAt = Number(remote?.prefsUpdatedAt) || 0;
  if (remote && remotePrefsAt > local.prefs.updatedAt) {
    prefs = {
      textSize: SIZES.includes(remote.textSize as string) ? remote.textSize! : local.prefs.textSize,
      theme: THEMES.includes(remote.theme as string) ? remote.theme! : local.prefs.theme,
      name: typeof remote.name === 'string' ? remote.name : local.prefs.name,
      updatedAt: remotePrefsAt,
    };
  } else if (local.prefs.updatedAt > remotePrefsAt) {
    pushPrefs = true;
  }
  return { place, prefs, pushPlace, pushPrefs };
}
