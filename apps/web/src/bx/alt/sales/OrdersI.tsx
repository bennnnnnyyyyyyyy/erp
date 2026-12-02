import { useState } from 'react';
import { CUSTOMER_FACTS, type Order, type Status } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { ALL_STAGES, NEED, sellerOf, STAGE, STAGE_ICON, STAGE_SHORT, stageIndex, useO2, type W, WHO, O2Th } from './o2shared';
import { custName, isActive, Lnk, Note, useOrderAct, useSort, warehouseOf, withVat } from './shared';

// Sales orders, version I: by branch and salesperson (Ben's pick B pushed further; critique persona "a company with several
// branches cannot split orders by branch"). A branch switch on top; a grid of stage by branch (or by salesperson) where every cell
// is a count you press to list those orders, with a total row and a total column; the columns that need someone come first and
// stand out; one sentence says where the work sits. Under it, the chosen orders, every column sorts (newest first), each with its
// next action. Works for any number of warehouses.
type By = 'branch' | 'seller';
type GCol = 'group' | 'need' | Status | 'amount';
type LCol = 'number' | 'date' | 'customer' | 'group' | 'stage' | 'total';
const NO_SELLER = '—';

export function OrdersI({ d, go, reload }: AltProps) {
  const { t, ar } = useO2();
  const f = useFmt();
  const acts = useOrderAct(go, reload);
  const [wh, setWh] = useState('');
  const [by, setBy] = useState<By>('branch');
  const [cell, setCell] = useState<{ g: string | null; st: Status | 'need' | null }>({ g: null, st: 'need' });
  const gsrt = useSort<GCol>('need');
  const lsrt = useSort<LCol>('date');
  const scope = d.orders.filter((o) => !wh || o.warehouseId === wh);
  const groupOf = (o: Order) => (by === 'branch' ? o.warehouseId : CUSTOMER_FACTS[o.customerId]?.salesperson ?? NO_SELLER);
  const groupName = (g: string) => (by === 'branch' ? warehouseOf(d, g) : g === NO_SELLER ? t('noSeller') : sellerOf(scope.find((o) => groupOf(o) === g)!, ar));
  const keys = by === 'branch' ? d.warehouses.map((w) => w.id).filter((id) => !wh || id === wh) : [...new Set(scope.map(groupOf))];
  const grid = keys.map((g) => {
    const list = scope.filter((o) => groupOf(o) === g);
    const n = (st: Status) => list.filter((o) => o.status === st).length;
    return { g, name: groupName(g), list, need: list.filter(isActive).length, n, amount: list.reduce((s, o) => s + withVat(o), 0) };
  });
  const gridRows = gsrt.by(grid, (r, k) => (k === 'group' ? r.name : k === 'need' ? r.need : k === 'amount' ? r.amount : r.n(k)));
  const match = (o: Order) => (cell.g === null || groupOf(o) === cell.g) && (cell.st === null || (cell.st === 'need' ? isActive(o) : o.status === cell.st));
  const rows = lsrt.by(scope.filter(match), (o, k) => (k === 'number' ? o.number : k === 'customer' ? custName(d, o.customerId) : k === 'group' ? groupName(groupOf(o))
    : k === 'stage' ? stageIndex(o.status) : k === 'total' ? withVat(o) : o.createdAt));
  const press = (g: string | null, st: Status | 'need' | null) => setCell(cell.g === g && cell.st === st ? { g: null, st: null } : { g, st });
  const on = (g: string | null, st: Status | 'need' | null) => cell.g === g && cell.st === st;
  const needAll = scope.filter(isActive).length;
  const top = [...grid].sort((a, b) => b.need - a.need)[0];
  const biggest = [...grid].sort((a, b) => b.list.length - a.list.length)[0];
  const say = !scope.length ? t('iNone') : needAll && top
    ? t('iSayNeed', { n: needAll, where: top.name, k: top.need, big: biggest?.name ?? '', m: biggest?.list.length ?? 0, all: scope.length })
    : t('iSayCalm', { big: biggest?.name ?? '', m: biggest?.list.length ?? 0, all: scope.length });
  const gth = (col: GCol, label: string, full: string, cls?: string) => (
    <O2Th col={col} s={gsrt.s} press={gsrt.press} label={label} full={full || undefined} num={col !== 'group'} text={col === 'group'} className={cls} />
  );
  const cellBtn = (g: string | null, st: Status | 'need', n: number, label: string) => (
    <button type="button" className={`xs-o2-i-cell${n ? '' : ' zero'}`} aria-pressed={on(g, st)} aria-label={label} onClick={() => press(g, st)}>{n}</button>
  );
  const lth = (col: LCol, label: W, num = false, text = false) => <O2Th col={col} s={lsrt.s} press={lsrt.press} label={t(label)} num={num} text={text} />;
  const tot = (st: Status) => scope.filter((o) => o.status === st).length;

  return (
    <div className="bx-page bx-wide xs-o2-page xs-o2-i">
      <header className="xs-o2-head" data-part="bxorders.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('salesOrders') }]} />
        <div className="xs-o2-titlerow">
          <h1 className="bx-h1">{t('salesOrders')}</h1>
          <div className="xs-o2-acts" role="toolbar" aria-label={t('actions')} data-part="bxorders.actions">
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
          </div>
        </div>
      </header>

      <div className="xs-o2-i-switch" data-part="bxorders.filters">
        <div className="bx-seg" role="group" aria-label={t('branchWord')}>
          <button type="button" aria-pressed={!wh} onClick={() => { setWh(''); setCell({ g: null, st: 'need' }); }}>{t('allBranches')}</button>
          {d.warehouses.map((w) => <button key={w.id} type="button" aria-pressed={wh === w.id} onClick={() => { setWh(w.id); setCell({ g: null, st: 'need' }); }}>{warehouseOf(d, w.id)}</button>)}
        </div>
        <div className="bx-seg" role="group" aria-label={t('splitBy')}>
          <span className="bx-muted bx-small xs-o2-i-segl">{t('splitBy')}</span>
          <button type="button" aria-pressed={by === 'branch'} onClick={() => { setBy('branch'); setCell({ g: null, st: 'need' }); }}>{t('byBranch')}</button>
          <button type="button" aria-pressed={by === 'seller'} onClick={() => { setBy('seller'); setCell({ g: null, st: 'need' }); }}>{t('bySeller')}</button>
        </div>
      </div>

      <section className="bx-panel xs-o2-i-grid" data-part="bxorders.views" aria-label={t('gridLabel')}>
        <p className="xs-o2-i-say">{say}</p>
        <div className="bx-tablewrap">
          <table className="bx-table">
            <thead>
              <tr>
                {gth('group', t(by === 'branch' ? 'colBranch' : 'colSeller'), '')}
                {gth('need', t('colNeed'), t('needSomeone'), 'xs-o2-i-needcol')}
                {NEED.map((st) => gth(st, t(STAGE_SHORT[st]), t(STAGE[st]), `xs-o2-i-needcol xs-o2-st-${st}`))}
                {gth('delivered', t(STAGE_SHORT.delivered), t(STAGE.delivered))}{gth('cancelled', t(STAGE_SHORT.cancelled), t(STAGE.cancelled))}
                {gth('amount', t('colAmount'), t('totalVat'))}
              </tr>
            </thead>
            <tbody>
              {gridRows.map((r) => (
                <tr key={r.g}>
                  <th scope="row"><button type="button" className="xs-o2-linkbtn" aria-pressed={on(r.g, null)} onClick={() => press(r.g, null)}>{r.name}</button><span className="xs-o2-sub">{t('ordersCount', { n: r.list.length })}</span></th>
                  <td className="bx-num xs-o2-i-needcol">{cellBtn(r.g, 'need', r.need, `${r.name}: ${t('needSomeone')} ${r.need}`)}</td>
                  {NEED.map((st) => <td key={st} className={`bx-num xs-o2-i-needcol xs-o2-st-${st}`}>{cellBtn(r.g, st, r.n(st), `${r.name}: ${t(STAGE[st])} ${r.n(st)}`)}</td>)}
                  {(['delivered', 'cancelled'] as Status[]).map((st) => <td key={st} className="bx-num">{cellBtn(r.g, st, r.n(st), `${r.name}: ${t(STAGE[st])} ${r.n(st)}`)}</td>)}
                  <td className="bx-num">{whole(r.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">{t('allWord')}</th>
                <td className="bx-num xs-o2-i-needcol">{cellBtn(null, 'need', needAll, `${t('allWord')}: ${t('needSomeone')} ${needAll}`)}</td>
                {ALL_STAGES.map((st) => <td key={st} className={`bx-num${NEED.includes(st) ? ` xs-o2-i-needcol xs-o2-st-${st}` : ''}`}>{cellBtn(null, st, tot(st), `${t('allWord')}: ${t(STAGE[st])} ${tot(st)}`)}</td>)}
                <td className="bx-num">{whole(scope.reduce((s, o) => s + withVat(o), 0))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="bx-muted bx-small">{t('gridTip')}</p>
      </section>

      <Note msg={acts.msg} />

      <section className="bx-panel" data-part="bxorders.table" aria-label={t('chosenOrders')}>
        <header className="xs-o2-i-listhead">
          <h2 className="bx-h3">
            {cell.g ? groupName(cell.g) : wh ? warehouseOf(d, wh) : t('allBranches')}
            {' · '}{cell.st === null ? t('allStages') : cell.st === 'need' ? t('needSomeone') : t(STAGE[cell.st])}
            {': '}{rows.length}
          </h2>
          {cell.g !== null || cell.st !== null ? <button type="button" className="xs-o2-linkbtn" onClick={() => setCell({ g: null, st: null })}>{t('showAll')}</button> : null}
        </header>
        <div className="bx-tablewrap">
          <table className="bx-table xs-o2-i-table">
            <thead>
              <tr>{lth('number', 'colNumber', false, true)}{lth('date', 'colDate')}{lth('customer', 'colCustomer', false, true)}{lth('group', by === 'branch' ? 'colBranch' : 'colSeller', false, true)}{lth('stage', 'colStage')}{lth('total', 'colTotal', true)}<th scope="col">{t('colNext')}</th></tr>
            </thead>
            <tbody>
              {rows.map((o) => {
                const live = isActive(o);
                const a = acts.primary(o);
                return (
                  <tr key={o.id} className={live ? `xs-o2-need xs-o2-st-${o.status}` : 'xs-o2-done'}>
                    <td className="xs-o2-nowrap"><Lnk to={`/bx/sales/orders/${o.id}`} go={go}>{o.number}</Lnk></td>
                    <td className="xs-o2-nowrap">{f.short(o.createdAt)}</td>
                    <td>{custName(d, o.customerId)}</td>
                    <td className="bx-muted">{groupName(groupOf(o))}</td>
                    <td><span className={`xs-o2-stage xs-o2-st-${o.status}`}><Icon name={STAGE_ICON[o.status]} size={13} />{t(STAGE[o.status])}</span>{live ? <span className="xs-o2-sub">{t(WHO[o.status])}</span> : null}</td>
                    <td className="bx-num">{money(withVat(o))}</td>
                    <td>{live && a ? <button type="button" className="bx-btn xs-o2-rowbtn" onClick={a.doIt}><Icon name={a.icon} size={14} />{a.label}</button> : live && o.past ? <span className="bx-muted bx-small">{t('readOnly')}</span> : null}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><td colSpan={5}>{t('shownN', { n: rows.length })}</td><td className="bx-num">{money(rows.reduce((s, o) => s + withVat(o), 0))}</td><td /></tr></tfoot>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noOrders')}</p> : null}
      </section>
    </div>
  );
}
