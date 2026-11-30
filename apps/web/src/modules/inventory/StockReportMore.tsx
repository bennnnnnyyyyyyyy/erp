import type { ReactNode } from 'react';
import type { StockRow } from '../../lib/demoInventory';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';

// The report page (shown on stock on hand), versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same stock
// rows and filters as A–C (StockReportNew passes them in); nothing is saved.
//   D  Matrix: items down the side, warehouses across the top, the available quantity in each cell; low cells tinted.
//   E  What to do: only the lines that need action, each with the next step (order more, or move stock from a warehouse that has it).
//   F  Paper report: the report as a printable document (heading, filters used, totals, the table), with Print.

type Item = { id: string; sku: string; name: string; reorderLevel?: number | null };
type Wh = { id: string; name: string };
type Props = {
  version: 'D' | 'E' | 'F';
  rows: StockRow[];
  all: StockRow[];
  items: Item[];
  warehouses: Wh[];
  isLow: (r: StockRow) => boolean;
  fmt: (n: number) => string;
  unit: (itemId: string) => string;
  filters: ReactNode;
  filterText: string;
  part: (id: string) => { 'data-part': string };
};

export function StockReportMore(p: Props) {
  const head = (title: string) => <div className="pk-head" {...p.part('title')}><div><p className="pk-kind">{tr('Report')}</p><h1>{title}</h1></div></div>;
  if (p.version === 'D') return <section className="page pk pk-wide">{head(tr('Stock on hand by warehouse'))}{p.filters}<Matrix {...p} /></section>;
  if (p.version === 'E') return <section className="page pk pk-wide">{head(tr('Stock that needs action'))}{p.filters}<Actions {...p} /></section>;
  return <PaperReport {...p} />;
}

function Matrix({ rows, items, warehouses, isLow, fmt, part }: Props) {
  const whs = warehouses.filter((w) => rows.some((r) => r.warehouseId === w.id));
  const ids = [...new Set(rows.map((r) => r.itemId))];
  const cell = (itemId: string, whId: string) => rows.find((r) => r.itemId === itemId && r.warehouseId === whId);
  return (
    <div className="pk-table-wrap" {...part('matrix')}>
      <table className="pk-table sr-matrix">
        <thead><tr><th scope="col">{tr('Item')}</th>{whs.map((w) => <th key={w.id} scope="col" className="pk-num">{w.name}</th>)}<th scope="col" className="pk-num">{tr('Total')}</th></tr></thead>
        <tbody>
          {ids.map((id) => {
            const it = items.find((x) => x.id === id);
            const total = rows.filter((r) => r.itemId === id).reduce((s, r) => s + r.available, 0);
            return (
              <tr key={id}>
                <th scope="row"><Link to={`/inventory/items/${id}`}>{it?.name ?? id}</Link> <span className="pk-muted">{it?.sku}</span></th>
                {whs.map((w) => {
                  const r = cell(id, w.id);
                  return <td key={w.id} className={`pk-num${r && r.available <= 0 ? ' sr-out' : r && isLow(r) ? ' sr-low' : ''}`}>{r ? fmt(r.available) : '—'}</td>;
                })}
                <td className="pk-num"><strong>{fmt(total)}</strong></td>
              </tr>
            );
          })}
          {ids.length === 0 && <tr><td colSpan={whs.length + 2} className="pk-empty">{tr('Nothing matches these filters.')}</td></tr>}
        </tbody>
      </table>
      <p className="pk-muted sr-key"><span className="sr-low">&nbsp;</span> {tr('Low on stock')} <span className="sr-out">&nbsp;</span> {tr('Out of stock')}</p>
    </div>
  );
}

function Actions({ rows, all, items, warehouses, isLow, fmt, unit, part }: Props) {
  const need = rows.filter(isLow).sort((a, b) => a.available - b.available);
  const name = (id: string) => items.find((x) => x.id === id)?.name ?? id;
  const whName = (id: string) => warehouses.find((w) => w.id === id)?.name ?? id;
  return (
    <ul className="sr-actions" {...part('actions-list')}>
      {need.map((r) => {
        const it = items.find((x) => x.id === r.itemId);
        const elsewhere = all.filter((x) => x.itemId === r.itemId && x.warehouseId !== r.warehouseId && x.available > (it?.reorderLevel ?? 0)).sort((a, b) => b.available - a.available)[0];
        return (
          <li key={`${r.itemId}:${r.warehouseId}`} className={r.available <= 0 ? 'out' : 'low'}>
            <div className="sr-act-what">
              <strong>{name(r.itemId)}</strong>
              <span>{trf('{available} {unit} left in {warehouse}; reorder level {level}.', { available: fmt(r.available), unit: unit(r.itemId), warehouse: whName(r.warehouseId), level: fmt(it?.reorderLevel ?? 0) })}</span>
            </div>
            <div className="sr-act-do">
              {elsewhere ? <Link className="pk-act" to="/inventory/transfers/new">{trf('Move from {warehouse} ({n} there)', { warehouse: whName(elsewhere.warehouseId), n: fmt(elsewhere.available) })}</Link> : null}
              <Link className="pk-act pk-act-main" to="/purchasing/orders/new">{tr('Order more')}</Link>
            </div>
          </li>
        );
      })}
      {need.length === 0 && <li className="pk-empty">{tr('Nothing is below its reorder level.')}</li>}
    </ul>
  );
}

function PaperReport({ rows, items, warehouses, isLow, fmt, unit, filters, filterText, part }: Props) {
  const name = (id: string) => items.find((x) => x.id === id);
  const whName = (id: string) => warehouses.find((w) => w.id === id)?.name ?? id;
  const sum = (k: 'onHand' | 'reserved' | 'available') => rows.reduce((s, r) => s + r[k], 0);
  return (
    <section className="page pk">
      <div className="no-print">{filters}</div>
      <article className="sr-paper" {...part('paper')}>
        <header className="sr-paper-head" {...part('title')}>
          <div><p className="pk-kind">{tr('Report')}</p><h1>{tr('Stock on hand')}</h1></div>
          <div className="sr-paper-meta"><span>{new Date().toLocaleString(document.documentElement.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { dateStyle: 'long', timeStyle: 'short' })}</span><span>{filterText}</span></div>
        </header>
        <dl className="sr-paper-totals">
          <div><dt>{tr('Lines')}</dt><dd>{rows.length}</dd></div>
          <div><dt>{tr('On hand')}</dt><dd>{fmt(sum('onHand'))}</dd></div>
          <div><dt>{tr('Reserved')}</dt><dd>{fmt(sum('reserved'))}</dd></div>
          <div><dt>{tr('Available')}</dt><dd>{fmt(sum('available'))}</dd></div>
        </dl>
        <table className="pk-table">
          <thead><tr><th scope="col">{tr('Item')}</th><th scope="col">{tr('Warehouse')}</th><th scope="col" className="pk-num">{tr('On hand')}</th><th scope="col" className="pk-num">{tr('Reserved')}</th><th scope="col" className="pk-num">{tr('Available')}</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.itemId}:${r.warehouseId}`}>
                <td>{name(r.itemId)?.name} <span className="pk-muted">{name(r.itemId)?.sku}</span></td>
                <td>{whName(r.warehouseId)}</td>
                <td className="pk-num">{fmt(r.onHand)} {unit(r.itemId)}</td>
                <td className="pk-num">{fmt(r.reserved)}</td>
                <td className="pk-num"><strong>{fmt(r.available)}</strong>{isLow(r) ? ' *' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="pk-muted">{tr('* At or below the reorder level.')}</p>
      </article>
      <div className="sd-acts no-print" {...part('print')}><button type="button" className="pk-act pk-act-main" onClick={() => window.print()}>{tr('Print')}</button></div>
    </section>
  );
}
