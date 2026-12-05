# Bible Online

Read the Bible on the web, in many translations, on a phone or a computer.
This is the first, reading-only version. AI features come next (see [Getting ready for AI](#getting-ready-for-ai)).

The old **Stock & Sell** shop app is kept, unchanged, in [`archive/stock-app/`](archive/stock-app/).

## What it does

| | |
| --- | --- |
| **Read** | All 66 books, one chapter at a time, in a clean serif layout. Previous / next chapter buttons (they carry on into the next book), arrow keys on a computer, big side arrows on wide screens |
| **Go to** | Tap the book name: pick a book, then a chapter. Or type a reference such as `John 3:16`, `jn 3 16`, `1 Cor 13`, `Ps 23` and press Enter |
| **Translations** | 11 public-domain translations in English, Spanish, French and German (list below). Switching keeps your place |
| **Compare** | Show a second translation verse by verse: side by side on a computer, one under the other on a phone |
| **Verses** | Tap verses to select them, then **Copy** or **Share** (with the reference and a link) |
| **Links** | Every chapter and verse has its own address, e.g. `#/KJV/JHN/3/16`, so a link opens right at that verse |
| **Comfort** | Text size, light / sepia / dark themes, one verse per line or flowing paragraphs. The app remembers your settings and where you stopped reading |

There is no backend and no sign-in: the whole site is static files, so it can be hosted for free (GitHub Pages and Render are set up, see below).

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # reference parser tests
npm run build      # static site in dist/
```

## Put it online

`.github/workflows/deploy.yml` builds the app and publishes `dist/` to the `gh-pages` branch on every push to `main`.
This repository already serves GitHub Pages from `gh-pages`, so after merging, the app appears at
**https://kamogelomosiah-code.github.io/UJStockManager/**. (If it doesn't, open the repository's
*Settings → Pages* and check that the source is the `gh-pages` branch, `/ (root)` folder.)

**Render (web service):** build command `npm install && npm run build`, start command `npm start`. `server.mjs` is a tiny
dependency-free Node server that serves `dist/` on Render's `PORT`, with gzip and caching. A Render *Static Site*
(publish directory `dist`) also works and needs no start command.

Any other static host works too (Netlify, Vercel, Cloudflare Pages): build command `npm run build`, output folder `dist`.

## Translations and licences

Every bundled translation is public domain, so the text can be published, copied and shared freely.
The text comes from [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases) and is converted by
`scripts/build_bible_data.py` into one small file per book (`public/bibles/<translation>/<BOOK>.json`), so a chapter loads instantly.

| Code | Translation | Language | Status |
| --- | --- | --- | --- |
| BSB | Berean Standard Bible (2022) | English | Dedicated to the public domain, April 2023 |
| KJV | King James Version (1769) | English | Public domain (in the UK, Crown copyright via Letters Patent; reading online is fine, printing for sale in the UK needs permission) |
| NHEB | New Heart English Bible | English | Dedicated to the public domain |
| ASV | American Standard Version (1901) | English | Public domain |
| BBE | Bible in Basic English (1949/1964) | English | Public domain in the US |
| YLT | Young's Literal Translation (1898) | English | Public domain |
| WBT | Webster Bible (1833) | English | Public domain |
| GNV | Geneva Bible (1599) | English | Public domain |
| RV1909 | Reina-Valera (1909) | Español | Public domain |
| BBB | Bible Bovet Bonnet (1900) | Français | Public domain |
| ELB1905 | Elberfelder (1905) | Deutsch | Public domain |

Popular modern translations such as the NIV, ESV, NKJV and NLT are **copyrighted**. They can only be shown with a licence from
their publishers (for example through API.Bible, which needs an account and has display rules). Translations in South African
languages (isiZulu, Afrikaans, Sesotho and others) are also mostly under copyright by the Bible Society of South Africa; they can
be added the same way once a licence or a free source is found.

To add another public-domain translation: add its id to `TRANSLATIONS` in `scripts/build_bible_data.py`, download its JSON from
scrollmapper's `formats/json/` folder, run `python3 scripts/build_bible_data.py <download folder>`, and add a line to
`src/data/translations.ts` and to the table above.

## How the code is laid out

```
src/
  App.tsx                    page: top bar, chapter, prev/next, selection bar
  components/
    Reader.tsx               the chapter text (single or compare view)
    Navigator.tsx            book / chapter picker and reference search
    TranslationPicker.tsx    translation list
    SettingsPanel.tsx        text size, theme, layout, compare
    Sheet.tsx                the pop-up panel used by the three above
  data/
    books.ts                 the 66 books: codes, names, abbreviations
    translations.ts          bundled translations and their licences
  lib/
    bible.ts                 loads text; getPassage() is the one way to read Bible text
    reference.ts             reads "John 3:16" style references
    location.ts              current place, kept in the address and remembered
    settings.ts              reading settings, remembered on the device
public/bibles/               the Bible text, one JSON file per book
scripts/build_bible_data.py  makes public/bibles from the source files
archive/stock-app/           the previous project
```

## Getting ready for AI

Nothing AI-related is built yet. The app is shaped so it can be added without rework:

- `getPassage(translation, book, chapter, from, to)` in `src/lib/bible.ts` returns any passage as plain verses, ready to send to a model.
- Verse selection already exists, so "Explain these verses", "Compare translations" or "Ask a question about this chapter" can be a button on the selection bar.
- References are parsed in one place (`src/lib/reference.ts`), so an AI answer that cites "Romans 8:28" can be turned into a link.
- AI calls need an API key, which must never be in the browser. When AI is added, add a small server (or serverless function) that holds
  the key and that the app calls; the static reader keeps working on its own.
