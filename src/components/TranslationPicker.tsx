import { Check, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { TRANSLATIONS, TRANSLATION_BY_ID } from '../data/translations.ts';
import { updatePrefs, usePrefs } from '../lib/prefs.ts';
import { Sheet } from './Sheet.tsx';

/** A chip showing the current translation; tapping it opens the list. */
export function TranslationChip({ compact = false, className = '' }: { compact?: boolean; className?: string }) {
  const prefs = usePrefs();
  const [open, setOpen] = useState(false);
  const t = TRANSLATION_BY_ID[prefs.translation];
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={`Translation: ${t.name}. Change`}
        className={`inline-flex h-9 items-center gap-1 rounded-full bg-tonal px-3 text-sm font-semibold text-on-tonal transition hover:brightness-95 ${className}`}
      >
        {t.abbr}
        {!compact && <span className="hidden font-normal opacity-80 sm:inline">· {t.name}</span>}
        <ChevronDown size={15} />
      </button>
      {open && <TranslationSheet onClose={() => setOpen(false)} />}
    </>
  );
}

export function TranslationSheet({ onClose }: { onClose: () => void }) {
  const prefs = usePrefs();
  const languages = [...new Set(TRANSLATIONS.map((t) => t.language))];
  return (
    <Sheet title="Choose a translation" onClose={onClose}>
      {languages.map((lang) => (
        <section key={lang} className="mb-3">
          <h3 className="mb-1 mt-2 text-xs font-semibold uppercase tracking-widest text-muted">{lang}</h3>
          <ul>
            {TRANSLATIONS.filter((t) => t.language === lang).map((t) => {
              const on = t.id === prefs.translation;
              return (
                <li key={t.id}>
                  <button
                    onClick={() => {
                      if (!on) updatePrefs({ translation: t.id });
                      onClose();
                    }}
                    aria-pressed={on}
                    className={`flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors ${on ? 'bg-tonal text-on-tonal' : 'hover:bg-card'}`}
                  >
                    <span className="w-14 shrink-0 text-sm font-semibold">{t.abbr}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block">{t.name}</span>
                      <span className="block text-xs text-subtle">{t.year}</span>
                    </span>
                    {on && <Check size={18} className="shrink-0" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </Sheet>
  );
}
