import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import type { Settings } from '../lib/settings.ts';

/** Words in [brackets] were added by the translators; show them in italics, as printed Bibles do. */
function renderText(text: string): ReactNode {
  const parts = text.split(/(\[[^\]]*\]?)/);
  return parts.map((p, i) =>
    p.startsWith('[') ? (
      <em key={i} className="opacity-80">
        {p.replace(/^\[|\]$/g, '')}
      </em>
    ) : (
      <Fragment key={i}>{p}</Fragment>
    ),
  );
}

export function Reader({
  translation,
  verses,
  compare,
  compareVerses,
  settings,
  target,
  selected,
  onToggle,
}: {
  translation: string;
  verses: string[];
  compare?: string;
  compareVerses?: string[] | null;
  settings: Settings;
  /** Verse to scroll to and mark (from a link like #/BSB/JHN/3/16). */
  target?: number;
  selected: Set<number>;
  onToggle: (verse: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!target) return;
    box.current?.querySelector(`[data-verse="${target}"]`)?.scrollIntoView({ block: 'center' });
  }, [target, verses]);

  const lang = TRANSLATION_BY_ID[translation]?.lang;
  const style = { fontSize: settings.fontSize, lineHeight: 1.75 };
  const mark = (n: number) => (selected.has(n) ? 'bg-mark rounded-sm' : n === target ? 'bg-accent-soft rounded-sm' : '');

  const num = (n: number) => (
    <sup className="mr-1 select-none text-[0.6em] font-semibold text-accent" aria-label={`Verse ${n}`}>
      {n}
    </sup>
  );

  if (compare && compareVerses) {
    const otherLang = TRANSLATION_BY_ID[compare]?.lang;
    const rows = Math.max(verses.length, compareVerses.length);
    return (
      <div ref={box} className="scripture font-serif" style={style}>
        <div className="mb-2 hidden grid-cols-2 gap-8 text-xs font-semibold uppercase tracking-wider text-muted sm:grid">
          <span>{TRANSLATION_BY_ID[translation]?.name}</span>
          <span>{TRANSLATION_BY_ID[compare]?.name}</span>
        </div>
        {Array.from({ length: rows }, (_, i) => i + 1).map((n) => (
          <div
            key={n}
            data-verse={n}
            onClick={() => onToggle(n)}
            className={`grid cursor-pointer gap-1 border-b border-line py-2 sm:grid-cols-2 sm:gap-8 ${mark(n)}`}
          >
            <p lang={lang}>
              {num(n)}
              {verses[n - 1] ? renderText(verses[n - 1]) : <span className="text-muted">—</span>}
            </p>
            <p lang={otherLang} className="text-[0.88em] text-muted sm:text-[1em] sm:text-ink">
              <span className="mr-1 text-[0.7em] font-semibold uppercase text-muted sm:hidden">{TRANSLATION_BY_ID[compare]?.abbr}</span>
              {compareVerses[n - 1] ? renderText(compareVerses[n - 1]) : <span className="text-muted">—</span>}
            </p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div ref={box} lang={lang} className="scripture font-serif" style={style}>
      {verses.map((text, i) => {
        const n = i + 1;
        if (!text) return null; // Verse not in this translation (e.g. Matthew 17:21 in modern texts).
        const Tag = settings.versePerLine ? 'p' : 'span';
        return (
          <Tag
            key={n}
            data-verse={n}
            onClick={() => onToggle(n)}
            className={`cursor-pointer ${settings.versePerLine ? 'mb-2 block' : ''} ${mark(n)}`}
          >
            {num(n)}
            {renderText(text)}{' '}
          </Tag>
        );
      })}
    </div>
  );
}
