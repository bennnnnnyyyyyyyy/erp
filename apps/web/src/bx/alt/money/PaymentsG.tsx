import { useState } from 'react';
import { Icon } from '../../icons';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { allPayments, cleared, daysAgo, downloadCsv, type Payment, sum } from './facts';
import { Amt, Cleared, PCrumbs, signedOf, useP } from './m2pshared';

// Payments, version G: Ben's pick E, pushed further. The two side-by-side lists become one table that sorts on every column
// (newest first); filters for the direction, the method and "not on the bank statement yet"; a period switch; and the net said in
// words ("More came in than went out: + EGP 646,365"). A total row adds up what is shown. Crumbs start at Home.
type Dir = 'all' | 'in' | 'out';
type Meth = 'all' | 'bank' | 'cash' | 'cheque';
type Range = 7 | 30 | 90 | 0;
type Col = 'date' | 'number' | 'party' | 'doc' | 'method' | 'amount' | 'state';

export function PaymentsG({ d, go }: AltProps) {
  const { t, f } = useP();
  const [dir, setDir] = useState<Dir>('all');
  const [meth, setMeth] = useState<Meth>('all');
  const [range, setRange] = useState<Range>(30);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const s = useSort<Col>('date');
  const inRange = allPayments(d).filter((p) => !range || daysAgo(p.date) < range);
  const base = inRange.filter((p) => (dir === 'all' || p.dir === dir) && (meth === 'all' || p.method === meth) && (!onlyOpen || (p.method !== 'cash' && !cleared(p))));
  const rows = s.by(base, (p: Payment, k) => (k === 'date' ? p.date : k === 'number' ? p.number : k === 'party' ? p.party : k === 'doc' ? p.docNumber : k === 'method' ? p.method : k === 'amount' ? signedOf(p) : p.method === 'cash' ? 1 : cleared(p) ? 2 : 0));
  const inSum = sum(inRange.filter((p) => p.dir === 'in'), (p) => p.amountMinor);
  const outSum = sum(inRange.filter((p) => p.dir === 'out'), (p) => p.amountMinor);
  const waiting = inRange.filter((p) => p.method !== 'cash' && !cleared(p));
  const th = (c: Col, label: Parameters<typeof t>[0], num = false) => <SortTh col={c} s={s.s} press={s.press} label={t(label)} num={num} text={c === 'party' || c === 'number' || c === 'doc' || c === 'method'} />;
  const rw = (r: Range) => (r === 7 ? t('d7') : r === 30 ? t('d30') : r === 90 ? t('d90') : t('allTime'));
  const seg = <T extends string | number>(val: T, set: (v: T) => void, opts: { v: T; label: string }[], label: string) => (
    <div className="bx-seg" role="group" aria-label={label}>{opts.map((o) => <button key={String(o.v)} type="button" aria-pressed={val === o.v} onClick={() => set(o.v)}>{o.label}</button>)}</div>
  );

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayments.title">
        <PCrumbs go={go} items={[{ label: t('payments') }]} />
        <div className="xm2p-head"><h1 className="bx-h1">{t('payments')}</h1>
          <div className="xm2p-acts" data-part="bxpayments.actions">
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="plus" size={16} />{t('record')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => downloadCsv('payments.csv', [t('date'), t('number'), t('party'), t('settles'), t('method'), t('amount')], rows.map((p) => [p.date.slice(0, 10), p.number, p.party, p.docNumber, p.method, signedOf(p) / 100]))}><Icon name="download" size={16} />{t('export')}</button>
          </div></div>
        <p className="xm2p-say" data-part="bxpayments.band">{t(inSum >= outSum ? 'netUp' : 'netDown', { period: rw(range).toLowerCase() })} <Amt minor={inSum - outSum} strong /> <span className="bx-muted">({t('inOut', { in: Math.round(inSum / 100).toLocaleString('en-US'), out: Math.round(outSum / 100).toLocaleString('en-US') })})</span>{waiting.length ? <> · <b>{t('waitingBank', { n: waiting.length })}</b></> : null}</p>
      </header>
      <div className="xm2p-tools" data-part="bxpayments.filters">
        {seg(range, setRange, ([7, 30, 90, 0] as Range[]).map((r) => ({ v: r, label: rw(r) })), t('period'))}
        {seg(dir, setDir, [{ v: 'all' as Dir, label: t('both') }, { v: 'in' as Dir, label: t('moneyIn') }, { v: 'out' as Dir, label: t('moneyOut') }], t('direction'))}
        {seg(meth, setMeth, [{ v: 'all' as Meth, label: t('allMethods') }, { v: 'bank' as Meth, label: t('mBank') }, { v: 'cheque' as Meth, label: t('mCheque') }, { v: 'cash' as Meth, label: t('mCash') }], t('method'))}
        <label className="xm2p-check"><input type="checkbox" checked={onlyOpen} onChange={(e) => setOnlyOpen(e.target.checked)} />{t('onlyNotYet')}</label>
      </div>
      <section className="bx-panel" data-part="bxpayments.table">
        <div className="bx-tablewrap">
          <table className="bx-table bx-table-rows xm2p-table">
            <thead><tr>{th('date', 'date')}{th('number', 'number')}{th('party', 'party')}{th('doc', 'settles')}{th('method', 'method')}{th('state', 'bankState')}{th('amount', 'amount', true)}</tr></thead>
            <tbody>{rows.map((p) => (
              <tr key={p.id} onClick={() => go(`/bx/money/payments/${p.id}`)}>
                <td className="xm2p-nowrap">{f.short(p.date)}</td>
                <td className="xm2p-nowrap"><a href={`/bx/money/payments/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/money/payments/${p.id}`); }}>{p.number}</a></td>
                <td>{p.party}</td>
                <td className="xm2p-nowrap">{p.docNumber}</td>
                <td>{t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque')}</td>
                <td><Cleared p={p} /></td>
                <td className="bx-num"><Amt minor={signedOf(p)} /></td>
              </tr>
            ))}</tbody>
            {rows.length ? <tfoot><tr><td colSpan={6}>{t('shownN', { n: rows.length })}</td><td className="bx-num"><Amt minor={sum(rows, signedOf)} strong /></td></tr></tfoot> : null}
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noneMatch')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
