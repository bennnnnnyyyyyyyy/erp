import { useState, type CSSProperties } from 'react';
import { localName, unitLabel } from '../../lib/names';
import { Button } from '../../components/ui/button';
import { Loading } from '../../components/Loading';
import { formatMoney, hasPermission } from '@erp/shared';
import { SkuFormatControl } from '../../components/SkuFormat';
import { ListView, type Column } from '../../components/views/ListView';
import { api } from '../../lib/api';
import { demoMode } from '../../lib/demo';
import type { DemoItem, DemoRequest, StockRow } from '../../lib/demoInventory';
import { Link } from '../../lib/router';
import { failed, useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Pill } from '../trade/common';
import { ClerkActions } from './ClerkActions';
import { tr, trf } from '../../lib/i18n';
import { qty, useCatalog } from './inventoryShared';
import { emptyColumnKeys } from './taskFirst';

/** Live updates: stock reloads when anything that moves stock changes (lib/liveChanges.ts). */
const LIVE_STOCK = ['stock_request', 'stock_transfer', 'stock_count', 'stock_adjustment', 'purchase_order', 'sales_note', 'supplier_note', 'batch', 'item', 'inv_item', 'warehouse'] as const;
import { AddItemModal, AddWarehouseModal, EditItemModal, EditWarehouseModal } from './ItemModals';

// ------------------------------------------------------------------ stock on hand and items

/** One row of Stock on hand: an item in one warehouse (inventory redesign Q4 B), or the item alone when it has no stock anywhere.
 *  `totalAvailable` is the item's available stock in all warehouses: the status compares it with the item's reorder level. */
type StockLine = DemoItem & { tracksBatches?: boolean; warehouseId: string | null; onHand: number; reserved: number; available: number; totalAvailable: number };

export function StockPage() {
  const cat = useCatalog();
  const stock = useLoad(() => api<StockRow[]>('/v1/inventory/stock'), { live: LIVE_STOCK });
  const requests = useLoad(() => api<DemoRequest[]>('/v1/inventory/requests'), { live: LIVE_STOCK });
  const [warehouseId, setWarehouseId] = useState('all');
  const [adding, setAdding] = useState(false);
  const [addingWarehouse, setAddingWarehouse] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState(false);
  const [editing, setEditing] = useState<DemoItem | null>(null);
  const session = useSession();
  const canAdd = hasPermission(session.permissions, 'inventory.items.manage');
  const canEdit = canAdd && !demoMode;
  const canAddWarehouse = hasPermission(session.permissions, 'inventory.warehouses.manage');
  const isManager = !demoMode && (session.role === 'owner' || session.role === 'admin');
  const currency = session.org?.defaultCurrency ?? 'EGP';
  const costs = useLoad(() => (isManager ? api<{ itemId: string; avgCostMinor: number | null }[]>('/v1/inventory/item-costs').catch(() => []) : Promise.resolve([])));
  const costOf = new Map((costs.data ?? []).map((x) => [x.itemId, x.avgCostMinor]));

  // One row per item and warehouse (Ben, 10 Nov: Q4 B). An item with no stock anywhere still gets one row, so new items show.
  const items = cat.items.data ?? [];
  const totalAvailable = (itemId: string) => (stock.data ?? []).filter((s) => s.itemId === itemId).reduce((a, s) => a + s.available, 0);
  const rows: StockLine[] = items.flatMap((i): StockLine[] => {
    const all = (stock.data ?? []).filter((s) => s.itemId === i.id);
    const total = all.reduce((a, s) => a + s.available, 0);
    const mine = all.filter((s) => warehouseId === 'all' || s.warehouseId === warehouseId);
    if (mine.length === 0) return warehouseId === 'all' ? [{ ...i, warehouseId: null, onHand: 0, reserved: 0, available: 0, totalAvailable: total }] : [];
    return mine.map((s) => ({ ...i, warehouseId: s.warehouseId, onHand: s.onHand, reserved: s.reserved, available: s.available, totalAvailable: total }));
  });
  const isLow = (i: DemoItem, available: number) => i.reorderLevel !== null && available <= i.reorderLevel;

  const allColumns: Column<StockLine>[] = [
    { key: 'sku', label: 'SKU', value: (r) => r.sku, render: (r) => <code>{r.sku}</code> },
    { key: 'name', label: tr('Item'), value: (r) => localName(r), render: (r) => <strong>{localName(r)}</strong> },
    { key: 'wh', label: tr('Warehouse'), value: (r) => (r.warehouseId ? cat.warehouseName(r.warehouseId) : ''), render: (r) => (r.warehouseId ? cat.warehouseName(r.warehouseId) : <span className="muted">{tr('No stock yet')}</span>) },
    // UX audit 20 Nov: the Arabic name shows as the name in Arabic mode; its own column is hidden but still searched and exported.
    { key: 'ar', label: tr('Arabic name'), value: (r) => r.nameAr, hidden: true },
    { key: 'uom', label: tr('Unit'), value: (r) => unitLabel(r.uom) },
    // Status of the item (all warehouses) against its reorder level, which is set per item. "Out" when nothing is available anywhere.
    { key: 'level', label: tr('Status'), value: (r) => (r.totalAvailable <= 0 ? 'out' : r.reorderLevel === null ? '' : isLow(r, r.totalAvailable) ? 'low' : 'ok'), render: (r) =>
      r.totalAvailable <= 0
        ? <Pill status="rejected" label={tr('Out')} />
        : r.reorderLevel === null
          ? <span className="muted" title={tr('No reorder level set')}>—</span>
          : isLow(r, r.totalAvailable)
            ? <Pill status="submitted" label={tr('Low')} />
            : <Pill status="received" label={tr('OK')} /> },
    // More about each item (walkthrough fix, 10 Nov 2026: "i should have more options"): the reorder level, whether it is tracked by batch,
    // and, for owners and admins only (the database refuses others), the average cost.
    { hidden: true, key: 'reorder', label: tr('Reorder level'), value: (r) => r.reorderLevel ?? -1, align: 'right', render: (r) => (r.reorderLevel === null ? <span className="muted">—</span> : qty(r.reorderLevel)) },
    { hidden: true, key: 'batches', label: tr('Batch tracked'), value: (r) => (r.tracksBatches ? 'yes' : 'no'), render: (r) => (r.tracksBatches ? tr('Yes') : <span className="muted">{tr('No')}</span>) },
    ...(isManager
      ? [{
          key: 'cost',
          label: tr('Average cost'),
          value: (r: StockLine) => costOf.get(r.id) ?? -1,
          align: 'right' as const,
          render: (r: StockLine) => (costOf.get(r.id) == null ? <span className="muted">—</span> : formatMoney({ amountMinor: costOf.get(r.id) as number, currency })),
        }]
      : []),
    { key: 'onHand', label: tr('On hand'), value: (r) => r.onHand, align: 'right', render: (r) => qty(r.onHand) },
    { key: 'reserved', label: tr('Reserved'), value: (r) => r.reserved, align: 'right', render: (r) => (r.reserved ? qty(r.reserved) : <span className="muted">0</span>) },
    { key: 'available', label: tr('Available'), value: (r) => r.available, align: 'right', render: (r) => <strong>{qty(r.available)}</strong> },
    ...(canEdit
      ? [{
          key: 'edit',
          label: tr('Actions'),
          className: 'col-sticky-end',
          value: () => '',
          render: (r: StockLine) => (
            <Button variant="outline" size="sm" onClick={() => setEditing(r)} aria-label={trf('Edit {name}', { name: r.name })}>{tr('Edit')}</Button>
          ),
        }]
      : []),
  ];
  // UX audit 20 Nov: 10 columns, the name wrapped. Reorder level and batch tracking have their own pages (and Status shows low stock);
  // they are hidden here but still searched and exported.
  // Columns that are empty in every row are left out (for example the Arabic name when no item has one), so the table fits a laptop.
  const hidden = emptyColumnKeys(rows, {
    ar: (r) => r.nameAr,
    reorder: (r) => r.reorderLevel,
    batches: (r) => (r.tracksBatches ? 'yes' : null),
    cost: (r) => (isManager && costs.data ? costOf.get(r.id) : 'wait'),
    reserved: (r) => r.reserved || null,
  });
  const columns = allColumns.filter((c) => !hidden.has(c.key));

  // Totals of units are left out on purpose: they add kilograms, litres and pieces together (287,963.501 "units").
  // The numbers count items, not rows (an item in two warehouses is one item).
  const lowCount = items.filter((i) => isLow(i, totalAvailable(i.id))).length;
  const reservedItems = items.filter((i) => (stock.data ?? []).some((s) => s.itemId === i.id && s.reserved > 0)).length;
  const waiting = (requests.data ?? []).filter((r) => r.status === 'submitted').length;

  return (
    <section className="page">
      <h1>{tr('Stock on hand')}</h1>
      <p className="muted">{tr('On-hand, reserved and available quantities by warehouse.')}</p>
      {canAdd && <SkuFormatControl />}
      {cat.ready && stock.data && (
        <div className="stats">
          <div className="stat" style={{ '--i': 0 } as CSSProperties}>
            <div className="stat-label">{tr('Items')}</div>
            <div className="stat-value">{items.length}</div>
            <div className="stat-note">{warehouseId === 'all' ? trf('in {n} warehouses', { n: cat.warehouses.data?.length ?? 0 }) : cat.warehouseName(warehouseId)}</div>
          </div>
          <Link to="/inventory/restock" className={lowCount > 0 ? 'stat warn' : 'stat'} style={{ '--i': 1, textDecoration: 'none', color: 'inherit' } as CSSProperties}>
            <div className="stat-label">{tr('Low on stock')}</div>
            <div className="stat-value">{lowCount}</div>
            <div className="stat-note">{lowCount > 0 ? tr('at or below their reorder level') : tr('nothing below its reorder level')}</div>
          </Link>
          <div className="stat" style={{ '--i': 2 } as CSSProperties}>
            <div className="stat-label">{tr('Reserved')}</div>
            <div className="stat-value">{reservedItems}</div>
            <div className="stat-note">{tr('items with reserved stock')}</div>
          </div>
          <Link to="/inventory/requests" className={waiting > 0 ? 'stat warn' : 'stat'} style={{ '--i': 3, textDecoration: 'none', color: 'inherit' } as CSSProperties}>
            <div className="stat-label">{tr('Waiting for approval')}</div>
            <div className="stat-value">{waiting}</div>
            <div className="stat-note">{waiting > 0 ? tr('requests a manager has not decided yet') : tr('nothing pending')}</div>
          </Link>
        </div>
      )}
      {cat.ready && stock.data && (
        <p className="muted small">{tr('Reserved is stock set aside for requests and transfers that are waiting or approved, so nobody else takes it. Available is On hand minus Reserved. Waiting for approval counts requests a manager has not decided yet.')}</p>
      )}
      {cat.ready && stock.data ? (
        <ListView
          title={tr('Stock on hand')}
          rows={rows}
          empty={tr('No items yet. An item is something you keep in stock. Add the first one, with its opening stock.')}
          emptyAction={canAdd && (cat.warehouses.data?.length ?? 0) > 0 ? <Button onClick={() => setAdding(true)}>{tr('Add item')}</Button> : undefined}
          columns={columns}
          rowKey={(r) => `${r.id}:${r.warehouseId ?? "-"}`}
          rowHref={(r) => `/inventory/items/${r.id}`}
          toolbar={
            <>
              <select className="narrow-select" value={warehouseId} onChange={(e) => setWarehouseId(e.target.value)} aria-label={tr('Warehouse')}>
                <option value="all">{tr('All warehouses')}</option>
                {cat.warehouses.data?.map((w) => <option key={w.id} value={w.id}>{localName(w)}</option>)}
              </select>
              {canAddWarehouse && warehouseId !== 'all' && <Button variant="outline" type="submit" onClick={() => setEditingWarehouse(true)}>{tr('Edit warehouse')}</Button>}
              {canAddWarehouse && <Button variant="outline" type="submit" onClick={() => setAddingWarehouse(true)}>{tr('Add warehouse')}</Button>}
              {canAdd && (cat.warehouses.data?.length ?? 0) > 0 && <Button type="submit" onClick={() => setAdding(true)}>{tr('Add item')}</Button>}
            </>
          }
        />
      ) : (
        <Loading {...failed(stock, cat.items, cat.warehouses)} />
      )}
      {cat.ready && (cat.warehouses.data?.length ?? 0) === 0 && (
        <p className="notice">{canAddWarehouse ? tr('Start by adding your first warehouse (any place you keep stock), then add items to it.') : tr('No warehouse exists yet. Ask an owner or admin to add one.')}</p>
      )}
      {editingWarehouse && warehouseId !== 'all' && cat.warehouses.data?.find((w) => w.id === warehouseId) && (
        <EditWarehouseModal warehouse={cat.warehouses.data.find((w) => w.id === warehouseId)!} onClose={() => setEditingWarehouse(false)} onDone={() => { setEditingWarehouse(false); cat.warehouses.reload(); stock.reload(); }} />
      )}
      {addingWarehouse && <AddWarehouseModal onClose={() => setAddingWarehouse(false)} onDone={() => { setAddingWarehouse(false); cat.warehouses.reload(); stock.reload(); }} />}
      {editing && <EditItemModal item={editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); cat.items.reload(); }} />}
      {adding && cat.warehouses.data && (
        <AddItemModal warehouses={cat.warehouses.data} onClose={() => setAdding(false)} onDone={() => { setAdding(false); cat.items.reload(); stock.reload(); }} />
      )}
      <ClerkActions />
    </section>
  );
}

