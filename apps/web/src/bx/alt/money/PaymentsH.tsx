import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { allPayments, daysAgo, flows, sum } from './facts';
import { PCrumbs, partyIdOf, useP } from './m2pshared';

// Payments, version H: by customer and supplier. Who paid us and whom we paid, one row each, with what is still open with them and
// how much of it is late, so the page answers "who is good for money and who is not". Both tables sort on every column (most money
// first). A row opens the customer or supplier. The open and late amounts come from the same invoices and bills as Sales and
// Purchasing, so the totals agree.
type Range = 30 | 90 | 0;
type Col = 'party' | 'n' | 'paid' | 'last' | 'open' | 'late';
type Row = { id: string; party: string; to: string; n: number; paid: number; last: string; open: number; late: number };

export function PaymentsH({ d, go }: AltProps) {
  const { t, f } = useP();
  const [range, setRange] = useState<Range>(90);
  const sIn = useSort<Col>('paid');
  const sOut = useSort<Col>('paid');
  const ps = allPayments(d).filter((p) => !range || daysAgo(p.date) < range);
  const fl = flows(d);
  const build = (dir: 'in' | 'out'): Row[] => {
    const m = new Map<string, Row>();
    for (const p of ps.filter((x) => x.dir === dir)) {
      const id = partyIdOf(p);
      const r = m.get(id) ?? { id, party: p.party, to: p.partyTo, n: 0, paid: 0, last: p.date, open: 0, late: 0 };
      r.n += 1; r.paid += p.amountMinor; if (p.date > r.last) r.last = p.date;
      m.set(id, r);
    }
    for (const x of fl.filter((y) => y.dir === dir)) {
      const r = m.get(x.partyId);
      if (r) { r.open += x.amountMinor; if (x.late) r.late += x.amountMinor; }
    }
    return [...m.values()];
  };
  const key = (r: Row, k: Col) => (k === 'party' ? r.party : k === 'n' ? r.n : k === 'paid' ? r.paid : k === 'last' ? r.last : k === 'open' ? r.open : r.late);
  const ins = sIn.by(build('in'), key);
  const outs = sOut.by(build('out'), key);
  const rw = (r: Range) => (r === 30 ? t('d30') : r === 90 ? t('d90') : t('allTime'));
  const table = (rows: Row[], s: typeof sIn, dir: 'in' | 'out') => {
    const th = (c: Col, label: Parameters<typeof t>[0], num = false) => <SortTh col={c} s={s.s} press={s.press} label={t(label)} num={num} text={c === 'party'} />;
    return (
      <div className="bx-tablewrap">
        <table className="bx-table bx-table-rows xm2p-table">
          <thead><tr>{th('party', dir === 'in' ? 'customer' : 'supplier')}{th('n', 'paymentsCol', true)}{th('paid', dir === 'in' ? 'paidUs' : 'wePaid', true)}{th('last', 'lastPaid')}{th('open', dir === 'in' ? 'stillOwesUs' : 'weStillOwe', true)}{th('late', 'lateCol', true)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className={r.late > 0 ? 'xm2p-r-late' : undefined} onClick={() => go(r.to)}>
              <td><a href={r.to} onClick={(e) => { e.preventDefault(); go(r.to); }}>{r.party}</a></td>
              <td className="bx-num">{r.n}</td>
              <td className="bx-num"><b>{money(r.paid)}</b></td>
              <td className="xm2p-nowrap">{f.short(r.last)}</td>
              <td className="bx-num">{r.open ? money(r.open) : <span className="bx-muted">—</span>}</td>
              <td className="bx-num">{r.late ? <span className="bx-bad"><span className="xm2p-ic"><Icon name="alert" size={12} /></span>{money(r.late)}</span> : <span className="bx-muted">—</span>}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr><td>{t('partiesN', { n: rows.length })}</td><td className="bx-num">{sum(rows, (r) => r.n)}</td><td className="bx-num">{money(sum(rows, (r) => r.paid))}</td><td /><td className="bx-num">{money(sum(rows, (r) => r.open))}</td><td className="bx-num">{money(sum(rows, (r) => r.late))}</td></tr></tfoot>
        </table>
      </div>
    );
  };
  const lateIn = sum(ins, (r) => r.late);

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayments.title">
        <PCrumbs go={go} items={[{ label: t('payments') }]} />
        <div className="xm2p-head"><h1 className="bx-h1">{t('byPartyTitle')}</h1>
          <div className="xm2p-acts" data-part="bxpayments.actions">
            <div className="bx-seg" role="group" aria-label={t('period')}>{([30, 90, 0] as Range[]).map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{rw(r)}</button>)}</div>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="plus" size={16} />{t('record')}</button>
          </div></div>
        <p className="xm2p-say" data-part="bxpayments.band">{t('byPartySay', { cust: ins.length, sup: outs.length, period: rw(range).toLowerCase() })}{lateIn ? <> <b className="bx-bad">{t('lateInSay', { amount: money(lateIn) })}</b></> : null}</p>
      </header>
      <section className="bx-panel xm2p-sec" data-part="bxpayments.table">
        <h2 className="bx-h3 xm2p-sec-h"><span className="xm2p-ic xm2p-in"><Icon name="arrowEnd" size={14} /></span>{t('paidUsTitle')}</h2>
        {table(ins, sIn, 'in')}
      </section>
      <section className="bx-panel xm2p-sec" data-part="bxpayments.side">
        <h2 className="bx-h3 xm2p-sec-h"><span className="xm2p-ic xm2p-out"><Icon name="arrowEnd" size={14} /></span>{t('wePaidTitle')}</h2>
        {table(outs, sOut, 'out')}
      </section>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
