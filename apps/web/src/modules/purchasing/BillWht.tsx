import { useState } from 'react';
import { formatMoney } from '@erp/shared';
import { api } from '../../lib/api';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { tr, trf } from '../../lib/i18n';

// Withholding tax on one supplier bill (sql/131). The rate is the supplier's unless the bill has its own; the tax is kept back from
// each payment (its share), and paid to the Tax Authority later (Finance → Withholding tax). The choice can change only before the
// bill's first payment: the database refuses after that.

type BillWhtInfo = {
  on: boolean;
  source: 'supplier' | 'bill';
  rateId: string | null;
  rate: number | null;
  label: string | null;
  baseMinor: number;
  thresholdMinor: number;
  whtMinor: number;
  paidWhtMinor: number;
};
type Rates = { on: boolean; rates: { id: string; label: string }[] };

export function BillWht({ billId, currency, onChanged }: { billId: string; currency: string; onChanged?: () => void }) {
  const session = useSession();
  // Before the database update these requests fail: nothing is shown.
  const info = useLoad(() => api<BillWhtInfo>(`/v1/purchasing/supplier-invoices/${billId}/wht`).catch(() => null), { live: ['finance_payment', 'supplier_note'] });
  const rates = useLoad(() => api<Rates>('/v1/purchasing/wht').catch(() => null));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const w = info.data;
  if (!w?.on) return null;
  const canChange = (session.role === 'owner' || session.role === 'admin') && w.paidWhtMinor === 0;
  const money = (n: number) => formatMoney({ amountMinor: n, currency });
  const choice = w.source === 'supplier' ? 'supplier' : (w.rateId ?? 'none');

  return (
    <section aria-label={tr('Withholding tax')}>
      <h2 className="related">{tr('Withholding tax')}</h2>
      <dl className="facts">
        <div><dt>{tr('Rate')}</dt><dd>{w.label ? `${w.label}` : tr('Not subject')}{w.source === 'bill' ? ` ${tr('(this bill only)')}` : ''}</dd></div>
        <div><dt>{tr('Base (before VAT, after notes)')}</dt><dd className="amount">{money(w.baseMinor)}</dd></div>
        <div><dt>{tr('Tax to keep back')}</dt><dd className="amount">{money(w.whtMinor)}</dd></div>
        <div><dt>{tr('Kept back so far')}</dt><dd className="amount">{money(w.paidWhtMinor)}</dd></div>
      </dl>
      {w.rateId && w.whtMinor === 0 ? (
        <p className="muted small">{trf('No tax: the bill is not over the threshold of {amount}.', { amount: money(w.thresholdMinor) })}</p>
      ) : null}
      {canChange && rates.data ? (
        <label>
          {tr('Withholding tax on this bill')}
          <select
            value={choice}
            disabled={saving}
            onChange={async (e) => {
              setSaving(true);
              setError(null);
              try {
                await api(`/v1/purchasing/supplier-invoices/${billId}/wht`, { method: 'PUT', body: JSON.stringify({ choice: e.target.value }) });
                info.reload();
                onChanged?.();
              } catch (err) {
                setError((err as Error).message);
              } finally {
                setSaving(false);
              }
            }}
          >
            <option value="supplier">{tr("As the supplier's rate")}</option>
            <option value="none">{tr('No withholding tax on this bill')}</option>
            {rates.data.rates.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </label>
      ) : null}
      {error ? <p className="error small">{error}</p> : null}
    </section>
  );
}
