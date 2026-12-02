import { useState } from 'react';
import { itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, gateOf, itemName, person, RQ, wh } from './common';
import { allReqs, reasonOf, type XReq } from './facts';
import { Ic, ReqActs, RQ_RANK, SCrumbs, shortLines, SLink, SNote, unitsOf, useAct, useS } from './s2rshared';

// Stock requests H (2 Dec 2026, round 2): Ben's pick D pushed further. D had a tall card for the waiting request above the table (Ben:
// "pill for request too tall") and sorted only by date. H has no card at all: one compact table, every column sorts (newest first by
// default), and the rows that need someone stand out with a thick edge, a word and the decision buttons inline in the row.

type K = 'number' | 'reason' | 'by' | 'wh' | 'units' | 'date' | 'status';
type F = 'all' | 'needs' | 'submitted' | 'approved' | 'issued' | 'closed';
const TEST: Record<F, (r: XReq) => boolean> = {
  all: () => true,
  needs: (r) => !r.past && (r.status === 'submitted' || r.status === 'approved'),
  submitted: (r) => r.status === 'submitted',
  approved: (r) => r.status === 'approved',
  issued: (r) => r.status === 'issued',
  closed: (r) => r.status === 'rejected' || r.status === 'cancelled',
};
const FL: F[] = ['all', 'needs', 'submitted', 'approved', 'issued', 'closed'];

export function RequestsH({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const { msg, run, busy } = useAct(reload);
  const [flt, setFlt] = useState<F>('all');
  const [q, setQ] = useState('');
  const { s, by, press } = useSort<K>('date');
  const all = allReqs(d);
  const needDecide = all.filter((r) => gateOf(r) === 'decide').length;
  const needIssue = all.filter((r) => !r.past && r.status === 'approved').length;
  const qq = q.trim().toLowerCase();
  const shown = all.filter(TEST[flt]).filter((r) => !qq || `${r.number} ${reasonOf(r, ar)} ${person(r.requesterId, ar, r.requesterName)} ${wh(d, r.warehouseId)} ${r.lines.map((l) => itemName(d, l.itemId, ar)).join(' ')}`.toLowerCase().includes(qq));
  const rows = by(shown, (r, k) => (k === 'number' ? r.number : k === 'reason' ? reasonOf(r, ar) : k === 'by' ? person(r.requesterId, ar, r.requesterName) : k === 'wh' ? wh(d, r.warehouseId) : k === 'units' ? unitsOf(r.lines) : k === 'status' ? RQ_RANK[r.status] ?? 9 : r.createdAt));
  const fLabel: Record<F, string> = { all: t('fAll'), needs: t('fNeeds'), submitted: t('fWaiting'), approved: t('fToIssue'), issued: t('fIssued'), closed: t('fClosed') };

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('reqsTitle') }]} />
      <header className="xs2r-head" data-part="bxrequests.title">
        <div>
          <h1 className="bx-h1">{t('reqsTitle')}</h1>
          <p className="xs2r-sub">
            {needDecide ? <button type="button" className="xs2r-pop" onClick={() => setFlt('submitted')}><Ic name="alert" />{t('toDecideN', { n: needDecide })}</button> : <span className="bx-muted">{t('noneToDecide')}</span>}
            {needIssue ? <button type="button" className="xs2r-pop xs2r-pop-ink" onClick={() => setFlt('approved')}><Ic name="truck" />{t('toIssueN', { n: needIssue })}</button> : null}
          </p>
        </div>
        <div className="xs2r-acts" data-part="bxrequests.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('askStock')}</button>
        </div>
      </header>
      <SNote msg={msg} />
      <div className="xs2r-bar" data-part="bxrequests.filters">
        <div className="xs2r-chips" role="group" aria-label={t('show')}>
          {FL.map((k) => <button key={k} type="button" className="xs2r-chip" aria-pressed={flt === k} onClick={() => setFlt(k)}>{fLabel[k]}: {all.filter(TEST[k]).length}</button>)}
        </div>
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={40} onChange={(e) => setQ(e.target.value)} placeholder={t('findReq')} aria-label={t('findReq')} /></label>
      </div>
      <section className="bx-panel xs2r-tablewrap" data-part="bxrequests.table">
        <table className="bx-table xs2r-table">
          <thead><tr>
            <SortTh col="number" s={s} press={press} label={t('colNo')} text />
            <SortTh col="reason" s={s} press={press} label={t('reason')} text />
            <SortTh col="by" s={s} press={press} label={t('askedBy')} text />
            <SortTh col="wh" s={s} press={press} label={t('colWh')} text />
            <SortTh col="units" s={s} press={press} label={t('colWhat')} num />
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="status" s={s} press={press} label={t('status')} text />
            <th scope="col"><span className="bx-sr">{t('action')}</span></th>
          </tr></thead>
          <tbody>{rows.map((r) => {
            const g = gateOf(r);
            const needs = g === 'decide' || (!r.past && r.status === 'approved');
            const short = shortLines(d, r);
            const first = r.lines[0];
            return (
              <tr key={r.id} className={needs ? 'xs2r-needs' : r.past ? 'xs2r-past' : undefined}>
                <td><SLink to={`/bx/stock/requests/${r.id}`} go={go} className="xs2r-strong">{r.number}</SLink>{needs ? <div className="xs2r-needword">{t(g === 'decide' ? 'needsYou' : 'needsIssue')}</div> : null}</td>
                <td><div className="xs2r-clip" title={reasonOf(r, ar)}>{reasonOf(r, ar)}</div></td>
                <td className="xs2r-nowrap">{person(r.requesterId, ar, r.requesterName)}</td>
                <td className="xs2r-nowrap bx-muted">{wh(d, r.warehouseId)}</td>
                <td className="bx-num">
                  <div className="xs2r-nowrap">{first ? <><b>{first.qty}</b> {itemOf(d, first.itemId)?.uom} {itemName(d, first.itemId, ar)}</> : '—'}{r.lines.length > 1 ? <span className="bx-muted"> {t('moreN', { n: r.lines.length - 1 })}</span> : null}</div>
                  {short.length ? <div className="xs2r-small bx-bad">✕ {t('shortN', { n: short.length })}</div> : r.status === 'submitted' && first ? <div className="xs2r-small bx-muted">{t('onHandN', { n: onHand(d, first.itemId, r.warehouseId) })}</div> : null}
                </td>
                <td className="xs2r-nowrap">{f.date(r.createdAt)}</td>
                <td className="xs2r-nowrap"><Badge map={RQ} s={r.status} /></td>
                <td className="xs2r-nowrap"><ReqActs r={r} run={run} busy={busy} compact /></td>
              </tr>
            );
          })}</tbody>
        </table>
        {rows.length ? null : <p className="bx-muted xs2r-pad">{t('nothingHere')}</p>}
      </section>
      <p className="bx-small bx-muted">{t('showingN', { n: rows.length, all: all.length })} {t('historyNote')}</p>
    </div>
  );
}
