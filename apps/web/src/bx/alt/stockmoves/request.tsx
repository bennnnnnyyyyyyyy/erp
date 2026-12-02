import { useState } from 'react';
import { COST, type Data, itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { allReqs, reasonOf, type XReq } from './facts';
import { Badge, call, gateOf, GateLine, itemName, ME, Note, person, RQ, sumQty, uom, useRun, useX, wh } from './common';

// A stock request, three new versions (2 Dec 2026). Ben's comment on the kit page: "why do i see 2 approve and twice the wording for
// the OUT-0002 and the rules". So each version shows the number once, the decision buttons once, and the rule only where it stops
// someone (one line, in place of the buttons). D: an approval item (after SAP Fiori "My Inbox": the decision card beside the content,
// with a process flow). E: a document with one workflow message bar (after Dynamics 365 Business Central: FastTabs, lines, a FactBox
// for the chosen line). F: a form with a status ribbon and a log beside it (after Odoo's status bar and chatter).

type Ev = { at: string; text: string; note?: string | null; tone: 'ok' | 'bad' | 'plain' };
function useHistory(d: Data, r: XReq) {
  const { t, ar } = useX();
  const out: Ev[] = [{ at: r.createdAt, text: t('hAsked', { who: person(r.requesterId, ar, r.requesterName), n: sumQty(r.lines) }), tone: 'plain' }];
  const decided = r.status === 'approved' || r.status === 'issued' || r.status === 'rejected';
  if (decided) out.push({ at: r.decidedAt ?? r.createdAt, text: t(r.status === 'rejected' ? 'hRejected' : 'hApproved', { who: person(r.decidedBy, ar) }), note: r.decisionComment, tone: r.status === 'rejected' ? 'bad' : 'ok' });
  const moves = d.ledger.filter((m) => m.requestId === r.id);
  if (r.status === 'issued') out.push({ at: r.issuedAt ?? moves[0]?.postedAt ?? r.createdAt, text: t('hIssued', { n: moves.length || r.lines.length }), tone: 'ok' });
  if (r.status === 'cancelled') out.push({ at: r.createdAt, text: t('hCancelled'), tone: 'bad' });
  return out;
}
function Missing({ go }: { go: AltProps['go'] }) {
  const { t } = useX();
  return <div className="bx-page"><p className="bx-note bx-note-bad">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/requests')}>{t('backToList')}</button></div>;
}
/** Stock check for one line: here, after issuing, and in the other warehouses. */
const check = (d: Data, r: XReq, itemId: string, qty: number) => {
  const here = onHand(d, itemId, r.warehouseId);
  return { here, after: r.status === 'issued' ? here : here - qty, other: d.warehouses.filter((w) => w.id !== r.warehouseId).map((w) => ({ w, n: onHand(d, itemId, w.id) })), ok: r.status === 'issued' || here >= qty };
};

/** The decision, said once: buttons for a person who may decide, else one line saying why not; Issue once approved. */
function Decision({ d, r, reload, withComment, quiet = false }: { d: Data; r: XReq; reload: () => void; withComment: boolean; quiet?: boolean }) {
  const { t, ar } = useX();
  const { msg, run, busy } = useRun(reload);
  const [comment, setComment] = useState('');
  const g = gateOf(r);
  const short = r.lines.some((l) => !check(d, r, l.itemId, l.qty).ok);
  return (
    <div className="xm-decision">
      <Note msg={msg} />
      {quiet ? null : <GateLine gate={g} who={person(r.requesterId, ar, r.requesterName)} kind="req" />}
      {g === 'decide' ? (
        <>
          {short ? <p className="xm-warnline" role="note"><Icon name="alert" size={16} />{t('shortWarn')}</p> : null}
          {withComment ? <><label className="xm-label" htmlFor={`xm-c-${r.id}`}>{t('commentOpt')}</label><textarea id={`xm-c-${r.id}`} className="xm-input" rows={2} value={comment} onChange={(e) => setComment(e.target.value)} /></> : null}
          <div className="xm-acts">
            <button type="button" className="bx-btn bx-btn-yes" disabled={busy} onClick={() => void run(() => call.decideReq(r.id, 'approve', comment), t('approvedMsg', { n: r.number }))}><Icon name="check" size={16} />{t('approve')}</button>
            <button type="button" className="bx-btn bx-btn-no" disabled={busy} onClick={() => void run(() => call.decideReq(r.id, 'reject', comment), t('rejectedMsg', { n: r.number }))}><Icon name="x" size={16} />{t('reject')}</button>
          </div>
        </>
      ) : !r.past && r.status === 'approved' ? (
        <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => void run(() => call.issue(r.id), t('issuedMsg', { n: r.number }))}><Icon name="truck" size={16} />{t('issueGoods')}</button>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// D: approval item with a decision card and a process flow

export function RequestApproval({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const r = allReqs(d).find((x) => x.id === id);
  const hist = useHistory(d, r ?? allReqs(d)[0]!);
  if (!r) return <Missing go={go} />;
  const steps = [
    { k: 'stepAsked' as const, done: true, at: r.createdAt },
    { k: r.status === 'rejected' ? ('stepRejected' as const) : ('stepDecided' as const), done: r.status !== 'submitted' && r.status !== 'cancelled', at: r.decidedAt ?? null, bad: r.status === 'rejected' },
    { k: 'stepIssued' as const, done: r.status === 'issued', at: r.issuedAt ?? null },
  ];
  const nowAt = steps.findIndex((s) => !s.done);
  return (
    <div className="bx-page bx-wide xm-page">
      <Crumbs go={go} items={[{ label: t('reqsTitle'), to: '/bx/stock/requests' }, { label: r.number }]} />
      <header className="xm-head" data-part="bxrequest.title">
        <div>
          <h1 className="bx-h1">{r.number} <Badge map={RQ} s={r.status} /></h1>
          <p className="bx-lead">{t('sentence', { who: person(r.requesterId, ar, r.requesterName), n: sumQty(r.lines), lines: t(r.lines.length === 1 ? 'line1' : 'linesN', { n: r.lines.length }), where: wh(d, r.warehouseId) })}</p>
        </div>
      </header>
      <div className="xm-split">
        <div className="xm-main">
          <section className="bx-panel xm-pad" data-part="bxrequest.general">
            <dl className="xm-facts">
              <div className="xm-fact"><dt>{t('reason')}</dt><dd>{reasonOf(r, ar)}</dd></div>
              <div className="xm-fact"><dt>{t('date')}</dt><dd>{f.date(r.createdAt)}</dd></div>
              <div className="xm-fact"><dt>{t('valueAtCost')}</dt><dd>{whole(r.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0))}</dd></div>
            </dl>
          </section>
          <section className="bx-panel" data-part="bxrequest.lines">
            <h2 className="bx-h2 xm-pad">{t('whatIsAsked')}</h2>
            <ul className="xm-checklines">{r.lines.map((l, i) => {
              const c = check(d, r, l.itemId, l.qty);
              return (
                <li key={`${l.itemId}${i}`}>
                  <div><b>{itemName(d, l.itemId, ar)}</b><span className="bx-muted bx-small"> {itemOf(d, l.itemId)?.sku}</span></div>
                  <div className="xm-qty"><b>{l.qty}</b> {uom(d, l.itemId)}</div>
                  <div className="xm-check-out">
                    {c.ok ? <span className="bx-good">✓ {t('enough')}</span> : <span className="bx-bad">✕ {t('shortBy', { n: l.qty - c.here })}</span>}
                    <span className="bx-muted bx-small">{t('hereAfter', { here: c.here, after: c.after })}</span>
                    {c.other.map((o) => <span key={o.w.id} className="bx-muted bx-small">{t('inOther', { where: o.w.name, n: o.n })}</span>)}
                  </div>
                </li>
              );
            })}</ul>
          </section>
        </div>
        <aside className="xm-side">
          <section className="bx-panel xm-pad xm-card" data-part="bxrequest.actions" aria-label={t('yourDecision')}>
            <h2 className="bx-h3">{t('yourDecision')}</h2>
            <Decision d={d} r={r} reload={reload} withComment />
          </section>
          <section className="bx-panel xm-pad" data-part="bxrequest.next" aria-label={t('processFlow')}>
            <h2 className="bx-h3">{t('processFlow')}</h2>
            <ol className="xm-flow">{steps.map((s, i) => (
              <li key={s.k} className={s.done ? (s.bad ? 'bad' : 'done') : i === nowAt && r.status !== 'cancelled' && r.status !== 'rejected' ? 'now' : undefined} aria-current={i === nowAt ? 'step' : undefined}>
                <span className="xm-flow-dot">{s.done ? (s.bad ? '✕' : '✓') : i + 1}</span>
                <span><b>{t(s.k)}</b>{s.at && s.done ? <small className="bx-muted"> · {f.date(s.at)}</small> : null}</span>
              </li>
            ))}</ol>
            <ul className="xm-log">{hist.map((h, i) => <li key={i}><span className="bx-muted bx-small">{f.date(h.at)}</span> {h.text}{h.note ? <q className="xm-q">{h.note}</q> : null}</li>)}</ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// E: document with a workflow message bar, FastTabs and a FactBox

export function RequestDocument({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const list = allReqs(d);
  const r = list.find((x) => x.id === id);
  const [genOpen, setGenOpen] = useState(true);
  const [linesOpen, setLinesOpen] = useState(true);
  const [line, setLine] = useState(0);
  if (!r) return <Missing go={go} />;
  const at = list.indexOf(r);
  const prev = list[at - 1], next = list[at + 1];
  const g = gateOf(r);
  const sel = r.lines[Math.min(line, r.lines.length - 1)]!;
  const moves = d.ledger.filter((m) => m.itemId === sel.itemId).sort((a, b) => b.postedAt.localeCompare(a.postedAt)).slice(0, 5);
  const units = sumQty(r.lines), value = r.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0);
  return (
    <div className="bx-page bx-wide xm-page">
      <header className="xm-doc-head" data-part="bxrequest.title">
        <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/stock/requests/${prev.id}`)} aria-label={t('prevRec')} title={t('prevRec')}><Icon name={ar ? 'chevEnd' : 'chevStart'} /></button>
        <div><p className="bx-kicker">{t('stockRequest')}</p><h1 className="bx-h1">{r.number}</h1></div>
        <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/stock/requests/${next.id}`)} aria-label={t('nextRec')} title={t('nextRec')}><Icon name={ar ? 'chevStart' : 'chevEnd'} /></button>
        <span className="xm-grow" />
        <div className="xm-acts" data-part="bxrequest.actions">
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/stock/requests')}><Icon name="list" size={16} />{t('backToList')}</button>
        </div>
      </header>
      <div className={`xm-msgbar xm-msgbar-${g === 'decide' || g === 'own' ? 'warn' : r.status === 'rejected' ? 'bad' : 'info'}`} data-part="bxrequest.next" role="region" aria-label={t('workflow')}>
        <Icon name={g === 'decide' || g === 'own' ? 'clock' : r.status === 'rejected' ? 'x' : 'check'} size={18} />
        <div className="xm-msgbar-text">
          <b>{t(RQ[r.status]?.[0] ?? 'sCancelled')}</b>
          <span>{g === 'decide' ? t('barDecide', { who: person(r.requesterId, ar, r.requesterName) }) : g === 'own' ? t('ownReq') : r.past ? t('pastRead') : r.status === 'approved' ? t('barApproved', { who: person(r.decidedBy, ar) }) : t('barDone')}</span>
        </div>
        {g === 'decide' || (!r.past && r.status === 'approved') ? <Decision d={d} r={r} reload={reload} withComment={false} quiet /> : null}
      </div>
      <div className="xm-split">
        <div className="xm-main">
          <section className="bx-panel xm-fasttab" data-part="bxrequest.general">
            <button type="button" className="xm-fasttab-head" aria-expanded={genOpen} onClick={() => setGenOpen(!genOpen)}>
              <Icon name="chevDown" size={14} className={genOpen ? undefined : 'bx-rot-start'} /><span>{t('general')}</span>
              {genOpen ? null : <span className="bx-muted xm-fold-sum">{person(r.requesterId, ar, r.requesterName)} · {wh(d, r.warehouseId)} · {f.date(r.createdAt)}</span>}
            </button>
            {genOpen ? (
              <dl className="xm-fieldgrid">
                <div><dt>{t('number')}</dt><dd>{r.number}</dd></div>
                <div><dt>{t('askedBy')}</dt><dd>{person(r.requesterId, ar, r.requesterName)}</dd></div>
                <div><dt>{t('warehouse')}</dt><dd>{wh(d, r.warehouseId)}</dd></div>
                <div><dt>{t('date')}</dt><dd>{f.date(r.createdAt)}</dd></div>
                <div className="xm-wide2"><dt>{t('reason')}</dt><dd>{reasonOf(r, ar)}</dd></div>
                <div><dt>{t('decidedBy')}</dt><dd>{r.decidedBy ? person(r.decidedBy, ar) : '—'}</dd></div>
                <div><dt>{t('issuedOn')}</dt><dd>{r.issuedAt ? f.date(r.issuedAt) : '—'}</dd></div>
              </dl>
            ) : null}
          </section>
          <section className="bx-panel xm-fasttab" data-part="bxrequest.lines">
            <button type="button" className="xm-fasttab-head" aria-expanded={linesOpen} onClick={() => setLinesOpen(!linesOpen)}>
              <Icon name="chevDown" size={14} className={linesOpen ? undefined : 'bx-rot-start'} /><span>{t('lines')}</span><span className="bx-muted xm-fold-sum">{t(r.lines.length === 1 ? 'line1' : 'linesN', { n: r.lines.length })}</span>
            </button>
            {linesOpen ? (
              <div className="bx-tablewrap"><table className="bx-table bx-table-rows xm-dense">
                <thead><tr><th scope="col">{t('code')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('qty')}</th><th scope="col">{t('unit')}</th>{d.warehouses.map((w) => <th key={w.id} scope="col" className="bx-num">{w.name}</th>)}</tr></thead>
                <tbody>{r.lines.map((l, i) => (
                  <tr key={`${l.itemId}${i}`} className={i === line ? 'sel' : undefined} onClick={() => setLine(i)}>
                    <td className="bx-muted">{itemOf(d, l.itemId)?.sku}</td>
                    <td><button type="button" className="xm-linkbtn" onClick={() => setLine(i)}>{itemName(d, l.itemId, ar)}</button></td>
                    <td className="bx-num"><b>{l.qty}</b></td><td className="bx-muted">{uom(d, l.itemId)}</td>
                    {d.warehouses.map((w) => { const n = onHand(d, l.itemId, w.id); return <td key={w.id} className={`bx-num${w.id === r.warehouseId && n < l.qty && r.status !== 'issued' ? ' bx-bad' : ''}`}>{n}{w.id === r.warehouseId ? ' •' : ''}</td>; })}
                  </tr>
                ))}</tbody>
              </table></div>
            ) : null}
          </section>
          <section className="bx-panel xm-totals" data-part="bxrequest.totals">
            <div><span>{t('linesWord')}</span><b>{r.lines.length}</b></div>
            <div><span>{t('units')}</span><b>{units}</b></div>
            <div><span>{t('valueAtCost')}</span><b>{whole(value)}</b></div>
          </section>
          <p className="bx-muted bx-small">{t('dotMeans')}</p>
        </div>
        <aside className="xm-side" data-part="bxrequest.side">
          <section className="bx-panel xm-pad xm-factbox" aria-label={t('itemFacts')}>
            <h2 className="bx-h3">{t('itemFacts')}: {itemName(d, sel.itemId, ar)}</h2>
            <dl className="xm-facts xm-facts-col">
              {d.warehouses.map((w) => <div key={w.id} className="xm-fact"><dt>{w.name}</dt><dd>{onHand(d, sel.itemId, w.id)} {uom(d, sel.itemId)}</dd></div>)}
              <div className="xm-fact"><dt>{t('reorderAt')}</dt><dd>{itemOf(d, sel.itemId)?.reorderLevel ?? '—'}</dd></div>
            </dl>
            <h3 className="bx-h3">{t('lastMoves')}</h3>
            {moves.length ? <ul className="xm-log">{moves.map((m) => <li key={m.id}><span className="bx-muted bx-small">{f.short(m.postedAt)} · {wh(d, m.warehouseId)}</span> <b className={m.qty < 0 ? 'bx-bad' : 'bx-good'}>{m.qty > 0 ? `+${m.qty}` : m.qty}</b></li>)}</ul> : <p className="bx-muted bx-small">{t('noMoves')}</p>}
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/stock/items/${sel.itemId}`)}>{t('openItem')}</button>
          </section>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------------------------------------
// F: form with a status ribbon and a log beside it

export function RequestForm({ d, id, go, reload }: AltProps) {
  const { t, ar } = useX();
  const f = useFmt();
  const r = allReqs(d).find((x) => x.id === id);
  const [tab, setTab] = useState<'lines' | 'other'>('lines');
  const hist = useHistory(d, r ?? allReqs(d)[0]!);
  if (!r) return <Missing go={go} />;
  const stages: { s: string; k: 'sWaiting' | 'sApproved' | 'sIssued' | 'sRejected' | 'sCancelled' }[] = r.status === 'rejected' || r.status === 'cancelled'
    ? [{ s: 'submitted', k: 'sWaiting' }, { s: r.status, k: r.status === 'rejected' ? 'sRejected' : 'sCancelled' }]
    : [{ s: 'submitted', k: 'sWaiting' }, { s: 'approved', k: 'sApproved' }, { s: 'issued', k: 'sIssued' }];
  const cur = stages.findIndex((x) => x.s === r.status);
  return (
    <div className="bx-page xm-page">
      <Crumbs go={go} items={[{ label: t('reqsTitle'), to: '/bx/stock/requests' }, { label: r.number }]} />
      <div className="xm-ctrl">
        <div data-part="bxrequest.actions"><Decision d={d} r={r} reload={reload} withComment={false} /></div>
        <ol className="xm-ribbon" data-part="bxrequest.next" aria-label={t('status')}>
          {stages.map((x, i) => <li key={x.s} className={i === cur ? 'on' : i < cur ? 'past' : undefined} aria-current={i === cur ? 'step' : undefined}>{i < cur ? '✓ ' : ''}{t(x.k)}</li>)}
        </ol>
      </div>
      <div className="xm-formwrap">
        <article className="bx-panel xm-sheet">
          <header data-part="bxrequest.title"><p className="bx-kicker">{t('stockRequest')}</p><h1 className="bx-h1">{r.number}</h1></header>
          <dl className="xm-two" data-part="bxrequest.general">
            <div><dt>{t('askedBy')}</dt><dd>{person(r.requesterId, ar, r.requesterName)}</dd></div>
            <div><dt>{t('date')}</dt><dd>{f.date(r.createdAt)}</dd></div>
            <div><dt>{t('warehouse')}</dt><dd>{wh(d, r.warehouseId)}</dd></div>
            <div><dt>{t('reason')}</dt><dd>{reasonOf(r, ar)}</dd></div>
          </dl>
          <div className="xm-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'lines'} onClick={() => setTab('lines')}>{t('lines')}</button>
            <button type="button" role="tab" aria-selected={tab === 'other'} onClick={() => setTab('other')}>{t('otherInfo')}</button>
          </div>
          {tab === 'lines' ? (
            <div className="bx-tablewrap" data-part="bxrequest.lines"><table className="bx-table xm-dense">
              <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('asked')}</th><th scope="col" className="bx-num">{t('onHandHere')}</th><th scope="col" className="bx-num">{t('valueAtCost')}</th></tr></thead>
              <tbody>{r.lines.map((l, i) => { const c = check(d, r, l.itemId, l.qty); return (
                <tr key={`${l.itemId}${i}`}><td><a href={`/bx/stock/items/${l.itemId}`} onClick={(e) => { e.preventDefault(); go(`/bx/stock/items/${l.itemId}`); }}>{itemName(d, l.itemId, ar)}</a></td><td className="bx-num">{l.qty} {uom(d, l.itemId)}</td><td className={`bx-num${c.ok ? '' : ' bx-bad'}`}>{c.here}{c.ok ? '' : ` ✕ ${t('short')}`}</td><td className="bx-num">{whole(l.qty * (COST[l.itemId] ?? 0))}</td></tr>
              ); })}</tbody>
              <tfoot data-part="bxrequest.totals"><tr><td>{t('total')}</td><td className="bx-num">{sumQty(r.lines)}</td><td /><td className="bx-num">{whole(r.lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0))}</td></tr></tfoot>
            </table></div>
          ) : (
            <dl className="xm-two">
              <div><dt>{t('decidedBy')}</dt><dd>{r.decidedBy ? person(r.decidedBy, ar) : '—'}</dd></div>
              <div><dt>{t('decidedOn')}</dt><dd>{r.decidedAt ? f.date(r.decidedAt) : '—'}</dd></div>
              <div><dt>{t('comment')}</dt><dd>{r.decisionComment ?? '—'}</dd></div>
              <div><dt>{t('issuedOn')}</dt><dd>{r.issuedAt ? f.date(r.issuedAt) : '—'}</dd></div>
              <div><dt>{t('yourRole')}</dt><dd>{r.requesterId === ME ? t('youAsked') : t('youMayDecideShort')}</dd></div>
            </dl>
          )}
        </article>
        <aside className="xm-chatter" data-part="bxrequest.side" aria-label={t('log')}>
          <h2 className="bx-h3">{t('log')}</h2>
          <ol className="xm-chat">{[...hist].reverse().map((h, i) => (
            <li key={i} className={`xm-chat-${h.tone}`}>
              <span className="xm-chat-dot" aria-hidden="true" />
              <div><p>{h.text}</p>{h.note ? <q className="xm-q">{h.note}</q> : null}<p className="bx-muted bx-small">{f.date(h.at)}</p></div>
            </li>
          ))}</ol>
          <p className="bx-muted bx-small">{t('auditNote')}</p>
        </aside>
      </div>
    </div>
  );
}
