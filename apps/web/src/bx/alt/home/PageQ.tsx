import { useState } from 'react';
import { figures } from '../../data';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { type AltProps, useW } from '../kit';
import { type Need, ordersByMonth, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { CashChart, H4Frame, H4To, type H4Tone, H4Word, ProfitChart, WeeksChart } from './h4parts';
import { H3Act, KIND_ICON, KIND_OF } from './h3parts';
import { HW4 } from './wordsH4';

// Q, part options 6: the figures against targets the owner sets (sample targets until then, each marked; kept on this computer), with
// a mark for where you should be by today and a word; needs you grouped by the person who must act (you, the accountant, the store
// keeper), money at stake first; the chart you pick (profit by month with the biggest move named, cash next 30 days, sales against
// last year), and the choice is kept on this computer.

type TKey = 'sales' | 'profit' | 'orders' | 'late';
type Targets = Record<TKey, number | null>;
type Role = 'me' | 'accountant' | 'store';
const ROLE_OF: Record<Need['kind'], Role> = { request: 'me', bill: 'me', late: 'accountant', vat: 'accountant', low: 'store' };
const ROLE_WORD: Record<Role, keyof typeof HW4> = { me: 'rMe', accountant: 'rAccountant', store: 'rStore' };
const ROLE_NOTE: Record<Role, keyof typeof HW4> = { me: 'rMeNote', accountant: 'rAccountantNote', store: 'rStoreNote' };
type ChartPick = 'profit' | 'cash' | 'weeks';
const CHART_WORD: Record<ChartPick, keyof typeof HW4> = { profit: 'pTitle', cash: 'cashTitle', weeks: 'wkTitle' };

/** Rounds up to a tidy figure (EGP 10,000 steps for money, whole orders). */
const upTo = (v: number, step: number) => Math.max(step, Math.ceil(v / step) * step);

export function PageQ({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t } = useW(HW4);
  const needs = useNeeds(d);
  const { msg, decide } = useDecide(reload);
  const [targets, setTargets] = useStored<Targets>('h4q.targets', { sales: null, profit: null, orders: null, late: null });
  const [pick, setPick] = useStored<{ chart: ChartPick }>('h4q.chart', { chart: 'profit' });
  const [edit, setEdit] = useState<{ k: TKey; v: string } | null>(null);
  const [order, setOrder] = useState<'money' | 'soon'>('money');

  // ---- kpis: progress against a target
  const now = d.months[d.months.length - 1] ?? { sales: 0, cogs: 0 };
  const last = d.months[d.months.length - 2] ?? { sales: 0, cogs: 0 };
  const ords = ordersByMonth(d);
  const fig = figures(d);
  const sample: Record<TKey, number> = {
    sales: upTo(last.sales * 1.1, 1_000_000), profit: upTo((last.sales - last.cogs) * 1.1, 1_000_000),
    orders: Math.max(1, Math.ceil((ords[ords.length - 2]?.n ?? 0) * 1.1)), late: 3_000_000,
  };
  const day = new Date().getDate(), monthDays = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const pace = day / monthDays;
  const goals: { k: TKey; label: string; v: number; money: boolean; lower?: boolean; to: string }[] = [
    { k: 'sales', label: t('fSales'), v: now.sales, money: true, to: '/bx/sales/orders' },
    { k: 'profit', label: t('fProfit'), v: now.sales - now.cogs, money: true, to: '/bx/reports/income' },
    { k: 'orders', label: t('fOrders'), v: ords[ords.length - 1]?.n ?? 0, money: false, to: '/bx/sales/orders' },
    { k: 'late', label: t('fLateIn'), v: fig.overdueIn, money: true, lower: true, to: '/bx/sales/invoices' },
  ];
  const show = (g: (typeof goals)[number], v: number) => (g.money ? whole(v) : String(v));
  const save = () => {
    if (!edit) return;
    const g = goals.find((x) => x.k === edit.k);
    const n = Number(edit.v.replace(/[^\d]/g, ''));
    if (!g || !Number.isFinite(n) || n <= 0) return;
    setTargets({ ...targets, [edit.k]: g.money ? n * 100 : n });
    setEdit(null);
  };
  const kpis = (
    <section className="bx-panel xh4-goals" aria-labelledby="xh4-q-kpis-h" data-part="bxhome.kpis">
      <header className="bx-panel-head xh4-goals-head">
        <h2 id="xh4-q-kpis-h" className="bx-h2">{t('gTitle')}</h2>
        <span className="bx-small bx-muted">{t('gPace', { n: day, m: monthDays, p: Math.round(pace * 100) })}</span>
      </header>
      <div className="xh4-goals-grid">
        {goals.map((g) => {
          const own = targets[g.k];
          const target = own ?? sample[g.k];
          const p = target ? g.v / target : 0;
          const tone: H4Tone = g.lower ? (g.v <= target * 0.8 ? 'good' : g.v <= target ? 'watch' : 'bad') : p >= 1 || p >= pace ? 'good' : p >= pace * 0.8 ? 'watch' : 'bad';
          const word = g.lower ? t(tone === 'good' ? 'gUnder' : tone === 'watch' ? 'gNear' : 'gOver') : p >= 1 ? t('gReached') : t(tone === 'good' ? 'gOnTrack' : tone === 'watch' ? 'gBehindLittle' : 'gBehind');
          const editing = edit?.k === g.k;
          return (
            <div key={g.k} className={`xh4-goal xh4-tone-${tone}`}>
              <div className="xh4-goal-top">
                <H4To to={g.to} go={go} className="xh4-goal-l">{g.label}: <b className="bx-num">{show(g, g.v)}</b></H4To>
                <H4Word tone={tone} word={word} />
              </div>
              <div className="xh4-goal-bar" role="img" aria-label={t(g.lower ? 'gBarLower' : 'gBar', { v: show(g, g.v), tg: show(g, target), p: Math.round(p * 100) })}>
                <span className="xh4-goal-fill" style={{ inlineSize: `${Math.min(100, p * 100)}%` }} />
                {g.lower ? null : <span className="xh4-goal-pace" style={{ insetInlineStart: `${Math.min(100, pace * 100)}%` }} title={t('gPaceMark')} />}
              </div>
              <p className="xh4-goal-sub bx-small">
                <span>{t(g.lower ? 'gLimitOf' : 'gOf', { tg: show(g, target), p: Math.round(p * 100) })}</span>
                {own === null ? <span className="xh4-tag">{t('gSample')}</span> : <span className="xh4-tag xh4-tag-own">{t('gYours')}</span>}
              </p>
              {editing ? (
                <form className="xh4-goal-edit" onSubmit={(e) => { e.preventDefault(); save(); }}>
                  <label><span className="bx-small">{g.money ? t('gNewMoney') : t('gNewCount')}</span>
                    <input inputMode="numeric" maxLength={12} value={edit.v} onChange={(e) => setEdit({ k: g.k, v: e.target.value.replace(/[^\d]/g, '') })} autoFocus />
                  </label>
                  <button type="submit" className="bx-btn bx-btn-primary xh4-btn" disabled={!Number(edit.v)}>{t('save')}</button>
                  <button type="button" className="bx-btn bx-btn-ghost xh4-btn" onClick={() => setEdit(null)}>{t('cancel')}</button>
                </form>
              ) : (
                <p className="xh4-goal-acts">
                  <button type="button" className="xh4-linkbtn" onClick={() => setEdit({ k: g.k, v: String(g.money ? Math.round(target / 100) : target) })}>{t('gSet')}</button>
                  {own !== null ? <button type="button" className="xh4-linkbtn" onClick={() => setTargets({ ...targets, [g.k]: null })}>{t('gBack')}</button> : null}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="xh4-pad xh4-goals-note bx-small bx-muted">{t('gNote')}</p>
    </section>
  );

  // ---- needs: by who must act, money at stake first
  const ROLES: Role[] = ['me', 'accountant', 'store'];
  const when = (x: Need) => (x.kind === 'request' ? t('wAsked') : x.kind === 'low' ? t('wNow') : x.days < 0 ? t('wLate', { n: -x.days }) : x.days === 0 ? t('wToday') : t('wIn', { n: x.days }));
  const sorted = (list: Need[]) => [...list].sort((a, b) => (order === 'money' ? (b.amount ?? 0) - (a.amount ?? 0) || a.days - b.days : a.days - b.days || (b.amount ?? 0) - (a.amount ?? 0)));
  const needsTile = (
    <section className="bx-panel xh4-who" aria-labelledby="xh4-q-needs-h" data-part="bxhome.needs">
      <header className="bx-panel-head xh4-who-head">
        <h2 id="xh4-q-needs-h" className="bx-h2">{t('whoActs')} <span className="bx-count">{needs.length}</span></h2>
        <span className="bx-seg" role="group" aria-label={t('orderBy')}>
          <button type="button" aria-pressed={order === 'money'} onClick={() => setOrder('money')}>{t('moneyFirst')}</button>
          <button type="button" aria-pressed={order === 'soon'} onClick={() => setOrder('soon')}>{t('soonFirst')}</button>
        </span>
      </header>
      {ROLES.map((r) => {
        const list = sorted(needs.filter((n) => ROLE_OF[n.kind] === r));
        const money = list.reduce((s, n) => s + (n.amount ?? 0), 0);
        return (
          <section key={r} className={`xh4-who-g xh4-who-${r}`} aria-label={t(ROLE_WORD[r])}>
            <h3 className="xh4-who-h">
              <span className="xh4-who-av" aria-hidden="true"><Icon name={r === 'store' ? 'box' : r === 'accountant' ? 'book' : 'user'} size={14} /></span>
              <span className="xh4-who-name">{t(ROLE_WORD[r])}<small className="bx-muted">{t(ROLE_NOTE[r])}</small></span>
              <span className="xh4-who-sum bx-small">{t('things', { n: list.length })}{money ? <> · <b className="bx-num">{t('atStake', { a: whole(money) })}</b></> : null}</span>
            </h3>
            {list.length === 0 ? <p className="xh4-who-empty bx-small bx-muted">{t('nothingHere')}</p> : (
              <ul className="xh4-who-list">
                {list.map((n) => (
                  <li key={n.key} className="xh4-who-row">
                    <span className="xh4-who-ic" aria-hidden="true"><Icon name={KIND_ICON[KIND_OF[n.kind]]} size={14} /></span>
                    <span className="xh4-who-t"><H4To to={n.to} go={go}>{n.title}</H4To><small className={n.days < 0 ? 'xh4-bad' : 'bx-muted'}>{when(n)}</small></span>
                    <b className="bx-num xh4-who-amt">{n.amount ? whole(n.amount) : ''}</b>
                    <span className="xh4-who-act"><H3Act n={n} go={go} decide={decide} /></span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
      <p className="xh4-pad bx-small bx-muted">{t('rNote')}</p>
    </section>
  );

  // ---- insights: the chart you pick, kept on this computer
  const PICKS: ChartPick[] = ['profit', 'cash', 'weeks'];
  const insights = (
    <section className="bx-panel xh4-ins" aria-labelledby="xh4-q-ins-h" data-part="bxhome.insights">
      <header className="bx-panel-head xh4-ins-head">
        <h2 id="xh4-q-ins-h" className="bx-h2">{t(CHART_WORD[pick.chart])}</h2>
        <span className="bx-seg" role="group" aria-label={t('pickChart')}>
          {PICKS.map((c) => <button key={c} type="button" aria-pressed={pick.chart === c} onClick={() => setPick({ chart: c })}>{t(c === 'profit' ? 'chProfit' : c === 'cash' ? 'chCash' : 'chWeeks')}</button>)}
        </span>
      </header>
      <div className="xh4-pad">
        {pick.chart === 'cash' ? <CashChart d={d} go={go} /> : pick.chart === 'weeks' ? <WeeksChart d={d} go={go} /> : <ProfitChart d={d} go={go} />}
        <p className="bx-small bx-muted xh4-kept">{t('keptHere')}</p>
      </div>
    </section>
  );

  return <H4Frame v="q" d={d} go={go} needsN={needs.length} msg={msg} kpis={kpis} needs={needsTile} insights={insights} />;
}
