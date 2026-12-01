import { WEEK_STARTS, defaultWeekStart, readWeekStart, type WeekStart } from '@erp/shared';
import { useState } from 'react';
import { api } from '../../../lib/api';
import { tr, trf } from '../../../lib/i18n';
import { useReloadSession, useSession } from '../../../session';

// The first day of the company's week (Job 3, sql/121; erp-master 1 Dec 2026: a setting, not fixed). "This week" in every period
// picker starts on it. Unset, it follows the company's country (Egypt: Saturday). Owners and admins; the database checks again and
// audits each change. Saved as soon as it is chosen.

const DAY_NAMES: Record<WeekStart, string> = { 6: 'Saturday', 0: 'Sunday', 1: 'Monday' };

export function WeekStartCard() {
  const session = useSession();
  const reload = useReloadSession();
  const current = readWeekStart(session.org?.weekStart, session.org?.phoneRegion);
  const countryDefault = defaultWeekStart(session.org?.phoneRegion);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);

  async function choose(day: WeekStart) {
    setBusy(true);
    setNote(null);
    try {
      await api('/v1/core/org/week-start', { method: 'PUT', body: JSON.stringify({ weekStart: day }) });
      setNote({ ok: true, text: tr('Saved.') });
      reload();
    } catch (err) {
      setNote({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="form-card stack" aria-label={tr('First day of the week')}>
      <h2>{tr('First day of the week')}</h2>
      <p className="muted small">{tr('"This week" in reports and lists starts on this day.')}</p>
      <div className="form-row">
        <label>
          {tr('Week starts on')}
          <select value={current} disabled={busy} onChange={(e) => choose(Number(e.target.value) as WeekStart)}>
            {WEEK_STARTS.map((d) => <option key={d} value={d}>{tr(DAY_NAMES[d])}</option>)}
          </select>
        </label>
        {note ? <span className={note.ok ? 'muted small' : 'error small'} role="status">{note.text}</span> : null}
      </div>
      <p className="muted small">{trf('Usual for your country: {day}.', { day: tr(DAY_NAMES[countryDefault]) })}</p>
    </div>
  );
}
