import { type ReactNode, useState } from 'react';
import { Icon } from '../../icons';
import { type AltPage, type AltProps, useW } from '../kit';
import {
  CompanyForm, ConnectionCards, EinvoiceChecklist, InvoicePreview, LetterheadForm, missingCount, NumbersBlock, PeopleTable, PeriodsBlock,
  RegionFacts, RolesMatrix, Status, StockRules, useSettings, VatFacts, WarehousesBlock,
} from './model';
import { GROUPS, type GroupKey, groupBody, index, part, STEPS, type StepKey } from './pages';
import { SW } from './words';
import { S2W } from './wordsS2';
import './s2.css';

// Settings, round 2 (the lead's G, H, I; 3 Dec 2026), from Ben's pick F (set up your company: steps, progress, every setting by group).
// G: F fixed: the side list shows only what is left, done steps fold; "Mark as done" only when nothing is missing; no repeats.
// H: by role: what the owner sets, what the accountant sets, what the store keeper sets; your own list first.
// I: after set-up: one search box ("type what you want to change"); the answer opens in place, with its group's other settings.

const W2 = { ...SW, ...S2W };
type T = ReturnType<typeof useW<typeof W2>>;
const useS = () => useW(W2);

/** What a step still misses (empty when it is complete). Only steps with real checks can miss anything. */
function missing(k: StepKey, s: ReturnType<typeof useSettings>[0], d: AltProps['d'], w: T): string[] {
  const out: string[] = [];
  if (k === 'company') { if (!s.name.trim()) out.push(w.t('companyName')); if (!s.taxNo.trim()) out.push(w.t('taxNo')); }
  if (k === 'einvoice') { const n = missingCount(s, d, w as never); if (n) out.push(w.t('einvoiceMissing', { n })); }
  if (k === 'shipping' && s.conns.bosta !== 'ok') out.push(w.t('cBosta'));
  if (k === 'pay' && s.conns.pay !== 'ok') out.push(w.t('cPay'));
  return out;
}

function guided(k: StepKey, s: ReturnType<typeof useSettings>[0], set: ReturnType<typeof useSettings>[1], p: AltProps, w: T): ReactNode {
  const ww = w as never;
  switch (k) {
    case 'company': return <CompanyForm s={s} set={set} w={ww} />;
    case 'letter': return <div className="xs-with-preview"><LetterheadForm s={s} set={set} w={ww} /><InvoicePreview s={s} w={ww} compact /></div>;
    case 'region': return <RegionFacts w={ww} />;
    case 'year': return <PeriodsBlock s={s} set={set} w={ww} ar={w.ar} />;
    case 'vat': return <VatFacts w={ww} ar={w.ar} />;
    case 'team': return <><PeopleTable s={s} set={set} w={ww} ar={w.ar} /><RolesMatrix w={ww} /></>;
    case 'numbers': return <NumbersBlock s={s} set={set} w={ww} />;
    case 'warehouses': return <WarehousesBlock s={s} set={set} d={p.d} w={ww} />;
    case 'einvoice': return <EinvoiceChecklist s={s} set={set} d={p.d} w={ww} />;
    case 'shipping': return <ConnectionCards s={s} set={set} w={ww} ar={w.ar} only={['bosta']} />;
    default: return <ConnectionCards s={s} set={set} w={ww} ar={w.ar} only={['pay']} />;
  }
}

// ---------------------------------------------------------------- G: F fixed
export const SettingsG: AltPage = (p) => {
  const w = useS();
  const [s, set] = useSettings(w as never);
  const [open, setOpen] = useState<StepKey | null>(() => STEPS.find((x) => x.k === p.id)?.k ?? null);
  const [showDone, setShowDone] = useState(false);
  const miss = (k: StepKey) => missing(k, s, p.d, w);
  const isDone = (k: StepKey) => miss(k).length === 0;
  const done = STEPS.filter((x) => isDone(x.k)), todo = STEPS.filter((x) => !isDone(x.k));
  const active = open ?? todo[0]?.k ?? null;
  const pct = Math.round((done.length / STEPS.length) * 100);
  const step = (x: (typeof STEPS)[number]) => {
    const d = isDone(x.k); const isOpen = active === x.k; const m = miss(x.k);
    return (
      <li key={x.k} className={`xs-step${d ? ' done' : ''}${isOpen ? ' open' : ''}${x.k === todo[0]?.k ? ' next' : ''}`}>
        <button type="button" className="xs-step-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : x.k)}>
          <span className="xs-step-no" aria-hidden="true">{d ? '✓' : STEPS.indexOf(x) + 1}</span>
          <span className="xs-step-title"><b>{w.t(x.title)}</b>{!isOpen ? <span className="bx-small bx-muted">{m.length ? w.t('stillMissing', { what: m.join(', ') }) : w.t(x.why)}</span> : null}</span>
          {d ? <Status tone="ok">{w.t('done')}</Status> : <Status tone="warn">{w.t('missingN', { n: m.length || 1 })}</Status>}
        </button>
        {isOpen ? (
          <div className="xs-step-body">
            <p className="xs-why"><b>{w.t('whyItMatters')}:</b> {w.t(x.why)}</p>
            {guided(x.k, s, set, p, w)}
            {!d ? (
              <p className="xs-step-act bx-small">{w.t('doneWhen', { what: m.join(', ') })}</p>
            ) : null}
          </div>
        ) : null}
      </li>
    );
  };
  return (
    <div className="bx-page bx-wide xs xs-f">
      <header className="xs-f-head" {...part('title')}>
        <div className="xs-ring" role="img" aria-label={w.t('progress', { a: done.length, b: STEPS.length })} style={{ ['--p' as string]: `${pct}` }}><b>{done.length}/{STEPS.length}</b></div>
        <div><h1 className="bx-h1">{w.t('setupTitle')}</h1><p className="xs-f-progress"><b>{todo.length ? w.t('leftN', { n: todo.length }) : w.t('allGood')}</b> · <span className="bx-muted">{w.t('setupIntro')}</span></p>
          <div className="xs-bar" aria-hidden="true"><span style={{ inlineSize: `${pct}%` }} /></div></div>
      </header>
      <p className="bx-note bx-note-info">{w.t('sampleNote')}</p>
      <div className="xs-f-grid">
        <div {...part('edit')}>
          <ol className="xs-steps">{todo.map(step)}</ol>
          <section className="xs-f-done">
            <button type="button" className="bx-fasttab-head" aria-expanded={showDone} onClick={() => setShowDone(!showDone)}><Icon name="chevDown" size={14} className={showDone ? undefined : 'bx-rot-start'} /><span>{w.t('doneSteps', { n: done.length })}</span></button>
            {showDone ? <ol className="xs-steps">{done.map(step)}</ol> : null}
          </section>
        </div>
        <nav className="xs-f-all bx-panel" aria-label={w.t('leftTitle')} {...part('groups')}>
          <h2 className="bx-h3">{w.t('leftTitle')}</h2>
          {todo.length ? <ul className="xs2-left">{todo.map((x) => <li key={x.k}><button type="button" className="bx-link" onClick={() => setOpen(x.k)}>{w.t(x.title)}</button><span className="bx-small bx-muted">{miss(x.k).join(', ')}</span></li>)}</ul> : <p className="bx-small">{w.t('allGood')}</p>}
          <p className="bx-small bx-muted xs2-gap">{w.t('doneN', { n: done.length })}</p>
          <h2 className="bx-h3 xs2-gap">{w.t('moreSettings')}</h2>
          <StockRules s={s} set={set} w={w as never} />
        </nav>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- H: by role
type Role = 'owner' | 'accountant' | 'store';
const ROLE_STEPS: Record<Role, StepKey[]> = {
  owner: ['company', 'letter', 'team', 'shipping', 'pay'],
  accountant: ['region', 'year', 'vat', 'einvoice', 'numbers'],
  store: ['warehouses'],
};
export const SettingsH: AltPage = (p) => {
  const w = useS();
  const [s, set] = useSettings(w as never);
  const [role, setRole] = useState<Role>('owner');
  const [open, setOpen] = useState<StepKey | null>(null);
  const miss = (k: StepKey) => missing(k, s, p.d, w);
  const order: Role[] = [role, ...(['owner', 'accountant', 'store'] as Role[]).filter((r) => r !== role)];
  const word = (r: Role) => w.t(r === 'owner' ? 'rOwner' : r === 'accountant' ? 'rAccountant' : 'rStore');
  return (
    <div className="bx-page bx-wide xs xs2-page">
      <header {...part('title')}><h1 className="bx-h1">{w.t('byRoleTitle')}</h1><p className="bx-muted">{w.t('byRoleLead')}</p></header>
      <div className="bx-seg" role="group" aria-label={w.t('iAm')} {...part('groups')}>
        {(['owner', 'accountant', 'store'] as Role[]).map((r) => <button key={r} type="button" aria-pressed={role === r} onClick={() => setRole(r)}>{w.t('iAmX', { who: word(r) })}</button>)}
      </div>
      <p className="bx-note bx-note-info">{w.t('sampleNote')}</p>
      <div {...part('edit')}>
        {order.map((r, i) => (
          <section key={r} className={`bx-panel bx-pad xs2-role${i === 0 ? ' xs2-mine' : ''}`}>
            <h2 className="bx-h2">{i === 0 ? w.t('yourList', { who: word(r) }) : w.t('theirList', { who: word(r) })}</h2>
            <ul className="xs2-rows">
              {ROLE_STEPS[r].map((k) => { const x = STEPS.find((y) => y.k === k)!; const m = miss(k); const on = open === k; return (
                <li key={k}>
                  <button type="button" className="xs2-row" aria-expanded={on} onClick={() => setOpen(on ? null : k)}>
                    <b>{w.t(x.title)}</b><span className="bx-small bx-muted">{m.length ? w.t('stillMissing', { what: m.join(', ') }) : w.t(x.why)}</span>
                    {m.length ? <Status tone="warn">{w.t('missingN', { n: m.length })}</Status> : <Status tone="ok">{w.t('done')}</Status>}
                  </button>
                  {on ? <div className="xs2-body">{guided(k, s, set, p, w)}</div> : null}
                </li>
              ); })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- I: one search box
export const SettingsI: AltPage = (p) => {
  const w = useS();
  const [s, set] = useSettings(w as never);
  const [q, setQ] = useState('');
  const [g, setG] = useState<GroupKey | null>(null);
  const all = index(s, p, w as never);
  const needle = q.trim().toLowerCase();
  const hits = needle ? all.filter((x) => `${x.label} ${x.value}`.toLowerCase().includes(needle)) : [];
  const SUGGEST = [w.t('taxNo'), w.t('vatRate'), w.t('logo'), w.t('ruleApproval'), w.t('invite')];
  return (
    <div className="bx-page bx-wide xs xs2-page">
      <header className="xs2-search-head" {...part('title')}>
        <h1 className="bx-h1">{w.t('searchTitle')}</h1>
        <input className="xs2-search" type="search" value={q} autoFocus aria-label={w.t('searchTitle')} placeholder={w.t('searchHint')} onChange={(e) => { setQ(e.target.value); setG(null); }} />
        <p className="bx-small bx-muted">{w.t('tryWords')} {SUGGEST.map((x) => <button key={x} type="button" className="xs2-chip" onClick={() => setQ(x)}>{x}</button>)}</p>
      </header>
      <p className="bx-note bx-note-info">{w.t('sampleNote')}</p>
      <div className="xs2-results" {...part('groups')}>
        {needle && !hits.length ? <p className="bx-muted">{w.t('noSetting')}</p> : null}
        {hits.length ? (
          <ul className="xs2-rows">
            {hits.map((h) => (
              <li key={`${h.g}${h.label}`}>
                <button type="button" className="xs2-row" aria-expanded={g === h.g} onClick={() => setG(g === h.g ? null : h.g)}>
                  <b>{h.label}</b><span className="bx-small">{h.value}</span><span className="bx-small bx-muted">{w.t(GROUPS.find((x) => x.k === h.g)!.title)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : !needle ? (
          <ul className="xs2-groups">{GROUPS.map((x) => <li key={x.k}><button type="button" className="bx-btn" aria-pressed={g === x.k} onClick={() => setG(g === x.k ? null : x.k)}><Icon name={x.icon} size={16} />{w.t(x.title)}</button></li>)}</ul>
        ) : null}
      </div>
      {g ? <div className="xs2-open" {...part('edit')}>{groupBody(g, s, set, p, w as never)}</div> : null}
    </div>
  );
};
