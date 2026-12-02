import { useState } from 'react';
import { COST, type Data, itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allTransfers, reasonOf, type XTransfer } from './facts';
import { Badge, call, gateOf, GateLine, hoursBetween, itemName, Note, person, Route, sumQty, TR, uom, useRun, useX, wh } from './common';

// A transfer, three new versions (2 Dec 2026). The number, the decision and the rule each appear once. D: a transfer order with ship
// and receive steps and the quantity in transit (after Dynamics 365 transfer orders). E: two operation sheets, the pick out of one
// warehouse and the receipt into the other, ticked line by line (after Odoo's two-step transfers). F: a printable delivery note with
// lines to sign (after Zoho Inventory's transfer orders and their printed copy). Behaviour only; nothing copied.

function Missing({ go }: { go: AltProps['go'] }) {
  const { t } = useX();
  return <div className="bx-page"><p className="bx-note bx-note-bad">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/transfers')}>{t('backToList')}</button></div>;
}

/** The one action this transfer needs now (approve or reject with a comment, ship, receive), or one line saying why not. */
function Act({ tr, reload, enabled = true, hint }: { tr: XTransfer; reload: () => void; enabled?: boolean; hint?: string }) {
  const { t, ar } = useX();
  const { msg, run, busy } = useRun(reload);
  const [comment, setComment] = useState('');
  const g = gateOf(tr);
  return (
    <div className="xm-decision">
      <Note msg={msg} />
      <GateLine gate={g} who={person(tr.requesterId, ar)} kind="transfer" />
      {g === 'decide' ? (
        <>
          <label className="xm-label" htmlFor={`xm-tc-${tr.id}`}>{t('commentOpt')}</label>
          <textarea id={`xm-tc-${tr.id}`} className="xm-input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="xm-acts">
            <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideTransfer(tr.id, 'approve', comment), t('trApprovedMsg', { n: tr.number }))}><Icon name="check" size={16} />{t('approve')}</button>
            <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideTransfer(tr.id, 'reject', comment), t('rejectedMsg', { n: tr.number }))}><Icon name="x" size={16} />{t('reject')}</button>
          </div>
        </>
      ) : !tr.past && (tr.status === 'approved' || tr.status === 'dispatched') ? (
        <>
          {hint ? <p className="bx-small bx-muted">{hint}</p> : null}
          <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !enabled} onClick={() => void run(() => call.stepTransfer(tr.id, tr.status === 'approved' ? 'dispatch' : 'receive'), t(tr.status === 'approved' ? 'sentMsg' : 'receivedMsg', { n: tr.number }))}>
            <Icon name={tr.status === 'approved' ? 'truck' : 'box'} size={16} />{t(tr.status === 'approved' ? 'ship' : 'receive')}
          </button>
        </>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// D: transfer order with ship and receive steps

export function TransferOrder({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const tr = allTransfers(d).find((x) => x.id === id);
  if (!tr) return <Missing go={go} />;
  const shipped = tr.status === 'dispatched' || tr.status === 'received';
  const got = tr.status === 'received';
  const stopped = tr.status === 'rejected' || tr.status === 'cancelled';
  const steps = [
    { k: 'stepAsked' as const, at: tr.createdAt, who: person(tr.requesterId, ar), done: true },
    { k: tr.status === 'rejected' ? ('stepRejected' as const) : ('stepDecided' as const), at: tr.decidedAt, done: !!tr.decidedAt || ['approved', 'dispatched', 'received'].includes(tr.status), bad: tr.status === 'rejected' },
    { k: 'stepShipped' as const, at: tr.dispatchedAt, done: shipped },
    { k: 'stepReceived' as const, at: tr.receivedAt, done: got },
  ];
  const now = stopped ? -1 : steps.findIndex((s) => !s.done);
  return (
    <div className="bx-page bx-wide xm-page">
      <Crumbs go={go} items={[{ label: t('trsTitle'), to: '/bx/stock/transfers' }, { label: tr.number }]} />
      <header className="xm-head" data-part="bxtransfer.title">
        <div><h1 className="bx-h1">{tr.number} <Badge map={TR} s={tr.status} /></h1><p className="bx-lead"><Route from={wh(d, tr.fromWarehouseId)} to={wh(d, tr.toWarehouseId)} /></p></div>
      </header>
      <ol className="xm-track" data-part="bxtransfer.next" aria-label={t('steps')}>
        {steps.map((s, i) => (
          <li key={s.k} className={s.done ? (s.bad ? 'bad' : 'done') : i === now ? 'now' : undefined} aria-current={i === now ? 'step' : undefined}>
            <span className="xm-flow-dot">{s.done ? (s.bad ? '✕' : '✓') : i + 1}</span>
            <b>{t(s.k)}</b>
            <small className="bx-muted">{s.done && s.at ? f.date(s.at) : i === now ? t('nowStep') : '—'}</small>
          </li>
        ))}
      </ol>
      <div className="xm-split">
        <div className="xm-main">
          <section className="bx-panel" data-part="bxtransfer.lines">
            <h2 className="bx-h2 xm-pad">{t('lines')}</h2>
            <div className="bx-tablewrap"><table className="bx-table xm-dense">
              <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col" className="bx-num">{t('colShipped')}</th><th scope="col" className="bx-num">{t('colTransit')}</th><th scope="col" className="bx-num">{t('colReceived')}</th></tr></thead>
              <tbody>{tr.lines.map((l, i) => (
                <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)} <span className="bx-muted bx-small">{itemOf(d, l.itemId)?.sku}</span></td><td className="bx-num">{l.qty} {uom(d, l.itemId)}</td>
                  <td className="bx-num">{shipped ? l.qty : 0}</td><td className="bx-num">{tr.status === 'dispatched' ? <b>{l.qty}</b> : 0}</td><td className="bx-num">{got ? l.qty : 0}</td></tr>
              ))}</tbody>
              <tfoot data-part="bxtransfer.totals"><tr><td>{t('total')} · {whole(tr.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0))}</td><td className="bx-num">{sumQty(tr.lines)}</td><td className="bx-num">{shipped ? sumQty(tr.lines) : 0}</td><td className="bx-num">{tr.status === 'dispatched' ? sumQty(tr.lines) : 0}</td><td className="bx-num">{got ? sumQty(tr.lines) : 0}</td></tr></tfoot>
            </table></div>
          </section>
          <section className="bx-panel xm-pad" data-part="bxtransfer.general">
            <h2 className="bx-h3">{t('stockEffect')}</h2>
            <div className="xm-effect">
              {[{ w: tr.fromWarehouseId, k: 'fromWh' as const }, { w: '', k: 'colTransit' as const }, { w: tr.toWarehouseId, k: 'toWh' as const }].map((x) => (
                <div key={x.k} className="xm-effect-box">
                  <span className="bx-kicker">{t(x.k)}</span>
                  <b>{x.w ? wh(d, x.w) : t('onTheRoad')}</b>
                  {tr.lines.map((l, i) => <span key={`${l.itemId}${i}`} className="bx-small">{itemName(d, l.itemId, ar)}: <b>{x.w ? onHand(d, l.itemId, x.w) : tr.status === 'dispatched' ? l.qty : 0}</b></span>)}
                </div>
              ))}
            </div>
            <p className="bx-muted bx-small">{t('effectNote')}</p>
          </section>
        </div>
        <aside className="xm-side">
          <section className="bx-panel xm-pad xm-card" data-part="bxtransfer.actions" aria-label={t('nextStep')}>
            <h2 className="bx-h3">{t('nextStep')}</h2>
            <Act tr={tr} reload={reload} />
            {!tr.past && (stopped || tr.status === 'received') ? <p className="bx-muted bx-small">{t('nothingToDo')}</p> : null}
          </section>
          <section className="bx-panel xm-pad" data-part="bxtransfer.side">
            <dl className="xm-facts xm-facts-col">
              <div className="xm-fact"><dt>{t('askedBy')}</dt><dd>{person(tr.requesterId, ar)}</dd></div>
              <div className="xm-fact"><dt>{t('reason')}</dt><dd>{reasonOf(tr, ar)}</dd></div>
              <div className="xm-fact"><dt>{t('timeOnRoad')}</dt><dd>{hoursBetween(tr.dispatchedAt, tr.receivedAt ?? (tr.status === 'dispatched' ? new Date().toISOString() : null)) ?? '—'} {tr.dispatchedAt ? t('hoursShort') : ''}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// E: two operation sheets, ticked line by line

function Sheet({ d, tr, side, ticks, setTicks, active, reload }: { d: Data; tr: XTransfer; side: 'out' | 'in'; ticks: boolean[]; setTicks: (x: boolean[]) => void; active: boolean; reload: () => void }) {
  const { t, ar } = useX();
  const w = side === 'out' ? tr.fromWarehouseId : tr.toWarehouseId;
  const done = side === 'out' ? tr.status === 'dispatched' || tr.status === 'received' : tr.status === 'received';
  const stopped = tr.status === 'rejected' || tr.status === 'cancelled';
  const state = stopped ? 'sCancelled' : done ? 'sheetDone' : active ? 'sheetReady' : 'sheetWaiting';
  const all = ticks.length > 0 && ticks.every(Boolean);
  return (
    <section className={`bx-panel xm-opsheet${active ? ' on' : ''}`} aria-label={t(side === 'out' ? 'pickOut' : 'receiptIn', { where: wh(d, w) })}>
      <header className="xm-detail-head">
        <div><p className="bx-kicker">{t(side === 'out' ? 'opPick' : 'opReceipt')}</p><h2 className="bx-h2">{t(side === 'out' ? 'pickOut' : 'receiptIn', { where: wh(d, w) })}</h2></div>
        <span className={`bx-badge bx-badge-${stopped ? 'off' : done ? 'done' : active ? 'ok' : 'warn'}`}>{t(state)}</span>
      </header>
      <ul className="xm-ticks">{tr.lines.map((l, i) => (
        <li key={`${l.itemId}${i}`}>
          <label>
            <input type="checkbox" disabled={!active} checked={done || !!ticks[i]} onChange={() => setTicks(ticks.map((v, j) => (j === i ? !v : v)))} />
            <span><b>{itemName(d, l.itemId, ar)}</b><small className="bx-muted"> {itemOf(d, l.itemId)?.sku}</small></span>
          </label>
          <span className="bx-num"><b>{l.qty}</b> {uom(d, l.itemId)}</span>
        </li>
      ))}</ul>
      {active ? <Act tr={tr} reload={reload} enabled={all} hint={all ? undefined : t('tickAll', { n: ticks.filter(Boolean).length, all: ticks.length })} /> : null}
    </section>
  );
}

export function TransferTwoStep({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const tr = allTransfers(d).find((x) => x.id === id);
  const n = tr?.lines.length ?? 0;
  const [outTicks, setOut] = useState<boolean[]>(() => Array(n).fill(false));
  const [inTicks, setIn] = useState<boolean[]>(() => Array(n).fill(false));
  if (!tr) return <Missing go={go} />;
  const g = gateOf(tr);
  return (
    <div className="bx-page bx-wide xm-page">
      <Crumbs go={go} items={[{ label: t('trsTitle'), to: '/bx/stock/transfers' }, { label: tr.number }]} />
      <header className="xm-head" data-part="bxtransfer.title">
        <div><h1 className="bx-h1">{tr.number}</h1><p className="bx-muted">{reasonOf(tr, ar)} · {person(tr.requesterId, ar)} · {f.date(tr.createdAt)}</p></div>
        <Badge map={TR} s={tr.status} />
      </header>
      {tr.status === 'submitted' || g === 'past' ? (
        <section className="bx-panel xm-pad xm-gatebox" data-part="bxtransfer.actions">
          {tr.status === 'submitted' ? <h2 className="bx-h3">{t('firstApproval')}</h2> : null}
          <Act tr={tr} reload={reload} />
        </section>
      ) : null}
      <p className="bx-muted bx-small" data-part="bxtransfer.next">{t('twoStepLead')}</p>
      <div className="xm-two-sheets" data-part="bxtransfer.lines">
        <Sheet d={d} tr={tr} side="out" ticks={outTicks} setTicks={setOut} active={!tr.past && tr.status === 'approved'} reload={reload} />
        <span className="xm-between" aria-hidden="true"><Icon name="arrowEnd" className="xm-flip" /></span>
        <Sheet d={d} tr={tr} side="in" ticks={inTicks} setTicks={setIn} active={!tr.past && tr.status === 'dispatched'} reload={reload} />
      </div>
      <section className="bx-panel xm-totals" data-part="bxtransfer.totals">
        <div><span>{t('linesWord')}</span><b>{tr.lines.length}</b></div>
        <div><span>{t('units')}</span><b>{sumQty(tr.lines)}</b></div>
        <div><span>{t('valueAtCost')}</span><b>{whole(tr.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0))}</b></div>
        <div data-part="bxtransfer.general"><span>{t('fromTo')}</span><b><Route from={wh(d, tr.fromWarehouseId)} to={wh(d, tr.toWarehouseId)} /></b></div>
      </section>
      <p className="bx-muted bx-small" data-part="bxtransfer.side">{t('ticksNote')}</p>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: printable delivery note

export function TransferNote({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const tr = allTransfers(d).find((x) => x.id === id);
  if (!tr) return <Missing go={go} />;
  const events = [
    { k: 'stepAsked' as const, at: tr.createdAt }, { k: (tr.status === 'rejected' ? 'stepRejected' : 'stepDecided') as 'stepRejected' | 'stepDecided', at: tr.decidedAt },
    { k: 'stepShipped' as const, at: tr.dispatchedAt }, { k: 'stepReceived' as const, at: tr.receivedAt },
  ].filter((e) => e.at);
  return (
    <div className="bx-page bx-wide xm-page">
      <div className="xm-notebar xm-noprint">
        <Crumbs go={go} items={[{ label: t('trsTitle'), to: '/bx/stock/transfers' }, { label: tr.number }]} />
        <span className="xm-grow" />
        <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('printNote')}</button>
      </div>
      <div className="xm-split">
        <article className="bx-panel xm-paper xm-main" aria-label={t('deliveryNote')}>
          <header className="xm-paper-head" data-part="bxtransfer.title">
            <div><p className="bx-kicker">{t('deliveryNote')}</p><h1 className="bx-h1">{tr.number}</h1></div>
            <dl className="xm-facts xm-facts-col"><div className="xm-fact"><dt>{t('date')}</dt><dd>{f.date(tr.dispatchedAt ?? tr.createdAt)}</dd></div><div className="xm-fact"><dt>{t('status')}</dt><dd><Badge map={TR} s={tr.status} /></dd></div></dl>
          </header>
          <div className="xm-parties" data-part="bxtransfer.general">
            <div><span className="bx-kicker">{t('fromWh')}</span><b>{wh(d, tr.fromWarehouseId)}</b></div>
            <Icon name="arrowEnd" className="xm-flip" />
            <div><span className="bx-kicker">{t('toWh')}</span><b>{wh(d, tr.toWarehouseId)}</b></div>
            <div className="xm-wide2"><span className="bx-kicker">{t('reason')}</span><span>{reasonOf(tr, ar)}</span></div>
          </div>
          <div className="bx-tablewrap" data-part="bxtransfer.lines"><table className="bx-table xm-dense">
            <thead><tr><th scope="col">#</th><th scope="col">{t('code')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qtySent')}</th><th scope="col" className="bx-num">{t('qtyReceived')}</th></tr></thead>
            <tbody>{tr.lines.map((l, i) => (
              <tr key={`${l.itemId}${i}`}><td className="bx-muted">{i + 1}</td><td className="bx-muted">{itemOf(d, l.itemId)?.sku}</td><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty} {uom(d, l.itemId)}</td><td className="bx-num">{tr.status === 'received' ? `${l.qty} ✓` : <span className="xm-blank" aria-label={t('writeHere')} />}</td></tr>
            ))}</tbody>
            <tfoot data-part="bxtransfer.totals"><tr><td colSpan={3}>{t('total')}</td><td className="bx-num">{sumQty(tr.lines)}</td><td /></tr></tfoot>
          </table></div>
          <div className="xm-signs">
            {(['signSent', 'signDriver', 'signReceived'] as const).map((k) => <div key={k}><span className="xm-signline" /><span className="bx-small">{t(k)}</span></div>)}
          </div>
        </article>
        <aside className="xm-side xm-noprint">
          <section className="bx-panel xm-pad xm-card" data-part="bxtransfer.actions" aria-label={t('nextStep')}>
            <h2 className="bx-h3">{t('nextStep')}</h2>
            <Act tr={tr} reload={reload} />
          </section>
          <section className="bx-panel xm-pad" data-part="bxtransfer.next">
            <h2 className="bx-h3">{t('timeline')}</h2>
            <ul className="xm-log">{events.map((e) => <li key={e.k}><b>{t(e.k)}</b> <span className="bx-muted bx-small">{f.date(e.at!)}</span></li>)}</ul>
          </section>
          <p className="bx-muted bx-small" data-part="bxtransfer.side">{t('noteHelp')}</p>
        </aside>
      </div>
    </div>
  );
}
