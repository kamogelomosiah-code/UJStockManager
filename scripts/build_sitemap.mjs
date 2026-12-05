// Writes the site map: public/sitemap.xml + public/robots.txt (for search engines) and docs/SITEMAP.md (every page, for people).
// Run: node scripts/build_sitemap.mjs [site address]   (default https://mybible.space/)
//
// Pages are #/… addresses. Search engines drop everything after the #, so every page is the same URL to them:
// sitemap.xml lists the one address they can index. docs/SITEMAP.md lists every page a person can open.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const site = (process.argv[2] || 'https://mybible.space/').replace(/\/?$/, '/');
const here = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));

const books = [...readFileSync(here('src/data/books.ts'), 'utf8').matchAll(/b\('(\w+)', '([^']+)', '[^']*', '(OT|NT)'/g)].map(
  ([, code, name, testament]) => ({ code, name, testament, chapters: JSON.parse(readFileSync(here(`public/bibles/BSB/${code}.json`), 'utf8')).length }),
);
if (books.length !== 66) throw new Error(`expected 66 books, found ${books.length}`);
const totalChapters = books.reduce((n, b) => n + b.chapters, 0);
const today = new Date().toISOString().slice(0, 10);

writeFileSync(
  here('public/sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${site}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
`,
);
writeFileSync(here('public/robots.txt'), `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${site}sitemap.xml\n`);

const link = (path, text = path) => `[${text}](${site}#${path})`;
const section = (t, title) => {
  const list = books.filter((b) => b.testament === t);
  return [
    `### ${title} (${list.length} books, ${list.reduce((n, b) => n + b.chapters, 0)} chapters)`,
    '',
    '| Book | Chapters | Chapter list | Chapter 1 |',
    '| --- | ---: | --- | --- |',
    ...list.map((b) => `| ${b.name} | ${b.chapters} | ${link(`/books/${b.code}`)} | ${link(`/read/${b.code}/1`)} |`),
    '',
  ];
};

writeFileSync(
  here('docs/SITEMAP.md'),
  [
    '# Site map',
    '',
    `Every page of ${site}. Made by \`node scripts/build_sitemap.mjs\` on ${today}; run it again after adding a page or a book.`,
    '',
    '```',
    '/  Home: greeting, verse of the day, Continue reading, Open Bible',
    '├── #/books                         Bible: Old and New Testament book list',
    '│   └── #/books/{BOOK}              Chapter grid for one book (66 pages)',
    `│       └── #/read/{BOOK}/{CH}      A chapter (${totalChapters} pages)`,
    '│           └── #/read/{BOOK}/{CH}/{VERSE}   Same chapter, opened at a verse',
    '├── #/settings                      Text size, light/dark, first name, account',
    '├── #/signin                        Sign in',
    '├── #/signup                        Create an account',
    '└── #/reset?email=…                 Forgot password',
    '```',
    '',
    '## Main pages',
    '',
    '| Page | Address |',
    '| --- | --- |',
    `| Home | ${link('/')} |`,
    `| Books | ${link('/books')} |`,
    `| Settings | ${link('/settings')} |`,
    `| Sign in | ${link('/signin')} |`,
    `| Sign up | ${link('/signup')} |`,
    `| Forgot password | ${link('/reset')} |`,
    '',
    '## Bible',
    '',
    `66 books, ${totalChapters} chapters (Berean Standard Bible). A chapter is \`#/read/{BOOK}/{CHAPTER}\`, e.g. ${link('/read/JHN/3/16')}.`,
    'Old links of the form `#/KJV/JHN/3/16` still open in the reader. Any other address goes to Home.',
    '',
    ...section('OT', 'Old Testament'),
    ...section('NT', 'New Testament'),
    '## Files that are not pages',
    '',
    '| Path | What |',
    '| --- | --- |',
    '| `/bibles/{TRANSLATION}/{BOOK}.json` | Bible text, one file per book (BSB, KJV, NHEB, ASV, BBE, YLT, Webster, Geneva1599, SpaRV, FreBBB, GerElb1905) |',
    '| `/backgrounds/bg-01.svg` … `bg-24.svg` | Daily pictures |',
    '| `/api/*` | Accounts API (Render server only) |',
    '| `/sitemap.xml`, `/robots.txt` | For search engines |',
    '',
    '## Search engines',
    '',
    'Search engines ignore everything after `#`, so they see the whole site as one page and `sitemap.xml` lists only the home page.',
    'For chapters to show up in search results on their own, pages would need real paths (`/read/JHN/3`) instead of `#/read/JHN/3`,',
    'with the server sending index.html for them (server/static.mjs already does; GitHub Pages would need a 404.html copy).',
    '',
  ].join('\n'),
);
console.log(`sitemap.xml, robots.txt, SITEMAP.md: ${books.length} books, ${totalChapters} chapters`);
