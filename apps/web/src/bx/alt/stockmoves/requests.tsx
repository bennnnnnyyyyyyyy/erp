import { useState } from 'react';
import { COST, type Data, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { allReqs, reasonOf, type XReq } from './facts';
import { Badge, call, daysAgo, gateOf, GateLine, itemName, ME, Note, person, RQ, sumQty, uom, useRun, useX, wh, type WKey } from './common';

// Stock requests list, three new versions (2 Dec 2026). E: an approval inbox with bulk decisions (after SAP Fiori "My Inbox" and
// NetSuite's approval queue). F: a saved search with column filters and a summary row (after NetSuite saved searches). G: a warehouse
// workspace with count tiles, tabbed lists and a pick list for what is approved (after Dynamics 365's warehouse workspaces and Odoo's
// batch picking). Behaviour only; nothing copied.

const valueOf = (r: XReq) => r.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0);
const short = (d: Data, r: XReq, ar: boolean) => r.lines.map((l) => `${l.qty} × ${itemName(d, l.itemId, ar)}`).join(ar ? '، ' : ', ');

// ---------------------------------------------------------------------------------------------------------------------------------
// E: approval inbox

type InboxTab = 'decide' | 'issue' | 'mine' | 'all';
export function RequestsInbox({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allReqs(d);
  const [tab, setTab] = useState<InboxTab>('decide');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState<string[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const [bulkNote, setBulkNote] = useState('');
  const { msg, run, runMany, busy } = useRun(reload);
  const tabs: { k: InboxTab; label: WKey; test: (r: XReq) => boolean }[] = [
    { k: 'decide', label: 'tabToDecide', test: (r) => !r.past && r.status === 'submitted' },
    { k: 'issue', label: 'tabToIssue', test: (r) => r.status === 'approved' },
    { k: 'mine', label: 'tabMine', test: (r) => r.requesterId === ME },
    { k: 'all', label: 'tabAll', test: () => true },
  ];
  const cur = tabs.find((x) => x.k === tab)!;
  const rows = all.filter(cur.test).filter((r) => !q || `${r.number} ${reasonOf(r, ar)} ${person(r.requesterId, ar, r.requesterName)}`.toLowerCase().includes(q.toLowerCase()));
  const picked = rows.find((r) => r.id === focus) ?? rows[0] ?? null;
  const pickable = (r: XReq) => (tab === 'issue' ? !r.past && r.status === 'approved' : gateOf(r) === 'decide');
  const chosen = rows.filter((r) => sel.includes(r.id) && pickable(r));
  const toggle = (id: string) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const allOn = rows.some(pickable) && rows.filter(pickable).every((r) => sel.includes(r.id));
  const bulk = (a: 'approve' | 'reject' | 'issue') => void runMany(chosen.map((r) => ({ n: r.number, fn: () => (a === 'issue' ? call.issue(r.id) : call.decideReq(r.id, a, bulkNote)) }))).then(() => { setSel([]); setBulkNote(''); });

  return (
    <div className="bx-page bx-wide xm-page">
      <header className="xm-head" data-part="bxrequests.title">
        <div><p className="bx-kicker">{t('stock')}</p><h1 className="bx-h1">{t('reqsTitle')}</h1><p className="bx-muted">{t('inboxLead')}</p></div>
        <div className="xm-acts" data-part="bxrequests.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('newRequest')}</button>
        </div>
      </header>
      <Note msg={msg} />
      <div className="xm-tabs" role="tablist" data-part="bxrequests.views">
        {tabs.map((x) => (
          <button key={x.k} type="button" role="tab" aria-selected={tab === x.k} onClick={() => { setTab(x.k); setSel([]); setFocus(null); }}>
            {t(x.label)} <span className="xm-n">{all.filter(x.test).length}</span>
          </button>
        ))}
      </div>
      <div className="xm-inbox">
        <section className="xm-inbox-list bx-panel" data-part="bxrequests.table" aria-label={t(cur.label)}>
          <div className="xm-inbox-tools" data-part="bxrequests.filters">
            {rows.some(pickable) ? <label className="xm-check"><input type="checkbox" checked={allOn} onChange={() => setSel(allOn ? [] : rows.filter(pickable).map((r) => r.id))} />{t('selectAll')}</label> : null}
            <label className="xm-find"><Icon name="search" size={14} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('findReq')} aria-label={t('findReq')} /></label>
          </div>
          {chosen.length ? (
            <div className="xm-bulk" role="group" aria-label={t('bulkTitle', { n: chosen.length })}>
              <b>{t('bulkTitle', { n: chosen.length })}</b>
              {tab === 'issue' ? (
                <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => bulk('issue')}><Icon name="truck" size={16} />{t('issueN', { n: chosen.length })}</button>
              ) : (
                <>
                  <input className="xm-input" value={bulkNote} onChange={(e) => setBulkNote(e.target.value)} placeholder={t('commentAll')} aria-label={t('commentAll')} />
                  <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => bulk('approve')}><Icon name="check" size={16} />{t('approveN', { n: chosen.length })}</button>
                  <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => bulk('reject')}><Icon name="x" size={16} />{t('rejectN', { n: chosen.length })}</button>
                </>
              )}
            </div>
          ) : null}
          {rows.length ? (
            <ul className="xm-inbox-rows">{rows.map((r) => {
              const g = gateOf(r);
              return (
                <li key={r.id} className={picked?.id === r.id ? 'on' : undefined}>
                  {pickable(r) ? <input type="checkbox" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} aria-label={t('selectOne', { n: r.number })} /> : <span className="xm-nocheck" title={g === 'own' ? t('ownReq') : undefined}>{g === 'own' ? t('yours') : ''}</span>}
                  <button type="button" className="xm-inbox-row" aria-pressed={picked?.id === r.id} onClick={() => setFocus(r.id)}>
                    <span className="xm-row-top"><b>{r.number}</b><Badge map={RQ} s={r.status} /></span>
                    <span className="xm-row-mid">{person(r.requesterId, ar, r.requesterName)} · {wh(d, r.warehouseId)}</span>
                    <span className="bx-muted bx-small">{short(d, r, ar)}</span>
                    <span className="bx-muted bx-small">{t('daysOld', { n: daysAgo(r.createdAt) })}</span>
                  </button>
                </li>
              );
            })}</ul>
          ) : <p className="xm-empty">{t(tab === 'decide' ? 'inboxEmpty' : 'nothingHere')}</p>}
        </section>
        <section className="xm-inbox-detail bx-panel" data-part="bxrequests.side" aria-live="polite">
          {picked ? (
            <>
              <header className="xm-detail-head">
                <div><h2 className="bx-h2">{picked.number}</h2><p className="bx-muted">{t('askedByOn', { who: person(picked.requesterId, ar, picked.requesterName), date: f.date(picked.createdAt) })}</p></div>
                <Badge map={RQ} s={picked.status} />
              </header>
              <dl className="xm-facts">
                <div className="xm-fact"><dt>{t('warehouse')}</dt><dd>{wh(d, picked.warehouseId)}</dd></div>
                <div className="xm-fact"><dt>{t('reason')}</dt><dd>{reasonOf(picked, ar)}</dd></div>
                <div className="xm-fact"><dt>{t('valueAtCost')}</dt><dd className="bx-num">{whole(valueOf(picked))}</dd></div>
              </dl>
              <div className="bx-tablewrap">
                <table className="bx-table">
                  <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('asked')}</th><th scope="col" className="bx-num">{t('onHandHere')}</th><th scope="col">{t('stockCheck')}</th></tr></thead>
                  <tbody>{picked.lines.map((l, i) => {
                    const have = onHand(d, l.itemId, picked.warehouseId);
                    return <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty} {uom(d, l.itemId)}</td><td className="bx-num">{have}</td><td>{have >= l.qty ? <span className="bx-good">✓ {t('enough')}</span> : <span className="bx-bad">✕ {t('shortBy', { n: l.qty - have })}</span>}</td></tr>;
                  })}</tbody>
                </table>
              </div>
              <div className="xm-decide">
                <GateLine gate={gateOf(picked)} who={person(picked.requesterId, ar, picked.requesterName)} kind="req" />
                {gateOf(picked) === 'decide' ? (
                  <>
                    <label className="xm-label" htmlFor="xm-e-comment">{t('commentOpt')}</label>
                    <textarea id="xm-e-comment" className="xm-input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
                    <div className="xm-acts">
                      <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideReq(picked.id, 'approve', comment), t('approvedMsg', { n: picked.number })).then(() => setComment(''))}><Icon name="check" size={16} />{t('approve')}</button>
                      <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideReq(picked.id, 'reject', comment), t('rejectedMsg', { n: picked.number })).then(() => setComment(''))}><Icon name="x" size={16} />{t('reject')}</button>
                    </div>
                  </>
                ) : !picked.past && picked.status === 'approved' ? (
                  <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void run(() => call.issue(picked.id), t('issuedMsg', { n: picked.number }))}><Icon name="truck" size={16} />{t('issueGoods')}</button>
                ) : null}
                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/stock/requests/${picked.id}`)}>{t('openFull')}</button>
              </div>
            </>
          ) : <p className="xm-empty">{t('pickOne')}</p>}
        </section>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: saved search with a summary row

type View = 'open' | 'mine' | 'issued30' | 'all';
type SortK = 'number' | 'date' | 'units' | 'value' | 'age';
type GroupK = 'status' | 'warehouseId' | 'requesterId';
export function RequestsSearch({ d, go }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allReqs(d);
  const [view, setView] = useState<View>('open');
  const [status, setStatus] = useState('');
  const [where, setWhere] = useState('');
  const [byWho, setByWho] = useState('');
  const [sort, setSort] = useState<{ k: SortK; up: boolean }>({ k: 'date', up: false });
  const [group, setGroup] = useState<GroupK>('status');
  const views: { k: View; label: WKey; test: (r: XReq) => boolean }[] = [
    { k: 'open', label: 'vOpen', test: (r) => r.status === 'submitted' || r.status === 'approved' },
    { k: 'mine', label: 'vMine', test: (r) => r.requesterId === ME },
    { k: 'issued30', label: 'vIssued30', test: (r) => r.status === 'issued' && daysAgo(r.createdAt) <= 30 },
    { k: 'all', label: 'vAll', test: () => true },
  ];
  const key = (r: XReq): number | string => (sort.k === 'number' ? r.number : sort.k === 'date' ? r.createdAt : sort.k === 'units' ? sumQty(r.lines) : sort.k === 'value' ? valueOf(r) : daysAgo(r.createdAt));
  const rows = all.filter(views.find((v) => v.k === view)!.test).filter((r) => (!status || r.status === status) && (!where || r.warehouseId === where) && (!byWho || r.requesterId === byWho))
      .sort((a, b) => { const x = key(a), y = key(b); const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y)); return sort.up ? c : -c; });
  const groupLabel = (g: GroupK, v: string) => (g === 'status' ? t(RQ[v]?.[0] ?? 'sCancelled') : g === 'warehouseId' ? wh(d, v) : person(v, ar));
  const groups = [...new Set(rows.map((r) => r[group]))].map((v) => { const rs = rows.filter((r) => r[group] === v); return { v, n: rs.length, units: rs.reduce((s, r) => s + sumQty(r.lines), 0), value: rs.reduce((s, r) => s + valueOf(r), 0) }; }).sort((a, b) => b.value - a.value);
  const tot = { units: rows.reduce((s, r) => s + sumQty(r.lines), 0), value: rows.reduce((s, r) => s + valueOf(r), 0), age: rows.length ? Math.round(rows.reduce((s, r) => s + daysAgo(r.createdAt), 0) / rows.length) : 0 };
  const th = (k: SortK, label: WKey, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xm-sort" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : false })}>{t(label)}{sort.k === k ? (sort.up ? ' ▲' : ' ▼') : ''}</button>
    </th>
  );
  const csv = () => {
    const head = [t('number'), t('date'), t('askedBy'), t('warehouse'), t('reason'), t('units'), t('valueAtCost'), t('status')];
    const body = rows.map((r) => [r.number, r.createdAt.slice(0, 10), person(r.requesterId, ar, r.requesterName), wh(d, r.warehouseId), reasonOf(r, ar), sumQty(r.lines), (valueOf(r) / 100).toFixed(2), t(RQ[r.status]?.[0] ?? 'sCancelled')]);
    const text = [head, ...body].map((x) => x.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`﻿${text}`], { type: 'text/csv' }));
    a.download = 'stock-requests.csv';
    a.click();
  };
  const people = [...new Set(all.map((r) => r.requesterId))];
  return (
    <div className="bx-page bx-wide xm-page">
      <header className="xm-head" data-part="bxrequests.title">
        <div><p className="bx-kicker">{t('savedSearch')}</p><h1 className="bx-h1">{t('reqsTitle')}</h1></div>
        <div className="xm-acts" data-part="bxrequests.actions">
          <button type="button" className="bx-btn" onClick={csv}><Icon name="download" size={16} />{t('downloadCsv')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('newRequest')}</button>
        </div>
      </header>
      <div className="bx-seg xm-views" role="group" aria-label={t('savedSearch')} data-part="bxrequests.views">
        {views.map((v) => <button key={v.k} type="button" aria-pressed={view === v.k} onClick={() => setView(v.k)}>{t(v.label)} ({all.filter(v.test).length})</button>)}
      </div>
      <div className="xm-filterrow" data-part="bxrequests.filters">
        <label>{t('status')}<select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">{t('any')}</option>{Object.keys(RQ).map((s) => <option key={s} value={s}>{t(RQ[s]![0])}</option>)}</select></label>
        <label>{t('warehouse')}<select value={where} onChange={(e) => setWhere(e.target.value)}><option value="">{t('any')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        <label>{t('askedBy')}<select value={byWho} onChange={(e) => setByWho(e.target.value)}><option value="">{t('any')}</option>{people.map((p) => <option key={p} value={p}>{person(p, ar)}</option>)}</select></label>
        {status || where || byWho ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setStatus(''); setWhere(''); setByWho(''); }}><Icon name="x" size={14} />{t('clearFilters')}</button> : null}
      </div>
      <section className="bx-panel xm-summary" data-part="bxrequests.band" aria-label={t('summaryBy')}>
        <div className="xm-summary-head"><h2 className="bx-h3">{t('summaryBy')}</h2>
          <div className="bx-seg" role="group" aria-label={t('summaryBy')}>{(['status', 'warehouseId', 'requesterId'] as GroupK[]).map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{t(g === 'status' ? 'status' : g === 'warehouseId' ? 'warehouse' : 'askedBy')}</button>)}</div>
        </div>
        <div className="bx-tablewrap"><table className="bx-table xm-dense">
          <thead><tr><th scope="col">{t(group === 'status' ? 'status' : group === 'warehouseId' ? 'warehouse' : 'askedBy')}</th><th scope="col" className="bx-num">{t('count')}</th><th scope="col" className="bx-num">{t('units')}</th><th scope="col" className="bx-num">{t('valueAtCost')}</th></tr></thead>
          <tbody>{groups.map((g) => <tr key={g.v}><td>{groupLabel(group, g.v)}</td><td className="bx-num">{g.n}</td><td className="bx-num">{g.units}</td><td className="bx-num">{whole(g.value)}</td></tr>)}</tbody>
        </table></div>
      </section>
      <div className="bx-panel bx-tablewrap" data-part="bxrequests.table">
        <table className="bx-table bx-table-rows xm-dense">
          <thead><tr>{th('number', 'number')}{th('date', 'date')}<th scope="col">{t('askedBy')}</th><th scope="col">{t('warehouse')}</th><th scope="col">{t('reason')}</th>{th('units', 'units', true)}{th('value', 'valueAtCost', true)}{th('age', 'ageDays', true)}<th scope="col">{t('status')}</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} onClick={() => go(`/bx/stock/requests/${r.id}`)}>
              <td><a href={`/bx/stock/requests/${r.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/requests/${r.id}`); }}>{r.number}</a></td>
              <td className="bx-muted">{f.date(r.createdAt)}</td><td>{person(r.requesterId, ar, r.requesterName)}</td><td>{wh(d, r.warehouseId)}</td><td className="xm-clip">{reasonOf(r, ar)}</td>
              <td className="bx-num">{sumQty(r.lines)}</td><td className="bx-num">{whole(valueOf(r))}</td><td className="bx-num">{daysAgo(r.createdAt)}</td><td><Badge map={RQ} s={r.status} /></td>
            </tr>
          ))}</tbody>
          <tfoot><tr><td colSpan={5}>{t('summaryRow', { n: rows.length })}</td><td className="bx-num">{tot.units}</td><td className="bx-num">{whole(tot.value)}</td><td className="bx-num">{t('avgN', { n: tot.age })}</td><td /></tr></tfoot>
        </table>
        {rows.length ? null : <p className="xm-empty">{t('nothingHere')}</p>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// G: warehouse workspace with a pick list

type WsTab = 'approve' | 'pick' | 'done';
export function RequestsWorkspace({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allReqs(d);
  const [tab, setTab] = useState<WsTab>('approve');
  const [whFilter, setWhFilter] = useState('');
  const { msg, run, runMany, busy } = useRun(reload);
  const live = all.filter((r) => !r.past && (!whFilter || r.warehouseId === whFilter));
  const toApprove = live.filter((r) => r.status === 'submitted');
  // Every approved request waits to be picked, the sample history's too (those are read only: no button).
  const toPick = all.filter((r) => r.status === 'approved' && (!whFilter || r.warehouseId === whFilter));
  const done = all.filter((r) => r.status === 'issued' && (!whFilter || r.warehouseId === whFilter)).slice(0, 8);
  const week = all.filter((r) => r.status === 'issued' && daysAgo(r.issuedAt ?? r.createdAt) <= 7).length;
  // The pick list: every approved request's lines, added up per warehouse and item, against what is on the shelf.
  const pick = new Map<string, { wh: string; item: string; qty: number; refs: string[] }>();
  for (const r of toPick) for (const l of r.lines) { const k = `${r.warehouseId}|${l.itemId}`; const p = pick.get(k) ?? { wh: r.warehouseId, item: l.itemId, qty: 0, refs: [] }; p.qty += l.qty; if (!p.refs.includes(r.number)) p.refs.push(r.number); pick.set(k, p); }
  const pickRows = [...pick.values()].sort((a, b) => a.wh.localeCompare(b.wh) || a.item.localeCompare(b.item));
  const tiles: { k: WsTab; label: WKey; n: number; sub: string; tone?: string }[] = [
    { k: 'approve', label: 'tileApprove', n: toApprove.length, sub: t('unitsN', { n: toApprove.reduce((s, r) => s + sumQty(r.lines), 0) }), tone: toApprove.length ? 'warn' : undefined },
    { k: 'pick', label: 'tilePick', n: toPick.length, sub: t(pickRows.length === 1 ? 'line1' : 'linesN', { n: pickRows.length }) },
    { k: 'done', label: 'tileIssuedWeek', n: week, sub: t('lastSeven') },
  ];
  return (
    <div className="bx-page bx-wide xm-page">
      <header className="xm-head" data-part="bxrequests.title">
        <div><p className="bx-kicker">{t('workspace')}</p><h1 className="bx-h1">{t('reqsTitle')}</h1></div>
        <div className="xm-acts" data-part="bxrequests.actions">
          <label className="xm-inline">{t('warehouse')}<select value={whFilter} onChange={(e) => setWhFilter(e.target.value)}><option value="">{t('allWarehouses')}</option>{d.warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('newRequest')}</button>
        </div>
      </header>
      <Note msg={msg} />
      <div className="xm-tiles" data-part="bxrequests.band">
        {tiles.map((x) => (
          <button key={x.k} type="button" className={`xm-tile${tab === x.k ? ' on' : ''}${x.tone ? ` xm-tile-${x.tone}` : ''}`} aria-pressed={tab === x.k} onClick={() => setTab(x.k)}>
            <span>{t(x.label)}</span><b>{x.n}</b><small>{x.sub}</small>
          </button>
        ))}
      </div>
      <div className="xm-ws">
        <section className="bx-panel" data-part="bxrequests.table">
          <div className="xm-tabs xm-tabs-in" role="tablist" data-part="bxrequests.views">
            {tiles.map((x) => <button key={x.k} type="button" role="tab" aria-selected={tab === x.k} onClick={() => setTab(x.k)}>{t(x.label)}</button>)}
          </div>
          <ul className="xm-wsrows">
            {(tab === 'approve' ? toApprove : tab === 'pick' ? toPick : done).map((r) => {
              const g = gateOf(r);
              return (
                <li key={r.id}>
                  <div className="xm-wsrow-main">
                    <a href={`/bx/stock/requests/${r.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/requests/${r.id}`); }}><b>{r.number}</b></a>
                    <span className="bx-muted"> · {person(r.requesterId, ar, r.requesterName)} · {wh(d, r.warehouseId)} · {f.short(r.createdAt)}</span>
                    <p className="bx-small">{short(d, r, ar)}</p>
                  </div>
                  <div className="xm-wsrow-acts">
                    {tab === 'approve' && g === 'decide' ? (
                      <>
                        <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideReq(r.id, 'approve'), t('approvedMsg', { n: r.number }))}><Icon name="check" size={16} />{t('approve')}</button>
                        <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideReq(r.id, 'reject'), t('rejectedMsg', { n: r.number }))}><Icon name="x" size={16} />{t('reject')}</button>
                      </>
                    ) : tab === 'approve' && g === 'own' ? <span className="bx-small bx-muted">{t('ownReq')}</span>
                    : tab === 'pick' && !r.past ? <button type="button" className="bx-btn" disabled={busy} onClick={() => void run(() => call.issue(r.id), t('issuedMsg', { n: r.number }))}><Icon name="truck" size={16} />{t('issueGoods')}</button>
                    : <Badge map={RQ} s={r.status} />}
                  </div>
                </li>
              );
            })}
          </ul>
          {(tab === 'approve' ? toApprove : tab === 'pick' ? toPick : done).length ? null : <p className="xm-empty">{t(tab === 'approve' ? 'inboxEmpty' : 'nothingHere')}</p>}
        </section>
        <aside className="bx-panel xm-picklist" data-part="bxrequests.side" aria-label={t('pickList')}>
          <header className="xm-detail-head"><div><h2 className="bx-h2">{t('pickList')}</h2><p className="bx-muted bx-small">{t('pickListLead')}</p></div></header>
          {pickRows.length ? (
            <>
              <div className="bx-tablewrap"><table className="bx-table xm-dense">
                <thead><tr><th scope="col">{t('warehouse')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('toPick')}</th><th scope="col" className="bx-num">{t('onShelf')}</th></tr></thead>
                <tbody>{pickRows.map((p) => { const have = onHand(d, p.item, p.wh); return (
                  <tr key={`${p.wh}${p.item}`}><td>{wh(d, p.wh)}</td><td>{itemName(d, p.item, ar)}<br /><span className="bx-muted bx-small">{p.refs.join(', ')}</span></td><td className="bx-num"><b>{p.qty}</b> {uom(d, p.item)}</td><td className={`bx-num${have < p.qty ? ' bx-bad' : ''}`}>{have}{have < p.qty ? ` ✕ ${t('short')}` : ''}</td></tr>
                ); })}</tbody>
              </table></div>
              <div className="xm-acts xm-pad">
                <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void runMany(toPick.map((r) => ({ n: r.number, fn: () => call.issue(r.id) })))}><Icon name="truck" size={16} />{t('issueAllN', { n: toPick.length })}</button>
                <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('printPick')}</button>
              </div>
            </>
          ) : <p className="xm-empty">{t('pickEmpty')}</p>}
        </aside>
      </div>
    </div>
  );
}
