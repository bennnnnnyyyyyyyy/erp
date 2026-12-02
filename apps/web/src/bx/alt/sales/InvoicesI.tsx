import { useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allInvoices, daysTo, invTotal, type Invoice, Lnk, SortTh, useSort } from './shared';
import { paidOn } from './facts';
import { custName, inLast, lateDays, openSum, StBadge, useCount, useI2, Where } from './i2shared';

// Invoices, version I: by urgency. The list is cut into what to do about it: late, due this week, due later, paid in the last 30
// days, older. Each group says its count and its money and folds; the paid ones start folded, so the first screen is only money still
// to collect (critique: overdue was on no first-screen row). One bar on top splits the open money the same way, said in words.
// Every column sorts, newest first, inside each group. Each row has its next step (remind, record a payment, print).
type G = 'late' | 'week' | 'later' | 'paid30' | 'older';
type Col = 'number' | 'customer' | 'date' | 'due' | 'amount';
const GROUPS: G[] = ['late', 'week', 'later', 'paid30', 'older'];
const groupOf = (i: Invoice): G => (i.status === 'overdue' ? 'late' : i.status === 'unpaid' ? (daysTo(i.due) <= 7 ? 'week' : 'later') : inLast(paidOn(i), 30) ? 'paid30' : 'older');
const WORD = { late: 'gLate', week: 'gWeek', later: 'gLater', paid30: 'gPaid30', older: 'gOlder' } as const;

export function InvoicesI({ d, go }: AltProps) {
  const { t, f } = useI2();
  const count = useCount();
  const [open, setOpen] = useState<Record<G, boolean>>({ late: true, week: true, later: true, paid30: false, older: false });
  const { s: sort, by, press } = useSort<Col>('date');
  const all = allInvoices(d);
  const groups = GROUPS.map((g) => ({ g, list: all.filter((i) => groupOf(i) === g) }));
  const money3 = { late: openSum(groups[0]!.list), week: openSum(groups[1]!.list), later: openSum(groups[2]!.list) };
  const openAll = money3.late + money3.week + money3.later || 1;
  const sumOf = (g: G, l: Invoice[]) => (g === 'paid30' || g === 'older' ? l.reduce((s, i) => s + i.paidMinor, 0) : openSum(l));
  const th = (col: Col, label: Parameters<typeof t>[0], o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;
  const key = (i: Invoice, k: Col) => (k === 'number' ? i.number : k === 'customer' ? custName(d, i.customerId) : k === 'date' ? i.date : k === 'due' ? i.due : i.status === 'paid' ? i.paidMinor : i.openMinor);
  const next = (i: Invoice) => (i.status === 'overdue'
    ? <button type="button" className="bx-btn xs-i2-sm" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remindShort')}</button>
    : i.status === 'unpaid'
      ? <button type="button" className="bx-btn xs-i2-sm bx-btn-ghost" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={14} />{t('paidShort')}</button>
      : <button type="button" className="bx-btn xs-i2-sm bx-btn-ghost" onClick={() => go(`/bx/sales/invoices/${i.id}`)}><Icon name="print" size={14} />{t('print')}</button>);
  const pct = (n: number) => Math.round((n / openAll) * 100);
  const lateCust = new Set(groups[0]!.list.map((i) => i.customerId)).size;

  return (
    <div className="bx-page bx-wide xs-i2-page">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <h1 className="bx-h1">{t('invoices')}</h1>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('recordPayment')}</button>
      </div>
      <section className="bx-panel xs-i2-urg" data-part="bxinvoices.band" aria-label={t('openMoney')}>
        <p className="xs-i2-urg-say">{groups[0]!.list.length
          ? t('urgSay', { open: whole(money3.late + money3.week + money3.later), late: whole(money3.late), n: lateCust, week: whole(money3.week) })
          : t('urgSayNone', { open: whole(money3.week + money3.later), week: whole(money3.week) })}</p>
        <div className="xs-i2-urgbar" role="img" aria-label={t('urgBar', { late: pct(money3.late), week: pct(money3.week), later: pct(money3.later) })}>
          {(['late', 'week', 'later'] as const).map((k) => (money3[k] > 0 ? <i key={k} className={k} style={{ flexGrow: money3[k] }} /> : null))}
        </div>
        <p className="xs-i2-urgkey">
          <span><i className="late" />{t('gLate')} {whole(money3.late)} ({pct(money3.late)}%)</span>
          <span><i className="week" />{t('gWeek')} {whole(money3.week)} ({pct(money3.week)}%)</span>
          <span><i className="later" />{t('gLater')} {whole(money3.later)} ({pct(money3.later)}%)</span>
        </p>
      </section>
      <section className="bx-panel" data-part="bxinvoices.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs-i2-table xs-i2-gtable">
            <thead><tr>{th('number', 'number', { text: true })}{th('customer', 'customer', { text: true })}{th('date', 'invoiceDate')}{th('due', 'dueOn')}{th('amount', 'amountCol', { num: true })}<th scope="col">{t('status')}</th><th scope="col"><span className="bx-sr">{t('nextStep')}</span></th></tr></thead>
            {groups.map(({ g, list }) => (
              <tbody key={g} className={`xs-i2-g ${g}`}>
                <tr className="xs-i2-ghead">
                  <th scope="rowgroup" colSpan={7}>
                    <button type="button" aria-expanded={open[g]} onClick={() => setOpen({ ...open, [g]: !open[g] })}>
                      <Icon name={open[g] ? 'chevDown' : 'chevEnd'} size={14} />
                      <b>{t(WORD[g])}</b>
                      <span className="bx-muted">{count(list.length)}</span>
                      <span className="xs-i2-gsum bx-num">{g === 'paid30' || g === 'older' ? t('paidSum', { amount: whole(sumOf(g, list)) }) : t('openSum', { amount: whole(sumOf(g, list)) })}</span>
                    </button>
                  </th>
                </tr>
                {open[g] && !list.length ? <tr><td colSpan={7} className="bx-muted bx-small">{t(g === 'late' ? 'noneLate' : 'noneHere')}</td></tr> : null}
                {open[g] ? by(list, key).map((i) => (
                  <tr key={i.id} className={`xs-i2-row ${i.status === 'overdue' ? 'overdue' : ''}`}>
                    <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk>{g === 'late' ? <small className="xs-i2-sub bx-bad">{t('lateN', { n: lateDays(i) })}</small> : null}</td>
                    <td>{custName(d, i.customerId)}</td>
                    <td className="xs-i2-nowrap">{f.date(i.date)}</td>
                    <td className="xs-i2-nowrap"><Where i={i} /></td>
                    <td className="bx-num">{i.status === 'paid' ? money(i.paidMinor) : <b>{money(i.openMinor)}</b>}{i.status !== 'paid' && i.openMinor < invTotal(i) ? <small className="xs-i2-sub">{t('ofTotal', { total: money(invTotal(i)) })}</small> : null}</td>
                    <td><StBadge i={i} /></td>
                    <td className="xs-i2-end">{next(i)}</td>
                  </tr>
                )) : null}
              </tbody>
            ))}
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted">{t('amountColNote')} {t('sampleNote')}</p>
    </div>
  );
}
