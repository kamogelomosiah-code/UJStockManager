# Daily Bible

A simple, clean Bible reader. Open it, see a greeting and a verse of the day, then go straight into the Bible and carry on where you left off.
No ads, no clutter. (The name is a placeholder: set `VITE_APP_NAME` to change it.)

## What it does

| | |
| --- | --- |
| **Home** | Greeting and the verse of the day over a daily picture. Below it, two tabs: **Read** (Continue reading, the translation picker, a "find a book" box and the books; tap a book to open it) and **Community** |
| **Bible reader** | The full chapter with small verse numbers, Previous / Next across books, the chapter picker in the title and the translation chip in the top bar. 11 public-domain translations |
| **Highlights** | Tap verses, pick a colour. Saved on the device at once; synced when signed in |
| **Explain (AI)** | Tap verses → **Explain**, or **Explain this chapter**: meaning, background, how to live it, or ask your own question. Answers stream in from MasterAPI's AI through this site's server (the key stays private) |
| **Community** | Tap verses → **Share**: post them with what you understood. Everyone can read the feed on the home page; posting needs an account, and people can remove their own posts. Or **Send to a friend** |
| **Save my place** | Book, chapter and the verse at the top of the screen, on the device at once and synced when signed in |
| **Accounts** | Optional. Sign up / in / out with MasterAPI's own accounts. Reading, highlighting and Explain never need one |
| **Settings** | Text size, light or dark, first name (shown on home and on your community posts) |

The look follows Material 3 with Poppins for the interface and Lora for Bible text.

## Run it

Needs Node.js 20 or newer.

```bash
npm install
npm run dev          # http://localhost:3000
npm run dev:local    # everything on your computer: pretend MasterAPI + accounts server + website, emails printed in the terminal
npm run dev:demo     # website only, with pretend accounts kept in the browser
npm test             # unit tests
npm run build        # static site in dist/
npm start            # serves dist/ on $PORT (what Render runs)
```

## Turning on real accounts

Without settings the site is a plain reader. Accounts need the small server in `server.mjs`, which keeps the MasterAPI key private; MasterAPI itself does the
sign-up, sign-in, saved data and email codes. Follow **[docs/ACCOUNTS-SETUP.md](docs/ACCOUNTS-SETUP.md)**: set `MASTERAPI_URL` and `MASTERAPI_KEY` on Render
(and `MASTERAPI_RESET_PATH` to turn on Forgot password).

## Hosting

This repository is set up for:

- **Render (web service):** build `npm install && npm run build`, start `npm start`. `server.mjs` serves `dist/` and the accounts API.
- **GitHub Pages:** `.github/workflows/deploy.yml` builds and publishes to the `gh-pages` branch on every push to `main`
  (https://kamogelomosiah-code.github.io/mybible/). It has no server, so set the `VITE_API_URL` variable to your Render address if you want accounts there.

Pages have real addresses (`/read/JHN/3/16`), and `npm run build` pre-builds an HTML page for every book and chapter, plus `sitemap.xml`,
`robots.txt`, the app manifest and `404.html` (see [docs/SITEMAP.md](docs/SITEMAP.md)). Settings for the build:

| Variable | What | Default |
| --- | --- | --- |
| `SITE_URL` | The site's main address, used in canonical links, the sitemap and link previews | `https://mybible.space/` |
| `VITE_BASE` | The folder the site is served from | `/` (the Pages workflow sets `/mybible/`) |

Set `SITE_URL` to the same address on Render and in the repository variables, so search engines see one site, not two.
Icons live in `public/icons/` (`icon.svg` is the source; `node scripts/build_icons.cjs` redraws the PNGs and `public/og-image.png`).

## Bible text and licences

The text is stored with the app (no API, so it is fast and works offline) and loaded one book at a time from `public/bibles/<translation>/<BOOK>.json`.
The reader uses the **Berean Standard Bible (BSB)**, a modern translation dedicated to the public domain in 2023. Ten more public-domain
translations are already bundled and ready for a later translation picker: KJV, NHEB (a World English Bible edition), ASV, BBE, YLT, Webster,
Geneva 1599, Reina-Valera 1909 (Spanish), Bovet-Bonnet 1900 (French) and Elberfelder 1905 (German); see `src/data/translations.ts`.
The source is [scrollmapper/bible_databases](https://github.com/scrollmapper/bible_databases), converted by `scripts/build_bible_data.py`.
Popular modern translations (NIV, ESV, NLT, NKJV) and most South African language Bibles are copyrighted and need a licence.

## Pictures and verses

- The **365 verses of the day** are chosen in `scripts/build_verse_of_day.py` (edit the lists, run it, it writes `src/data/verseOfDay.ts` from the bundled BSB text and skips anything that is not in it).
- The **site map** (`docs/SITEMAP.md`, `public/sitemap.xml`, `public/robots.txt`) is written by `node scripts/build_sitemap.mjs [site address]`.
- The **24 daily pictures** in `public/backgrounds/` are calm landscapes drawn by `scripts/build_backgrounds.py` (sky, hills, fields, water, mountains; dawn to dusk). To use photos instead, add the files and list them in `src/data/backgrounds.ts`.

## How the code is laid out

```
src/
  App.tsx, main.tsx          page chrome, theme, which screen is showing
  config.ts                  app name, translation, accounts API address (from VITE_* variables)
  screens/                   Home, Books (list + chapter grid), Reader, Settings, Auth
  state/account.tsx          signed-in user; starts syncing while signed in
  cloud/                     api.ts (talks to the accounts server), memory.ts (demo only), errors.ts
  lib/
    bible.ts                 loads Bible text; getPassage() is the one way to read it
    place.ts, prefs.ts       saved place and settings (localStorage)
    sync.ts, syncRunner.ts   which copy wins, and when changes are sent to the account
    daily.ts                 greeting, day of year, picking the verse and picture
    router.ts                #/… pages
  data/                      books, translations, verse of the day, backgrounds
public/bibles/               Bible text, one JSON file per book per translation
public/backgrounds/          daily pictures
server.mjs, server/            site + accounts API (passes sign-in and saved data to MasterAPI)
```

## Getting ready for AI

Nothing AI-related is built. `getPassage(translation, book, chapter, from, to)` returns any passage as plain verses for a model to read, and the saved
place is one function call away. AI calls need an API key that must never be in the browser, so they will go through a small server or cloud function
that checks the signed-in user; the static reader keeps working on its own.
