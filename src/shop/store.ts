// The shop's data on this device: saved in the browser first (works offline), shared through the
// server when it can, and merged record by record so nothing done on another phone is lost.
import { useSyncExternalStore } from 'react';
import type { Category, Movement, MoveKind, PayMethod, Place, Product, Sale, SaleLine, Settings, ShopState, StaffMember, StaffRole, Unit } from './types';
import { UNITS } from './types';
import { isShopState, mergeStates } from './merge';
import { authFetch } from '../lib/api';

const KEY = 'shop_v2';
const DIRTY = 'shop_v2_dirty';
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const now = () => Date.now();

// ---------- Start-up data ----------

function freshState(): ShopState {
  const t = now();
  const places: Place[] = [
    { id: 'shop', name: 'Shop floor', updatedAt: t },
    { id: 'store', name: 'Storeroom', updatedAt: t },
  ];
  const categories: Category[] = ['Drinks', 'Snacks', 'Groceries', 'Household', 'Other'].map((name) => ({ id: slug(name), name, updatedAt: t }));
  return { v: 2, products: [], places, categories, movements: [], sales: [], settings: { shopName: 'My Shop', currency: 'ZAR', taxMode: 'none', taxRate: 15, receiptNote: 'Thank you for shopping with us!', sellPlace: 'shop', updatedAt: 0 } };
}
const slug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || uid();

/** The old cafeteria app's stock becomes products with an opening stock at their old location. */
function fromOldApp(): ShopState | null {
  let items: any[] | null = null;
  try { items = JSON.parse(localStorage.getItem('functionhead_inventory') || 'null'); } catch { /* none */ }
  if (!Array.isArray(items) || !items.length) return null;
  return convertOld(items, localStorage.getItem('uj_currency') || 'ZAR');
}
export function convertOld(items: any[], currency = 'ZAR'): ShopState {
  const s = freshState();
  const t = now();
  s.settings = { ...s.settings, currency, shopName: 'UJ Cafeteria', updatedAt: 1 };
  const place = (name: string) => {
    const n = String(name || 'Storeroom').trim();
    let p = s.places.find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (!p) s.places.push((p = { id: slug(n), name: n, updatedAt: t }));
    return p.id;
  };
  const cat = (name: string) => {
    const n = String(name || 'Other').trim();
    let c = s.categories.find((x) => x.name.toLowerCase() === n.toLowerCase());
    if (!c) s.categories.push((c = { id: slug(n), name: n, updatedAt: t }));
    return c.id;
  };
  for (const it of items) {
    const id = `old-${it.id}`;
    s.products.push({ id, name: String(it.name || 'Item'), category: cat(it.category), price: Number(it.retailPrice ?? it.price) || 0, cost: Number(it.costPrice) || 0, unit: 'each', reorderAt: Number(it.lowStockThreshold ?? it.minThreshold) || 0, reorderQty: Math.max(1, (Number(it.minThreshold) || 5) * 2), sku: it.sku || undefined, createdAt: t, updatedAt: t });
    const q = Number(it.quantity) || 0;
    if (q) s.movements.push({ id: `old-open-${it.id}`, productId: id, placeId: place(it.location), qty: q, kind: 'opening', at: t, by: 'Import', updatedAt: t });
  }
  return s;
}

function load(): ShopState {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (isShopState(s)) return s;
  } catch { /* broken copy */ }
  return fromOldApp() || freshState();
}

// ---------- The store ----------

let state: ShopState = load();
let derivedCache: Derived | null = null;
const listeners = new Set<() => void>();
const emit = () => { derivedCache = null; listeners.forEach((l) => l()); };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full */ } };

export function useShop(): ShopState {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state);
}
export const getState = () => state;

let me = 'Someone';
export const setActor = (name: string) => { me = name; };

function commit(next: ShopState) {
  state = next;
  save();
  try { localStorage.setItem(DIRTY, '1'); } catch { /* ignore */ }
  emit();
  schedulePush();
}

// ---------- Worked-out numbers ----------

export interface Derived {
  /** product id → place id → quantity */
  stock: Map<string, Map<string, number>>;
  total: (productId: string) => number;
  products: Product[]; // active (not deleted, not hidden), sorted by name
  all: Product[]; // not deleted, including hidden ones
  places: Place[];
  categories: Category[];
  placeName: (id: string) => string;
  categoryName: (id: string) => string;
  status: (p: Product) => 'ok' | 'low' | 'out';
}

export function derive(s: ShopState = state): Derived {
  if (s === state && derivedCache) return derivedCache;
  const stock = new Map<string, Map<string, number>>();
  for (const m of s.movements) {
    const byPlace = stock.get(m.productId) || new Map<string, number>();
    byPlace.set(m.placeId, round((byPlace.get(m.placeId) || 0) + m.qty));
    stock.set(m.productId, byPlace);
  }
  const total = (id: string) => round([...(stock.get(id)?.values() || [])].reduce((a, b) => a + b, 0));
  const places = s.places.filter((p) => !p.deleted);
  const categories = s.categories.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name));
  const pn = new Map(s.places.map((p) => [p.id, p.name]));
  const cn = new Map(s.categories.map((c) => [c.id, c.name]));
  const d: Derived = {
    stock, total,
    products: s.products.filter((p) => !p.deleted && !p.inactive).sort((a, b) => a.name.localeCompare(b.name)),
    all: s.products.filter((p) => !p.deleted).sort((a, b) => a.name.localeCompare(b.name)),
    places, categories,
    placeName: (id) => pn.get(id) || 'Unknown place',
    categoryName: (id) => cn.get(id) || 'Other',
    status: (p) => { if (p.untracked) return 'ok'; const q = total(p.id); return q <= 0 ? 'out' : q <= p.reorderAt ? 'low' : 'ok'; },
  };
  if (s === state) derivedCache = d;
  return d;
}
const round = (n: number) => Math.round(n * 1000) / 1000;

// ---------- Changes ----------

const move = (productId: string, placeId: string, qty: number, kind: MoveKind, extra: Partial<Movement> = {}): Movement =>
  ({ id: uid(), productId, placeId, qty: round(qty), kind, at: now(), by: me, updatedAt: now(), ...extra });

export function saveProduct(p: Omit<Product, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }, opening?: { qty: number; placeId: string }) {
  const t = now();
  const existing = p.id ? state.products.find((x) => x.id === p.id) : undefined;
  const product: Product = { ...existing, ...p, id: p.id || uid(), createdAt: existing?.createdAt || t, updatedAt: t } as Product;
  const movements = opening && opening.qty ? [...state.movements, move(product.id, opening.placeId, opening.qty, 'opening', { unitCost: product.cost })] : state.movements;
  commit({ ...state, products: [...state.products.filter((x) => x.id !== product.id), product], movements });
  return product;
}
export function deleteProduct(id: string) {
  commit({ ...state, products: state.products.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: now() } : p)) });
}

export function receive(productId: string, placeId: string, qty: number, unitCost?: number, note?: string) {
  let products = state.products;
  if (unitCost !== undefined && unitCost >= 0) products = products.map((p) => (p.id === productId && p.cost !== unitCost ? { ...p, cost: unitCost, updatedAt: now() } : p));
  commit({ ...state, products, movements: [...state.movements, move(productId, placeId, qty, 'receive', { unitCost, note })] });
}
/** Sets the real number on a shelf (records the difference). */
export function countStock(productId: string, placeId: string, counted: number, note?: string) {
  const have = derive().stock.get(productId)?.get(placeId) || 0;
  const diff = round(counted - have);
  if (!diff) return 0;
  commit({ ...state, movements: [...state.movements, move(productId, placeId, diff, 'count', { note: note || `Counted ${counted}` })] });
  return diff;
}
/** A stock take: sets many shelves at once and records each difference with the same reason. */
export function countMany(place: string, counts: Array<{ productId: string; counted: number }>, reason: string) {
  const d = derive();
  const out: Movement[] = [];
  for (const c of counts) {
    const diff = round(c.counted - (d.stock.get(c.productId)?.get(place) || 0));
    if (diff) out.push(move(c.productId, place, diff, 'count', { note: `${reason} · counted ${c.counted}` }));
  }
  if (out.length) commit({ ...state, movements: [...state.movements, ...out] });
  return out.length;
}
export function moveStock(productId: string, from: string, to: string, qty: number) {
  const id = uid();
  commit({ ...state, movements: [...state.movements, move(productId, from, -qty, 'move', { note: `To ${derive().placeName(to)}`, id: id + 'a' }), move(productId, to, qty, 'move', { note: `From ${derive().placeName(from)}`, id: id + 'b' })] });
}
export function writeOff(productId: string, placeId: string, qty: number, reason: string) {
  commit({ ...state, movements: [...state.movements, move(productId, placeId, -qty, 'writeoff', { note: reason })] });
}

export interface CartLine { productId: string; qty: number; price: number }
export function totals(lines: CartLine[], discount: { kind: 'amount' | 'percent'; value: number }, s: Settings = state.settings) {
  const subtotal = money(lines.reduce((t, l) => t + l.qty * l.price, 0));
  const disc = money(Math.min(subtotal, discount.kind === 'percent' ? (subtotal * Math.max(0, discount.value)) / 100 : Math.max(0, discount.value)));
  const after = subtotal - disc;
  const rate = s.taxRate / 100;
  const tax = s.taxMode === 'added' ? money(after * rate) : s.taxMode === 'included' ? money(after - after / (1 + rate)) : 0;
  const total = money(s.taxMode === 'added' ? after + tax : after);
  return { subtotal, discount: disc, tax, total };
}
const money = (n: number) => Math.round(n * 100) / 100;

export function checkout(lines: CartLine[], discount: { kind: 'amount' | 'percent'; value: number }, method: PayMethod, paid: number): Sale {
  const d = derive();
  const t = now();
  const placeId = state.settings.sellPlace && d.places.some((p) => p.id === state.settings.sellPlace) ? state.settings.sellPlace : d.places[0]?.id || 'shop';
  const sum = totals(lines, discount);
  const saleLines: SaleLine[] = lines.map((l) => {
    const p = state.products.find((x) => x.id === l.productId)!;
    return { productId: l.productId, name: p?.name || 'Item', qty: l.qty, price: l.price, cost: p?.cost || 0, unit: p?.unit || 'each' };
  });
  const id = uid();
  const sale: Sale = {
    id, no: saleNumber(t), at: t, by: me, placeId, lines: saleLines, ...sum, method,
    paid: method === 'cash' ? Math.max(paid, sum.total) : sum.total,
    change: method === 'cash' ? money(Math.max(0, paid - sum.total)) : 0,
    updatedAt: t,
  };
  const tracked = new Set(state.products.filter((p) => !p.untracked).map((p) => p.id));
  const out = saleLines.filter((l) => tracked.has(l.productId)).map((l) => move(l.productId, placeId, -l.qty, 'sale', { saleId: id }));
  commit({ ...state, sales: [...state.sales, sale], movements: [...state.movements, ...out] });
  return sale;
}
const saleNumber = (t: number) => {
  const d = new Date(t);
  return `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
};

export function voidSale(id: string, reason: string) {
  const sale = state.sales.find((s) => s.id === id);
  if (!sale || sale.voided) return;
  const back = sale.lines.map((l) => move(l.productId, sale.placeId, l.qty, 'void', { saleId: id, note: reason }));
  commit({ ...state, sales: state.sales.map((s) => (s.id === id ? { ...s, voided: { at: now(), by: me, reason }, updatedAt: now() } : s)), movements: [...state.movements, ...back] });
}

export function savePlace(name: string, id?: string) {
  const t = now();
  const place: Place = { id: id || slug(name) + '-' + uid().slice(-4), name: name.trim(), updatedAt: t };
  commit({ ...state, places: [...state.places.filter((p) => p.id !== place.id), place] });
  return place;
}
export function deletePlace(id: string) { commit({ ...state, places: state.places.map((p) => (p.id === id ? { ...p, deleted: true, updatedAt: now() } : p)) }); }
export function saveCategory(name: string, id?: string) {
  const c: Category = { id: id || slug(name) + '-' + uid().slice(-4), name: name.trim(), updatedAt: now() };
  commit({ ...state, categories: [...state.categories.filter((x) => x.id !== c.id), c] });
  return c;
}
export function deleteCategory(id: string) { commit({ ...state, categories: state.categories.map((c) => (c.id === id ? { ...c, deleted: true, updatedAt: now() } : c)) }); }
export function saveSettings(patch: Partial<Settings>) { commit({ ...state, settings: { ...state.settings, ...patch, updatedAt: now() } }); }

// ---------- Staff on shared devices ----------

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
export async function saveStaff(p: { id?: string; name: string; role: StaffRole; pin?: string; inactive?: boolean }) {
  const existing = p.id ? (state.staff || []).find((x) => x.id === p.id) : undefined;
  let pinHash = existing?.pinHash || '';
  let salt = existing?.salt || '';
  if (p.pin) { salt = uid() + uid(); pinHash = await sha256(salt + p.pin); }
  const m: StaffMember = { id: existing?.id || uid(), name: p.name.trim(), role: p.role, pinHash, salt, inactive: p.inactive || undefined, updatedAt: now() };
  commit({ ...state, staff: [...(state.staff || []).filter((x) => x.id !== m.id), m] });
  return m;
}
export function deleteStaff(id: string) {
  commit({ ...state, staff: (state.staff || []).map((x) => (x.id === id ? { ...x, deleted: true, updatedAt: now() } : x)) });
}
export const activeStaff = (s: ShopState = state) => (s.staff || []).filter((x) => !x.deleted && !x.inactive).sort((a, b) => a.name.localeCompare(b.name));
export async function checkPin(member: StaffMember, pin: string) { return (await sha256(member.salt + pin)) === member.pinHash; }

// ---------- Product CSV ----------

export const PRODUCT_COLUMNS = ['Name', 'Category', 'SKU', 'Barcode', 'Unit', 'Price', 'Cost', 'Low stock at', 'Usual order', 'Active', 'Stock tracked', 'Opening stock'] as const;

export function productsCsv(): string {
  const d = derive();
  const rows = d.all.map((p) => [p.name, d.categoryName(p.category), p.sku || '', p.barcode || '', p.unit, p.price, p.cost, p.reorderAt, p.reorderQty, p.inactive ? 'no' : 'yes', p.untracked ? 'no' : 'yes', '']);
  return toCsv([[...PRODUCT_COLUMNS], ...rows]);
}
export function toCsv(rows: unknown[][]) {
  return rows.map((r) => r.map((x) => { const v = String(x ?? ''); return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v; }).join(',')).join('\n');
}
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const t = text.replace(/^\uFEFF/, '');
  const first = t.split(/\r?\n/, 1)[0];
  const sep = first.includes(';') && !first.includes(',') ? ';' : ',';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export interface ImportRow {
  line: number;
  action: 'new' | 'update' | 'error';
  errors: string[];
  name: string;
  data?: Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'category'> & { id?: string; categoryName: string };
  opening?: number;
}
const yes = (v: string | undefined, dflt: boolean) => { const x = (v || '').trim().toLowerCase(); return x ? !['no', 'n', 'false', '0', 'off'].includes(x) : dflt; };
const numOr = (v: string | undefined, dflt: number) => { const x = (v || '').replace(/[R\s]/gi, '').replace(',', '.'); if (!x) return dflt; const n = Number(x); return Number.isFinite(n) ? n : NaN; };

/** Reads a product CSV and says, row by row, what would happen. Nothing changes until applyImport. */
export function previewImport(text: string): ImportRow[] {
  const rows = parseCsv(text);
  if (rows.length < 2) throw new Error('The file has no product rows. Use the template: a header row, then one product per row.');
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const ix = {
    name: col('name', 'product', 'product name'), category: col('category'), sku: col('sku', 'code', 'product code'), barcode: col('barcode', 'ean', 'upc'),
    unit: col('unit', 'sold per'), price: col('price', 'selling price', 'retail price'), cost: col('cost', 'cost price'), low: col('low stock at', 'reorder at', 'low stock'),
    order: col('usual order', 'reorder qty', 'reorder quantity'), active: col('active'), tracked: col('stock tracked', 'tracked'), opening: col('opening stock', 'quantity', 'qty', 'stock'),
  };
  if (ix.name < 0 || ix.price < 0) throw new Error('The header row needs at least "Name" and "Price" columns.');
  const d = derive();
  const seenBarcodes = new Set<string>();
  return rows.slice(1).map((r, i) => {
    const get = (k: keyof typeof ix) => (ix[k] >= 0 ? (r[ix[k]] || '').trim() : '');
    const errors: string[] = [];
    const name = get('name');
    if (!name) errors.push('No name');
    const price = numOr(get('price'), NaN);
    if (!Number.isFinite(price) || price < 0) errors.push('Price must be a number');
    const cost = numOr(get('cost'), 0);
    if (!Number.isFinite(cost) || cost < 0) errors.push('Cost must be a number');
    const reorderAt = numOr(get('low'), 5);
    const reorderQty = numOr(get('order'), 12);
    if (!Number.isFinite(reorderAt) || !Number.isFinite(reorderQty)) errors.push('Low stock and usual order must be numbers');
    const opening = numOr(get('opening'), 0);
    if (!Number.isFinite(opening)) errors.push('Opening stock must be a number');
    const unitRaw = get('unit').toLowerCase() || 'each';
    const unit = (UNITS as string[]).includes(unitRaw) ? (unitRaw as Unit) : null;
    if (!unit) errors.push(`Unit must be one of ${UNITS.join(', ')}`);
    const sku = get('sku');
    const barcode = get('barcode');
    if (barcode && seenBarcodes.has(barcode)) errors.push('Barcode appears twice in the file');
    if (barcode) seenBarcodes.add(barcode);
    const match = d.all.find((p) => (sku && p.sku?.toLowerCase() === sku.toLowerCase()) || (barcode && p.barcode === barcode)) || (!sku && !barcode ? d.all.find((p) => p.name.toLowerCase() === name.toLowerCase()) : undefined);
    if (barcode && !errors.length) { const other = d.all.find((p) => p.barcode === barcode && p.id !== match?.id); if (other) errors.push(`${other.name} already has this barcode`); }
    if (errors.length) return { line: i + 2, action: 'error' as const, errors, name: name || '(no name)' };
    return {
      line: i + 2, action: match ? 'update' as const : 'new' as const, errors, name, opening: !match && opening > 0 ? opening : undefined,
      data: {
        id: match?.id, name, categoryName: get('category') || (match ? d.categoryName(match.category) : 'Other'), price, cost, unit: unit!, reorderAt, reorderQty,
        sku: sku || match?.sku || undefined, barcode: barcode || match?.barcode || undefined, emoji: match?.emoji, color: match?.color, notes: match?.notes,
        inactive: !yes(get('active'), !match?.inactive) || undefined, untracked: !yes(get('tracked'), !match?.untracked) || undefined,
      },
    };
  });
}

/** Applies the good rows of a preview in one change. Returns how many products were added and updated. */
export function applyImport(rows: ImportRow[], openingPlace: string) {
  const t = now();
  let next = { ...state, products: [...state.products], categories: [...state.categories], movements: [...state.movements] };
  const catId = (name: string) => {
    let c = next.categories.find((x) => !x.deleted && x.name.toLowerCase() === name.toLowerCase());
    if (!c) next.categories.push((c = { id: slug(name) + '-' + uid().slice(-4), name, updatedAt: t }));
    return c.id;
  };
  let added = 0, updated = 0;
  for (const r of rows) {
    if (r.action === 'error' || !r.data) continue;
    const { categoryName, id, ...rest } = r.data;
    const existing = id ? next.products.find((p) => p.id === id) : undefined;
    const p: Product = { ...existing, ...rest, category: catId(categoryName), id: id || uid(), createdAt: existing?.createdAt || t, updatedAt: t } as Product;
    next.products = [...next.products.filter((x) => x.id !== p.id), p];
    if (r.opening && !existing) next.movements.push(move(p.id, openingPlace, r.opening, 'opening', { unitCost: p.cost, note: 'CSV import' }));
    existing ? updated++ : added++;
  }
  commit(next);
  return { added, updated };
}

export function importBackup(data: unknown) {
  if (isShopState(data)) return commit(mergeStates(state, data));
  if (Array.isArray(data)) return commit(mergeStates(state, convertOld(data)));
  throw new Error("That file isn't a backup from this app.");
}

// ---------- Sharing between devices ----------

export type SyncStatus = 'local' | 'waiting' | 'syncing' | 'synced';
let sync: SyncStatus = 'local';
let shared = true;
const syncListeners = new Set<() => void>();
const setSync = (s: SyncStatus) => { sync = s; syncListeners.forEach((l) => l()); };
export const useSync = () => useSyncExternalStore((l) => { syncListeners.add(l); return () => syncListeners.delete(l); }, () => sync);

let timer: ReturnType<typeof setTimeout> | undefined;
let busy = false;
function schedulePush() {
  if (!shared) return;
  setSync('waiting');
  clearTimeout(timer);
  timer = setTimeout(() => void syncNow(), 700);
}

function adopt(remote: unknown) {
  if (!remote) return;
  let incoming: ShopState | null = isShopState(remote) ? remote : null;
  if (!incoming && Array.isArray((remote as any)?.items) && (remote as any).items.length) incoming = convertOld((remote as any).items, (remote as any).currency);
  if (!incoming) return;
  const merged = mergeStates(state, incoming);
  if (JSON.stringify(merged) !== JSON.stringify(state)) { state = merged; save(); emit(); }
}

/** Pull the shared copy, merge, and send ours back (the server merges too). */
export async function syncNow(): Promise<void> {
  if (!shared || busy) return;
  busy = true;
  setSync('syncing');
  try {
    const r = await authFetch('/api/state');
    if (r.status === 503) { shared = false; setSync('local'); return; }
    if (!r.ok) throw new Error();
    const remote = (await r.json()).state;
    adopt(remote);
    // Send ours when something changed here, or when nothing is shared yet (or it is still the old format).
    const dirty = localStorage.getItem(DIRTY) === '1' || !isShopState(remote);
    if (dirty) {
      const p = await authFetch('/api/state', { method: 'PUT', body: JSON.stringify({ state, at: now() }) });
      if (!p.ok) throw new Error();
      const body = await p.json().catch(() => ({}));
      if (body.state) adopt(body.state);
      localStorage.removeItem(DIRTY);
    }
    setSync('synced');
  } catch {
    setSync('waiting');
    clearTimeout(timer);
    timer = setTimeout(() => void syncNow(), 10_000);
  } finally {
    busy = false;
  }
}
export function startSync() {
  void syncNow();
  const iv = setInterval(() => void syncNow(), 30_000);
  const onFocus = () => void syncNow();
  window.addEventListener('focus', onFocus);
  window.addEventListener('online', onFocus);
  return () => { clearInterval(iv); window.removeEventListener('focus', onFocus); window.removeEventListener('online', onFocus); };
}

// ---------- Formatting ----------

export function fmtMoney(n: number, currency = state.settings.currency) {
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 2 }).format(n); } catch { return `${currency} ${n.toFixed(2)}`; }
}
export const fmtQty = (n: number, unit: string) => `${Number.isInteger(n) ? n : n.toFixed(2)}${unit === 'each' ? '' : ' ' + unit}`;
