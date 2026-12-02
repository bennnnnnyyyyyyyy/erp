import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { billGross, bills, itemName, Missing, receivedQty, supName, To } from './lib';
import { BStBadge, bSt, useB } from './p2bshared';

// Supplier bill, version H: the three-way check. Before paying, put side by side what we ordered, what arrived and what the supplier
// billed, line by line, and say any difference in words ("15 cartons billed but not received: EGP 277.50"). The verdict on top says
// whether the bill is safe to pay in full, or what to hold back. "OK to pay" is a sample action (paying is not built): it says so.
// Sample: the supplier bills the full ordered quantity at the order's price; what arrived comes from the received order.

export function BillH({ d, id, go }: AltProps) {
  const { t, ar, f } = useB();
  const [msg, setMsg] = useState<string | null>(null);
  const b = bills(d).find((x) => x.id === id);
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const rows = b.po.lines.map((l, i) => {
    const got = receivedQty(b.po, i);
    const billed = l.qty;
    const diff = billed - got;
    return { i, l, got, billed, diff, extra: diff * l.unitCostMinor };
  });
  const bad = rows.filter((r) => r.diff !== 0);
  const hold = bad.reduce((s, r) => s + r.extra, 0);
  const holdVat = Math.round(hold * 0.14);
  const st = bSt(b);

  return (
    <div className="bx-page bx-wide xp2b-page">
      <header data-part="bxbill.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} />
        <p className="bx-kicker">{t('matchKicker')}</p>
        <div className="xp2b-rtitle"><h1 className="bx-h1">{b.number} · {supName(d, b.supplierId)}</h1><BStBadge b={b} /></div>
      </header>
      <section className={`bx-panel xp2b-verdict ${bad.length ? 'xp2b-v-bad' : 'xp2b-v-ok'}`} data-part="bxbill.next">
        <span className="xp2b-ic"><Icon name={bad.length ? 'alert' : 'check'} size={22} /></span>
        <div>
          <p className="xp2b-hero-say">{bad.length ? t('matchBad', { n: bad.length, amount: money(hold + holdVat) }) : t('matchOk')}</p>
          <p className="bx-small">{st === 'paid' ? t('matchPaid', { date: f.date(b.paidAt ?? b.due) }) : bad.length ? t('matchBadSub', { pay: money(Math.max(0, b.openMinor - hold - holdVat)) }) : t('matchOkSub', { amount: money(b.openMinor) })}</p>
        </div>
        {st !== 'paid' ? <button type="button" className={`bx-btn ${bad.length ? '' : 'bx-btn-yes'}`} data-part="bxbill.actions" onClick={() => setMsg(t('okSample'))}><Icon name="check" size={16} />{bad.length ? t('okPart') : t('okPay')}</button> : null}
      </section>
      {msg ? <p className="bx-note bx-note-info" role="status">{msg}</p> : null}
      <section className="bx-panel" data-part="bxbill.lines">
        <div className="bx-tablewrap">
          <table className="bx-table xp2b-table xp2b-match">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('ordered')}</th><th scope="col" className="bx-num">{t('arrived')}</th><th scope="col" className="bx-num">{t('billed')}</th><th scope="col" className="bx-num">{t('unitCost')}</th><th scope="col">{t('check')}</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.i} className={r.diff ? 'xp2b-r-late' : undefined}>
                <td>{itemName(d, r.l.itemId, ar)}</td>
                <td className="bx-num">{r.l.qty}</td>
                <td className="bx-num">{r.got}</td>
                <td className="bx-num">{r.billed}</td>
                <td className="bx-num">{money(r.l.unitCostMinor)}<small className="xp2b-sub">{t('sameAsOrder')}</small></td>
                <td>{r.diff ? <span className="xp2b-where xp2b-w-late"><span className="xp2b-ic"><Icon name="alert" size={13} /></span>{t('lineShort', { n: r.diff, amount: money(r.extra) })}</span> : <span className="xp2b-where xp2b-w-paid"><span className="xp2b-ic"><Icon name="check" size={13} /></span>{t('lineOk')}</span>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <div className="xp2b-three" data-part="bxbill.side">
        <section className="bx-panel bx-pad"><p className="bx-kicker">{t('ordered')}</p><p><To go={go} to={`/bx/buy/orders/${b.po.id}`}>{b.po.number}</To></p><p className="bx-small bx-muted">{f.date(b.po.createdAt)}</p></section>
        <section className="bx-panel bx-pad"><p className="bx-kicker">{t('arrived')}</p><p>{b.po.receivedAt ? f.date(b.po.receivedAt) : '—'}</p><p className="bx-small bx-muted">{t('intoStock')}</p></section>
        <section className="bx-panel bx-pad" data-part="bxbill.totals"><p className="bx-kicker">{t('billed')}</p><p><b>{money(billGross(b))}</b></p><p className="bx-small bx-muted">{t('billSub', { sub: money(b.subMinor), vat: money(b.vatMinor) })}</p></section>
      </div>
      <p className="bx-small bx-muted">{t('matchNote')} {t('sampleBill')}</p>
    </div>
  );
}
