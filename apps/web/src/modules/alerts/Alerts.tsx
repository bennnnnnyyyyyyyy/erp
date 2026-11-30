import { useState } from 'react';
import { AmountField, fieldOk } from '../../components/Fields';
import { Loading } from '../../components/Loading';
import { FormToggle } from '../../components/FormToggle';
import { Button } from '../../components/ui/button';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import { parseAmount } from '../../lib/numbers';
import { Link } from '../../lib/router';
import { useLoad } from '../../lib/useLoad';
import { useSession } from '../../session';
import { Pill } from '../trade/common';

import { tr, trf } from '../../lib/i18n';
// Alert rules (sql/028). A rule says "when this happens, tell these people". Rules only send messages; they never change stock
// or approve anything. The rules are checked every five minutes. Owners and admins only.

type Recipient = { type: 'team' | 'role' | 'user'; id?: string; role?: string };
type Rule = { id: string; name: string; kind: Kind; itemId: string | null; reportId?: string | null; threshold: number | null; repeatHours: number; enabled: boolean; recipients: Recipient[]; timesFired: number; lastFiredAt: string | null };
type Team = { id: string; name: string; userIds: string[] };
type Person = { userId: string; name: string };
type Item = { id: string; sku: string; name: string };
type Kind = 'stock_below' | 'expiry_within' | 'receivable_overdue' | 'profit_negative' | 'forecast_stockout' | 'report_value';

const KIND: Record<Kind, { label: string; hint: string; unit?: string }> = {
  stock_below: { label: 'Stock below reorder level', hint: 'Leave blank to use each item\'s reorder level.', unit: 'units or fewer available' },
  expiry_within: { label: 'Batch nearing expiry', hint: 'Includes batches that have already expired.', unit: 'days before expiry' },
  receivable_overdue: { label: 'Customer invoice overdue', hint: 'Counted from the invoice date.', unit: 'days after the invoice date' },
  profit_negative: { label: 'Month-to-date net loss', hint: 'Sales minus the cost of goods sold and running costs, this month so far.' },
  forecast_stockout: { label: 'Forecast stock-out', hint: 'Based on the stock forecast: reports days of cover and forecast confidence. Items with no usage in 90 days are excluded.', unit: 'days of stock left, or fewer' },
  // Reports & Insights step 5 (sql/111): made from a saved report ("Alert me when"), not from this form; listed here to switch off or retire.
  report_value: { label: 'Report alert', hint: 'Made from a saved report in Reports & Insights.' },
};
/** The kinds this page's form makes (a report alert is made from its report). */
const FORM_KINDS = (Object.keys(KIND) as Kind[]).filter((k) => k !== 'report_value');
const ROLE_LABEL: Record<string, string> = { owner: 'All owners', admin: 'All admins', member: 'All members', viewer: 'All viewers' };

export function AlertsPage() {
  const session = useSession();
  const rules = useLoad(() => api<Rule[]>('/v1/alerts/rules'));
  const teams = useLoad(() => api<Team[]>('/v1/alerts/teams'));
  const people = useLoad(() => api<Person[]>('/v1/core/people'));
  const items = useLoad(() => api<Item[]>('/v1/inventory/items'));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ name: '', kind: 'stock_below' as Kind, itemId: '', threshold: '', repeatHours: '24', to: '' });
  const [teamName, setTeamName] = useState('');
  // MVP M4: change who a rule notifies (PUT /rules/:id/recipients already existed; only the screen was missing).
  const [changing, setChanging] = useState<{ id: string; to: string } | null>(null);
  const canManage = session.permissions.includes('alerts.rules.manage');

  async function run(work: () => Promise<string>, after: () => void) {
    setBusy(true); setMsg(null);
    try { setMsg({ ok: true, text: await work() }); after(); } catch (e) { setMsg({ ok: false, text: (e as Error).message }); } finally { setBusy(false); }
  }
  const reloadAll = () => { rules.reload(); teams.reload(); };

  if (!rules.data || !teams.data || !people.data || !items.data) return <section className="page"><Loading error={rules.error ?? teams.error} /></section>;
  const person = (id?: string) => people.data?.find((p) => p.userId === id)?.name ?? 'Someone';
  // The rule description, built in the language in use: the sentence pieces are translated and the numbers and names are filled in.
  const ruleText = (r: Rule) => {
    const k = KIND[r.kind];
    const base = tr(k.label);
    if (r.kind === 'stock_below') return `${base} (${itemLabel(r.itemId)}${r.threshold !== null ? trf(', {n} or fewer', { n: r.threshold }) : tr(', at its reorder level')})`;
    if (r.kind === 'forecast_stockout') return `${base} (${itemLabel(r.itemId)}): ${r.threshold} ${tr(k.unit ?? '')}`;
    // The limit of a report alert may be money in minor units: its report says what it watches.
    if (r.kind === 'report_value') return base;
    return r.threshold !== null ? `${base}: ${r.threshold} ${tr(k.unit ?? '')}` : base;
  };
  const recipientLabel = (r: Recipient) => (r.type === 'team' ? trf('Team: {name}', { name: teams.data?.find((t) => t.id === r.id)?.name ?? '?' }) : r.type === 'role' ? tr(ROLE_LABEL[r.role ?? ''] ?? r.role ?? '') : person(r.id));
  const recipientOptions = [
    ...teams.data.map((t) => ({ value: `team:${t.id}`, label: trf('Team: {name}', { name: t.name }) })),
    ...Object.entries(ROLE_LABEL).map(([role, label]) => ({ value: `role:${role}`, label: tr(label) })),
    ...people.data.map((p) => ({ value: `user:${p.userId}`, label: p.name })),
  ];
  const itemLabel = (id: string | null) => (id ? (() => { const i = items.data?.find((x) => x.id === id); return i ? `${i.sku} · ${i.name}` : 'one item'; })() : 'every item');
  const needsNumber = f.kind === 'expiry_within' || f.kind === 'receivable_overdue' || f.kind === 'forecast_stockout';
  const parse = (to: string): Recipient => { const [type, id] = to.split(':'); return type === 'role' ? { type: 'role', role: id } : { type: type as 'team' | 'user', id }; };

  return (
    <section className="page wide">
      <h1>{tr('Alerts')}</h1>
      <p className="muted">{tr('Alerts for low stock, expiring batches and overdue receivables.')}</p>
      {msg && <p className={msg.ok ? 'notice' : 'error notice'}>{msg.text}</p>}

      {canManage && (
        <FormToggle label={tr('Add a rule')}>
          <div className="form-row">
            <label>{tr('Name')}<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder={tr('e.g. Main item running low')} /></label>
            <label>{tr('Trigger')}
              <select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Kind, threshold: '' })}>
                {FORM_KINDS.map((k) => <option key={k} value={k}>{tr(KIND[k].label)}</option>)}
              </select>
            </label>
            {(f.kind === 'stock_below' || f.kind === 'forecast_stockout') && (
              <label>{tr('For')}
                <select value={f.itemId} onChange={(e) => setF({ ...f, itemId: e.target.value })}><option value="">{tr('Every item')}</option>{items.data.map((i) => <option key={i.id} value={i.id}>{i.sku} · {i.name}</option>)}</select>
              </label>
            )}
            {KIND[f.kind].unit && <AmountField label={<>{needsNumber ? tr('Number') : tr('Number (optional)')} ({tr(KIND[f.kind].unit ?? '')})</>} decimals={3} value={f.threshold} onChange={(threshold) => setF({ ...f, threshold })} />}
          </div>
          <p className="muted small">{tr(KIND[f.kind].hint)}</p>
          <div className="form-row">
            <label>{tr('Recipients')}
              <select value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })}><option value="">{tr('Choose…')}</option>{recipientOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
            </label>
            <label>{tr('Send again after (hours)')}<input inputMode="numeric" value={f.repeatHours} onChange={(e) => setF({ ...f, repeatHours: e.target.value })} /></label>
          </div>
          <div><Button disabled={busy || !f.name.trim() || !f.to || (needsNumber && f.threshold === '') || !fieldOk.amount(f.threshold, { decimals: 3 })} onClick={() => run(async () => {
            await api('/v1/alerts/rules', { method: 'POST', body: JSON.stringify({ name: f.name, kind: f.kind, itemId: f.itemId, threshold: f.threshold.trim() === '' ? null : parseAmount(f.threshold), repeatHours: Number(f.repeatHours) || 24, recipients: [parse(f.to)] }) });
            return trf('Rule "{name}" added.', { name: f.name.trim() });
          }, () => { setF({ ...f, name: '', threshold: '', to: '' }); reloadAll(); })}>{busy ? tr('Saving…') : tr('Add rule')}</Button></div>
        </FormToggle>
      )}

      <h2 className="related">{tr('Rules')}</h2>
      <p className="muted small">{tr('The rules are checked every five minutes.')}</p>
      <div className="table-wrap"><table><thead><tr><th scope="col">{tr('Rule')}</th><th scope="col">{tr('When')}</th><th scope="col">{tr('Recipients')}</th><th scope="col">{tr('Send again after')}</th><th scope="col">{tr('Times sent')}</th><th scope="col">{tr('State')}</th><th scope="col"><span className="sr-only">{tr('Actions')}</span></th></tr></thead><tbody>
        {rules.data.map((r) => (
          <tr key={r.id}><td>{r.name}</td>
            <td>{r.kind === 'report_value' && r.reportId ? <Link to={`/reports/${r.reportId}`}>{ruleText(r)}</Link> : ruleText(r)}</td>
            <td>
              {changing?.id === r.id ? (
                <span className="flex flex-wrap gap-2">
                  <select aria-label={tr('Recipients')} value={changing.to} onChange={(e) => setChanging({ id: r.id, to: e.target.value })}>
                    <option value="">{tr('Choose…')}</option>
                    {recipientOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <Button size="sm" disabled={busy || !changing.to} onClick={() => run(async () => {
                    await api(`/v1/alerts/rules/${r.id}/recipients`, { method: 'PUT', body: JSON.stringify({ recipients: [parse(changing.to)] }) });
                    setChanging(null);
                    return trf('Recipients of "{name}" changed.', { name: r.name });
                  }, reloadAll)}>{tr('Save')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setChanging(null)}>{tr('Cancel')}</Button>
                </span>
              ) : (
                <>
                  {r.recipients.map(recipientLabel).join(', ')}
                  {canManage && <> <Button size="sm" variant="ghost" disabled={busy} onClick={() => setChanging({ id: r.id, to: '' })}>{tr('Change')}</Button></>}
                </>
              )}
            </td><td>{r.repeatHours} h</td>
            <td>{r.timesFired}{r.lastFiredAt ? <span className="muted small"> {tr('· last')} {formatDateTime(r.lastFiredAt, session.org)}</span> : ''}</td>
            <td><Pill status={r.enabled ? 'received' : 'cancelled'} label={r.enabled ? tr('On') : tr('Off')} /></td>
            <td>{canManage && <span className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => { await api(`/v1/alerts/rules/${r.id}/enabled`, { method: 'POST', body: JSON.stringify({ enabled: !r.enabled }) }); return `${r.name}: ${r.enabled ? 'off' : 'on'}.`; }, reloadAll)}>{r.enabled ? tr('Turn off') : tr('Turn on')}</Button>
              <Button variant="outline" size="sm" disabled={busy} onClick={() => run(async () => { await api(`/v1/alerts/rules/${r.id}/test`, { method: 'POST' }); return 'A test message was sent to you (see Messages).'; }, () => undefined)}>{tr('Send test')}</Button>
              <Button variant="ghost" size="sm" disabled={busy} onClick={() => run(async () => { await api(`/v1/alerts/rules/${r.id}/retire`, { method: 'POST' }); return trf('{name} removed (kept in the history).', { name: r.name }); }, reloadAll)}>{tr('Remove')}</Button>
            </span>}</td></tr>
        ))}
        {!rules.data.length && <tr><td colSpan={7} className="muted empty">{tr('No rules yet.')}</td></tr>}
      </tbody></table></div>

      <h2 className="related">{tr('Teams')}</h2>
      <p className="muted small">{tr('Teams group recipients (for example Purchasing, Warehouse, Management) so a rule can notify a whole team.')}</p>
      {teams.data.length === 0 && canManage && <Button variant="outline" disabled={busy} onClick={() => run(async () => { await api('/v1/alerts/defaults', { method: 'POST' }); return 'Purchasing, Warehouse and Management teams created.'; }, reloadAll)}>{tr('Create the standard teams')}</Button>}
      {teams.data.map((t) => (
        <div key={t.id} className="form-card stack">
          <strong>{t.name}</strong>
          <div className="form-row">
            {(people.data ?? []).map((p) => {
              const on = t.userIds.includes(p.userId);
              return <label key={p.userId} style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                <input type="checkbox" style={{ width: 'auto', margin: 0 }} checked={on} disabled={busy || !canManage}
                  onChange={() => run(async () => { await api(`/v1/alerts/teams/${t.id}/members`, { method: 'PUT', body: JSON.stringify({ userIds: on ? t.userIds.filter((x) => x !== p.userId) : [...t.userIds, p.userId] }) }); return trf('{name} updated.', { name: t.name }); }, reloadAll)} />
                {p.name}</label>;
            })}
          </div>
        </div>
      ))}
      {canManage && (
        <div className="form-row">
          <label>{tr('New team')}<input value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder={tr('e.g. Quality')} /></label>
          <Button variant="outline" disabled={busy || !teamName.trim()} onClick={() => run(async () => { await api('/v1/alerts/teams', { method: 'POST', body: JSON.stringify({ name: teamName }) }); return trf('Team "{name}" added.', { name: teamName.trim() }); }, () => { setTeamName(''); reloadAll(); })}>{tr('Add team')}</Button>
        </div>
      )}
    </section>
  );
}
