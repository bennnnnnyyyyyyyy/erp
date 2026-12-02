import { useState } from 'react';
import { formatMoney, hasPermission, type TreasuryAccount } from '@erp/shared';
import { AmountField, TextField, fieldOk } from '../../components/Fields';
import { DateInput } from '../../components/DateInput';
import { Loading } from '../../components/Loading';
import { ErrorToast } from '../../components/Toast';
import { Button } from '../../components/ui/button';
import { api, apiDownload } from '../../lib/api';
import { todayIn } from '../../lib/dates';
import { formatDay } from '../../lib/format';
import { tr, trf } from '../../lib/i18n';
import { toMinor } from '../../lib/numbers';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';

// Withholding tax (sql/131; accounting plan job 2). Settings and rates; the quarter's report (what was kept back from suppliers, what
// customers withheld from us with their certificates); and paying the Tax Authority what was kept back. Owners and admins.

type Settings = {
  on: boolean;
  thresholdMinor: number;
  rates: { id: string; subType: string; rate: number; label: string; name: string }[];
  subTypes: { subType: string; name: string }[];
};
type Report = {
  periodStart: string;
  periodEnd: string;
  currency: string;
  withheld: { paymentId: string; payment: string; paidOn: string; supplierId: string; supplier: string; taxNumber: string | null; bill: string; baseMinor: number; rate: number; subType: string | null; whtMinor: number; currency: string }[];
  byRate: { rate: number; subType: string | null; currency: string; payments: number; baseMinor: number; whtMinor: number }[];
  deducted: { paymentId: string; payment: string; paidOn: string; customer: string; taxNumber: string | null; invoice: string; certificate: string; whtMinor: number; currency: string }[];
  paid: { id: string; number: string; paidOn: string; amountMinor: number; method: string; reference: string | null }[];
  withheldMinor: number;
  paidMinor: number;
  owedMinor: number;
};

/** The first day of the quarter a day falls in (YYYY-MM-DD). */
export const quarterOf = (day: string) => `${day.slice(0, 4)}-${String(Math.floor((Number(day.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;
/** The quarters to choose from: this one and the seven before it. */
export const recentQuarters = (today: string) => {
  const out: string[] = [];
  let y = Number(today.slice(0, 4));
  let m = Number(quarterOf(today).slice(5, 7));
  for (let i = 0; i < 8; i++) {
    out.push(`${y}-${String(m).padStart(2, '0')}-01`);
    m -= 3;
    if (m < 1) {
      m += 12;
      y -= 1;
    }
  }
  return out;
};

export function WhtPage() {
  const session = useSession();
  const canManage = hasPermission(session.permissions, 'finance.entries.manage');
  const settings = useLoad(() => api<Settings>('/v1/finance/wht'));
  const [quarter, setQuarter] = useState(() => quarterOf(todayIn()));
  const report = useLoad(() => api<Report>(`/v1/finance/wht/report?quarter=${quarter}`), { live: ['finance_payment', 'wht_remittance'] });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<string>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      setNotice(await work());
      settings.reload();
      report.reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!settings.data) return <section className="page"><Loading error={settings.error} /></section>;
  const s = settings.data;
  const currency = session.org?.defaultCurrency ?? 'EGP';
  const money = (n: number, cur = currency) => formatMoney({ amountMinor: n, currency: cur });

  return (
    <section className="page wide">
      <h1>{tr('Withholding tax')}</h1>
      <p className="muted">
        {tr('Tax kept back from payments to suppliers and paid to the Tax Authority each quarter, and tax that customers kept back from us.')}
      </p>
      {notice ? <p className="notice">{notice}</p> : null}
      <ErrorToast message={error} onClose={() => setError(null)} />

      <WhtSettings settings={s} canManage={canManage} busy={busy} run={run} money={money} />

      {s.on || (report.data && report.data.withheld.length + report.data.deducted.length > 0) ? (
        <>
          <h2 className="related">{tr('Quarterly report')}</h2>
          <div className="form-row">
            <label>
              {tr('Quarter')}
              <select value={quarter} onChange={(e) => { setQuarter(e.target.value); report.reload(); }}>
                {recentQuarters(todayIn()).map((q) => (
                  <option key={q} value={q}>{trf('Quarter from {date}', { date: formatDay(q, session.org) })}</option>
                ))}
              </select>
            </label>
            <Button
              variant="outline"
              disabled={!report.data}
              onClick={() => apiDownload(`/v1/finance/wht/report?quarter=${quarter}&format=csv`, `withholding-tax-${quarter}.csv`).catch((e: Error) => setError(e.message))}
            >
              {tr('Download CSV')}
            </Button>
          </div>
          {!report.data ? <Loading error={report.error} /> : <WhtReport r={report.data} money={money} />}
          {report.data && canManage ? <PayWht quarter={quarter} owed={report.data.owedMinor} busy={busy} run={run} money={money} /> : null}
        </>
      ) : null}
    </section>
  );
}

type Run = (work: () => Promise<string>) => Promise<void>;
type Money = (n: number, cur?: string) => string;

function WhtSettings({ settings: s, canManage, busy, run, money }: { settings: Settings; canManage: boolean; busy: boolean; run: Run; money: Money }) {
  const [threshold, setThreshold] = useState(String(s.thresholdMinor / 100));
  const [sub, setSub] = useState('W004');
  const [rate, setRate] = useState('');
  const [label, setLabel] = useState('');
  const save = (on: boolean) =>
    run(async () => {
      await api('/v1/finance/wht', { method: 'PUT', body: JSON.stringify({ on, thresholdMinor: toMinor(threshold) }) });
      return on ? tr('Withholding tax is on.') : tr('Withholding tax is off.');
    });
  return (
    <>
      <h2 className="related">{tr('Settings')}</h2>
      <p>
        {s.on ? tr('Withholding tax is on.') : tr('Withholding tax is off.')}{' '}
        {trf('Tax is kept back only when a bill before VAT is over {amount}.', { amount: money(s.thresholdMinor) })}
      </p>
      {canManage ? (
        <div className="form-row">
          <AmountField label={tr('Threshold (bill before VAT)')} value={threshold} onChange={setThreshold} />
          <Button disabled={busy || !fieldOk.amount(threshold)} onClick={() => save(true)}>{s.on ? tr('Save') : tr('Switch on')}</Button>
          {s.on ? <Button variant="outline" disabled={busy} onClick={() => save(false)}>{tr('Switch off')}</Button> : null}
        </div>
      ) : null}
      {s.on || s.rates.length > 0 ? (
        <>
          <h3>{tr('Rates')}</h3>
          <p className="muted small">
            {tr('Each supplier gets one of these rates (Purchasing → Suppliers). Payments already made keep their own rate.')}{' '}
            <Link to="/purchasing/suppliers">{tr('Suppliers')}</Link>
          </p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{tr('Name')}</th><th scope="col">{tr('Type')}</th><th scope="col" className="right">{tr('Rate')}</th>{canManage ? <th scope="col">{tr('Actions')}</th> : null}</tr></thead>
            <tbody>
              {s.rates.map((r) => (
                <tr key={r.id}>
                  <td>{r.label}</td>
                  <td>{r.subType} · {r.name}</td>
                  <td className="right">{r.rate}%</td>
                  {canManage ? (
                    <td>
                      <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => {
                        await api(`/v1/finance/wht/rates/${r.id}`, { method: 'DELETE' });
                        return trf('{name} removed.', { name: r.label });
                      })}>{tr('Remove')}</Button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table></div>
          {canManage ? (
            <div className="form-row">
              <label>
                {tr('Type')}
                <select value={sub} onChange={(e) => setSub(e.target.value)}>
                  {s.subTypes.map((t) => <option key={t.subType} value={t.subType}>{t.subType} · {t.name}</option>)}
                </select>
              </label>
              <AmountField label={tr('Rate %')} value={rate} onChange={setRate} />
              <TextField label={tr('Name')} max={100} value={label} onChange={setLabel} />
              <Button disabled={busy || !label.trim() || !(Number(rate) > 0) || Number(rate) > 100} onClick={() => run(async () => {
                await api('/v1/finance/wht/rates', { method: 'POST', body: JSON.stringify({ subType: sub, rate: Number(rate), label: label.trim() }) });
                setRate('');
                setLabel('');
                return trf('{name} added.', { name: label.trim() });
              })}>{tr('Add rate')}</Button>
            </div>
          ) : null}
        </>
      ) : null}
    </>
  );
}

function WhtReport({ r, money }: { r: Report; money: Money }) {
  return (
    <>
      <dl className="facts">
        <div><dt>{tr('Kept back from suppliers')}</dt><dd className="amount">{money(r.withheldMinor)}</dd></div>
        <div><dt>{tr('Paid to the Tax Authority')}</dt><dd className="amount">{money(r.paidMinor)}</dd></div>
        <div><dt>{tr('Still to pay')}</dt><dd className="amount">{money(r.owedMinor)}</dd></div>
      </dl>
      <h3>{tr('By rate')}</h3>
      {r.byRate.length === 0 ? <p className="muted">{tr('No tax was kept back in this quarter.')}</p> : (
        <div className="table-wrap"><table>
          <thead><tr><th scope="col">{tr('Type')}</th><th scope="col" className="right">{tr('Rate')}</th><th scope="col" className="right">{tr('Payments')}</th><th scope="col" className="right">{tr('Base')}</th><th scope="col" className="right">{tr('Tax kept back')}</th></tr></thead>
          <tbody>
            {r.byRate.map((b) => (
              <tr key={`${b.rate}-${b.currency}`}><td>{b.subType ?? ''}</td><td className="right">{b.rate}%</td><td className="right">{b.payments}</td><td className="right">{money(b.baseMinor, b.currency)}</td><td className="right">{money(b.whtMinor, b.currency)}</td></tr>
            ))}
          </tbody>
        </table></div>
      )}
      {r.withheld.length > 0 ? (
        <>
          <h3>{tr('Kept back from suppliers')}</h3>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{tr('Payment')}</th><th scope="col">{tr('Date')}</th><th scope="col">{tr('Supplier')}</th><th scope="col">{tr('Tax number')}</th><th scope="col">{tr('Bill')}</th><th scope="col" className="right">{tr('Base')}</th><th scope="col" className="right">{tr('Rate')}</th><th scope="col" className="right">{tr('Tax kept back')}</th></tr></thead>
            <tbody>
              {r.withheld.map((l) => (
                <tr key={l.paymentId}>
                  <td><Link to={`/finance/payments/${l.paymentId}`}><code>{l.payment}</code></Link></td>
                  <td className="nowrap">{l.paidOn}</td><td>{l.supplier}</td><td>{l.taxNumber ?? ''}</td><td>{l.bill}</td>
                  <td className="right">{money(l.baseMinor, l.currency)}</td><td className="right">{l.rate}%</td><td className="right">{money(l.whtMinor, l.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      ) : null}
      {r.deducted.length > 0 ? (
        <>
          <h3>{tr('Kept back by customers')}</h3>
          <p className="muted small">{tr('Tax that customers kept back from their payments to us. Keep the certificates: this tax is deducted from the company’s own tax.')}</p>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{tr('Payment')}</th><th scope="col">{tr('Date')}</th><th scope="col">{tr('Customer')}</th><th scope="col">{tr('Invoice')}</th><th scope="col">{tr('Certificate number')}</th><th scope="col" className="right">{tr('Tax kept back')}</th></tr></thead>
            <tbody>
              {r.deducted.map((l) => (
                <tr key={l.paymentId}>
                  <td><Link to={`/finance/payments/${l.paymentId}`}><code>{l.payment}</code></Link></td>
                  <td className="nowrap">{l.paidOn}</td><td>{l.customer}</td><td>{l.invoice}</td><td><code>{l.certificate}</code></td><td className="right">{money(l.whtMinor, l.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </>
      ) : null}
      {r.paid.length > 0 ? (
        <>
          <h3>{tr('Paid to the Tax Authority')}</h3>
          <div className="table-wrap"><table>
            <thead><tr><th scope="col">{tr('No.')}</th><th scope="col">{tr('Date')}</th><th scope="col">{tr('Method')}</th><th scope="col">{tr('Reference')}</th><th scope="col" className="right">{tr('Amount')}</th></tr></thead>
            <tbody>
              {r.paid.map((p) => (
                <tr key={p.id}><td><code>{p.number}</code></td><td className="nowrap">{p.paidOn}</td><td>{tr(p.method)}</td><td>{p.reference ?? ''}</td><td className="right">{money(p.amountMinor)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </>
      ) : null}
    </>
  );
}

function PayWht({ quarter, owed, busy, run, money }: { quarter: string; owed: number; busy: boolean; run: Run; money: Money }) {
  const session = useSession();
  const [amount, setAmount] = useState('');
  const [paidOn, setPaidOn] = useState(todayIn());
  const [method, setMethod] = useState('bank');
  const [reference, setReference] = useState('');
  const treasuryOn = session.modules.includes('treasury');
  const treasury = useLoad(() => (treasuryOn ? api<TreasuryAccount[]>('/v1/treasury/accounts').catch(() => [] as TreasuryAccount[]) : Promise.resolve([] as TreasuryAccount[])));
  const [boxId, setBoxId] = useState('');
  const needsBox = treasuryOn && (method === 'cash' || method === 'bank');
  const currency = session.org?.defaultCurrency ?? 'EGP';
  const boxes = (treasury.data ?? []).filter((b) => b.active && b.kind === method && b.currency === currency);
  if (owed <= 0) return null;
  const cash = toMinor(amount);
  return (
    <>
      <h3>{tr('Pay the Tax Authority')}</h3>
      <p className="muted small">{trf('Still to pay for this quarter: {amount}.', { amount: money(owed) })}</p>
      <div className="form-row">
        <AmountField label={tr('Amount')} value={amount} onChange={setAmount} />
        <label>{tr('Date')}<DateInput value={paidOn} onChange={(e) => setPaidOn(e.target.value)} max={todayIn()} /></label>
        <label>
          {tr('Method')}
          <select value={method} onChange={(e) => { setMethod(e.target.value); setBoxId(''); }}>
            {['bank', 'cash', 'cheque', 'other'].map((m) => <option key={m} value={m}>{tr(m)}</option>)}
          </select>
        </label>
        {needsBox ? (
          <label>
            {tr('Paid from')}
            <select value={boxId} onChange={(e) => setBoxId(e.target.value)}>
              <option value="">{tr('Choose…')}</option>
              {boxes.map((b) => <option key={b.id} value={b.id}>{b.code} · {b.name}</option>)}
            </select>
          </label>
        ) : null}
        <TextField label={tr('Reference (optional)')} max={100} value={reference} onChange={setReference} />
      </div>
      <Button
        disabled={busy || !fieldOk.amount(amount, { above: true }) || cash <= 0 || cash > owed || (needsBox && !boxes.some((b) => b.id === boxId))}
        onClick={() => run(async () => {
          const made = await api<{ number: string }>('/v1/finance/wht/payments', {
            method: 'POST',
            body: JSON.stringify({ periodStart: quarter, amountMinor: cash, paidOn, method, reference, treasuryAccountId: needsBox ? boxId : undefined }),
          });
          setAmount('');
          setReference('');
          return trf('Payment {number} recorded.', { number: made.number });
        })}
      >
        {busy ? tr('Saving…') : tr('Record payment')}
      </Button>
      {cash > owed ? <span className="error small"> {trf('Exceeds the outstanding balance of {amount}.', { amount: money(owed) })}</span> : null}
    </>
  );
}
