import { BookOpen, Settings as Gear, Users } from "lucide-react";
import { useState } from "react";
import { BookGrid } from "../components/BookGrid.tsx";
import { CommunityFeed } from "../components/Community.tsx";
import { TranslationChip } from "../components/TranslationPicker.tsx";
import { APP_NAME } from "../config.ts";
import { BACKGROUNDS } from "../data/backgrounds.ts";
import { BOOK_BY_CODE } from "../data/books.ts";
import { VERSE_OF_DAY } from "../data/verseOfDay.ts";
import { greeting, pickForDay } from "../lib/daily.ts";
import { usePlace } from "../lib/place.ts";
import { usePrefs } from "../lib/prefs.ts";
import { readPath } from "../lib/router.ts";
import { useAccount } from "../state/account.tsx";

/** Home: greeting and verse of the day, then the Bible itself (translation and books). Tapping a book opens it. */
export function Home({ tab }: { tab: "read" | "community" }) {
  const prefs = usePrefs();
  const place = usePlace();
  const account = useAccount();
  const [now] = useState(() => new Date());
  const verse = pickForDay(VERSE_OF_DAY, now);
  const image = pickForDay(BACKGROUNDS, now);
  const reference = `${BOOK_BY_CODE[verse.book].name} ${verse.chapter}:${verse.verse}`;

  return (
    <div className="min-h-dvh">
      <section className="relative overflow-hidden bg-[#2c3550] text-white">
        <img
          src={`${import.meta.env.BASE_URL}${image}`}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/35 to-black/60" />
        <div className="relative z-10 mx-auto flex min-h-[46dvh] max-w-3xl flex-col px-6 pb-8 pt-[max(1rem,env(safe-area-inset-top))]">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold tracking-wide opacity-90">
              {APP_NAME}
            </span>
            <div className="-mr-2 flex items-center gap-1">
              {account.available && account.ready && !account.user && (
                <a
                  href="#/signin"
                  className="rounded-full px-3 py-2 text-sm font-medium hover:bg-white/15"
                >
                  Sign in
                </a>
              )}
              <a
                href="#/settings"
                aria-label="Settings"
                className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-white/15"
              >
                <Gear size={21} />
              </a>
            </div>
          </div>
          <div className="mt-auto pt-10">
            <h1 className="text-3xl font-semibold leading-tight sm:text-4xl">
              {greeting(now, prefs.name)}
            </h1>
            <figure className="mt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-widest opacity-80">
                Verse of the day
              </p>
              <blockquote className="font-serif text-xl leading-relaxed [text-shadow:0_1px_8px_rgb(0_0_0/0.35)] sm:text-2xl">
                <a
                  href={`#${readPath(verse.book, verse.chapter, verse.verse)}`}
                  className="hover:underline hover:decoration-white/50"
                >
                  {verse.text}
                </a>
              </blockquote>
              <figcaption className="mt-3 text-sm font-semibold uppercase tracking-wider opacity-90">
                {reference}
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      <div className="relative z-10 -mt-5 rounded-t-[28px] bg-page">
        <main className="mx-auto max-w-3xl px-5 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6">
          <nav
            aria-label="Home sections"
            className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-card p-1"
          >
            {(
              [
                ["read", "#/", "Read", BookOpen],
                ["community", "#/community", "Community", Users],
              ] as const
            ).map(([id, href, label, Icon]) => (
              <a
                key={id}
                href={href}
                aria-current={tab === id ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors ${
                  tab === id
                    ? "bg-tonal text-on-tonal shadow-sm"
                    : "text-subtle hover:bg-tonal/60"
                }`}
              >
                <Icon size={17} />
                {label}
              </a>
            ))}
          </nav>
          {tab === "community" ? (
            <CommunityFeed />
          ) : (
            <>
              {place && (
                <a
                  href={`#${readPath(place.book, place.chapter, place.verse)}`}
                  className="mb-6 flex items-center gap-4 rounded-3xl bg-accent px-5 py-4 text-on-accent shadow-sm transition hover:shadow-md active:scale-[0.99]"
                >
                  <BookOpen size={22} className="shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold">
                      Continue reading
                    </span>
                    <span className="block text-sm opacity-85">
                      {BOOK_BY_CODE[place.book].name} {place.chapter}:
                      {place.verse}
                    </span>
                  </span>
                </a>
              )}
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-xl font-semibold">The Bible</h2>
                <TranslationChip />
              </div>
              <BookGrid />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
