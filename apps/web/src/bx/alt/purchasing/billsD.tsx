import { DateInput } from '../../../components/DateInput';
import { useMemo, useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { type Bill, BillBadge, billAmt, bills, DAY, daysFrom, supName, Top } from './lib';
import { useOW } from './wordsOrders';

// bxbills D: Dynamics 365-style payment proposal. The person says "bills due by this date" and "spend no more than this"; the page
// proposes which bills to pay (oldest due first), the person can change the ticks, then makes the payment run. Tiles above count what
// is past due, due this week and later.

const ymd = (iso: string) => iso.slice(0, 10);
type SortKey = 'proposal' | 'supplier' | 'number' | 'due' | 'status' | 'amount';

export function BillsD({ d, go }: AltProps) {
  const { t, n: pl } = useOW();
  const [sort, setSort] = useState<{ k: SortKey; up: boolean }>({ k: 'proposal', up: true });
  const f = useFmt();
  const all = useMemo(() => bills(d), [d]);
  const open = all.filter((b) => b.status !== 'paid').sort((a, b) => a.due.localeCompare(b.due));
  const [by, setBy] = useState(() => ymd(new Date(Date.now() + 7 * DAY).toISOString()));
  const [cap, setCap] = useState('');
  const [sup, setSup] = useState('');
  const [picked, setPicked] = useState<string[] | null>(null);
  const [made, setMade] = useState<{ ids: string[]; total: number } | null>(null);
  const capMinor = Number(cap.replace(/[^0-9.]/g, '')) * 100 || 0;
  const pool = open.filter((b) => (!sup || b.supplierId === sup) && !made?.ids.includes(b.id));
  const statusRank = (b: Bill) => (b.status === 'overdue' ? 0 : 1);
  const shown = sort.k === 'proposal' ? pool : [...pool].sort((a, b) => {
    const v = sort.k === 'supplier' ? supName(d, a.supplierId).localeCompare(supName(d, b.supplierId)) : sort.k === 'number' ? a.number.localeCompare(b.number)
      : sort.k === 'status' ? statusRank(a) - statusRank(b) : sort.k === 'amount' ? billAmt(a) - billAmt(b) : a.due.localeCompare(b.due);
    return (sort.up ? v : -v) || a.due.localeCompare(b.due);
  });
  const th = (k: SortKey, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xp-o-sort" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : k !== 'amount' })}>{label}<span className="xp-o-arrow" aria-hidden="true">{sort.k === k ? (sort.up ? '▲' : '▼') : '↕'}</span></button>
    </th>
  );
  const propose = () => {
    let left = capMinor || Number.MAX_SAFE_INTEGER;
    const ids: string[] = [];
    for (const b of pool) if (ymd(b.due) <= by && billAmt(b) <= left) { ids.push(b.id); left -= billAmt(b); }
    return ids;
  };
  const ticks = picked ?? propose();
  const sel = pool.filter((b) => ticks.includes(b.id));
  const total = sel.reduce((s, b) => s + billAmt(b), 0);
  const toggle = (id: string) => setPicked(ticks.includes(id) ? ticks.filter((x) => x !== id) : [...ticks, id]);
  const tile = (label: string, n: number, amt: number, tone = '') => <div className={`xp-o-tile static ${tone}`}><b>{whole(amt)}</b><span>{label} · {pl('bill', n)}</span></div>;
  const past = open.filter((b) => daysFrom(b.due) < 0);
  const week = open.filter((b) => daysFrom(b.due) >= 0 && daysFrom(b.due) <= 7);
  const later = open.filter((b) => daysFrom(b.due) > 7);
  let run = 0;

  return (
    <div className="bx-page xp-o-page bx-wide">
      <Top screen="bxbills" go={go} crumbs={[{ label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('bills') }]} title={t('paymentProposal')} sub={t('proposalLead')}
        actions={<button type="button" className="bx-btn" onClick={() => go('/bx/money/payments?view=out')}><Icon name="wallet" size={16} />{t('payments')}</button>} />
      <div className="xp-o-tiles" data-part="bxbills.band">
        {tile(t('pastDue'), past.length, past.reduce((s, b) => s + billAmt(b), 0), past.length ? 'bad' : '')}
        {tile(t('dueThisWeek'), week.length, week.reduce((s, b) => s + billAmt(b), 0))}
        {tile(t('dueLater'), later.length, later.reduce((s, b) => s + billAmt(b), 0))}
        {tile(t('paidBills'), all.length - open.length, all.filter((b) => b.status === 'paid').reduce((s, b) => s + billAmt(b), 0), 'ok')}
      </div>
      {made ? <p className="bx-note bx-note-ok" role="status">{t('runMade', { bills: pl('bill', made.ids.length), amount: whole(made.total) })} <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/money/payments?view=out')}>{t('seePayments')}</button></p> : null}
      <div className="xp-o-proposal">
        <form className="bx-panel xp-o-pad xp-o-criteria" data-part="bxbills.filters" onSubmit={(e) => { e.preventDefault(); setPicked(null); }} aria-label={t('rules')}>
          <h2 className="bx-h3">{t('rules')}</h2>
          <label>{t('dueBy')}<DateInput value={by} onChange={(e) => { setBy(e.target.value); setPicked(null); }} /></label>
          <label>{t('cashLimit')}<input inputMode="decimal" value={cap} onChange={(e) => { setCap(e.target.value); setPicked(null); }} placeholder={t('noLimit')} /></label>
          <label>{t('supplier')}<select value={sup} onChange={(e) => { setSup(e.target.value); setPicked(null); }}><option value="">{t('allSuppliers')}</option>{d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
          <button type="submit" className="bx-btn">{t('proposeAgain')}</button>
          <p className="bx-small bx-muted">{t('proposalRule')}</p>
        </form>
        <section className="bx-panel" data-part="bxbills.table" aria-label={t('openBills')}>
          <div className="bx-tablewrap">
            <table className="bx-table xp-o-table">
              <thead><tr><th scope="col" className="xp-o-tick"><span className="bx-sr">{t('select')}</span></th>{th('supplier', t('supplier'))}{th('number', t('number'))}{th('due', t('dueOn'))}{th('status', t('status'))}{th('amount', t('amount'), true)}<th scope="col" className="bx-num" aria-sort={sort.k === 'proposal' ? 'ascending' : 'none'}><button type="button" className="xp-o-sort" onClick={() => setSort({ k: 'proposal', up: true })}>{t('runningTotal')}<span className="xp-o-arrow" aria-hidden="true">{sort.k === 'proposal' ? '▲' : '↕'}</span></button></th></tr></thead>
              <tbody>{shown.map((b) => {
                const on = ticks.includes(b.id);
                if (on) run += billAmt(b);
                const n = daysFrom(b.due);
                return (
                  <tr key={b.id} className={on ? 'xp-o-picked' : undefined}>
                    <td className="xp-o-tick"><input type="checkbox" checked={on} onChange={() => toggle(b.id)} aria-label={t('selectN', { n: b.number })} /></td>
                    <td>{supName(d, b.supplierId)}</td>
                    <td><a className="xp-o-link" href={`/bx/buy/bills/${b.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/bills/${b.id}`); }}>{b.number}</a></td>
                    <td className="xp-o-date">{f.date(b.due)} <span className={`bx-small ${n < 0 ? 'bx-bad' : 'bx-muted'}`}>({n < 0 ? t('daysLate', { days: pl('day', -n) }) : n === 0 ? t('dueToday') : t('inNDays', { days: pl('day', n) })})</span></td>
                    <td><BillBadge s={b.status} part={b.part} /></td>
                    <td className="bx-num">{whole(billAmt(b))}</td>
                    <td className="bx-num bx-muted">{on ? whole(run) : '—'}</td>
                  </tr>
                );
              })}
              {pool.length ? null : <tr><td colSpan={7} className="bx-muted">{t('nothingToPay')}</td></tr>}</tbody>
            </table>
          </div>
          <footer className="xp-o-run-foot" data-part="bxbills.actions">
            <span><b>{t('nSelected', { n: pl('bill', sel.length) })}</b> · {whole(total)}{capMinor ? <span className="bx-muted"> · {t('leftOfLimit', { amount: whole(Math.max(0, capMinor - total)) })}</span> : null}</span>
            <span className="xp-o-grow" />
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPicked([])}>{t('clear')}</button>
            <button type="button" className="bx-btn bx-btn-primary" disabled={!sel.length} onClick={() => { setMade({ ids: [...(made?.ids ?? []), ...sel.map((b) => b.id)], total: (made?.total ?? 0) + total }); setPicked(null); }}>
              <Icon name="wallet" size={16} />{t('makeRun')}
            </button>
          </footer>
        </section>
      </div>
      <p className="bx-small bx-muted xp-o-foot">{t('runLocal')}</p>
    </div>
  );
}
