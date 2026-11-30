import { DateInput } from '../../components/DateInput';
import { demoMode } from '../../lib/demo';
import { WorkWeekCard } from '../core/settings/WorkWeekCard';
import { CountrySelect } from '../../components/PhoneRegion';
import { CurrencySelect, TimeZoneSelect } from '../../components/ZoneCurrencyFields';
import { useEffect, useState, type FormEvent } from 'react';
import { DATE_FORMATS, hasPermission, readPhoneRegion } from '@erp/shared';
import { Button } from '../../components/ui/button';
import { tr } from '../../lib/i18n';
import { useDateGuard } from '../../lib/dateGuard';
import { Link } from '../../lib/router';
import { EditWarehouseModal } from '../inventory/ItemModals';
import { api } from '../../lib/api';
import { useReloadSession, useSession } from '../../session';
import {
  BUSINESS_TYPES,
  onboardingContent,
  readProgress,
  STEP_KEYS,
  stepsFor,
  writeProgress,
  type BusinessType,
  type OnboardingContent,
} from './onboardingContent';
import {
  SAMPLE_APPROVAL,
  SAMPLE_COMPANY,
  SAMPLE_CONDITIONS,
  SAMPLE_CUSTOMERS,
  SAMPLE_ITEMS,
  SAMPLE_SUPPLIERS,
  SAMPLE_WAREHOUSES,
  type SampleCondition,
  type SampleItem,
  type SampleParty,
  type SampleWarehouse,
} from './sampleCompany';
import {
  canFillSample,
  FILL_STAGES,
  fillEverything,
  saveConditions,
  saveItems,
  saveParties,
  saveWarehouses,
  type FillStage,
  type OnProgress,
  type Report,
} from './sampleFill';
import { inputClass, useCanFill, useList, Field } from './onboardingShared';
import { FillButton, Failures, useSave, useRowsSave, RowsSaver, RowsTable } from './onboardingParts';

// ------------------------------------------------------------------ steps

export function WelcomeStep({ c, onStart, onFilledAll }: { c: OnboardingContent; onStart: () => void; onFilledAll: () => void }) {
  const canFill = useCanFill();
  return (
    <>
      <ol className="m-0 list-decimal ps-5 text-sm leading-relaxed">
        {c.welcome.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button onClick={onStart}>{c.welcome.start}</Button>
      </div>
      {canFill ? <FillEverything c={c} onFilled={onFilledAll} /> : null}
    </>
  );
}

/** The whole sample company saved in one go (everything except language and team), stage by stage. For rehearsals and short demos. */
export function FillEverything({ c, onFilled }: { c: OnboardingContent; onFilled: () => void }) {
  const session = useSession();
  const reload = useReloadSession();
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState<{ stage: FillStage; done: number; total: number } | null>(null);
  const [reports, setReports] = useState<Partial<Record<FillStage, Report>>>({});
  const [error, setError] = useState<string | null>(null);
  const org = session.org;
  if (!org) return null;
  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      setReports(await fillEverything(api, org, (s, done, total) => setStage({ stage: s, done, total })));
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };
  const finished = Object.keys(reports).length > 0;
  return (
    <div className="mt-5 rounded-lg border border-dashed border-primary/50 p-4">
      <p className="m-0 text-sm text-muted-foreground">{c.fill.allHint}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button type="button" variant="secondary" onClick={go} disabled={busy || finished}>
          {busy && stage ? `${c.fill.stages[stage.stage]}: ${c.fill.working(stage.done, stage.total || 1)}` : c.fill.all}
        </Button>
        {finished ? <Button onClick={onFilled}>{c.fill.continueTeam}</Button> : null}
      </div>
      {finished ? (
        <ul className="m-0 mt-3 list-none p-0 text-sm">
          {FILL_STAGES.map((s) => {
            const r = reports[s];
            return r ? (
              <li key={s}>
                ✓ {c.fill.stages[s]}: {c.fill.result(r.added, r.skipped)}
              </li>
            ) : null;
          })}
        </ul>
      ) : null}
      <Failures c={c} failed={FILL_STAGES.flatMap((s) => reports[s]?.failed ?? [])} error={error} />
    </div>
  );
}

export function Saver({ c, busy, error, disabled }: { c: OnboardingContent; busy: boolean; error: string | null; disabled?: boolean }) {
  return (
    <div className="mt-4 flex flex-col gap-2">
      {error ? (
        <p className="error m-0" role="alert">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" disabled={busy || disabled}>
          {busy ? c.saving : c.save}
        </Button>
      </div>
    </div>
  );
}

/** D9: "What do you sell?". One click chooses and moves on; the answer decides which steps follow (stepsFor). */
export function BusinessStep({ c, value, onChoose }: { c: OnboardingContent; value: BusinessType | null; onChoose: (b: BusinessType) => void }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label={c.steps.business.title}>
      {BUSINESS_TYPES.map((b) => (
        <button
          key={b}
          type="button"
          aria-pressed={value === b}
          onClick={() => onChoose(b)}
          className={`rounded-lg border p-4 text-start ${value === b ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
        >
          <span className="block font-medium">{c.business.options[b].label}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{c.business.options[b].hint}</span>
        </button>
      ))}
    </div>
  );
}

/** The company basics are asked once, on the sign-up "Set up your company" page (Ben, 10 Nov 2026: "why 2 pages"). Here they come
 *  back already filled in as one "How your company works" form (Ben, 30 Nov 2026: the phone rule belongs "under a more general
 *  customization for the company"): where it works (its phone region, sql/117), language, currency, time zone and date format. A
 *  country fills in its usual currency and time zone; everything stays editable and is saved with one button. */
export function CompanyStep({ c, onDone }: { c: OnboardingContent; onDone: () => void }) {
  const session = useSession();
  const reload = useReloadSession();
  const canManage = hasPermission(session.permissions, 'core.org.manage');
  const org = session.org;
  const savedRegion = readPhoneRegion(org?.phoneRegion);
  const [form, setForm] = useState({
    region: savedRegion,
    language: org?.language ?? 'en',
    currency: org?.defaultCurrency ?? 'EGP',
    timezone: org?.timezone ?? 'Africa/Cairo',
    dateFormat: org?.dateFormat ?? 'DD/MM/YYYY',
  });
  const { busy, error, run } = useSave(onDone);
  if (!canManage) return <p className="m-0 text-sm text-muted-foreground">{c.notAllowed}</p>;
  const fill = () => setForm((f) => ({ ...f, region: 'EG', dateFormat: SAMPLE_COMPANY.dateFormat }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const changes: Record<string, string> = {};
      if (form.currency !== org?.defaultCurrency) changes.defaultCurrency = form.currency;
      if (form.timezone !== org?.timezone) changes.timezone = form.timezone;
      if (form.dateFormat !== org?.dateFormat) changes.dateFormat = form.dateFormat;
      if (Object.keys(changes).length) await api('/v1/core/org', { method: 'PATCH', body: JSON.stringify(changes) });
      if (form.language !== org?.language) await api('/v1/core/org/language', { method: 'POST', body: JSON.stringify({ language: form.language }) });
      if (form.region !== savedRegion) await api('/v1/core/org/phone-region', { method: 'PUT', body: JSON.stringify({ region: form.region }) });
      reload();
    });
  };
  return (
    <>
      <FillButton c={c} onFill={fill} />
      <p className="m-0 mb-3 text-sm">
        <span className="font-medium">{c.company.name}:</span> {org?.name}{' '}
        <span className="text-xs text-muted-foreground">
          {tr('You entered these when you set up your company. Check them here.')} <Link to="/settings">{tr('Change them in Settings')}</Link>
        </span>
      </p>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <CountrySelect
            className={inputClass}
            value={form.region}
            onChange={(region) => setForm((f) => ({ ...f, region }))}
            onPicked={(d) => setForm((f) => ({ ...f, currency: d.currency, timezone: d.timezone }))}
          />
        </div>
        <Field label={tr('Default language for the company')}>
          <select className={inputClass} value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value as 'en' | 'ar' }))}>
            <option value="en">{tr('English (left to right)')}</option>
            <option value="ar">{tr('Arabic (right to left)')}</option>
          </select>
        </Field>
        <Field label={c.company.currency}>
          <CurrencySelect className={inputClass} value={form.currency} onChange={(currency) => setForm((f) => ({ ...f, currency }))} />
        </Field>
        <Field label={c.company.timezone}>
          <TimeZoneSelect className={inputClass} value={form.timezone} onChange={(timezone) => setForm((f) => ({ ...f, timezone }))} />
        </Field>
        <Field label={c.company.dateFormat}>
          <select className={inputClass} value={form.dateFormat} onChange={(e) => setForm((f) => ({ ...f, dateFormat: e.target.value }))}>
            {DATE_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Saver c={c} busy={busy} error={error} />
        </div>
      </form>
      {/* Ben, 23 Nov: the company sets its workdays and hours at the start (sql/106; "Remind me: next workday"). Saved on its own button. */}
      {!demoMode && <div className="mt-4"><WorkWeekCard /></div>}
    </>
  );
}

type VatState = { vatRegistered: boolean; rates: { id: string; subType: string; rate: number; isDefault: boolean }[] };

/** Walkthrough 18 Nov, fix B2: VAT is set up with the company. "Yes" creates 14% general (default), 0% export and Exempt (whichever are
 *  missing) and switches VAT on from the chosen date, through the same routes as Settings: VAT. Owners only, as there. */
export function VatStep({ c, onDone }: { c: OnboardingContent; onDone: () => void }) {
  const dates = useDateGuard();
  const session = useSession();
  const isOwner = session.role === 'owner';
  const [state, setState] = useState<VatState | null>(null);
  const [registered, setRegistered] = useState(true);
  const now = new Date();
  const [from, setFrom] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const { busy, error, run } = useSave(onDone);
  useEffect(() => {
    if (!isOwner) return;
    api<VatState>('/v1/core/org/vat').then(setState).catch(() => setState({ vatRegistered: false, rates: [] }));
  }, [isOwner]);
  if (!isOwner) return <p className="m-0 text-sm text-muted-foreground">{c.vat.ownerOnly}</p>;
  if (!state) return <p className="m-0 text-sm text-muted-foreground">{c.saving}</p>;
  if (state.vatRegistered) return (
    <>
      <p className="m-0 text-sm">{c.vat.already}</p>
      <div className="mt-4"><Button type="button" onClick={onDone}>{c.next}</Button></div>
    </>
  );
  const ensure = async (subType: string, rate: number, label: string, isDefault: boolean): Promise<string> => {
    const found = state.rates.find((r) => r.subType === subType && r.rate === rate);
    if (found) return found.id;
    const res = await api<{ id: string }>('/v1/core/org/vat/rates', { method: 'POST', body: JSON.stringify({ subType, rate, label, isDefault }) });
    return res.id;
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (dates.blocked) return;
    run(async () => {
      if (!registered) return;
      const general = await ensure('V009', 14, tr('VAT 14%'), true);
      await ensure('V001', 0, tr('Export 0%'), false);
      await ensure('V003', 0, tr('Exempt'), false);
      await api('/v1/core/org/vat', { method: 'PUT', body: JSON.stringify({ registered: true, defaultRateId: general, vatFrom: from }) });
    });
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2 m-0 border-0 p-0">
        <legend className="mb-2 text-sm font-medium">{c.vat.question}</legend>
        <label className="flex items-center gap-2"><input type="radio" name="vat" checked={registered} onChange={() => setRegistered(true)} />{c.vat.yes}</label>
        <label className="flex items-center gap-2"><input type="radio" name="vat" checked={!registered} onChange={() => setRegistered(false)} />{c.vat.no}</label>
      </fieldset>
      {registered ? (
        <>
          <p className="m-0 text-sm text-muted-foreground sm:col-span-2">{c.vat.creates}</p>
          <Field label={c.vat.from} hint={c.vat.fromHint}>
            <DateInput className={inputClass} required value={from} onChange={(e) => setFrom(e.target.value)} onBad={dates.watch('vatFrom')} />
          </Field>
        </>
      ) : null}
      <div className="sm:col-span-2">
        <Saver c={c} busy={busy} error={error} disabled={dates.blocked} />
      </div>
    </form>
  );
}

export function StorageStep({ c, onDone }: { c: OnboardingContent; onDone: () => void }) {
  const session = useSession();
  const can = hasPermission(session.permissions, 'inventory.batches.manage');
  const existing = useList<{ id: string }>('/v1/inventory/storage-conditions', hasPermission(session.permissions, 'inventory.batches.read'), 0);
  const blank = (): SampleCondition => ({ name: '', minTempC: null, maxTempC: null });
  const [rows, setRows] = useState<SampleCondition[]>([blank()]);
  const saver = useRowsSave(onDone);
  if (!can) return <p className="m-0 text-sm text-muted-foreground">{c.notAllowed}</p>;
  const filled = rows.filter((r) => r.name.trim());
  return (
    <>
      <FillButton c={c} onFill={() => setRows(SAMPLE_CONDITIONS.map((x) => ({ ...x })))} />
      <p className="m-0 mb-2 text-sm text-muted-foreground">{c.storage.skipHint}</p>
      {existing && existing.length > 0 ? <p className="m-0 mb-2 text-sm">{c.storage.existing(existing.length)}</p> : null}
      <RowsTable<SampleCondition>
        cols={[
          { key: 'name', label: c.storage.name },
          { key: 'minTempC', label: c.storage.min, type: 'number', min: -100, width: '9rem', optional: true },
          { key: 'maxTempC', label: c.storage.max, type: 'number', min: -100, width: '9rem', optional: true },
        ]}
        rows={rows}
        setRows={setRows}
        blank={blank}
        addLabel={c.items.addRow}
        optionalLabel={c.optional}
      />
      <RowsSaver c={c} s={saver} disabled={filled.length === 0} onSave={() => saver.run((p) => saveConditions(api, filled, p))} />
    </>
  );
}

export function WarehouseStep({ c, onDone }: { c: OnboardingContent; onDone: () => void }) {
  const session = useSession();
  const can = hasPermission(session.permissions, 'inventory.warehouses.manage');
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState<{ id: string; code: string; name: string } | null>(null);
  const existing = useList<{ id: string; code: string; name: string }>('/v1/inventory/warehouses', hasPermission(session.permissions, 'inventory.items.read'), version);
  const conditions = useList<{ id: string; name: string }>('/v1/inventory/storage-conditions', hasPermission(session.permissions, 'inventory.batches.read'), 0);
  const blank = (): SampleWarehouse => ({ code: '', name: '', nameAr: '', condition: '' });
  const [rows, setRows] = useState<SampleWarehouse[]>([{ ...blank(), code: 'MAIN' }]);
  const saver = useRowsSave(onDone);
  if (!can) return <p className="m-0 text-sm text-muted-foreground">{c.notAllowed}</p>;
  const filled = rows.filter((r) => r.code.trim() && r.name.trim());
  return (
    <>
      <FillButton c={c} onFill={() => setRows(SAMPLE_WAREHOUSES.map((x) => ({ ...x })))} />
      {existing && existing.length > 0 ? (
        <div className="mb-3">
          <p className="m-0 mb-1 text-sm">{c.warehouse.existing(existing.length)}</p>
          <ul className="m-0 list-none p-0 text-sm">
            {existing.map((w) => (
              <li key={w.id} className="flex items-center gap-2 py-1">
                <span>
                  <code>{w.code}</code> · {w.name}
                </span>
                <Button type="button" size="sm" variant="outline" onClick={() => setEditing(w)}>
                  {tr('Edit')}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {editing ? (
        <EditWarehouseModal
          warehouse={editing}
          onClose={() => setEditing(null)}
          onDone={() => {
            setEditing(null);
            setVersion((v) => v + 1);
          }}
        />
      ) : null}
      <datalist id="onb-conditions">
        {(conditions ?? []).map((x) => (
          <option key={x.id} value={x.name} />
        ))}
      </datalist>
      <RowsTable<SampleWarehouse>
        cols={[
          { key: 'code', label: c.warehouse.code, width: '9rem' },
          { key: 'name', label: c.warehouse.name },
          { key: 'condition', label: c.warehouse.condition, list: 'onb-conditions', optional: true },
        ]}
        rows={rows}
        setRows={setRows}
        blank={blank}
        addLabel={c.items.addRow}
        optionalLabel={c.optional}
      />
      <p className="m-0 mt-1 text-xs text-muted-foreground">{c.warehouse.conditionHint}</p>
      <RowsSaver c={c} s={saver} disabled={filled.length === 0} onSave={() => saver.run((p) => saveWarehouses(api, filled, p))} />
    </>
  );
}
