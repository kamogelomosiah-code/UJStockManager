import { BookOpen, ChevronDown, ChevronLeft, ChevronRight, Copy, Share2, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Navigator } from './components/Navigator.tsx';
import { Reader } from './components/Reader.tsx';
import { SettingsPanel } from './components/SettingsPanel.tsx';
import { TranslationPicker } from './components/TranslationPicker.tsx';
import { BOOK_BY_CODE, BOOKS, bookIndex } from './data/books.ts';
import { TRANSLATION_BY_ID } from './data/translations.ts';
import { loadBook, loadChapterCounts, type BookText } from './lib/bible.ts';
import { toHash, useLocation, type Location } from './lib/location.ts';
import { useSettings } from './lib/settings.ts';

type Panel = 'nav' | 'translation' | 'settings' | 'compare' | null;

/** Loads one book of one translation; null while loading. */
function useBook(translation: string | undefined, book: string) {
  const [state, setState] = useState<{ key: string; text?: BookText; error?: string }>({ key: '' });
  const [attempt, setAttempt] = useState(0);
  const key = `${translation}/${book}`;
  useEffect(() => {
    if (!translation) return;
    let live = true;
    loadBook(translation, book).then(
      (text) => live && setState({ key, text }),
      (e: Error) => live && setState({ key, error: e.message }),
    );
    return () => {
      live = false;
    };
  }, [translation, book, key, attempt]);
  const current = state.key === key ? state : { key };
  return { ...current, retry: () => setAttempt((n) => n + 1) };
}

export default function App() {
  const [loc, go] = useLocation();
  const [settings, update] = useSettings();
  const [panel, setPanel] = useState<Panel>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [toast, setToast] = useState('');

  const book = BOOK_BY_CODE[loc.book];
  const translation = TRANSLATION_BY_ID[loc.translation];
  const main = useBook(loc.translation, loc.book);
  const compareId = settings.compareWith && settings.compareWith !== loc.translation ? settings.compareWith : '';
  const other = useBook(compareId || undefined, loc.book);

  useEffect(() => {
    loadChapterCounts(loc.translation).then(setCounts, () => setCounts({}));
  }, [loc.translation]);

  // Clear the selection and go to the top whenever the chapter changes.
  useEffect(() => {
    setSelected(new Set());
    if (!loc.verse) window.scrollTo({ top: 0 });
    document.title = `${book.name} ${loc.chapter} (${translation.abbr}) · Bible Online`;
  }, [loc.translation, loc.book, loc.chapter, loc.verse, book.name, translation.abbr]);

  const chapters = main.text?.length ?? counts[loc.book] ?? 0;
  const verses = main.text?.[loc.chapter - 1];

  const neighbour = useCallback(
    (step: 1 | -1): Location | null => {
      const ch = loc.chapter + step;
      if (ch >= 1 && ch <= chapters) return { ...loc, chapter: ch, verse: undefined };
      const next = BOOKS[bookIndex(loc.book) + step];
      if (!next) return null;
      return { ...loc, book: next.code, chapter: step === 1 ? 1 : counts[next.code] || 1, verse: undefined };
    },
    [loc, chapters, counts],
  );
  const prev = neighbour(-1);
  const next = neighbour(1);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (panel || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest('input, textarea')) return;
      if (e.key === 'ArrowLeft' && prev) go(prev);
      if (e.key === 'ArrowRight' && next) go(next);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [panel, prev, next, go]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2000);
  };

  const selectionText = () => {
    const nums = [...selected].sort((a, b) => a - b);
    const body = nums.map((n) => `${n} ${verses?.[n - 1]?.replace(/[[\]]/g, '') ?? ''}`).join(' ');
    const ranges: string[] = [];
    for (let i = 0; i < nums.length; i++) {
      let j = i;
      while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
      ranges.push(i === j ? `${nums[i]}` : `${nums[i]}-${nums[j]}`);
      i = j;
    }
    const ref = `${book.name} ${loc.chapter}:${ranges.join(',')} (${translation.abbr})`;
    const link = location.href.split('#')[0] + toHash({ ...loc, verse: nums[0] });
    return { text: `${body}\n— ${ref}`, ref, link };
  };

  const copy = async () => {
    const { text } = selectionText();
    try {
      await navigator.clipboard.writeText(text);
      flash('Copied');
    } catch {
      flash('Could not copy');
    }
  };

  const share = async () => {
    const { text, ref, link } = selectionText();
    if (navigator.share) {
      try {
        await navigator.share({ title: ref, text, url: link });
      } catch {
        /* closed */
      }
    } else {
      await navigator.clipboard.writeText(`${text}\n${link}`).catch(() => {});
      flash('Copied with link');
    }
  };

  const toggle = (n: number) =>
    setSelected((s) => {
      const nextSet = new Set(s);
      if (nextSet.has(n)) nextSet.delete(n);
      else nextSet.add(n);
      return nextSet;
    });

  const wide = Boolean(compareId);

  return (
    <div className="min-h-dvh pb-24">
      <header className="sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur">
        <div className={`mx-auto flex h-14 items-center gap-2 px-3 ${wide ? 'max-w-5xl' : 'max-w-3xl'}`}>
          <a href={toHash({ ...loc, verse: undefined })} className="flex items-center gap-2 pr-1 text-accent" aria-label="Bible Online">
            <BookOpen size={22} />
            <span className="hidden font-serif text-lg font-semibold sm:inline">Bible Online</span>
          </a>
          <button
            onClick={() => setPanel('nav')}
            className="flex min-w-0 items-center gap-1 rounded-full bg-panel px-4 py-2 font-semibold hover:bg-accent-soft"
          >
            <span className="truncate">
              {book.name} {loc.chapter}
            </span>
            <ChevronDown size={16} className="shrink-0" />
          </button>
          <button
            onClick={() => setPanel('translation')}
            className="flex items-center gap-1 rounded-full bg-panel px-3 py-2 text-sm font-bold text-accent hover:bg-accent-soft"
            title={translation.name}
          >
            {translation.abbr}
            <ChevronDown size={14} />
          </button>
          <button onClick={() => setPanel('settings')} className="ml-auto rounded-full p-2 hover:bg-panel" aria-label="Reading settings">
            <SlidersHorizontal size={20} />
          </button>
        </div>
      </header>

      <main className={`mx-auto px-5 sm:px-8 ${wide ? 'max-w-5xl' : 'max-w-2xl'}`}>
        <h1 className="pb-6 pt-8 text-center font-serif text-3xl font-semibold sm:text-4xl">
          {book.name} <span className="text-accent">{loc.chapter}</span>
        </h1>

        {main.error ? (
          <div className="rounded-xl bg-panel p-6 text-center">
            <p className="mb-3">This chapter didn't load. Check your connection.</p>
            <button onClick={main.retry} className="rounded-full bg-accent px-4 py-2 font-medium text-page">
              Try again
            </button>
          </div>
        ) : !main.text ? (
          <div className="space-y-3" aria-label="Loading">
            {Array.from({ length: 8 }, (_, i) => (
              <div key={i} className="h-4 animate-pulse rounded bg-panel" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
            ))}
          </div>
        ) : !verses ? (
          <p className="text-center text-muted">
            {book.name} has {chapters} chapters in this translation.
          </p>
        ) : (
          <Reader
            translation={loc.translation}
            verses={verses}
            compare={compareId || undefined}
            compareVerses={compareId ? (other.text?.[loc.chapter - 1] ?? (other.text ? [] : null)) : null}
            settings={settings}
            target={loc.verse}
            selected={selected}
            onToggle={toggle}
          />
        )}

        <nav className="mt-12 flex items-center justify-between gap-3 border-t border-line pt-6">
          {prev ? (
            <button onClick={() => go(prev)} className="flex items-center gap-1 rounded-full px-3 py-2 hover:bg-panel">
              <ChevronLeft size={18} /> {BOOK_BY_CODE[prev.book].abbr} {prev.chapter}
            </button>
          ) : (
            <span />
          )}
          {next ? (
            <button onClick={() => go(next)} className="flex items-center gap-1 rounded-full px-3 py-2 hover:bg-panel">
              {BOOK_BY_CODE[next.book].abbr} {next.chapter} <ChevronRight size={18} />
            </button>
          ) : (
            <span />
          )}
        </nav>
        <p className="mt-8 text-center text-xs text-muted">
          {translation.name} ({translation.year}). {translation.licence}
          {compareId && ` ${TRANSLATION_BY_ID[compareId].name}: ${TRANSLATION_BY_ID[compareId].licence}`}
        </p>
      </main>

      {/* Big side arrows on desktop, so reading on with a mouse is one click. */}
      {prev && (
        <button
          onClick={() => go(prev)}
          className="fixed left-3 top-1/2 hidden -translate-y-1/2 rounded-full border border-line bg-page p-3 text-muted shadow-sm hover:text-ink lg:block"
          aria-label="Previous chapter"
        >
          <ChevronLeft size={22} />
        </button>
      )}
      {next && (
        <button
          onClick={() => go(next)}
          className="fixed right-3 top-1/2 hidden -translate-y-1/2 rounded-full border border-line bg-page p-3 text-muted shadow-sm hover:text-ink lg:block"
          aria-label="Next chapter"
        >
          <ChevronRight size={22} />
        </button>
      )}

      {selected.size > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1 rounded-full bg-ink px-2 py-1.5 text-page shadow-xl">
            <span className="px-3 text-sm">{selectionText().ref.replace(/ \(.*\)$/, '')}</span>
            <button onClick={copy} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-white/10">
              <Copy size={16} /> Copy
            </button>
            <button onClick={share} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-sm hover:bg-white/10">
              <Share2 size={16} /> Share
            </button>
            <button onClick={() => setSelected(new Set())} className="rounded-full p-2 hover:bg-white/10" aria-label="Clear selection">
              <X size={16} />
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed inset-x-0 top-16 z-50 flex justify-center">
          <span className="rounded-full bg-ink px-4 py-2 text-sm text-page shadow-lg">{toast}</span>
        </div>
      )}

      {panel === 'nav' && (
        <Navigator
          translation={loc.translation}
          current={loc}
          onClose={() => setPanel(null)}
          onGo={(r) => {
            setPanel(null);
            go({ book: r.book, chapter: r.chapter, verse: r.verse });
          }}
        />
      )}
      {panel === 'translation' && (
        <TranslationPicker
          title="Translation"
          value={loc.translation}
          onClose={() => setPanel(null)}
          onPick={(id) => {
            setPanel(null);
            go({ translation: id, verse: loc.verse });
          }}
        />
      )}
      {panel === 'settings' && (
        <SettingsPanel settings={settings} update={update} onClose={() => setPanel(null)} onPickCompare={() => setPanel('compare')} />
      )}
      {panel === 'compare' && (
        <TranslationPicker
          title="Compare with"
          value={settings.compareWith}
          allowNone
          onClose={() => setPanel(null)}
          onPick={(id) => {
            update({ compareWith: id });
            setPanel(null);
          }}
        />
      )}
    </div>
  );
}
