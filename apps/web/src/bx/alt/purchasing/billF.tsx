import { DateInput } from '../../../components/DateInput';
import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { BillBadge, billGross, bills, daysFrom, itemName, Missing, supName, tn, Top, usePW } from './lib';

// bxbill F: Xero-style bill. The amount still to pay leads, with a small payment box (date and how) to plan the payment; then the bill's
// history, the accounting entry it made (debit stock and input VAT, credit the supplier), and the supplier's other open bills.

type Tab = 'lines' | 'books' | 'history';
type Plan = { date: string; how: string };

export function BillF({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const all = bills(d);
  const b = all.find((x) => x.id === id);
  const [tab, setTab] = useState<Tab>('lines');
  const [plan, setPlan] = useState<Plan | null>(null);
  const [date, setDate] = useState(() => (b ? (daysFrom(b.due) < 0 ? new Date().toISOString() : b.due).slice(0, 10) : ''));
  const [how, setHow] = useState('bank');
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const p = b.po;
  const due = b.openMinor;
  const n = daysFrom(b.due);
  const others = all.filter((x) => x.supplierId === b.supplierId && x.id !== b.id && x.openMinor > 0).sort((x, y) => x.due.localeCompare(y.due));
  const hows: Record<string, string> = { bank: t('bankTransfer'), cheque: t('cheque'), cash: t('cash') };
  const history = [
    { at: b.date, text: t('hBillIn', { n: b.number }) },
    { at: p.receivedAt ?? b.date, text: t('hGoodsIn', { n: p.number }) },
    ...(plan ? [{ at: new Date().toISOString(), text: t('hPlanned', { date: f.date(plan.date), how: hows[plan.how] ?? '' }) }] : []),
    ...(b.paidAt ? [{ at: b.paidAt, text: t('hPaid', { amount: whole(b.paidMinor) }) }] : []),
  ].sort((x, y) => y.at.localeCompare(x.at));
  const tabBtn = (k: Tab, label: string) => <button key={k} type="button" role="tab" id={`xpi-bf-${k}`} aria-controls={`xpi-bfp-${k}`} aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>;

  return (
    <div className="bx-page">
      <Top screen="bxbill" go={go} crumbs={[{ label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} kicker={supName(d, b.supplierId)} title={b.number} badges={<BillBadge s={b.status} part={b.part} />}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          {b.status !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('recordPayment')}</button> : null}
        </>} />
      <div className="xp-xero">
        <section className="bx-panel xp-pad xp-due" data-part="bxbill.next" aria-labelledby="xpi-due-h">
          <p className="bx-kicker" id="xpi-due-h">{b.status === 'paid' ? t('nothingLeft') : t('amountDue')}</p>
          <p className="xp-big">{money(due)}</p>
          <p className={`bx-small ${b.status === 'overdue' ? 'bx-bad' : 'bx-muted'}`}>{b.status === 'paid' ? t('paidOn', { date: f.date(b.paidAt ?? b.due) }) : n < 0 ? tn(t, 'daysLate', -n) : tn(t, 'dueInDays', n)} · {f.date(b.due)}</p>
          {b.part ? <p className="bx-small">{t('partLeft', { paid: money(b.paidMinor), left: money(b.openMinor) })}</p> : null}
          {b.status !== 'paid' ? (
            plan ? (
              <div className="bx-note bx-note-ok" role="status">{t('planned', { date: f.date(plan.date), how: hows[plan.how] ?? '' })} <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPlan(null)}>{t('change')}</button></div>
            ) : (
              <form className="xp-plan" onSubmit={(e) => { e.preventDefault(); setPlan({ date, how }); }}>
                <h2 className="bx-h3">{t('planPayment')}</h2>
                <label>{t('payOn')}<DateInput value={date} onChange={(e) => setDate(e.target.value)} required /></label>
                <label>{t('payHow')}<select value={how} onChange={(e) => setHow(e.target.value)}>{Object.entries(hows).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                <button type="submit" className="bx-btn bx-btn-primary">{t('planIt')}</button>
              </form>
            )
          ) : null}
        </section>
        <section className="bx-panel xp-pad" data-part="bxbill.general">
          <dl className="xp-grid-dl">
            <div><dt>{t('supplier')}</dt><dd><a href={`/bx/buy/suppliers/${b.supplierId}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/suppliers/${b.supplierId}`); }}>{supName(d, b.supplierId)}</a></dd></div>
            <div><dt>{t('billDate')}</dt><dd>{f.date(b.date)}</dd></div>
            <div><dt>{t('dueOn')}</dt><dd>{f.date(b.due)}</dd></div>
            <div><dt>{t('purchaseOrder')}</dt><dd><a href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></dd></div>
          </dl>
          <div className="xp-tabs" role="tablist" aria-label={t('supplierBill')}>{tabBtn('lines', t('lines'))}{tabBtn('books', t('inTheBooks'))}{tabBtn('history', t('history'))}</div>
          {tab === 'lines' ? (
            <div role="tabpanel" id="xpi-bfp-lines" aria-labelledby="xpi-bf-lines" className="bx-tablewrap" data-part="bxbill.lines">
              <table className="bx-table xp-table">
                <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
                <tbody>{p.lines.map((l, i) => <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitCostMinor)}</td><td className="bx-muted">{t('accStock')}</td><td className="bx-num">{money(l.qty * l.unitCostMinor)}</td></tr>)}</tbody>
              </table>
              <dl className="xp-totals" data-part="bxbill.totals">
                <div><dt>{t('beforeVat')}</dt><dd>{money(b.subMinor)}</dd></div>
                <div><dt>{t('vat14')}</dt><dd>{money(b.vatMinor)}</dd></div>
                <div className="xp-grand"><dt>{t('total')}</dt><dd>{money(billGross(b))}</dd></div>
                <div><dt>{t('paidSoFar')}</dt><dd>{money(b.paidMinor)}</dd></div>
                <div className="xp-grand"><dt>{t('amountDue')}</dt><dd>{money(due)}</dd></div>
              </dl>
            </div>
          ) : tab === 'books' ? (
            <div role="tabpanel" id="xpi-bfp-books" aria-labelledby="xpi-bf-books" className="bx-tablewrap">
              <table className="bx-table xp-table">
                <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
                <tbody>
                  <tr><td>{t('accStock')}</td><td className="bx-num">{money(b.subMinor)}</td><td /></tr>
                  <tr><td>{t('accVatIn')}</td><td className="bx-num">{money(b.vatMinor)}</td><td /></tr>
                  <tr><td>{t('accPayable', { s: supName(d, b.supplierId) })}</td><td /><td className="bx-num">{money(billGross(b))}</td></tr>
                </tbody>
                <tfoot><tr><th scope="row">{t('total')}</th><td className="bx-num"><b>{money(billGross(b))}</b></td><td className="bx-num"><b>{money(billGross(b))}</b></td></tr></tfoot>
              </table>
              <p className="bx-small bx-muted">{t('booksLead')}</p>
            </div>
          ) : (
            <ol role="tabpanel" id="xpi-bfp-history" aria-labelledby="xpi-bf-history" className="xp-log">{history.map((x, i) => <li key={`${x.at}${i}`}><span className="xp-dot" aria-hidden="true" /><span>{x.text}</span><time className="bx-small bx-muted" dateTime={x.at}>{f.date(x.at)}</time></li>)}</ol>
          )}
        </section>
        <aside className="bx-panel xp-pad" data-part="bxbill.side" aria-labelledby="xpi-oth">
          <h2 className="bx-h3" id="xpi-oth">{t('otherOpen', { s: supName(d, b.supplierId) })}</h2>
          {others.length ? <ul className="xp-plain">{others.map((x) => <li key={x.id}><a href={`/bx/buy/bills/${x.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/bills/${x.id}`); }}>{x.number}</a><span className="bx-small bx-muted">{f.short(x.due)}</span><b className="bx-num">{whole(x.openMinor)}</b></li>)}</ul> : <p className="bx-muted">{t('noOtherOpen')}</p>}
          {others.length ? <p className="bx-small">{t('allOpenTotal', { amount: whole(others.reduce((s, x) => s + x.openMinor, 0) + due) })}</p> : null}
          <p className="bx-small bx-muted">{t('planLocal')}</p>
        </aside>
      </div>
    </div>
  );
}
