import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Data } from '../../data';
import { PEOPLE } from '../../data';
import { Icon } from '../../icons';
import { useCompanyName, useW } from '../kit';
import { SW } from './words';

// Settings (bx/alt/settings): the sample company's settings as one piece of page state, and the blocks each settings page is made of.
// The three versions (D settings home, E two panes, F setup checklist) arrange the same blocks differently. Nothing is saved: the
// sample company's values change on the page only (said on the page). Nothing about a real customer is fixed here: these are the
// sample company's settings, the same kind every company sets for itself.

export type W = ReturnType<typeof useW<typeof SW>>;
export type DocKey = 'invoice' | 'order' | 'po' | 'request' | 'journal';
export type ConnKey = 'whatsapp' | 'telegram' | 'shopify' | 'bosta' | 'pay' | 'eta';
export type ConnState = 'ok' | 'bad' | 'none';
export type ModKey = 'sales' | 'purchasing' | 'stock' | 'accounting' | 'reports' | 'messaging' | 'hr';
export type S = {
  name: string; taxNo: string; cr: string; address: string; colour: string; footer: string; both: boolean;
  weekStart: 'sat' | 'sun' | 'mon';
  activity: string; token: boolean;
  numbers: Record<DocKey, { prefix: string; year: boolean; digits: number; next: number }>;
  rules: { approval: boolean; ownersSelf: boolean; negative: boolean; low: boolean };
  hold: Record<string, boolean>;
  modules: Record<ModKey, boolean>;
  conns: Record<ConnKey, ConnState>;
  resent: boolean;
};
export type Set = (patch: Partial<S>) => void;

export const COLOURS = ['#1b1a18', '#1d4e9e', '#0f6b3c', '#8b1e46', '#8a5300'];
export const HOLD_ID = 'wq';

export function useSettings(w: W) {
  const company = useCompanyName();
  const [s, setS] = useState<S>(() => ({
    name: company || w.t('sampleCompany'), taxNo: '412-558-903', cr: '128844', address: w.t('sampleAddress'), colour: COLOURS[0]!, footer: w.t('sampleFooter'), both: true,
    weekStart: 'sat', activity: '', token: false,
    numbers: {
      invoice: { prefix: 'INV-', year: true, digits: 5, next: 1 }, order: { prefix: 'SO-', year: false, digits: 4, next: 13 },
      po: { prefix: 'PO-', year: false, digits: 4, next: 8 }, request: { prefix: 'OUT-', year: false, digits: 4, next: 5 }, journal: { prefix: 'JE-', year: true, digits: 5, next: 41 },
    },
    rules: { approval: true, ownersSelf: false, negative: false, low: true },
    hold: { [HOLD_ID]: true },
    modules: { sales: true, purchasing: true, stock: true, accounting: true, reports: true, messaging: true, hr: false },
    conns: { whatsapp: 'ok', telegram: 'none', shopify: 'ok', bosta: 'bad', pay: 'none', eta: 'none' },
    resent: false,
  }));
  const set: Set = (patch) => setS((x) => ({ ...x, ...patch }));
  return [s, set] as const;
}

/** The warehouses, with the sample's quality check area (a hold area) after the real ones. */
export const warehouses = (d: Data, w: W) => [...d.warehouses.map((x) => ({ id: x.id, name: x.name })), { id: HOLD_ID, name: w.t('quarantine') }];
export const docNumber = (n: S['numbers'][DocKey]) => `${n.prefix}${n.year ? `${new Date().getFullYear()}-` : ''}${String(n.next).padStart(n.digits, '0')}`;
/** E-invoicing readiness: what is done and what is missing. Item codes and customers' tax numbers are on file in the sample. */
export function readiness(s: S, d: Data, w: W) {
  const items = d.items.length;
  return [
    { k: 'tax', label: w.t('rTaxNo'), done: !!s.taxNo.trim() },
    { k: 'activity', label: w.t('rActivity'), done: !!s.activity.trim() },
    { k: 'client', label: w.t('rClient'), done: true },
    { k: 'token', label: w.t('rToken'), done: s.token },
    { k: 'items', label: w.t('rItemCodes', { a: items, b: items }), done: true },
    { k: 'cust', label: w.t('rCustTax'), done: true },
  ];
}
export const missingCount = (s: S, d: Data, w: W) => readiness(s, d, w).filter((r) => !r.done).length;
export const PEOPLE_ROWS: { id: string; role: 'roleOwner' | 'roleAdmin' | 'roleAccountant' | 'roleMember'; seen: number }[] = [
  { id: 'u1', role: 'roleOwner', seen: 0 }, { id: 'u2', role: 'roleAdmin', seen: 1 }, { id: 'u3', role: 'roleMember', seen: 3 },
];
export const CONN_ORDER: ConnKey[] = ['whatsapp', 'shopify', 'bosta', 'eta', 'pay', 'telegram'];
export const MOD_ORDER: ModKey[] = ['sales', 'purchasing', 'stock', 'accounting', 'reports', 'messaging', 'hr'];
const MOD_WORD: Record<ModKey, [keyof typeof SW, keyof typeof SW]> = {
  sales: ['aSales', 'mSales'], purchasing: ['aPurchasing', 'mPurchasing'], stock: ['aStock', 'mStock'], accounting: ['aAccounting', 'mAccounting'],
  reports: ['aReports', 'mReports'], messaging: ['appMessaging', 'mMessaging'], hr: ['appHr', 'mHr'],
};
const CONN_WORD: Record<ConnKey, [keyof typeof SW, keyof typeof SW]> = {
  whatsapp: ['cWhatsapp', 'cWhatsappAbout'], telegram: ['cTelegram', 'cTelegramAbout'], shopify: ['cShopify', 'cShopifyAbout'], bosta: ['cBosta', 'cBostaAbout'], pay: ['cPay', 'cPayAbout'], eta: ['cEta', 'cEtaAbout'],
};
export const DOC_WORD: Record<DocKey, keyof typeof SW> = { invoice: 'dInvoice', order: 'dOrder', po: 'dPo', request: 'dRequest', journal: 'dJournal' };

// ---------------------------------------------------------------- small parts

/** An on/off switch that says its state in words too. */
export function Toggle({ on, onChange, label, w, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; w: W; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`xs-switch${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
      <span className="xs-switch-track"><span /></span><span className="xs-switch-word">{on ? w.t('on') : w.t('off')}</span>
    </button>
  );
}
export const Field = ({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) => (
  <label className="xs-field"><span className="xs-field-label">{label}</span>{children}{hint ? <span className="bx-muted bx-small">{hint}</span> : null}</label>
);
export function Status({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'off'; children: ReactNode }) {
  const mark = tone === 'ok' ? '✓' : tone === 'off' ? '–' : '!';
  return <span className={`xs-status xs-status-${tone}`}><span aria-hidden="true">{mark}</span>{children}</span>;
}
export const Who = ({ w }: { w: W }) => <p className="xs-who bx-small bx-muted">{w.t('ownersAdmins')} {w.t('audited')}</p>;

// ---------------------------------------------------------------- blocks

export function CompanyForm({ s, set, w }: { s: S; set: Set; w: W }) {
  return (
    <div className="xs-form">
      <Field label={w.t('companyName')}><input value={s.name} maxLength={120} onChange={(e) => set({ name: e.target.value })} /></Field>
      <Field label={w.t('legalForm')}><input value={w.t('llc')} readOnly /></Field>
      <Field label={w.t('taxNo')} hint={s.taxNo.trim() ? undefined : w.t('missingWhy')}><input value={s.taxNo} maxLength={11} inputMode="numeric" onChange={(e) => set({ taxNo: e.target.value.replace(/[^0-9-]/g, '') })} /></Field>
      <Field label={w.t('commercialReg')}><input value={s.cr} maxLength={12} inputMode="numeric" onChange={(e) => set({ cr: e.target.value.replace(/[^0-9]/g, '') })} /></Field>
      <Field label={w.t('address')}><input value={s.address} maxLength={160} onChange={(e) => set({ address: e.target.value })} /></Field>
    </div>
  );
}

export function LetterheadForm({ s, set, w }: { s: S; set: Set; w: W }) {
  return (
    <div className="xs-form">
      <Field label={w.t('logo')} hint={w.t('logoHint')}><span className="xs-logo" style={{ background: s.colour }}>{initials(s.name)}</span></Field>
      <fieldset className="xs-swatches"><legend className="xs-field-label">{w.t('colour')}</legend>
        {COLOURS.map((c, i) => <button key={c} type="button" className="xs-swatch" aria-pressed={s.colour === c} aria-label={`${w.t('colour')} ${i + 1}`} style={{ background: c }} onClick={() => set({ colour: c })}>{s.colour === c ? '✓' : ''}</button>)}
      </fieldset>
      <Field label={w.t('footer')}><input value={s.footer} maxLength={120} onChange={(e) => set({ footer: e.target.value })} /></Field>
      <div className="xs-row"><span>{w.t('bothLanguages')}</span><Toggle on={s.both} onChange={(v) => set({ both: v })} label={w.t('bothLanguages')} w={w} /></div>
    </div>
  );
}
const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((x) => x.charAt(0).toUpperCase()).join('') || '·';

/** A real invoice, drawn with the company's settings: logo, colour, name, tax number, number format, footer, languages. */
export function InvoicePreview({ s, w, compact }: { s: S; w: W; compact?: boolean }) {
  const lines = [{ k: 'a', label: w.t('sampleLine1'), q: 40, p: 4500 }, { k: 'b', label: w.t('sampleLine2'), q: 25, p: 2200 }];
  const sub = lines.reduce((t, l) => t + l.q * l.p, 0);
  const vat = Math.round(sub * 0.14);
  const fmt = (m: number) => (m / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
  return (
    <figure className={`xs-paper${compact ? ' compact' : ''}`} aria-label={w.t('preview')}>
      <div className="xs-paper-band" style={{ background: s.colour }} />
      <header className="xs-paper-head">
        <span className="xs-logo" style={{ background: s.colour }}>{initials(s.name)}</span>
        <div className="xs-paper-co"><b>{s.name || '—'}</b><small>{s.address}</small><small>{w.t('taxNo')}: {s.taxNo || '—'}</small></div>
        <div className="xs-paper-title"><b style={{ color: s.colour }}>{s.both ? 'فاتورة · INVOICE' : w.t('invoice')}</b><small dir="ltr">{docNumber(s.numbers.invoice)}</small></div>
      </header>
      <p className="xs-paper-to"><span className="bx-muted">{w.t('billTo')}</span> {w.t('sampleCustomer')}</p>
      <table className="xs-paper-lines">
        <thead><tr><th scope="col">{w.t('item')}</th><th scope="col" className="bx-num">{w.t('qty')}</th><th scope="col" className="bx-num">{w.t('amount')}</th></tr></thead>
        <tbody>{lines.map((l) => <tr key={l.k}><td>{l.label}</td><td className="bx-num">{l.q}</td><td className="bx-num">{fmt(l.q * l.p)}</td></tr>)}</tbody>
        <tfoot>
          <tr><td colSpan={2}>{w.t('vat14')}</td><td className="bx-num">{fmt(vat)}</td></tr>
          <tr className="xs-paper-total"><td colSpan={2}>{w.t('total')} (EGP)</td><td className="bx-num">{fmt(sub + vat)}</td></tr>
        </tfoot>
      </table>
      <footer className="xs-paper-foot" style={{ borderColor: s.colour }}>{s.footer}</footer>
    </figure>
  );
}

const WEEK_START: Record<S['weekStart'], number> = { sat: 6, sun: 0, mon: 1 };
/** Last month (closed: nothing can be posted) and this month (open), drawn from the week start. */
export function PeriodsBlock({ s, set, w, ar }: { s: S; set: Set; w: W; ar: boolean }) {
  const now = new Date();
  const lockDay = new Date(now.getFullYear(), now.getMonth(), 0);
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const month = (y: number, m: number, closed: boolean) => {
    const first = new Date(y, m, 1); const days = new Date(y, m + 1, 0).getDate();
    const lead = (first.getDay() - WEEK_START[s.weekStart] + 7) % 7;
    const heads = Array.from({ length: 7 }, (_, i) => new Date(2026, 10, 1 + ((WEEK_START[s.weekStart] - new Date(2026, 10, 1).getDay() + 7 + i) % 7)).toLocaleDateString(loc, { weekday: 'narrow' }));
    return (
      <figure className={`xs-cal${closed ? ' closed' : ''}`}>
        <figcaption><b>{first.toLocaleDateString(loc, { month: 'long', year: 'numeric' })}</b> <span className={`xs-cal-tag${closed ? ' closed' : ''}`}>{closed ? `🔒 ${w.t('closedDays')}` : w.t('openDays')}</span></figcaption>
        <div className="xs-cal-grid" role="presentation">
          {heads.map((h, i) => <span key={`h${i}`} className="xs-cal-h">{h}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={`e${i}`} />)}
          {Array.from({ length: days }, (_, i) => { const isToday = !closed && i + 1 === now.getDate(); return <span key={i} className={`xs-cal-d${isToday ? ' today' : ''}`}>{i + 1}</span>; })}
        </div>
      </figure>
    );
  };
  return (
    <div className="xs-periods">
      <div className="xs-form">
        <Field label={w.t('fiscalYear')}><input value={w.t('janDec')} readOnly /></Field>
        <div className="xs-field"><span className="xs-field-label">{w.t('weekStart')}</span>
          <div className="bx-seg" role="group" aria-label={w.t('weekStart')}>{(['sat', 'sun', 'mon'] as const).map((k) => <button key={k} type="button" aria-pressed={s.weekStart === k} onClick={() => set({ weekStart: k })}>{w.t(k === 'sat' ? 'saturday' : k === 'sun' ? 'sunday' : 'monday')}</button>)}</div>
        </div>
        <Field label={w.t('lockedTo')} hint={w.t('lockedNote')}><input value={lockDay.toLocaleDateString(loc, { day: 'numeric', month: 'long', year: 'numeric' })} readOnly /></Field>
      </div>
      <div className="xs-cals">{month(now.getFullYear(), now.getMonth() - 1, true)}{month(now.getFullYear(), now.getMonth(), false)}</div>
    </div>
  );
}

export function RegionFacts({ w }: { w: W }) {
  return <dl className="xs-facts"><div><dt>{w.t('currency')}</dt><dd>{w.t('egp')}</dd></div><div><dt>{w.t('timeZone')}</dt><dd>{w.t('cairo')}</dd></div><div><dt>{w.t('fiscalYear')}</dt><dd>{w.t('janDec')}</dd></div></dl>;
}
export function VatFacts({ w, ar }: { w: W; ar: boolean }) {
  return <dl className="xs-facts"><div><dt>{w.t('vatRegistered')}</dt><dd>{w.t('vatSince', { d: vatSince(ar) })}</dd></div><div><dt>{w.t('vatRate')}</dt><dd>14%</dd></div><div><dt>{w.t('vatReturn')}</dt><dd>{w.t('monthly')}</dd></div></dl>;
}
export const vatSince = (ar: boolean) => new Date(2026, 10, 1).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** E-invoicing as a readiness checklist: each line done or missing, with what to do about the missing ones. */
export function EinvoiceChecklist({ s, set, d, w }: { s: S; set: Set; d: Data; w: W }) {
  const rows = readiness(s, d, w);
  const miss = rows.filter((r) => !r.done).length;
  return (
    <div className="xs-ready">
      <p className="xs-ready-head"><b>{w.t('readiness')}</b> {miss ? <Status tone="warn">{w.t('einvoiceMissing', { n: miss })}</Status> : <Status tone="ok">{w.t('einvoiceReady')}</Status>}</p>
      <ul className="xs-ready-list">
        {rows.map((r) => (
          <li key={r.k} className={r.done ? 'done' : 'miss'}>
            <span className="xs-ready-mark" aria-hidden="true">{r.done ? '✓' : '!'}</span>
            <span className="xs-ready-text"><span>{r.label}</span><span className="bx-small bx-muted">{r.done ? w.t('done') : `${w.t('missing')}. ${w.t('missingWhy')}`}</span>
              {r.k === 'activity' && !r.done ? <input className="xs-inline-input" placeholder="4690" maxLength={4} inputMode="numeric" aria-label={w.t('rActivity')} onChange={(e) => set({ activity: e.target.value.replace(/[^0-9]/g, '') })} /> : null}
              {r.k === 'token' && !r.done ? <button type="button" className="bx-btn" onClick={() => set({ token: true })}><Icon name="check" size={16} />{w.t('tokenIn')}</button> : null}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PeopleTable({ s, set, w, ar }: { s: S; set: Set; w: W; ar: boolean }) {
  const seen = (n: number) => (n === 0 ? w.t('today') : n === 1 ? w.t('yesterday') : w.t('daysAgo', { n }));
  return (
    <div className="bx-tablewrap">
      <table className="bx-table xs-people">
        <thead><tr><th scope="col">{w.t('name')}</th><th scope="col">{w.t('role')}</th><th scope="col">{w.t('lastActive')}</th></tr></thead>
        <tbody>
          {PEOPLE_ROWS.map((p) => { const who = PEOPLE[p.id]!; const nm = ar ? who.nameAr : who.name; return (
            <tr key={p.id}><td><span className="xs-person"><span className="xs-avatar" aria-hidden="true">{nm.split(' ').map((x) => x.charAt(0)).join('').slice(0, 2)}</span>{nm}</span></td><td><span className={`xs-role xs-role-${p.role}`}>{w.t(p.role)}</span></td><td className="bx-muted">{seen(p.seen)}</td></tr>
          ); })}
          <tr className="xs-invite"><td><span className="xs-person"><span className="xs-avatar xs-avatar-empty" aria-hidden="true">@</span><span dir="ltr">new.person@example.com</span></span></td><td><span className="xs-role">{w.t('roleAccountant')}</span></td><td><Status tone="warn">{w.t('invitePending')}</Status> <button type="button" className="bx-link" onClick={() => set({ resent: true })}>{s.resent ? w.t('sent') : w.t('resend')}</button></td></tr>
        </tbody>
      </table>
    </div>
  );
}

const MATRIX: { area: keyof typeof SW; v: (keyof typeof SW)[] }[] = [
  { area: 'aSales', v: ['pFull', 'pFull', 'pView', 'pCreate'] },
  { area: 'aPurchasing', v: ['pFull', 'pFull', 'pView', 'pCreate'] },
  { area: 'aStock', v: ['pApprove', 'pApprove', 'pView', 'pCreate'] },
  { area: 'aMoney', v: ['pFull', 'pApprove', 'pCreate', 'pNone'] },
  { area: 'aAccounting', v: ['pFull', 'pView', 'pFull', 'pNone'] },
  { area: 'aReports', v: ['pFull', 'pFull', 'pFull', 'pView'] },
  { area: 'aSettings', v: ['pFull', 'pFull', 'pNone', 'pNone'] },
];
const LEVEL_MARK: Partial<Record<keyof typeof SW, string>> = { pFull: '●', pApprove: '◕', pCreate: '◑', pView: '○', pNone: '–' };
/** What each role may do in each area: a grid, with the level in words (the dots only add to it). */
export function RolesMatrix({ w }: { w: W }) {
  const roles = ['roleOwner', 'roleAdmin', 'roleAccountant', 'roleMember'] as const;
  return (
    <div className="xs-matrix-wrap">
      <div className="bx-tablewrap">
        <table className="bx-table xs-matrix">
          <thead><tr><th scope="col">{w.t('whatRoles')}</th>{roles.map((r) => <th key={r} scope="col">{w.t(r)}</th>)}</tr></thead>
          <tbody>{MATRIX.map((m) => <tr key={m.area}><th scope="row">{w.t(m.area)}</th>{m.v.map((v, i) => <td key={i} className={`xs-lv xs-lv-${v}`}><span aria-hidden="true">{LEVEL_MARK[v]}</span> {w.t(v)}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="bx-small bx-muted">{w.t('matrixNote')}</p>
    </div>
  );
}

/** Document numbers: change the start, the year and the digits; the next number is shown as it will print. */
export function NumbersBlock({ s, set, w }: { s: S; set: Set; w: W }) {
  const [cur, setCur] = useState<DocKey>('invoice');
  const n = s.numbers[cur];
  const change = (patch: Partial<S['numbers'][DocKey]>) => set({ numbers: { ...s.numbers, [cur]: { ...n, ...patch } } });
  return (
    <div className="xs-numbers">
      <div className="bx-tablewrap">
        <table className="bx-table bx-table-rows">
          <thead><tr><th scope="col">{w.t('docType')}</th><th scope="col">{w.t('nextNumber')}</th></tr></thead>
          <tbody>{(Object.keys(s.numbers) as DocKey[]).map((k) => <tr key={k} className={k === cur ? 'sel' : undefined} onClick={() => setCur(k)}><td><button type="button" className="xs-rowbtn" aria-pressed={k === cur} onClick={() => setCur(k)}>{w.t(DOC_WORD[k])}</button></td><td dir="ltr" className="xs-mono">{docNumber(s.numbers[k])}</td></tr>)}</tbody>
        </table>
      </div>
      <div className="xs-numedit bx-panel">
        <h3 className="bx-h3">{w.t(DOC_WORD[cur])}</h3>
        <div className="xs-form">
          <Field label={w.t('prefix')}><input value={n.prefix} maxLength={6} dir="ltr" onChange={(e) => change({ prefix: e.target.value.toUpperCase().replace(/[^A-Z0-9-/]/g, '') })} /></Field>
          <div className="xs-row"><span>{w.t('withYear')}</span><Toggle on={n.year} onChange={(v) => change({ year: v })} label={w.t('withYear')} w={w} /></div>
          <div className="xs-field"><span className="xs-field-label">{w.t('digits')}</span><div className="bx-seg" role="group" aria-label={w.t('digits')}>{[4, 5, 6].map((k) => <button key={k} type="button" aria-pressed={n.digits === k} onClick={() => change({ digits: k })}>{k}</button>)}</div></div>
        </div>
        <p className="xs-numlook"><span className="bx-muted bx-small">{w.t('numberLooks')}</span><b dir="ltr">{docNumber(n)}</b></p>
      </div>
    </div>
  );
}

export function StockRules({ s, set, w }: { s: S; set: Set; w: W }) {
  const rule = (k: keyof S['rules'], label: keyof typeof SW, why: keyof typeof SW, owners = false) => (
    <li key={k} className="xs-rule">
      <span><b>{w.t(label)}</b><span className="bx-small bx-muted">{w.t(why)}{owners ? ` ${w.t('ownersOnly')}` : ''}</span></span>
      <Toggle on={s.rules[k]} onChange={(v) => set({ rules: { ...s.rules, [k]: v } })} label={w.t(label)} w={w} />
    </li>
  );
  return (
    <ul className="xs-rules">
      {rule('approval', 'ruleApproval', 'ruleApprovalWhy', true)}
      {rule('ownersSelf', 'ruleOwnersSelf', 'ruleOwnersSelfWhy', true)}
      {rule('negative', 'ruleNegative', 'ruleNegativeWhy')}
      {rule('low', 'ruleLow', 'ruleLowWhy')}
      <li className="xs-rule"><span><b>{w.t('costing')}</b></span><span>{w.t('avgCost')}</span></li>
    </ul>
  );
}

export function WarehousesBlock({ s, set, d, w }: { s: S; set: Set; d: Data; w: W }) {
  return (
    <div>
      <ul className="xs-whs">
        {warehouses(d, w).map((x) => { const hold = !!s.hold[x.id]; return (
          <li key={x.id} className={hold ? 'hold' : undefined}>
            <span className="xs-wh-name"><b>{x.name}</b><span className="bx-small">{hold ? <Status tone="warn">{w.t('notSellable')}</Status> : <Status tone="ok">{w.t('sellable')}</Status>}</span></span>
            <span className="xs-wh-hold"><span className="bx-small">{w.t('holdArea')}</span><Toggle on={hold} onChange={(v) => set({ hold: { ...s.hold, [x.id]: v } })} label={`${w.t('holdArea')}: ${x.name}`} w={w} /></span>
          </li>
        ); })}
      </ul>
      <p className="bx-small bx-muted">{w.t('holdWhy')}</p>
    </div>
  );
}

export function AppsCards({ s, set, w }: { s: S; set: Set; w: W }) {
  return (
    <ul className="xs-apps">
      {MOD_ORDER.map((k) => { const [name, about] = MOD_WORD[k]; return (
        <li key={k} className={s.modules[k] ? 'on' : undefined}>
          <span><b>{w.t(name)}</b><span className="bx-small bx-muted">{w.t(about)}</span></span>
          <Toggle on={s.modules[k]} onChange={(v) => set({ modules: { ...s.modules, [k]: v } })} label={w.t(name)} w={w} />
        </li>
      ); })}
    </ul>
  );
}

/** Outside services as cards: what each does, its state in words, and a check that makes one harmless call (simulated here). */
export function ConnectionCards({ s, set, w, ar, only }: { s: S; set: Set; w: W; ar: boolean; only?: ConnKey[] }) {
  return <ul className="xs-conns">{(only ?? CONN_ORDER).map((k) => <ConnCard key={k} k={k} s={s} set={set} w={w} ar={ar} />)}</ul>;
}
function ConnCard({ k, s, set, w, ar }: { k: ConnKey; s: S; set: Set; w: W; ar: boolean }) {
  const [checking, setChecking] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [key, setKey] = useState('');
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);
  const st = s.conns[k];
  const [name, about] = CONN_WORD[k];
  const check = () => { setChecking(true); setSaid(null); timer.current = window.setTimeout(() => { setChecking(false); setSaid(st === 'ok' ? w.t('checkOk') : st === 'bad' ? w.t('checkBad') : w.t('checkNone')); }, 700); };
  const expired = new Date(2026, 10, 27).toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'short' });
  return (
    <li className={`xs-conn xs-conn-${st}`}>
      <header><b>{w.t(name)}</b>{st === 'ok' ? <Status tone="ok">{w.t('connected')}</Status> : st === 'bad' ? <Status tone="bad">{w.t('attention')}</Status> : <Status tone="off">{w.t('notConnected')}</Status>}</header>
      <p className="bx-small bx-muted">{w.t(about)}</p>
      {st === 'ok' && k === 'shopify' ? <p className="bx-small">{w.t('lastSync', { t: w.t('minsAgo', { n: 10 }) })}</p> : null}
      {st === 'bad' ? <p className="bx-small xs-bad">{w.t('keyExpired', { d: expired })}</p> : null}
      {st === 'bad' || st === 'none' ? (
        <div className="xs-conn-key">
          <input value={key} maxLength={64} dir="ltr" placeholder="••••••••" aria-label={`${w.t(name)}: key`} onChange={(e) => setKey(e.target.value.trim())} />
          <button type="button" className="bx-btn bx-btn-primary" disabled={key.length < 8} onClick={() => { set({ conns: { ...s.conns, [k]: 'ok' } }); setKey(''); setSaid(w.t('checkOk')); }}>{w.t('connect')}</button>
        </div>
      ) : null}
      <div className="xs-conn-act">
        <button type="button" className="bx-btn" disabled={checking} onClick={check}>{checking ? w.t('checking') : w.t('check')}</button>
        {said ? <span className="bx-small" role="status">{said}</span> : null}
      </div>
    </li>
  );
}
