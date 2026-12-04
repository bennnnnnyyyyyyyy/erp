import { useState } from 'react';
import { formatMoney } from '@erp/shared';
import { BOUNDED_PRESETS, PeriodPicker, usePeriod } from '../../components/PeriodPicker';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { tr } from '../../lib/i18n';
import { useLoad } from '../../lib/useLoad';
import { Notice, useNotice } from '../accounting/common';

// Sales and collections by salesperson and by region (Grant's report list, report 7; sql/135). Owners and admins. A salesperson is a
// member marked in Settings → Users; old orders and orders by someone not marked show as "No salesperson". Region = the customer's
// governorate, else its city. Working page: function first, the new UI decides the look.

type Row = { currency: string; salesMinor: number; collectedMinor: number; invoices: number };
type Answer = {
  from: string;
  to: string;
  salespeople: (Row & { userId: string | null; name: string | null })[];
  regions: (Row & { region: string | null })[];
};

const cell = (v: number, currency: string) => formatMoney({ amountMinor: v, currency });

/** Totals per currency (a total across currencies would mean nothing). */
function totals(rows: Row[]): (Row & { key: string })[] {
  const t = new Map<string, Row & { key: string }>();
  for (const r of rows) {
    const s = t.get(r.currency) ?? { key: r.currency, currency: r.currency, salesMinor: 0, collectedMinor: 0, invoices: 0 };
    s.salesMinor += r.salesMinor;
    s.collectedMinor += r.collectedMinor;
    s.invoices += r.invoices;
    t.set(r.currency, s);
  }
  return [...t.values()];
}

export function SalesBySalespersonPage() {
  const [period, setPeriod] = usePeriod('sales_by_salesperson', 'this_month', { presets: BOUNDED_PRESETS });
  const from = period.range?.from ?? '';
  const to = period.range?.to ?? '';
  const [shown, setShown] = useState({ from, to });
  const [by, setBy] = useState<'salesperson' | 'region'>('salesperson');
  const data = useLoad(() => api<Answer>(`/v1/finance/salesperson-report?from=${shown.from}&to=${shown.to}`));
  const { message, busy, run } = useNotice();
  const rows: (Row & { key: string; label: string; none: boolean })[] = !data.data
    ? []
    : by === 'salesperson'
      ? data.data.salespeople.map((r) => ({
          ...r,
          key: `${r.userId ?? '-'}|${r.currency}`,
          label: r.userId ? (r.name ?? tr('Someone')) : tr('No salesperson'),
          none: !r.userId,
        }))
      : data.data.regions.map((r) => ({ ...r, key: `${r.region ?? '-'}|${r.currency}`, label: r.region ?? tr('No region'), none: !r.region }));

  return (
    <section className="page wide">
      <h1>{tr('Sales by salesperson')}</h1>
      <p className="muted">{tr('Sales in the period (invoices without VAT, less credit notes, plus debit notes) and the money collected on them, by salesperson or by the customer\'s region. Mark salespeople in Settings → Users.')}</p>
      <Notice message={message} />
      <div className="form-row no-print">
        <PeriodPicker value={period} onChange={setPeriod} presets={BOUNDED_PRESETS} />
        <label>{tr('By')}
          <select value={by} onChange={(e) => setBy(e.target.value as 'salesperson' | 'region')}>
            <option value="salesperson">{tr('Salesperson')}</option>
            <option value="region">{tr('Region')}</option>
          </select>
        </label>
        <Button variant="outline" disabled={!from || !to || to < from} onClick={() => { setShown({ from, to }); data.reload(); }}>{tr('Show')}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`/v1/finance/salesperson-report?from=${shown.from}&to=${shown.to}&format=csv&by=${by}`, `sales-by-${by}-${shown.from}-to-${shown.to}.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
      {!data.data ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr>
            <th scope="col">{by === 'salesperson' ? tr('Salesperson') : tr('Region')}</th>
            <th scope="col">{tr('Currency')}</th>
            <th scope="col" className="right">{tr('Invoices')}</th>
            <th scope="col" className="right">{tr('Sales')}</th>
            <th scope="col" className="right">{tr('Collected')}</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key}>
                <td className={r.none ? 'muted' : undefined}>{r.label}</td>
                <td>{r.currency}</td>
                <td className="right">{r.invoices}</td>
                <td className="right">{cell(r.salesMinor, r.currency)}</td>
                <td className="right">{cell(r.collectedMinor, r.currency)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={5} className="muted empty">{tr('No sales in this period.')}</td></tr>}
            {totals(rows).map((t) => (
              <tr key={`total-${t.key}`} className="statement-total">
                <th scope="row">{tr('Total')}</th>
                <td>{t.currency}</td>
                <td className="right"><strong>{t.invoices}</strong></td>
                <td className="right"><strong>{cell(t.salesMinor, t.currency)}</strong></td>
                <td className="right"><strong>{cell(t.collectedMinor, t.currency)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </section>
  );
}
