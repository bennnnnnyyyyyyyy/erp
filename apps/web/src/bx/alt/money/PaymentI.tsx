import { Icon } from '../../icons';
import { money } from '../../Shell';
import type { AltProps } from '../kit';
import { allPayments, cleared, docOf } from './facts';
import { invoices } from '../../areas/sales';
import { bills } from '../../areas/purchasing';
import { Amt, Cleared, PCrumbs, useP } from './m2pshared';

// Payment, version I: the chain. One compact line of facts, then the documents in the order they happened, each a link: for money
// in, the sales order, the invoice, this payment, the bank statement; for money out, the purchase order, the goods received, the
// bill, this payment, the bank statement. Each step says when, and what is still to come is shown as waiting.

type Step = { k: string; label: string; ref?: string; to?: string; at?: string; done: boolean; me?: boolean };

export function PaymentI({ d, id, go }: AltProps) {
  const { t, f } = useP();
  const p = allPayments(d).find((x) => x.id === id);
  if (!p) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{t('backToPayments')}</button></div>;
  const doc = docOf(d, p);
  const inbound = p.dir === 'in';
  const inv = inbound ? invoices(d).find((i) => i.id === doc?.id) : undefined;
  const bill = !inbound ? bills(d).find((b) => b.id === doc?.id) : undefined;
  const clearAt = new Date(new Date(p.date).getTime() + (p.method === 'cheque' ? 15 : 2) * 86_400_000).toISOString();
  const bankStep: Step = p.method === 'cash' ? { k: 'cash', label: t('stepCash'), at: p.date, done: true } : { k: 'bank', label: t('stepBank'), at: clearAt, done: cleared(p) };
  const steps: Step[] = inbound ? [
    ...(inv?.order ? [{ k: 'so', label: t('stepOrder'), ref: inv.order.number, to: `/bx/sales/orders/${inv.order.id}`, at: inv.order.createdAt, done: true }] : []),
    { k: 'inv', label: t('stepInvoice'), ref: p.docNumber, to: p.docTo, at: inv?.date, done: true },
    { k: 'pay', label: t('stepReceived'), ref: p.number, at: p.date, done: true, me: true },
    bankStep,
  ] : [
    ...(bill ? [{ k: 'po', label: t('stepPo'), ref: bill.po.number, to: `/bx/buy/orders/${bill.po.id}`, at: bill.po.createdAt, done: true }, { k: 'got', label: t('stepGoods'), at: bill.po.receivedAt ?? undefined, done: !!bill.po.receivedAt }] : []),
    { k: 'bill', label: t('stepBill'), ref: p.docNumber, to: p.docTo, at: bill?.date, done: true },
    { k: 'pay', label: t('stepPaid'), ref: p.number, at: p.date, done: true, me: true },
    bankStep,
  ];

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayment.title">
        <PCrumbs go={go} items={[{ label: t('payments'), to: '/bx/money/payments' }, { label: p.number }]} />
        <div className="xm2p-head"><h1 className="bx-h1">{p.number}</h1><Amt minor={inbound ? p.amountMinor : -p.amountMinor} strong /></div>
        <p className="xm2p-say" data-part="bxpayment.general">{p.party} · {t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque')} · {f.date(p.date)} · <Cleared p={p} /></p>
      </header>
      <ol className="bx-panel xm2p-chain" data-part="bxpayment.lines" aria-label={t('chain')}>
        {steps.map((s, n) => (
          <li key={s.k} className={`${s.done ? 'xm2p-done' : ''}${s.me ? ' xm2p-me' : ''}`}>
            <span className="xm2p-dot" aria-hidden="true">{s.done ? <Icon name="check" size={12} /> : n + 1}</span>
            <div>
              <b>{s.label}</b>{s.me ? <span className="bx-badge bx-badge-info xm2p-this">{t('thisOne')}</span> : null}
              <p className="bx-small">{s.ref ? (s.to ? <a href={s.to} onClick={(e) => { e.preventDefault(); if (s.to) go(s.to); }}>{s.ref}</a> : s.ref) : null}{s.ref && s.at ? ' · ' : ''}{s.at ? (s.done ? f.date(s.at) : t('expectedShort', { date: f.date(s.at) })) : null}</p>
            </div>
          </li>
        ))}
      </ol>
      {doc ? <p className="xm2p-say" data-part="bxpayment.side">{doc.openMinor ? t('docStillOpen', { no: doc.number, amount: money(doc.openMinor) }) : t('docClosed', { no: doc.number })}</p> : null}
      <p className="bx-small bx-muted">{t('sampleNote')}</p>
    </div>
  );
}
