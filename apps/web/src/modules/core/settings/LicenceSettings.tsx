import { useState } from 'react';
import { MODULES, type LicenceStatus } from '@erp/shared';
import { Button } from '../../../components/ui/button';
import { Loading } from '../../../components/Loading';
import { api } from '../../../lib/api';
import { formatDay } from '../../../lib/format';
import { tr, trf } from '../../../lib/i18n';
import { useLoad } from '../../../lib/useLoad';
import { useReloadSession, useSession } from '../../../session';

// Settings → Licence (on-premises servers only; documentation/plans/LICENCE_PLAN.md, sql/119). Owners and admins see the licence and
// how much of it is used; owners upload a new licence file (the API checks our signature, the database saves it and writes the
// audit log). The page is only in the menu on a server that uses a licence (registry: visible).

const STATE_TEXT: Record<LicenceStatus['state'], string> = {
  not_required: 'This server does not use a licence.',
  missing: 'This server has no licence yet: it is read-only until an owner uploads one.',
  ok: 'The licence is valid.',
  warning: 'The licence ends soon. Ask us for the new licence file and upload it here.',
  grace: 'The licence has ended. The server becomes read-only after the grace days: upload a new licence.',
  read_only: 'The licence has ended: the server is read-only until a new licence is uploaded.',
  invalid: 'The stored licence is not valid (it is not signed by us, or it was changed): the server is read-only until a valid licence is uploaded.',
};

export function LicenceSettings() {
  const session = useSession();
  const reloadSession = useReloadSession();
  const licence = useLoad(() => api<LicenceStatus>('/v1/core/licence'));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const isOwner = session.role === 'owner';

  if (!licence.data) return <section className="page"><h1>{tr('Licence')}</h1><Loading error={licence.error} /></section>;
  const l = licence.data;
  const day = (d: string | null | undefined) => (d ? formatDay(d, session.org) : '—');
  const moduleName = (key: string) => tr(MODULES.find((m) => m.key === key)?.name ?? key);
  const bad = l.state === 'missing' || l.state === 'read_only' || l.state === 'invalid' || l.state === 'grace';

  async function upload(file: File) {
    setBusy(true);
    setMessage(null);
    try {
      const text = await file.text();
      const saved = await api<LicenceStatus>('/v1/core/licence', { method: 'PUT', body: JSON.stringify({ file: text }) });
      licence.setData(saved);
      setMessage({ ok: true, text: trf('Licence {id} saved. It runs until {date}.', { id: saved.licenceId ?? '', date: day(saved.expires) }) });
      reloadSession();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="page">
      <h1>{tr('Licence')}</h1>
      <p className={bad ? 'error' : 'muted'} role={bad ? 'alert' : undefined}>
        {tr(STATE_TEXT[l.state])}
      </p>
      {l.required && l.licenceId ? (
        <div className="form-card stack">
          <dl className="facts">
            <div><dt>{tr('Customer')}</dt><dd>{l.customer}</dd></div>
            <div><dt>{tr('Licence number')}</dt><dd dir="ltr">{l.licenceId}</dd></div>
            <div><dt>{tr('Issued')}</dt><dd>{day(l.issued)}</dd></div>
            <div><dt>{tr('Valid until')}</dt><dd>{day(l.expires)}</dd></div>
            <div><dt>{tr('People')}</dt><dd>{trf('{used} of {max}', { used: l.usedUsers ?? 0, max: l.maxUsers ?? 0 })}</dd></div>
            <div><dt>{tr('Companies')}</dt><dd>{trf('{used} of {max}', { used: l.usedCompanies ?? 0, max: l.maxCompanies ?? 0 })}</dd></div>
            <div><dt>{tr('Apps')}</dt><dd>{(l.modules ?? []).map(moduleName).join(', ') || '—'}</dd></div>
          </dl>
          <p className="muted small">{tr('People are counted once, even when they belong to more than one company. Core settings are always included.')}</p>
        </div>
      ) : null}
      {l.required ? (
        <div className="form-card stack">
          <h2>{tr('Upload a new licence')}</h2>
          {isOwner ? (
            <>
              <p className="muted small">{tr('Choose the licence file we sent you. It takes effect at once; the old one is kept in the history.')}</p>
              <label>
                {tr('Licence file')}
                <input
                  type="file"
                  accept=".licence,.json,application/json"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void upload(f);
                  }}
                />
              </label>
              {busy ? <p className="muted small">{tr('Checking the licence…')}</p> : null}
            </>
          ) : (
            <p className="muted small">{tr('Only an owner can upload a new licence.')}</p>
          )}
          {message ? <p className={message.ok ? 'muted' : 'error'} role={message.ok ? 'status' : 'alert'}>{message.text}</p> : null}
        </div>
      ) : null}
    </section>
  );
}
