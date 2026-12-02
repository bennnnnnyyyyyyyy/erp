import { Fragment, useState } from 'react';
import { itemOf, type Order } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { NEED, NEXT, sellerOf, STAGE, STAGE_SHORT, stageIndex, useO2, type W, waitDays, O2Th } from './o2shared';
import { CancelOrder, custName, downloadCsv, isActive, Lnk, Note, useOrderAct, useSort, warehouseOf, withVat } from './shared';

// Sales orders, version H: a calm table (Ben's pick B pushed further; critique P2 "no sort, no total, 7 orders a screen"). One
// dense table, every column sorts (newest first to start), the rows that need someone are tinted with a dot and the stage in bold;
// one quiet line on top counts them, and each count is a filter. A row opens in place to show its lines, the next step in words,
// and its real buttons; a total row adds up what is shown, before and with VAT.
type Show = 'all' | 'need' | 'delivered' | 'cancelled';
type Col = 'number' | 'date' | 'customer' | 'branch' | 'seller' | 'stage' | 'lines' | 'net' | 'total';

export function OrdersH({ d, go, reload }: AltProps) {
  const { t, ar } = useO2();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [show, setShow] = useState<Show>('all');
  const [stage, setStage] = useState<Order['status'] | null>(null);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const srt = useSort<Col>('date');
  const s = q.trim().toLowerCase();
  const found = d.orders.filter((o) => !s || o.number.toLowerCase().includes(s) || custName(d, o.customerId).toLowerCase().includes(s));
  const list = found.filter((o) => (stage ? o.status === stage : show === 'all' || (show === 'need' ? isActive(o) : o.status === show)));
  const rows = srt.by(list, (o, k) => (k === 'number' ? o.number : k === 'customer' ? custName(d, o.customerId) : k === 'branch' ? warehouseOf(d, o.warehouseId)
    : k === 'seller' ? sellerOf(o, ar) : k === 'stage' ? stageIndex(o.status) : k === 'lines' ? o.lines.length : k === 'net' ? o.totalMinor : k === 'total' ? withVat(o) : o.createdAt));
  const net = rows.reduce((n, o) => n + o.totalMinor, 0);
  const total = rows.reduce((n, o) => n + withVat(o), 0);
  const need = found.filter(isActive);
  const pickShow = (x: Show) => { setShow(x); setStage(null); };
  const th = (col: Col, label: W, num = false, text = false) => <O2Th col={col} s={srt.s} press={srt.press} label={t(label)} num={num} text={text} />;
  /** A branch's short name for the table ("Main warehouse, Cairo" -> "Main warehouse"); the full name stays in the title. */
  const shortWh = (name: string) => name.split(/[,،]/)[0]?.trim() || name;
  // Customer and branch share one column (branch as a small second line, as in G); both still sort, each by its own button.
  const sortBtn = (col: Col, label: W) => {
    const on = srt.s.k === col;
    return (
      <button type="button" className="xs-o2-sortbtn" onClick={() => srt.press(col, true)} aria-label={t('sortByCol', { col: t(label) })} aria-pressed={on}>
        {t(label)}<span aria-hidden="true" className={on ? 'xs-o2-sortmark on' : 'xs-o2-sortmark'}>{on ? (srt.s.asc ? '▲' : '▼') : '↕'}</span>
      </button>
    );
  };
  const custOn = srt.s.k === 'customer' || srt.s.k === 'branch';
  const custTh = (
    <th scope="col" aria-sort={custOn ? (srt.s.asc ? 'ascending' : 'descending') : 'none'}>
      <span className="xs-o2-twosort">{sortBtn('customer', 'colCustomer')}<span aria-hidden="true">·</span>{sortBtn('branch', 'colBranch')}</span>
    </th>
  );
  const csv = () => downloadCsv('sales-orders.csv', [[t('colNumber'), t('colDate'), t('colCustomer'), t('colBranch'), t('colSeller'), t('colStage'), t('colLines'), t('beforeVat'), t('totalVat')],
    ...rows.map((o) => [o.number, o.createdAt.slice(0, 10), custName(d, o.customerId), warehouseOf(d, o.warehouseId), sellerOf(o, ar), t(STAGE[o.status]), o.lines.length, (o.totalMinor / 100).toFixed(2), (withVat(o) / 100).toFixed(2)])]);

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-h">
      <header className="xs-o2-head" data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xs-o2-titlerow">
          <h1 className="bx-h1">{t('salesOrders')}</h1>
          <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorders.actions">
            <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('exportCsv')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
          </div>
        </div>
      </header>

      <div className="xs-o2-h-bar" data-part="bxorders.filters">
        <p className="xs-o2-h-needline" data-part="bxorders.views">
          <span className="xs-o2-dot" aria-hidden="true" /><b>{t('needSomeone')}: {need.length}</b>
          {NEED.map((st) => (
            <button key={st} type="button" className={`xs-o2-linkbtn xs-o2-st-${st}`} aria-pressed={stage === st} onClick={() => setStage(stage === st ? null : st)}>
              {t(STAGE[st])}: {need.filter((o) => o.status === st).length}
            </button>
          ))}
        </p>
        <div className="bx-seg" role="group" aria-label={t('showWord')}>
          {(['all', 'need', 'delivered', 'cancelled'] as Show[]).map((x) => (
            <button key={x} type="button" aria-pressed={!stage && show === x} onClick={() => pickShow(x)}>{t(x === 'all' ? 'segAll' : x === 'need' ? 'segNeed' : x === 'delivered' ? 'stDelivered' : 'stCancelled')}</button>
          ))}
        </div>
        <label className="bx-search bx-search-in">
          <Icon name="search" size={16} />
          <input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchOrders')} aria-label={t('searchOrders')} />
        </label>
      </div>

      <Note msg={acts.msg} />

      <section className="bx-panel" data-part="bxorders.table" aria-label={t('salesOrders')}>
        <div className="bx-tablewrap">
          <table className="bx-table xs-o2-calm">
            <thead>
              <tr>
                <th scope="col"><span className="bx-sr">{t('openRow')}</span></th>
                {th('number', 'colNumber', false, true)}{th('date', 'colDate')}{custTh}
                {th('seller', 'colSeller', false, true)}{th('stage', 'colStage')}{th('lines', 'colLines', true)}{th('net', 'colNet', true)}{th('total', 'colTotal', true)}
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const live = isActive(o);
                const on = openId === o.id;
                const a = acts.primary(o);
                return (
                  <Fragment key={o.id}>
                    <tr className={live ? `xs-o2-calm-need xs-o2-st-${o.status}` : undefined}>
                      <td>
                        <button type="button" className="bx-icon-btn xs-o2-calm-open" aria-expanded={on} aria-label={t('openRowN', { n: o.number })} onClick={() => setOpenId(on ? null : o.id)}>
                          <Icon name="chevDown" size={14} className={on ? undefined : 'bx-rot-start'} />
                        </button>
                      </td>
                      <td className="xs-o2-nowrap"><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk></td>
                      <td className="xs-o2-nowrap">{f.short(o.createdAt)}</td>
                      <td>{custName(d, o.customerId)}<span className="xs-o2-sub" title={warehouseOf(d, o.warehouseId)}>{shortWh(warehouseOf(d, o.warehouseId))}</span></td>
                      <td className="bx-muted">{sellerOf(o, ar)}</td>
                      <td title={t(STAGE[o.status])}>{live ? <span className="xs-o2-h-st"><span className="xs-o2-dot" aria-hidden="true" /><b>{t(STAGE_SHORT[o.status])}</b></span> : <span className="bx-muted">{t(STAGE_SHORT[o.status])}</span>}</td>
                      <td className="bx-num">{o.lines.length}</td>
                      <td className="bx-num">{money(o.totalMinor)}</td>
                      <td className="bx-num">{money(withVat(o))}</td>
                    </tr>
                    {on ? (
                      <tr className="xs-o2-calm-inner">
                        <td />
                        <td colSpan={8}>
                          <div className="xs-o2-h-detail">
                            <ul className="xs-o2-h-lines">
                              {o.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{ar ? itemOf(d, l.itemId)?.nameAr : itemOf(d, l.itemId)?.name}</span><span className="bx-num">{l.qty} × {money(l.unitPriceMinor)}</span><span className="bx-num">{money(l.qty * l.unitPriceMinor)}</span></li>)}
                            </ul>
                            <div className="xs-o2-h-next">
                              <p><b>{t('nextWord')}:</b> {t(NEXT[o.status])}{live ? ` ${t('waitedN', { n: waitDays(o) })}` : ''}</p>
                              {o.past && live ? <p className="bx-muted bx-small">{t('readOnly')}</p> : null}
                              <div className="xs-o2-h-btns">
                                {a ? <button type="button" className="bx-btn bx-btn-primary" onClick={a.doIt}><Icon name={a.icon} size={16} />{a.label}</button> : null}
                                <CancelOrder o={o} onCancel={acts.cancel} />
                                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/orders/${o.id}`)}>{t('openFull')}</button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot><tr><td /><td colSpan={6}>{t('shownN', { n: rows.length })}</td><td className="bx-num">{money(net)}</td><td className="bx-num">{money(total)}</td></tr></tfoot>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noOrders')}</p> : null}
        <p className="bx-muted bx-small xs-o2-foot">{t('sortTip')} {t('tintTip')}</p>
      </section>
    </div>
  );
}
