import { Check } from 'lucide-react';
import { TRANSLATIONS } from '../data/translations.ts';
import { Sheet } from './Sheet.tsx';

export function TranslationPicker({
  title,
  value,
  onPick,
  onClose,
  allowNone,
}: {
  title: string;
  value: string;
  onPick: (id: string) => void;
  onClose: () => void;
  allowNone?: boolean;
}) {
  const languages = [...new Set(TRANSLATIONS.map((t) => t.language))];
  return (
    <Sheet title={title} onClose={onClose}>
      {allowNone && (
        <button onClick={() => onPick('')} className="flex w-full items-center justify-between px-5 py-3 text-left hover:bg-panel">
          <span className="font-medium">Off</span>
          {!value && <Check size={18} className="text-accent" />}
        </button>
      )}
      {languages.map((language) => (
        <section key={language}>
          <h3 className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-wider text-muted">{language}</h3>
          {TRANSLATIONS.filter((t) => t.language === language).map((t) => (
            <button
              key={t.id}
              onClick={() => onPick(t.id)}
              className={`flex w-full items-center gap-3 px-5 py-2.5 text-left hover:bg-panel ${t.id === value ? 'bg-accent-soft' : ''}`}
            >
              <span className="w-16 shrink-0 text-sm font-bold text-accent">{t.abbr}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate">{t.name}</span>
                <span className="block text-xs text-muted">{t.year}</span>
              </span>
              {t.id === value && <Check size={18} className="text-accent" />}
            </button>
          ))}
        </section>
      ))}
      <p className="px-5 py-4 text-xs text-muted">All translations here are public domain and stored with the app, so they load fast.</p>
    </Sheet>
  );
}
