export interface Translation {
  /** Folder name under public/bibles. */
  id: string;
  /** Short label shown in the top bar. */
  abbr: string;
  name: string;
  /** The language's own name, shown as the heading in the picker. */
  language: string;
  /** The language's name in English, shown next to it and used by the picker's search. */
  english: string;
  /** BCP-47 tag, used for the lang attribute of the text. */
  lang: string;
  /** Set for right-to-left scripts. */
  dir?: 'rtl';
  year?: string;
  /** Set when the translation is not a whole Bible, e.g. "New Testament". */
  scope?: string;
  /** One line on why we may publish it. */
  licence: string;
}

const PD = 'Public domain.';
const PD_CW = 'Public domain (as listed by the CrossWire Bible Society).';

/**
 * Bundled translations. Each is public domain or under an open licence that allows publishing; the text comes from
 * https://github.com/scrollmapper/bible_databases (CrossWire SWORD modules) and is converted with
 * scripts/build_bible_data.py. Before adding one, check its licence and add it there and here.
 * English comes first, then the other languages sorted by their English name (see LANGUAGES).
 */
export const TRANSLATIONS: Translation[] = [
  // English
  { id: 'BSB', abbr: 'BSB', name: 'Berean Standard Bible', language: 'English', english: 'English', lang: 'en', year: '2022', licence: 'Dedicated to the public domain (April 2023).' },
  { id: 'KJV', abbr: 'KJV', name: 'King James Version', language: 'English', english: 'English', lang: 'en', year: '1769', licence: 'Public domain (Crown copyright applies in the UK only).' },
  { id: 'NHEB', abbr: 'NHEB', name: 'New Heart English Bible', language: 'English', english: 'English', lang: 'en', year: '2010s', licence: 'Dedicated to the public domain.' },
  { id: 'OEB', abbr: 'OEB', name: 'Open English Bible', language: 'English', english: 'English', lang: 'en', year: '2010s', scope: 'New Testament and Psalms', licence: 'CC0 (public domain dedication).' },
  { id: 'ASV', abbr: 'ASV', name: 'American Standard Version', language: 'English', english: 'English', lang: 'en', year: '1901', licence: PD },
  { id: 'BBE', abbr: 'BBE', name: 'Bible in Basic English', language: 'English', english: 'English', lang: 'en', year: '1949/1964', licence: 'Public domain in the United States.' },
  { id: 'UKJV', abbr: 'UKJV', name: 'Updated King James Version', language: 'English', english: 'English', lang: 'en', year: '2000', licence: 'Dedicated to the public domain.' },
  { id: 'ACV', abbr: 'ACV', name: 'A Conservative Version', language: 'English', english: 'English', lang: 'en', year: '2005', licence: 'Dedicated to the public domain.' },
  { id: 'CPDV', abbr: 'CPDV', name: 'Catholic Public Domain Version', language: 'English', english: 'English', lang: 'en', year: '2009', licence: 'Dedicated to the public domain.' },
  { id: 'DRC', abbr: 'DRC', name: 'Douay-Rheims, Challoner Revision', language: 'English', english: 'English', lang: 'en', year: '1752', licence: PD },
  { id: 'YLT', abbr: 'YLT', name: "Young's Literal Translation", language: 'English', english: 'English', lang: 'en', year: '1898', licence: PD },
  { id: 'Darby', abbr: 'DBY', name: 'Darby Translation', language: 'English', english: 'English', lang: 'en', year: '1890', licence: PD },
  { id: 'Rotherham', abbr: 'EBR', name: 'Rotherham Emphasized Bible', language: 'English', english: 'English', lang: 'en', year: '1902', licence: PD },
  { id: 'Webster', abbr: 'WBT', name: 'Webster Bible', language: 'English', english: 'English', lang: 'en', year: '1833', licence: PD },
  { id: 'Geneva1599', abbr: 'GNV', name: 'Geneva Bible', language: 'English', english: 'English', lang: 'en', year: '1599', licence: PD },
  { id: 'Wycliffe', abbr: 'WYC', name: 'Wycliffe Bible', language: 'English', english: 'English', lang: 'en', year: 'c. 1395', licence: 'CC BY-SA 4.0 (electronic text by the CrossWire Bible Society).' },

  // Other languages
  { id: 'Alb', abbr: 'ALB', name: 'Bibla e Shenjtë', language: 'Shqip', english: 'Albanian', lang: 'sq', licence: PD_CW },
  { id: 'BurJudson', abbr: 'JUD', name: 'Judson Bible', language: 'မြန်မာ', english: 'Burmese', lang: 'my', year: '1835', licence: PD },
  { id: 'CebPinadayag', abbr: 'CEB', name: 'Ang Biblia (Pinadayag)', language: 'Cebuano', english: 'Cebuano', lang: 'ceb', licence: PD_CW },
  { id: 'ChiUn', abbr: 'CUV', name: '和合本 (繁體)', language: '中文', english: 'Chinese', lang: 'zh-Hant', year: '1919', licence: PD },
  { id: 'ChiUnL', abbr: 'CUVW', name: '文理和合譯本', language: '中文', english: 'Chinese', lang: 'lzh', year: '1919', licence: PD },
  { id: 'CSlElizabeth', abbr: 'CSL', name: 'Елизаветинская Библия', language: 'Церковнославянский', english: 'Church Slavonic', lang: 'cu', year: '1757', licence: PD },
  { id: 'CroSaric', abbr: 'SAR', name: 'Šarićeva Biblija', language: 'Hrvatski', english: 'Croatian', lang: 'hr', year: '1942', licence: PD_CW },
  { id: 'CzeBKR', abbr: 'BKR', name: 'Bible kralická', language: 'Čeština', english: 'Czech', lang: 'cs', year: '1613', licence: PD },
  { id: 'DaOT1871NT1907', abbr: 'DA', name: 'Bibelen (GT 1871, NT 1907)', language: 'Dansk', english: 'Danish', lang: 'da', year: '1871/1907', licence: PD },
  { id: 'DutSVV', abbr: 'SV', name: 'Statenvertaling', language: 'Nederlands', english: 'Dutch', lang: 'nl', year: '1637', licence: PD },
  { id: 'Esperanto', abbr: 'LB', name: 'La Sankta Biblio (Londona)', language: 'Esperanto', english: 'Esperanto', lang: 'eo', year: '1926', licence: PD },
  { id: 'FinPR', abbr: 'PR38', name: 'Pyhä Raamattu', language: 'Suomi', english: 'Finnish', lang: 'fi', year: '1933/1938', licence: PD },
  { id: 'FinBiblia', abbr: 'FB1776', name: 'Biblia', language: 'Suomi', english: 'Finnish', lang: 'fi', year: '1776', licence: PD },
  { id: 'FreJND', abbr: 'JND', name: 'Bible J.N. Darby', language: 'Français', english: 'French', lang: 'fr', year: '1885', licence: PD },
  { id: 'FreCrampon', abbr: 'CRA', name: 'Bible Crampon', language: 'Français', english: 'French', lang: 'fr', year: '1923', licence: PD },
  { id: 'FreBDM1744', abbr: 'MAR', name: 'Bible David Martin', language: 'Français', english: 'French', lang: 'fr', year: '1744', licence: PD },
  { id: 'FrePGR', abbr: 'PGR', name: 'Bible Perret-Gentil et Rilliet', language: 'Français', english: 'French', lang: 'fr', year: '1847/1858', licence: PD },
  { id: 'GerElb1905', abbr: 'ELB1905', name: 'Elberfelder', language: 'Deutsch', english: 'German', lang: 'de', year: '1905', licence: PD },
  { id: 'GerMenge', abbr: 'MENG', name: 'Menge-Bibel', language: 'Deutsch', english: 'German', lang: 'de', year: '1939', licence: PD },
  { id: 'GerTextbibel', abbr: 'TXB', name: 'Textbibel (Kautzsch/Weizsäcker)', language: 'Deutsch', english: 'German', lang: 'de', year: '1906', licence: PD },
  { id: 'GreVamvas', abbr: 'VAM', name: 'Μετάφραση Βάμβα', language: 'Ελληνικά', english: 'Greek', lang: 'el', year: '1850', licence: PD },
  { id: 'StatResGNT', abbr: 'SRGNT', name: 'Statistical Restoration Greek New Testament', language: 'Κοινή', english: 'Greek (Koine, original)', lang: 'grc', scope: 'New Testament', licence: 'CC BY 4.0, Alan Bunning, Center for New Testament Restoration.' },
  { id: 'Haitian', abbr: 'HAT', name: 'Bib la', language: 'Kreyòl ayisyen', english: 'Haitian Creole', lang: 'ht', year: '1985', licence: 'Public domain (published without a copyright notice).' },
  { id: 'WLC', abbr: 'WLC', name: 'Westminster Leningrad Codex', language: 'עברית', english: 'Hebrew (original)', lang: 'he', dir: 'rtl', scope: 'Old Testament', licence: PD },
  { id: 'HunKar', abbr: 'KAR', name: 'Károli Biblia (revideált)', language: 'Magyar', english: 'Hungarian', lang: 'hu', year: '1908', licence: PD },
  { id: 'JapBungo', abbr: 'BUNGO', name: '文語訳聖書', language: '日本語', english: 'Japanese', lang: 'ja', year: '1887/1917', licence: PD },
  { id: 'KorRV', abbr: 'KRV', name: '개역한글', language: '한국어', english: 'Korean', lang: 'ko', year: '1961', licence: PD },
  { id: 'VulgClementine', abbr: 'VULG', name: 'Vulgata Clementina', language: 'Latina', english: 'Latin', lang: 'la', year: '1592', licence: PD },
  { id: 'LvGluck8', abbr: 'GLK', name: 'Glika Bībele', language: 'Latviešu', english: 'Latvian', lang: 'lv', licence: PD },
  { id: 'Mg1865', abbr: 'MG', name: 'Baiboly Malagasy', language: 'Malagasy', english: 'Malagasy', lang: 'mg', year: '1865', licence: PD },
  { id: 'Mal1910', abbr: 'MAL', name: 'സത്യവേദപുസ്തകം', language: 'മലയാളം', english: 'Malayalam', lang: 'ml', year: '1910', licence: PD },
  { id: 'Norsk', abbr: 'N30', name: 'Bibelen (bokmål)', language: 'Norsk', english: 'Norwegian', lang: 'nb', year: '1930', licence: PD },
  { id: 'NorSMB', abbr: 'SMB', name: 'Studentmållagsbibelen (nynorsk)', language: 'Norsk', english: 'Norwegian', lang: 'nn', year: '1921', licence: PD },
  { id: 'PolGdanska', abbr: 'BG', name: 'Biblia Gdańska', language: 'Polski', english: 'Polish', lang: 'pl', year: '1881', licence: PD },
  { id: 'PorNVA', abbr: 'NVA', name: 'Nova Versão de Acesso Livre', language: 'Português', english: 'Portuguese', lang: 'pt', licence: 'CC BY-SA 4.0.' },
  { id: 'PorBLivre', abbr: 'BLIVRE', name: 'Bíblia Livre', language: 'Português', english: 'Portuguese', lang: 'pt', licence: 'CC BY 3.0 Brazil, Bíblia Livre project.' },
  { id: 'RusSynodal', abbr: 'RST', name: 'Синодальный перевод', language: 'Русский', english: 'Russian', lang: 'ru', year: '1876', licence: PD },
  { id: 'SrKDEkavski', abbr: 'DK', name: 'Даничић-Караџић (екавски)', language: 'Српски', english: 'Serbian', lang: 'sr', year: '1868', licence: PD },
  { id: 'SpaRV', abbr: 'RV1909', name: 'Reina-Valera', language: 'Español', english: 'Spanish', lang: 'es', year: '1909', licence: PD },
  { id: 'SpaRV1865', abbr: 'RV1865', name: 'Reina-Valera', language: 'Español', english: 'Spanish', lang: 'es', year: '1865', licence: PD },
  { id: 'Swe1917', abbr: 'SV1917', name: 'Bibeln', language: 'Svenska', english: 'Swedish', lang: 'sv', year: '1917', licence: PD },
  { id: 'SweKarlXII1873', abbr: 'KXII', name: 'Karl XII:s Bibel', language: 'Svenska', english: 'Swedish', lang: 'sv', year: '1703 (1873 ed.)', licence: PD },
  { id: 'TagAngBiblia', abbr: 'ABTAG', name: 'Ang Biblia', language: 'Tagalog', english: 'Tagalog', lang: 'tl', year: '1905', licence: PD },
  { id: 'UkrOgienko', abbr: 'OGI', name: 'Переклад Івана Огієнка', language: 'Українська', english: 'Ukrainian', lang: 'uk', year: '1962', licence: PD_CW },
  { id: 'Viet', abbr: 'VI1934', name: 'Kinh Thánh', language: 'Tiếng Việt', english: 'Vietnamese', lang: 'vi', year: '1934', licence: PD },
];

export const DEFAULT_TRANSLATION = 'BSB';

export const TRANSLATION_BY_ID: Record<string, Translation> = Object.fromEntries(TRANSLATIONS.map((t) => [t.id, t]));

/** Languages in the order the picker shows them, each with its translations. */
export const LANGUAGES: { language: string; english: string; translations: Translation[] }[] = (() => {
  const groups = new Map<string, { language: string; english: string; translations: Translation[] }>();
  for (const t of TRANSLATIONS) {
    const key = `${t.english}|${t.language}`;
    if (!groups.has(key)) groups.set(key, { language: t.language, english: t.english, translations: [] });
    groups.get(key)!.translations.push(t);
  }
  const list = [...groups.values()];
  const english = list.filter((g) => g.english === 'English');
  const rest = list.filter((g) => g.english !== 'English').sort((a, b) => a.english.localeCompare(b.english));
  return [...english, ...rest];
})();
