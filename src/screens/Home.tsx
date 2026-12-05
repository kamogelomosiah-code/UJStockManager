import { ArrowRight, BookOpen, Settings as Gear, Users } from 'lucide-react';
import { useState } from 'react';
import { BookGrid } from '../components/BookGrid.tsx';
import { CommunityFeed } from '../components/Community.tsx';
import { TranslationChip } from '../components/TranslationPicker.tsx';
import { APP_NAME } from '../config.ts';
import { BOOK_BY_CODE } from '../data/books.ts';
import { VERSE_OF_DAY } from '../data/verseOfDay.ts';
import { greeting, pickForDay } from '../lib/daily.ts';
import { usePlace } from '../lib/place.ts';
import { usePrefs } from '../lib/prefs.ts';
import { link, readPath } from '../lib/router.ts';
import { useAccount } from '../state/account.tsx';

/**
 * Home: greeting and verse of the day, then the Bible itself (translation and books). Tapping a book opens it.
 * A plain page: on a phone everything is one column; on a wide screen the greeting and verse stay on the left
 * while the books (or the community) fill the right.
 */
export function Home({ tab }: { tab: 'read' | 'community' }) {
  const prefs = usePrefs();
  const place = usePlace();
  const account = useAccount();
  const [now] = useState(() => new Date());
  const verse = pickForDay(VERSE_OF_DAY, now);
  const reference = `${BOOK_BY_CODE[verse.book].name} ${verse.chapter}:${verse.verse}`;

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-10 lg:pt-6">
        <a href={link('/')} className="-ml-1 flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 text-[15px] font-semibold">
          <img src={`${import.meta.env.BASE_URL}icons/icon.svg`} alt="" className="h-8 w-8 rounded-lg" />
          {APP_NAME}
        </a>
        <div className="-mr-2 flex items-center gap-1">
          {account.available && account.ready && !account.user && (
            <a href={link('/signin')} className="rounded-full px-4 py-2 text-sm font-medium text-accent hover:bg-tonal">
              Sign in
            </a>
          )}
          <a href={link('/settings')} aria-label="Settings" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-tonal">
            <Gear size={21} />
          </a>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:px-10">
        <aside className="pt-6 lg:sticky lg:top-0 lg:self-start lg:pt-12">
          <h1 className="text-[1.9rem] font-semibold leading-tight tracking-tight sm:text-4xl">{greeting(now, prefs.name)}</h1>

          <figure className="mt-5 rounded-[28px] bg-card p-6 sm:p-7">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-accent">Verse of the day</p>
            <blockquote className="font-serif text-xl leading-relaxed sm:text-[1.4rem]">{verse.text}</blockquote>
            <figcaption className="mt-4 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-subtle">{reference}</span>
              <a
                href={link(readPath(verse.book, verse.chapter, verse.verse))}
                className="-mr-2 inline-flex h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-accent hover:bg-tonal"
              >
                Read <ArrowRight size={15} />
              </a>
            </figcaption>
          </figure>

          {place && (
            <a
              href={link(readPath(place.book, place.chapter, place.verse))}
              className="mt-4 flex items-center gap-4 rounded-[28px] bg-accent px-6 py-4 text-on-accent shadow-sm transition hover:shadow-md active:scale-[0.99]"
            >
              <BookOpen size={22} className="shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">Continue reading</span>
                <span className="block text-sm opacity-85">
                  {BOOK_BY_CODE[place.book].name} {place.chapter}:{place.verse}
                </span>
              </span>
              <ArrowRight size={18} className="shrink-0 opacity-80" />
            </a>
          )}
        </aside>

        <main className="pt-8 lg:pt-12">
          <nav aria-label="Home sections" className="mb-6 grid grid-cols-2 gap-1 rounded-full bg-card p-1 lg:max-w-sm">
            {(
              [
                ['read', link('/'), 'Read', BookOpen],
                ['community', link('/community'), 'Community', Users],
              ] as const
            ).map(([id, href, label, Icon]) => (
              <a
                key={id}
                href={href}
                aria-current={tab === id ? 'page' : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors ${
                  tab === id ? 'bg-tonal text-on-tonal shadow-sm' : 'text-subtle hover:bg-tonal/60'
                }`}
              >
                <Icon size={17} />
                {label}
              </a>
            ))}
          </nav>
          {tab === 'community' ? (
            <CommunityFeed />
          ) : (
            <>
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
