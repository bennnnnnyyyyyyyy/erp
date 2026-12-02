import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { billGross, chev, DAY, gross, Missing, supExtra, supStats, termsOf, Top, usePW } from './lib';

// bxsupplier E: Business Central-style supplier ledger, read as a statement. Every bill (we owe more) and payment (we owe less) in date
// order with a running balance; orders can be shown too, as they do not change the balance. A period can be picked and printed.

type Period = 0 | 30 | 90;
type Row = { at: string; kind: 'order' | 'bill' | 'payment'; no: string; to?: string; text: string; owe: number; paid: number };

export function SupE({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const [period, setPeriod] = useState<Period>(0);
  const [orders, setOrders] = useState(false);
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const st = supStats(d, s);
  const at = d.suppliers.indexOf(s);
  const prev = d.suppliers[at - 1];
  const next = d.suppliers[at + 1];
  const rows: Row[] = [
    ...st.bills.map((b) => ({ at: b.date, kind: 'bill' as const, no: b.number, to: `/bx/buy/bills/${b.id}`, text: t('billFor', { n: b.po.number }), owe: billGross(b), paid: 0 })),
    ...st.bills.filter((b) => b.status === 'paid').map((b) => ({ at: b.due, kind: 'payment' as const, no: b.number.replace('BILL', 'PAY'), text: t('paymentFor', { n: b.number }), owe: 0, paid: billGross(b) })),
    ...(orders ? st.pos.map((p) => ({ at: p.createdAt, kind: 'order' as const, no: p.number, to: `/bx/buy/orders/${p.id}`, text: t('orderNoEffect', { amount: whole(gross(p)) }), owe: 0, paid: 0 })) : []),
  ].sort((a, b) => a.at.localeCompare(b.at));
  const from = period ? Date.now() - period * DAY : 0;
  const before = rows.filter((r) => new Date(r.at).getTime() < from).reduce((n, r) => n + r.owe - r.paid, 0);
  let bal = before;
  const inPeriod = rows.filter((r) => new Date(r.at).getTime() >= from).map((r) => { bal += r.owe - r.paid; return { ...r, bal }; });
  const kindWord = (k: Row['kind']) => t(k === 'bill' ? 'docBill' : k === 'payment' ? 'docPayment' : 'docOrder');

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('supplierStatement')} title={s.name}
        sub={`${supExtra(s.id).cat[ar ? 1 : 0]} · ${s.city} · ${t('taxNo')} ${supExtra(s.id).tax}`}
        actions={<>
          <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/suppliers/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
          <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/suppliers/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />
      <dl className="xp-stat-strip" data-part="bxsupplier.totals">
        <div><dt>{t('balanceNow')}</dt><dd>{whole(rows.reduce((n, r) => n + r.owe - r.paid, 0))}</dd></div>
        <div className={st.overdue ? 'bad' : undefined}><dt>{t('stOverdue')}</dt><dd>{whole(st.overdue)}</dd></div>
        <div><dt>{t('paymentTerms')}</dt><dd>{t('daysN', { n: termsOf(s.id) })}</dd></div>
        <div><dt>{t('boughtAllTime')}</dt><dd>{whole(st.spend)}</dd></div>
      </dl>
      <div className="xp-bar" data-part="bxsupplier.next">
        <div className="bx-seg" role="group" aria-label={t('period')}>
          {([0, 90, 30] as const).map((x) => <button key={x} type="button" aria-pressed={period === x} onClick={() => setPeriod(x)}>{x ? t('lastNDays', { n: x }) : t('allTime')}</button>)}
        </div>
        <label className="xp-tick"><input type="checkbox" checked={orders} onChange={(e) => setOrders(e.target.checked)} />{t('showOrders')}</label>
      </div>
      <section className="bx-panel bx-tablewrap" data-part="bxsupplier.lines" aria-label={t('supplierStatement')}>
        <table className="bx-table xp-table xp-ledger">
          <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('docType')}</th><th scope="col">{t('number')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('weOweMore')}</th><th scope="col" className="bx-num">{t('wePaid')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
          <tbody>
            {period ? <tr className="xp-open-row"><td colSpan={6}>{t('openingBalance')}</td><td className="bx-num"><b>{whole(before)}</b></td></tr> : null}
            {inPeriod.map((r, i) => (
              <tr key={`${r.no}${i}`} className={r.kind === 'order' ? 'xp-dim' : undefined}>
                <td className="bx-muted">{f.date(r.at)}</td>
                <td><span className={`xp-doc ${r.kind}`}>{kindWord(r.kind)}</span></td>
                <td>{r.to ? <a className="xp-link" href={r.to} onClick={(e) => { e.preventDefault(); go(r.to!); }}>{r.no}</a> : r.no}</td>
                <td>{r.text}</td>
                <td className="bx-num">{r.owe ? whole(r.owe) : ''}</td>
                <td className="bx-num">{r.paid ? whole(r.paid) : ''}</td>
                <td className="bx-num">{whole(r.bal)}</td>
              </tr>
            ))}
            {inPeriod.length ? null : <tr><td colSpan={7} className="bx-muted">{t('nothingInPeriod')}</td></tr>}
          </tbody>
          <tfoot><tr><th scope="row" colSpan={4}>{t('closingBalance')}</th><td className="bx-num">{whole(inPeriod.reduce((n, r) => n + r.owe, 0))}</td><td className="bx-num">{whole(inPeriod.reduce((n, r) => n + r.paid, 0))}</td><td className="bx-num"><b>{whole(bal)}</b></td></tr></tfoot>
        </table>
      </section>
      <section className="bx-panel xp-pad" data-part="bxsupplier.general" aria-labelledby="xp-sup-c">
        <h2 className="bx-h3" id="xp-sup-c">{t('contact')}</h2>
        <dl className="xp-grid-dl">
          <div><dt>{t('contact')}</dt><dd>{s.contact}</dd></div>
          <div><dt>{t('phone')}</dt><dd><bdi>{s.phone}</bdi></dd></div>
          <div><dt>{t('city')}</dt><dd>{s.city}</dd></div>
          <div><dt>{t('bank')}</dt><dd><bdi>{supExtra(s.id).bank}</bdi></dd></div>
        </dl>
      </section>
      <p className="bx-small bx-muted xp-foot">{t('statementNote')}</p>
    </div>
  );
}
