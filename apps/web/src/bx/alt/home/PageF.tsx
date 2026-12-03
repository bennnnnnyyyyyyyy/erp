import { type ReactNode, useState } from 'react';
import { CUSTOMER_FACTS, customerOf, figures, PEOPLE, SUPPLIER_FACTS } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { agesIn, CHART_NAME, CHART_REPORT, CHARTS, type ChartKey, cuesOf, HomeChart, ME, move, ordersByMonth, purchasesByMonth, REPORT_LINKS, STARTS, stockValueOf, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { HW } from './words';

// F: after NetSuite's dashboard (behaviour only): the page is a set of portlets the owner arranges. "Personalize" shows, on every
// portlet, buttons to move it, make it wide or half, or hide it; hidden portlets wait in a tray to come back. Portlets: reminders
// (one line per kind of work with its count; the approvals open in place), KPI meters against targets the owner sets, a scorecard
// (this month against last month, with whether each change is good or bad), shortcuts the owner picks, a chart the owner picks, and a
// report snapshot. Saved in this browser under bx.alt.home.f.

type Port = 'reminders' | 'meters' | 'scorecard' | 'shortcuts' | 'chart' | 'snapshot';
type MeterKey = 'margin' | 'growth' | 'onTime' | 'cover';
type Snap = 'pl' | 'aged' | 'stock';
type Layout = { order: Port[]; hidden: Port[]; wide: Port[]; chart: ChartKey; snap: Snap; shortcuts: string[]; targets: Record<MeterKey, number> };
const START: Layout = {
  order: ['reminders', 'meters', 'scorecard', 'chart', 'shortcuts', 'snapshot'], hidden: [], wide: ['meters'], chart: 'salesCost', snap: 'pl',
  shortcuts: ['newSale', 'receive', 'payment', 'r:income', 'r:aged', 'r:bycustomer'], targets: { margin: 30, growth: 100, onTime: 80, cover: 100 },
};
const PORT_NAME: Record<Port, keyof typeof HW> = { reminders: 'pReminders', meters: 'pMeters', scorecard: 'pScorecard', shortcuts: 'pShortcuts', chart: 'pChart', snapshot: 'pSnapshot' };
const PORT_PART: Partial<Record<Port, string>> = { reminders: 'bxhome.needs', meters: 'bxhome.kpis', shortcuts: 'bxhome.actions', chart: 'bxhome.insights', snapshot: 'bxhome.cues' };

export function PageF({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const f = useFmt();
  const [lay, setLay, resetLay] = useStored<Layout>('f', START);
  const [edit, setEdit] = useState(false);
  const needs = useNeeds(d);
  const { msg, decide } = useDecide(reload);
  const order = [...lay.order, ...START.order.filter((p) => !lay.order.includes(p))];
  const shown = order.filter((p) => !lay.hidden.includes(p));
  const hidden = order.filter((p) => lay.hidden.includes(p));
  const set = (patch: Partial<Layout>) => setLay({ ...lay, ...patch });

  const body: Record<Port, () => ReactNode> = {
    reminders: () => <Reminders d={d} go={go} needs={needs} decide={decide} />,
    meters: () => <Meters d={d} targets={lay.targets} onTarget={(k, v) => set({ targets: { ...lay.targets, [k]: v } })} />,
    scorecard: () => <Scorecard d={d} />,
    shortcuts: () => <Shortcuts picked={lay.shortcuts} onPick={(s) => set({ shortcuts: s })} go={go} />,
    chart: () => (
      <>
        <div className="xh-f-tools">
          <label className="xh-f-select">
            <span className="bx-small bx-muted">{t('showChart')}</span>
            <select value={lay.chart} onChange={(e) => set({ chart: e.target.value as ChartKey })}>{CHARTS.map((c) => <option key={c} value={c}>{t(CHART_NAME[c])}</option>)}</select>
          </label>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(CHART_REPORT[lay.chart])}>{t('seeReport')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
        </div>
        <HomeChart d={d} which={lay.chart} go={go} />
      </>
    ),
    snapshot: () => <Snapshot d={d} snap={lay.snap} onSnap={(s) => set({ snap: s })} go={go} />,
  };

  return (
    <div className="bx-page xh-f">
      <header className="xh-f-head" data-part="bxhome.head">
        <div>
          <p className="bx-kicker">{t('dashboard')}</p>
          <h1 className="bx-h1">{tt('hello', { name: ar ? PEOPLE[ME]!.nameAr : PEOPLE[ME]!.name })}</h1>
          <p className="bx-muted">{needs.length ? t('remindersLead', { n: needs.length }) : tt('needsNone')} · {f.date(new Date().toISOString())}</p>
        </div>
        <div className="xh-f-headacts">
          <button type="button" className={edit ? 'bx-btn bx-btn-primary' : 'bx-btn'} aria-pressed={edit} onClick={() => setEdit(!edit)}><Icon name="grid" size={16} />{edit ? t('donePersonal') : t('personalize')}</button>
          {edit ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { resetLay(); }}>{t('resetLayout')}</button> : null}
        </div>
      </header>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}
      {edit ? (
        <section className="xh-f-tray" aria-label={t('hiddenPortlets')}>
          <p className="bx-small">{t('personalizeHelp')}</p>
          {hidden.length ? (
            <div className="xh-f-trayrow">
              <span className="bx-small bx-muted">{t('hiddenPortlets')}:</span>
              {hidden.map((p) => <button key={p} type="button" className="bx-chip" onClick={() => set({ hidden: lay.hidden.filter((x) => x !== p) })}><Icon name="plus" size={14} />{t(PORT_NAME[p])}</button>)}
            </div>
          ) : <p className="bx-small bx-muted">{t('noneHidden')}</p>}
        </section>
      ) : null}
      <div className="xh-f-grid">
        {shown.map((p, i) => {
          const wide = lay.wide.includes(p);
          return (
            <section key={p} className={`xh-port${wide ? ' xh-port-wide' : ''}${edit ? ' xh-port-edit' : ''}`} aria-labelledby={`xh-f-${p}`} data-part={PORT_PART[p]}>
              <header className="xh-port-head">
                <h2 id={`xh-f-${p}`} className="bx-h2">{t(PORT_NAME[p])}</h2>
                {edit ? (
                  <span className="xh-port-tools">
                    <button type="button" className="bx-btn bx-btn-ghost" disabled={i === 0} onClick={() => set({ order: move(order, p, -1) })} aria-label={t('moveUp')} title={t('moveUp')}>↑</button>
                    <button type="button" className="bx-btn bx-btn-ghost" disabled={i === shown.length - 1} onClick={() => set({ order: move(order, p, 1) })} aria-label={t('moveDown')} title={t('moveDown')}>↓</button>
                    <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={wide} onClick={() => set({ wide: wide ? lay.wide.filter((x) => x !== p) : [...lay.wide, p] })}>{wide ? t('makeHalf') : t('makeWide')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => set({ hidden: [...lay.hidden, p] })} aria-label={t('hideCard', { name: t(PORT_NAME[p]) })} title={t('hide')}><Icon name="x" size={14} /></button>
                  </span>
                ) : null}
              </header>
              <div className="xh-port-body">{body[p]()}</div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

/** NetSuite-style reminders: one line per kind of work with its count; the approvals open in place. */
function Reminders({ d, go, needs, decide }: Pick<AltProps, 'd' | 'go'> & { needs: ReturnType<typeof useNeeds>; decide: (id: string, n: string, a: 'approve' | 'reject') => Promise<void> }) {
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const [open, setOpen] = useState(true);
  const [showEmpty, setShowEmpty] = useState(false);
  const reqs = needs.filter((n) => n.kind === 'request');
  const cues = cuesOf(d).flatMap((g) => g.items);
  const cueN = (k: string) => cues.find((c) => c.k === k)?.n ?? 0;
  const late = needs.filter((n) => n.kind === 'late');
  const lines: { k: string; label: string; n: number; tone: 'bad' | 'warn' | 'plain'; to: string; sub?: string }[] = [
    { k: 'late', label: t('remLate'), n: late.length, tone: 'bad', to: '/bx/sales/invoices', sub: whole(late.reduce((s, x) => s + (x.amount ?? 0), 0)) },
    { k: 'low', label: t('remLow'), n: cueN('cueLow'), tone: 'bad', to: '/bx/stock/items?view=low' },
    { k: 'bills', label: t('remBills'), n: needs.filter((n) => n.kind === 'bill').length, tone: 'warn', to: '/bx/buy/bills' },
    { k: 'ship', label: t('remShip'), n: cueN('cueToShip'), tone: 'plain', to: '/bx/sales/orders?view=ready' },
    { k: 'waiting', label: t('remWaiting'), n: cueN('cueWaiting'), tone: 'warn', to: '/bx/sales/orders?view=waiting' },
    { k: 'receive', label: t('remReceive'), n: cueN('cueToReceive'), tone: 'plain', to: '/bx/buy/orders?view=ordered' },
    { k: 'vat', label: t('remVat'), n: needs.filter((n) => n.kind === 'vat').length, tone: 'warn', to: '/bx/acc/vat' },
  ];
  const toneWord = (tone: 'bad' | 'warn' | 'plain', n: number) => (n === 0 ? t('toneClear') : tone === 'bad' ? t('toneBad') : tone === 'warn' ? t('toneWatch') : t('toneInfo'));
  const visible = lines.filter((l) => showEmpty || l.n > 0);
  return (
    <>
      <ul className="xh-rem">
        <li className={`xh-rem-row${reqs.length ? ' xh-rem-warn' : ''}`}>
          <button type="button" className="xh-rem-main" aria-expanded={open} onClick={() => setOpen(!open)}>
            <span className="xh-rem-n">{reqs.length}</span><span className="xh-rem-label">{t('remRequests')}</span>
            <span className="bx-sr">{toneWord('warn', reqs.length)}</span>
            <Icon name="chevDown" size={14} className={open ? 'bx-rot' : undefined} />
          </button>
          {open && reqs.length ? (
            <ul className="xh-rem-sub">
              {reqs.map((r) => (
                <li key={r.key}>
                  <span className="xh-rem-subtext"><a href={r.to} onClick={(e) => { e.preventDefault(); go(r.to); }}>{r.title}</a><small className="bx-muted">{r.meta}</small></span>
                  {r.mine ? <span className="bx-small bx-muted">{tt('ownRequest')}</span> : (
                    <span className="xh-rem-acts">
                      <button type="button" className="bx-btn bx-btn-yes" onClick={() => void decide(r.reqId!, r.reqNo!, 'approve')}><Icon name="check" size={14} />{tt('approve')}</button>
                      <button type="button" className="bx-btn bx-btn-no" onClick={() => void decide(r.reqId!, r.reqNo!, 'reject')}><Icon name="x" size={14} />{tt('reject')}</button>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </li>
        {visible.map((l) => (
          <li key={l.k} className={`xh-rem-row${l.n ? ` xh-rem-${l.tone}` : ''}`}>
            <a className="xh-rem-main" href={l.to} onClick={(e) => { e.preventDefault(); go(l.to); }}>
              <span className="xh-rem-n">{l.n}</span><span className="xh-rem-label">{l.label}</span>
              {l.sub && l.n ? <span className="xh-rem-sub-v bx-num">{l.sub}</span> : null}
              <span className="xh-rem-tone">{l.n && l.tone === 'bad' ? '▼ ' : l.n && l.tone === 'warn' ? '! ' : ''}{toneWord(l.tone, l.n)}</span>
              <Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} />
            </a>
          </li>
        ))}
      </ul>
      <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" aria-pressed={showEmpty} onClick={() => setShowEmpty(!showEmpty)}>{showEmpty ? t('hideEmpty') : t('showEmpty')}</button>
    </>
  );
}

/** NetSuite-style KPI meters: each figure as a dial against a target the owner sets; the word says on or below target. */
function Meters({ d, targets, onTarget }: Pick<AltProps, 'd'> & { targets: Record<MeterKey, number>; onTarget: (k: MeterKey, v: number) => void }) {
  const { t } = useW(HW);
  const [editing, setEditing] = useState<MeterKey | null>(null);
  const fig = figures(d);
  const now = d.months[d.months.length - 1];
  const last = d.months[d.months.length - 2];
  const bal = Object.values(CUSTOMER_FACTS).reduce((s, c) => s + c.balanceMinor, 0);
  const owe = Object.values(SUPPLIER_FACTS).reduce((s, c) => s + c.owedMinor, 0);
  const meters: { k: MeterKey; label: keyof typeof HW; about: keyof typeof HW; v: number | null }[] = [
    { k: 'margin', label: 'mMargin', about: 'mMarginAbout', v: fig.margin },
    { k: 'growth', label: 'mGrowth', about: 'mGrowthAbout', v: now && last && last.sales ? Math.round((now.sales / last.sales) * 100) : null },
    { k: 'onTime', label: 'mOnTime', about: 'mOnTimeAbout', v: bal ? Math.round(((bal - fig.overdueIn) / bal) * 100) : null },
    { k: 'cover', label: 'mCover', about: 'mCoverAbout', v: owe ? Math.round((fig.cash / owe) * 100) : null },
  ];
  return (
    <div className="xh-meters">
      {meters.map((m) => {
        const target = targets[m.k];
        const ok = m.v !== null && m.v >= target;
        const p = m.v === null ? 0 : Math.max(0, Math.min(1, m.v / (target * 1.5 || 1)));
        const a = Math.PI * p;
        const x = 50 - 40 * Math.cos(a);
        const y = 50 - 40 * Math.sin(a);
        const ta = Math.PI / 1.5;
        return (
          <div key={m.k} className={`xh-gauge${m.v === null ? '' : ok ? ' xh-good' : ' xh-bad'}`}>
            <span className="xh-gauge-label">{t(m.label)}</span>
            <svg viewBox="0 0 100 56" aria-hidden="true">
              <path d="M10 50 A40 40 0 0 1 90 50" className="xh-gauge-track" />
              {p > 0 ? <path d={`M10 50 A40 40 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} className="xh-gauge-fill" /> : null}
              <line x1={50 - 33 * Math.cos(ta)} y1={50 - 33 * Math.sin(ta)} x2={50 - 47 * Math.cos(ta)} y2={50 - 47 * Math.sin(ta)} className="xh-gauge-tick" />
            </svg>
            <b className="xh-gauge-v">{m.v === null ? '—' : `${m.v}%`}</b>
            <span className="xh-gauge-state">{m.v === null ? t('noData') : ok ? `✓ ${t('onTarget')}` : `▼ ${t('belowTarget')}`}</span>
            <span className="bx-small bx-muted">{t(m.about)}</span>
            {editing === m.k ? (
              <label className="xh-gauge-edit">
                <span className="bx-small">{t('targetPct')}</span>
                <input type="number" min={1} max={500} value={target} onChange={(e) => { const v = Number(e.target.value); if (v > 0 && v <= 500) onTarget(m.k, Math.round(v)); }} />
                <button type="button" className="bx-btn" onClick={() => setEditing(null)}>{t('done')}</button>
              </label>
            ) : (
              <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" aria-expanded={false} onClick={() => setEditing(m.k)}>{t('target', { n: target })} · {t('change')}</button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** NetSuite-style KPI scorecard: this month against last month; each change says whether it is good or bad for the business. */
function Scorecard({ d }: Pick<AltProps, 'd'>) {
  const { t } = useW(HW);
  const f = useFmt();
  const n = d.months.length;
  const om = ordersByMonth(d);
  const pm = purchasesByMonth(d);
  const pick = <T,>(xs: T[], back: number) => xs[n - 1 - back];
  const rows: { k: keyof typeof HW; now: number; last: number; money: boolean; up: boolean }[] = [
    { k: 'sales', now: pick(d.months, 0)?.sales ?? 0, last: pick(d.months, 1)?.sales ?? 0, money: true, up: true },
    { k: 'grossProfit', now: (pick(d.months, 0)?.sales ?? 0) - (pick(d.months, 0)?.cogs ?? 0), last: (pick(d.months, 1)?.sales ?? 0) - (pick(d.months, 1)?.cogs ?? 0), money: true, up: true },
    { k: 'ordersCount', now: pick(om, 0)?.n ?? 0, last: pick(om, 1)?.n ?? 0, money: false, up: true },
    { k: 'avgOrder', now: pick(om, 0)?.n ? Math.round((pick(om, 0)?.v ?? 0) / pick(om, 0)!.n) : 0, last: pick(om, 1)?.n ? Math.round((pick(om, 1)?.v ?? 0) / pick(om, 1)!.n) : 0, money: true, up: true },
    { k: 'costOfGoods', now: pick(d.months, 0)?.cogs ?? 0, last: pick(d.months, 1)?.cogs ?? 0, money: true, up: false },
    { k: 'purchases', now: pick(pm, 0) ?? 0, last: pick(pm, 1) ?? 0, money: true, up: false },
  ];
  const m0 = pick(d.months, 0)?.month;
  const m1 = pick(d.months, 1)?.month;
  return (
    <div className="xh-scroll">
      <table className="bx-table xh-score">
        <caption className="bx-sr">{t('pScorecard')}</caption>
        <thead><tr><th scope="col">{t('indicator')}</th><th scope="col" className="bx-num">{m0 ? f.month(m0) : t('thisMonth')}</th><th scope="col" className="bx-num">{m1 ? f.month(m1) : t('lastMonth')}</th><th scope="col" className="bx-num">{t('change')}</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const ch = r.last ? Math.round(((r.now - r.last) / Math.abs(r.last)) * 100) : null;
            const good = ch === null || ch === 0 ? null : (ch > 0) === r.up;
            const fmt = (v: number) => (r.money ? whole(v) : f.num(v));
            return (
              <tr key={r.k}>
                <th scope="row">{t(r.k)}{r.up ? null : <small className="bx-muted xh-score-hint">{t('lowerBetter')}</small>}</th>
                <td className="bx-num">{fmt(r.now)}</td>
                <td className="bx-num bx-muted">{fmt(r.last)}</td>
                <td className={`bx-num${good === null ? '' : good ? ' xh-good-t' : ' xh-bad-t'}`}>
                  {ch === null ? '—' : `${ch > 0 ? '▲' : ch < 0 ? '▼' : ''} ${Math.abs(ch)}%`}
                  {good === null ? null : <small className="xh-score-word">{good ? t('good') : t('bad')}</small>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** NetSuite-style shortcuts: links the owner picks (things to start and reports). */
function Shortcuts({ picked, onPick, go }: { picked: string[]; onPick: (s: string[]) => void; go: AltProps['go'] }) {
  const { t, ar } = useW(HW);
  const tt = useT().t;
  const [editing, setEditing] = useState(false);
  const all = [
    ...STARTS.map((s) => ({ id: s.k as string, label: t(s.k), to: s.to, report: false })),
    ...REPORT_LINKS.map((r) => ({ id: `r:${r.id}`, label: tt(r.title), to: `/bx/reports/${r.id}`, report: true })),
  ];
  const list = all.filter((a) => picked.includes(a.id));
  return (
    <>
      {editing ? (
        <fieldset className="xh-f-pick">
          <legend className="bx-small">{t('pickShortcuts')}</legend>
          {all.map((a) => (
            <label key={a.id} className="xh-f-check">
              <input type="checkbox" checked={picked.includes(a.id)} onChange={(e) => onPick(e.target.checked ? [...picked, a.id] : picked.filter((x) => x !== a.id))} />
              <Icon name={a.report ? 'chart' : 'plus'} size={14} />{a.label}
            </label>
          ))}
        </fieldset>
      ) : (
        <ul className="xh-short">
          {list.map((a) => (
            <li key={a.id}><a href={a.to} onClick={(e) => { e.preventDefault(); go(a.to); }}><Icon name={a.report ? 'chart' : 'plus'} size={16} />{a.label}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></a></li>
          ))}
          {list.length ? null : <li className="bx-muted bx-small">{t('noShortcuts')}</li>}
        </ul>
      )}
      <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" aria-expanded={editing} onClick={() => setEditing(!editing)}>{editing ? t('done') : t('editShortcuts')}</button>
    </>
  );
}

/** NetSuite-style report snapshot: a small table of a report the owner picks. */
function Snapshot({ d, snap, onSnap, go }: Pick<AltProps, 'd' | 'go'> & { snap: Snap; onSnap: (s: Snap) => void }) {
  const { t, ar } = useW(HW);
  const leaf = (kind: string) => d.tbAll.filter((r) => r.isLeaf && r.kind === kind).reduce((s, r) => s + r.closingMinor, 0);
  const ages = agesIn();
  const ageTotal = ages.reduce((s, v) => s + v, 0);
  let rows: { k: string; label: string; v: number; strong?: boolean; bad?: boolean }[];
  let to: string;
  if (snap === 'pl') {
    const rev = -leaf('revenue');
    const exp = leaf('expense');
    rows = [{ k: 'r', label: t('revenue'), v: rev }, { k: 'e', label: t('expenses'), v: exp }, { k: 'p', label: rev - exp >= 0 ? t('profit') : t('loss'), v: rev - exp, strong: true, bad: rev - exp < 0 }];
    to = '/bx/reports/income';
  } else if (snap === 'aged') {
    rows = [
      { k: 'a0', label: t('ageCurrent'), v: ages[0] ?? 0 }, { k: 'a1', label: t('age1'), v: ages[1] ?? 0, bad: (ages[1] ?? 0) > 0 }, { k: 'a2', label: t('age2'), v: ages[2] ?? 0, bad: (ages[2] ?? 0) > 0 },
      { k: 'a3', label: t('age3'), v: ages[3] ?? 0, bad: (ages[3] ?? 0) > 0 }, { k: 'a4', label: t('age4'), v: ages[4] ?? 0, bad: (ages[4] ?? 0) > 0 }, { k: 'at', label: t('total'), v: ageTotal, strong: true },
    ];
    to = '/bx/reports/aged';
  } else {
    const sv = stockValueOf(d);
    rows = [...sv.slice(0, 5).map(([id, v]) => { const it = d.items.find((i) => i.id === id); return { k: id, label: (ar ? it?.nameAr : it?.name) ?? id, v }; }), { k: 'st', label: t('total'), v: sv.reduce((s, [, v]) => s + v, 0), strong: true }];
    to = '/bx/reports/stockvalue';
  }
  return (
    <>
      <div className="bx-seg" role="group" aria-label={t('pSnapshot')}>
        {(['pl', 'aged', 'stock'] as Snap[]).map((s) => <button key={s} type="button" aria-pressed={snap === s} onClick={() => onSnap(s)}>{t(s === 'pl' ? 'snapPl' : s === 'aged' ? 'snapAged' : 'snapStock')}</button>)}
      </div>
      <table className="bx-table xh-snap">
        <caption className="bx-sr">{t(snap === 'pl' ? 'snapPl' : snap === 'aged' ? 'snapAged' : 'snapStock')}</caption>
        <thead><tr><th scope="col">{t('line')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.k} className={r.strong ? 'xh-snap-total' : undefined}><td>{r.label}</td><td className={`bx-num${r.bad ? ' xh-bad-t' : ''}`}>{r.bad ? '▼ ' : ''}{whole(r.v)}</td></tr>)}</tbody>
      </table>
      <button type="button" className="bx-btn bx-btn-ghost xh-small-btn" onClick={() => go(to)}>{t('seeReport')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
      {snap === 'aged' ? <p className="bx-small bx-muted">{t('topLate', { name: customerOf(d, Object.entries(CUSTOMER_FACTS).sort((a, b) => b[1].overdueMinor - a[1].overdueMinor)[0]?.[0] ?? '')?.name ?? '—' })}</p> : null}
    </>
  );
}
