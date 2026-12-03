import { useState } from 'react';
import { type Data, onHand, PEOPLE, warehouseName } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { type ChartKey, ME, type Need, type StartKey, STARTS, useDecide, useNeeds, useStored, useLiveHome } from './common';
import { NeedAction, ReportsAndChart, urgency, useFigures, useNeedTitle, useWhen, Verdict } from './ijk';
import { HW2 } from './wordsIJK';

// K: Ben's pick A for a company with many branches (Ben, 2 Dec: "consider people with a lot of branches"; 30 Nov: "start something
// should be customizable"). A branch switch at the top (tabs, a drop-down past 5 branches); a table of the branches side by side with
// a total row, where a count that needs action is red; "needs you" split into the chosen branch's work and the whole company's money;
// the money figures stay for the whole company and say so. Start buttons the owner picks. Kept in this browser (bx.alt.home.k).

const MANY = 5;
type Layout = { branch: string; starts: StartKey[]; chart: ChartKey };
const START: Layout = { branch: 'all', starts: ['newSale', 'newPurchase', 'receive', 'askStock', 'transfer'], chart: 'salesCost' };

type Row = { id: string; name: string; n: number; v: number; vLast: number; waiting: number; ship: number; reqs: number; out: number };
function branchRows(d: Data): Row[] {
  const DAY = 86_400_000;
  const age = (iso: string) => (Date.now() - new Date(iso).getTime()) / DAY;
  return d.warehouses.map((w) => {
    const os = d.orders.filter((o) => o.warehouseId === w.id && o.status !== 'cancelled');
    const now = os.filter((o) => age(o.createdAt) < 30);
    return {
      id: w.id, name: warehouseName(d, w.id), n: now.length, v: now.reduce((s, o) => s + o.totalMinor, 0),
      vLast: os.filter((o) => age(o.createdAt) >= 30 && age(o.createdAt) < 60).reduce((s, o) => s + o.totalMinor, 0),
      waiting: os.filter((o) => o.status === 'stock_requested').length, ship: os.filter((o) => o.status === 'approved').length,
      reqs: d.reqs.filter((r) => r.warehouseId === w.id && r.status === 'submitted').length,
      out: d.items.filter((i) => onHand(d, i.id, w.id) <= 0 && onHand(d, i.id) > 0).length,
    };
  });
}
/** Which branch a need belongs to; money needs belong to the whole company (one set of books). */
const branchOf = (d: Data, n: Need) => (n.kind === 'request' ? d.reqs.find((r) => r.id === n.reqId)?.warehouseId ?? null : null);

export function PageK({ d, go, reload }: AltProps) {
  useLiveHome();
  const { t, ar } = useW(HW2);
  const tt = useT().t;
  const f = useFmt();
  const [lay, setLay] = useStored<Layout>('k', START);
  const set = (p: Partial<Layout>) => setLay({ ...lay, ...p });
  const [choosing, setChoosing] = useState(false);
  const figs = useFigures(d);
  const needs = useNeeds(d);
  const when = useWhen();
  const title = useNeedTitle();
  const { msg, decide } = useDecide(reload);
  const me = PEOPLE[ME];
  const first = (ar ? me?.nameAr : me?.name)?.split(' ')[0] ?? '';
  const branch = lay.branch === 'all' || d.warehouses.some((w) => w.id === lay.branch) ? lay.branch : 'all';
  const rows = branchRows(d);
  const sum = (k: keyof Omit<Row, 'id' | 'name'>) => rows.reduce((s, r) => s + r[k], 0);
  const pct = (v: number, l: number) => (l ? Math.round(((v - l) / l) * 100) : null);
  const here = needs.filter((n) => branchOf(d, n) !== null && (branch === 'all' || branchOf(d, n) === branch)).sort((a, b) => urgency(a) - urgency(b));
  const company = needs.filter((n) => branchOf(d, n) === null).sort((a, b) => urgency(a) - urgency(b));
  const branchName = branch === 'all' ? t('allBranches') : warehouseName(d, branch);

  const needList = (list: Need[]) => (list.length === 0 ? <p className="bx-muted bx-small">{t('nothingNeeds')}</p> : (
    <ul className="xh-k-needs">
      {list.map((n) => (
        <li key={n.key} className={n.days < 0 || n.kind === 'low' ? 'xh-k-bad' : n.kind === 'request' ? 'xh-k-act' : undefined}>
          <span className="xh-k-needtext"><a href={n.to} onClick={(e) => { e.preventDefault(); go(n.to); }}>{title(n)}</a><small className="bx-muted">{[n.kind === 'request' ? n.meta : '', when(n), n.amount ? whole(n.amount) : n.kind === 'low' ? n.meta : ''].filter(Boolean).join(' · ')}</small></span>
          <NeedAction n={n} go={go} decide={decide} />
        </li>
      ))}
    </ul>
  ));
  const cnt = (n: number, bad?: boolean) => <td className={`bx-num${bad && n ? ' xh-k-cbad' : n === 0 ? ' xh-k-czero' : ''}`}>{n}</td>;

  return (
    <div className="bx-page xh2 xh-k">
      <header className="bx-rc-head" data-part="bxhome.head">
        <div><h1 className="bx-h1">{tt('hello', { name: first })}</h1><p className="bx-lead">{needs.length === 0 ? tt('needsNone') : needs.length === 1 ? tt('needsOne') : tt('needsCount', { n: needs.length })}</p></div>
        <span className="bx-muted bx-small">{f.date(new Date().toISOString())}</span>
      </header>
      <div className="xh-k-switch" role="group" aria-label={t('pickBranch')}>
        {d.warehouses.length > MANY ? (
          <label className="xh2-select"><span className="bx-small bx-muted">{t('pickBranch')}</span>
            <select value={branch} onChange={(e) => set({ branch: e.target.value })}>
              <option value="all">{t('allBranches')}</option>
              {d.warehouses.map((w) => <option key={w.id} value={w.id}>{warehouseName(d, w.id)}</option>)}
            </select>
          </label>
        ) : ['all', ...d.warehouses.map((w) => w.id)].map((id) => (
          <button key={id} type="button" className="xh-k-tab" aria-pressed={branch === id} onClick={() => set({ branch: id })}>{id === 'all' ? t('allBranches') : warehouseName(d, id)}</button>
        ))}
      </div>

      <section className="xh-k-start" aria-labelledby="xh-k-start-h" data-part="bxhome.actions">
        <h2 id="xh-k-start-h" className="bx-h3">{t('startSomething')}</h2>
        {choosing ? (
          <fieldset className="xh-k-pick"><legend className="bx-small">{t('pickStarts')}</legend>
            {STARTS.map((s) => <label key={s.k} className="xh-k-check"><input type="checkbox" checked={lay.starts.includes(s.k)} onChange={(e) => set({ starts: e.target.checked ? [...lay.starts, s.k] : lay.starts.filter((x) => x !== s.k) })} />{t(s.k)}</label>)}
          </fieldset>
        ) : (
          <div className="xh-k-pills">
            {STARTS.filter((s) => lay.starts.includes(s.k)).map((s, i) => <button key={s.k} type="button" className={`xh2-start${i === 0 ? ' xh2-start-main' : ''}`} onClick={() => go(s.to)}><Icon name="plus" size={14} />{t(s.k)}</button>)}
            {lay.starts.length ? null : <span className="bx-muted bx-small">{t('noStarts')}</span>}
          </div>
        )}
        <button type="button" className="bx-btn bx-btn-ghost xh-k-choose" aria-expanded={choosing} onClick={() => setChoosing(!choosing)}>{choosing ? t('done') : t('choose')}</button>
      </section>
      {msg ? <p className={msg.ok ? 'bx-note bx-note-ok' : 'bx-note bx-note-bad'} role="status">{msg.text}</p> : null}

      <section className="xh-k-branches" aria-labelledby="xh-k-br-h" data-part="bxhome.cues">
        <h2 id="xh-k-br-h" className="bx-h2">{t('branchTable')}</h2>
        <p className="bx-small bx-muted">{t('branchTableNote')}</p>
        <div className="xh-k-scroll">
          <table className="bx-table xh-k-table">
            <thead><tr><th scope="col">{t('branch')}</th>{([['hOrders', 'ordersMonth'], ['hValue', 'orderValue'], ['hVs', 'vsLast'], ['hWaiting', 'waiting'], ['hShip', 'toShip'], ['hApprove', 'toApprove'], ['hOut', 'outHere']] as const).map(([h, full]) => <th key={h} scope="col" className="bx-num" title={t(full)}>{t(h)}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => {
                const p = pct(r.v, r.vLast);
                return (
                  <tr key={r.id} className={branch === r.id ? 'xh-k-sel' : undefined} onClick={() => set({ branch: branch === r.id ? 'all' : r.id })}>
                    <th scope="row"><button type="button" className="xh-k-rowbtn" aria-pressed={branch === r.id}>{r.name}</button></th>
                    <td className="bx-num">{r.n}</td><td className="bx-num">{whole(r.v)}</td>
                    <td className={`bx-num${p !== null && p < 0 ? ' bx-bad' : p !== null && p > 0 ? ' bx-good' : ''}`}>{p === null ? '—' : `${p > 0 ? '▲' : p < 0 ? '▼' : ''} ${Math.abs(p)}%`}</td>
                    {cnt(r.waiting, true)}{cnt(r.ship)}{cnt(r.reqs, true)}{cnt(r.out, true)}
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr><th scope="row">{t('total')}</th><td className="bx-num">{sum('n')}</td><td className="bx-num">{whole(sum('v'))}</td><td className="bx-num">{(() => { const p = pct(sum('v'), sum('vLast')); return p === null ? '—' : `${p > 0 ? '▲' : p < 0 ? '▼' : ''} ${Math.abs(p)}%`; })()}</td><td className="bx-num">{sum('waiting')}</td><td className="bx-num">{sum('ship')}</td><td className="bx-num">{sum('reqs')}</td><td className="bx-num">{sum('out')}</td></tr></tfoot>
          </table>
        </div>
      </section>

      <div className="xh-k-grid">
        <section className="xh-k-col" aria-labelledby="xh-k-here-h" data-part="bxhome.needs">
          <h2 id="xh-k-here-h" className="bx-h2">{branch === 'all' ? t('needsBranches') : t('needsAt', { b: branchName })} <span className="bx-count">{here.length}</span></h2>
          {needList(here)}
        </section>
        <section className="xh-k-col" aria-labelledby="xh-k-co-h">
          <h2 id="xh-k-co-h" className="bx-h2">{t('companyWide')} <span className="bx-count">{company.length}</span></h2>
          <p className="bx-small bx-muted">{t('wholeCompany')}</p>
          <div className="xh-k-figs" data-part="bxhome.kpis">
            {figs.map((x) => (
              <a key={x.k} href={x.to} className={`xh-k-fig xh-k-fig-${x.tone}`} onClick={(e) => { e.preventDefault(); go(x.to); }}>
                <span className="bx-kpi-label">{x.label}</span><b className="bx-num">{x.value}</b><span className="xh-k-figsay"><Verdict tone={x.tone} quiet />{x.say}</span>
              </a>
            ))}
          </div>
          {needList(company)}
        </section>
      </div>

      <section className="xh-k-ins" aria-label={tt('insights')} data-part="bxhome.insights">
        <ReportsAndChart d={d} go={go} chart={lay.chart} onChart={(c) => set({ chart: c })} tiles={4} height={140} />
      </section>
    </div>
  );
}
