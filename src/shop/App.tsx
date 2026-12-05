import { useCallback, useEffect, useMemo, useState } from 'react';
import { Boxes, Delete, Home as HomeIcon, Lock, LogOut, Menu, Receipt, ScanLine, ShoppingCart } from 'lucide-react';
import { authFetch, getToken, login, logout, type LoginUser } from '../lib/api';
import { activeStaff, checkPin, derive, getState, setActor, startSync, useShop, useSync } from './store';
import { Button, Field, Input, ToastProvider, cx, useToast } from './ui';
import { applyBrand } from './brand';
import { AccessCtx, ROLE_LABEL, accessFor, useAccess } from './access';
import type { StaffMember } from './types';
import Home from './screens/Home';
import Sell from './screens/Sell';
import Stock from './screens/Stock';
import Sales from './screens/Sales';
import More, { type MorePage } from './screens/More';
import { ProductForm, ProductSheet } from './screens/Product';
import Scanner from './Scanner';
import AddStock from './screens/AddStock';

type Tab = 'home' | 'sell' | 'stock' | 'sales' | 'more';
const TABS: Array<{ id: Tab; label: string; icon: typeof HomeIcon }> = [
  { id: 'home', label: 'Home', icon: HomeIcon }, { id: 'stock', label: 'Stock', icon: Boxes }, { id: 'sell', label: 'Sell', icon: ShoppingCart },
  { id: 'sales', label: 'Sales', icon: Receipt }, { id: 'more', label: 'More', icon: Menu },
];

export default function App() {
  return <ToastProvider><Gate /></ToastProvider>;
}

/** The shop's logo, or a basket on the brand colour. */
export function Logo({ size = 48, className }: { size?: number; className?: string }) {
  const logo = useShop().settings.logo;
  return logo
    ? <img src={logo} alt="" width={size} height={size} className={cx('shrink-0 rounded-2xl bg-white object-contain', className)} style={{ width: size, height: size }} data-testid="logo" />
    : <span className={cx('grid shrink-0 place-items-center rounded-2xl bg-primary text-white', className)} style={{ width: size, height: size }}><ShoppingCart style={{ width: size / 2, height: size / 2 }} /></span>;
}

function Gate() {
  const settings = useShop().settings;
  useEffect(() => applyBrand(settings), [settings.brandColor, settings.logo, settings.shopName]);
  const [user, setUser] = useState<LoginUser | null>(() => { try { return getToken() ? JSON.parse(localStorage.getItem('uj_user') || 'null') : null; } catch { return null; } });
  useEffect(() => {
    const out = () => { logout(); setUser(null); };
    window.addEventListener('uj_unauthorized', out);
    return () => window.removeEventListener('uj_unauthorized', out);
  }, []);
  useEffect(() => { if (user) authFetch('/api/me').catch(() => {}); }, [user]);
  if (!user) return <SignIn onIn={(u) => { localStorage.setItem('uj_user', JSON.stringify(u)); setUser(u); }} />;
  return <People user={user} onSignOut={() => { logout(); setUser(null); sessionStorage.removeItem('uj_member'); }} />;
}

/** On a shared device (Staff passcode) with staff set up, each person picks their name and types their PIN. */
function People({ user, onSignOut }: { user: LoginUser; onSignOut: () => void }) {
  const s = useShop();
  const owner = user.role === 'Admin';
  const staff = activeStaff(s);
  const [memberId, setMemberId] = useState<string | null>(() => sessionStorage.getItem('uj_member'));
  const member = staff.find((m) => m.id === memberId) || null;
  const needPin = !owner && staff.length > 0 && !member;
  const lock = useCallback(() => { sessionStorage.removeItem('uj_member'); setMemberId(null); }, []);
  const access = useMemo(() => accessFor(owner, member, s.settings, !owner && staff.length ? lock : undefined), [owner, member, s.settings, staff.length, lock]);

  // Lock a shared device after a few idle minutes.
  const idleMin = s.settings.lockAfterMin ?? 5;
  useEffect(() => {
    if (owner || !member || !idleMin) return;
    let t = setTimeout(lock, idleMin * 60_000);
    const poke = () => { clearTimeout(t); t = setTimeout(lock, idleMin * 60_000); };
    const ev = ['pointerdown', 'keydown', 'scroll'];
    ev.forEach((e) => window.addEventListener(e, poke, { passive: true }));
    return () => { clearTimeout(t); ev.forEach((e) => window.removeEventListener(e, poke)); };
  }, [owner, member, idleMin, lock]);

  if (needPin) return <WhoIsIt staff={staff} onIn={(m) => { sessionStorage.setItem('uj_member', m.id); setMemberId(m.id); }} onSignOut={onSignOut} />;
  return <AccessCtx.Provider value={access}><Shell onSignOut={onSignOut} /></AccessCtx.Provider>;
}

function WhoIsIt({ staff, onIn, onSignOut }: { staff: StaffMember[]; onIn: (m: StaffMember) => void; onSignOut: () => void }) {
  const shop = useShop().settings.shopName;
  const [who, setWho] = useState<StaffMember | null>(staff.length === 1 ? staff[0] : null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [tries, setTries] = useState(0);
  const [waitUntil, setWaitUntil] = useState(0);
  const press = async (k: string) => {
    if (!who || Date.now() < waitUntil) return;
    setErr('');
    const next = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 8);
    setPin(next);
    if (k !== 'del' && next.length >= 4 && await checkPin(who, next)) { setTries(0); onIn(who); return; }
    if (k === 'ok') {
      const n = tries + 1;
      setTries(n); setPin('');
      if (n >= 5) { setWaitUntil(Date.now() + 30_000); setTries(0); setErr('Too many wrong PINs. Wait 30 seconds.'); }
      else setErr('Wrong PIN');
    }
  };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) void press(e.key); else if (e.key === 'Backspace') void press('del'); else if (e.key === 'Enter') void press('ok'); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-primary to-primary-dark p-4">
      <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-2xl" data-testid="who">
        <div className="flex items-center gap-3"><Logo /><div className="min-w-0"><h1 className="truncate text-xl font-bold">{shop}</h1><p className="text-sm text-on-surface-variant">{who ? `Hi ${who.name}, type your PIN` : "Who's using the till?"}</p></div></div>
        {!who ? (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {staff.map((m) => <li key={m.id}><button type="button" onClick={() => { setWho(m); setPin(''); setErr(''); }} className="flex h-20 w-full flex-col items-center justify-center rounded-2xl border border-outline-variant font-semibold hover:bg-surface-variant" data-testid={`who-${m.name}`}>{m.name}<span className="text-xs font-normal text-on-surface-variant">{ROLE_LABEL[m.role]}</span></button></li>)}
          </ul>
        ) : (
          <>
            <div className="flex justify-center gap-3" aria-label={`${pin.length} digits typed`}>{Array.from({ length: Math.max(4, pin.length) }, (_, i) => <span key={i} className={cx('h-4 w-4 rounded-full border-2 border-primary', i < pin.length && 'bg-primary')} />)}</div>
            {err && <p className="text-center text-sm font-semibold text-red-600" role="alert">{err}</p>}
            <div className="grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'].map((k) => (
                <button key={k} type="button" onClick={() => void press(k)} className={cx('h-16 rounded-2xl text-2xl font-semibold', k === 'ok' ? 'bg-primary text-base text-white' : 'bg-surface-variant hover:brightness-95')} aria-label={k === 'del' ? 'Delete' : k === 'ok' ? 'Enter' : k} data-testid={`pin-${k}`}>
                  {k === 'del' ? <Delete className="mx-auto h-6 w-6" /> : k === 'ok' ? 'Enter' : k}
                </button>
              ))}
            </div>
            {staff.length > 1 && <Button variant="ghost" className="w-full" onClick={() => { setWho(null); setPin(''); setErr(''); }}>Not {who.name}?</Button>}
          </>
        )}
        <button type="button" onClick={onSignOut} className="mx-auto flex items-center gap-1 text-xs text-on-surface-variant"><LogOut className="h-3 w-3" /> Sign this device out</button>
      </div>
    </div>
  );
}

function SignIn({ onIn }: { onIn: (u: LoginUser) => void }) {
  const [role, setRole] = useState<'Admin' | 'Staff'>('Staff');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div className="grid min-h-dvh place-items-center bg-gradient-to-b from-primary to-primary-dark p-4">
      <form className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-2xl" onSubmit={async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { onIn(await login(role, code)); } catch (x: any) { setErr(x.message); } finally { setBusy(false); } }}>
        <div className="flex items-center gap-3"><Logo /><div className="min-w-0"><h1 className="truncate text-xl font-bold">{getState().settings.shopName && getState().settings.shopName !== 'My Shop' ? getState().settings.shopName : 'Stock & Sell'}</h1><p className="text-sm text-on-surface-variant">Sign in to your shop</p></div></div>
        <div className="grid grid-cols-2 gap-2 rounded-full bg-surface-variant p-1">
          {(['Staff', 'Admin'] as const).map((r) => <button key={r} type="button" onClick={() => setRole(r)} className={cx('h-10 rounded-full text-sm font-semibold', role === r ? 'bg-white shadow' : 'text-on-surface-variant')} data-testid={`role-${r}`}>{r === 'Admin' ? 'Owner' : 'Staff'}</button>)}
        </div>
        <p className="text-xs text-on-surface-variant">{role === 'Admin' ? 'Full access: products, prices, staff, settings and voids.' : 'The shop device. Staff then pick their name and type their PIN.'}</p>
        <Field label="Passcode"><Input type="password" value={code} onChange={(e) => setCode(e.target.value)} autoFocus autoComplete="current-password" data-testid="passcode" /></Field>
        {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{err}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={!code || busy} data-testid="sign-in"><Lock className="h-4 w-4" /> {busy ? 'Signing in…' : 'Sign in'}</Button>
      </form>
    </div>
  );
}

function Shell({ onSignOut }: { onSignOut: () => void }) {
  const s = useShop();
  const sync = useSync();
  const toast = useToast();
  const access = useAccess();
  const isOwner = access.can('products');
  const canAdd = isOwner || access.can('receive');
  const name = access.name;
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('tab') as Tab) || 'sell');
  const [morePage, setMorePage] = useState<MorePage>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<{ barcode?: string } | null>(null);
  const [scan, setScan] = useState(false);
  const [addStock, setAddStock] = useState<{ barcode?: string } | null>(null);
  useEffect(() => { setActor(name); }, [name]);
  useEffect(() => startSync(), []);
  useEffect(() => { try { sessionStorage.setItem('tab', tab); } catch { /* ignore */ } window.scrollTo(0, 0); }, [tab]);
  const go = (t: Tab) => { setTab(t); setMorePage(null); };
  const onCode = useCallback((code: string) => {
    setScan(false);
    const p = derive().products.find((x) => x.barcode === code || x.sku?.toLowerCase() === code.toLowerCase());
    if (p) setOpenId(p.id);
    else if (isOwner) setAddStock({ barcode: code });
    else toast(`No product with barcode ${code}`);
  }, [isOwner, toast]);
  const syncText = { local: 'Saved on this device', waiting: 'Waiting to share', syncing: 'Sharing…', synced: 'Shared with your devices' }[sync];
  const low = derive(s).products.filter((p) => derive(s).status(p) !== 'ok').length;

  return (
    <div className="min-h-dvh md:pl-24">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-outline-variant/60 bg-neutral-100/95 px-4 backdrop-blur">
        <Logo size={36} className="rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold leading-tight" data-testid="shop-title">{s.settings.shopName}</p>
          <p className="flex items-center gap-1.5 text-[11px] text-on-surface-variant" data-testid="sync"><span className={cx('h-2 w-2 rounded-full', sync === 'synced' ? 'bg-emerald-500' : sync === 'local' ? 'bg-outline' : 'bg-amber-500')} />{syncText} · {name}{access.role !== 'owner' && name !== ROLE_LABEL[access.role] ? ` (${ROLE_LABEL[access.role]})` : ''}</p>
        </div>
        {access.lock && <button type="button" onClick={access.lock} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="Lock (switch person)" title="Lock" data-testid="lock"><Lock className="h-5 w-5" /></button>}
        <button type="button" onClick={() => setScan(true)} className="grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm" aria-label="Scan a barcode" data-testid="scan"><ScanLine className="h-5 w-5" /></button>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-3">
        {tab === 'home' && <Home go={(t) => (t === 'reorder' || t === 'count' || t === 'history' ? (setTab('more'), setMorePage(t)) : go(t))} onOpen={setOpenId} onAdd={() => setAddStock({})} onNewProduct={() => setAdding({})} />}
        {tab === 'sell' && <Sell onAddProduct={(barcode) => (isOwner ? setAddStock({ barcode }) : toast('Ask the owner to add this product'))} />}
        {tab === 'stock' && <Stock onOpen={setOpenId} onAdd={canAdd ? () => setAddStock({}) : undefined} />}
        {tab === 'sales' && <Sales />}
        {tab === 'more' && <More page={morePage} setPage={setMorePage} onSignOut={onSignOut} onOpen={setOpenId} />}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-outline-variant bg-white pb-[env(safe-area-inset-bottom)] md:inset-y-0 md:left-0 md:right-auto md:w-24 md:border-r md:border-t-0 md:pt-20" aria-label="Main">
        <ul className="grid grid-cols-5 md:grid-cols-1 md:gap-2">
          {TABS.map((t) => {
            const on = tab === t.id;
            const sell = t.id === 'sell';
            return (
              <li key={t.id}>
                <button type="button" onClick={() => go(t.id)} aria-current={on ? 'page' : undefined} className="relative flex h-[4.5rem] w-full flex-col items-center justify-center gap-1 text-xs font-semibold" data-testid={`tab-${t.id}`}>
                  <span className={cx('grid h-8 w-14 place-items-center rounded-full transition', sell ? (on ? 'bg-primary text-white' : 'bg-primary/90 text-white') : on ? 'bg-primary-container text-on-primary-container' : 'text-on-surface-variant')}><t.icon className="h-5 w-5" /></span>
                  <span className={on ? 'text-on-surface' : 'text-on-surface-variant'}>{t.label}</span>
                  {t.id === 'stock' && low > 0 && <span className="absolute right-[calc(50%-1.6rem)] top-2 h-2.5 w-2.5 rounded-full bg-amber-500" aria-label={`${low} low`} />}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <ProductSheet id={openId} onClose={() => setOpenId(null)} />
      <AddStock open={!!addStock} startBarcode={addStock?.barcode} onClose={() => setAddStock(null)} isOwner={isOwner} onTypeIn={() => { setAddStock(null); setAdding({}); }} />
      {adding && <ProductForm barcode={adding.barcode} onClose={() => setAdding(null)} />}
      <Scanner open={scan} onClose={() => setScan(false)} onCode={onCode} title="Find a product" />
    </div>
  );
}
