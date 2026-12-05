import { useEffect, useState } from 'react';

export type Theme = 'light' | 'sepia' | 'dark';

export interface Settings {
  theme: Theme;
  /** Text size in px. */
  fontSize: number;
  /** Show each verse on its own line instead of as flowing paragraphs. */
  versePerLine: boolean;
  /** Second translation shown alongside, or '' for none. */
  compareWith: string;
}

const KEY = 'bible.settings';

const prefersDark = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;

export const DEFAULT_SETTINGS: Settings = {
  theme: prefersDark() ? 'dark' : 'light',
  fontSize: 19,
  versePerLine: false,
  compareWith: '',
};

function read(): Settings {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useSettings() {
  const [settings, setSettings] = useState<Settings>(read);
  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(settings));
    document.documentElement.dataset.theme = settings.theme;
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--page').trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
  }, [settings]);
  const update = (patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch }));
  return [settings, update] as const;
}
