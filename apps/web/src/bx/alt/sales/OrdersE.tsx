import { useMemo, useState } from 'react';
import type { Order, Status } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs, StatusBadge } from '../../ui';
import { type AltProps, useW } from '../kit';
import { ACTIVE, chev, custName, daysSince, downloadCsv, isActive, Lnk, Note, ORDER_FLOW, useOrderAct, WAITS_FOR, warehouseOf, withVat } from './shared';
import { SW } from './words';
import { WO } from './wordsOrders';

// Sales orders, version E: a saved search (after NetSuite's saved searches: behaviour only). The title is the search you are
// looking at; its criteria are written out in plain words and can be changed; a summary by status sits on top of the results;
// "highlighting" marks the rows that need someone (a dark edge, a bold row, an icon and the words "Needs: ..."); results come
// 15 a page. Every results column sorts; the list opens newest first (Ben, 2 Dec 2026).
type Saved = 'needs' | 'month' | 'all' | 'big' | 'cancelled';
const SAVED: Saved[] = ['needs', 'month', 'all', 'big', 'cancelled'];
const SAVED_KEY: Record<Saved, keyof typeof SW> = { needs: 'ssNeeds', month: 'ssMonth', all: 'ssAll', big: 'ssBig', cancelled: 'ssCancelled' };
const BIG = 5_000_000;
type Col = 'number' | 'date' | 'customer' | 'status' | 'wait' | 'total';
const PAGE = 15;

export function OrdersE({ d, go, reload }: AltProps) {
  const { t, ar } = useW(SW);
  const w = useW(WO).t;
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [saved, setSaved] = useState<Saved>('needs');
  const [statuses, setStatuses] = useState<Status[]>(ACTIVE);
  const [cust, setCust] = useState('');
  const [min, setMin] = useState('');
  const [edit, setEdit] = useState(false);
  const [mark, setMark] = useState(true);
  const [sort, setSort] = useState<{ col: Col; asc: boolean }>({ col: 'date', asc: false });
  const [page, setPage] = useState(0);
  const pick = (s: Saved) => {
    setSaved(s); setPage(0); setCust(''); setMin('');
    setStatuses(s === 'needs' ? ACTIVE : s === 'cancelled' ? ['cancelled'] : ORDER_FLOW.filter((x) => x !== 'cancelled'));
  };
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const minMinor = (Number(min.replace(/\D/g, '')) || 0) * 100;

  const rows = useMemo(() => {
    const list = d.orders.filter((o) => statuses.includes(o.status) && (!cust || o.customerId === cust) && withVat(o) >= minMinor
      && (saved !== 'month' || o.createdAt >= monthStart) && (saved !== 'big' || withVat(o) >= BIG));
    const key = (o: Order): string | number => (sort.col === 'number' ? o.number : sort.col === 'customer' ? custName(d, o.customerId) : sort.col === 'total' ? withVat(o)
      : sort.col === 'status' ? ORDER_FLOW.indexOf(o.status) : sort.col === 'wait' ? (isActive(o) ? daysSince(o.createdAt) : -1) : o.createdAt);
    return [...list].sort((a, b) => {
      const x = key(a); const y = key(b);
      const c = typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y) : x < y ? -1 : x > y ? 1 : 0;
      return (c || b.createdAt.localeCompare(a.createdAt) * (sort.asc ? -1 : 1)) * (sort.asc ? 1 : -1);
    });
  }, [d, statuses, cust, minMinor, saved, monthStart, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const at = Math.min(page, pages - 1);
  const shown = rows.slice(at * PAGE, at * PAGE + PAGE);
  const total = rows.reduce((s, o) => s + withVat(o), 0);
  const c = chev(ar);

  // A column title that sorts: a real button, aria-sort on the cell, and a ▲ / ▼ mark on the sorted one.
  const head = (col: Col, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.col === col ? (sort.asc ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="bx-th-btn xsl-o-th" onClick={() => { setPage(0); setSort({ col, asc: sort.col === col ? !sort.asc : col === 'number' || col === 'customer' || col === 'status' }); }}>
        {label}<span aria-hidden="true" className="xsl-o-arrow">{sort.col === col ? (sort.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );
  const criteria = [
    t('critStatus', { list: statuses.map((s) => t(`st_${s}` as keyof typeof SW)).join(t('orWord')) }),
    ...(saved === 'month' ? [t('critMonth')] : []),
    ...(saved === 'big' ? [t('critBig', { amount: whole(BIG) })] : []),
    ...(cust ? [t('critCustomer', { name: custName(d, cust) })] : []),
    ...(minMinor ? [t('critMin', { amount: whole(minMinor) })] : []),
  ];
  const csv = () => downloadCsv('sales-orders.csv', [[t('number'), t('orderDate'), t('customer'), t('warehouse'), t('status'), t('needs'), t('totalWithVat')],
    ...rows.map((o) => [o.number, o.createdAt.slice(0, 10), custName(d, o.customerId), warehouseOf(d, o.warehouseId), t(`st_${o.status}` as keyof typeof SW), isActive(o) ? t(WAITS_FOR[o.status]) : '', (withVat(o) / 100).toFixed(2)])]);

  return (
    <div className="bx-page bx-wide xsl-o-page xsl-o-ss">
      <header data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xsl-o-title">
          <p className="bx-kicker">{t('savedSearch')} · {t('salesOrders')}</p>
          <label className="xsl-o-ss-pick">
            <span className="bx-sr">{t('savedSearch')}</span>
            <select value={saved} onChange={(e) => pick(e.target.value as Saved)}>
              {SAVED.map((s) => <option key={s} value={s}>{t(SAVED_KEY[s])}</option>)}
            </select>
            <Icon name="chevDown" size={18} />
          </label>
        </div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxorders.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" aria-expanded={edit} onClick={() => setEdit(!edit)}><Icon name="filter" size={16} />{t('editCriteria')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={mark} onClick={() => setMark(!mark)}><Icon name="alert" size={16} />{mark ? t('highlightOn') : t('highlightOff')}</button>
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('exportCsv')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      </div>
      <section className="xsl-o-crit" data-part="bxorders.filters" aria-label={t('criteria')}>
        <p><b>{t('criteria')}:</b> {criteria.join(' · ')}</p>
        {edit ? (
          <div className="xsl-o-crit-edit">
            <fieldset className="xsl-o-checks">
              <legend>{t('status')}</legend>
              {ORDER_FLOW.map((s) => (
                <label key={s}><input type="checkbox" checked={statuses.includes(s)} onChange={() => { setPage(0); setStatuses(statuses.includes(s) ? statuses.filter((x) => x !== s) : [...statuses, s]); }} />{t(`st_${s}` as keyof typeof SW)}</label>
              ))}
            </fieldset>
            <label className="bx-f"><span>{t('customer')}</span><select value={cust} onChange={(e) => { setPage(0); setCust(e.target.value); }}><option value="">{t('allCustomers')}</option>{d.customers.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
            <label className="bx-f"><span>{t('minTotal')}</span><input inputMode="numeric" maxLength={9} value={min} onChange={(e) => { setPage(0); setMin(e.target.value.replace(/\D/g, '')); }} placeholder="0" /></label>
          </div>
        ) : null}
      </section>
      <Note msg={acts.msg} />
      <section className="bx-panel bx-tablewrap xsl-o-summary" data-part="bxorders.views" aria-label={t('summary')}>
        <table className="bx-table">
          <caption className="xsl-o-cap">{t('summaryByStatus')}</caption>
          <thead><tr><th scope="col">{t('status')}</th><th scope="col">{t('needs')}</th><th scope="col" className="bx-num">{t('count')}</th><th scope="col" className="bx-num">{t('totalWithVat')}</th><th scope="col" className="bx-num">{t('oldest')}</th></tr></thead>
          <tbody>
            {ORDER_FLOW.filter((s) => rows.some((o) => o.status === s)).map((s) => {
              const list = rows.filter((o) => o.status === s);
              const old = ACTIVE.includes(s) ? Math.max(...list.map((o) => daysSince(o.createdAt))) : null;
              return (
                <tr key={s} className={ACTIVE.includes(s) && mark ? 'xsl-o-hl' : undefined}>
                  <td><StatusBadge s={s} strong={ACTIVE.includes(s)} /></td>
                  <td>{ACTIVE.includes(s) ? t(WAITS_FOR[s]) : <span className="bx-muted">{t('needNobody')}</span>}</td>
                  <td className="bx-num">{list.length}</td>
                  <td className="bx-num">{whole(list.reduce((n, o) => n + withVat(o), 0))}</td>
                  <td className="bx-num">{old === null ? '—' : t('daysN', { n: old })}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot><tr><td colSpan={2}>{t('allResults')}</td><td className="bx-num">{rows.length}</td><td className="bx-num">{whole(total)}</td><td /></tr></tfoot>
        </table>
      </section>
      <section className="bx-panel" data-part="bxorders.table" aria-label={t('results')}>
        <div className="bx-tablewrap">
          <table className="bx-table bx-table-rows xsl-o-results">
            <thead>
              <tr>
                {head('number', t('number'))}{head('date', t('orderDate'))}{head('customer', w('customerWh'))}{head('status', w('statusNeeds'))}
                {head('wait', w('waitCol'), true)}{head('total', t('totalWithVat'), true)}<th scope="col"><span className="bx-sr">{t('actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((o) => {
                const live = isActive(o);
                const hl = mark && live;
                const act = acts.primary(o);
                const age = daysSince(o.createdAt);
                return (
                  <tr key={o.id} className={hl ? `xsl-o-hl xsl-o-hl-${o.status}` : live ? undefined : 'xsl-o-done'} onClick={() => go(`/bx/sales/orders/${o.id}`)}>
                    <td className="xsl-o-nowrap"><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk></td>
                    <td className="xsl-o-nowrap">{f.date(o.createdAt)}</td>
                    <td>{custName(d, o.customerId)}<span className="xsl-o-sub">{warehouseOf(d, o.warehouseId)}</span></td>
                    <td>
                      <StatusBadge s={o.status} strong={hl} />
                      {live ? <span className="xsl-o-needs">{hl ? <Icon name="alert" size={14} /> : null}{t(WAITS_FOR[o.status])}</span> : null}
                    </td>
                    <td className="bx-num">{live ? <span className={age >= 3 ? 'xsl-o-slow' : undefined}>{age >= 3 ? <Icon name="clock" size={14} /> : null}{t('daysN', { n: age })}</span> : <span className="bx-muted">—</span>}</td>
                    <td className="bx-num">{money(withVat(o))}</td>
                    <td className="xsl-o-actcell" onClick={(e) => e.stopPropagation()}>{act && live ? <button type="button" className="bx-btn xsl-o-rowbtn" onClick={act.doIt}><Icon name={act.icon} size={14} />{act.label}</button> : null}</td>
                  </tr>
                );
              })}
            </tbody>
            {rows.length ? <tfoot><tr><td colSpan={5}>{t('rangeOf', { a: at * PAGE + 1, b: Math.min(rows.length, at * PAGE + PAGE), n: rows.length })}</td><td className="bx-num">{money(shown.reduce((s, o) => s + withVat(o), 0))}</td><td /></tr></tfoot> : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
        <nav className="xsl-o-pager" aria-label={t('pages')}>
          <span className="bx-muted bx-small">{w('sortHint')}</span>
          <span className="xsl-o-gap" />
          <span className="bx-muted bx-small">{t('ofN', { a: at + 1, n: pages })}</span>
          <button type="button" className="bx-icon-btn" disabled={at === 0} onClick={() => setPage(at - 1)} aria-label={t('prevPage')}><Icon name={c.start} size={16} /></button>
          <button type="button" className="bx-icon-btn" disabled={at >= pages - 1} onClick={() => setPage(at + 1)} aria-label={t('nextPage')}><Icon name={c.end} size={16} /></button>
        </nav>
      </section>
    </div>
  );
}
