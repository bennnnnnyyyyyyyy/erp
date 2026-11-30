import { useState } from 'react';
import { PHONE_REGIONS, readPhoneRegion } from '@erp/shared';
import { Button } from './ui/button';
import { countryName } from './Fields';
import { api } from '../lib/api';
import { tr } from '../lib/i18n';
import { useReloadSession, useSession } from '../session';

// The company's phone region (sql/117; Ben, 25 Nov 2026: "10-15 with either + or 00 or 0 if the company set a region (if company is
// local only ask them in the intro as well)"). One question, asked in Settings and in the setup intro: a company that works in one
// country reads numbers starting with 0 as that country's; one that works in several asks for + or 00 and the country code.

/** The question and its answer. `compact`: no card frame and no heading (inside the setup intro). `onSaved` runs after a save. */
export function PhoneRegionCard({ compact, onSaved }: { compact?: boolean; onSaved?: () => void }) {
  const session = useSession();
  const reloadSession = useReloadSession();
  const current = readPhoneRegion(session.org?.phoneRegion);
  const [oneCountry, setOneCountry] = useState(current !== 'none');
  const [country, setCountry] = useState(current === 'none' ? 'EG' : current);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const chosen = oneCountry ? country : 'none';
  const countries = (PHONE_REGIONS as readonly string[]).includes(country) ? [...PHONE_REGIONS] : [country, ...PHONE_REGIONS];

  async function save() {
    setBusy(true);
    setMessage(null);
    try {
      await api('/v1/core/org/phone-region', { method: 'PUT', body: JSON.stringify({ region: chosen }) });
      setMessage({ ok: true, text: tr('Saved.') });
      reloadSession();
      onSaved?.();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const body = (
    <>
      <p className="muted small">{tr('Does your company work only in one country? Phone numbers that start with 0 are then read as numbers of that country. Numbers in other countries start with + or 00 and the country code.')}</p>
      <fieldset className="stack" aria-label={tr('Phone numbers')}>
        <label className="option-switch">
          <input type="radio" name="phone-region" checked={oneCountry} onChange={() => setOneCountry(true)} />
          <span>{tr('Only in one country')}</span>
        </label>
        {oneCountry ? (
          <label>
            {tr('Country')}
            <select value={country} onChange={(e) => setCountry(e.target.value)}>
              {countries.map((c) => (
                <option key={c} value={c}>
                  {countryName(c)}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label className="option-switch">
          <input type="radio" name="phone-region" checked={!oneCountry} onChange={() => setOneCountry(false)} />
          <span>{tr('In several countries (every number starts with + or 00)')}</span>
        </label>
      </fieldset>
      {message ? <p className={message.ok ? 'muted small' : 'error'} role={message.ok ? 'status' : 'alert'}>{message.text}</p> : null}
      <div className="form-actions">
        <Button type="button" disabled={busy || chosen === current} onClick={() => void save()}>
          {busy ? tr('Saving…') : tr('Save')}
        </Button>
      </div>
    </>
  );
  if (compact) return <div className="stack">{body}</div>;
  return (
    <div className="form-card stack">
      <h2>{tr('Phone numbers')}</h2>
      {body}
    </div>
  );
}
