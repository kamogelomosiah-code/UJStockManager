export type Testament = 'OT' | 'NT';

export interface Book {
  /** USFM-style code, also used in file names and links (e.g. JHN). */
  code: string;
  name: string;
  /** Short label for tight spaces. */
  abbr: string;
  testament: Testament;
  /** Other ways people type the name, lower case, used by the reference search. */
  aliases: string[];
}

const b = (code: string, name: string, abbr: string, testament: Testament, aliases: string[] = []): Book => ({
  code,
  name,
  abbr,
  testament,
  aliases,
});

export const BOOKS: Book[] = [
  b('GEN', 'Genesis', 'Gen', 'OT', ['gn', 'ge']),
  b('EXO', 'Exodus', 'Exod', 'OT', ['ex', 'exo']),
  b('LEV', 'Leviticus', 'Lev', 'OT', ['lv', 'le']),
  b('NUM', 'Numbers', 'Num', 'OT', ['nm', 'nu']),
  b('DEU', 'Deuteronomy', 'Deut', 'OT', ['dt', 'de']),
  b('JOS', 'Joshua', 'Josh', 'OT', ['jos']),
  b('JDG', 'Judges', 'Judg', 'OT', ['jdg', 'jg']),
  b('RUT', 'Ruth', 'Ruth', 'OT', ['rt', 'ru']),
  b('1SA', '1 Samuel', '1 Sam', 'OT', ['1 sa', '1sa', 'i samuel', 'first samuel']),
  b('2SA', '2 Samuel', '2 Sam', 'OT', ['2 sa', '2sa', 'ii samuel', 'second samuel']),
  b('1KI', '1 Kings', '1 Kgs', 'OT', ['1 ki', '1ki', 'i kings', 'first kings']),
  b('2KI', '2 Kings', '2 Kgs', 'OT', ['2 ki', '2ki', 'ii kings', 'second kings']),
  b('1CH', '1 Chronicles', '1 Chr', 'OT', ['1 ch', '1ch', 'i chronicles']),
  b('2CH', '2 Chronicles', '2 Chr', 'OT', ['2 ch', '2ch', 'ii chronicles']),
  b('EZR', 'Ezra', 'Ezra', 'OT', ['ezr']),
  b('NEH', 'Nehemiah', 'Neh', 'OT', ['ne']),
  b('EST', 'Esther', 'Esth', 'OT', ['es', 'est']),
  b('JOB', 'Job', 'Job', 'OT', ['jb']),
  b('PSA', 'Psalms', 'Ps', 'OT', ['psalm', 'psa', 'pss', 'psm']),
  b('PRO', 'Proverbs', 'Prov', 'OT', ['pr', 'prv']),
  b('ECC', 'Ecclesiastes', 'Eccl', 'OT', ['ec', 'ecc', 'qoheleth']),
  b('SNG', 'Song of Solomon', 'Song', 'OT', ['song of songs', 'sos', 'canticles', 'sng']),
  b('ISA', 'Isaiah', 'Isa', 'OT', ['is']),
  b('JER', 'Jeremiah', 'Jer', 'OT', ['je', 'jr']),
  b('LAM', 'Lamentations', 'Lam', 'OT', ['la']),
  b('EZK', 'Ezekiel', 'Ezek', 'OT', ['eze', 'ezk']),
  b('DAN', 'Daniel', 'Dan', 'OT', ['dn', 'da']),
  b('HOS', 'Hosea', 'Hos', 'OT', ['ho']),
  b('JOL', 'Joel', 'Joel', 'OT', ['jl']),
  b('AMO', 'Amos', 'Amos', 'OT', ['am']),
  b('OBA', 'Obadiah', 'Obad', 'OT', ['ob']),
  b('JON', 'Jonah', 'Jonah', 'OT', ['jnh']),
  b('MIC', 'Micah', 'Mic', 'OT', ['mi']),
  b('NAM', 'Nahum', 'Nah', 'OT', ['na']),
  b('HAB', 'Habakkuk', 'Hab', 'OT', ['hb']),
  b('ZEP', 'Zephaniah', 'Zeph', 'OT', ['zp']),
  b('HAG', 'Haggai', 'Hag', 'OT', ['hg']),
  b('ZEC', 'Zechariah', 'Zech', 'OT', ['zc']),
  b('MAL', 'Malachi', 'Mal', 'OT', ['ml']),
  b('MAT', 'Matthew', 'Matt', 'NT', ['mt']),
  b('MRK', 'Mark', 'Mark', 'NT', ['mk', 'mr']),
  b('LUK', 'Luke', 'Luke', 'NT', ['lk', 'lu']),
  b('JHN', 'John', 'John', 'NT', ['jn', 'jhn']),
  b('ACT', 'Acts', 'Acts', 'NT', ['ac']),
  b('ROM', 'Romans', 'Rom', 'NT', ['ro', 'rm']),
  b('1CO', '1 Corinthians', '1 Cor', 'NT', ['1co', 'i corinthians']),
  b('2CO', '2 Corinthians', '2 Cor', 'NT', ['2co', 'ii corinthians']),
  b('GAL', 'Galatians', 'Gal', 'NT', ['ga']),
  b('EPH', 'Ephesians', 'Eph', 'NT', ['ephes']),
  b('PHP', 'Philippians', 'Phil', 'NT', ['php', 'pp']),
  b('COL', 'Colossians', 'Col', 'NT', []),
  b('1TH', '1 Thessalonians', '1 Thess', 'NT', ['1th', 'i thessalonians']),
  b('2TH', '2 Thessalonians', '2 Thess', 'NT', ['2th', 'ii thessalonians']),
  b('1TI', '1 Timothy', '1 Tim', 'NT', ['1ti', 'i timothy']),
  b('2TI', '2 Timothy', '2 Tim', 'NT', ['2ti', 'ii timothy']),
  b('TIT', 'Titus', 'Titus', 'NT', ['ti']),
  b('PHM', 'Philemon', 'Phlm', 'NT', ['phm', 'philem']),
  b('HEB', 'Hebrews', 'Heb', 'NT', []),
  b('JAS', 'James', 'Jas', 'NT', ['jm', 'jas']),
  b('1PE', '1 Peter', '1 Pet', 'NT', ['1pe', 'i peter']),
  b('2PE', '2 Peter', '2 Pet', 'NT', ['2pe', 'ii peter']),
  b('1JN', '1 John', '1 John', 'NT', ['1jn', 'i john']),
  b('2JN', '2 John', '2 John', 'NT', ['2jn', 'ii john']),
  b('3JN', '3 John', '3 John', 'NT', ['3jn', 'iii john']),
  b('JUD', 'Jude', 'Jude', 'NT', ['jud', 'jd']),
  b('REV', 'Revelation', 'Rev', 'NT', ['revelations', 're', 'apocalypse']),
];

export const BOOK_BY_CODE: Record<string, Book> = Object.fromEntries(BOOKS.map((bk) => [bk.code, bk]));

/** Chapters in each book (Protestant canon, English numbering), for building reading plans without loading any text. */
export const CHAPTER_COUNT: Record<string, number> = {"GEN":50,"EXO":40,"LEV":27,"NUM":36,"DEU":34,"JOS":24,"JDG":21,"RUT":4,"1SA":31,"2SA":24,"1KI":22,"2KI":25,"1CH":29,"2CH":36,"EZR":10,"NEH":13,"EST":10,"JOB":42,"PSA":150,"PRO":31,"ECC":12,"SNG":8,"ISA":66,"JER":52,"LAM":5,"EZK":48,"DAN":12,"HOS":14,"JOL":3,"AMO":9,"OBA":1,"JON":4,"MIC":7,"NAM":3,"HAB":3,"ZEP":3,"HAG":2,"ZEC":14,"MAL":4,"MAT":28,"MRK":16,"LUK":24,"JHN":21,"ACT":28,"ROM":16,"1CO":16,"2CO":13,"GAL":6,"EPH":6,"PHP":4,"COL":4,"1TH":5,"2TH":3,"1TI":6,"2TI":4,"TIT":3,"PHM":1,"HEB":13,"JAS":5,"1PE":5,"2PE":3,"1JN":5,"2JN":1,"3JN":1,"JUD":1,"REV":22};

/** The name used before a chapter number: "Psalm 23", not "Psalms 23". */
export function refName(code: string): string {
  return code === 'PSA' ? 'Psalm' : (BOOK_BY_CODE[code]?.name ?? code);
}

export function bookIndex(code: string): number {
  return BOOKS.findIndex((bk) => bk.code === code);
}
