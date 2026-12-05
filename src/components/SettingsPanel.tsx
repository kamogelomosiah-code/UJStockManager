import { Columns2, Minus, Plus } from 'lucide-react';
import { TRANSLATION_BY_ID } from '../data/translations.ts';
import type { Settings, Theme } from '../lib/settings.ts';
import { Sheet } from './Sheet.tsx';

const THEMES: { id: Theme; label: string; swatch: string }[] = [
  { id: 'light', label: 'Light', swatch: '#ffffff' },
  { id: 'sepia', label: 'Sepia', swatch: '#f8f1e3' },
  { id: 'dark', label: 'Dark', swatch: '#141312' },
];

export function SettingsPanel({
  settings,
  update,
  onPickCompare,
  onClose,
}: {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  onPickCompare: () => void;
  onClose: () => void;
}) {
  const row = 'flex items-center justify-between gap-4 px-5 py-4 border-b border-line';
  return (
    <Sheet title="Reading settings" onClose={onClose}>
      <div className={row}>
        <span>Text size</span>
        <div className="flex items-center gap-2">
          <button
            className="rounded-full border border-line p-2 hover:bg-panel disabled:opacity-40"
            onClick={() => update({ fontSize: settings.fontSize - 1 })}
            disabled={settings.fontSize <= 14}
            aria-label="Smaller text"
          >
            <Minus size={16} />
          </button>
          <span className="w-8 text-center tabular-nums">{settings.fontSize}</span>
          <button
            className="rounded-full border border-line p-2 hover:bg-panel disabled:opacity-40"
            onClick={() => update({ fontSize: settings.fontSize + 1 })}
            disabled={settings.fontSize >= 30}
            aria-label="Bigger text"
          >
            <Plus size={16} />
          </button>
        </div>
      </div>
      <div className={row}>
        <span>Theme</span>
        <div className="flex gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => update({ theme: t.id })}
              className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm ${settings.theme === t.id ? 'border-accent text-accent' : 'border-line'}`}
            >
              <span className="h-3.5 w-3.5 rounded-full border border-line" style={{ background: t.swatch }} />
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <label className={`${row} cursor-pointer`}>
        <span>One verse per line</span>
        <input
          type="checkbox"
          className="h-5 w-5 accent-[var(--accent)]"
          checked={settings.versePerLine}
          onChange={(e) => update({ versePerLine: e.target.checked })}
        />
      </label>
      <button className={`${row} w-full text-left hover:bg-panel`} onClick={onPickCompare}>
        <span className="flex items-center gap-2">
          <Columns2 size={18} /> Compare with another translation
        </span>
        <span className="text-sm text-muted">{settings.compareWith ? TRANSLATION_BY_ID[settings.compareWith]?.abbr : 'Off'}</span>
      </button>
    </Sheet>
  );
}
