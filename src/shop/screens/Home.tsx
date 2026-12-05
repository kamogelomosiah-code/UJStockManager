import { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, ClipboardCheck, History, PackagePlus, Plus, ShoppingCart, TriangleAlert } from 'lucide-react';
import { derive, fmtMoney, fmtQty, useShop } from '../store';
import { Button, ProductBadge, StatusDot, cx } from '../ui';
import { useAccess } from '../access';
import { KIND, when } from './Product';

const dayKey = (t: number) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

export default function Home({ go, onOpen, onAdd, onNewProduct }: { go: (tab: 'sell' | 'stock' | 'reorder' | 'count' | 'history') => void; onOpen: (id: string) => void; onAdd: () => void; onNewProduct: () => void }) {
  const access = useAccess();
  const costs = access.can('costs');
  const s = useShop();
  const d = derive(s);
  const live = s.sales.filter((x) => !x.voided);
  const stats = useMemo(() => {
    const t0 = startOfDay();
    const lastWeek0 = t0 - 7 * 86400000;
    const sum = (from: number, to: number) => {
      const r = live.filter((x) => x.at >= from && x.at < to);
      return { takings: r.reduce((n, x) => n + x.total, 0), count: r.length, items: r.reduce((n, x) => n + x.lines.reduce((m, l) => m + l.qty, 0), 0), profit: r.reduce((n, x) => n + x.lines.reduce((m, l) => m + l.qty * (l.price - l.cost), 0) - x.discount, 0) };
    };
    const today = sum(t0, t0 + 86400000);
    const sameDayLastWeek = sum(lastWeek0, lastWeek0 + (Date.now() - t0));
    const days = Array.from({ length: 7 }, (_, i) => { const from = t0 - (6 - i) * 86400000; return { label: new Date(from).toLocaleDateString(undefined, { weekday: 'short' }), value: sum(from, from + 86400000).takings }; });
    const best = new Map<string, { name: string; qty: number; takings: number }>();
    for (const x of live.filter((x) => x.at >= t0 - 6 * 86400000)) for (const l of x.lines) { const b = best.get(l.productId) || { name: l.name, qty: 0, takings: 0 }; b.qty += l.qty; b.takings += l.qty * l.price; best.set(l.productId, b); }
    return { today, sameDayLastWeek, days, best: [...best.entries()].sort((a, b) => b[1].qty - a[1].qty).slice(0, 5) };
  }, [live]);
  const attention = d.products.filter((p) => d.status(p) !== 'ok').sort((a, b) => d.total(a.id) - d.total(b.id));
  const atCost = d.products.reduce((n, p) => n + Math.max(0, d.total(p.id)) * p.cost, 0);
  const atPrice = d.products.reduce((n, p) => n + Math.max(0, d.total(p.id)) * p.price, 0);
  const max = Math.max(1, ...stats.days.map((x) => x.value));
  const recent = useMemo(() => {
    const moves = s.movements.filter((m) => m.kind !== 'sale').slice(-12).map((m) => ({ at: m.at, id: m.id, productId: m.productId as string | undefined, text: `${KIND[m.kind]} ${m.qty > 0 ? '+' : ''}${m.qty} · ${s.products.find((p) => p.id === m.productId)?.name || 'Item'}`, by: m.by, note: m.note }));
    const sales = s.sales.slice(-12).map((x) => ({ at: x.at, id: x.id, productId: undefined, text: `${x.voided ? 'Voided sale' : 'Sale'} ${fmtMoney(x.total)} · ${x.lines.map((l) => l.name).slice(0, 2).join(', ')}${x.lines.length > 2 ? '…' : ''}`, by: x.by, note: x.voided?.reason }));
    return [...moves, ...sales].sort((a, b) => b.at - a.at).slice(0, 8);
  }, [s.movements, s.sales, s.products]);
  const change = stats.sameDayLastWeek.takings ? (stats.today.takings - stats.sameDayLastWeek.takings) / stats.sameDayLastWeek.takings : null;

  return (
    <div className="space-y-4 pb-24">
      <section className="rounded-3xl bg-primary p-5 text-white shadow-sm" data-testid="today">
        <p className="text-sm opacity-80">Today's takings</p>
        <p className="mt-1 text-4xl font-bold tabular-nums">{fmtMoney(stats.today.takings)}</p>
        {change !== null && <p className="mt-1 flex items-center gap-1 text-sm opacity-90">{change >= 0 ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownRight className="h-4 w-4" />}{Math.abs(change * 100).toFixed(0)}% vs last {new Date().toLocaleDateString(undefined, { weekday: 'long' })} by this time</p>}
        <dl className={cx('mt-4 grid gap-2 text-center', costs ? 'grid-cols-3' : 'grid-cols-2')}>
          {[['Sales', String(stats.today.count)], ['Items', String(Number(stats.today.items.toFixed(2)))], ...(costs ? [['Profit', fmtMoney(stats.today.profit)]] : [])].map(([k, v]) => <div key={k} className="rounded-2xl bg-white/15 p-2"><dt className="text-xs opacity-80">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
        </dl>
      </section>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="quick-actions">
        <Button variant="tonal" className="h-auto flex-col py-3" onClick={() => go('sell')}><ShoppingCart className="h-5 w-5" />New sale</Button>
        {(access.can('receive') || access.can('products')) && <Button variant="tonal" className="h-auto flex-col py-3" onClick={onAdd} data-testid="home-add-stock"><PackagePlus className="h-5 w-5" />Receive stock</Button>}
        {access.can('products') && <Button variant="tonal" className="h-auto flex-col py-3" onClick={onNewProduct} data-testid="home-new-product"><Plus className="h-5 w-5" />Add product</Button>}
        {access.can('adjust') && <Button variant="tonal" className="h-auto flex-col py-3" onClick={() => go('count')} data-testid="home-count"><ClipboardCheck className="h-5 w-5" />Count stock</Button>}
      </div>

      <section className="rounded-3xl bg-white p-4 shadow-sm">
        <h2 className="mb-3 text-sm font-bold">Last 7 days</h2>
        <div className="flex h-32 items-end gap-2" role="img" aria-label={stats.days.map((x) => `${x.label} ${fmtMoney(x.value)}`).join(', ')}>
          {stats.days.map((x, i) => (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
              <div className="w-full min-h-0 rounded-t-lg bg-primary/80" style={{ height: `${Math.max(3, (x.value / max) * 85)}%` }} title={fmtMoney(x.value)} />
              <span className="text-[11px] text-on-surface-variant">{x.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-3xl bg-white p-4 shadow-sm" data-testid="attention">
        <div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-bold"><TriangleAlert className="h-4 w-4 text-amber-600" /> Needs attention</h2>{attention.length > 0 && <button type="button" className="text-sm font-semibold text-primary" onClick={() => go('reorder')}>Reorder list</button>}</div>
        {attention.length ? (
          <ul className="divide-y divide-outline-variant">
            {attention.slice(0, 6).map((p) => <li key={p.id}><button type="button" className="flex w-full items-center gap-3 py-2 text-left" onClick={() => onOpen(p.id)}><StatusDot s={d.status(p)} /><span className="flex-1 truncate">{p.name}</span><span className="font-semibold tabular-nums">{fmtQty(d.total(p.id), p.unit)}</span></button></li>)}
          </ul>
        ) : <p className="text-sm text-outline">Everything is stocked.</p>}
      </section>

      <section className="rounded-3xl bg-white p-4 shadow-sm" data-testid="recent">
        <div className="mb-2 flex items-center justify-between"><h2 className="flex items-center gap-2 text-sm font-bold"><History className="h-4 w-4 text-primary" /> Recent activity</h2>{recent.length > 0 && <button type="button" className="text-sm font-semibold text-primary" onClick={() => go('history')}>Stock history</button>}</div>
        {recent.length ? (
          <ul className="divide-y divide-outline-variant text-sm">
            {recent.map((r) => <li key={r.id}><button type="button" disabled={!r.productId} onClick={() => r.productId && onOpen(r.productId)} className="flex w-full items-baseline gap-2 py-2 text-left"><span className="min-w-0 flex-1 truncate">{r.text}{r.note ? <span className="text-on-surface-variant"> · {r.note}</span> : null}</span><span className="shrink-0 text-xs text-outline">{when(r.at)} · {r.by}</span></button></li>)}
          </ul>
        ) : <p className="text-sm text-outline">Nothing yet today.</p>}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-bold">Best sellers this week</h2>
          {stats.best.length ? <ol className="space-y-2">{stats.best.map(([id, b]) => <li key={id} className="flex items-center gap-3"><ProductBadge name={b.name} size={32} /><span className="flex-1 truncate text-sm">{b.name}</span><span className="text-sm tabular-nums text-on-surface-variant">{Number(b.qty.toFixed(2))} sold · {fmtMoney(b.takings)}</span></li>)}</ol> : <p className="text-sm text-outline">No sales yet this week.</p>}
        </section>
        <section className="rounded-3xl bg-white p-4 shadow-sm">
          <h2 className="mb-2 text-sm font-bold">Stock on hand</h2>
          <p className="text-sm text-on-surface-variant">{d.products.length} products in {d.places.length} place{d.places.length === 1 ? '' : 's'}</p>
          {costs && <p className="mt-2 flex justify-between text-sm"><span>Worth at cost</span><b className="tabular-nums">{fmtMoney(atCost)}</b></p>}
          <p className="flex justify-between text-sm"><span>Worth at selling price</span><b className="tabular-nums">{fmtMoney(atPrice)}</b></p>
        </section>
      </div>
    </div>
  );
}
export { dayKey };
