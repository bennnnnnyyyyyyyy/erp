import { useState } from 'react';
import { STATEMENT_LINE_LABELS, buildIncomeStatement, type FinancialLine, type IncomeStatement, type StatementRow } from '@erp/shared';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { tr } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Notice, money, today, useNotice } from './common';

// Income statement month by month (Grant's report list, report 5, 3 Dec 2026): the twelve months of a year side by side, each
// section's total and the profits, and the year. Each month opens that month's income statement. Working page: function first.

type Answer = { currency: string; year: number; months: { month: string; from: string; to: string; rows: StatementRow[] }[] };

export function IncomeByMonthPage() {
  const session = useSession();
  const thisYear = Number(today().slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [shown, setShown] = useState(thisYear);
  const data = useLoad(() => api<Answer>(`/v1/accounting/statements/income-months?year=${shown}`));
  const { message, busy, run } = useNotice();
  const cur = data.data?.currency ?? session.org?.defaultCurrency ?? 'EGP';
  const built: IncomeStatement[] = (data.data?.months ?? []).map((m) => buildIncomeStatement(m.rows));
  const section = (l: FinancialLine) => (s: IncomeStatement) => s.sections.find((x) => x.line === l)?.totalMinor ?? 0;
  const row = (label: string, pick: (s: IncomeStatement) => number, strong = false) => {
    const v = built.map(pick);
    const cell = (x: number) => (strong ? <strong>{money(x, cur)}</strong> : money(x, cur));
    return (
      <tr className={strong ? 'statement-total' : undefined}>
        <th scope="row">{label}</th>
        {(data.data?.months ?? []).map((m, i) => <td key={m.month} className="right">{cell(v[i] ?? 0)}</td>)}
        <td className="right">{cell(v.reduce((s, x) => s + x, 0))}</td>
      </tr>
    );
  };

  return (
    <section className="page wide">
      <h1>{tr('Income statement by month')}</h1>
      <p className="muted">{tr('The twelve months of a year side by side, to compare one month with another. Each month opens its income statement.')}</p>
      <Notice message={message} />
      <div className="form-row no-print">
        <label>{tr('Year')}<input type="number" min={1900} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} /></label>
        <Button variant="outline" disabled={!Number.isInteger(year) || year < 1900 || year > 2100} onClick={() => { setShown(year); data.reload(); }}>{tr('Show')}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`/v1/accounting/statements/income-months?year=${shown}&format=csv`, `income-statement-by-month-${shown}.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
      {!data.data ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr>
            <th scope="col">{String(shown)}</th>
            {data.data.months.map((m) => (
              <th key={m.month} scope="col" className="right">
                <Link to={`/accounting/income-statement?from=${m.from}&to=${m.to}`}>{m.month.slice(5)}</Link>
              </th>
            ))}
            <th scope="col" className="right">{tr('Year')}</th>
          </tr></thead>
          <tbody>
            {row(tr(STATEMENT_LINE_LABELS.revenue), section('revenue'))}
            {row(tr(STATEMENT_LINE_LABELS.cost_of_sales), section('cost_of_sales'))}
            {row(tr('Gross profit'), (s) => s.grossProfitMinor, true)}
            {row(tr(STATEMENT_LINE_LABELS.other_income), section('other_income'))}
            {row(tr(STATEMENT_LINE_LABELS.operating_expenses), section('operating_expenses'))}
            {row(tr('Operating profit'), (s) => s.operatingProfitMinor, true)}
            {row(tr(STATEMENT_LINE_LABELS.finance_costs), section('finance_costs'))}
            {row(tr(STATEMENT_LINE_LABELS.income_tax), section('income_tax'))}
            {row(tr('Net profit for the period'), (s) => s.netProfitMinor, true)}
          </tbody>
        </table></div>
      )}
    </section>
  );
}
