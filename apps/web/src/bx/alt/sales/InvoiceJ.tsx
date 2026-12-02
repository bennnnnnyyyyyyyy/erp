import { useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { ymd } from '../../data';
import type { AltProps } from '../kit';
import { allInvoices, invTotal, Lnk } from './shared';
import { paidOn } from './facts';
import { Missing } from './Missing';
import { custName, custOf, customerBalance, lateDays, StBadge, stOf, useI2 } from './i2shared';

// Invoice, version J: collect the money (guided). The page is the job of getting paid, in three steps: remind the customer (a message
// you can read, change and copy, with the amount and date filled in), record the payment (amount filled in, method, the app's date
// box), and see what changes (the invoice and the customer's balance). The sample saves nothing and says so. A paid invoice says
// "nothing to collect" and offers the receipt.
type Method = 'cash' | 'bank' | 'cheque' | 'wallet';
const METHODS: Method[] = ['cash', 'bank', 'cheque', 'wallet'];
const MW = { cash: 'mCash', bank: 'mBank', cheque: 'mCheque', wallet: 'mWallet' } as const;

export function InvoiceJ({ d, id, go }: AltProps) {
  const { t, f } = useI2();
  const list = allInvoices(d);
  const i = list.find((x) => x.id === id);
  const c = i ? custOf(d, i.customerId) : undefined;
  const msg0 = i ? t(i.status === 'overdue' ? 'remindLate' : 'remindSoon', { who: c?.contact ?? c?.name ?? '', no: i.number, amount: money(i.openMinor), date: f.date(i.due) }).trim() : '';
  const [text, setText] = useState(msg0);
  const [copied, setCopied] = useState(false);
  const [amount, setAmount] = useState(i ? (i.openMinor / 100).toFixed(2) : '');
  const [method, setMethod] = useState<Method>('bank');
  const [date, setDate] = useState(ymd(new Date()));
  const [done, setDone] = useState<null | { ok: boolean; text: string }>(null);
  if (!i) return <Missing go={go} to="/bx/sales/invoices" list="invoices" />;
  const st = stOf(i);
  const amt = Math.round(Number(amount.replace(/,/g, '')) * 100);
  const bad = !Number.isFinite(amt) || amt <= 0 ? t('errAmount') : amt > i.openMinor ? t('errTooMuch', { left: money(i.openMinor) }) : date > ymd(new Date()) ? t('errFuture') : null;
  const leftAfter = Math.max(0, i.openMinor - (bad ? 0 : amt));
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied(true); } catch { setCopied(false); } };
  const record = () => setDone(bad ? { ok: false, text: bad } : { ok: true, text: t('sampleSaved', { amount: money(amt), method: t(MW[method]) }) });

  return (
    <div className="bx-page bx-wide xs-i2-page">
      <header data-part="bxinvoice.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('invoices'), to: '/bx/sales/invoices' }, { label: i.number }]} />
        <div className="xs-i2-rtitle"><h1 className="bx-h1">{t('collectTitle', { no: i.number })}</h1><StBadge i={i} /></div>
      </header>
      <section className={`bx-panel xs-i2-hero ${st}`} data-part="bxinvoice.next">
        <div className="xs-i2-hero-main">
          <p className="xs-i2-hero-say">{st === 'paid' ? <><Icon name="check" size={18} />{t('nothingToCollect', { date: f.date(paidOn(i)) })}</>
            : <>{st === 'overdue' ? <Icon name="alert" size={18} /> : null}{t('collectSay', { amount: money(i.openMinor), who: custName(d, i.customerId) })}</>}</p>
          <p className="bx-small bx-muted">{st === 'paid' ? t('heroSub', { paid: money(i.paidMinor), total: money(invTotal(i)) })
            : st === 'overdue' ? t('lateSince', { days: lateDays(i), date: f.date(i.due) }) : t('dueOnDate', { date: f.date(i.due) })}</p>
        </div>
        <div className="xs-i2-hero-acts" data-part="bxinvoice.actions">
          {c?.phone ? <a className="bx-btn" href={`tel:${c.phone.replace(/\s/g, '')}`}><Icon name="phone" size={16} />{t('call')} <bdi>{c.phone}</bdi></a> : null}
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/invoices')}><Icon name="list" size={16} />{t('allInvoices')}</button>
        </div>
      </section>
      {st === 'paid' ? (
        <section className="bx-panel bx-pad" data-part="bxinvoice.general">
          <h2 className="bx-h3">{t('receipt')}</h2>
          <p>{t('receiptSay', { amount: money(i.paidMinor), date: f.date(paidOn(i)), who: custName(d, i.customerId) })}</p>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('printReceipt')}</button>
        </section>
      ) : (
        <ol className="xs-i2-collect" data-part="bxinvoice.general">
          <li className="bx-panel">
            <h2 className="bx-h3"><span className="xs-i2-num">1</span>{t('step1')}</h2>
            <p className="bx-small bx-muted">{t('step1Sub')}</p>
            <label className="xs-i2-field"><span>{t('message')}</span><textarea rows={5} maxLength={600} value={text} onChange={(e) => { setText(e.target.value); setCopied(false); }} /></label>
            <div className="xs-i2-row-btns">
              <button type="button" className="bx-btn" onClick={copy}><Icon name="file" size={16} />{copied ? t('copied') : t('copy')}</button>
              <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('sendWhatsapp')}</button>
            </div>
          </li>
          <li className="bx-panel">
            <h2 className="bx-h3"><span className="xs-i2-num">2</span>{t('step2')}</h2>
            <p className="bx-small bx-muted">{t('step2Sub')}</p>
            <label className="xs-i2-field"><span>{t('amountPaid')}</span><input inputMode="decimal" value={amount} maxLength={14} onChange={(e) => { setAmount(e.target.value.replace(/[^\d.,]/g, '')); setDone(null); }} aria-invalid={!!bad} /></label>
            {bad ? <p className="bx-small bx-bad" role="alert">{bad}</p> : null}
            <div className="xs-i2-field"><span id="xs-i2-m">{t('method')}</span>
              <div className="bx-seg" role="group" aria-labelledby="xs-i2-m">{METHODS.map((m) => <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)}>{t(MW[m])}</button>)}</div>
            </div>
            <label className="xs-i2-field"><span>{t('paidOnLabel')}</span><DateInput value={date} max={ymd(new Date())} onChange={(e) => { setDate(e.target.value); setDone(null); }} /></label>
            <button type="button" className="bx-btn bx-btn-yes" onClick={record}><Icon name="check" size={16} />{t('recordPayment')}</button>
            {done ? <p className={done.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{done.text}</p> : null}
          </li>
          <li className="bx-panel">
            <h2 className="bx-h3"><span className="xs-i2-num">3</span>{t('step3')}</h2>
            <p className="bx-small bx-muted">{t('step3Sub')}</p>
            <dl className="xs-i2-kvs one">
              <div className="xs-i2-kv"><dt>{t('invoiceWillBe')}</dt><dd>{leftAfter === 0 ? <b className="xs-i2-good">{t('stPaid')}</b> : t('stillLeft', { amount: money(leftAfter) })}</dd></div>
              <div className="xs-i2-kv"><dt>{t('customerOwes')}</dt><dd>{whole(customerBalance(i.customerId))} → <b>{whole(Math.max(0, customerBalance(i.customerId) - (bad ? 0 : amt)))}</b></dd></div>
            </dl>
            <p className="bx-small bx-muted">{t('step3Note')}</p>
            <p className="bx-small"><Lnk to={`/bx/sales/customers/${i.customerId}`} go={go}>{t('seeCustomer', { who: custName(d, i.customerId) })}</Lnk></p>
          </li>
        </ol>
      )}
      <p className="bx-small bx-muted">{t(i.order ? 'sampleInvoice' : 'sampleDirect')}</p>
    </div>
  );
}
