import { useEffect, useState } from 'react';
import { type Bill, bills } from '../../areas/purchasing';
import { figures, SAMPLE, SUPPLIER_FACTS } from '../../data';
import { liveSupplierFacts, useLiveMoney } from '../../live/money';
import { MoneyNote } from '../../live/MoneyNote';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { TelLink } from './c2shared';
import { Lnk, useSort } from './shared';
import { Chips, Day, daysAway, S3Th, type S3Key, useS3 } from './s3shared';

// "Who to pay" (bxtopay, version A; Ben, 2 Dec 2026: "and another similar one for who i owe"). The mirror of "Who to call today":
// the supplier bills we still owe, in the order to pay them: late first (the longest late on top), then the soonest due, the bigger
// one first on the same day. Each line says why ("3 days late", "Due in 2 days", "Due in 40 days: can wait"). Tick the bills you will
// pay: the box beside says what they come to and what cash the books would show after. Recording a payment opens the payments page
// (Money). A table by supplier sorts by any column. The bills are sample bills (one per received purchase order, as on Supplier bills).
type When = 'late' | 'week' | 'soon' | 'later';
type Col = 'name' | 'bills' | 'owed' | 'next' | 'terms' | 'last';
type Branch = string;
const WHEN_WORD: Record<When, S3Key> = { late: 'wLate', week: 'wWeek', soon: 'wSoon', later: 'wLater' };
const whenOf = (b: Bill): When => { const n = daysAway(b.due); return n < 0 ? 'late' : n <= 7 ? 'week' : n <= 21 ? 'soon' : 'later'; };

export function ToPayA({ d, go }: AltProps) {
  const { t, ar } = useS3();
  // On real data the bills come from the company's books (bx/live/money.ts); the page draws again when they arrive.
  const lv = useLiveMoney();
  const [branch, setBranch] = useState<Branch>('all');
  const all = bills(d).filter((b) => b.openMinor > 0);
  const whOf = (b: Bill) => b.po.warehouseId ?? '';
  const branchName = (id: string) => { const w = d.warehouses.find((x) => x.id === id); return (ar ? w?.nameAr : null) ?? w?.name ?? id; };
  const branches = [...new Set(all.map(whOf).filter(Boolean))];
  const open = all.filter((b) => branch === 'all' || whOf(b) === branch);
  const order = [...open].sort((a, b) => a.due.localeCompare(b.due) || b.openMinor - a.openMinor);
  // Late and due within a week are ticked to start with.
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(all.filter((b) => daysAway(b.due) <= 7).map((b) => b.id)));
  // On real data the bills arrive after the first draw: tick the late ones and this week's then.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs when the live bills arrive (lv.v), not on every draw
  useEffect(() => { if (!SAMPLE && lv.v) setTicked(new Set(bills(d).filter((b) => b.openMinor > 0 && daysAway(b.due) <= 7).map((b) => b.id))); }, [lv.v]);
  const { s, by, press } = useSort<Col>('last');
  const sup = (id: string) => d.suppliers.find((x) => x.id === id);
  const supName = (id: string) => sup(id)?.name ?? id;
  const sum = (l: Bill[]) => l.reduce((n, b) => n + b.openMinor, 0);
  const lateL = open.filter((b) => whenOf(b) === 'late');
  const weekL = open.filter((b) => whenOf(b) === 'week');
  const owed = sum(open);
  const cash = figures(d).cash;
  const tickedL = open.filter((b) => ticked.has(b.id));
  const tickedSum = sum(tickedL);
  const after = cash - tickedSum;
  const toggle = (id: string) => setTicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const firstUp = order[0];
  const buckets = (['late', 'week', 'soon', 'later'] as const).map((k) => ({ k, sum: sum(open.filter((b) => whenOf(b) === k)), n: open.filter((b) => whenOf(b) === k).length }));
  const why = (due: string) => { const n = daysAway(due); return n < 0 ? t('lateDays', { n: -n }) : n === 0 ? t('dueToday') : n > 21 ? t('dueCanWait', { n }) : t('dueInDays', { n }); };

  // By supplier: what we owe each, how many bills, the next due date and the terms.
  const sids = [...new Set(open.map((b) => b.supplierId))];
  const bySup = sids.map((id) => {
    const l = open.filter((b) => b.supplierId === id);
    return { id, n: l.length, owed: sum(l), next: [...l].sort((a, b) => a.due.localeCompare(b.due))[0]?.due ?? '', last: l.reduce((m, b) => (b.date > m ? b.date : m), ''), terms: SAMPLE ? (SUPPLIER_FACTS[id]?.termsDays ?? 30) : liveSupplierFacts(d, id).termsDays };
  });
  type Row = (typeof bySup)[number];
  const supRows = by(bySup, (r: Row, k) => (k === 'name' ? supName(r.id) : k === 'bills' ? r.n : k === 'owed' ? r.owed : k === 'next' ? -new Date(r.next).getTime() : k === 'terms' ? (r.terms ?? -1) : r.last));

  return (
    <div className="bx-page bx-wide xs3-page">
      <header data-part="bxtopay.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('purchasing') }, { label: t('supplierBills'), to: '/bx/buy/bills' }, { label: t('payTitle') }]} />
        <div className="xs3-titlerow">
          <h1 className="bx-h1">{t('payTitle')}</h1>
          <span className="bx-cmd-gap" />
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/buy/bills')}><Icon name="list" size={16} />{t('allBills')}</button>
        </div>
        <p className="bx-muted xs3-lead">{t('payLead')}</p>
      </header>
      <div data-part="bxtopay.band">
        <div className="xs3-tiles">
          <div className="xs3-tile xs3-tile-static"><span className="xs3-tile-l">{t('weOwe')}</span><b className="xs3-tile-v">{whole(owed)}</b><small>{t('billsN', { n: open.length })}</small></div>
          <div className="xs3-tile xs3-tile-static"><span className="xs3-tile-l">{t('wLate')}</span><b className={`xs3-tile-v${lateL.length ? ' bx-bad' : ''}`}>{whole(sum(lateL))}</b><small>{lateL.length ? t('billsN', { n: lateL.length }) : t('noneLateBills')}</small></div>
          <div className="xs3-tile xs3-tile-static"><span className="xs3-tile-l">{t('wWeek')}</span><b className="xs3-tile-v">{whole(sum(weekL))}</b><small>{t('billsN', { n: weekL.length })}</small></div>
          <div className="xs3-tile xs3-tile-static"><span className="xs3-tile-l">{t('cashBooks')}</span><b className="xs3-tile-v">{whole(cash)}</b><small>{t('cashSub')}</small></div>
        </div>
        <section className="bx-panel xs3-abcband" aria-label={t('whenDue')}>
          <p className="xs3-says">
            {firstUp ? <b>{t('payFirst', { name: supName(firstUp.supplierId), amount: whole(firstUp.openMinor), why: why(firstUp.due) })}</b> : <b>{t('nothingToPay')}</b>}
          </p>
          {owed > 0 ? (
            <>
              <div className="xs3-abcbar" role="img" aria-label={buckets.filter((x) => x.sum).map((x) => `${t(WHEN_WORD[x.k])}: ${whole(x.sum)}`).join(', ')}>
                {buckets.map((x) => (x.sum > 0 ? <span key={x.k} className={`xs3-abcseg xs3-when-${x.k}`} style={{ inlineSize: `${Math.max(8, (x.sum / owed) * 100)}%` }}>{t(WHEN_WORD[x.k])}</span> : null))}
              </div>
              <p className="bx-small xs3-whenwords">{buckets.map((x) => <span key={x.k} className={x.k === 'late' && x.sum ? 'bx-bad' : undefined}>{t(WHEN_WORD[x.k])}: <b>{whole(x.sum)}</b></span>)}</p>
            </>
          ) : null}
        </section>
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxtopay.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('recordPayments')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/buy/suppliers')}><Icon name="user" size={16} />{t('suppliers')}</button>
        <span className="bx-cmd-gap" />
        {branches.length > 1 ? (
          <div data-part="bxtopay.filters">
            <Chips<Branch> label={t(SAMPLE ? 'branch' : 'warehouseW')} value={branch} set={setBranch} items={[{ k: 'all', label: t(SAMPLE ? 'allBranches' : 'allWarehousesW'), n: all.length }, ...branches.map((w) => ({ k: w, label: branchName(w), n: all.filter((b) => whOf(b) === w).length }))]} />
          </div>
        ) : null}
      </div>
      <div className="xs3-paygrid">
        <section className="bx-panel" data-part="bxtopay.table" aria-labelledby="xs3-payorder">
          <h2 className="bx-h3 xs3-pad" id="xs3-payorder">{t('payOrder')}</h2>
          <ol className="xs3-paylist">
            {order.map((b, k) => {
              const w = whenOf(b);
              const sp = sup(b.supplierId);
              return (
                <li key={b.id} className={`xs3-payrow xs3-pay-${w}${ticked.has(b.id) ? ' on' : ''}`}>
                  <span className="xs3-call-n" aria-hidden="true">{k + 1}</span>
                  <label className="xs3-tick">
                    <input type="checkbox" checked={ticked.has(b.id)} onChange={() => toggle(b.id)} />
                    <span className="bx-sr">{t('payThis', { no: b.number })}</span>
                  </label>
                  <div className="xs3-payrow-who">
                    <Lnk to={`/bx/buy/suppliers/${b.supplierId}`} go={go} className="xs3-name">{supName(b.supplierId)}</Lnk>
                    <span className="xs3-sub"><Lnk to={`/bx/buy/bills/${b.id}`} go={go}>{b.number}</Lnk> · {t('billOn')} <Day iso={b.date} short />{whOf(b) ? <> · {branchName(whOf(b))}</> : null}</span>
                  </div>
                  <span className={`xs3-where${w === 'late' ? ' xs3-where-late' : w === 'week' ? ' xs3-where-soon' : ''}`}>
                    <span className="xs3-ico"><Icon name={w === 'late' ? 'alert' : 'clock'} size={13} /></span>{why(b.due)}
                  </span>
                  <span className="bx-num xs3-payamt"><b className={w === 'late' ? 'bx-bad' : undefined}>{money(b.openMinor)}</b>{b.paidMinor > 0 ? <span className="xs3-sub">{t('ofTotal', { total: money(b.openMinor + b.paidMinor) })}</span> : null}</span>
                  {sp?.phone ? <TelLink phone={sp.phone} /> : <span />}
                </li>
              );
            })}
          </ol>
          {!order.length ? <p className="bx-empty">{t('nothingToPay')}</p> : null}
        </section>
        <aside className="bx-panel xs3-plan" data-part="bxtopay.side" aria-live="polite" aria-labelledby="xs3-plan-h">
          <h2 className="bx-h3" id="xs3-plan-h">{t('planTitle')}</h2>
          <dl className="xs3-kv">
            <div><dt>{t('tickedN', { n: tickedL.length })}</dt><dd className="bx-num"><b>{whole(tickedSum)}</b></dd></div>
            <div><dt>{t('cashBooks')}</dt><dd className="bx-num">{whole(cash)}</dd></div>
            <div className="xs3-kv-total"><dt>{t('cashAfter')}</dt><dd className={`bx-num${after < 0 ? ' bx-bad' : ''}`}><b>{whole(after)}</b></dd></div>
          </dl>
          <p className={`bx-small${after < 0 ? ' bx-bad' : ''}`}>
            {!tickedL.length ? t('planNone') : after < 0 ? <><span className="xs3-ico"><Icon name="alert" size={12} /></span>{t('planShort', { amount: whole(-after) })}</> : t('planOk')}
          </p>
          <div className="xs3-plan-acts">
            <button type="button" className="bx-btn bx-btn-primary" disabled={!tickedL.length} onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('recordTicked')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setTicked(new Set())} disabled={!ticked.size}>{t('untickAll')}</button>
          </div>
          <p className="bx-small bx-muted">{t('planNote')}</p>
        </aside>
      </div>
      <section className="bx-panel xs3-tablebox" aria-labelledby="xs3-bysup">
        <h2 className="bx-h3 xs3-pad" id="xs3-bysup">{t('bySupplier')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xs3-table">
            <thead><tr>
              <S3Th col="name" s={s} press={press} label={t('hSupplier')} text />
              <S3Th col="bills" s={s} press={press} label={t('hBills')} full={t('hBillsFull')} num />
              <S3Th col="owed" s={s} press={press} label={t('hWeOwe')} full={t('hWeOweFull')} num />
              <S3Th col="next" s={s} press={press} label={t('hNextDue')} full={t('hNextDueFull')} />
              <S3Th col="terms" s={s} press={press} label={t('hTerms')} full={t('hTermsFull')} num />
              <S3Th col="last" s={s} press={press} label={t('hLastBill')} full={t('hLastBillFull')} />
              <th scope="col">{t('hPhone')}</th>
            </tr></thead>
            <tbody>{supRows.map((r) => { const sp = sup(r.id); return (
              <tr key={r.id} className="xs3-click" onClick={() => go(`/bx/buy/suppliers/${r.id}`)}>
                <td><Lnk to={`/bx/buy/suppliers/${r.id}`} go={go} className="xs3-name">{supName(r.id)}</Lnk></td>
                <td className="bx-num">{r.n}</td>
                <td className="bx-num"><b>{whole(r.owed)}</b></td>
                <td>{r.next ? <><Day iso={r.next} /> <span className="xs3-sub">{why(r.next)}</span></> : '—'}</td>
                <td className="bx-num">{r.terms === null ? '—' : t('daysN', { n: r.terms })}</td>
                <td>{r.last ? <Day iso={r.last} /> : '—'}</td>
                <td>{sp?.phone ? <TelLink phone={sp.phone} /> : '—'}</td>
              </tr>
            ); })}</tbody>
            {supRows.length ? <tfoot><tr><td>{t('shownN', { n: supRows.length })}</td><td className="bx-num">{open.length}</td><td className="bx-num">{whole(owed)}</td><td colSpan={4} /></tr></tfoot> : null}
          </table>
        </div>
        {!supRows.length ? <p className="bx-empty">{t('nothingToPay')}</p> : null}
      </section>
      {SAMPLE ? <p className="bx-small bx-muted">{t('newestFirst')} {t('sampleBills')}</p> : <MoneyNote text="oweSource" />}
    </div>
  );
}
