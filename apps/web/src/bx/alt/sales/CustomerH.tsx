import { useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, DAY, daysFromNow, invoicesOf, StatusPill, tel, todayIso, useC2 } from './c2shared';
import { cityName, downloadCsv, type Invoice, useSort } from './shared';
import { Missing } from './Missing';

// A customer, version H (round 2, from Ben's pick B): the statement first. The critique: "no statement with a running balance". The
// page opens on the customer's account as a statement: what they owed at the start of the period, every invoice and every payment,
// and the balance after each one; at the end, what they owe today (the same figure as every other Sales page). Pick the period (90
// days, 6 months, all, or from a date). Every column sorts, newest first; the running balance is always worked out oldest to newest.
type Period = '90' | '180' | 'all' | 'from';
type Col = 'date' | 'doc' | 'due' | 'debit' | 'credit' | 'bal';
type Entry = { key: string; date: string; kind: 'inv' | 'pay'; inv: Invoice; debit: number; credit: number; bal: number };

export function CustomerH({ d, id, go }: AltProps) {
  const { t, ar } = useC2();
  const f = useFmt();
  const [period, setPeriod] = useState<Period>('90');
  const [from, setFrom] = useState(() => new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10));
  const [kind, setKind] = useState<'all' | 'inv' | 'pay'>('all');
  const { s, by, press } = useSort<Col>('date');
  const c = d.customers.find((x) => x.id === id);
  if (!c) return <Missing go={go} to="/bx/sales/customers" list="customers" />;
  const m = cmoney(c.id);
  const inv = invoicesOf(d, c.id);
  // Every invoice and every payment, oldest first, with the balance after each one.
  const raw = [
    ...inv.map((i) => ({ key: `i${i.id}`, date: i.date, kind: 'inv' as const, inv: i, debit: i.subMinor + i.vatMinor, credit: 0 })),
    ...inv.filter((i) => i.paidMinor > 0 && i.paidAt).map((i) => ({ key: `p${i.id}`, date: i.paidAt as string, kind: 'pay' as const, inv: i, debit: 0, credit: i.paidMinor })),
  ].sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'inv' ? -1 : 1));
  let run = 0;
  const all: Entry[] = raw.map((e) => { run += e.debit - e.credit; return { ...e, bal: run }; });
  const start = period === 'all' ? '' : period === 'from' ? from : new Date(Date.now() - Number(period) * DAY).toISOString().slice(0, 10);
  const inPeriod = all.filter((e) => !start || e.date.slice(0, 10) >= start);
  const before = all.filter((e) => start && e.date.slice(0, 10) < start);
  const opening = before.length ? before[before.length - 1]!.bal : 0;
  const invoiced = inPeriod.reduce((n, e) => n + e.debit, 0);
  const paid = inPeriod.reduce((n, e) => n + e.credit, 0);
  const closing = opening + invoiced - paid;
  const rows = by(inPeriod.filter((e) => kind === 'all' || e.kind === kind), (e, k) => (k === 'date' ? `${e.date}${e.kind === 'pay' ? 1 : 0}` : k === 'doc' ? e.inv.number : k === 'due' ? (e.kind === 'inv' ? e.inv.due : '') : k === 'debit' ? e.debit : k === 'credit' ? e.credit : e.bal));
  const PERIOD_KEY = { '90': 'p90', '180': 'p180', all: 'pAll', from: 'pFrom' } as const;
  const KIND_KEY = { all: 'kAll', inv: 'kInv', pay: 'kPay' } as const;
  const csv = () => downloadCsv(`statement-${c.name.replace(/\W+/g, '-')}.csv`, [[t('hDate'), t('hDoc'), t('hDue'), t('hDebit'), t('hCredit2'), t('hBal')], ...[...inPeriod].map((e) => [e.date.slice(0, 10), e.kind === 'inv' ? e.inv.number : t('payFor', { n: e.inv.number }), e.kind === 'inv' ? e.inv.due.slice(0, 10) : '', (e.debit / 100).toFixed(2), (e.credit / 100).toFixed(2), (e.bal / 100).toFixed(2)])]);

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers'), to: '/bx/sales/customers' }, { label: c.name }]} />
      <header className="xs-c2-sthead" data-part="bxcustomer.title">
        <div>
          <p className="bx-kicker">{t('statementOf')}</p>
          <h1 className="bx-h1">{c.name}</h1>
          <p className="bx-muted bx-small">{c.contact} · <a href={tel(c.phone)} className="xs-c2-tel"><Icon name="phone" size={14} /><bdi>{c.phone}</bdi></a> · {cityName(c.city, ar)} · {t('days30')}</p>
        </div>
        <StatusPill id={c.id} strong />
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomer.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/statement')}><Icon name="send" size={16} />{t('sendStatement')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('export')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
        <span className="bx-cmd-gap" />
        <span className="xs-c2-seglabel">
          <span className="bx-seg" role="group" aria-label={t('period')}>
            {(['90', '180', 'all', 'from'] as const).map((k) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)}>{t(PERIOD_KEY[k])}</button>)}
          </span>
          {period === 'from' ? <DateInput value={from} max={todayIso()} onChange={(e) => setFrom(e.target.value || from)} aria-label={t('fromDate')} /> : null}
        </span>
      </div>
      <section className="xs-c2-stsum" data-part="bxcustomer.totals" aria-label={t('stSummary')}>
        <div><span>{start ? t('openingOn', { date: f.date(start) }) : t('openingAll')}</span><b className="bx-num">{money(opening)}</b></div>
        <span className="xs-c2-op" aria-hidden="true">+</span>
        <div><span>{t('invoicedIn')}</span><b className="bx-num">{money(invoiced)}</b></div>
        <span className="xs-c2-op" aria-hidden="true">−</span>
        <div><span>{t('paidIn')}</span><b className="bx-num">{money(paid)}</b></div>
        <span className="xs-c2-op" aria-hidden="true">=</span>
        <div className="xs-c2-stsum-end"><span>{t('owesToday')}</span><b className="bx-num">{money(closing)}</b></div>
      </section>
      <p className="xs-c2-says" data-part="bxcustomer.next">
        {t('stSays', { inv: whole(invoiced), paid: whole(paid), owes: whole(closing) })}{' '}
        {m.late > 0 ? <b className="bx-bad"><Icon name="alert" size={12} />{t('lateWords', { amount: whole(m.late), n: m.days })}.</b> : <span>{t('nothingLate')}.</span>}
        {closing !== m.bal ? <> <span className="bx-muted">{t('stCheck')}</span></> : null}
      </p>
      <section className="bx-panel xs-c2-tablebox" data-part="bxcustomer.lines">
        <div className="xs-c2-panelhead">
          <h2 className="bx-h3">{t('stLines')}</h2>
          <span className="bx-seg" role="group" aria-label={t('show')}>
            {(['all', 'inv', 'pay'] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{t(KIND_KEY[k])}</button>)}
          </span>
        </div>
        <div className="bx-tablewrap">
          <table className="bx-table xs-c2-table xs-c2-sttable">
            <thead><tr>
              <C2Th col="date" s={s} press={press} label={t('hDate')} />
              <C2Th col="doc" s={s} press={press} label={t('hDoc')} full={t('hDocFull')} text />
              <C2Th col="due" s={s} press={press} label={t('hDue')} full={t('hDueFull')} />
              <C2Th col="debit" s={s} press={press} label={t('hDebit')} full={t('hDebitFull')} num />
              <C2Th col="credit" s={s} press={press} label={t('hCredit2')} full={t('hCreditFull2')} num />
              <C2Th col="bal" s={s} press={press} label={t('hBal')} full={t('hBalFull')} num />
            </tr></thead>
            <tbody>
              {rows.map((e) => {
                const late = e.kind === 'inv' && e.inv.status === 'overdue';
                return (
                  <tr key={e.key} className={`${e.kind === 'pay' ? 'xs-c2-pay' : ''}${late ? ' xs-c2-row-late' : ''}`}>
                    <td className="xs-c2-nowrap">{f.date(e.date)}</td>
                    <td>
                      {e.kind === 'inv' ? <a href={`/bx/sales/invoices/${e.inv.id}`} className="xs-c2-name" onClick={(ev) => { ev.preventDefault(); go(`/bx/sales/invoices/${e.inv.id}`); }}>{t('invNo', { n: e.inv.number })}</a> : <span className="xs-c2-paylabel"><Icon name="wallet" size={14} />{t('payFor', { n: e.inv.number })}</span>}
                      {late ? <span className="xs-c2-sub bx-bad">{t('lateN', { n: Math.max(1, -daysFromNow(e.inv.due)) })}</span> : null}
                    </td>
                    <td className="xs-c2-nowrap">{e.kind === 'inv' ? f.date(e.inv.due) : '—'}</td>
                    <td className="bx-num">{e.debit ? money(e.debit) : ''}</td>
                    <td className="bx-num">{e.credit ? money(e.credit) : ''}</td>
                    <td className="bx-num"><b>{money(e.bal)}</b></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr><th scope="row" colSpan={3}>{t('stTotals')}</th><td className="bx-num"><b>{money(invoiced)}</b></td><td className="bx-num"><b>{money(paid)}</b></td><td className="bx-num"><b>{money(closing)}</b></td></tr>
            </tfoot>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('stEmpty')}</p> : null}
        <p className="bx-small bx-muted xs-c2-pad">{t('balNote')}</p>
      </section>
      <aside className="xs-c2-stside" data-part="bxcustomer.side">
        <section className="bx-panel xs-c2-pad">
          <h2 className="bx-h3">{t('creditTitle')}</h2>
          <CreditLine id={c.id} />
          <CreditExplain />
        </section>
      </aside>
    </div>
  );
}
