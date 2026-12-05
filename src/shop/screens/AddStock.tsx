import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Keyboard, Loader2, PackagePlus, ScanLine, Sparkles } from 'lucide-react';
import { authFetch } from '../../lib/api';
import { derive, fmtQty, receive, saveCategory, saveProduct, useShop } from '../store';
import { UNITS, type Product, type Unit } from '../types';
import { Button, Field, Input, ProductBadge, Select, Sheet, cx, useToast } from '../ui';
import Scanner from '../Scanner';
import { barcodeInPhoto, shrinkPhoto } from '../barcode';

interface BarcodeHit { found: boolean; code: string; name?: string; brand?: string; size?: string; category?: string; imageUrl?: string; source?: string }
interface PhotoGuess { name: string; brand?: string; size?: string; category: string; newCategory: boolean; unit: string; price?: number; emoji?: string; barcode?: string; matchId?: string; confidence: 'high' | 'medium' | 'low'; note?: string }

interface Draft {
  name: string; category: string; newCategory: string; price: string; cost: string; unit: Unit;
  qty: string; place: string; barcode: string; emoji: string; picture?: string; from?: string; warn?: string; priceGuessed?: boolean;
}
type Step = { kind: 'start' } | { kind: 'busy'; text: string } | { kind: 'new'; draft: Draft } | { kind: 'existing'; id: string; from?: string };

/** "Coca-Cola" + "Original" + "2 L" → "Coca-Cola Original 2 L", without repeating what the name already says. */
export function listingName(name: string, brand?: string, size?: string) {
  let n = name.trim();
  if (brand && !n.toLowerCase().includes(brand.toLowerCase())) n = `${brand} ${n}`;
  if (size && !n.toLowerCase().replace(/\s/g, '').includes(size.toLowerCase().replace(/\s/g, ''))) n = `${n} ${size}`;
  return n.slice(0, 80);
}

async function lookup(code: string): Promise<BarcodeHit | null> {
  try {
    const r = await authFetch(`/api/lookup/barcode/${encodeURIComponent(code)}`);
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

/**
 * The quick way to add stock: scan a barcode or snap a photo, check what was filled in, type how many
 * and save. A product the shop already has just gets a delivery; a new one is created with its
 * opening stock. After saving it's ready for the next item.
 */
export default function AddStock({ open, onClose, isOwner, startBarcode, onTypeIn }: { open: boolean; onClose: () => void; isOwner: boolean; startBarcode?: string; onTypeIn: () => void }) {
  const s = useShop();
  const d = derive(s);
  const toast = useToast();
  const [step, setStep] = useState<Step>({ kind: 'start' });
  const [scan, setScan] = useState(false);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const camera = useRef<HTMLInputElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const storeroom = (d.places.find((x) => /store|back/i.test(x.name)) || d.places.find((x) => x.id === s.settings.sellPlace) || d.places[0])?.id || '';
  const [lastPlace, setLastPlace] = useState('');
  const place = d.places.some((x) => x.id === lastPlace) ? lastPlace : storeroom;

  useEffect(() => {
    if (!open) return;
    setStep({ kind: 'start' });
    authFetch('/api/ai/identify').then((r) => (r.ok ? r.json() : { ready: false })).then((j) => setAiReady(!!j.ready)).catch(() => setAiReady(false));
    if (startBarcode) void fromCode(startBarcode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startBarcode]);

  const findLocal = (code: string) => derive().products.find((x) => x.barcode === code || (!!x.sku && x.sku.toLowerCase() === code.toLowerCase()));
  const categoryId = (name?: string) => (name ? derive().categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id : undefined);
  const blank = (): Draft => ({ name: '', category: derive().categories[0]?.id || '__new', newCategory: '', price: '', cost: '', unit: 'each', qty: '', place, barcode: '', emoji: '' });
  const cannotAdd = (what: string) => { toast(`${what} isn't in your stock yet. Ask the owner to add it.`); setStep({ kind: 'start' }); };

  async function fromCode(code: string) {
    setScan(false);
    const mine = findLocal(code);
    if (mine) return setStep({ kind: 'existing', id: mine.id, from: `Barcode ${code}` });
    if (!isOwner) return cannotAdd(`Barcode ${code}`);
    setStep({ kind: 'busy', text: 'Looking up the barcode…' });
    const hit = await lookup(code);
    const draft = { ...blank(), barcode: code };
    if (hit?.found && hit.name) {
      draft.name = listingName(hit.name, hit.brand, hit.size);
      draft.category = categoryId(hit.category) || draft.category;
      draft.picture = hit.imageUrl;
      draft.from = `Found in ${hit.source || 'a product database'}`;
    } else {
      draft.warn = "This barcode isn't in the public product lists. Type the name, or take a photo instead.";
    }
    setStep({ kind: 'new', draft });
  }

  async function fromPhoto(file: File) {
    setStep({ kind: 'busy', text: 'Reading the photo…' });
    const [code, picture] = await Promise.all([barcodeInPhoto(file), shrinkPhoto(file).catch(() => '')]);
    const mine = code ? findLocal(code) : undefined;
    if (mine) return setStep({ kind: 'existing', id: mine.id, from: `Barcode ${code} in the photo` });

    if (aiReady === false && !code) {
      toast("Photo recognition isn't switched on yet. Scan the barcode or type the details.");
      return isOwner ? setStep({ kind: 'new', draft: { ...blank(), picture } }) : setStep({ kind: 'start' });
    }
    setStep({ kind: 'busy', text: aiReady === false ? 'Looking up the barcode…' : 'Working out what this is…' });
    const shop = derive();
    const [hit, ai] = await Promise.all([
      code ? lookup(code) : Promise.resolve(null),
      aiReady !== false && picture
        ? authFetch('/api/ai/identify', { method: 'POST', body: JSON.stringify({ image: picture, categories: shop.categories.map((c) => c.name), products: shop.products.map((p) => ({ id: p.id, name: p.name })), currency: s.settings.currency }) })
          .then(async (r) => (r.ok ? { guess: (await r.json()) as PhotoGuess } : { error: ((await r.json().catch(() => ({}))) as any).error as string | undefined }))
          .catch(() => ({ error: "Couldn't reach the server." }))
        : Promise.resolve(null),
    ]);
    const guess = ai && 'guess' in ai ? ai.guess : undefined;

    if (guess?.matchId && shop.products.some((p) => p.id === guess.matchId)) return setStep({ kind: 'existing', id: guess.matchId, from: 'Recognised from the photo' });
    const aiCode = !code && guess?.barcode ? guess.barcode : undefined;
    const mine2 = aiCode ? findLocal(aiCode) : undefined;
    if (mine2) return setStep({ kind: 'existing', id: mine2.id, from: 'Barcode read from the photo' });
    if (!isOwner) return cannotAdd(guess?.name || 'This product');

    const draft: Draft = { ...blank(), picture, barcode: code || aiCode || '' };
    if (hit?.found && hit.name) {
      draft.name = listingName(hit.name, hit.brand, hit.size);
      draft.from = `Barcode found in ${hit.source || 'a product database'}`;
    } else if (guess) {
      draft.name = listingName(guess.name, guess.brand, guess.size);
      draft.from = `Recognised by AI${guess.confidence === 'low' ? ' (not sure)' : ''}`;
    }
    if (guess) {
      const cat = categoryId(guess.category);
      if (cat) draft.category = cat;
      else if (guess.newCategory && guess.category) { draft.category = '__new'; draft.newCategory = guess.category; }
      if (guess.price) { draft.price = String(guess.price); draft.priceGuessed = true; }
      draft.unit = (UNITS as string[]).includes(guess.unit) ? (guess.unit as Unit) : 'each';
      draft.emoji = guess.emoji || '';
      if (guess.note || guess.confidence === 'low') draft.warn = guess.note || 'The AI is not sure about this one. Check the name.';
    } else if (!hit?.found) {
      draft.warn = (ai && 'error' in ai && ai.error) || "Couldn't tell what this is. Type the name, or try a closer photo of the label.";
    }
    setStep({ kind: 'new', draft });
  }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void fromPhoto(f); };
  const next = (msg: string) => { toast(msg); setStep({ kind: 'start' }); };

  return (
    <>
      <Sheet open={open && !scan} onClose={onClose} title={step.kind === 'existing' ? 'Receive stock' : step.kind === 'new' ? 'New product' : 'Add stock'} wide>
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} data-testid="photo-input" />
        <input ref={gallery} type="file" accept="image/*" hidden onChange={pick} />

        {step.kind === 'start' && (
          <div className="space-y-3" data-testid="add-start">
            <p className="text-sm text-on-surface-variant">Point the camera at the product. If it's already in your stock you just type how many came in.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setScan(true)} className="flex items-center gap-4 rounded-3xl bg-primary p-5 text-left text-white shadow-sm active:scale-[0.98]" data-testid="add-scan">
                <ScanLine className="h-9 w-9 shrink-0" />
                <span><span className="block text-lg font-bold">Scan barcode</span><span className="text-sm opacity-90">Fastest for packed goods</span></span>
              </button>
              <button type="button" onClick={() => camera.current?.click()} className="flex items-center gap-4 rounded-3xl bg-primary-container p-5 text-left text-on-primary-container shadow-sm active:scale-[0.98]" data-testid="add-photo">
                <Camera className="h-9 w-9 shrink-0" />
                <span><span className="flex items-center gap-1 text-lg font-bold">Take a photo <Sparkles className="h-4 w-4" /></span><span className="text-sm opacity-90">{aiReady === false ? 'Reads the barcode in the photo (AI not set up)' : 'AI works out what it is'}</span></span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button variant="ghost" size="sm" onClick={() => gallery.current?.click()}><ImagePlus className="h-4 w-4" /> Use a saved photo</Button>
              {isOwner && <Button variant="ghost" size="sm" onClick={onTypeIn} data-testid="add-type"><Keyboard className="h-4 w-4" /> Type it in</Button>}
            </div>
          </div>
        )}

        {step.kind === 'busy' && (
          <div className="flex flex-col items-center gap-3 py-12 text-on-surface-variant" data-testid="add-busy"><Loader2 className="h-8 w-8 animate-spin text-primary" /><p className="text-sm font-medium">{step.text}</p></div>
        )}

        {step.kind === 'existing' && (() => {
          const p = s.products.find((x) => x.id === step.id && !x.deleted);
          return p ? <ReceiveExisting key={p.id} product={p} from={step.from} place={place} onCancel={() => setStep({ kind: 'start' })} onSaved={(pl, msg) => { setLastPlace(pl); next(msg); }} /> : null;
        })()}

        {step.kind === 'new' && <NewProduct key={step.draft.barcode + step.draft.name} draft={step.draft} onCancel={() => setStep({ kind: 'start' })} onSaved={(pl, msg) => { setLastPlace(pl); next(msg); }} />}
      </Sheet>
      <Scanner open={open && scan} onClose={() => setScan(false)} onCode={(c) => void fromCode(c)} title="Scan the product's barcode" />
    </>
  );
}

function Source({ from, warn }: { from?: string; warn?: string }) {
  return (
    <>
      {from && <p className="flex items-center gap-1.5 text-xs font-semibold text-primary" data-testid="add-source"><Sparkles className="h-3.5 w-3.5" />{from}. Check it, then save.</p>}
      {warn && <p className="rounded-xl bg-secondary-container p-3 text-sm text-on-secondary-container" data-testid="add-warn">{warn}</p>}
    </>
  );
}

function ReceiveExisting({ product: p, from, place: firstPlace, onCancel, onSaved }: { product: Product; from?: string; place: string; onCancel: () => void; onSaved: (place: string, msg: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const [qty, setQty] = useState('');
  const [place, setPlace] = useState(firstPlace);
  const [cost, setCost] = useState(String(p.cost));
  const n = Number(qty);
  const valid = qty !== '' && Number.isFinite(n) && n > 0 && !!place;
  const save = () => {
    receive(p.id, place, n, cost !== '' && Number(cost) >= 0 ? Number(cost) : undefined, 'Added with Add stock');
    onSaved(place, `Received ${fmtQty(n, p.unit)} × ${p.name} into ${d.placeName(place)}`);
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) save(); }} data-testid="add-existing">
      <Source from={from} />
      <div className="flex items-center gap-3 rounded-2xl bg-surface-variant p-3">
        <ProductBadge name={p.name} emoji={p.emoji} color={p.color} size={48} />
        <div className="min-w-0"><p className="truncate font-bold">{p.name}</p><p className="text-sm text-on-surface-variant">{fmtQty(d.total(p.id), p.unit)} in stock now</p></div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`How many came in (${p.unit})`} className="col-span-2"><Input inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus placeholder="0" className="h-14 text-2xl font-bold" data-testid="add-qty" /></Field>
        <Field label="Put it in"><Select value={place} onChange={(e) => setPlace(e.target.value)}>{d.places.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        <Field label="Cost per unit"><Input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
      </div>
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onCancel}>Back</Button><Button type="submit" size="lg" disabled={!valid} data-testid="add-save"><PackagePlus className="h-5 w-5" /> Add to stock</Button></div>
    </form>
  );
}

function NewProduct({ draft, onCancel, onSaved }: { draft: Draft; onCancel: () => void; onSaved: (place: string, msg: string) => void }) {
  const s = useShop();
  const d = derive(s);
  const [f, setF] = useState(draft);
  const set = (k: keyof Draft) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }));
  const dupe = f.barcode.trim() ? d.products.find((x) => x.barcode === f.barcode.trim()) : undefined;
  const n = Number(f.qty || 0);
  const valid = !!f.name.trim() && f.price !== '' && Number(f.price) >= 0 && Number.isFinite(n) && n >= 0 && !dupe && (f.category !== '__new' || !!f.newCategory.trim());
  const save = () => {
    const category = f.category === '__new' ? saveCategory(f.newCategory).id : f.category;
    const p = saveProduct({
      name: f.name.trim(), category, price: Number(f.price) || 0, cost: Number(f.cost) || 0, unit: f.unit,
      reorderAt: 5, reorderQty: 12, barcode: f.barcode.trim() || undefined, emoji: f.emoji.trim() || undefined,
    }, n > 0 ? { qty: n, placeId: f.place } : undefined);
    onSaved(f.place, n > 0 ? `Added ${p.name}: ${fmtQty(n, p.unit)} in ${d.placeName(f.place)}` : `Added ${p.name}`);
  };
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valid) save(); }} data-testid="add-new">
      <Source from={f.from} warn={f.warn} />
      <div className="flex items-start gap-3">
        {f.picture ? <img src={f.picture} alt="" className="h-20 w-20 shrink-0 rounded-2xl bg-surface-variant object-cover" /> : <ProductBadge name={f.name || '?'} emoji={f.emoji} size={56} />}
        <Field label="Name" className="min-w-0 flex-1"><Input value={f.name} onChange={set('name')} placeholder="e.g. Coca-Cola 2L" autoFocus={!f.name} data-testid="add-name" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={`How many (${f.unit})`}><Input inputMode="decimal" value={f.qty} onChange={set('qty')} placeholder="0" autoFocus={!!f.name} className="text-xl font-bold" data-testid="add-qty" /></Field>
        <Field label="Put it in"><Select value={f.place} onChange={set('place')}>{d.places.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field>
        <Field label="Selling price" hint={f.priceGuessed ? 'AI guess: use your own price' : undefined}><Input inputMode="decimal" value={f.price} onChange={(e) => setF((x) => ({ ...x, price: e.target.value, priceGuessed: false }))} placeholder="0.00" className={cx(f.priceGuessed && 'border-amber-400')} data-testid="add-price" /></Field>
        <Field label="Cost price" hint="What one costs you"><Input inputMode="decimal" value={f.cost} onChange={set('cost')} placeholder="0.00" data-testid="add-cost" /></Field>
        <Field label="Category">
          <Select value={f.category} onChange={set('category')} data-testid="add-category">{d.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="__new">{f.newCategory ? `+ New: ${f.newCategory}` : '+ New category…'}</option></Select>
        </Field>
        <Field label="Sold per"><Select value={f.unit} onChange={set('unit')}>{UNITS.map((u) => <option key={u} value={u}>{u}</option>)}</Select></Field>
        {f.category === '__new' && <Field label="New category name" className="col-span-2"><Input value={f.newCategory} onChange={set('newCategory')} data-testid="add-newcat" /></Field>}
        <Field label="Barcode"><Input value={f.barcode} onChange={set('barcode')} inputMode="numeric" placeholder="None" data-testid="add-barcode" /></Field>
        <Field label="Emoji for the till"><Input value={f.emoji} onChange={set('emoji')} maxLength={4} placeholder="🥤" /></Field>
      </div>
      {dupe && <p className="text-sm text-red-600">{dupe.name} already has this barcode.</p>}
      <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onCancel}>Back</Button><Button type="submit" size="lg" disabled={!valid} data-testid="add-save"><PackagePlus className="h-5 w-5" /> Save</Button></div>
    </form>
  );
}
