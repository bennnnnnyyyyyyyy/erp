import { useState } from 'react';
import { STATEMENT_LINE_LABELS, buildCashFlow, buildEquityChanges, type CashFlowLine, type StatementRow } from '@erp/shared';
import { BOUNDED_PRESETS, PeriodPicker, usePeriod } from '../../components/PeriodPicker';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Notice, accountName, money, useNotice } from './common';

// Cash flow statement and statement of changes in equity (Grant's report list, 3 Dec 2026). Both come from the balance sheet the
// day before the period and on its last day (sql/085); nothing new is stored. Working pages: function first, the new UI decides the look.

type Answer = { currency: string; from: string; to: string; opening: StatementRow[]; closing: StatementRow[] };

/** The period picker, Show, CSV and Print, shared by both pages. */
function usePeriodReport(screen: string, path: string, file: string) {
  const session = useSession();
  const [period, setPeriod] = usePeriod(screen, 'this_year', { presets: BOUNDED_PRESETS });
  const from = period.range?.from ?? '';
  const to = period.range?.to ?? '';
  const [shown, setShown] = useState({ from, to });
  const data = useLoad(() => api<Answer>(`${path}?from=${shown.from}&to=${shown.to}`));
  const { message, busy, run } = useNotice();
  const cur = data.data?.currency ?? session.org?.defaultCurrency ?? 'EGP';
  const controls = (
    <>
      <Notice message={message} />
      <div className="form-row">
        <PeriodPicker value={period} onChange={setPeriod} presets={BOUNDED_PRESETS} />
        <Button variant="outline" disabled={!from || !to || to < from} onClick={() => { setShown({ from, to }); data.reload(); }}>{tr('Show')}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`${path}?from=${shown.from}&to=${shown.to}&format=csv`, `${file}-${shown.from}-to-${shown.to}.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
    </>
  );
  return { data, cur, shown, controls };
}

function Lines({ lines, currency, range }: { lines: CashFlowLine[]; currency: string; range: { from: string; to: string } }) {
  return (
    <>
      {lines.filter((l) => l.rows.length).map((l) => (
        <tbody key={l.line}>
          <tr><th scope="rowgroup" colSpan={3} className="statement-section">{trf('Change in {line}', { line: tr(STATEMENT_LINE_LABELS[l.line]) })}</th></tr>
          {l.rows.map((r) => (
            <tr key={r.accountId ?? r.name}>
              <td>{r.code ? <code>{r.code}</code> : null}</td>
              <td>{r.accountId ? <Link to={`/accounting/accounts/${r.accountId}?from=${range.from}&to=${range.to}&currency=${currency}`}>{accountName(r)}</Link> : accountName(r)}</td>
              <td className="right">{money(r.amountMinor, currency)}</td>
            </tr>
          ))}
        </tbody>
      ))}
    </>
  );
}

function Total({ label, amount, currency, strong }: { label: string; amount: number; currency: string; strong?: boolean }) {
  return (
    <tbody><tr className={strong ? 'statement-total' : 'statement-subtotal'}>
      <th scope="row" colSpan={2}>{label}</th>
      <td className="right">{strong ? <strong>{money(amount, currency)}</strong> : money(amount, currency)}</td>
    </tr></tbody>
  );
}

export function CashFlowPage() {
  const { data, cur, shown, controls } = usePeriodReport('cash_flow', '/v1/accounting/statements/cash-flow', 'cash-flow');
  const cf = data.data ? buildCashFlow(data.data.opening, data.data.closing) : null;
  return (
    <section className="page wide">
      <h1>{tr('Cash flow statement')}</h1>
      <p className="muted">{tr('Where cash came from and where it went in a period (indirect method): the profit, then the change in each part of the balance sheet. More assets used cash; more liabilities or equity brought cash. Each account opens its entries.')}</p>
      {controls}
      {!cf ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">{tr('Code')}</th><th scope="col">{tr('Account')}</th><th scope="col" className="right">{trf('{from} to {to}', { from: shown.from, to: shown.to })}</th></tr></thead>
          <tbody><tr><th scope="rowgroup" colSpan={3} className="statement-section">{tr('Operating activities')}</th></tr></tbody>
          <Total label={tr('Profit for the period')} amount={cf.netProfitMinor} currency={cur} />
          <Lines lines={cf.operating} currency={cur} range={shown} />
          <Total label={tr('Net cash from operating activities')} amount={cf.operatingTotalMinor} currency={cur} strong />
          <tbody><tr><th scope="rowgroup" colSpan={3} className="statement-section">{tr('Investing activities')}</th></tr></tbody>
          <Lines lines={cf.investing} currency={cur} range={shown} />
          <Total label={tr('Net cash from investing activities')} amount={cf.investingTotalMinor} currency={cur} strong />
          <tbody><tr><th scope="rowgroup" colSpan={3} className="statement-section">{tr('Financing activities')}</th></tr></tbody>
          <Lines lines={cf.financing} currency={cur} range={shown} />
          <Total label={tr('Net cash from financing activities')} amount={cf.financingTotalMinor} currency={cur} strong />
          <Total label={tr('Net change in cash')} amount={cf.netChangeMinor} currency={cur} strong />
          <Total label={tr('Cash at the start of the period')} amount={cf.openingCashMinor} currency={cur} />
          <Total label={tr('Cash at the end of the period')} amount={cf.closingCashMinor} currency={cur} strong />
        </table></div>
      )}
      {cf && cf.differenceMinor !== 0 ? (
        <p className="error">{trf('The cash at the end differs from the start plus the change by {amount}. The books do not balance on one of the two dates: check the trial balance.', { amount: money(cf.differenceMinor, cur) })}</p>
      ) : null}
      <p className="muted small">{tr('Depreciation and other non-cash items show under the part of the balance sheet their account belongs to; there is no separate add-back yet.')} <Link to="/accounting/statement-lines">{tr('Statement lines')}</Link></p>
    </section>
  );
}

export function EquityChangesPage() {
  const { data, cur, shown, controls } = usePeriodReport('equity_changes', '/v1/accounting/statements/equity', 'changes-in-equity');
  const ec = data.data ? buildEquityChanges(data.data.opening, data.data.closing) : null;
  return (
    <section className="page wide">
      <h1>{tr('Changes in equity')}</h1>
      <p className="muted">{tr('How each part of equity moved in a period: the balance at the start, the profit for the period, other changes (capital paid in, drawings, reserves) and the balance at the end.')}</p>
      {controls}
      {!ec ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr>
            <th scope="col">{tr('Code')}</th><th scope="col">{tr('Account')}</th>
            <th scope="col" className="right">{trf('At {date}', { date: shown.from })}</th>
            <th scope="col" className="right">{tr('Profit for the period')}</th>
            <th scope="col" className="right">{tr('Other changes')}</th>
            <th scope="col" className="right">{trf('At {date}', { date: shown.to })}</th>
          </tr></thead>
          <tbody>
            {ec.rows.map((r) => (
              <tr key={r.accountId ?? 'profit'}>
                <td>{r.code ? <code>{r.code}</code> : null}</td>
                <td>{r.accountId ? <Link to={`/accounting/accounts/${r.accountId}?from=${shown.from}&to=${shown.to}&currency=${cur}`}>{accountName(r)}</Link> : accountName(r)}</td>
                <td className="right">{money(r.openingMinor, cur)}</td>
                <td className="right">{money(r.profitMinor, cur)}</td>
                <td className="right">{money(r.otherMinor, cur)}</td>
                <td className="right">{money(r.closingMinor, cur)}</td>
              </tr>
            ))}
            <tr className="statement-total">
              <th scope="row" colSpan={2}>{tr('Total equity')}</th>
              <td className="right"><strong>{money(ec.total.openingMinor, cur)}</strong></td>
              <td className="right"><strong>{money(ec.total.profitMinor, cur)}</strong></td>
              <td className="right"><strong>{money(ec.total.otherMinor, cur)}</strong></td>
              <td className="right"><strong>{money(ec.total.closingMinor, cur)}</strong></td>
            </tr>
          </tbody>
        </table></div>
      )}
      <p className="muted small">{tr('"At" the start means the end of the day before the period. Profit stays under "Profit not yet closed" until year-end closing moves it into an equity account.')}</p>
    </section>
  );
}
