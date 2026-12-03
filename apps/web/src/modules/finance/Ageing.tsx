import { useState } from 'react';
import { formatMoney } from '@erp/shared';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { formatDay } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Notice, useNotice } from '../accounting/common';

// Ageing (Grant's report list, report 4, 3 Dec 2026): what we still owe suppliers (or customers still owe us) today, by days overdue.
// The same open items as the payment form (fin_open_items). Working page: function first, the new UI decides the look.

const BUCKETS = ['not_due', '1_30', '31_60', '61_90', 'over_90'] as const;
type Bucket = (typeof BUCKETS)[number];
const BUCKET_LABEL: Record<Bucket, string> = { not_due: 'Not due yet', '1_30': '1-30 days', '31_60': '31-60 days', '61_90': '61-90 days', over_90: 'Over 90 days' };
type Row = { partyId: string | null; partyName: string | null; currency: string; buckets: Record<Bucket, number>; totalMinor: number; items: number };
type Answer = { direction: 'in' | 'out'; today: string; rows: Row[] };

export function AgeingPage() {
  const session = useSession();
  const [direction, setDirection] = useState<'out' | 'in'>('out');
  const data = useLoad(() => api<Answer>(`/v1/finance/ageing?direction=${direction}`));
  const { message, busy, run } = useNotice();
  const m = (v: number, currency: string) => (v ? formatMoney({ amountMinor: v, currency }) : '—');
  // totals per currency (a total across currencies would mean nothing)
  const totals = new Map<string, Row>();
  for (const r of data.data?.rows ?? []) {
    const t = totals.get(r.currency) ?? { partyId: null, partyName: null, currency: r.currency, buckets: { not_due: 0, '1_30': 0, '31_60': 0, '61_90': 0, over_90: 0 }, totalMinor: 0, items: 0 };
    for (const b of BUCKETS) t.buckets[b] += r.buckets[b];
    t.totalMinor += r.totalMinor;
    t.items += r.items;
    totals.set(r.currency, t);
  }
  const choose = (d: 'out' | 'in') => { setDirection(d); data.reload(); };

  return (
    <section className="page wide">
      <h1>{direction === 'out' ? tr('Supplier ageing') : tr('Customer ageing')}</h1>
      <p className="muted">{direction === 'out'
        ? tr('What we still owe each supplier today, by how many days it is overdue. Expenses with no supplier share one row.')
        : tr('What each customer still owes us today, by how many days it is overdue.')}</p>
      <Notice message={message} />
      <div className="form-row no-print">
        <label>{tr('Show')}
          <select value={direction} onChange={(e) => choose(e.target.value as 'out' | 'in')}>
            <option value="out">{tr('What we owe suppliers')}</option>
            <option value="in">{tr('What customers owe us')}</option>
          </select>
        </label>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`/v1/finance/ageing?direction=${direction}&format=csv`, `${direction === 'in' ? 'customer' : 'supplier'}-ageing.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
      {!data.data ? <Loading error={data.error} /> : (
        <>
          <p className="muted small">{trf('As of {date}', { date: formatDay(data.data.today, session.org) })}</p>
          <div className="table-wrap"><table>
            <thead><tr>
              <th scope="col">{direction === 'out' ? tr('Supplier') : tr('Customer')}</th>
              {BUCKETS.map((b) => <th key={b} scope="col" className="right">{tr(BUCKET_LABEL[b])}</th>)}
              <th scope="col" className="right">{tr('Total')}</th>
            </tr></thead>
            <tbody>
              {data.data.rows.map((r) => (
                <tr key={`${r.partyId ?? '-'}|${r.currency}`}>
                  <td>{r.partyName ?? tr('Expenses with no supplier')}{r.currency !== session.org?.defaultCurrency ? <span className="muted small"> · {r.currency}</span> : null}</td>
                  {BUCKETS.map((b) => <td key={b} className="right">{m(r.buckets[b], r.currency)}</td>)}
                  <td className="right"><strong>{m(r.totalMinor, r.currency)}</strong></td>
                </tr>
              ))}
              {!data.data.rows.length && <tr><td colSpan={7} className="muted empty">{tr('Nothing is owed.')}</td></tr>}
              {[...totals.values()].map((t) => (
                <tr key={`total-${t.currency}`} className="statement-total">
                  <th scope="row">{trf('Total ({currency})', { currency: t.currency })}</th>
                  {BUCKETS.map((b) => <td key={b} className="right"><strong>{m(t.buckets[b], t.currency)}</strong></td>)}
                  <td className="right"><strong>{m(t.totalMinor, t.currency)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      )}
    </section>
  );
}
