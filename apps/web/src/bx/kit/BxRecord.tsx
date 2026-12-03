import { type ReactNode, useState } from 'react';
import { useLabChoice } from '../../lib/labChoice';
import { ONLY_D, pick } from '../picks';
import type { Data } from '../data';
import { Icon, type IconName } from '../icons';
import { type Go, money, useFmt } from '../Shell';
import { Crumbs } from '../ui';
import { type Key, useT } from '../words';
import { Badge, type H, type Tone } from './BxList';

// The record and document page of the new ERP screens (bx), shared by every area (a customer, an invoice, a purchase order…). Three
// versions for the Design Lab, the same for every record:
//   A  Sections and a side panel: header with status and previous / next; a command bar with the one primary next step; folding
//      sections (the first open); a side panel with related facts.
//   B  Paper and a next-step card: the record as a printed document; a card with what happens next, then the side facts.
//   C  Summary and tabs: a strip of the key figures, then one tab per section.

export type RecCfg<R> = {
  key: string; area: Key; areaTo?: string; list: Key; listTo: string;
  find: (d: Data, id: string) => R | undefined; all: (d: Data) => R[]; id: (r: R) => string;
  kicker: Key; title: (r: R, h: H) => string;
  status?: (r: R, h: H) => { label: string; tone: Tone };
  next?: (r: R, h: H) => string;
  /** The one primary next step: a real action (run) or a page to open (to). */
  primary?: (r: R, h: H) => { label: Key; icon: IconName; run?: () => Promise<unknown>; done?: string; to?: string; yes?: boolean } | null;
  /** A decision's "no" beside the primary "yes" (Reject): a berry outline, never the brand red. */
  no?: (r: R, h: H) => { label: Key; run: () => Promise<unknown>; done?: string } | null;
  summary: (r: R, h: H) => { label: Key; value: ReactNode }[];
  sections: (r: R, h: H) => { title: Key; body: ReactNode; open?: boolean }[];
  lines?: (r: R, h: H) => ReactNode;
  /** rate: real data only, the one VAT rate of all lines (per cent), or null when the lines mix rates; left out = the sample's 14%. */
  totals?: (r: R) => { sub: number; vat: number; rate?: number | null } | null;
  side?: (r: R, h: H) => { title: Key; body: ReactNode }[];
  note?: (r: R, h: H) => string | null;
  /** Version D: this record's own design; only used when D is chosen (A's layout). */
  D?: Partial<RecCfg<R>>;
};

export const Fields = ({ items }: { items: { label: string; value: ReactNode }[] }) => (
  <dl className="bx-grid-fields">{items.map((x) => <div key={x.label} className="bx-field"><dt>{x.label}</dt><dd>{x.value ?? '—'}</dd></div>)}</dl>
);
export const Facts = ({ items }: { items: { label: string; value: ReactNode; bad?: boolean }[] }) => (
  <dl className="bx-facts">{items.map((x) => <div key={x.label}><dt>{x.label}</dt><dd className={x.bad ? 'bx-bad' : undefined}>{x.value}</dd></div>)}</dl>
);

function Section({ title, children, open: start = true }: { title: string; children: ReactNode; open?: boolean }) {
  const { t } = useT();
  const [open, setOpen] = useState(start);
  return (
    <section className="bx-fasttab">
      <button type="button" className="bx-fasttab-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="chevDown" size={14} className={open ? undefined : 'bx-rot-start'} /><span>{title}</span>{open ? null : <span className="bx-muted bx-small">{t('showMore')}</span>}
      </button>
      {open ? <div className="bx-fasttab-body">{children}</div> : null}
    </section>
  );
}

export function BxRecord<R>({ cfg: base, d, id, go, reload }: { cfg: RecCfg<R>; d: Data; id: string; go: Go; reload: () => void }) {
  const { t, ar } = useT();
  const f = useFmt();
  const h: H = { t, ar, f, d, go, reload };
  // B first: Ben picked B for the sales order (1 Dec 2026), so every area's record opens on B until he picks otherwise.
  const lab = useLabChoice(base.key, ['A', 'B', 'C', 'D'] as const, pick(base.key));
  const chosen = ONLY_D.has(base.key) ? 'D' : lab;
  const cfg: RecCfg<R> = chosen === 'D' && base.D ? { ...base, ...base.D, key: base.key } : base;
  const version = chosen === 'D' ? 'A' : chosen;
  const part = (pid: string) => ({ 'data-part': `${cfg.key}.${pid}` });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [tab, setTab] = useState(0);
  const r = cfg.find(d, id);
  if (!r) return <div className="bx-page"><p className="bx-empty">{t('notFoundAny')}</p></div>;
  const all = cfg.all(d);
  const idx = all.findIndex((x) => cfg.id(x) === id);
  const prev = all[idx - 1]; const next = all[idx + 1];
  const st = cfg.status?.(r, h);
  const p = cfg.primary?.(r, h) ?? null;
  const n = cfg.no?.(r, h) ?? null;
  const run = async (x: { run?: () => Promise<unknown>; done?: string; to?: string } | null) => {
    if (!x) return;
    if (x.to) { go(x.to); return; }
    try { await x.run?.(); setMsg({ ok: true, text: x.done ?? t('saved') }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: e instanceof Error ? e.message : String(e) }) }); }
    reload();
  };
  const primaryBtn = p ? (
    <>
      <button type="button" className={p.yes ? 'bx-btn bx-btn-yes' : 'bx-btn bx-btn-primary'} onClick={() => void run(p)}><Icon name={p.icon} size={16} />{t(p.label)}</button>
      {n ? <button type="button" className="bx-btn bx-btn-no" onClick={() => void run(n)}><Icon name="x" size={16} />{t(n.label)}</button> : null}
    </>
  ) : null;
  const note = msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : cfg.note?.(r, h) ? <p className="bx-note bx-note-info">{cfg.note(r, h)}</p> : null;
  const head = (
    <header className="bx-doc-head" {...part('title')}>
      <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t(cfg.area), to: cfg.areaTo }, ...(cfg.list === cfg.area ? [] : [{ label: t(cfg.list), to: cfg.listTo }]), { label: cfg.title(r, h) }]} />
      {version === 'B' ? null : <div className="bx-doc-title"><h1 className="bx-h1">{cfg.title(r, h)}</h1>{st ? <Badge tone={st.tone}>{st.label}</Badge> : null}</div>}
    </header>
  );
  const nextText = cfg.next?.(r, h);
  const cmd = (
    <div className="bx-cmd" role="toolbar" aria-label={t('more')} {...part('actions')}>
      {version === 'B' && (nextText || primaryBtn) ? null : primaryBtn}
      <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      <button type="button" className="bx-btn bx-btn-ghost"><Icon name="send" size={16} />{t('sendEmail')}</button>
      <span className="bx-cmd-gap" />
      <span className="bx-pager">
        <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`${cfg.listTo}/${cfg.id(prev)}`)} aria-label={t('prev')} title={t('prev')}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
        <span className="bx-muted bx-small">{t('ofTotal', { a: idx + 1, b: all.length })}</span>
        <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`${cfg.listTo}/${cfg.id(next)}`)} aria-label={t('next')} title={t('next')}><Icon name={ar ? 'chevStart' : 'chevEnd'} /></button>
      </span>
    </div>
  );
  const sections = cfg.sections(r, h);
  const tot = cfg.totals?.(r) ?? null;
  const totals = tot ? (
    <dl className="bx-totals" {...part('totals')}>
      <div><dt>{t('subtotal')}</dt><dd>{money(tot.sub)}</dd></div>
      <div><dt>{tot.rate === undefined ? t('vatAmount') : tot.rate === null ? t('vat') : t('vatAt', { rate: tot.rate })}</dt><dd>{money(tot.vat)}</dd></div>
      <div className="bx-totals-big"><dt>{t('totalWithVat')}</dt><dd>{money(tot.sub + tot.vat)}</dd></div>
    </dl>
  ) : null;
  const lines = cfg.lines ? <div {...part('lines')}>{cfg.lines(r, h)}{totals}</div> : null;
  const side = (cfg.side?.(r, h) ?? []).map((s) => <section key={s.title} className="bx-panel bx-sidebox"><h2 className="bx-h3">{t(s.title)}</h2>{s.body}</section>);

  let body: ReactNode;
  if (version === 'B') {
    body = (
      <div className="bx-doc-b">
        <article className="bx-paper" {...part('general')}>
          <header className="bx-paper-head"><div><p className="bx-kicker">{t(cfg.kicker)}</p><h1 className="bx-paper-no">{cfg.title(r, h)}</h1></div>{st ? <Badge tone={st.tone}>{st.label}</Badge> : null}</header>
          {/* Ben (1 Dec 2026, on the customer B): "B with the expandability of A": every section folds, the first two open. */}
          <div className="bx-paper-sections">
            {sections.map((x, i) => <Section key={x.title} title={t(x.title)} open={x.open ?? i < 2}>{x.body}</Section>)}
            {lines ? <Section title={t('tabLines')}>{lines}</Section> : null}
          </div>
        </article>
        <aside className="bx-doc-b-side" {...part('side')}>
          {nextText || primaryBtn ? <section className="bx-panel bx-nextcard"><h2 className="bx-h3">{t('whatNext')}</h2>{nextText ? <p>{nextText}</p> : null}{primaryBtn ? <div className="bx-nextcard-act">{primaryBtn}</div> : null}</section> : null}
          {side}
        </aside>
      </div>
    );
  } else if (version === 'C') {
    const tabs = [...sections.map((s) => s.title), ...(lines ? (['tabLines'] as Key[]) : [])];
    const cur = Math.min(tab, tabs.length - 1);
    body = (
      <>
        <section className="bx-summary" {...part('general')}>
          {cfg.summary(r, h).map((s) => <div key={s.label}><span className="bx-kpi-label">{t(s.label)}</span><b>{s.value}</b></div>)}
        </section>
        <div className="bx-tabs" role="tablist">{tabs.map((k, i) => <button key={k} type="button" role="tab" aria-selected={cur === i} onClick={() => setTab(i)}>{t(k)}</button>)}</div>
        <section className="bx-panel bx-tabbody" role="tabpanel" {...part('lines')}>{cur < sections.length ? sections[cur]!.body : lines}</section>
        {side.length ? <div className="bx-c-side-row">{side}</div> : null}
      </>
    );
  } else {
    body = (
      <div className="bx-doc-a">
        <div className="bx-doc-main">
          {nextText ? <div className="bx-nextbar" {...part('next')}><p><b>{t('nextStep')}:</b> {nextText}</p></div> : null}
          <div className="bx-panel" {...part('general')}>
            {sections.map((s, i) => <Section key={s.title} title={t(s.title)} open={s.open ?? i < 2}>{s.body}</Section>)}
            {lines ? <Section title={t('tabLines')}>{lines}</Section> : null}
          </div>
        </div>
        {side.length ? <aside className="bx-doc-side" {...part('side')}>{side}</aside> : null}
      </div>
    );
  }
  return <div className={`bx-page bx-wide bx-doc bx-docv-${version.toLowerCase()}`}>{head}{cmd}{note}{body}</div>;
}

export const RECORD_PARTS = ['title', 'actions', 'next', 'general', 'lines', 'totals', 'side'] as const;
