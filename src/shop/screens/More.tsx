import { useMemo, useRef, useState } from 'react';
import { ChevronRight, ClipboardCheck, Download, FileSpreadsheet, History, ImagePlus, LogOut, MapPin, Palette, Receipt, Share2, ShoppingBag, Tags, Trash2, Upload, Users } from 'lucide-react';
import { activeStaff, applyImport, countMany, deleteCategory, deletePlace, deleteStaff, derive, fmtMoney, fmtQty, getState, importBackup, previewImport, productsCsv, saveCategory, savePlace, saveSettings, saveStaff, toCsv, useShop, type ImportRow } from '../store';
import { PERMS, type MoveKind, type Perm, type StaffMember, type StaffRole, type TaxMode } from '../types';
import { Button, Chip, Field, Input, Select, Sheet, cx, useToast } from '../ui';
import { download } from './Sales';
import { COUNT_REASONS, KIND, Toggle, when } from './Product';
import { ROLE_LABEL, rolePerms, useAccess } from '../access';
import { BRAND_COLORS, DEFAULT_COLOR, squareIcon, usableColor } from '../brand';

export type MorePage = 'reorder' | 'places' | 'categories' | 'settings' | 'branding' | 'staff' | 'history' | 'import' | 'count' | null;

export default function More({ page, setPage, onSignOut, onOpen }: { page: MorePage; setPage: (p: MorePage) => void; onSignOut: () => void; onOpen: (id: string) => void }) {
  const toast = useToast();
  const access = useAccess();
  const owner = access.can('settings');
  const isOwner = access.can('products');
  const file = useRef<HTMLInputElement>(null);
  const Item = ({ icon: Icon, label, sub, onClick, testid }: { icon: typeof MapPin; label: string; sub?: string; onClick: () => void; testid?: string }) => (
    <li><button type="button" onClick={onClick} className="flex w-full items-center gap-3 px-4 py-4 text-left hover:bg-surface-variant/60" data-testid={testid}><Icon className="h-5 w-5 text-primary" /><span className="flex-1"><span className="block font-medium">{label}</span>{sub && <span className="text-xs text-on-surface-variant">{sub}</span>}</span><ChevronRight className="h-5 w-5 text-outline" /></button></li>
  );
  const s = useShop();
  const d = derive(s);
  const low = d.products.filter((p) => d.status(p) !== 'ok').length;
  const staff = activeStaff(s);
  const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section><h2 className="mb-1.5 px-2 text-xs font-bold uppercase tracking-wide text-on-surface-variant">{title}</h2><ul className="divide-y divide-outline-variant overflow-hidden rounded-3xl bg-white shadow-sm">{children}</ul></section>
  );
  return (
    <div className="space-y-5 pb-24 md:grid md:grid-cols-2 md:gap-5 md:space-y-0">
      <Group title="Stock">
        <Item icon={ShoppingBag} label="Reorder list" sub={low ? `${low} product${low === 1 ? '' : 's'} to buy` : 'Nothing to reorder'} onClick={() => setPage('reorder')} testid="more-reorder" />
        {access.can('adjust') && <Item icon={ClipboardCheck} label="Count stock" sub="Count a shelf, review the differences, then save" onClick={() => setPage('count')} testid="more-count" />}
        <Item icon={History} label="Stock history" sub="Every change: what, when, why and who" onClick={() => setPage('history')} testid="more-history" />
        <Item icon={MapPin} label="Places" sub={d.places.map((p) => p.name).join(', ')} onClick={() => setPage('places')} testid="more-places" />
        <Item icon={Tags} label="Categories" sub={`${d.categories.length} categories`} onClick={() => setPage('categories')} testid="more-categories" />
      </Group>
      {owner && (
        <Group title="Your business">
          <Item icon={Palette} label="Logo, name and colour" sub={s.settings.logo ? 'Your logo is on the app and receipts' : 'Add your logo and brand colour'} onClick={() => setPage('branding')} testid="more-branding" />
          <Item icon={Receipt} label="Receipts and VAT" sub={`${s.settings.currency} · ${s.settings.taxMode === 'none' ? 'no VAT' : `VAT ${s.settings.taxRate}%`}${s.settings.vatNo ? ` · VAT no. ${s.settings.vatNo}` : ''}`} onClick={() => setPage('settings')} testid="more-settings" />
          <Item icon={Users} label="Staff and permissions" sub={staff.length ? `${staff.length} ${staff.length === 1 ? 'person' : 'people'} with a PIN` : 'Give each person a PIN and a role'} onClick={() => setPage('staff')} testid="more-staff" />
        </Group>
      )}
      <Group title="Your data">
        {isOwner && <Item icon={FileSpreadsheet} label="Import products (CSV)" sub="Preview first; nothing changes until you confirm" onClick={() => setPage('import')} testid="more-import" />}
        <Item icon={Download} label="Export products (CSV)" sub="Opens in Excel or Google Sheets; also the import template" onClick={() => download(`products-${new Date().toISOString().slice(0, 10)}.csv`, productsCsv())} testid="export-products" />
        <Item icon={Download} label="Stock list (CSV)" sub="How many of each, in each place" onClick={() => download(`stock-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([['Product', 'Category', 'SKU', 'Barcode', 'Unit', 'Price', ...(access.can('costs') ? ['Cost'] : []), 'Total', ...d.places.map((p) => p.name)], ...d.products.filter((p) => !p.untracked).map((p) => [p.name, d.categoryName(p.category), p.sku || '', p.barcode || '', p.unit, p.price, ...(access.can('costs') ? [p.cost] : []), d.total(p.id), ...d.places.map((pl) => d.stock.get(p.id)?.get(pl.id) || 0)])]))} />
        {owner && <Item icon={Download} label="Back up everything" sub="Save a file you can import later" onClick={() => download(`shop-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(getState()), 'application/json')} />}
        {owner && <Item icon={Upload} label="Import a backup" sub="Adds it to what is here; nothing is removed" onClick={() => file.current?.click()} />}
      </Group>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; try { importBackup(JSON.parse(await f.text())); toast('Backup imported'); } catch (x: any) { toast(x.message || "Couldn't read that file"); } e.target.value = ''; }} />
      <div className="flex items-center justify-between gap-2 rounded-3xl bg-white p-4 shadow-sm md:col-span-2"><span className="text-sm">Signed in as <b>{access.name}</b>{access.role !== 'owner' ? ` (${ROLE_LABEL[access.role]})` : ''}</span><div className="flex gap-2">{access.lock && <Button variant="outline" onClick={access.lock}>Switch person</Button>}<Button variant="outline" onClick={onSignOut}><LogOut className="h-4 w-4" /> Sign out</Button></div></div>

      {page === 'reorder' && <Reorder onClose={() => setPage(null)} onOpen={onOpen} />}
      {page === 'places' && <NameList kind="place" onClose={() => setPage(null)} isOwner={isOwner} />}
      {page === 'categories' && <NameList kind="category" onClose={() => setPage(null)} isOwner={isOwner} />}
      {page === 'settings' && owner && <ShopSettings onClose={() => setPage(null)} />}
      {page === 'branding' && owner && <Branding onClose={() => setPage(null)} />}
      {page === 'staff' && owner && <StaffPage onClose={() => setPage(null)} />}
      {page === 'history' && <StockHistory onClose={() => setPage(null)} onOpen={onOpen} />}
      {page === 'import' && isOwner && <ImportProducts onClose={() => setPage(null)} />}
      {page === 'count' && access.can('adjust') && <CountStock onClose={() => setPage(null)} />}
    </div>
  );
}

function Reorder({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const list = d.products.filter((p) => d.status(p) !== 'ok').map((p) => ({ p, have: d.total(p.id), buy: Math.max(p.reorderQty, p.reorderAt - d.total(p.id) + 1) }));
  const cost = list.reduce((n, x) => n + x.buy * x.p.cost, 0);
  const text = `${s.settings.shopName}: shopping list\n` + list.map((x) => `- ${x.p.name}: ${fmtQty(x.buy, x.p.unit)} (have ${fmtQty(x.have, x.p.unit)})`).join('\n') + `\nAbout ${fmtMoney(cost)}`;
  const share = async () => { try { if (navigator.share) await navigator.share({ title: 'Shopping list', text }); else { await navigator.clipboard.writeText(text); toast('List copied'); } } catch { /* cancelled */ } };
  return (
    <Sheet open onClose={onClose} title="Reorder list" footer={list.length ? <Button className="w-full" onClick={share}><Share2 className="h-4 w-4" /> Share list · about {fmtMoney(cost)}</Button> : undefined}>
      {list.length ? (
        <ul className="divide-y divide-outline-variant" data-testid="reorder-list">
          {list.map(({ p, have, buy }) => <li key={p.id}><button type="button" className="flex w-full items-center gap-3 py-3 text-left" onClick={() => onOpen(p.id)}><span className="flex-1"><span className="block font-medium">{p.name}</span><span className="text-xs text-on-surface-variant">Have {fmtQty(have, p.unit)} · low at {fmtQty(p.reorderAt, p.unit)}</span></span><span className="text-right"><span className="block font-bold tabular-nums">Buy {fmtQty(buy, p.unit)}</span><span className="text-xs text-outline">{fmtMoney(buy * p.cost)}</span></span></button></li>)}
        </ul>
      ) : <p className="py-8 text-center text-sm text-outline">Everything is above its low-stock level.</p>}
    </Sheet>
  );
}

function NameList({ kind, onClose, isOwner }: { kind: 'place' | 'category'; onClose: () => void; isOwner: boolean }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [name, setName] = useState('');
  const list = kind === 'place' ? d.places : d.categories;
  const used = (id: string) => (kind === 'place' ? d.products.some((p) => (d.stock.get(p.id)?.get(id) || 0) !== 0) : d.products.some((p) => p.category === id));
  return (
    <Sheet open onClose={onClose} title={kind === 'place' ? 'Places' : 'Categories'}>
      {kind === 'place' && <p className="mb-3 text-sm text-on-surface-variant">Where stock is kept: shelves, storeroom, fridge, a van, another branch. The till sells from the place marked “till”.</p>}
      <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant" data-testid={`${kind}-list`}>
        {list.map((x) => (
          <li key={x.id} className="flex items-center gap-2 px-3 py-2">
            <Input defaultValue={x.name} className="h-10 border-transparent" disabled={!isOwner} onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== x.name) { kind === 'place' ? savePlace(v, x.id) : saveCategory(v, x.id); toast('Renamed'); } }} aria-label="Name" />
            {kind === 'place' && (s.settings.sellPlace === x.id ? <span className="shrink-0 rounded-full bg-primary-container px-2 py-1 text-xs text-on-primary-container">till</span> : isOwner && <Button size="sm" variant="ghost" onClick={() => { saveSettings({ sellPlace: x.id }); toast(`The till now sells from ${x.name}`); }}>Sell here</Button>)}
            {isOwner && <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-red-600 hover:bg-red-50 disabled:opacity-30" disabled={used(x.id) || s.settings.sellPlace === x.id || list.length <= 1} title={used(x.id) ? 'Still in use' : 'Remove'} onClick={() => { kind === 'place' ? deletePlace(x.id) : deleteCategory(x.id); toast('Removed'); }} aria-label={`Remove ${x.name}`}><Trash2 className="h-4 w-4" /></button>}
          </li>
        ))}
      </ul>
      {isOwner && <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; kind === 'place' ? savePlace(name) : saveCategory(name); toast(`Added ${name.trim()}`); setName(''); }}>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'place' ? 'e.g. Fridge 2' : 'e.g. Bakery'} aria-label="New name" data-testid={`new-${kind}`} /><Button type="submit" disabled={!name.trim()}>Add</Button>
      </form>}
    </Sheet>
  );
}

const CURRENCIES = ['ZAR', 'USD', 'EUR', 'GBP', 'NGN', 'KES', 'GHS', 'BWP', 'NAD', 'ZMW', 'MZN', 'LSL', 'SZL', 'TZS', 'UGX', 'INR', 'AUD', 'CAD'];
function ShopSettings({ onClose }: { onClose: () => void }) {
  const s = useShop().settings;
  const toast = useToast();
  const [f, setF] = useState({ currency: s.currency, taxMode: s.taxMode, taxRate: String(s.taxRate), receiptNote: s.receiptNote, address: s.address || '', phone: s.phone || '', email: s.email || '', vatNo: s.vatNo || '', regNo: s.regNo || '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <Sheet open onClose={onClose} title="Receipts and VAT" wide footer={<Button className="w-full" onClick={() => { saveSettings({ ...f, taxRate: Number(f.taxRate) || 0 }); toast('Settings saved'); onClose(); }} data-testid="save-settings">Save</Button>}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Currency"><Select value={f.currency} onChange={set('currency')}>{[...new Set([f.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</Select></Field>
        <div />
        <Field label="VAT"><Select value={f.taxMode} onChange={(e) => setF({ ...f, taxMode: e.target.value as TaxMode })} data-testid="tax-mode"><option value="none">Not VAT registered</option><option value="included">Included in prices</option><option value="added">Added at the till</option></Select></Field>
        <Field label="Rate %" hint="South Africa: 15%"><Input inputMode="decimal" value={f.taxRate} disabled={f.taxMode === 'none'} onChange={set('taxRate')} /></Field>
        <Field label="VAT number" hint={f.taxMode !== 'none' ? 'Receipts then say TAX INVOICE' : 'Only if VAT registered'}><Input value={f.vatNo} onChange={set('vatNo')} inputMode="numeric" placeholder="4xxxxxxxxx" data-testid="vat-no" /></Field>
        <Field label="Company reg. number (optional)"><Input value={f.regNo} onChange={set('regNo')} placeholder="2024/123456/07" /></Field>
        <Field label="Address on receipts" className="col-span-2"><Input value={f.address} onChange={set('address')} placeholder="12 Main Rd, Soweto, 1804" data-testid="address" /></Field>
        <Field label="Phone"><Input value={f.phone} onChange={set('phone')} inputMode="tel" placeholder="012 345 6789" /></Field>
        <Field label="Email"><Input value={f.email} onChange={set('email')} inputMode="email" placeholder="hello@myshop.co.za" /></Field>
        <Field label="Note at the bottom of receipts" className="col-span-2"><Input value={f.receiptNote} onChange={set('receiptNote')} placeholder="Thank you! Exchanges within 7 days with this slip." /></Field>
      </div>
      <p className="mt-3 text-xs text-on-surface-variant">VAT rules and what a receipt must show can change. Check with your accountant that your receipts meet SARS requirements.</p>
    </Sheet>
  );
}

function Branding({ onClose }: { onClose: () => void }) {
  const s = useShop().settings;
  const toast = useToast();
  const pick = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(s.shopName);
  const [color, setColor] = useState(s.brandColor || DEFAULT_COLOR);
  const [logo, setLogo] = useState(s.logo || '');
  const used = usableColor(color);
  const save = () => { saveSettings({ shopName: name.trim() || s.shopName, brandColor: color, logo: logo || undefined }); toast('Saved. Your shop looks like yours now.'); onClose(); };
  return (
    <Sheet open onClose={onClose} title="Logo, name and colour" footer={<Button className="w-full" onClick={save} disabled={!name.trim()} data-testid="save-branding">Save</Button>}>
      <div className="space-y-4">
        <Field label="Business name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} data-testid="shop-name" /></Field>
        <div>
          <span className="mb-1 block text-xs font-semibold text-on-surface-variant">Logo / app icon</span>
          <div className="flex items-center gap-3">
            {logo ? <img src={logo} alt="Your logo" className="h-20 w-20 rounded-2xl border border-outline-variant bg-white object-contain" data-testid="logo-preview" /> : <span className="grid h-20 w-20 place-items-center rounded-2xl border-2 border-dashed border-outline-variant text-outline"><ImagePlus className="h-7 w-7" /></span>}
            <div className="flex flex-col gap-2">
              <Button variant="outline" onClick={() => pick.current?.click()} data-testid="pick-logo"><ImagePlus className="h-4 w-4" /> {logo ? 'Change' : 'Upload'} logo</Button>
              {logo && <Button variant="ghost" size="sm" className="text-red-600" onClick={() => setLogo('')}>Remove</Button>}
            </div>
          </div>
          <p className="mt-1 text-xs text-outline">A square picture works best. It shows on the sign-in screen, the top bar, receipts, the browser tab and the home-screen icon.</p>
          <input ref={pick} type="file" accept="image/*" hidden data-testid="logo-file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; try { setLogo(await squareIcon(f)); } catch (x: any) { toast(x.message); } }} />
        </div>
        <div>
          <span className="mb-1 block text-xs font-semibold text-on-surface-variant">Brand colour</span>
          <div className="flex flex-wrap items-center gap-2">
            {BRAND_COLORS.map((c) => <button key={c} type="button" onClick={() => setColor(c)} className={cx('h-10 w-10 rounded-full border-2', color.toLowerCase() === c.toLowerCase() ? 'border-on-surface ring-2 ring-white ring-inset' : 'border-transparent')} style={{ background: c }} aria-label={`Colour ${c}`} />)}
            <label className="relative grid h-10 w-10 cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-outline" title="Any colour" style={{ background: BRAND_COLORS.includes(color) ? undefined : color }}>
              <Palette className={cx('h-4 w-4', BRAND_COLORS.includes(color) ? 'text-outline' : 'text-white')} />
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Pick any colour" data-testid="color-input" />
            </label>
          </div>
          {used.darkened && <p className="mt-1 text-xs text-on-surface-variant">That colour is light, so buttons use a slightly darker shade ({used.color}) to keep white writing readable.</p>}
        </div>
        <div>
          <span className="mb-1 block text-xs font-semibold text-on-surface-variant">Preview</span>
          <div className="overflow-hidden rounded-2xl border border-outline-variant">
            <div className="flex items-center gap-2 bg-neutral-100 p-3">{logo ? <img src={logo} alt="" className="h-9 w-9 rounded-xl bg-white object-contain" /> : <span className="h-9 w-9 rounded-xl" style={{ background: used.color }} />}<b className="truncate">{name || 'Your shop'}</b></div>
            <div className="flex gap-2 p-3"><span className="rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ background: used.color }}>Charge R 85.00</span><span className="rounded-full px-4 py-2 text-sm font-semibold" style={{ background: `color-mix(in srgb, ${used.color} 12%, white)`, color: `color-mix(in srgb, ${used.color} 55%, black)` }}>Receive</span></div>
          </div>
        </div>
      </div>
    </Sheet>
  );
}

function StaffPage({ onClose }: { onClose: () => void }) {
  const s = useShop();
  const toast = useToast();
  const people = (s.staff || []).filter((x) => !x.deleted).sort((a, b) => a.name.localeCompare(b.name));
  const perms = rolePerms(s.settings);
  const [edit, setEdit] = useState<StaffMember | 'new' | null>(null);
  const toggle = (role: StaffRole, p: Perm) => {
    const now = new Set(perms[role]);
    if (now.has(p)) now.delete(p); else now.add(p);
    saveSettings({ rolePerms: { ...perms, [role]: [...now] } });
  };
  return (
    <Sheet open onClose={onClose} title="Staff and permissions" wide>
      <p className="mb-3 text-sm text-on-surface-variant">Sign the shop's tablet in with the <b>Staff</b> passcode. Each person then picks their name and types their PIN, so every sale and stock change shows who did it. The tablet locks itself when nobody uses it.</p>
      <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant" data-testid="staff-list">
        <li className="flex items-center gap-3 px-4 py-3"><span className="flex-1 font-medium">Owner</span><span className="text-xs text-on-surface-variant">Everything · Owner passcode</span></li>
        {people.map((m) => (
          <li key={m.id}><button type="button" onClick={() => setEdit(m)} className={cx('flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-variant/60', m.inactive && 'opacity-50')}><span className="flex-1 font-medium">{m.name}</span><span className="text-xs text-on-surface-variant">{ROLE_LABEL[m.role]}{m.inactive ? ' · switched off' : ''}</span><ChevronRight className="h-4 w-4 text-outline" /></button></li>
        ))}
      </ul>
      <Button variant="tonal" className="mt-3" onClick={() => setEdit('new')} data-testid="add-staff"><Users className="h-4 w-4" /> Add a person</Button>

      <h3 className="mb-2 mt-6 text-sm font-bold">What each role can do</h3>
      <div className="overflow-hidden rounded-2xl border border-outline-variant">
        <table className="w-full text-sm" data-testid="perm-table">
          <thead className="bg-surface-variant text-xs"><tr><th className="px-3 py-2 text-left font-semibold">Permission</th><th className="w-24 px-2 py-2 font-semibold">Manager</th><th className="w-24 px-2 py-2 font-semibold">Cashier</th></tr></thead>
          <tbody className="divide-y divide-outline-variant">
            <tr><td className="px-3 py-2">Sell and look up stock<span className="block text-xs text-outline">Everyone</span></td><td className="text-center">✓</td><td className="text-center">✓</td></tr>
            {PERMS.map((p) => (
              <tr key={p.id}>
                <td className="px-3 py-2">{p.label}<span className="block text-xs text-outline">{p.hint}</span></td>
                {(['manager', 'cashier'] as const).map((r) => <td key={r} className="text-center"><input type="checkbox" className="h-5 w-5 accent-[var(--color-primary)]" checked={perms[r].includes(p.id)} onChange={() => { toggle(r, p.id); toast('Saved'); }} aria-label={`${ROLE_LABEL[r]}: ${p.label}`} data-testid={`perm-${r}-${p.id}`} /></td>)}
              </tr>
            ))}
            <tr><td className="px-3 py-2">Settings, staff, branding<span className="block text-xs text-outline">Owner only</span></td><td className="text-center text-outline">–</td><td className="text-center text-outline">–</td></tr>
          </tbody>
        </table>
      </div>
      <Field label="Lock the tablet after" className="mt-4 max-w-xs"><Select value={String(s.settings.lockAfterMin ?? 5)} onChange={(e) => { saveSettings({ lockAfterMin: Number(e.target.value) }); toast('Saved'); }}>{[1, 2, 5, 10, 30].map((n) => <option key={n} value={n}>{n} minute{n === 1 ? '' : 's'} idle</option>)}<option value="0">Never</option></Select></Field>
      <p className="mt-3 text-xs text-outline">PINs and permissions keep honest people on the right screens; the Owner and Staff passcodes are what protect the shop's data on the server.</p>
      {edit && <StaffForm member={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} />}
    </Sheet>
  );
}

function StaffForm({ member, onClose }: { member?: StaffMember; onClose: () => void }) {
  const toast = useToast();
  const [name, setName] = useState(member?.name || '');
  const [role, setRole] = useState<StaffRole>(member?.role || 'cashier');
  const [pin, setPin] = useState('');
  const [on, setOn] = useState(!member?.inactive);
  const taken = activeStaff().some((m) => m.id !== member?.id && m.name.toLowerCase() === name.trim().toLowerCase());
  const pinOk = member ? !pin || /^\d{4,8}$/.test(pin) : /^\d{4,8}$/.test(pin);
  const valid = name.trim() && pinOk && !taken;
  return (
    <Sheet open onClose={onClose} title={member ? `Edit ${member.name}` : 'Add a person'} footer={<div className="flex gap-2">{member && <Button variant="ghost" className="text-red-600" onClick={() => { if (confirm(`Remove ${member.name}? Their past sales keep their name.`)) { deleteStaff(member.id); toast(`Removed ${member.name}`); onClose(); } }}><Trash2 className="h-4 w-4" /> Remove</Button>}<span className="flex-1" /><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!valid} onClick={async () => { await saveStaff({ id: member?.id, name, role, pin: pin || undefined, inactive: !on }); toast(member ? 'Saved' : `Added ${name.trim()}`); onClose(); }} data-testid="save-staff">Save</Button></div>}>
      <div className="space-y-3">
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={30} data-testid="staff-name" />{taken && <span className="mt-1 block text-xs text-red-600">Someone already has that name.</span>}</Field>
        <div><span className="mb-1 block text-xs font-semibold text-on-surface-variant">Role</span><div className="flex gap-2">{(['cashier', 'manager'] as const).map((r) => <Chip key={r} active={role === r} onClick={() => setRole(r)}>{ROLE_LABEL[r]}</Chip>)}</div></div>
        <Field label={member ? 'New PIN (leave empty to keep)' : 'PIN'} hint="4 to 8 digits. Tell them in person."><Input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))} inputMode="numeric" autoComplete="off" data-testid="staff-pin" /></Field>
        {member && <Toggle label="Can sign in" hint="Switch off when someone leaves" on={on} onChange={setOn} className="w-full" />}
      </div>
    </Sheet>
  );
}

const HISTORY_KINDS: Array<{ id: MoveKind | 'all' | 'adjust'; label: string }> = [{ id: 'all', label: 'All' }, { id: 'receive', label: 'Received' }, { id: 'adjust', label: 'Adjustments' }, { id: 'sale', label: 'Sold' }, { id: 'move', label: 'Moved' }];
function StockHistory({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const [kind, setKind] = useState<(typeof HISTORY_KINDS)[number]['id']>('all');
  const [q, setQ] = useState('');
  const name = useMemo(() => new Map(s.products.map((p) => [p.id, p.name])), [s.products]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return [...s.movements].reverse().filter((m) => (kind === 'all' || (kind === 'adjust' ? ['count', 'writeoff', 'opening'].includes(m.kind) : kind === 'sale' ? m.kind === 'sale' || m.kind === 'void' : m.kind === kind)) && (!t || (name.get(m.productId) || '').toLowerCase().includes(t) || m.by.toLowerCase().includes(t) || (m.note || '').toLowerCase().includes(t)));
  }, [s.movements, kind, q, name]);
  const exportCsv = () => download(`stock-history-${new Date().toISOString().slice(0, 10)}.csv`, toCsv([['When', 'Product', 'Change', 'What', 'Place', 'Reason / note', 'By'], ...rows.map((m) => [new Date(m.at).toISOString(), name.get(m.productId) || '', m.qty, KIND[m.kind], d.placeName(m.placeId), m.note || '', m.by])]));
  return (
    <Sheet open onClose={onClose} title="Stock history" wide footer={<Button variant="outline" className="w-full" onClick={exportCsv} disabled={!rows.length}><Download className="h-4 w-4" /> Export these {rows.length} rows (CSV)</Button>}>
      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Product, person or reason" aria-label="Search history" className="mb-2" />
      <div className="no-scrollbar -mx-5 mb-3 flex gap-2 overflow-x-auto px-5">{HISTORY_KINDS.map((k) => <Chip key={k.id} active={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</Chip>)}</div>
      {rows.length ? (
        <ul className="space-y-1 text-sm" data-testid="stock-history">
          {rows.slice(0, 300).map((m) => (
            <li key={m.id}><button type="button" onClick={() => onOpen(m.productId)} className="flex w-full items-baseline gap-2 rounded-xl px-2 py-1.5 text-left odd:bg-surface-variant/60">
              <span className={cx('w-14 shrink-0 text-right font-semibold tabular-nums', m.qty < 0 ? 'text-red-600' : 'text-emerald-700')}>{m.qty > 0 ? '+' : ''}{Number(m.qty.toFixed(3))}</span>
              <span className="min-w-0 flex-1"><b className="font-medium">{name.get(m.productId) || 'Item'}</b> · {KIND[m.kind]} · {d.placeName(m.placeId)}{m.note ? <span className="text-on-surface-variant"> · {m.note}</span> : null}</span>
              <span className="shrink-0 text-xs text-outline">{when(m.at)} · {m.by}</span>
            </button></li>
          ))}
        </ul>
      ) : <p className="py-8 text-center text-sm text-outline">Nothing here yet.</p>}
      {rows.length > 300 && <p className="mt-2 text-center text-xs text-outline">Showing the latest 300. The export has them all.</p>}
    </Sheet>
  );
}

function CountStock({ onClose }: { onClose: () => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [place, setPlace] = useState(s.settings.sellPlace || d.places[0]?.id || '');
  const [cat, setCat] = useState('all');
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [reason, setReason] = useState(COUNT_REASONS[0]);
  const [review, setReview] = useState(false);
  const seeCosts = useAccess().can('costs');
  const list = d.products.filter((p) => !p.untracked && (cat === 'all' || p.category === cat));
  const have = (id: string) => d.stock.get(id)?.get(place) || 0;
  const diffs = list.filter((p) => counts[p.id] !== undefined && counts[p.id] !== '' && Number.isFinite(Number(counts[p.id])) && Number(counts[p.id]) !== have(p.id));
  const entered = Object.values(counts).filter((v) => v !== '').length;
  const save = () => { const n = countMany(place, diffs.map((p) => ({ productId: p.id, counted: Number(counts[p.id]) })), reason); toast(n ? `Saved ${n} difference${n === 1 ? '' : 's'}` : 'Everything matched'); onClose(); };
  return (
    <Sheet open onClose={onClose} title={review ? 'Check the differences' : 'Count stock'} wide footer={review
      ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setReview(false)}>Back</Button><span className="flex-1" /><Button onClick={save} data-testid="count-save">{diffs.length ? `Save ${diffs.length} change${diffs.length === 1 ? '' : 's'}` : 'Done'}</Button></div>
      : <Button className="w-full" disabled={!entered} onClick={() => setReview(true)} data-testid="count-review">Review {entered} counted</Button>}>
      {!review ? (
        <>
          <p className="mb-3 text-sm text-on-surface-variant">Type what is really on the shelf. Leave a product empty to skip it. Nothing changes until you review and save.</p>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <Select value={place} onChange={(e) => { setPlace(e.target.value); setCounts({}); }} aria-label="Place">{d.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="all">All categories</option>{d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </div>
          <ul className="divide-y divide-outline-variant" data-testid="count-list">
            {list.map((p) => (
              <li key={p.id} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1"><span className="block truncate font-medium">{p.name}</span><span className="text-xs text-on-surface-variant">Recorded: {fmtQty(have(p.id), p.unit)}</span></span>
                <Input inputMode="decimal" className="h-11 w-24 text-right" value={counts[p.id] ?? ''} onChange={(e) => setCounts((c) => ({ ...c, [p.id]: e.target.value }))} placeholder="–" aria-label={`Counted ${p.name}`} data-testid={`count-${p.name}`} />
              </li>
            ))}
            {!list.length && <li className="py-8 text-center text-sm text-outline">No products here.</li>}
          </ul>
        </>
      ) : (
        <>
          {diffs.length ? (
            <ul className="divide-y divide-outline-variant rounded-2xl border border-outline-variant" data-testid="count-diffs">
              {diffs.map((p) => { const diff = Number(counts[p.id]) - have(p.id); return (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="flex-1 font-medium">{p.name}</span><span className="text-on-surface-variant tabular-nums">{fmtQty(have(p.id), p.unit)} → {fmtQty(Number(counts[p.id]), p.unit)}</span><span className={cx('w-16 text-right font-bold tabular-nums', diff < 0 ? 'text-red-600' : 'text-emerald-700')}>{diff > 0 ? '+' : ''}{Number(diff.toFixed(3))}</span></li>
              ); })}
            </ul>
          ) : <p className="py-6 text-center text-sm text-on-surface-variant">Everything you counted matches what was recorded.</p>}
          {diffs.length > 0 && <Field label="Reason for these changes" className="mt-3"><Select value={reason} onChange={(e) => setReason(e.target.value)}>{COUNT_REASONS.map((r) => <option key={r}>{r}</option>)}</Select></Field>}
          {diffs.length > 0 && seeCosts && <p className="mt-2 text-sm text-on-surface-variant">Value of the difference at cost: <b>{fmtMoney(diffs.reduce((n, p) => n + (Number(counts[p.id]) - have(p.id)) * p.cost, 0))}</b></p>}
        </>
      )}
    </Sheet>
  );
}

function ImportProducts({ onClose }: { onClose: () => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const pick = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [err, setErr] = useState('');
  const [place, setPlace] = useState(s.settings.sellPlace || d.places[0]?.id || '');
  const good = rows?.filter((r) => r.action !== 'error') || [];
  const bad = rows?.filter((r) => r.action === 'error') || [];
  const template = () => download('products-template.csv', toCsv([['Name', 'Category', 'SKU', 'Barcode', 'Unit', 'Price', 'Cost', 'Low stock at', 'Usual order', 'Active', 'Stock tracked', 'Opening stock'], ['Coca-Cola 2L', 'Drinks', 'COKE-2L', '6001234567890', 'each', '32.99', '24.50', '6', '24', 'yes', 'yes', '12'], ['Delivery fee', 'Other', 'DELIVERY', '', 'each', '30', '0', '0', '0', 'yes', 'no', '']]));
  return (
    <Sheet open onClose={onClose} title="Import products" wide footer={rows ? <div className="flex gap-2"><Button variant="ghost" onClick={() => setRows(null)}>Choose another file</Button><span className="flex-1" /><Button disabled={!good.length} onClick={() => { const r = applyImport(rows, place); toast(`Added ${r.added}, updated ${r.updated}`); onClose(); }} data-testid="import-apply">Import {good.length} product{good.length === 1 ? '' : 's'}</Button></div> : undefined}>
      {!rows ? (
        <div className="space-y-3 text-sm">
          <p>Add or update many products at once from a spreadsheet saved as CSV. Products are matched by SKU or barcode (or by name if a row has neither); matches are updated and the rest are added.</p>
          <p className="text-on-surface-variant">Columns: <b>Name</b> and <b>Price</b> are needed. Optional: Category, SKU, Barcode, Unit, Cost, Low stock at, Usual order, Active, Stock tracked, Opening stock.</p>
          <div className="flex flex-wrap gap-2"><Button onClick={() => pick.current?.click()} data-testid="import-pick"><Upload className="h-4 w-4" /> Choose CSV file</Button><Button variant="outline" onClick={template}><Download className="h-4 w-4" /> Template</Button></div>
          {err && <p className="rounded-xl bg-red-50 p-3 text-red-700" role="alert">{err}</p>}
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm" data-testid="import-summary"><b>{good.filter((r) => r.action === 'new').length}</b> new · <b>{good.filter((r) => r.action === 'update').length}</b> to update · <b className={bad.length ? 'text-red-600' : ''}>{bad.length}</b> with problems (skipped)</p>
          {good.some((r) => r.opening) && <Field label="Put opening stock in"><Select value={place} onChange={(e) => setPlace(e.target.value)}>{d.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select></Field>}
          <div className="max-h-[50dvh] overflow-auto rounded-2xl border border-outline-variant">
            <table className="w-full text-sm" data-testid="import-preview">
              <thead className="sticky top-0 bg-surface-variant text-xs"><tr><th className="px-2 py-2 text-left">Row</th><th className="px-2 py-2 text-left">Product</th><th className="px-2 py-2 text-left">What happens</th><th className="px-2 py-2 text-right">Price</th></tr></thead>
              <tbody className="divide-y divide-outline-variant">
                {rows.map((r) => (
                  <tr key={r.line} className={r.action === 'error' ? 'bg-red-50' : ''}>
                    <td className="px-2 py-1.5 text-outline">{r.line}</td>
                    <td className="px-2 py-1.5">{r.name}</td>
                    <td className={cx('px-2 py-1.5', r.action === 'error' && 'text-red-700')}>{r.action === 'error' ? r.errors.join('; ') : r.action === 'new' ? `Add${r.opening ? ` with ${r.opening} in stock` : ''}` : 'Update'}</td>
                    <td className="px-2 py-1.5 text-right tabular-nums">{r.data ? fmtMoney(r.data.price) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {bad.length > 0 && <p className="text-xs text-on-surface-variant">Fix the red rows in your spreadsheet and import again; the good rows can go in now.</p>}
        </div>
      )}
      <input ref={pick} type="file" accept=".csv,text/csv" hidden data-testid="import-file" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (!f) return; setErr(''); try { setRows(previewImport(await f.text())); } catch (x: any) { setErr(x.message || "Couldn't read that file."); } }} />
    </Sheet>
  );
}
