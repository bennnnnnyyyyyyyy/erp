import { useState } from 'react';
import { FX_CBE_RATES, FX_RATES_FROM, type CbeRate, type FxSettings } from '@erp/shared';
import { ConfirmButton } from '../../../components/FormToggle';
import { Loading } from '../../../components/Loading';
import { Button } from '../../../components/ui/button';
import { api } from '../../../lib/api';
import { formatDay } from '../../../lib/format';
import { tr } from '../../../lib/i18n';
import { useLoad } from '../../../lib/useLoad';
import { useSession } from '../../../session';
import { Notice, useNotice } from '../../accounting/common';

// Central Bank of Egypt rates (sql/132, accounting plan job 6). The CBE website refuses programs, so the owner or a head accountant
// types the day's buy and sell rate; the company chooses where rates come from and which CBE rate it uses (mid until the accountant
// decides). The database checks who may change them.

const FROM_LABEL: Record<FxSettings['ratesFrom'], string> = { cbe: 'Central Bank of Egypt (typed here)', reference: 'Reference service (daily, automatic)' };
const RATE_LABEL: Record<FxSettings['cbeRate'], string> = { mid: 'Middle of buy and sell', buy: 'Buy rate', sell: 'Sell rate' };

/** Where a rate came from, for the rates table (core_fx_rate's source). */
export function fxSourceLabel(source: string): string {
  if (source.startsWith('cbe:')) return tr('Central Bank of Egypt (typed)');
  if (source.endsWith(':fallback')) return tr('Reference service (no Central Bank rate)');
  return tr('Reference service');
}

const RATE_RE = /^\d{1,9}(\.\d{1,6})?$/;

export function CbeRates({ onChanged }: { onChanged: () => void }) {
  const session = useSession();
  const settings = useLoad(() => api<FxSettings>('/v1/core/fx/settings'));
  const typed = useLoad(() => api<CbeRate[]>('/v1/core/fx/cbe'));
  const { message, busy, run } = useNotice();
  const today = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(today);
  const [currency, setCurrency] = useState('USD');
  const [buy, setBuy] = useState('');
  const [sell, setSell] = useState('');

  if (!settings.data) return <Loading error={settings.error} rows={1} />;
  const s = settings.data;
  const after = () => { settings.reload(); typed.reload(); onChanged(); };
  const save = (p: Partial<FxSettings>) => run(async () => {
    await api('/v1/core/fx/settings', { method: 'PUT', body: JSON.stringify(p) });
    return tr('Saved.');
  }, after);
  const goodFigures = RATE_RE.test(buy) && RATE_RE.test(sell) && Number(buy) > 0 && Number(sell) >= Number(buy);

  return (
    <div className="stack">
      <h3>{tr('Central Bank of Egypt rates')}</h3>
      <p className="muted small">{tr('The Central Bank does not let programs read its website, so its rate is typed here. A typed rate is used for that day and after, until the reference service has a newer day.')}</p>
      <Notice message={message} />
      <div className="form-row">
        <label>{tr('Rates from')}
          <select value={s.ratesFrom} disabled={!s.canEdit || busy} onChange={(e) => save({ ratesFrom: e.target.value as FxSettings['ratesFrom'] })}>
            {FX_RATES_FROM.map((k) => <option key={k} value={k}>{tr(FROM_LABEL[k])}</option>)}
          </select>
        </label>
        <label>{tr('Central Bank rate used')}
          <select value={s.cbeRate} disabled={!s.canEdit || busy} onChange={(e) => save({ cbeRate: e.target.value as FxSettings['cbeRate'] })}>
            {FX_CBE_RATES.map((k) => <option key={k} value={k}>{tr(RATE_LABEL[k])}</option>)}
          </select>
        </label>
      </div>
      {!s.canEdit ? <p className="muted small">{tr('Only the owner or the head accountant can set this.')}</p> : (
        <div className="form-row">
          <label>{tr('Date')}<input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <label>{tr('Currency')}<input value={currency} maxLength={3} autoComplete="off" onChange={(e) => setCurrency(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} /></label>
          <label>{tr('Buy (EGP)')}<input inputMode="decimal" value={buy} maxLength={16} onChange={(e) => setBuy(e.target.value.replace(/[^\d.]/g, ''))} /></label>
          <label>{tr('Sell (EGP)')}<input inputMode="decimal" value={sell} maxLength={16} onChange={(e) => setSell(e.target.value.replace(/[^\d.]/g, ''))} /></label>
          <Button variant="outline" disabled={busy || !goodFigures || currency.length !== 3 || currency === 'EGP' || !date} onClick={() => run(async () => {
            await api('/v1/core/fx/cbe', { method: 'POST', body: JSON.stringify({ date, currency, buy, sell }) });
            setBuy(''); setSell('');
            return tr('Rate saved.');
          }, after)}>{tr('Save rate')}</Button>
        </div>
      )}
      {buy && sell && !goodFigures ? <p className="error small">{tr('Type numbers with up to 6 decimals; the sell rate cannot be below the buy rate.')}</p> : null}
      {!typed.data ? <Loading error={typed.error} rows={2} /> : typed.data.length ? (
        <div className="table-wrap"><table><thead><tr>
          <th scope="col">{tr('Date')}</th><th scope="col">{tr('Currency')}</th><th scope="col" className="right">{tr('Buy (EGP)')}</th>
          <th scope="col" className="right">{tr('Sell (EGP)')}</th><th scope="col"><span className="sr-only">{tr('Actions')}</span></th>
        </tr></thead><tbody>
          {typed.data.map((r) => (
            <tr key={r.id}>
              <td>{formatDay(r.rateDate, session.org)}</td><td>{r.currency}</td>
              <td className="right">{r.buy.toFixed(4)}</td><td className="right">{r.sell.toFixed(4)}</td>
              <td>{s.canEdit ? (
                <ConfirmButton size="sm" label={tr('Remove')} confirmLabel={tr('Yes, remove')} question={tr('Remove this typed rate?')} disabled={busy}
                  onConfirm={() => run(async () => {
                    await api(`/v1/core/fx/cbe/${r.id}`, { method: 'DELETE' });
                    return tr('Rate removed.');
                  }, after)} />
              ) : null}</td>
            </tr>
          ))}
        </tbody></table></div>
      ) : <p className="muted small">{tr('No Central Bank rates typed yet.')}</p>}
    </div>
  );
}
