// The shop's data. Every record has an id and a change time (updatedAt, ms) so copies from
// different phones can be merged record by record. Stock quantities are never stored: they are
// the sum of the movements, so sales made on two phones at once simply add up.

export type Unit = 'each' | 'kg' | 'g' | 'l' | 'ml' | 'pack' | 'box' | 'm';
export const UNITS: Unit[] = ['each', 'pack', 'box', 'kg', 'g', 'l', 'ml', 'm'];

export interface Product {
  id: string;
  name: string;
  category: string; // category id
  price: number; // selling price
  cost: number; // what one unit costs the shop
  unit: Unit;
  reorderAt: number; // low stock at or below this
  reorderQty: number; // suggested amount to order
  sku?: string;
  barcode?: string;
  color?: string;
  emoji?: string;
  notes?: string;
  /** Hidden from the till and stock lists, but kept with its history. */
  inactive?: boolean;
  /** Not stock tracked (a delivery fee, a service): sales don't take stock and it is never "low". */
  untracked?: boolean;
  createdAt: number;
  updatedAt: number;
  deleted?: boolean;
}

export interface Place { id: string; name: string; updatedAt: number; deleted?: boolean }
export interface Category { id: string; name: string; updatedAt: number; deleted?: boolean }

export type MoveKind = 'opening' | 'receive' | 'sale' | 'void' | 'count' | 'move' | 'writeoff';
export interface Movement {
  id: string;
  productId: string;
  placeId: string;
  qty: number; // + in, − out
  kind: MoveKind;
  at: number;
  by: string;
  note?: string;
  saleId?: string;
  unitCost?: number;
  updatedAt: number;
}

export type PayMethod = 'cash' | 'card' | 'mobile' | 'other';
export interface SaleLine { productId: string; name: string; qty: number; price: number; cost: number; unit: Unit }
export interface Sale {
  id: string;
  no: string;
  at: number;
  by: string;
  placeId: string;
  lines: SaleLine[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  method: PayMethod;
  paid: number;
  change: number;
  voided?: { at: number; by: string; reason: string };
  updatedAt: number;
}

export type TaxMode = 'none' | 'included' | 'added';

/** What a manager or cashier may do. The owner can do everything. */
export type Perm = 'discount' | 'void' | 'adjust' | 'receive' | 'products' | 'costs';
export const PERMS: Array<{ id: Perm; label: string; hint: string }> = [
  { id: 'discount', label: 'Give discounts', hint: 'At the till' },
  { id: 'void', label: 'Void sales and refunds', hint: 'Stock goes back' },
  { id: 'receive', label: 'Receive deliveries', hint: 'Adds stock' },
  { id: 'adjust', label: 'Adjust stock', hint: 'Count, move, write off' },
  { id: 'products', label: 'Add and edit products', hint: 'Names, prices, categories, places' },
  { id: 'costs', label: 'See costs and profit', hint: 'Cost prices, margins, reports' },
];
export type StaffRole = 'manager' | 'cashier';
export const DEFAULT_PERMS: Record<StaffRole, Perm[]> = {
  manager: ['discount', 'void', 'receive', 'adjust', 'products', 'costs'],
  cashier: ['receive'],
};

/** A person who uses a shared till device. They pick their name and type their PIN. */
export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  pinHash: string; // sha-256 of salt + PIN
  salt: string;
  inactive?: boolean;
  updatedAt: number;
  deleted?: boolean;
}

export interface Settings {
  shopName: string;
  /** Square logo / app icon as a PNG data URL (256 px). */
  logo?: string;
  /** Brand colour, #rrggbb. */
  brandColor?: string;
  // Receipt details (South Africa: a VAT vendor's receipt is a tax invoice with its VAT number and address).
  address?: string;
  phone?: string;
  email?: string;
  vatNo?: string;
  regNo?: string;
  rolePerms?: Record<StaffRole, Perm[]>;
  /** Lock a shared device after this many idle minutes (0 = never). */
  lockAfterMin?: number;
  currency: string;
  taxMode: TaxMode;
  taxRate: number; // percent
  receiptNote: string;
  sellPlace: string; // place id that the till sells from
  updatedAt: number;
}

export interface ShopState {
  v: 2;
  products: Product[];
  places: Place[];
  categories: Category[];
  movements: Movement[];
  sales: Sale[];
  settings: Settings;
  staff?: StaffMember[];
}
