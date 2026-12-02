import { useState } from 'react';
import { itemOf } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, gateOf, itemName, person, RQ, wh } from './common';
import { allReqs, reasonOf, type XReq } from './facts';
import { REASON_GROUPS, type ReasonGroup, reasonGroup, ReqActs, RQ_RANK, SCrumbs, SLink, SNote, unitsOf, useAct, useS, valueOf, within } from './s2rshared';

// Stock requests J (2 Dec 2026, round 2): by branch and by reason. Built for a company with many branches: one row per warehouse
// (what waits there, what is ready to issue, what left in the last 30 days), a total row, then why stock left (reason groups, said in
// words), then the requests of the chosen branch and reason, sortable, with the decision inline.

type BK = 'wh' | 'wait' | 'issue' | 'out30' | 'units30' | 'value30';
type K = 'number' | 'reason' | 'by' | 'units' | 'date' | 'status';
const WINDOW = 30;

export function RequestsJ({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const { msg, run, busy } = useAct(reload);
  const [branch, setBranch] = useState('');
  const [group, setGroup] = useState<ReasonGroup | ''>('');
  const bs = useSort<BK>('wait');
  const rs = useSort<K>('date');
  const all = allReqs(d);
  const out30 = (r: XReq) => r.status === 'issued' && within(r.createdAt, WINDOW);
  const stat = (w: string) => {
    const mine = all.filter((r) => r.warehouseId === w);
    const gone = mine.filter(out30);
    return { wait: mine.filter((r) => !r.past && r.status === 'submitted').length, issue: mine.filter((r) => !r.past && r.status === 'approved').length, out30: gone.length, units30: gone.reduce((n, r) => n + unitsOf(r.lines), 0), value30: gone.reduce((n, r) => n + valueOf(r.lines), 0) };
  };
  const whRows = bs.by(d.warehouses.map((w) => ({ w, ...stat(w.id) })), (x, k) => (k === 'wh' ? wh(d, x.w.id) : x[k]));
  const tot = whRows.reduce((a, x) => ({ wait: a.wait + x.wait, issue: a.issue + x.issue, out30: a.out30 + x.out30, units30: a.units30 + x.units30, value30: a.value30 + x.value30 }), { wait: 0, issue: 0, out30: 0, units30: 0, value30: 0 });

  // Reasons: requests that were not turned down, in the chosen branch, over the last 30 days (like with like).
  const inScope = all.filter((r) => !branch || r.warehouseId === branch);
  const recent = inScope.filter((r) => within(r.createdAt, WINDOW) && r.status !== 'rejected' && r.status !== 'cancelled');
  const byGroup = REASON_GROUPS.map((g) => { const rs2 = recent.filter((r) => reasonGroup(r.reason) === g); return { g, n: rs2.length, units: rs2.reduce((n, r) => n + unitsOf(r.lines), 0) }; }).filter((x) => x.n > 0).sort((a, b) => b.units - a.units);
  const allUnits = byGroup.reduce((n, x) => n + x.units, 0);
  const top = byGroup[0];
  const where = branch ? wh(d, branch) : t('allBranches');

  const list = inScope.filter((r) => !group || reasonGroup(r.reason) === group);
  const rows = rs.by(list, (r, k) => (k === 'number' ? r.number : k === 'reason' ? reasonOf(r, ar) : k === 'by' ? person(r.requesterId, ar, r.requesterName) : k === 'units' ? unitsOf(r.lines) : k === 'status' ? RQ_RANK[r.status] ?? 9 : r.createdAt));
  const many = d.warehouses.length > 5;

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('reqsTitle') }]} />
      <header className="xs2r-head" data-part="bxrequests.title">
        <div>
          <p className="bx-kicker">{t('byBranchReason')}</p>
          <h1 className="bx-h1">{t('reqsTitle')}</h1>
        </div>
        <div className="xs2r-acts" data-part="bxrequests.actions">
          {many ? (
            <label className="xs2r-pick"><span>{t('branch')}</span><select value={branch} onChange={(e) => setBranch(e.target.value)}><option value="">{t('allBranches')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{wh(d, w.id)}</option>)}</select></label>
          ) : (
            <div className="xs2r-chips" role="group" aria-label={t('branch')}>
              <button type="button" className="xs2r-chip" aria-pressed={!branch} onClick={() => setBranch('')}>{t('allBranches')}</button>
              {d.warehouses.map((w) => <button key={w.id} type="button" className="xs2r-chip" aria-pressed={branch === w.id} onClick={() => setBranch(w.id)}>{wh(d, w.id)}</button>)}
            </div>
          )}
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('askStock')}</button>
        </div>
      </header>
      <SNote msg={msg} />
      <section className="bx-panel xs2r-tablewrap" data-part="bxrequests.band">
        <h2 className="bx-h3 xs2r-pad">{t('perBranch')}</h2>
        <table className="bx-table xs2r-table">
          <thead><tr>
            <SortTh col="wh" s={bs.s} press={bs.press} label={t('branch')} text />
            <SortTh col="wait" s={bs.s} press={bs.press} label={t('colWait')} num />
            <SortTh col="issue" s={bs.s} press={bs.press} label={t('colToIssue')} num />
            <SortTh col="out30" s={bs.s} press={bs.press} label={t('colOut30')} num />
            <SortTh col="units30" s={bs.s} press={bs.press} label={t('colUnits30')} num />
            <SortTh col="value30" s={bs.s} press={bs.press} label={t('colValue30')} num />
          </tr></thead>
          <tbody>{whRows.map((x) => (
            <tr key={x.w.id} className={branch === x.w.id ? 'xs2r-sel' : x.wait ? 'xs2r-needs' : undefined}>
              <td><button type="button" className="xs2r-linkbtn" aria-pressed={branch === x.w.id} onClick={() => setBranch(branch === x.w.id ? '' : x.w.id)}>{wh(d, x.w.id)}</button></td>
              <td className="bx-num">{x.wait ? <b className="xs2r-warnword">{x.wait} · {t('needsYouShort')}</b> : 0}</td>
              <td className="bx-num">{x.issue}</td>
              <td className="bx-num">{x.out30}</td>
              <td className="bx-num">{x.units30}</td>
              <td className="bx-num xs2r-nowrap">{whole(x.value30)}</td>
            </tr>
          ))}</tbody>
          <tfoot><tr className="xs2r-total"><th scope="row">{t('total')}</th><td className="bx-num">{tot.wait}</td><td className="bx-num">{tot.issue}</td><td className="bx-num">{tot.out30}</td><td className="bx-num">{tot.units30}</td><td className="bx-num xs2r-nowrap">{whole(tot.value30)}</td></tr></tfoot>
        </table>
        <p className="bx-small bx-muted xs2r-pad">{t('branchNote')}</p>
      </section>

      <section className="bx-panel xs2r-pad" data-part="bxrequests.views">
        <h2 className="bx-h3">{t('whyLeft', { where })}</h2>
        <p className="xs2r-say">{top && allUnits ? t('reasonSay', { what: t(top.g), pct: Math.round((top.units / allUnits) * 100), units: top.units, all: allUnits }) : t('noRecent')}</p>
        <ul className="xs2r-bars">{byGroup.map((x) => (
          <li key={x.g}>
            <button type="button" className="xs2r-barbtn" aria-pressed={group === x.g} onClick={() => setGroup(group === x.g ? '' : x.g)}>
              <span className="xs2r-barlabel">{t(x.g)}</span>
              <span className="xs2r-track" aria-hidden="true"><span className="xs2r-fill" style={{ inlineSize: `${allUnits ? Math.max(2, Math.round((x.units / allUnits) * 100)) : 0}%` }} /></span>
              <span className="bx-num xs2r-nowrap">{t('unitsReqs', { units: x.units, n: x.n })}</span>
            </button>
          </li>
        ))}</ul>
        {group ? <button type="button" className="bx-link" onClick={() => setGroup('')}>{t('clearReason')}</button> : <p className="bx-small bx-muted">{t('pickReason')}</p>}
      </section>

      <section className="bx-panel xs2r-tablewrap" data-part="bxrequests.table">
        <h2 className="bx-h3 xs2r-pad">{t('reqsIn', { where })}{group ? ` · ${t(group)}` : ''}: {rows.length}</h2>
        <table className="bx-table xs2r-table">
          <thead><tr>
            <SortTh col="number" s={rs.s} press={rs.press} label={t('colNo')} text />
            <SortTh col="reason" s={rs.s} press={rs.press} label={t('reason')} text />
            <SortTh col="by" s={rs.s} press={rs.press} label={t('askedBy')} text />
            <SortTh col="units" s={rs.s} press={rs.press} label={t('units')} num />
            <SortTh col="date" s={rs.s} press={rs.press} label={t('date')} />
            <SortTh col="status" s={rs.s} press={rs.press} label={t('status')} text />
            <th scope="col"><span className="bx-sr">{t('action')}</span></th>
          </tr></thead>
          <tbody>{rows.map((r) => {
            const needs = gateOf(r) === 'decide' || (!r.past && r.status === 'approved');
            return (
              <tr key={r.id} className={needs ? 'xs2r-needs' : r.past ? 'xs2r-past' : undefined}>
                <td><SLink to={`/bx/stock/requests/${r.id}`} go={go} className="xs2r-strong">{r.number}</SLink>{branch ? null : <div className="xs2r-small bx-muted xs2r-nowrap">{wh(d, r.warehouseId)}</div>}</td>
                <td><div className="xs2r-clip" title={reasonOf(r, ar)}>{reasonOf(r, ar)}</div><div className="xs2r-small bx-muted">{t(reasonGroup(r.reason))}</div></td>
                <td className="xs2r-nowrap">{person(r.requesterId, ar, r.requesterName)}</td>
                <td className="bx-num" title={r.lines.map((l) => `${l.qty} ${itemOf(d, l.itemId)?.uom ?? ''} ${itemName(d, l.itemId, ar)}`).join(', ')}>{unitsOf(r.lines)}</td>
                <td className="xs2r-nowrap">{f.date(r.createdAt)}</td>
                <td className="xs2r-nowrap"><Badge map={RQ} s={r.status} /></td>
                <td className="xs2r-nowrap"><ReqActs r={r} run={run} busy={busy} compact /></td>
              </tr>
            );
          })}</tbody>
        </table>
        {rows.length ? null : <p className="bx-muted xs2r-pad">{t('nothingHere')}</p>}
      </section>
      <p className="bx-small bx-muted">{t('historyNote')}</p>
    </div>
  );
}
