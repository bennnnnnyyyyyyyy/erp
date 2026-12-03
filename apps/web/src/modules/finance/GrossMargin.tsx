import { useState } from 'react';
import { formatMoney } from '@erp/shared';
import { BOUNDED_PRESETS, PeriodPicker, usePeriod } from '../../components/PeriodPicker';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { tr } from '../../lib/i18n';
import { useLoad } from '../../lib/useLoad';
import { Notice, useNotice } from '../accounting/common';

// Gross margin by item and by customer (Grant's report list, report 6, 3 Dec 2026; sql/133). Owners and admins (item costs are
// hidden from everyone else). Working page: function first, the new UI decides the look.

type Money = { currency: string; revenueMinor: number; costMinor: number | null; marginMinor: number | null; marginPercent: number | null };
type Answer = {
  from: string;
  to: string;
  currency: string;
  items: (Money & { itemId: string; sku: string; name: string; qty: number })[];
  customers: (Money & { customerId: string; name: string })[];
};

const cell = (v: number | null, currency: string) => (v === null ? '—' : formatMoney({ amountMinor: v, currency }));
const pct = (v: number | null) => (v === null ? '—' : `${v}%`);

/** Totals per currency (a total across currencies would mean nothing). */
function totals(rows: Money[]): (Money & { key: string })[] {
  const t = new Map<string, Money & { key: string }>();
  for (const r of rows) {
    const s = t.get(r.currency) ?? { key: r.currency, currency: r.currency, revenueMinor: 0, costMinor: 0, marginMinor: 0, marginPercent: null };
    s.revenueMinor += r.revenueMinor;
    s.costMinor = r.costMinor === null || s.costMinor === null ? null : s.costMinor + r.costMinor;
    s.marginMinor = r.marginMinor === null || s.marginMinor === null ? null : s.marginMinor + r.marginMinor;
    t.set(r.currency, s);
  }
  return [...t.values()].map((s) => ({
    ...s,
    marginPercent: s.marginMinor === null || !s.revenueMinor ? null : Math.round((s.marginMinor / s.revenueMinor) * 1000) / 10,
  }));
}

export function GrossMarginPage() {
  const [period, setPeriod] = usePeriod('gross_margin', 'this_year', { presets: BOUNDED_PRESETS });
  const from = period.range?.from ?? '';
  const to = period.range?.to ?? '';
  const [shown, setShown] = useState({ from, to });
  const [by, setBy] = useState<'item' | 'customer'>('item');
  const data = useLoad(() => api<Answer>(`/v1/finance/gross-margin?from=${shown.from}&to=${shown.to}`));
  const { message, busy, run } = useNotice();
  const rows: (Money & { key: string; label: string; qty?: number })[] = !data.data
    ? []
    : by === 'item'
      ? data.data.items.map((r) => ({ ...r, key: `${r.itemId}|${r.currency}`, label: `${r.sku} · ${r.name}` }))
      : data.data.customers.map((r) => ({ ...r, key: `${r.customerId}|${r.currency}`, label: r.name }));
  const cols = by === 'item' ? 7 : 6;

  return (
    <section className="page wide">
      <h1>{tr('Gross margin')}</h1>
      <p className="muted">{tr('What each item or customer earned in the period: sales less credit notes, minus the cost of the goods (at the cost they left the warehouse, less returns). Sales in another currency show revenue only.')}</p>
      <Notice message={message} />
      <div className="form-row no-print">
        <PeriodPicker value={period} onChange={setPeriod} presets={BOUNDED_PRESETS} />
        <label>{tr('By')}
          <select value={by} onChange={(e) => setBy(e.target.value as 'item' | 'customer')}>
            <option value="item">{tr('Item')}</option>
            <option value="customer">{tr('Customer')}</option>
          </select>
        </label>
        <Button variant="outline" disabled={!from || !to || to < from} onClick={() => { setShown({ from, to }); data.reload(); }}>{tr('Show')}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`/v1/finance/gross-margin?from=${shown.from}&to=${shown.to}&format=csv&by=${by}`, `gross-margin-by-${by}-${shown.from}-to-${shown.to}.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
      {!data.data ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr>
            <th scope="col">{by === 'item' ? tr('Item') : tr('Customer')}</th>
            {by === 'item' ? <th scope="col" className="right">{tr('Qty sold')}</th> : null}
            <th scope="col">{tr('Currency')}</th>
            <th scope="col" className="right">{tr('Revenue')}</th>
            <th scope="col" className="right">{tr('Cost')}</th>
            <th scope="col" className="right">{tr('Margin')}</th>
            <th scope="col" className="right">%</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td>{r.label}</td>
                {by === 'item' ? <td className="right">{r.qty}</td> : null}
                <td>{r.currency}</td>
                <td className="right">{cell(r.revenueMinor, r.currency)}</td>
                <td className="right">{cell(r.costMinor, r.currency)}</td>
                <td className="right"><strong>{cell(r.marginMinor, r.currency)}</strong></td>
                <td className="right">{pct(r.marginPercent)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols} className="muted empty">{tr('No sales in this period.')}</td></tr>}
            {totals(rows).map((t) => (
              <tr key={`total-${t.key}`} className="statement-total">
                <th scope="row" colSpan={by === 'item' ? 2 : 1}>{tr('Total')}</th>
                <td>{t.currency}</td>
                <td className="right"><strong>{cell(t.revenueMinor, t.currency)}</strong></td>
                <td className="right"><strong>{cell(t.costMinor, t.currency)}</strong></td>
                <td className="right"><strong>{cell(t.marginMinor, t.currency)}</strong></td>
                <td className="right">{pct(t.marginPercent)}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </section>
  );
}
