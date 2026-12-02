import { type ReactNode, useState } from 'react';
import { Icon, type IconName } from '../../icons';
import { Crumbs } from '../../ui';
import { type AltPage, type AltProps, useW } from '../kit';
import {
  AppsCards, CompanyForm, ConnectionCards, CONN_ORDER, DOC_WORD, docNumber, EinvoiceChecklist, InvoicePreview, LetterheadForm, missingCount,
  NumbersBlock, PeopleTable, PeriodsBlock, PEOPLE_ROWS, RegionFacts, RolesMatrix, type S, type Set, Status, StockRules, useSettings, VatFacts,
  vatSince, type W, warehouses, WarehousesBlock, Who,
} from './model';
import './settings.css';
import { SW } from './words';

// Settings, designed from scratch (Ben, 2 Dec 2026: "all 3 settings versions are shit; you still stuck to the same 3 templates").
// Not the list / record kit: three whole-Settings approaches, each built around what a setting is for. Ideas from other products,
// behaviour only (see .temp/erp-patterns/settings.md):
//   D  Settings home: a search over every setting and category cards that each say their state at a glance (Shopify admin settings,
//      Stripe dashboard settings, Business Central "Settings" / assisted setup cards).
//   E  Two panes: every setting group on one side, the group edited in place on the other with a live preview (Dynamics 365 "table of
//      contents" setup pattern, Stripe branding with an invoice preview, NetSuite numbering preferences).
//   F  Setup checklist: progress first, one short guided step per item, done items fold away (Business Central assisted setup,
//      Shopify onboarding checklist, Odoo's onboarding panel).
// The page is /bx/settings; /bx/settings/<id> opens a group (D, E) or a step (F).

const part = (id: 'title' | 'groups' | 'edit' | 'preview') => ({ 'data-part': `bxsettings.${id}` });
type Tone = 'ok' | 'warn' | 'bad' | 'off';

// ---------------------------------------------------------------- the groups (D) and what each says at a glance

type GroupKey = 'company' | 'people' | 'money' | 'documents' | 'stock' | 'apps';
const GROUPS: { k: GroupKey; title: keyof typeof SW; about: keyof typeof SW; icon: IconName }[] = [
  { k: 'company', title: 'gCompany', about: 'gCompanyAbout', icon: 'home' },
  { k: 'people', title: 'gPeople', about: 'gPeopleAbout', icon: 'user' },
  { k: 'money', title: 'gMoney', about: 'gMoneyAbout', icon: 'coin' },
  { k: 'documents', title: 'gDocuments', about: 'gDocumentsAbout', icon: 'file' },
  { k: 'stock', title: 'gStock', about: 'gStockAbout', icon: 'box' },
  { k: 'apps', title: 'gApps', about: 'gAppsAbout', icon: 'grid' },
];

function glance(k: GroupKey, s: S, p: AltProps, w: W): { text: string; tone: Tone }[] {
  const miss = missingCount(s, p.d, w);
  const bad = CONN_ORDER.filter((c) => s.conns[c] === 'bad').length;
  const ok = CONN_ORDER.filter((c) => s.conns[c] === 'ok').length;
  const holds = warehouses(p.d, w).filter((x) => s.hold[x.id]).length;
  const on = Object.values(s.modules).filter(Boolean).length;
  switch (k) {
    case 'company': return [{ text: s.name || '—', tone: 'ok' }, { text: s.taxNo ? `${w.t('taxNo')}: ${s.taxNo}` : w.t('missing'), tone: s.taxNo ? 'ok' : 'warn' }];
    case 'people': return [{ text: `${w.t('usersN', { n: PEOPLE_ROWS.length })}, ${w.t('invitesN', { n: 1 })}`, tone: 'warn' }];
    case 'money': return [{ text: w.t('vatSince', { d: vatSince(w.ar) }), tone: 'ok' }, { text: miss ? w.t('einvoiceMissing', { n: miss }) : w.t('einvoiceReady'), tone: miss ? 'warn' : 'ok' }];
    case 'documents': return [{ text: `${w.t('dInvoice')}: ${docNumber(s.numbers.invoice)}`, tone: 'ok' }];
    case 'stock': return [{ text: s.rules.approval ? w.t('approvalOn') : `${w.t('ruleApproval')}: ${w.t('off')}`, tone: s.rules.approval ? 'ok' : 'warn' }, { text: w.t('warehousesN', { n: warehouses(p.d, w).length, h: holds }), tone: 'ok' }];
    default: return [{ text: w.t('appsOnN', { a: on, b: Object.keys(s.modules).length }), tone: 'ok' }, bad ? { text: w.t('connectionsBad', { n: bad }), tone: 'bad' } : { text: w.t('connectionsOk', { n: ok }), tone: 'ok' }];
  }
}

/** What a group shows when opened (D) — the page-specific blocks, not a generic form. */
function groupBody(k: GroupKey, s: S, set: Set, p: AltProps, w: W): ReactNode {
  const box = (title: keyof typeof SW, body: ReactNode, aside?: ReactNode) => (
    <section className="bx-panel xs-box" key={title}><h2 className="bx-h2">{w.t(title)}</h2>{aside ? <div className="xs-with-preview"><div>{body}</div><div {...part('preview')}>{aside}</div></div> : body}</section>
  );
  switch (k) {
    case 'company': return <>{box('gCompany', <CompanyForm s={s} set={set} w={w} />)}{box('eLetterhead', <LetterheadForm s={s} set={set} w={w} />, <InvoicePreview s={s} w={w} compact />)}</>;
    case 'people': return <>{box('gPeople', <><PeopleTable s={s} set={set} w={w} ar={w.ar} /><button type="button" className="bx-btn bx-btn-primary xs-gap" onClick={() => p.go('/bx/soon/settings')}><Icon name="plus" size={16} />{w.t('invite')}</button></>)}{box('eRoles', <RolesMatrix w={w} />)}</>;
    case 'money': return <>{box('eEinvoice', <EinvoiceChecklist s={s} set={set} d={p.d} w={w} />)}{box('eVat', <><RegionFacts w={w} /><VatFacts w={w} ar={w.ar} /></>)}{box('ePeriods', <PeriodsBlock s={s} set={set} w={w} ar={w.ar} />)}</>;
    case 'documents': return <>{box('eNumbers', <NumbersBlock s={s} set={set} w={w} />)}{box('eLetterhead', <LetterheadForm s={s} set={set} w={w} />, <InvoicePreview s={s} w={w} compact />)}</>;
    case 'stock': return <>{box('gStock', <StockRules s={s} set={set} w={w} />)}{box('eWarehouses', <WarehousesBlock s={s} set={set} d={p.d} w={w} />)}</>;
    default: return <>{box('eConnections', <ConnectionCards s={s} set={set} w={w} ar={w.ar} />)}{box('gApps', <AppsCards s={s} set={set} w={w} />)}</>;
  }
}

/** Every setting, for the search (D): its name, its group and its value now. */
function index(s: S, p: AltProps, w: W): { label: string; value: string; g: GroupKey }[] {
  const yn = (b: boolean) => (b ? w.t('on') : w.t('off'));
  return [
    { label: w.t('companyName'), value: s.name, g: 'company' }, { label: w.t('taxNo'), value: s.taxNo || w.t('missing'), g: 'company' },
    { label: w.t('commercialReg'), value: s.cr, g: 'company' }, { label: w.t('address'), value: s.address, g: 'company' },
    { label: w.t('logo'), value: w.t('logoHint'), g: 'company' }, { label: w.t('colour'), value: s.colour, g: 'documents' },
    { label: w.t('footer'), value: s.footer, g: 'documents' }, { label: w.t('bothLanguages'), value: yn(s.both), g: 'documents' },
    ...(Object.keys(s.numbers) as (keyof S['numbers'])[]).map((k) => ({ label: `${w.t(DOC_WORD[k])}: ${w.t('nextNumber')}`, value: docNumber(s.numbers[k]), g: 'documents' as const })),
    { label: w.t('gPeople'), value: w.t('usersN', { n: PEOPLE_ROWS.length }), g: 'people' }, { label: w.t('eRoles'), value: w.t('whatRoles'), g: 'people' },
    { label: w.t('invite'), value: w.t('invitesN', { n: 1 }), g: 'people' },
    { label: w.t('currency'), value: w.t('egp'), g: 'money' }, { label: w.t('timeZone'), value: w.t('cairo'), g: 'money' },
    { label: w.t('fiscalYear'), value: w.t('janDec'), g: 'money' }, { label: w.t('weekStart'), value: w.t(s.weekStart === 'sat' ? 'saturday' : s.weekStart === 'sun' ? 'sunday' : 'monday'), g: 'money' },
    { label: w.t('lockedTo'), value: w.t('lockedNote'), g: 'money' }, { label: w.t('vatRegistered'), value: w.t('vatSince', { d: vatSince(w.ar) }), g: 'money' },
    { label: w.t('vatRate'), value: '14%', g: 'money' }, { label: w.t('vatReturn'), value: w.t('monthly'), g: 'money' },
    { label: w.t('eEinvoice'), value: missingCount(s, p.d, w) ? w.t('einvoiceMissing', { n: missingCount(s, p.d, w) }) : w.t('einvoiceReady'), g: 'money' },
    { label: w.t('ruleApproval'), value: yn(s.rules.approval), g: 'stock' }, { label: w.t('ruleOwnersSelf'), value: yn(s.rules.ownersSelf), g: 'stock' },
    { label: w.t('ruleNegative'), value: yn(s.rules.negative), g: 'stock' }, { label: w.t('ruleLow'), value: yn(s.rules.low), g: 'stock' },
    { label: w.t('costing'), value: w.t('avgCost'), g: 'stock' }, { label: w.t('holdArea'), value: w.t('quarantine'), g: 'stock' },
    ...CONN_ORDER.map((c) => ({ label: w.t(({ whatsapp: 'cWhatsapp', telegram: 'cTelegram', shopify: 'cShopify', bosta: 'cBosta', pay: 'cPay', eta: 'cEta' } as const)[c]), value: s.conns[c] === 'ok' ? w.t('connected') : s.conns[c] === 'bad' ? w.t('attention') : w.t('notConnected'), g: 'apps' as const })),
  ];
}

// ---------------------------------------------------------------- D: settings home

const SettingsHome: AltPage = (p) => {
  const w = useW(SW);
  const [s, set] = useSettings(w);
  const [q, setQ] = useState('');
  const g = GROUPS.find((x) => x.k === p.id);
  const all = index(s, p, w);
  const hits = q.trim() ? all.filter((x) => `${x.label} ${x.value} ${w.t(GROUPS.find((y) => y.k === x.g)!.title)}`.toLowerCase().includes(q.trim().toLowerCase())) : [];
  const attention = GROUPS.flatMap((x) => glance(x.k, s, p, w).filter((l) => l.tone !== 'ok').map((l) => ({ g: x, l })));
  if (g) {
    return (
      <div className="bx-page bx-wide xs xs-d">
        <header {...part('title')}>
          <Crumbs go={p.go} items={[{ label: w.t('settings'), to: '/bx/settings' }, { label: w.t(g.title) }]} />
          <h1 className="bx-h1 xs-title"><span className="xs-cat-ic"><Icon name={g.icon} /></span>{w.t(g.title)}</h1>
          <p className="bx-muted">{w.t(g.about)}</p>
        </header>
        <p className="bx-note bx-note-info">{w.t('sampleNote')}</p>
        <div className="xs-d-group">
          <div className="xs-d-main" {...part('edit')}>{groupBody(g.k, s, set, p, w)}<Who w={w} /></div>
          <nav className="xs-d-others" aria-label={w.t('otherSettings')} {...part('groups')}>
            <h2 className="bx-h3">{w.t('otherSettings')}</h2>
            {GROUPS.filter((x) => x.k !== g.k).map((x) => <button key={x.k} type="button" className="xs-d-other" onClick={() => p.go(`/bx/settings/${x.k}`)}><Icon name={x.icon} size={16} /><span>{w.t(x.title)}</span></button>)}
          </nav>
        </div>
      </div>
    );
  }
  return (
    <div className="bx-page bx-wide xs xs-d">
      <header className="xs-d-head" {...part('title')}>
        <h1 className="bx-h1">{w.t('settings')}</h1>
        <label className="xs-d-search"><Icon name="search" /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={w.t('searchHint')} aria-label={w.t('searchSettings')} /></label>
      </header>
      {q.trim() ? (
        <section className="bx-panel xs-d-results" aria-live="polite">
          <p className="bx-small bx-muted">{hits.length ? w.t('resultsN', { n: hits.length }) : w.t('noResults', { q: q.trim() })}</p>
          <ul>{hits.map((x) => { const gr = GROUPS.find((y) => y.k === x.g)!; return (
            <li key={`${x.g}${x.label}`}><button type="button" onClick={() => p.go(`/bx/settings/${x.g}`)}><span className="xs-d-hit"><b>{x.label}</b><span className="bx-muted bx-small">{x.value}</span></span><span className="xs-d-hit-g"><Icon name={gr.icon} size={14} />{w.t(gr.title)}</span></button></li>
          ); })}</ul>
        </section>
      ) : (
        <>
          {attention.length ? (
            <section className="xs-d-attn" aria-label={w.t('needsAttention')}>
              <h2 className="bx-h3">{w.t('needsAttention')}</h2>
              <ul>{attention.map((a) => <li key={`${a.g.k}${a.l.text}`}><button type="button" onClick={() => p.go(`/bx/settings/${a.g.k}`)}><Status tone={a.l.tone}>{a.l.text}</Status><span className="bx-muted bx-small">{w.t(a.g.title)}</span><Icon name={w.ar ? 'chevStart' : 'chevEnd'} size={14} /></button></li>)}</ul>
            </section>
          ) : <p className="bx-note bx-note-ok">{w.t('allGood')}</p>}
          <ul className="xs-d-cards" {...part('groups')}>
            {GROUPS.map((x) => (
              <li key={x.k}>
                <button type="button" className="xs-d-card" onClick={() => p.go(`/bx/settings/${x.k}`)}>
                  <span className="xs-d-card-top"><span className="xs-cat-ic"><Icon name={x.icon} /></span><b>{w.t(x.title)}</b></span>
                  <span className="bx-small bx-muted">{w.t(x.about)}</span>
                  <span className="xs-d-glance">{glance(x.k, s, p, w).map((l) => <Status key={l.text} tone={l.tone}>{l.text}</Status>)}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- E: two panes, edit in place with a live preview

type PaneKey = 'company' | 'letterhead' | 'periods' | 'vat' | 'einvoice' | 'people' | 'roles' | 'numbers' | 'stockrules' | 'warehouses' | 'apps' | 'connections';
const PANES: { k: PaneKey; title: keyof typeof SW; head: keyof typeof SW }[] = [
  { k: 'company', title: 'gCompany', head: 'gCompany' }, { k: 'letterhead', title: 'eLetterhead', head: 'gCompany' },
  { k: 'periods', title: 'ePeriods', head: 'gMoney' }, { k: 'vat', title: 'eVat', head: 'gMoney' }, { k: 'einvoice', title: 'eEinvoice', head: 'gMoney' },
  { k: 'people', title: 'gPeople', head: 'gPeople' }, { k: 'roles', title: 'eRoles', head: 'gPeople' },
  { k: 'numbers', title: 'eNumbers', head: 'gDocuments' },
  { k: 'stockrules', title: 'gStock', head: 'gStock' }, { k: 'warehouses', title: 'eWarehouses', head: 'gStock' },
  { k: 'apps', title: 'gApps', head: 'gApps' }, { k: 'connections', title: 'eConnections', head: 'gApps' },
];

function paneState(k: PaneKey, s: S, p: AltProps, w: W): { text: string; tone: Tone } | null {
  const miss = missingCount(s, p.d, w);
  if (k === 'einvoice') return miss ? { text: w.t('einvoiceMissing', { n: miss }), tone: 'warn' } : { text: w.t('einvoiceReady'), tone: 'ok' };
  if (k === 'people') return { text: w.t('invitesN', { n: 1 }), tone: 'warn' };
  if (k === 'connections') { const bad = CONN_ORDER.filter((c) => s.conns[c] === 'bad').length; return bad ? { text: w.t('connectionsBad', { n: bad }), tone: 'bad' } : null; }
  if (k === 'numbers') return { text: docNumber(s.numbers.invoice), tone: 'ok' };
  if (k === 'company' && !s.taxNo) return { text: w.t('missing'), tone: 'warn' };
  return null;
}

const TwoPane: AltPage = (p) => {
  const w = useW(SW);
  const [s, set] = useSettings(w);
  const cur = PANES.find((x) => x.k === p.id) ?? null;
  const shown = cur ?? PANES[0]!;
  const heads = [...new Set(PANES.map((x) => x.head))];
  const body = (k: PaneKey): { edit: ReactNode; preview?: ReactNode } => {
    switch (k) {
      case 'company': return { edit: <CompanyForm s={s} set={set} w={w} />, preview: <InvoicePreview s={s} w={w} /> };
      case 'letterhead': return { edit: <LetterheadForm s={s} set={set} w={w} />, preview: <InvoicePreview s={s} w={w} /> };
      case 'periods': return { edit: <PeriodsBlock s={s} set={set} w={w} ar={w.ar} /> };
      case 'vat': return { edit: <><RegionFacts w={w} /><VatFacts w={w} ar={w.ar} /></> };
      case 'einvoice': return { edit: <EinvoiceChecklist s={s} set={set} d={p.d} w={w} /> };
      case 'people': return { edit: <><PeopleTable s={s} set={set} w={w} ar={w.ar} /><button type="button" className="bx-btn bx-btn-primary xs-gap" onClick={() => p.go('/bx/soon/settings')}><Icon name="plus" size={16} />{w.t('invite')}</button></> };
      case 'roles': return { edit: <RolesMatrix w={w} /> };
      case 'numbers': return { edit: <NumbersBlock s={s} set={set} w={w} />, preview: <InvoicePreview s={s} w={w} /> };
      case 'stockrules': return { edit: <StockRules s={s} set={set} w={w} /> };
      case 'warehouses': return { edit: <WarehousesBlock s={s} set={set} d={p.d} w={w} /> };
      case 'apps': return { edit: <AppsCards s={s} set={set} w={w} /> };
      default: return { edit: <ConnectionCards s={s} set={set} w={w} ar={w.ar} /> };
    }
  };
  const b = body(shown.k);
  return (
    <div className={`bx-page bx-wide xs xs-e${cur ? ' xs-e-picked' : ''}`}>
      <header {...part('title')}><h1 className="bx-h1">{w.t('settings')}</h1></header>
      <div className="xs-e-grid">
        <nav className="xs-e-nav bx-panel" aria-label={w.t('settings')} {...part('groups')}>
          {heads.map((hd) => (
            <div key={hd} className="xs-e-navgroup">
              <h2 className="xs-e-navhead">{w.t(hd)}</h2>
              <ul>{PANES.filter((x) => x.head === hd).map((x) => { const st = paneState(x.k, s, p, w); return (
                <li key={x.k}><button type="button" aria-current={x.k === shown.k ? 'page' : undefined} className={x.k === shown.k ? 'on' : undefined} onClick={() => p.go(`/bx/settings/${x.k}`)}>
                  <span>{w.t(x.title)}</span>{st ? <span className={`xs-e-dot xs-e-dot-${st.tone}`}>{st.tone === 'ok' ? st.text : `! ${st.text}`}</span> : null}
                </button></li>
              ); })}</ul>
            </div>
          ))}
        </nav>
        <section className="xs-e-pane" aria-label={w.t(shown.title)}>
          <header className="xs-e-panehead">
            <button type="button" className="bx-btn bx-btn-ghost xs-e-back" onClick={() => p.go('/bx/settings')}><Icon name={w.ar ? 'chevEnd' : 'chevStart'} size={16} />{w.t('back')}</button>
            <p className="bx-kicker">{w.t(shown.head)}</p>
            <h2 className="bx-h2">{w.t(shown.title)}</h2>
          </header>
          <div className={b.preview ? 'xs-e-split' : undefined}>
            <div className="bx-panel xs-box" {...part('edit')}>{b.edit}<Who w={w} /><p className="bx-small bx-muted">{w.t('sampleNote')}</p></div>
            {b.preview ? <aside className="xs-e-preview" {...part('preview')}><p className="bx-small bx-muted">{w.t('livePreview')}</p>{b.preview}</aside> : null}
          </div>
        </section>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- F: setup checklist

type StepKey = 'company' | 'letter' | 'region' | 'year' | 'vat' | 'team' | 'numbers' | 'warehouses' | 'einvoice' | 'shipping' | 'pay';
const STEPS: { k: StepKey; title: keyof typeof SW; why: keyof typeof SW; group: GroupKey }[] = [
  { k: 'company', title: 'sCompany', why: 'sCompanyWhy', group: 'company' }, { k: 'letter', title: 'sLetter', why: 'sLetterWhy', group: 'company' },
  { k: 'region', title: 'sRegion', why: 'sRegionWhy', group: 'money' }, { k: 'year', title: 'sYear', why: 'sYearWhy', group: 'money' },
  { k: 'vat', title: 'sVat', why: 'sVatWhy', group: 'money' }, { k: 'team', title: 'sTeam', why: 'sTeamWhy', group: 'people' },
  { k: 'numbers', title: 'sNumbers', why: 'sNumbersWhy', group: 'documents' }, { k: 'warehouses', title: 'sWarehouses', why: 'sWarehousesWhy', group: 'stock' },
  { k: 'einvoice', title: 'sEinvoice', why: 'sEinvoiceWhy', group: 'money' }, { k: 'shipping', title: 'sShipping', why: 'sShippingWhy', group: 'apps' },
  { k: 'pay', title: 'sPay', why: 'sPayWhy', group: 'apps' },
];

const Checklist: AltPage = (p) => {
  const w = useW(SW);
  const [s, set] = useSettings(w);
  const [marked, setMarked] = useState<StepKey[]>([]);
  const [showDone, setShowDone] = useState(false);
  const isDone = (k: StepKey) => {
    if (marked.includes(k)) return true;
    if (k === 'company') return !!s.taxNo.trim() && !!s.name.trim();
    if (k === 'einvoice') return missingCount(s, p.d, w) === 0;
    if (k === 'shipping') return s.conns.bosta === 'ok';
    if (k === 'pay') return s.conns.pay === 'ok';
    return true;
  };
  const done = STEPS.filter((x) => isDone(x.k));
  const todo = STEPS.filter((x) => !isDone(x.k));
  const [open, setOpen] = useState<StepKey | null>(() => (STEPS.find((x) => x.k === p.id)?.k ?? null));
  const nextKey = todo[0]?.k ?? null;
  const active = open ?? nextKey;
  const pct = Math.round((done.length / STEPS.length) * 100);
  const guided = (k: StepKey): ReactNode => {
    switch (k) {
      case 'company': return <CompanyForm s={s} set={set} w={w} />;
      case 'letter': return <div className="xs-with-preview"><LetterheadForm s={s} set={set} w={w} /><InvoicePreview s={s} w={w} compact /></div>;
      case 'region': return <RegionFacts w={w} />;
      case 'year': return <PeriodsBlock s={s} set={set} w={w} ar={w.ar} />;
      case 'vat': return <VatFacts w={w} ar={w.ar} />;
      case 'team': return <><PeopleTable s={s} set={set} w={w} ar={w.ar} /><RolesMatrix w={w} /></>;
      case 'numbers': return <NumbersBlock s={s} set={set} w={w} />;
      case 'warehouses': return <WarehousesBlock s={s} set={set} d={p.d} w={w} />;
      case 'einvoice': return <EinvoiceChecklist s={s} set={set} d={p.d} w={w} />;
      case 'shipping': return <ConnectionCards s={s} set={set} w={w} ar={w.ar} only={['bosta']} />;
      default: return <ConnectionCards s={s} set={set} w={w} ar={w.ar} only={['pay']} />;
    }
  };
  const step = (x: (typeof STEPS)[number], i: number) => {
    const d = isDone(x.k); const isOpen = active === x.k;
    return (
      <li key={x.k} className={`xs-step${d ? ' done' : ''}${isOpen ? ' open' : ''}${x.k === nextKey ? ' next' : ''}`}>
        <button type="button" className="xs-step-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.k)}>
          <span className="xs-step-no" aria-hidden="true">{d ? '✓' : i + 1}</span>
          <span className="xs-step-title"><b>{w.t(x.title)}</b>{!isOpen ? <span className="bx-small bx-muted">{w.t(x.why)}</span> : null}</span>
          {d ? <Status tone="ok">{w.t('done')}</Status> : x.k === nextKey ? <span className="xs-next-tag">{w.t('next')}</span> : null}
        </button>
        {isOpen ? (
          <div className="xs-step-body">
            <p className="xs-why"><b>{w.t('whyItMatters')}:</b> {w.t(x.why)}</p>
            {guided(x.k)}
            {!d ? <div className="xs-step-act"><button type="button" className="bx-btn bx-btn-primary" onClick={() => { setMarked([...marked, x.k]); setOpen(null); }}><Icon name="check" size={16} />{w.t('markDone')}</button></div> : null}
          </div>
        ) : null}
      </li>
    );
  };
  return (
    <div className="bx-page bx-wide xs xs-f">
      <header className="xs-f-head" {...part('title')}>
        <div className="xs-ring" role="img" aria-label={w.t('progress', { a: done.length, b: STEPS.length })} style={{ ['--p' as string]: `${pct}` }}><b>{done.length}/{STEPS.length}</b></div>
        <div><h1 className="bx-h1">{w.t('setupTitle')}</h1><p className="xs-f-progress"><b>{w.t('progress', { a: done.length, b: STEPS.length })}</b> · <span className="bx-muted">{w.t('setupIntro')}</span></p>
          <div className="xs-bar" aria-hidden="true"><span style={{ inlineSize: `${pct}%` }} /></div></div>
      </header>
      <p className="bx-note bx-note-info">{w.t('sampleNote')}</p>
      <div className="xs-f-grid">
        <div {...part('edit')}>
          <ol className="xs-steps">{todo.map((x) => step(x, STEPS.indexOf(x)))}</ol>
          {!todo.length ? <p className="bx-note bx-note-ok">{w.t('allGood')}</p> : null}
          <section className="xs-f-done">
            <button type="button" className="bx-fasttab-head" aria-expanded={showDone || (!!active && done.some((x) => x.k === active))} onClick={() => setShowDone(!showDone)}><Icon name="chevDown" size={14} className={showDone ? undefined : 'bx-rot-start'} /><span>{w.t('doneSteps', { n: done.length })}</span></button>
            {showDone || (!!active && done.some((x) => x.k === active)) ? <ol className="xs-steps">{done.map((x) => step(x, STEPS.indexOf(x)))}</ol> : null}
          </section>
        </div>
        <nav className="xs-f-all bx-panel" aria-label={w.t('allSettingsList')} {...part('groups')}>
          <h2 className="bx-h3">{w.t('allSettingsList')}</h2>
          {GROUPS.map((g) => (
            <div key={g.k} className="xs-f-allgroup">
              <b><Icon name={g.icon} size={14} /> {w.t(g.title)}</b>
              <ul>{STEPS.filter((x) => x.group === g.k).map((x) => <li key={x.k}><button type="button" className="bx-link" onClick={() => { setOpen(x.k); if (isDone(x.k)) setShowDone(true); }}>{isDone(x.k) ? '✓ ' : '! '}{w.t(x.title)}</button></li>)}
                {g.k === 'stock' ? <li><button type="button" className="bx-link" onClick={() => { setOpen('warehouses'); setShowDone(true); }}>{w.t('gStock')}</button></li> : null}</ul>
            </div>
          ))}
          <StockRulesMini s={s} set={set} w={w} />
        </nav>
      </div>
    </div>
  );
};
/** Stock rules are not a setup step (they start sensible); F keeps them one click away in its side list. */
function StockRulesMini({ s, set, w }: { s: S; set: Set; w: W }) {
  const [open, setOpen] = useState(false);
  return <div className="xs-f-rules"><button type="button" className="bx-btn bx-btn-ghost" aria-expanded={open} onClick={() => setOpen(!open)}>{w.t('gStock')}</button>{open ? <StockRules s={s} set={set} w={w} /> : null}</div>;
}

export const PAGES: Record<string, Record<string, AltPage>> = { bxsettings: { D: SettingsHome, E: TwoPane, F: Checklist } };
