import { ArrowLeft, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { BOOK_BY_CODE, BOOKS, type Book } from '../data/books.ts';
import { loadChapterCounts } from '../lib/bible.ts';
import { matchBooks, parseReference, type Reference } from '../lib/reference.ts';
import { Sheet } from './Sheet.tsx';

/** Pick a book, then a chapter. Typing "John 3:16" and pressing Enter jumps straight there. */
export function Navigator({
  translation,
  current,
  onGo,
  onClose,
}: {
  translation: string;
  current: { book: string; chapter: number };
  onGo: (ref: Reference) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<Book | null>(null);
  const [counts, setCounts] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    loadChapterCounts(translation).then(setCounts, () => setCounts(null));
  }, [translation]);

  const results = useMemo(() => (query.trim() ? matchBooks(query.replace(/\s*\d+([:. ]\d*)?\s*$/, '') || query) : BOOKS), [query]);
  const ref = parseReference(query);

  const submit = () => {
    // "John 3" or "John 3:16" opens the chapter; a bare book name ("1 John") shows its chapters.
    const hasChapter = /\D\s*\d+([:. ]\s*\d+)?\s*$/.test(query) && !/^\s*[123]\s*\D+$/.test(query);
    if (ref && hasChapter) onGo(ref);
    else if (results[0]) setPicked(results[0]);
  };

  if (picked) {
    const total = counts?.[picked.code] ?? 0;
    return (
      <Sheet title={picked.name} onClose={onClose} wide>
        <div className="px-5 pt-3">
          <button onClick={() => setPicked(null)} className="flex items-center gap-1 text-sm font-medium text-accent">
            <ArrowLeft size={16} /> All books
          </button>
        </div>
        <div className="grid grid-cols-5 gap-2 p-5 sm:grid-cols-8">
          {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
            const here = picked.code === current.book && n === current.chapter;
            return (
              <button
                key={n}
                onClick={() => onGo({ book: picked.code, chapter: n })}
                className={`aspect-square rounded-lg text-base font-medium tabular-nums ${here ? 'bg-accent text-page' : 'bg-panel hover:bg-accent-soft'}`}
              >
                {n}
              </button>
            );
          })}
        </div>
      </Sheet>
    );
  }

  const section = (title: string, list: Book[]) =>
    list.length > 0 && (
      <section className="px-5 pb-4">
        <h3 className="pb-2 pt-3 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {list.map((bk) => (
            <button
              key={bk.code}
              onClick={() => setPicked(bk)}
              className={`truncate rounded-lg px-3 py-2.5 text-left text-[15px] ${bk.code === current.book ? 'bg-accent-soft font-semibold text-accent' : 'hover:bg-panel'}`}
            >
              {bk.name}
            </button>
          ))}
        </div>
      </section>
    );

  const searching = query.trim().length > 0;
  return (
    <Sheet title="Go to" onClose={onClose} wide>
      <div className="sticky top-0 z-10 bg-page px-5 pb-2 pt-4">
        <label className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2.5 focus-within:border-accent">
          <Search size={18} className="text-muted" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
            placeholder="Book or reference, e.g. John 3:16"
            className="w-full bg-transparent text-base outline-none placeholder:text-muted"
            enterKeyHint="go"
          />
        </label>
        {searching && ref && /\d/.test(query) && (
          <button onClick={() => onGo(ref)} className="mt-2 w-full rounded-lg bg-accent px-3 py-2 text-left text-sm font-medium text-page">
            Open {BOOK_BY_CODE[ref.book].name} {ref.chapter}
            {ref.verse ? `:${ref.verse}` : ''}
          </button>
        )}
      </div>
      {searching ? (
        section('Books', results)
      ) : (
        <>
          {section('Old Testament', BOOKS.filter((bk) => bk.testament === 'OT'))}
          {section('New Testament', BOOKS.filter((bk) => bk.testament === 'NT'))}
        </>
      )}
    </Sheet>
  );
}
