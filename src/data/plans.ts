// Starter reading plans, bundled with the app. Readers can also make and share their own (saved on the server).
import { chaptersOf, spread, type Plan, type Reading } from '../lib/plan.ts';

const ch = (book: string, chapter: number, from?: number, to?: number): Reading => ({ book, chapter, ...(from ? { from, to } : {}) });
const oneADay = (book: string) => chaptersOf([book]).map((r) => [r]);

export const STARTER_PLANS: Plan[] = [
  {
    id: 'john-21',
    title: 'The Gospel of John',
    description: 'Meet Jesus through the eyes of his close friend. One chapter a day for three weeks.',
    days: oneADay('JHN'),
  },
  {
    id: 'psalms-hard-days',
    title: 'Psalms for hard days',
    description: 'Seven psalms for when life is heavy: comfort, courage and quiet trust.',
    days: [[ch('PSA', 23)], [ch('PSA', 46)], [ch('PSA', 121)], [ch('PSA', 27)], [ch('PSA', 34)], [ch('PSA', 91)], [ch('PSA', 139)]],
  },
  {
    id: 'sermon-on-the-mount',
    title: 'The Sermon on the Mount',
    description: 'Jesus’ best-known teaching, a short passage a day for a week.',
    days: [[ch('MAT', 5, 1, 16)], [ch('MAT', 5, 17, 48)], [ch('MAT', 6, 1, 18)], [ch('MAT', 6, 19, 34)], [ch('MAT', 7, 1, 12)], [ch('MAT', 7, 13, 29)], [ch('LUK', 6, 17, 49)]],
  },
  {
    id: 'proverbs-31',
    title: 'Proverbs: a month of wisdom',
    description: 'One chapter of Proverbs for each day of the month. Practical wisdom for everyday life.',
    days: oneADay('PRO'),
  },
  {
    id: 'mark-16',
    title: 'Mark: the fast-moving Gospel',
    description: 'The shortest Gospel, full of action. Sixteen days, one chapter each.',
    days: oneADay('MRK'),
  },
  {
    id: 'romans-16',
    title: 'Romans: grace explained',
    description: 'Paul’s clearest letter on faith and grace, one chapter a day.',
    days: oneADay('ROM'),
  },
  {
    id: 'genesis-25',
    title: 'Genesis: in the beginning',
    description: 'Creation, Abraham, Jacob and Joseph. Two chapters a day.',
    days: spread(chaptersOf(['GEN']), 25),
  },
  {
    id: 'new-testament-90',
    title: 'The New Testament in 90 days',
    description: 'All 27 books, about three chapters a day.',
    days: spread(chaptersOf(['MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV']), 90),
  },
  {
    id: 'bible-in-a-year',
    title: 'The whole Bible in a year',
    description: 'Genesis to Revelation in 365 days, three or four chapters a day.',
    days: spread(chaptersOf(['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA', '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO', 'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO', 'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH', 'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS', '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV']), 365),
  },
];

export const STARTER_BY_ID: Record<string, Plan> = Object.fromEntries(STARTER_PLANS.map((p) => [p.id, p]));
