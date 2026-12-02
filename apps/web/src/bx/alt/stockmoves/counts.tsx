import { useState } from 'react';
import { COST, type Data, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { allCounts, reasonOf, type XCount } from './facts';
import { Badge, call, CT, daysAgo, gateOf, itemName, ME, Note, person, signed, uom, useRun, useX, wh, type WKey } from './common';

// Stock counts list, three new versions (2 Dec 2026). D: a count sheet for one warehouse, counted against on hand, the difference
// worked out as you type, then sent for approval (after Odoo's physical inventory and its Apply step; the on-hand column can be hidden
// for a blind count, as Dynamics 365 does on the phone). E: a review list of counts that differ, with a threshold and bulk decisions
// (after Dynamics 365 "cycle count work pending review"). F: an accuracy page, how close the books were, what was lost and which items
// are due for a count (after NetSuite's count frequency by item class and SAP's inventory accuracy). Behaviour only; nothing copied.

const valueOf = (c: XCount) => c.delta * (COST[c.itemId] ?? 0);
const REASONS: WKey[] = ['rsMonthly', 'rsDamaged', 'rsFound', 'rsBooking'];
const lastCount = (d: Data, itemId: string, w: string) => allCounts(d).find((c) => c.itemId === itemId && c.warehouseId === w && c.status !== 'cancelled');

function Head({ kicker, go }: { kicker: WKey; go: AltProps['go'] }) {
  const { t } = useX();
  return (
    <header className="xm-head" data-part="bxcounts.title">
      <div><p className="bx-kicker">{t(kicker)}</p><h1 className="bx-h1">{t('ctsTitle')}</h1></div>
      <div className="xm-acts" data-part="bxcounts.actions">
        <button type="button" className="bx-btn" onClick={() => go('/bx/stock/onhand')}><Icon name="box" size={16} />{t('seeOnHand')}</button>
      </div>
    </header>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// D: count sheet

export function CountsSheet({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const [w, setW] = useState(d.warehouses[0]?.id ?? '');
  const [blind, setBlind] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [reason, setReason] = useState<WKey>('rsMonthly');
  const [extra, setExtra] = useState('');
  const { msg, runMany, busy } = useRun(reload);
  const rows = d.items.map((i) => {
    const have = onHand(d, i.id, w);
    const raw = typed[`${w}|${i.id}`] ?? '';
    const n = raw === '' ? null : Number(raw);
    const bad = n !== null && (!Number.isFinite(n) || n < 0 || !Number.isInteger(n));
    return { i, have, raw, n: bad ? null : n, bad, diff: n !== null && !bad ? n - have : null, last: lastCount(d, i.id, w) };
  });
  const changed = rows.filter((r) => r.diff !== null && r.diff !== 0);
  const counted = rows.filter((r) => r.n !== null).length;
  const net = changed.reduce((s, r) => s + (r.diff ?? 0) * (COST[r.i.id] ?? 0), 0);
  const waiting = allCounts(d).filter((c) => c.status === 'submitted');
  const why = `${t(reason)}${extra.trim() ? `: ${extra.trim()}` : ''}`;
  const send = () => void runMany(changed.map((r) => ({ n: r.i.sku, fn: () => call.newCount(r.i.id, w, r.n!, why) }))).then(() => setTyped({}));
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="countSheet" go={go} />
      <Note msg={msg} />
      <div className="xm-filterrow" data-part="bxcounts.filters">
        <div className="bx-seg" role="group" aria-label={t('warehouse')}>{d.warehouses.map((x) => <button key={x.id} type="button" aria-pressed={w === x.id} onClick={() => setW(x.id)}>{x.name}</button>)}</div>
        <label className="xm-check"><input type="checkbox" checked={blind} onChange={() => setBlind(!blind)} />{t('blindCount')}</label>
        <span className="bx-muted bx-small">{t('countedOf', { n: counted, all: rows.length })}</span>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxcounts.table">
        <table className="bx-table xm-dense xm-sheet-t">
          <thead><tr><th scope="col">{t('item')}</th><th scope="col">{t('lastCounted')}</th>{blind ? null : <th scope="col" className="bx-num">{t('onHand')}</th>}<th scope="col" className="bx-num">{t('counted')}</th><th scope="col" className="bx-num">{t('difference')}</th>{blind ? null : <th scope="col" className="bx-num">{t('diffValue')}</th>}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.i.id} className={r.diff ? 'xm-row-diff' : undefined}>
              <td><b>{ar ? r.i.nameAr : r.i.name}</b> <span className="bx-muted bx-small">{r.i.sku}</span></td>
              <td className="bx-muted bx-small">{r.last ? t('daysAgoN', { n: daysAgo(r.last.createdAt) }) : t('never')}</td>
              {blind ? null : <td className="bx-num">{r.have} <span className="bx-muted">{r.i.uom}</span></td>}
              <td className="bx-num"><input className={`xm-num-in${r.bad ? ' bad' : ''}`} inputMode="numeric" value={r.raw} aria-label={t('countedFor', { item: ar ? r.i.nameAr : r.i.name })} aria-invalid={r.bad} onChange={(e) => setTyped({ ...typed, [`${w}|${r.i.id}`]: e.target.value.replace(/[^\d]/g, '').slice(0, 7) })} placeholder="—" /></td>
              <td className="bx-num">{r.diff === null ? '' : blind ? (r.diff === 0 ? '✓' : '≠') : r.diff === 0 ? <span className="bx-good">✓ {t('matches')}</span> : <b className={r.diff < 0 ? 'bx-bad' : 'bx-good'}>{signed(r.diff)}</b>}</td>
              {blind ? null : <td className="bx-num">{r.diff ? whole(r.diff * (COST[r.i.id] ?? 0)) : ''}</td>}
            </tr>
          ))}</tbody>
        </table>
      </div>
      <section className="bx-panel xm-pad xm-sendbar" data-part="bxcounts.band" aria-label={t('sendForApproval')}>
        <div>
          <b>{t('diffN', { n: changed.length })}</b>{blind ? null : <span className="bx-muted"> · {t('netValue')}: <b className={net < 0 ? 'bx-bad' : undefined}>{whole(net)}</b></span>}
          <p className="bx-small bx-muted">{t('sheetRule')}</p>
        </div>
        <label className="xm-inline">{t('reason')}<select value={reason} onChange={(e) => setReason(e.target.value as WKey)}>{REASONS.map((k) => <option key={k} value={k}>{t(k)}</option>)}</select></label>
        <input className="xm-input" value={extra} onChange={(e) => setExtra(e.target.value.slice(0, 120))} placeholder={t('moreDetail')} aria-label={t('moreDetail')} />
        <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !changed.length} onClick={send}><Icon name="send" size={16} />{t('sendN', { n: changed.length })}</button>
      </section>
      <section className="bx-panel" data-part="bxcounts.side" aria-label={t('waitingReview')}>
        <h2 className="bx-h2 xm-pad">{t('waitingReview')} <span className="xm-n">{waiting.length}</span></h2>
        {waiting.length ? <ul className="xm-wsrows">{waiting.map((c) => (
          <li key={c.id}><div className="xm-wsrow-main"><a href={`/bx/stock/counts/${c.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/counts/${c.id}`); }}><b>{c.number}</b></a> <span className="bx-muted">· {itemName(d, c.itemId, ar)} · {wh(d, c.warehouseId)} · {f.short(c.createdAt)}</span></div><b className={c.delta < 0 ? 'bx-bad' : 'bx-good'}>{signed(c.delta)}</b></li>
        ))}</ul> : <p className="xm-empty">{t('noneWaiting')}</p>}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// E: review list of counts that differ

export function CountsReview({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const all = allCounts(d);
  // Open on what waits; when nothing waits, open on the decided counts so the page is never empty.
  const [tab, setTab] = useState<'waiting' | 'decided'>(() => (all.some((c) => c.status === 'submitted') ? 'waiting' : 'decided'));
  const [limit, setLimit] = useState(5);
  const [sel, setSel] = useState<string[]>([]);
  const { msg, runMany, busy } = useRun(reload);
  const pct = (c: XCount) => (c.expectedQty ? Math.round((Math.abs(c.delta) / c.expectedQty) * 100) : 100);
  const rows = all.filter((c) => (tab === 'waiting' ? c.status === 'submitted' : c.status === 'applied' || c.status === 'rejected'));
  const can = (c: XCount) => gateOf(c) === 'decide';
  const chosen = rows.filter((c) => sel.includes(c.id) && can(c));
  const bulk = (a: 'approve' | 'reject') => void runMany(chosen.map((c) => ({ n: c.number, fn: () => call.decideCount(c.id, a) }))).then(() => setSel([]));
  const over = rows.filter((c) => pct(c) > limit).length;
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="reviewKicker" go={go} />
      <Note msg={msg} />
      <div className="xm-tabs" role="tablist" data-part="bxcounts.views">
        <button type="button" role="tab" aria-selected={tab === 'waiting'} onClick={() => { setTab('waiting'); setSel([]); }}>{t('waitingReview')} <span className="xm-n">{all.filter((c) => c.status === 'submitted').length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'decided'} onClick={() => { setTab('decided'); setSel([]); }}>{t('decided')}</button>
      </div>
      <div className="xm-filterrow" data-part="bxcounts.filters">
        <label className="xm-inline">{t('flagAbove')}<input type="range" min={0} max={50} step={1} value={limit} onChange={(e) => setLimit(Number(e.target.value))} aria-valuetext={`${limit}%`} /><b>{limit}%</b></label>
        <span className="bx-small">{t('overN', { n: over })}</span>
      </div>
      {chosen.length ? (
        <div className="xm-bulk" role="group" aria-label={t('bulkTitle', { n: chosen.length })}>
          <b>{t('bulkTitle', { n: chosen.length })}</b>
          <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => bulk('approve')}><Icon name="check" size={16} />{t('applyN', { n: chosen.length })}</button>
          <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => bulk('reject')}><Icon name="x" size={16} />{t('rejectN', { n: chosen.length })}</button>
        </div>
      ) : null}
      <div className="bx-panel bx-tablewrap" data-part="bxcounts.table">
        <table className="bx-table bx-table-rows xm-dense">
          <thead><tr>{tab === 'waiting' ? <th scope="col"><span className="bx-sr">{t('select')}</span></th> : null}<th scope="col">{t('number')}</th><th scope="col">{t('item')}</th><th scope="col">{t('warehouse')}</th><th scope="col" className="bx-num">{t('inBooks')}</th><th scope="col" className="bx-num">{t('counted')}</th><th scope="col" className="bx-num">{t('difference')}</th><th scope="col" className="bx-num">{t('diffValue')}</th><th scope="col">{t('countedBy')}</th><th scope="col">{t('status')}</th></tr></thead>
          <tbody>{rows.map((c) => {
            const flag = pct(c) > limit;
            return (
              <tr key={c.id} className={flag ? 'xm-row-diff' : undefined} onClick={() => go(`/bx/stock/counts/${c.id}`)}>
                {tab === 'waiting' ? <td onClick={(e) => e.stopPropagation()}>{can(c) ? <input type="checkbox" checked={sel.includes(c.id)} onChange={() => setSel(sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id])} aria-label={t('selectOne', { n: c.number })} /> : <span className="bx-small bx-muted" title={t('ownCount')}>{c.requesterId === ME ? t('yours') : ''}</span>}</td> : null}
                <td><a href={`/bx/stock/counts/${c.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/counts/${c.id}`); }}>{c.number}</a><br /><span className="bx-muted bx-small">{f.short(c.createdAt)}</span></td>
                <td>{itemName(d, c.itemId, ar)}<br /><span className="bx-muted bx-small">{reasonOf(c, ar)}</span></td>
                <td>{wh(d, c.warehouseId)}</td><td className="bx-num">{c.expectedQty}</td><td className="bx-num">{c.countedQty}</td>
                <td className="bx-num"><b className={c.delta < 0 ? 'bx-bad' : 'bx-good'}>{signed(c.delta)}</b> <span className="bx-muted bx-small">({pct(c)}%)</span>{flag ? <span className="xm-flag"> ⚑ {t('needsLook')}</span> : null}</td>
                <td className="bx-num">{whole(valueOf(c))}</td><td>{person(c.requesterId, ar)}</td><td><Badge map={CT} s={c.status} /></td>
              </tr>
            );
          })}</tbody>
        </table>
        {rows.length ? null : <p className="xm-empty">{t(tab === 'waiting' ? 'noneWaiting' : 'nothingHere')}</p>}
      </div>
      <p className="bx-muted bx-small" data-part="bxcounts.side">{t('reviewNote')}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: count accuracy

export function CountsAccuracy({ d, go, reload }: AltProps) {
  const { t, ar } = useX();
  const [days, setDays] = useState(90);
  const [open, setOpen] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState<WKey>('rsMonthly');
  const { msg, run, busy } = useRun(reload);
  const counts = allCounts(d).filter((c) => c.status !== 'cancelled' && daysAgo(c.createdAt) <= days);
  const acc = (xs: XCount[]) => (xs.length ? Math.round((xs.reduce((s, c) => s + Math.max(0, 1 - Math.abs(c.delta) / Math.max(1, c.expectedQty)), 0) / xs.length) * 100) : null);
  const applied = counts.filter((c) => c.status === 'applied');
  const lost = applied.filter((c) => c.delta < 0).reduce((s, c) => s + valueOf(c), 0);
  const found = applied.filter((c) => c.delta > 0).reduce((s, c) => s + valueOf(c), 0);
  const cells = d.items.flatMap((i) => d.warehouses.map((w) => ({ i, w, last: lastCount(d, i.id, w.id), have: onHand(d, i.id, w.id) })));
  const due = cells.filter((c) => c.have > 0 && (!c.last || daysAgo(c.last.createdAt) > 30)).sort((a, b) => (b.have * (COST[b.i.id] ?? 0)) - (a.have * (COST[a.i.id] ?? 0)));
  const ranked = [...applied].sort((a, b) => valueOf(a) - valueOf(b)).slice(0, 5);
  const maxLoss = Math.max(1, ...ranked.map((c) => Math.abs(valueOf(c))));
  return (
    <div className="bx-page bx-wide xm-page">
      <Head kicker="accuracy" go={go} />
      <Note msg={msg} />
      <div className="xm-filterrow" data-part="bxcounts.filters">
        <div className="bx-seg" role="group" aria-label={t('period')}>{[30, 90, 365].map((n) => <button key={n} type="button" aria-pressed={days === n} onClick={() => setDays(n)}>{t('lastNDays', { n })}</button>)}</div>
      </div>
      <div className="xm-kpis" data-part="bxcounts.band">
        <div className="xm-kpi"><span>{t('booksMatched')}</span><b>{acc(counts) === null ? '—' : `${acc(counts)}%`}</b><small>{t('countsN', { n: counts.length })}</small></div>
        <div className="xm-kpi"><span>{t('lostValue')}</span><b className="bx-bad">{whole(Math.abs(lost))}</b><small>{t('appliedOnly')}</small></div>
        <div className="xm-kpi"><span>{t('foundValue')}</span><b className="bx-good">{whole(found)}</b><small>{t('appliedOnly')}</small></div>
        <div className="xm-kpi"><span>{t('dueCount')}</span><b className={due.length ? 'bx-bad' : undefined}>{due.length}</b><small>{t('dueRule')}</small></div>
      </div>
      <div className="xm-split">
        <div className="xm-main">
          <section className="bx-panel xm-pad" data-part="bxcounts.views" aria-label={t('byWarehouse')}>
            <h2 className="bx-h2">{t('byWarehouse')}</h2>
            <ul className="xm-meters">{d.warehouses.map((w) => { const a = acc(counts.filter((c) => c.warehouseId === w.id)); return (
              <li key={w.id}><span>{w.name}</span><span className="xm-meter"><span style={{ inlineSize: `${a ?? 0}%` }} /></span><b>{a === null ? t('noCounts') : `${a}%`}</b></li>
            ); })}</ul>
            <h2 className="bx-h2 xm-mt">{t('biggestLosses')}</h2>
            {ranked.length ? <ul className="xm-meters">{ranked.map((c) => (
              <li key={c.id}><a href={`/bx/stock/counts/${c.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/counts/${c.id}`); }}>{itemName(d, c.itemId, ar)} · {c.number}</a><span className="xm-meter xm-meter-bad"><span style={{ inlineSize: `${(Math.abs(valueOf(c)) / maxLoss) * 100}%` }} /></span><b className={valueOf(c) < 0 ? 'bx-bad' : 'bx-good'}>{whole(valueOf(c))}</b></li>
            ))}</ul> : <p className="xm-empty">{t('noCounts')}</p>}
          </section>
        </div>
        <aside className="bx-panel xm-side" data-part="bxcounts.table" aria-label={t('dueCount')}>
          <h2 className="bx-h2 xm-pad">{t('dueCount')}</h2>
          {due.length ? <ul className="xm-due">{due.map((c) => { const k = `${c.w.id}|${c.i.id}`; return (
            <li key={k}>
              <div className="xm-due-row">
                <div><b>{ar ? c.i.nameAr : c.i.name}</b><span className="bx-muted bx-small"> · {c.w.name}</span><br /><span className="bx-muted bx-small">{c.last ? t('daysAgoN', { n: daysAgo(c.last.createdAt) }) : t('never')} · {t('stockValueN', { v: whole(c.have * (COST[c.i.id] ?? 0)) })}</span></div>
                <button type="button" className="bx-btn" aria-expanded={open === k} onClick={() => { setOpen(open === k ? null : k); setQty(''); }}>{t('countNow')}</button>
              </div>
              {open === k ? (
                <div className="xm-quick" data-part="bxcounts.side">
                  <label className="xm-inline">{t('counted')}<input className="xm-num-in" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} /> <span className="bx-muted">{uom(d, c.i.id)}</span></label>
                  <select value={reason} onChange={(e) => setReason(e.target.value as WKey)} aria-label={t('reason')}>{REASONS.map((r) => <option key={r} value={r}>{t(r)}</option>)}</select>
                  {qty !== '' && Number(qty) === c.have ? <p className="bx-good bx-small">✓ {t('matchesNothing')}</p> : null}
                  <button type="button" className="bx-btn bx-btn-primary" disabled={busy || qty === '' || Number(qty) === c.have} onClick={() => void run(() => call.newCount(c.i.id, c.w.id, Number(qty), t(reason)), t('countSent', { item: ar ? c.i.nameAr : c.i.name })).then(() => setOpen(null))}><Icon name="send" size={16} />{t('sendForApproval')}</button>
                </div>
              ) : null}
            </li>
          ); })}</ul> : <p className="xm-empty">{t('allCounted')}</p>}
        </aside>
      </div>
    </div>
  );
}

