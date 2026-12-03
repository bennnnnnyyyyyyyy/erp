import { Fragment, useState } from 'react';
import { buildGeneralLedger, type BooksAnswer } from '@erp/shared';
import { BOUNDED_PRESETS, PeriodPicker, usePeriod } from '../../components/PeriodPicker';
import { Loading } from '../../components/Loading';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { formatDay } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Notice, accountName, money, side, useNotice } from './common';

// General journal and general ledger printouts (Grant's report list, 3 Dec 2026): the books for a period, ready to print or download.
// One read (GET /v1/accounting/books) for both. Working pages: function first, the new UI decides the look.

function useBooks(screen: string, format: 'journal-csv' | 'ledger-csv', file: string) {
  const session = useSession();
  const [period, setPeriod] = usePeriod(screen, 'this_month', { presets: BOUNDED_PRESETS });
  const from = period.range?.from ?? '';
  const to = period.range?.to ?? '';
  const [shown, setShown] = useState({ from, to });
  const data = useLoad(() => api<BooksAnswer>(`/v1/accounting/books?from=${shown.from}&to=${shown.to}`));
  const { message, busy, run } = useNotice();
  const controls = (
    <>
      <Notice message={message} />
      <div className="form-row no-print">
        <PeriodPicker value={period} onChange={setPeriod} presets={BOUNDED_PRESETS} />
        <Button variant="outline" disabled={!from || !to || to < from} onClick={() => { setShown({ from, to }); data.reload(); }}>{tr('Show')}</Button>
        <Button variant="ghost" disabled={busy} onClick={() => run(async () => {
          await apiDownload(`/v1/accounting/books?from=${shown.from}&to=${shown.to}&format=${format}`, `${file}-${shown.from}-to-${shown.to}.csv`);
          return tr('Downloaded.');
        })}>{tr('Download CSV')}</Button>
        <Button variant="ghost" onClick={() => window.print()}>{tr('Print')}</Button>
      </div>
      <p className="muted">{session.org?.name} · {trf('{from} to {to}', { from: formatDay(shown.from, session.org), to: formatDay(shown.to, session.org) })}</p>
    </>
  );
  return { data, controls, session };
}

export function GeneralJournalPage() {
  const { data, controls, session } = useBooks('general_journal', 'journal-csv', 'general-journal');
  const b = data.data;
  const acct = new Map((b?.accounts ?? []).map((a) => [a.id, a]));
  const totals = (b?.entries ?? []).reduce((s, e) => s + e.totalMinor, 0);
  return (
    <section className="page wide">
      <h1>{tr('General journal')}</h1>
      <p className="muted no-print">{tr('Every entry in the period with all its lines, oldest first, for printing or filing.')}</p>
      {controls}
      {!b ? <Loading error={data.error} /> : (
        <div className="table-wrap"><table>
          <thead><tr>
            <th scope="col">{tr('Date')}</th><th scope="col">{tr('No.')}</th><th scope="col">{tr('Code')}</th><th scope="col">{tr('Account')}</th>
            <th scope="col" className="right">{tr('Debit')}</th><th scope="col" className="right">{tr('Credit')}</th>
          </tr></thead>
          <tbody>
            {b.entries.map((e) => (
              <Fragment key={e.id}>
                <tr className="statement-section">
                  <td className="nowrap">{formatDay(e.entryDate, session.org)}</td>
                  <td><Link to={`/accounting/entries/${e.id}`}><code>{e.number}</code></Link></td>
                  <td colSpan={4}>{e.memo}</td>
                </tr>
                {(e.lines ?? []).map((l) => {
                  const a = acct.get(l.accountId);
                  return (
                    <tr key={`${e.id}-${l.lineNo}`}>
                      <td /><td />
                      <td>{a ? <code>{a.code}</code> : null}</td>
                      <td>{a ? accountName(a) : l.accountId}{l.memo ? <span className="muted small"> · {l.memo}</span> : null}</td>
                      <td className="right">{side(l.debitMinor, b.currency)}</td>
                      <td className="right">{side(l.creditMinor, b.currency)}</td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
            {!b.entries.length && <tr><td colSpan={6} className="muted empty">{tr('No entries in this period.')}</td></tr>}
            <tr className="statement-total">
              <th scope="row" colSpan={4}>{trf('Total of {count} entries', { count: String(b.entries.length) })}</th>
              <td className="right"><strong>{money(totals, b.currency)}</strong></td>
              <td className="right"><strong>{money(totals, b.currency)}</strong></td>
            </tr>
          </tbody>
        </table></div>
      )}
    </section>
  );
}

export function GeneralLedgerPage() {
  const { data, controls, session } = useBooks('general_ledger', 'ledger-csv', 'general-ledger');
  const b = data.data;
  const book = b ? buildGeneralLedger(b) : [];
  return (
    <section className="page wide">
      <h1>{tr('General ledger')}</h1>
      <p className="muted no-print">{tr('Each account with its opening balance, its lines in the period with a running balance (debit minus credit), and its closing balance.')}</p>
      {controls}
      {!b ? <Loading error={data.error} /> : !book.length ? <p className="muted">{tr('No entries in this period.')}</p> : book.map((a) => (
        <div key={a.accountId} className="table-wrap">
          <h2><code>{a.code}</code> {accountName(a)}</h2>
          <table>
            <thead><tr>
              <th scope="col">{tr('Date')}</th><th scope="col">{tr('No.')}</th><th scope="col">{tr('Description')}</th>
              <th scope="col" className="right">{tr('Debit')}</th><th scope="col" className="right">{tr('Credit')}</th><th scope="col" className="right">{tr('Balance')}</th>
            </tr></thead>
            <tbody>
              <tr className="statement-subtotal"><th scope="row" colSpan={5}>{tr('Opening balance')}</th><td className="right">{money(a.openingMinor, b.currency)}</td></tr>
              {a.lines.map((l) => (
                <tr key={`${l.entryId}-${l.lineNo}`}>
                  <td className="nowrap">{formatDay(l.entryDate, session.org)}</td>
                  <td><Link to={`/accounting/entries/${l.entryId}`}><code>{l.entryNumber}</code></Link></td>
                  <td>{l.memo}</td>
                  <td className="right">{side(l.debitMinor, b.currency)}</td>
                  <td className="right">{side(l.creditMinor, b.currency)}</td>
                  <td className="right">{money(l.balanceMinor, b.currency)}</td>
                </tr>
              ))}
              <tr className="statement-total">
                <th scope="row" colSpan={3}>{tr('Closing balance')}</th>
                <td className="right"><strong>{money(a.debitMinor, b.currency)}</strong></td>
                <td className="right"><strong>{money(a.creditMinor, b.currency)}</strong></td>
                <td className="right"><strong>{money(a.closingMinor, b.currency)}</strong></td>
              </tr>
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
