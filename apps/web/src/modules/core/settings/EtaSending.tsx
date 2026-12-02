import { useState } from 'react';
import { FIELD_MAX } from '@erp/shared';
import { TextField } from '../../../components/Fields';
import { Loading } from '../../../components/Loading';
import { Button } from '../../../components/ui/button';
import { api } from '../../../lib/api';
import { formatDateTime } from '../../../lib/format';
import { tr, trf } from '../../../lib/i18n';
import { Link } from '../../../lib/router';
import { useLoad } from '../../../lib/useLoad';
import { useSession } from '../../../session';

// Sending to the Tax Authority (sql/128; accounting plan job 1a). Four parts of Settings, E-invoicing:
//   the connection: whether sending is on, the callback address and a callback key (shown once, only its hash is kept);
//   what was sent: each invoice and note with the Tax Authority's answer, and "Send again" for a refused or failed one;
//   items and customers still missing ETA data, each with a small form (the routes existed since sql/036; no screen called them).
// The client ID and secret live with the other connections (Settings, Integrations), where "Check connection" signs in once.

type Connection = { sending: boolean; callbackUrl: string | null; keyMadeAt: string | null };
type EtaDoc = {
  id: string;
  kind: 'invoice' | 'credit' | 'debit';
  number: string;
  status: string;
  environment: string | null;
  attempts: number;
  nextAttemptAt: string;
  lastError: string | null;
  submittedAt: string | null;
  createdAt: string;
};
type EtaItem = { id: string; sku: string; name: string; itemType: string | null; itemCode: string | null; unitCode: string | null };
type EtaCustomer = {
  id: string;
  name: string;
  taxIdType: 'B' | 'P' | 'F' | null;
  taxNumber: string | null;
  country: string | null;
  governate: string | null;
  regionCity: string | null;
  street: string | null;
  buildingNumber: string | null;
};
type Codes = { unitTypes: { code: string; description: string }[] };

const STATUS_LABEL: Record<string, string> = {
  queued: 'Waiting to be sent',
  submitted: 'Sent, waiting for the answer',
  valid: 'Accepted',
  invalid: 'Refused',
  rejected: 'Rejected by the customer',
  cancelled: 'Cancelled',
  withdrawn: 'Not sent (invoice voided)',
  failed: 'Not sent',
};
const KIND_LABEL: Record<EtaDoc['kind'], string> = { invoice: 'Invoice', credit: 'Credit note', debit: 'Debit note' };

type Msg = { ok: boolean; text: string } | null;
const Message = ({ m }: { m: Msg }) => (m ? <p className={m.ok ? 'notice' : 'error notice'} role={m.ok ? 'status' : 'alert'}>{m.text}</p> : null);

export function EtaConnectionCard({ canManage }: { canManage: boolean }) {
  const session = useSession();
  const conn = useLoad(() => api<Connection>('/v1/einvoicing/connection'));
  const [made, setMade] = useState<{ callbackUrl: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  if (!conn.data) return <div className="form-card"><Loading error={conn.error} /></div>;
  const c = conn.data;

  async function makeKey() {
    setBusy(true);
    setMsg(null);
    try {
      setMade(await api<{ callbackUrl: string; key: string }>('/v1/einvoicing/callback-key', { method: 'POST' }));
      conn.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form-card stack">
      <h2 className="related">{tr('Sending to the Tax Authority')}</h2>
      <p style={{ marginBlock: 0 }}>
        {c.sending ? tr('On: each issued invoice and each approved credit or debit note is sent within a few minutes.') : tr('Off: nothing is sent.')}{' '}
        <Link to="/settings/integrations">{tr('Client ID, secret and switch (Integrations)')}</Link>
      </p>
      <p className="muted small" style={{ marginBlock: 0 }}>
        {tr('The Tax Authority tells us its answer at this address. Enter it with the callback key on the ETA portal, where you registered your ERP system.')}
      </p>
      <p style={{ marginBlock: 0 }}>
        {tr('Callback address')}: {c.callbackUrl ? <code dir="ltr">{made?.callbackUrl ?? c.callbackUrl}</code> : <span className="muted">{tr('Not made yet.')}</span>}
      </p>
      {c.keyMadeAt && <p className="muted small" style={{ marginBlock: 0 }}>{trf('Callback key made {when}.', { when: formatDateTime(c.keyMadeAt, session.org) })}</p>}
      {made && (
        <p className="notice" role="status">
          {tr('Callback key (copy it now, it is not shown again)')}: <code dir="ltr">{made.key}</code>
        </p>
      )}
      <Message m={msg} />
      {canManage && (
        <div>
          <Button type="button" variant="outline" disabled={busy} onClick={makeKey}>
            {c.keyMadeAt ? tr('Make a new callback key (the old one stops working)') : tr('Make the callback address and key')}
          </Button>
        </div>
      )}
    </div>
  );
}

export function EtaDocumentsCard({ canManage }: { canManage: boolean }) {
  const session = useSession();
  const [status, setStatus] = useState('');
  const docs = useLoad(() => api<EtaDoc[]>(`/v1/einvoicing/documents${status ? `?status=${status}` : ''}`));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);

  async function sendAgain(d: EtaDoc) {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/v1/einvoicing/documents/${d.id}/send-again`, { method: 'POST' });
      setMsg({ ok: true, text: trf('{number} will be sent again within a few minutes.', { number: d.number }) });
      docs.reload();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form-card stack">
      <h2 className="related">{tr('Sent to the Tax Authority')}</h2>
      <label>
        {tr('Show')}
        <select value={status} onChange={(e) => { setStatus(e.target.value); docs.reload(); }}>
          <option value="">{tr('All')}</option>
          {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}
        </select>
      </label>
      <Message m={msg} />
      {!docs.data ? (
        <Loading error={docs.error} />
      ) : docs.data.length === 0 ? (
        <p className="muted small">{tr('Nothing sent yet.')}</p>
      ) : (
        <div className="table-wrap"><table><thead><tr>
          <th scope="col">{tr('Document')}</th><th scope="col">{tr('Status')}</th><th scope="col">{tr('Sent')}</th><th scope="col">{tr('Problem')}</th><th scope="col"><span className="sr-only">{tr('Actions')}</span></th>
        </tr></thead><tbody>
          {docs.data.map((d) => (
            <tr key={d.id}>
              <td className="nowrap">{tr(KIND_LABEL[d.kind])} <code dir="ltr">{d.number}</code></td>
              <td>{tr(STATUS_LABEL[d.status] ?? d.status)}{d.environment === 'preprod' ? <span className="muted small"> ({tr('test system')})</span> : null}</td>
              <td className="nowrap">{d.submittedAt ? formatDateTime(d.submittedAt, session.org) : d.status === 'queued' && d.attempts > 0 ? trf('Next try {when}', { when: formatDateTime(d.nextAttemptAt, session.org) }) : '—'}</td>
              <td className="small">{d.lastError ?? ''}</td>
              <td>{canManage && (d.status === 'invalid' || d.status === 'failed') ? <Button size="sm" variant="outline" disabled={busy} onClick={() => sendAgain(d)}>{tr('Send again')}</Button> : null}</td>
            </tr>
          ))}
        </tbody></table></div>
      )}
    </div>
  );
}

function ItemRow({ item, units, canManage, onSaved }: { item: EtaItem; units: Codes['unitTypes']; canManage: boolean; onSaved: () => void }) {
  const [type, setType] = useState(item.itemType ?? 'EGS');
  const [code, setCode] = useState(item.itemCode ?? '');
  const [unit, setUnit] = useState(item.unitCode ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function save() {
    setBusy(true);
    setErr(null);
    try {
      await api(`/v1/einvoicing/items/${item.id}/codes`, { method: 'PUT', body: JSON.stringify({ itemType: type, itemCode: code.trim(), unitCode: unit }) });
      onSaved();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <tr>
      <td><code>{item.sku}</code> {item.name}</td>
      <td>
        <select aria-label={trf('Code type of {sku}', { sku: item.sku })} disabled={!canManage} value={type} onChange={(e) => setType(e.target.value)}>
          <option value="EGS">EGS</option><option value="GS1">GS1</option>
        </select>
      </td>
      <td><input aria-label={trf('ETA item code of {sku}', { sku: item.sku })} dir="ltr" maxLength={100} disabled={!canManage} value={code} placeholder={type === 'EGS' ? 'EG-…' : ''} onChange={(e) => setCode(e.target.value)} /></td>
      <td>
        <select aria-label={trf('ETA unit of {sku}', { sku: item.sku })} disabled={!canManage} value={unit} onChange={(e) => setUnit(e.target.value)}>
          <option value="">—</option>
          {units.map((u) => <option key={u.code} value={u.code}>{u.code} {u.description}</option>)}
        </select>
      </td>
      <td>
        {canManage && <Button size="sm" variant="outline" disabled={busy || !code.trim() || !unit} onClick={save}>{tr('Save')}</Button>}
        {err && <span className="error small" role="alert"> {err}</span>}
      </td>
    </tr>
  );
}

export function EtaItemsCard({ canManage }: { canManage: boolean }) {
  const [all, setAll] = useState(false);
  const items = useLoad(() => api<EtaItem[]>(`/v1/einvoicing/items${all ? '' : '?missing=1'}`));
  const codes = useLoad(() => api<Codes>('/v1/einvoicing/codes'));
  return (
    <div className="form-card stack">
      <h2 className="related">{tr('ETA codes on items')}</h2>
      <p className="muted small" style={{ marginBlock: 0 }}>{tr('Each item sent to the Tax Authority needs its item code (EGS codes start with EG- and your registration number) and its unit.')}</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); items.reload(); }} />{tr('Show all items')}</label>
      {!items.data || !codes.data ? (
        <Loading error={items.error ?? codes.error} />
      ) : items.data.length === 0 ? (
        <p className="muted small">{tr('Every item has its ETA codes.')}</p>
      ) : (
        <div className="table-wrap"><table><thead><tr>
          <th scope="col">{tr('Item')}</th><th scope="col">{tr('Code type')}</th><th scope="col">{tr('ETA item code')}</th><th scope="col">{tr('ETA unit')}</th><th scope="col"><span className="sr-only">{tr('Actions')}</span></th>
        </tr></thead><tbody>
          {items.data.map((it) => <ItemRow key={`${it.id}-${it.itemCode}-${it.unitCode}`} item={it} units={codes.data!.unitTypes} canManage={canManage} onSaved={items.reload} />)}
        </tbody></table></div>
      )}
    </div>
  );
}

function CustomerForm({ c, canManage, onSaved }: { c: EtaCustomer; canManage: boolean; onSaved: () => void }) {
  const [f, setF] = useState({
    taxIdType: c.taxIdType ?? 'B',
    taxId: c.taxNumber ?? '',
    country: c.country ?? 'EG',
    governate: c.governate ?? '',
    regionCity: c.regionCity ?? '',
    street: c.street ?? '',
    buildingNumber: c.buildingNumber ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((x) => ({ ...x, [k]: v }));
  async function save() {
    setBusy(true);
    setMsg(null);
    try {
      await api(`/v1/einvoicing/customers/${c.id}/tax`, { method: 'PUT', body: JSON.stringify({ ...f, country: f.country.trim().toUpperCase() || 'EG' }) });
      setMsg({ ok: true, text: tr('Saved.') });
      onSaved();
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="stack" style={{ borderBlockStart: '1px solid var(--border, #ddd)', paddingBlockStart: '0.5rem' }}>
      <strong>{c.name}</strong>
      <div className="form-row">
        <label>{tr('Kind of customer')}
          <select disabled={!canManage} value={f.taxIdType} onChange={(e) => set('taxIdType')(e.target.value)}>
            <option value="B">{tr('Business (tax registration number, 9 digits)')}</option>
            <option value="P">{tr('Person (national ID, 14 digits)')}</option>
            <option value="F">{tr('Foreign (their tax id)')}</option>
          </select>
        </label>
        <TextField label={tr('Tax number')} disabled={!canManage} max={FIELD_MAX.taxNumber} dir="ltr" value={f.taxId} onChange={set('taxId')} />
        <TextField label={tr('Country code')} disabled={!canManage} max={2} dir="ltr" value={f.country} onChange={set('country')} />
      </div>
      <div className="form-row">
        <TextField label={tr('Governorate')} disabled={!canManage} max={100} value={f.governate} onChange={set('governate')} />
        <TextField label={tr('Region or city')} disabled={!canManage} max={100} value={f.regionCity} onChange={set('regionCity')} />
        <TextField label={tr('Street')} disabled={!canManage} max={100} value={f.street} onChange={set('street')} />
        <TextField label={tr('Building number')} disabled={!canManage} max={100} value={f.buildingNumber} onChange={set('buildingNumber')} />
      </div>
      <Message m={msg} />
      {canManage && <div><Button size="sm" variant="outline" disabled={busy} onClick={save}>{tr('Save')}</Button></div>}
    </div>
  );
}

export function EtaCustomersCard({ canManage }: { canManage: boolean }) {
  const [all, setAll] = useState(false);
  const list = useLoad(() => api<EtaCustomer[]>(`/v1/einvoicing/customers${all ? '' : '?missing=1'}`));
  return (
    <div className="form-card stack">
      <h2 className="related">{tr('Tax identity of customers')}</h2>
      <p className="muted small" style={{ marginBlock: 0 }}>{tr('The tax number is the same one as on the customer card. A business or foreign customer also needs a full address.')}</p>
      <label className="flex items-center gap-2"><input type="checkbox" checked={all} onChange={(e) => { setAll(e.target.checked); list.reload(); }} />{tr('Show all customers')}</label>
      {!list.data ? (
        <Loading error={list.error} />
      ) : list.data.length === 0 ? (
        <p className="muted small">{tr('Every customer has a tax identity.')}</p>
      ) : (
        list.data.map((c) => <CustomerForm key={`${c.id}-${c.taxIdType}-${c.taxNumber}`} c={c} canManage={canManage} onSaved={list.reload} />)
      )}
    </div>
  );
}
