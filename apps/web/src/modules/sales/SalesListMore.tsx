import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SalesOrder, SOStatus } from '../../lib/demoTrade';
import { formatDateTime } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { Link, navigate } from '../../lib/router';
import { Pill } from '../trade/common';
import { ORDER, STATUS, fpart, money } from './SalesNew';

// The list page (shown on Sales orders), versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same orders,
// search and view as A–C (SalesOrdersNew in SalesNew.tsx passes them in); only the layout differs.
//   D  Board: a column per status, each order a small card (open it with a click).
//   E  Dense grid: compact rows, a filter box on every column, sort by any column, a totals line.
//   F  Feed by day: today, yesterday, this week, earlier; each order one sentence.

type Org = Parameters<typeof formatDateTime>[1];
type Props = {
  version: 'D' | 'E' | 'F';
  rows: SalesOrder[];
  all: SalesOrder[];
  customerName: (id: string) => string;
  warehouseName: (id: string) => string;
  itemName: (id: string) => string;
  org: Org;
  actionBar: ReactNode;
  views: ReactNode;
  more: (() => void) | null;
  /** D: move a card to another status (only the moves the order page allows; the page explains the rest). */
  move?: (o: SalesOrder, to: SOStatus) => void;
  moveMsg?: { ok: boolean; text: string } | null;
};

const open = (o: SalesOrder) => navigate(`/sales/orders/${o.id}`);
const showMore = (more: (() => void) | null) => (more ? <p className="pk-count"><button type="button" className="pk-more" onClick={more}>{tr('Show more')}</button></p> : null);

export function SalesListMore(p: Props) {
  return (
    <section className="page pk pk-wide">
      <div className="pk-head">{p.version === 'D' ? <h1>{tr('Sales orders')}</h1> : p.views}<h1 className="pk-visually-hidden">{tr('Sales orders')}</h1></div>
      {p.actionBar}
      {p.version === 'D' ? <Board {...p} /> : p.version === 'E' ? <Grid {...p} /> : <Feed {...p} />}
      {showMore(p.more)}
    </section>
  );
}

function Board({ rows, customerName, org, move, moveMsg }: Props) {
  const [over, setOver] = useState<SOStatus | null>(null);
  const [ask, setAsk] = useState<SalesOrder | null>(null);
  // A shaded edge while more columns are off screen (the scrollbar alone was easy to miss).
  const boardRef = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const check = () => { const b = boardRef.current; if (b) setMore(Math.abs(b.scrollLeft) + b.clientWidth < b.scrollWidth - 4); };
  useEffect(() => { check(); window.addEventListener('resize', check); return () => window.removeEventListener('resize', check); });
  const drop = (o: SalesOrder | undefined, to: SOStatus) => { setOver(null); if (!o || !move) return; if (to === 'cancelled' && o.status === 'open') setAsk(o); else move(o, to); };
  return (
    <>
      {moveMsg ? <p className={moveMsg.ok ? 'notice' : 'error notice'} role="status">{moveMsg.text}</p> : null}
      {ask ? (
        <div className="notice sl-ask" role="alertdialog" aria-label={tr('Cancel this order?')}>
          <span>{trf('Cancel {n}?', { n: ask.number })}</span>
          <button type="button" className="pk-act pk-act-main" onClick={() => { move?.(ask, 'cancelled'); setAsk(null); }}>{tr('Yes, cancel it')}</button>
          <button type="button" className="pk-act" onClick={() => setAsk(null)}>{tr('No')}</button>
        </div>
      ) : null}
      <div className={more ? 'sl-board-wrap more' : 'sl-board-wrap'}>
      <div className="sl-board" ref={boardRef} onScroll={check} {...fpart('list', 'board')}>
        {ORDER.map((s) => {
          const group = rows.filter((o) => o.status === s);
          return (
            <section key={s} className={over === s ? 'sl-col sl-over' : 'sl-col'} aria-label={tr(STATUS[s])}
              onDragOver={(e) => { if (move) { e.preventDefault(); setOver(s); } }} onDragLeave={() => setOver((x) => (x === s ? null : x))}
              onDrop={(e) => { e.preventDefault(); drop(rows.find((o) => o.id === e.dataTransfer.getData('text/plain')), s); }}>
              <h2 className="sl-col-h">{tr(STATUS[s])} <span className="pk-group-n">{group.length}</span></h2>
              {group.map((o) => (
                <div key={o.id} className="sl-card-wrap" draggable={!!move} onDragStart={(e) => { e.dataTransfer.setData('text/plain', o.id); e.dataTransfer.effectAllowed = 'move'; }}>
                  <button type="button" className="sl-card" onClick={() => open(o)}>
                    <span className="sl-card-top"><code>{o.number}</code><strong>{money(o.totalMinor, o.currency)}</strong></span>
                    <span className="sl-card-who">{customerName(o.customerId)}</span>
                    <span className="sl-card-when">{formatDateTime(o.createdAt, org)} · {trf('{n} lines', { n: o.lines.length })}</span>
                  </button>
                  {move && o.status === 'open' ? (
                    <select className="sl-move" value="" aria-label={trf('Move {n} to', { n: o.number })} onChange={(e) => drop(o, e.target.value as SOStatus)}>
                      <option value="">{tr('Move to…')}</option>
                      {ORDER.filter((x) => x !== s).map((x) => <option key={x} value={x}>{tr(STATUS[x])}</option>)}
                    </select>
                  ) : null}
                </div>
              ))}
              {group.length === 0 ? <p className="sl-none">{tr('None')}</p> : null}
            </section>
          );
        })}
      </div>
      </div>
    </>
  );
}

type Col = 'number' | 'customer' | 'warehouse' | 'status' | 'total' | 'date';
function Grid({ rows, customerName, warehouseName, org }: Props) {
  const [f, setF] = useState<Partial<Record<Col, string>>>({});
  const [sort, setSort] = useState<{ col: Col; asc: boolean }>({ col: 'date', asc: false });
  const text = (o: SalesOrder, c: Col): string =>
    c === 'number' ? o.number : c === 'customer' ? customerName(o.customerId) : c === 'warehouse' ? warehouseName(o.warehouseId)
      : c === 'status' ? tr(STATUS[o.status]) : c === 'total' ? money(o.totalMinor, o.currency) : formatDateTime(o.createdAt, org);
  const shown = useMemo(() => {
    const list = rows.filter((o) => (Object.entries(f) as [Col, string][]).every(([c, v]) => !v || text(o, c).toLocaleLowerCase().includes(v.toLocaleLowerCase())));
    const key = (o: SalesOrder) => (sort.col === 'total' ? o.totalMinor : sort.col === 'date' ? o.createdAt : text(o, sort.col));
    return [...list].sort((a, b) => { const x = key(a); const y = key(b); const c = x < y ? -1 : x > y ? 1 : 0; return sort.asc ? c : -c; });
    // biome-ignore lint/correctness/useExhaustiveDependencies: text() reads the props listed
  }, [rows, f, sort, customerName, warehouseName]);
  const cols: { c: Col; label: string; num?: boolean }[] = [
    { c: 'number', label: 'Order' }, { c: 'customer', label: 'Customer' }, { c: 'warehouse', label: 'Ships from' },
    { c: 'status', label: 'Status' }, { c: 'total', label: 'Total', num: true }, { c: 'date', label: 'Ordered' },
  ];
  const totals = new Map<string, number>();
  for (const o of shown) totals.set(o.currency, (totals.get(o.currency) ?? 0) + o.totalMinor);
  return (
    <div className="pk-table-wrap sl-grid" {...fpart('list', 'grid')}>
      <table className="pk-table sl-dense">
        <thead>
          <tr>
            {cols.map((x) => (
              <th key={x.c} scope="col" className={x.num ? 'pk-num' : undefined} aria-sort={sort.col === x.c ? (sort.asc ? 'ascending' : 'descending') : undefined}>
                <button type="button" className="sl-sort" onClick={() => setSort((s) => ({ col: x.c, asc: s.col === x.c ? !s.asc : true }))}>
                  {tr(x.label)} <span aria-hidden="true">{sort.col === x.c ? (sort.asc ? '▲' : '▼') : ''}</span>
                </button>
              </th>
            ))}
          </tr>
          <tr className="sl-filters" {...fpart('list', 'grid.filters')}>
            {cols.map((x) => (
              <th key={x.c} scope="col"><input aria-label={trf('Filter {column}', { column: tr(x.label) })} value={f[x.c] ?? ''} onChange={(e) => setF((v) => ({ ...v, [x.c]: e.target.value }))} /></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((o) => (
            <tr key={o.id} tabIndex={0} onClick={() => open(o)} onKeyDown={(e) => e.key === 'Enter' && open(o)}>
              <td><Link to={`/sales/orders/${o.id}`} onClick={(e) => e.stopPropagation()}><code>{o.number}</code></Link></td>
              <td>{customerName(o.customerId)}</td>
              <td>{warehouseName(o.warehouseId)}</td>
              <td><Pill status={o.status} label={tr(STATUS[o.status])} /></td>
              <td className="pk-num">{money(o.totalMinor, o.currency)}</td>
              <td className="nowrap">{formatDateTime(o.createdAt, org)}</td>
            </tr>
          ))}
          {shown.length === 0 && <tr><td colSpan={6} className="pk-empty">{tr('No orders in this view.')}</td></tr>}
        </tbody>
        <tfoot {...fpart('list', 'grid.totals')}>
          <tr><th scope="row" colSpan={4}>{trf('{n} orders', { n: shown.length })}</th><td className="pk-num">{[...totals].map(([c, v]) => <div key={c}><strong>{money(v, c)}</strong></div>)}</td><td /></tr>
        </tfoot>
      </table>
    </div>
  );
}

function Feed({ rows, customerName, warehouseName, org }: Props) {
  const day = (iso: string) => {
    const d = new Date(iso);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const t = d.getTime();
    return t >= start ? 'Today' : t >= start - 864e5 ? 'Yesterday' : t >= start - 6 * 864e5 ? 'This week' : 'Earlier';
  };
  const groups = ['Today', 'Yesterday', 'This week', 'Earlier'].map((g) => ({ g, list: [...rows].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).filter((o) => day(o.createdAt) === g) }));
  const verb: Record<SOStatus, string> = {
    open: '{customer} ordered {amount}, {n} lines, from {warehouse}.',
    stock_requested: '{customer} ordered {amount}; the stock waits for approval.',
    approved: '{customer} ordered {amount}; approved, ready to ship from {warehouse}.',
    delivered: '{customer} received {amount}.',
    cancelled: '{customer}’s order of {amount} was cancelled.',
  };
  return (
    <div className="sl-feed" {...fpart('list', 'feed')}>
      {groups.filter((x) => x.list.length).map((x) => (
        <section key={x.g}>
          <h2 className="pk-h2">{tr(x.g)}</h2>
          <ul className="sl-feed-list">
            {x.list.map((o) => (
              <li key={o.id}>
                <Pill status={o.status} label={tr(STATUS[o.status])} />
                <Link to={`/sales/orders/${o.id}`} className="sl-feed-line">
                  {trf(verb[o.status], { customer: customerName(o.customerId), amount: money(o.totalMinor, o.currency), n: o.lines.length, warehouse: warehouseName(o.warehouseId) })}
                </Link>
                <span className="sl-feed-meta"><code>{o.number}</code> · {formatDateTime(o.createdAt, org)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {rows.length === 0 && <p className="pk-empty">{tr('No orders in this view.')}</p>}
    </div>
  );
}
