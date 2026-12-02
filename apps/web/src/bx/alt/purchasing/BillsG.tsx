import { useState } from 'react';
import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { type Bill, billGross, bills, chev, daysFrom, supName, To, useSort } from './lib';
import { BStBadge, BWhere, inLast, openSum, paidSum, useB } from './p2bshared';

// Supplier bills, version G: the pay run. Bills had no pick (Ben disliked A-C), so this is built on his patterns: what needs paying
// stands out, money first, sortable. The open bills come first (soonest due at the top), each with a tick box; a bar keeps the running
// total of what you ticked and offers "Pay the ticked bills" (paying is not built yet: the sample says so and saves nothing). Paid bills
// sit below, folded.
type Col = 'number' | 'supplier' | 'due' | 'left' | 'total';

export function BillsG({ d, go }: AltProps) {
  const { t, ar, f } = useB();
  const all = bills(d);
  const open = all.filter((b) => b.status !== 'paid');
  const paid = all.filter((b) => b.status === 'paid');
  const [ticked, setTicked] = useState<Set<string>>(() => new Set(open.filter((b) => daysFrom(b.due) <= 7).map((b) => b.id)));
  const [msg, setMsg] = useState<string | null>(null);
  const [showPaid, setShowPaid] = useState(false);
  const s = useSort<Col>('due', 'asc');
  const get: Record<Col, (b: Bill) => string | number> = { number: (b) => b.number, supplier: (b) => supName(d, b.supplierId), due: (b) => b.due, left: (b) => b.openMinor, total: (b) => billGross(b) };
  const rows = s.sort(open, get);
  const pick = open.filter((b) => ticked.has(b.id));
  const week = open.filter((b) => daysFrom(b.due) <= 7);
  const late = open.filter((b) => b.status === 'overdue');
  const flip = (id: string) => { const n = new Set(ticked); if (n.has(id)) n.delete(id); else n.add(id); setTicked(n); setMsg(null); };
  const allOn = pick.length === open.length && open.length > 0;
  const paid30 = all.filter((b) => b.paidMinor > 0 && inLast(b.paidAt, 30));

  return (
    <div className="bx-page bx-wide xp2b-page">
      <header data-part="bxbills.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('purchasing') }, { label: t('bills') }]} />
        <h1 className="bx-h1">{t('payRunTitle')}</h1>
        <p className="xp2b-say">{t('payRunSay', { amount: whole(openSum(open)), n: open.length, week: whole(openSum(week)) })}{late.length ? <b className="bx-bad"> {t('lateSay', { amount: whole(openSum(late)), n: late.length })}</b> : <> {t('noneLate')}</>}</p>
      </header>
      <section className="bx-panel" data-part="bxbills.table">
        <div className="bx-tablewrap">
          <table className="bx-table xp2b-table">
            <thead><tr>
              <th scope="col" className="xp2b-tick"><input type="checkbox" checked={allOn} aria-label={t('tickAll')} onChange={() => { setTicked(allOn ? new Set() : new Set(open.map((b) => b.id))); setMsg(null); }} /></th>
              {s.th('number', t('number'))}{s.th('supplier', t('supplier'))}{s.th('due', t('dueOn'))}{s.th('total', t('total'), true)}{s.th('left', t('leftToPay'), true)}<th scope="col">{t('status')}</th>
            </tr></thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className={`xp2b-row${b.status === 'overdue' ? ' xp2b-r-late' : daysFrom(b.due) <= 7 ? ' xp2b-r-soon' : ''}${ticked.has(b.id) ? ' xp2b-r-on' : ''}`}>
                  <td className="xp2b-tick"><input type="checkbox" checked={ticked.has(b.id)} onChange={() => flip(b.id)} aria-label={t('tickOne', { no: b.number })} /></td>
                  <td><To go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</To><small className="xp2b-sub">{f.short(b.date)} · {b.po.number}</small></td>
                  <td>{supName(d, b.supplierId)}</td>
                  <td className="xp2b-nowrap"><BWhere b={b} /><small className="xp2b-sub">{f.date(b.due)}</small></td>
                  <td className="bx-num bx-muted">{money(billGross(b))}</td>
                  <td className="bx-num"><b>{money(b.openMinor)}</b></td>
                  <td><BStBadge b={b} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!open.length ? <p className="bx-empty">{t('nothingToPay')}</p> : null}
      </section>
      <div className="xp2b-paybar" data-part="bxbills.actions" role="region" aria-label={t('payBar')}>
        <p><b>{t('tickedN', { n: pick.length })}</b> · <span className="bx-num">{money(openSum(pick))}</span>{pick.length ? <span className="bx-muted"> · {t('fromSuppliers', { n: new Set(pick.map((b) => b.supplierId)).size })}</span> : null}</p>
        <button type="button" className="bx-btn bx-btn-primary" disabled={!pick.length} onClick={() => setMsg(t('paySample', { amount: money(openSum(pick)), n: pick.length }))}><Icon name="wallet" size={16} />{t('payTicked')}</button>
      </div>
      {msg ? <p className="bx-note bx-note-info" role="status">{msg}</p> : null}
      <section className="bx-panel xp2b-fold" data-part="bxbills.side">
        <button type="button" className="xp2b-foldhead" aria-expanded={showPaid} onClick={() => setShowPaid(!showPaid)}>
          <Icon name={showPaid ? 'chevDown' : chev(ar, 'fwd')} size={14} /><b>{t('paidBills')}</b><span className="bx-muted">{t('billsN', { n: paid.length })} · {t('paid30', { amount: whole(paidSum(paid30)) })}</span>
        </button>
        {showPaid ? (
          <ul className="xp2b-plist">{[...paid].sort((a, b) => (b.paidAt ?? '').localeCompare(a.paidAt ?? '')).map((b) => (
            <li key={b.id}><To go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</To><span>{supName(d, b.supplierId)}</span><span className="bx-muted">{b.paidAt ? f.date(b.paidAt) : '—'}</span><span className="bx-num">{money(billGross(b))}</span></li>
          ))}</ul>
        ) : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleBills')}</p>
    </div>
  );
}
