import { hasPermission } from '@erp/shared';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/Loading';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import type { StockRow } from '../../lib/demoInventory';
import { tr, trf } from '../../lib/i18n';
import { localName, unitLabel } from '../../lib/names';
import { orderLink } from '../../lib/orderLink';
import { Link, navigate } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { qty, useCatalog } from './inventoryShared';

// "Items to restock" (Ben, 30 Nov 2026: the low stock card opened the reorder SETTINGS page; he wants to be told what to restock).
// Every item at or below its reorder level, the shortest first: on hand, reorder level, a suggested quantity, the supplier last
// bought from, and "Create purchase order" (a filled draft; nothing is saved until it is placed) or "Ask for it" (a stock request) for
// people who cannot order. The suggestion and supplier come from the low stock pop-up's list (sql/106: up to the maximum level, the
// forecast, or reorder level x 2 - on hand, less what is on order); for an item that list leaves out (the person snoozed or muted
// it) the plain rule reorder level x 2 - on hand is used. Settings stay one link away (Reorder levels).

type Suggestion = { itemId: string; suggestedQty: number; supplierId: string | null; supplierName: string | null; onOrder?: number };

export function RestockPage() {
  const session = useSession();
  const can = (p: string) => hasPermission(session.permissions, p);
  const cat = useCatalog();
  const stock = useLoad(() => api<StockRow[]>('/v1/inventory/stock'));
  const canReorder = can('inventory.request.create');
  const canOrder = session.modules.includes('purchasing') && can('purchasing.orders.create');
  // Before sql/106, in the sample build, or without access: no suggestions; the list still shows.
  const suggestions = useLoad(() =>
    !demoMode && canReorder ? api<Suggestion[]>('/v1/inventory/low-stock/popup').catch(() => [] as Suggestion[]) : Promise.resolve([] as Suggestion[]),
  );

  if (!cat.ready || !stock.data || !suggestions.data) return <section className="page"><h1>{tr('Items to restock')}</h1><Loading error={stock.error} /></section>;

  const available = (itemId: string) => stock.data!.filter((s) => s.itemId === itemId).reduce((a, s) => a + s.available, 0);
  const hint = new Map(suggestions.data.map((s) => [s.itemId, s]));
  const rows = (cat.items.data ?? [])
    .filter((i) => i.reorderLevel !== null && available(i.id) <= (i.reorderLevel as number))
    .map((i) => {
      const onHand = available(i.id);
      const level = i.reorderLevel as number;
      const h = hint.get(i.id);
      return { item: i, onHand, level, suggested: h ? h.suggestedQty : Math.max(0, level * 2 - onHand), supplierId: h?.supplierId ?? null, supplierName: h?.supplierName ?? null, onOrder: h?.onOrder ?? 0 };
    })
    .sort((a, b) => a.onHand - a.level - (b.onHand - b.level) || a.item.sku.localeCompare(b.item.sku));

  return (
    <section className="page">
      <h1>{tr('Items to restock')}</h1>
      <p className="muted">
        {rows.length
          ? trf(rows.length === 1 ? '{n} item is at or below its reorder level. The shortest is first.' : '{n} items are at or below their reorder level. The shortest is first.', { n: rows.length })
          : tr('Nothing to restock: every item is above its reorder level.')}{' '}
        <Link to="/inventory/reorder-levels">{tr('Reorder levels')}</Link>
      </p>
      {rows.length ? (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">{tr('Item')}</th>
                <th scope="col" className="right">{tr('On hand')}</th>
                <th scope="col" className="right">{tr('Reorder level')}</th>
                <th scope="col" className="right">{tr('Suggested quantity')}</th>
                <th scope="col">{tr('Supplier')}</th>
                <th scope="col"><span className="sr-only">{tr('Actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.item.id}>
                  <td>
                    <Link to={`/inventory/items/${r.item.id}`}>{localName(r.item)}</Link> <code className="muted small">{r.item.sku}</code>
                  </td>
                  <td className={r.onHand <= 0 ? 'right error' : 'right'}>
                    {qty(r.onHand)} {unitLabel(r.item.uom)}
                  </td>
                  <td className="right">{qty(r.level)}</td>
                  <td className="right">
                    {r.suggested > 0 ? qty(r.suggested) : '—'}
                    {r.onOrder > 0 ? <div className="muted small">{trf('{qty} already on order', { qty: qty(r.onOrder) })}</div> : null}
                  </td>
                  <td>{r.supplierName ?? <span className="muted">—</span>}</td>
                  <td className="nowrap">
                    {canOrder ? (
                      <Button size="sm" onClick={() => navigate(orderLink('/purchasing/orders/new', r.item.id, r.suggested, r.supplierId))}>
                        {tr('Create purchase order')}
                      </Button>
                    ) : canReorder ? (
                      <Button size="sm" variant="outline" onClick={() => navigate(orderLink('/inventory/requests/new', r.item.id, r.suggested))}>
                        {tr('Ask for it')}
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
