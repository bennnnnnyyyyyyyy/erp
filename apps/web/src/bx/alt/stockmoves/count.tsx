import { useState } from 'react';
import { COST, type Data, itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allCounts, reasonOf, type XCount } from './facts';
import { Badge, call, CT, gateOf, GateLine, itemName, Note, person, signed, uom, useRun, useX, wh } from './common';

// A stock count, three new versions (2 Dec 2026). The number, the decision and the rule each appear once. D: books against shelf, the
// difference and its value, as a counting journal line shows on hand, counted and the quantity between (after Dynamics 365 counting
// journals). E: what approving does, stock before and after and the entry in the books, beside the decision (after SAP Fiori approval
// apps, which show the effect before you decide). F: this count in the item's count history, with the movements since and a recount
// (after Odoo's physical inventory history per product). Behaviour only; nothing copied.

function Missing({ go }: { go: AltProps['go'] }) {
  const { t } = useX();
  return <div className="bx-page"><p className="bx-note bx-note-bad">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}>{t('backToList')}</button></div>;
}
const valueOf = (c: XCount) => c.delta * (COST[c.itemId] ?? 0);
/** Stock moved since the count was made: approving would be refused, so say it before. */
const stale = (d: Data, c: XCount) => c.status === 'submitted' && !c.past && onHand(d, c.itemId, c.warehouseId) !== c.expectedQty;

function Decide({ d, c, reload }: { d: Data; c: XCount; reload: () => void }) {
  const { t, ar } = useX();
  const { msg, run, busy } = useRun(reload);
  const [comment, setComment] = useState('');
  const g = gateOf(c);
  return (
    <div className="xm-decision">
      <Note msg={msg} />
      <GateLine gate={g} who={person(c.requesterId, ar)} kind="count" />
      {g === 'decide' ? (
        <>
          {stale(d, c) ? <p className="xm-warnline" role="note"><Icon name="alert" size={16} />{t('staleWarn', { now: onHand(d, c.itemId, c.warehouseId), then: c.expectedQty })}</p> : null}
          <label className="xm-label" htmlFor={`xm-cc-${c.id}`}>{t('commentOpt')}</label>
          <textarea id={`xm-cc-${c.id}`} className="xm-input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="xm-acts">
            <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideCount(c.id, 'approve', comment), t('ctAppliedMsg', { n: c.number }))}><Icon name="check" size={16} />{t('applyCount')}</button>
            <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideCount(c.id, 'reject', comment), t('rejectedMsg', { n: c.number }))}><Icon name="x" size={16} />{t('reject')}</button>
          </div>
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// D: books against shelf

export function CountCompare({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const c = allCounts(d).find((x) => x.id === id);
  if (!c) return <Missing go={go} />;
  const max = Math.max(1, c.expectedQty, c.countedQty);
  return (
    <div className="bx-page xm-page">
      <Crumbs go={go} items={[{ label: t('ctsTitle'), to: '/bx/stock/counts' }, { label: c.number }]} />
      <header className="xm-head" data-part="bxcount.title">
        <div><h1 className="bx-h1">{c.number} <Badge map={CT} s={c.status} /></h1><p className="bx-lead">{itemName(d, c.itemId, ar)} · {wh(d, c.warehouseId)}</p></div>
      </header>
      <section className="bx-panel xm-pad xm-vs" data-part="bxcount.lines" aria-label={t('booksVsShelf')}>
        <div className="xm-vs-row"><span>{t('inBooks')}</span><span className="xm-vs-bar"><span className="xm-k-b" style={{ inlineSize: `${(c.expectedQty / max) * 100}%` }} /></span><b>{c.expectedQty} {uom(d, c.itemId)}</b></div>
        <div className="xm-vs-row"><span>{t('onShelfCounted')}</span><span className="xm-vs-bar"><span className="xm-k-a" style={{ inlineSize: `${(c.countedQty / max) * 100}%` }} /></span><b>{c.countedQty} {uom(d, c.itemId)}</b></div>
        <div className="xm-vs-diff" data-part="bxcount.totals">
          <span>{t('difference')}</span>
          <b className={c.delta < 0 ? 'bx-bad' : 'bx-good'}>{signed(c.delta)} {uom(d, c.itemId)} · {c.delta < 0 ? t('missing') : t('extra')}</b>
          <span>{t('valueAtCost')}: <b className={c.delta < 0 ? 'bx-bad' : undefined}>{whole(valueOf(c))}</b></span>
        </div>
      </section>
      <div className="xm-split">
        <section className="bx-panel xm-pad xm-main" data-part="bxcount.general">
          <dl className="xm-fieldgrid">
            <div><dt>{t('item')}</dt><dd><a href={`/bx/stock/items/${c.itemId}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${c.itemId}`); }}>{itemName(d, c.itemId, ar)}</a> <span className="bx-muted">{itemOf(d, c.itemId)?.sku}</span></dd></div>
            <div><dt>{t('warehouse')}</dt><dd>{wh(d, c.warehouseId)}</dd></div>
            <div><dt>{t('countedBy')}</dt><dd>{person(c.requesterId, ar)}</dd></div>
            <div><dt>{t('date')}</dt><dd>{f.date(c.createdAt)}</dd></div>
            <div className="xm-wide2"><dt>{t('reason')}</dt><dd>{reasonOf(c, ar)}</dd></div>
            <div><dt>{t('onHandNow')}</dt><dd>{onHand(d, c.itemId, c.warehouseId)} {uom(d, c.itemId)}</dd></div>
          </dl>
        </section>
        <aside className="bx-panel xm-pad xm-side xm-card" data-part="bxcount.actions" aria-label={t('yourDecision')}>
          <h2 className="bx-h3" data-part="bxcount.next">{c.status === 'submitted' ? t('applyQ', { n: c.countedQty, was: c.expectedQty }) : t('nothingToDo')}</h2>
          <Decide d={d} c={c} reload={reload} />
        </aside>
      </div>
      <p className="bx-muted bx-small" data-part="bxcount.side">{t('countRuleShort')}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// E: what approving does

export function CountEffect({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const c = allCounts(d).find((x) => x.id === id);
  if (!c) return <Missing go={go} />;
  const v = Math.abs(valueOf(c));
  const loss = c.delta < 0;
  const done = c.status === 'applied';
  const lines = [
    { acc: loss ? 'accLoss' : 'accStock', dr: v, cr: 0 },
    { acc: loss ? 'accStock' : 'accGain', dr: 0, cr: v },
  ] as const;
  return (
    <div className="bx-page bx-wide xm-page">
      <Crumbs go={go} items={[{ label: t('ctsTitle'), to: '/bx/stock/counts' }, { label: c.number }]} />
      <header className="xm-head" data-part="bxcount.title">
        <div><p className="bx-kicker">{t('stockCount')} · {f.date(c.createdAt)}</p><h1 className="bx-h1">{c.number}</h1><p className="bx-muted">{t('countSentence', { who: person(c.requesterId, ar), n: c.countedQty, item: itemName(d, c.itemId, ar), where: wh(d, c.warehouseId), was: c.expectedQty })}</p></div>
        <Badge map={CT} s={c.status} />
      </header>
      <div className="xm-split">
        <div className="xm-main">
          <section className="bx-panel" data-part="bxcount.lines">
            <h2 className="bx-h2 xm-pad">{t(done ? 'whatChanged' : c.status === 'submitted' ? 'whatApproving' : 'whatWouldHave')}</h2>
            <div className="bx-tablewrap"><table className="bx-table xm-dense">
              <thead><tr><th scope="col">{t('warehouse')}</th><th scope="col" className="bx-num">{t('before')}</th><th scope="col" className="bx-num">{t('change')}</th><th scope="col" className="bx-num">{t('after')}</th></tr></thead>
              <tbody>{d.warehouses.map((w) => { const mine = w.id === c.warehouseId; return (
                <tr key={w.id}><td>{w.name}{mine ? ' •' : ''}</td><td className="bx-num">{mine ? c.expectedQty : onHand(d, c.itemId, w.id)}</td><td className="bx-num">{mine ? <b className={loss ? 'bx-bad' : 'bx-good'}>{signed(c.delta)}</b> : '0'}</td><td className="bx-num">{mine ? c.countedQty : onHand(d, c.itemId, w.id)}</td></tr>
              ); })}</tbody>
            </table></div>
          </section>
          <section className="bx-panel" data-part="bxcount.totals">
            <h2 className="bx-h2 xm-pad">{t('inTheBooks')}</h2>
            <div className="bx-tablewrap"><table className="bx-table xm-dense">
              <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
              <tbody>{lines.map((l) => <tr key={l.acc}><td>{t(l.acc)}</td><td className="bx-num">{l.dr ? whole(l.dr) : ''}</td><td className="bx-num">{l.cr ? whole(l.cr) : ''}</td></tr>)}</tbody>
              <tfoot><tr><td>{t('total')}</td><td className="bx-num">{whole(v)}</td><td className="bx-num">{whole(v)}</td></tr></tfoot>
            </table></div>
            <p className="bx-muted bx-small xm-pad">{t('entryNote', { cost: whole(COST[c.itemId] ?? 0) })}</p>
          </section>
        </div>
        <aside className="xm-side" data-part="bxcount.side">
          <section className="bx-panel xm-pad xm-card" data-part="bxcount.actions" aria-label={t('yourDecision')}>
            <h2 className="bx-h3">{t('yourDecision')}</h2>
            <Decide d={d} c={c} reload={reload} />
            {!c.past && c.status !== 'submitted' ? <p className="bx-muted bx-small">{t('nothingToDo')}</p> : null}
          </section>
          <section className="bx-panel xm-pad" data-part="bxcount.general">
            <dl className="xm-facts xm-facts-col">
              <div className="xm-fact"><dt>{t('reason')}</dt><dd>{reasonOf(c, ar)}</dd></div>
              <div className="xm-fact"><dt>{t('onHandNow')}</dt><dd>{onHand(d, c.itemId, c.warehouseId)}</dd></div>
            </dl>
          </section>
          <p className="bx-muted bx-small" data-part="bxcount.next">{t('dotMeans')}</p>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: this count in the item's history

export function CountHistory({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const c = allCounts(d).find((x) => x.id === id);
  const [scope, setScope] = useState<'here' | 'all'>('here');
  const [again, setAgain] = useState(false);
  const [qty, setQty] = useState('');
  const { msg, run, busy } = useRun(reload);
  if (!c) return <Missing go={go} />;
  const hist = allCounts(d).filter((x) => x.itemId === c.itemId && (scope === 'all' || x.warehouseId === c.warehouseId) && x.status !== 'cancelled');
  const max = Math.max(1, ...hist.flatMap((x) => [x.expectedQty, x.countedQty]));
  const since = d.ledger.filter((m) => m.itemId === c.itemId && m.warehouseId === c.warehouseId && m.postedAt > c.createdAt).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  const have = onHand(d, c.itemId, c.warehouseId);
  return (
    <div className="bx-page bx-wide xm-page">
      <Crumbs go={go} items={[{ label: t('ctsTitle'), to: '/bx/stock/counts' }, { label: c.number }]} />
      <div className="xm-ctrl">
        <div data-part="bxcount.actions"><Decide d={d} c={c} reload={reload} /></div>
        <ol className="xm-ribbon" data-part="bxcount.next" aria-label={t('status')}>
          {(c.status === 'rejected' ? (['sWaiting', 'sRejected'] as const) : (['sWaiting', 'sApplied'] as const)).map((k, i) => { const on = (i === 0 && c.status === 'submitted') || (i === 1 && c.status !== 'submitted'); return <li key={k} className={on ? 'on' : i === 0 && c.status !== 'submitted' ? 'past' : undefined} aria-current={on ? 'step' : undefined}>{t(k)}</li>; })}
        </ol>
      </div>
      <header className="xm-head" data-part="bxcount.title">
        <div><h1 className="bx-h1">{c.number}</h1><p className="bx-muted">{itemName(d, c.itemId, ar)} · {wh(d, c.warehouseId)} · {person(c.requesterId, ar)} · {f.date(c.createdAt)}</p></div>
        <b className={`xm-bigdiff ${c.delta < 0 ? 'bx-bad' : 'bx-good'}`} data-part="bxcount.totals">{signed(c.delta)} {uom(d, c.itemId)}</b>
      </header>
      <div className="xm-split">
        <section className="bx-panel xm-main" data-part="bxcount.lines">
          <div className="xm-summary-head xm-pad"><h2 className="bx-h2">{t('countHistory')}</h2>
            <div className="bx-seg" role="group" aria-label={t('warehouse')}><button type="button" aria-pressed={scope === 'here'} onClick={() => setScope('here')}>{wh(d, c.warehouseId)}</button><button type="button" aria-pressed={scope === 'all'} onClick={() => setScope('all')}>{t('allWarehouses')}</button></div>
          </div>
          <p className="xm-legend xm-pad"><span><i className="xm-k-b" />{t('inBooks')}</span><span><i className="xm-k-a" />{t('counted')}</span></p>
          <ul className="xm-hist">{hist.map((x) => (
            <li key={x.id} className={x.id === c.id ? 'on' : undefined} aria-current={x.id === c.id ? 'true' : undefined}>
              <span className="xm-hist-l"><a href={`/bx/stock/counts/${x.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/counts/${x.id}`); }}>{x.number}</a><small className="bx-muted">{f.date(x.createdAt)}{scope === 'all' ? ` · ${wh(d, x.warehouseId)}` : ''}</small></span>
              <span className="xm-hist-bars"><span className="xm-k-b" style={{ inlineSize: `${(x.expectedQty / max) * 100}%` }} /><span className="xm-k-a" style={{ inlineSize: `${(x.countedQty / max) * 100}%` }} /></span>
              <span className="bx-num"><b className={x.delta < 0 ? 'bx-bad' : 'bx-good'}>{signed(x.delta)}</b> <Badge map={CT} s={x.status} /></span>
            </li>
          ))}</ul>
        </section>
        <aside className="xm-side">
          <section className="bx-panel xm-pad" data-part="bxcount.general">
            <h2 className="bx-h3">{t('sinceCount')}</h2>
            {since.length ? <ul className="xm-log">{since.slice(0, 8).map((m) => <li key={m.id}><span className="bx-muted bx-small">{f.short(m.postedAt)}</span> <b className={m.qty < 0 ? 'bx-bad' : 'bx-good'}>{signed(m.qty)}</b> <span className="bx-small">{m.requestNumber ?? m.ref ?? ''}</span></li>)}</ul> : <p className="bx-muted bx-small">{t('noMoves')}</p>}
            <p className="bx-small">{t('onHandNow')}: <b>{have} {uom(d, c.itemId)}</b></p>
          </section>
          <section className="bx-panel xm-pad" data-part="bxcount.side">
            <Note msg={msg} />
            <button type="button" className="bx-btn" aria-expanded={again} onClick={() => { setAgain(!again); setQty(''); }}><Icon name="check" size={16} />{t('countAgain')}</button>
            {again ? (
              <div className="xm-quick">
                <label className="xm-inline">{t('counted')}<input className="xm-num-in" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, '').slice(0, 7))} /> <span className="bx-muted">{uom(d, c.itemId)}</span></label>
                {qty !== '' && Number(qty) === have ? <p className="bx-good bx-small">✓ {t('matchesNothing')}</p> : null}
                <button type="button" className="bx-btn bx-btn-primary" disabled={busy || qty === '' || Number(qty) === have} onClick={() => void run(() => call.newCount(c.itemId, c.warehouseId, Number(qty), t('rsRecount', { n: c.number })), t('countSent', { item: itemName(d, c.itemId, ar) })).then(() => setAgain(false))}><Icon name="send" size={16} />{t('sendForApproval')}</button>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
