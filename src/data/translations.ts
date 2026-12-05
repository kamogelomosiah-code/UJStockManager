export interface Translation {
  /** Folder name under public/bibles. */
  id: string;
  /** Short label shown in the top bar. */
  abbr: string;
  name: string;
  language: string;
  /** BCP-47 tag, used for the lang attribute of the text. */
  lang: string;
  year: string;
  /** One line on why we may publish it. */
  licence: string;
}

/**
 * Bundled translations. All are public domain; the text comes from
 * https://github.com/scrollmapper/bible_databases and is converted with scripts/build_bible_data.py.
 * Before adding one, check its licence and add a line to README.md.
 */
export const TRANSLATIONS: Translation[] = [
  { id: 'BSB', abbr: 'BSB', name: 'Berean Standard Bible', language: 'English', lang: 'en', year: '2022', licence: 'Dedicated to the public domain (April 2023).' },
  { id: 'KJV', abbr: 'KJV', name: 'King James Version', language: 'English', lang: 'en', year: '1769', licence: 'Public domain (Crown copyright applies in the UK only).' },
  { id: 'NHEB', abbr: 'NHEB', name: 'New Heart English Bible', language: 'English', lang: 'en', year: '2010s', licence: 'Dedicated to the public domain.' },
  { id: 'ASV', abbr: 'ASV', name: 'American Standard Version', language: 'English', lang: 'en', year: '1901', licence: 'Public domain.' },
  { id: 'BBE', abbr: 'BBE', name: 'Bible in Basic English', language: 'English', lang: 'en', year: '1949/1964', licence: 'Public domain in the United States.' },
  { id: 'YLT', abbr: 'YLT', name: "Young's Literal Translation", language: 'English', lang: 'en', year: '1898', licence: 'Public domain.' },
  { id: 'Webster', abbr: 'WBT', name: 'Webster Bible', language: 'English', lang: 'en', year: '1833', licence: 'Public domain.' },
  { id: 'Geneva1599', abbr: 'GNV', name: 'Geneva Bible', language: 'English', lang: 'en', year: '1599', licence: 'Public domain.' },
  { id: 'SpaRV', abbr: 'RV1909', name: 'Reina-Valera', language: 'Español', lang: 'es', year: '1909', licence: 'Public domain.' },
  { id: 'FreBBB', abbr: 'BBB', name: 'Bible Bovet Bonnet', language: 'Français', lang: 'fr', year: '1900', licence: 'Public domain.' },
  { id: 'GerElb1905', abbr: 'ELB1905', name: 'Elberfelder', language: 'Deutsch', lang: 'de', year: '1905', licence: 'Public domain.' },
];

export const DEFAULT_TRANSLATION = 'BSB';

export const TRANSLATION_BY_ID: Record<string, Translation> = Object.fromEntries(TRANSLATIONS.map((t) => [t.id, t]));
