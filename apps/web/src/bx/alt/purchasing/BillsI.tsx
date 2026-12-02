import { Fragment, useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { type Bill, billGross, bills, chev, itemName, receivedQty, supName, To, useSort } from './lib';
import { B_RANK, bSt, BWhere, inLast, openSum, paidSum, useB } from './p2bshared';

// Supplier bills, version I: calm and dense. One sentence with the money, a period switch, a search, and one compact table where the
// state is a word with a small mark (no badges). Every column sorts, newest first. A row opens in place: the lines with what was
// received against what was billed, what was paid and when, and the purchase order, so checking a bill never leaves the list.
type Range = 30 | 90 | 365 | 0;
type Col = 'date' | 'number' | 'supplier' | 'state' | 'total' | 'left';
const RANGES: Range[] = [30, 90, 365, 0];

export function BillsI({ d, go }: AltProps) {
  const { t, ar, f } = useB();
  const [range, setRange] = useState<Range>(90);
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const s = useSort<Col>('date');
  const all = bills(d);
  const qq = q.trim().toLowerCase();
  const base = all.filter((b) => (!range || inLast(b.date, range)) && (!qq || b.number.toLowerCase().includes(qq) || supName(d, b.supplierId).toLowerCase().includes(qq)));
  const rows = s.sort(base, { date: (b) => b.date, number: (b) => b.number, supplier: (b) => supName(d, b.supplierId), state: (b) => -B_RANK[bSt(b)], total: (b) => billGross(b), left: (b) => b.openMinor });
  const late = all.filter((b) => b.status === 'overdue');
  const paid30 = paidSum(all.filter((b) => inLast(b.paidAt, 30)));
  const rangeWord = (r: Range) => (r === 30 ? t('d30') : r === 90 ? t('d90') : r === 365 ? t('y1') : t('allTime'));
  const short = (b: Bill) => b.po.lines.reduce((n, l, i) => n + (l.qty - receivedQty(b.po, i)), 0);

  return (
    <div className="bx-page bx-wide xp2b-page xp2b-calm">
      <header data-part="bxbills.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('purchasing') }, { label: t('bills') }]} />
        <h1 className="bx-h1">{t('bills')}</h1>
        <p className="xp2b-say" data-part="bxbills.band">{t('calmSay', { open: whole(openSum(all)), paid: whole(paid30) })} {late.length ? <b className="bx-bad">{t('lateSay', { amount: whole(openSum(late)), n: late.length })}</b> : t('noneLate')}</p>
      </header>
      <div className="xp2b-toolrow" data-part="bxbills.filters">
        <div className="bx-seg" role="group" aria-label={t('period')}>{RANGES.map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{rangeWord(r)}</button>)}</div>
        <label className="bx-search bx-search-in xp2b-grow"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} aria-label={t('search')} /></label>
      </div>
      <section className="xp2b-calm-table" data-part="bxbills.table">
        <div className="bx-tablewrap">
          <table className="bx-table xp2b-table xp2b-dense">
            <thead><tr><th scope="col"><span className="bx-sr">{t('openRow')}</span></th>{s.th('date', t('billDate'))}{s.th('number', t('number'))}{s.th('supplier', t('supplier'))}{s.th('state', t('whereItStands'))}{s.th('total', t('total'), true)}{s.th('left', t('leftToPay'), true)}</tr></thead>
            <tbody>{rows.map((b) => {
              const on = openId === b.id;
              return (
                <Fragment key={b.id}>
                  <tr className={`xp2b-row${b.status === 'overdue' ? ' xp2b-r-late' : ''}${on ? ' xp2b-r-on' : ''}`}>
                    <td><button type="button" className="xp2b-open" aria-expanded={on} aria-controls={`xp2b-x-${b.id}`} onClick={() => setOpenId(on ? null : b.id)}><Icon name={on ? 'chevDown' : chev(ar, 'fwd')} size={14} /><span className="bx-sr">{t('openRowN', { no: b.number })}</span></button></td>
                    <td className="xp2b-nowrap">{f.date(b.date)}</td>
                    <td><To go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</To></td>
                    <td>{supName(d, b.supplierId)}</td>
                    <td className="xp2b-nowrap"><BWhere b={b} /></td>
                    <td className="bx-num">{money(billGross(b))}</td>
                    <td className="bx-num">{b.openMinor > 0 ? money(b.openMinor) : <span className="bx-muted">—</span>}</td>
                  </tr>
                  {on ? (
                    <tr className="xp2b-x" id={`xp2b-x-${b.id}`}><td /><td colSpan={6}>
                      <div className="xp2b-x-grid">
                        <div>
                          <p className="bx-kicker">{t('linesGotBilled')}</p>
                          <ul className="xp2b-list">{b.po.lines.map((l, i) => { const got = receivedQty(b.po, i); return <li key={`${l.itemId}${i}`}><span>{itemName(d, l.itemId, ar)}</span><span className={got < l.qty ? 'bx-bad' : 'bx-muted'}>{t('gotOf', { got, n: l.qty })}</span><span className="bx-num">{money(l.qty * l.unitCostMinor)}</span></li>; })}</ul>
                          {short(b) > 0 ? <p className="bx-small bx-bad">{t('shortSay', { n: short(b) })}</p> : <p className="bx-small bx-muted">{t('allGot')}</p>}
                        </div>
                        <div>
                          <p className="bx-kicker">{t('payments')}</p>
                          <ul className="xp2b-list">{b.paidMinor > 0 ? <li><span>{b.paidAt ? f.date(b.paidAt) : '—'}</span><span className="bx-num">{money(b.paidMinor)}</span></li> : <li className="bx-muted">{t('noPayments')}</li>}
                            <li className="xp2b-tot"><span>{t('leftToPay')}</span><span className="bx-num">{money(b.openMinor)}</span></li></ul>
                        </div>
                        <div>
                          <p className="bx-kicker">{t('fromPo')}</p>
                          <p><To go={go} to={`/bx/buy/orders/${b.po.id}`}>{b.po.number}</To></p>
                          <p className="bx-small bx-muted">{t('vatBack', { amount: money(b.vatMinor) })}</p>
                          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/buy/bills/${b.id}`)}>{t('openBill')}<Icon name={chev(ar, 'fwd')} size={14} /></button>
                        </div>
                      </div>
                    </td></tr>
                  ) : null}
                </Fragment>
              );
            })}</tbody>
            {rows.length ? <tfoot><tr><td /><td colSpan={4}>{t('billsN', { n: rows.length })} · {rangeWord(range)}</td><td className="bx-num">{money(rows.reduce((x, b) => x + billGross(b), 0))}</td><td className="bx-num">{money(openSum(rows))}</td></tr></tfoot> : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleBills')}</p>
    </div>
  );
}
