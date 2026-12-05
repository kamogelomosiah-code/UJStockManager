// The shop's own look: logo (also the browser tab icon and home-screen icon), name and brand colour.
import type { Settings } from './types';

export const DEFAULT_COLOR = '#2E7D32';
export const BRAND_COLORS = ['#2E7D32', '#00796B', '#1565C0', '#283593', '#6A1B9A', '#AD1457', '#C62828', '#D84315', '#5D4037', '#37474F', '#111827'];

const hex = (h: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(h.trim()); if (!m) return null; const n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (c: number[]) => '#' + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * t);
const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
/** Contrast of white text on this colour (WCAG ratio). */
export const contrastWithWhite = (c: number[]) => 1.05 / (lum(c) + 0.05);

/** The colour actually used: darkened just enough that white text on it stays readable (4.5:1). */
export function usableColor(input?: string): { color: string; darkened: boolean } {
  let c = hex(input || '') || hex(DEFAULT_COLOR)!;
  let darkened = false;
  for (let i = 0; i < 40 && contrastWithWhite(c) < 4.5; i++) { c = mix(c, [0, 0, 0], 0.06); darkened = true; }
  return { color: toHex(c), darkened };
}

function setLink(rel: string, href: string, type?: string) {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) { el = document.createElement('link'); el.rel = rel; document.head.appendChild(el); }
  if (el.href !== href) el.href = href;
  if (type) el.type = type; else el.removeAttribute('type');
}

/** Paints the app in the shop's colour and puts its logo on the browser tab. */
export function applyBrand(s: Pick<Settings, 'brandColor' | 'logo' | 'shopName'>) {
  const { color } = usableColor(s.brandColor);
  const c = hex(color)!;
  const root = document.documentElement.style;
  root.setProperty('--color-primary', color);
  root.setProperty('--color-primary-container', toHex(mix(c, [255, 255, 255], 0.88)));
  root.setProperty('--color-on-primary-container', toHex(mix(c, [0, 0, 0], 0.45)));
  root.setProperty('--color-primary-dark', toHex(mix(c, [0, 0, 0], 0.35)));
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  setLink('icon', s.logo || './icon.svg', s.logo ? 'image/png' : 'image/svg+xml');
  setLink('apple-touch-icon', s.logo || './icon.svg');
  if (s.shopName) document.title = s.shopName;
}

/** Turns an uploaded picture into a square 256 px PNG (whole picture fits, transparent edges). */
export async function squareIcon(file: File, size = 256): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('Choose a picture (PNG, JPG, SVG or WebP).');
  if (file.size > 8 * 1024 * 1024) throw new Error('That picture is over 8 MB. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("Couldn't open that picture.")); i.src = url; });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const w = img.naturalWidth || size, h = img.naturalHeight || size;
    const k = Math.min(size / w, size / h);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (size - w * k) / 2, (size - h * k) / 2, w * k, h * k);
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
