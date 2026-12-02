import { useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { ymd } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useCompanyName } from '../kit';
import { billGross, chev, DAY, Missing, supExtra, Top, useSort } from './lib';
import { daysTo, Lk, supFacts, useP2S } from './p2sshared';

// bxsupplier I: the supplier statement as a paper, the way it is sent to or checked with the supplier. A period (from / to dates), the
// opening balance, every bill (we owe more) and payment (we owe less) with a running balance, and the closing balance. Beside it: what
// the balance is made of by due date, and a check against the balance on the supplier's own statement, with the difference in words.

type K = 'date' | 'doc' | 'owe' | 'paid' | 'bal';
type Row = { at: string; kind: 'bill' | 'payment'; no: string; to: string; ref: string; owe: number; paid: number };

export function SupI({ d, id, go }: AltProps) {
  const { t, ar } = useP2S();
  const f = useFmt();
  const T = useT();
  const company = useCompanyName() || T.t('sampleCompany');
  const today = ymd(new Date());
  const [from, setFrom] = useState(ymd(new Date(Date.now() - 60 * DAY)));
  const [to, setTo] = useState(today);
  const [theirs, setTheirs] = useState('');
  const so = useSort<K>('date');
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const x = supFacts(d, s);
  const at = d.suppliers.indexOf(s);
  const prev = d.suppliers[at - 1];
  const next = d.suppliers[at + 1];
  const rows: Row[] = [
    ...x.bills.map((b) => ({ at: b.date, kind: 'bill' as const, no: b.number, to: `/bx/buy/bills/${b.id}`, ref: t('billFor', { n: b.po.number }), owe: billGross(b), paid: 0 })),
    ...x.bills.filter((b) => b.paidMinor > 0 && b.paidAt).map((b) => ({ at: b.paidAt!, kind: 'payment' as const, no: b.number.replace('BILL', 'PAY'), to: `/bx/buy/bills/${b.id}`, ref: t('paymentFor', { n: b.number }), owe: 0, paid: b.paidMinor })),
  ].sort((a, b) => a.at.localeCompare(b.at) || (a.kind === 'payment' ? 1 : 0) - (b.kind === 'payment' ? 1 : 0));
  const fromMs = new Date(`${from}T00:00:00`).getTime();
  const toMs = new Date(`${to}T23:59:59`).getTime();
  const opening = rows.filter((r) => new Date(r.at).getTime() < fromMs).reduce((n, r) => n + r.owe - r.paid, 0);
  let run = opening;
  const inP = rows.filter((r) => { const m = new Date(r.at).getTime(); return m >= fromMs && m <= toMs; }).map((r, i) => { run += r.owe - r.paid; return { ...r, bal: run, i }; });
  const closing = run;
  const shown = so.sort(inP, { date: (r) => r.i, doc: (r) => r.no, owe: (r) => r.owe, paid: (r) => r.paid, bal: (r) => r.bal });
  // The opening balance sits at the oldest end and the closing balance at the newest end, whichever way the dates run. Sorted by
  // another column, the opening stays on top and the closing at the bottom.
  const newestFirst = so.key === 'date' && so.dir === 'desc';
  const edgeRow = (label: string, amount: number) => <tr className="xp2s-stmt-edge"><th scope="row" colSpan={4}>{label}</th><td className="bx-num"><b>{money(amount)}</b></td></tr>;
  const openingRow = edgeRow(t('openingOn', { date: f.date(`${from}T12:00:00`) }), opening);
  const closingRow = edgeRow(t('closingOn', { date: f.date(`${to}T12:00:00`) }), closing);
  // What the balance today is made of, by due date.
  const notYet = x.open.filter((b) => daysTo(b.due) > 7).reduce((n, b) => n + b.openMinor, 0);
  const week = x.open.filter((b) => daysTo(b.due) >= 0 && daysTo(b.due) <= 7).reduce((n, b) => n + b.openMinor, 0);
  const late = x.open.filter((b) => daysTo(b.due) < 0).reduce((n, b) => n + b.openMinor, 0);
  const ours = x.open.reduce((n, b) => n + b.openMinor, 0);
  const theirMinor = theirs.trim() === '' ? null : Math.round(Number(theirs.replace(/,/g, '')) * 100);
  const diff = theirMinor === null || Number.isNaN(theirMinor) ? null : theirMinor - ours;

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('statementKicker')} title={s.name}
        actions={<>
          <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/suppliers/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
          <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/suppliers/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />

      <div className="xp2s-bar">
        <label className="xp2s-field"><span>{t('fromDate')}</span><DateInput value={from} max={to} onChange={(e) => setFrom(e.target.value || from)} /></label>
        <label className="xp2s-field"><span>{t('toDate')}</span><DateInput value={to} min={from} max={today} onChange={(e) => setTo(e.target.value || to)} /></label>
        <div className="bx-seg" role="group" aria-label={t('period')}>
          {[30, 60, 90].map((n) => { const v = ymd(new Date(Date.now() - n * DAY)); return <button key={n} type="button" aria-pressed={from === v && to === today} onClick={() => { setFrom(v); setTo(today); }}>{t('lastNDays', { n })}</button>; })}
        </div>
      </div>

      <div className="xp2s-stmt-grid">
        <article className="xp2s-paper" data-part="bxsupplier.lines" aria-labelledby="xp2s-i-h">
          <header className="xp2s-paper-head">
            <div><p className="bx-kicker">{t('from')}</p><b>{company}</b></div>
            <div><p className="bx-kicker">{t('to')}</p><b>{s.name}</b><span className="bx-small bx-muted">{s.city} · {t('taxNo')} <bdi>{supExtra(s.id).tax}</bdi></span></div>
          </header>
          <h2 className="bx-h2 xp2s-paper-title" id="xp2s-i-h">{t('statementOf')}</h2>
          <p className="bx-muted bx-small">{t('periodWords', { from: f.date(`${from}T12:00:00`), to: f.date(`${to}T12:00:00`) })}</p>
          <div className="bx-tablewrap">
            <table className="bx-table xp2s-table xp2s-stmt">
              <thead><tr>
                {so.th('date', t('date'))}
                {so.th('doc', t('document'))}
                {so.th('owe', <span title={t('weOweMoreFull')}>{t('weOweMore')}</span>, true)}
                {so.th('paid', <span title={t('wePaidFull')}>{t('wePaid')}</span>, true)}
                {so.th('bal', <span title={t('balanceFull')}>{t('balance')}</span>, true)}
              </tr></thead>
              <tbody>
                {newestFirst ? closingRow : openingRow}
                {shown.map((r) => (
                  <tr key={`${r.no}${r.i}`} className={r.kind === 'payment' ? 'xp2s-row-pay' : undefined}>
                    <td className="xp2s-nowrap">{f.date(r.at)}</td>
                    <td><span className={`xp2s-doc xp2s-doc-${r.kind}`}>{t(r.kind === 'bill' ? 'docBill' : 'docPayment')}</span> <Lk go={go} to={r.to}>{r.no}</Lk><span className="xp2s-sub">{r.ref}</span></td>
                    <td className="bx-num xp2s-nowrap">{r.owe ? money(r.owe) : ''}</td>
                    <td className="bx-num xp2s-nowrap">{r.paid ? money(r.paid) : ''}</td>
                    <td className="bx-num xp2s-nowrap">{money(r.bal)}</td>
                  </tr>
                ))}
                {inP.length ? null : <tr><td colSpan={5} className="bx-muted">{t('nothingInPeriod')}</td></tr>}
                {newestFirst ? openingRow : closingRow}
              </tbody>
              <tfoot><tr>
                <th scope="row" colSpan={2}>{t('periodTotals')}</th>
                <td className="bx-num xp2s-nowrap">{money(inP.reduce((n, r) => n + r.owe, 0))}</td>
                <td className="bx-num xp2s-nowrap">{money(inP.reduce((n, r) => n + r.paid, 0))}</td>
                <td />
              </tr></tfoot>
            </table>
          </div>
          <p className="xp2s-says">{closing > 0 ? t('closingSays', { amount: whole(closing) }) : t('closingZero')}</p>
          <p className="bx-small bx-muted">{t('sortRunNote')}</p>
        </article>

        <aside className="xp2s-stmt-side" data-part="bxsupplier.side">
          <section className="bx-panel xp2s-pad" aria-labelledby="xp2s-i-made">
            <h2 className="bx-h3" id="xp2s-i-made">{t('balanceToday', { amount: whole(ours) })}</h2>
            <dl className="xp2s-age">
              <div className={late ? 'xp2s-age-bad' : undefined}><dt>{late ? <span className="xp2s-ic"><Icon name="alert" size={14} /></span> : null}{t('ageLate')}</dt><dd>{whole(late)}</dd></div>
              <div className={week ? 'xp2s-age-due' : undefined}><dt>{week ? <span className="xp2s-ic"><Icon name="clock" size={14} /></span> : null}{t('ageWeek')}</dt><dd>{whole(week)}</dd></div>
              <div><dt>{t('ageLater')}</dt><dd>{whole(notYet)}</dd></div>
            </dl>
            <p className="bx-small">{x.open.length ? x.open.map((b) => t('billDueLine', { n: b.number, amount: whole(b.openMinor), date: f.short(b.due) })).join(t('listSep')) : t('nothingDue')}</p>
            {ours > 0 ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : null}
          </section>
          <section className="bx-panel xp2s-pad" aria-labelledby="xp2s-i-check" data-part="bxsupplier.general">
            <h2 className="bx-h3" id="xp2s-i-check">{t('checkTitle')}</h2>
            <p className="bx-small bx-muted">{t('checkLead')}</p>
            <label className="xp2s-field xp2s-field-wide"><span>{t('theirBalance')}</span>
              <input type="text" inputMode="decimal" value={theirs} onChange={(e) => setTheirs(e.target.value.replace(/[^\d.,]/g, '').slice(0, 14))} placeholder="0" />
            </label>
            {diff === null ? null : diff === 0
              ? <p className="xp2s-check xp2s-check-ok" role="status"><span className="xp2s-ic"><Icon name="check" size={14} /></span>{t('checkSame')}</p>
              : <p className="xp2s-check xp2s-check-no" role="status"><span className="xp2s-ic"><Icon name="alert" size={14} /></span>{diff > 0 ? t('checkMore', { amount: whole(diff) }) : t('checkLess', { amount: whole(-diff) })}</p>}
            <p className="bx-small bx-muted">{t('checkNotSaved')}</p>
          </section>
        </aside>
      </div>
      <p className="bx-small bx-muted xp2s-foot">{t('sampleTerms')}</p>
    </div>
  );
}
