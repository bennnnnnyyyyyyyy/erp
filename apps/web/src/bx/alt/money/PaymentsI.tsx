import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import type { AltProps } from '../kit';
import { allPayments, dayKey, sum } from './facts';
import { Amt, PCrumbs, useP } from './m2pshared';

// Payments, version I: the cash book. Day by day, newest first: what came in, what went out, the day's net and the money left at the
// end of the day. The last column is the net so far in the period, from the payments alone (the book balance is not mixed in). A day opens to its payments. One sentence on top says the period; the days with the biggest outflow stand out.
type Range = 14 | 30 | 60;

export function PaymentsI({ d, go }: AltProps) {
  const { t, ar, f } = useP();
  const [range, setRange] = useState<Range>(30);
  const [open, setOpen] = useState<string | null>(null);
  const all = allPayments(d);
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: range }, (_, k) => {
    const day = new Date(start.getTime() - k * 86_400_000);
    const key = dayKey(day.toISOString());
    const ps = all.filter((p) => dayKey(p.date) === key);
    return { key, day: day.toISOString(), ps, in: sum(ps.filter((p) => p.dir === 'in'), (p) => p.amountMinor), out: sum(ps.filter((p) => p.dir === 'out'), (p) => p.amountMinor) };
  });
  // Net so far in the period, from the oldest day up (the payments alone: no mixing with the book balance).
  let run = 0;
  const withBal = [...days].reverse().map((x) => { run += x.in - x.out; return { ...x, end: run }; }).reverse();
  const shown = withBal.filter((x) => x.ps.length);
  const totIn = sum(days, (x) => x.in), totOut = sum(days, (x) => x.out);
  const bigOut = Math.max(...days.map((x) => x.out), 0);

  return (
    <div className="bx-page bx-wide xm2p-page">
      <header data-part="bxpayments.title">
        <PCrumbs go={go} items={[{ label: t('payments') }]} />
        <div className="xm2p-head"><h1 className="bx-h1">{t('cashBook')}</h1>
          <div className="xm2p-acts" data-part="bxpayments.actions">
            <div className="bx-seg" role="group" aria-label={t('period')}>{([14, 30, 60] as Range[]).map((r) => <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>{t('lastNDays', { n: r })}</button>)}</div>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="plus" size={16} />{t('record')}</button>
          </div></div>
        <p className="xm2p-say" data-part="bxpayments.band">{t('bookSay', { n: range, in: money(totIn), out: money(totOut) })}</p>
      </header>
      <section className="bx-panel" data-part="bxpayments.table">
        <div className="bx-tablewrap">
          <table className="bx-table xm2p-table xm2p-book">
            <thead><tr><th scope="col">{t('day')}</th><th scope="col" className="bx-num">{t('moneyIn')}</th><th scope="col" className="bx-num">{t('moneyOut')}</th><th scope="col" className="bx-num">{t('dayNet')}</th><th scope="col" className="bx-num">{t('endOfDay')}</th></tr></thead>
            <tbody>{shown.map((x) => {
              const on = open === x.key;
              return [
                <tr key={x.key} className={`xm2p-day${x.out === bigOut && bigOut > 0 ? ' xm2p-r-big' : ''}${on ? ' xm2p-on' : ''}`}>
                  <td><button type="button" className="xm2p-open" aria-expanded={on} onClick={() => setOpen(on ? null : x.key)}><Icon name={on ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} /><b>{f.date(x.day)}</b><span className="bx-muted"> · {t('paymentsN', { n: x.ps.length })}</span></button></td>
                  <td className="bx-num">{x.in ? <Amt minor={x.in} /> : <span className="bx-muted">—</span>}</td>
                  <td className="bx-num">{x.out ? <Amt minor={-x.out} /> : <span className="bx-muted">—</span>}{x.out === bigOut && bigOut > 0 ? <small className="xm2p-sub">{t('biggestOut')}</small> : null}</td>
                  <td className="bx-num"><Amt minor={x.in - x.out} strong /></td>
                  <td className="bx-num"><Amt minor={x.end} strong /></td>
                </tr>,
                on ? x.ps.map((p) => (
                  <tr key={p.id} className="xm2p-sub-row" onClick={() => go(`/bx/money/payments/${p.id}`)}>
                    <td><a href={`/bx/money/payments/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/money/payments/${p.id}`); }}>{p.number}</a> · {p.party} · <span className="bx-muted">{p.docNumber}</span></td>
                    <td className="bx-num">{p.dir === 'in' ? <Amt minor={p.amountMinor} /> : null}</td>
                    <td className="bx-num">{p.dir === 'out' ? <Amt minor={-p.amountMinor} /> : null}</td>
                    <td /><td />
                  </tr>
                )) : null,
              ];
            })}</tbody>
            <tfoot><tr><td>{t('totalDays', { n: range })}</td><td className="bx-num"><Amt minor={totIn} /></td><td className="bx-num"><Amt minor={-totOut} /></td><td className="bx-num"><Amt minor={totIn - totOut} strong /></td><td className="bx-num"><Amt minor={totIn - totOut} strong /></td></tr></tfoot>
          </table>
        </div>
        {!shown.length ? <p className="bx-empty">{t('noneMatch')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('bookNote')} {t('sampleNote')}</p>
    </div>
  );
}
