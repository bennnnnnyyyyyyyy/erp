import { type ReactNode, useState } from 'react';
import { api } from '../../../lib/api';
import { act, type Count, type Data, errText, itemOf, PEOPLE, type Req, SAMPLE, type Transfer, warehouseName } from '../../data';
import { personName } from '../../live/actions';
import { Icon } from '../../icons';
import { useW } from '../kit';
import { W } from './words';

// Shared pieces of the stockmoves pages (stock requests, transfers, counts). The rules come from the database: nobody approves what
// they asked for themselves, an outgoing movement needs an approval, and each step goes to the audit log. These pages only show the
// buttons the signed-in person may use, and say in plain words why when they may not.

/** The signed-in sample person: the owner (the app bar and Home show the same person). */
export const ME = 'u1';
export const useX = () => useW(W);
export type WKey = keyof typeof W;
export type Tone = 'warn' | 'ok' | 'done' | 'bad' | 'off' | 'info';

/** On real data a person's name comes from the company's members (personName), never the raw id (tester, 3 Dec 2026). */
export const person = (id: string | null | undefined, ar: boolean, fallback?: string) => (id ? (SAMPLE ? (ar ? PEOPLE[id]?.nameAr : PEOPLE[id]?.name) ?? fallback ?? id : fallback || personName(id, ar)) : '—');
export const itemName = (d: Data, id: string, ar: boolean) => { const i = itemOf(d, id); return i ? (ar ? i.nameAr : i.name) : id; };
export const uom = (d: Data, id: string) => itemOf(d, id)?.uom ?? '';
export const wh = warehouseName;
export const signed = (n: number) => (n > 0 ? `+${n}` : String(n));
export const sumQty = (lines: { qty: number }[]) => lines.reduce((s, l) => s + l.qty, 0);
export const hoursBetween = (a: string | null | undefined, b: string | null | undefined) => (a && b ? Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 3_600_000)) : null);
export const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

export const RQ: Record<string, [WKey, Tone]> = { submitted: ['sWaiting', 'warn'], approved: ['sApproved', 'ok'], issued: ['sIssued', 'done'], rejected: ['sRejected', 'bad'], cancelled: ['sCancelled', 'off'] };
export const TR: Record<string, [WKey, Tone]> = { submitted: ['sWaiting', 'warn'], approved: ['sReadyToSend', 'ok'], dispatched: ['sOnWay', 'info'], received: ['sReceived', 'done'], rejected: ['sRejected', 'bad'], cancelled: ['sCancelled', 'off'] };
export const CT: Record<string, [WKey, Tone]> = { submitted: ['sWaiting', 'warn'], applied: ['sApplied', 'done'], rejected: ['sRejected', 'bad'], cancelled: ['sCancelled', 'off'] };

export function Badge({ map, s }: { map: Record<string, [WKey, Tone]>; s: string }) {
  const { t } = useX();
  const [k, tone] = map[s] ?? (['sCancelled', 'off'] as [WKey, Tone]);
  return <span className={`bx-badge bx-badge-${tone}`}>{t(k)}</span>;
}

/** An arrow from one warehouse to the other; it turns round in Arabic. */
export const Route = ({ from, to }: { from: string; to: string }) => (
  <span className="xm-route"><bdi>{from}</bdi><Icon name="arrowEnd" size={14} className="xm-flip" /><bdi>{to}</bdi></span>
);

/** Who may do what with a record that waits for a decision. */
export type Gate = 'past' | 'closed' | 'own' | 'decide';
export const gateOf = (r: { requesterId: string; status: string; past?: boolean }): Gate => (r.past ? 'past' : r.status !== 'submitted' ? 'closed' : r.requesterId === ME ? 'own' : 'decide');

// The real calls: the same endpoints as the area pages (bx/areas/stock.tsx); a decision also carries its comment.
const post = <T,>(path: string, comment = '') => api<T>(path, { method: 'POST', body: JSON.stringify({ comment }) });
export const call = {
  decideReq: (id: string, a: 'approve' | 'reject', comment = '') => post<Req>(`/v1/inventory/requests/${id}/${a}`, comment),
  issue: (id: string) => act.issue(id),
  decideTransfer: (id: string, a: 'approve' | 'reject', comment = '') => post<Transfer>(`/v1/inventory/transfers/${id}/${a}`, comment),
  stepTransfer: (id: string, a: 'dispatch' | 'receive') => act.transfer(id, a),
  decideCount: (id: string, a: 'approve' | 'reject', comment = '') => post<Count>(`/v1/inventory/adjustments/${id}/${a}`, comment),
  newCount: (itemId: string, warehouseId: string, countedQty: number, reason: string) => api<Count>('/v1/inventory/adjustments', { method: 'POST', body: JSON.stringify({ itemId, warehouseId, countedQty, reason }) }),
};

export type Msg = { ok: boolean; text: string } | null;
/** Runs one action or several in a row, then reloads; says what happened in plain words. */
export function useRun(reload: () => void) {
  const { t } = useX();
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); setMsg({ ok: true, text: done }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); }
    setBusy(false);
    reload();
  };
  const runMany = async (jobs: { n: string; fn: () => Promise<unknown> }[]) => {
    setBusy(true);
    const bad: string[] = [];
    let ok = 0;
    for (const j of jobs) { try { await j.fn(); ok++; } catch (e) { bad.push(`${j.n}: ${errText(e)}`); } }
    setMsg(bad.length ? { ok: false, text: `${t('bulkDone', { ok, all: jobs.length })} ${bad.join(' · ')}` } : { ok: true, text: t('bulkDone', { ok, all: jobs.length }) });
    setBusy(false);
    reload();
  };
  return { msg, setMsg, run, runMany, busy };
}
export const Note = ({ msg }: { msg: Msg }) => (msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.text}</p> : null);

/** The one line shown instead of the decision buttons, saying why. */
export function GateLine({ gate, who, kind }: { gate: Gate; who: string; kind: 'req' | 'transfer' | 'count' }) {
  const { t } = useX();
  if (gate === 'own') return <p className="xm-why" role="note"><Icon name="user" size={16} />{t(kind === 'count' ? 'ownCount' : kind === 'transfer' ? 'ownTransfer' : 'ownReq')}</p>;
  if (gate === 'past') return <p className="xm-why" role="note"><Icon name="clock" size={16} />{t('pastRead')}</p>;
  if (gate === 'closed') return null;
  return <p className="xm-why xm-why-plain"><Icon name="check" size={16} />{t('youMayDecide', { who })}</p>;
}

/** A label above a value, for small fact rows. */
export const Fact = ({ k, children, bad }: { k: string; children: ReactNode; bad?: boolean }) => (
  <div className="xm-fact"><dt>{k}</dt><dd className={bad ? 'bx-bad' : undefined}>{children}</dd></div>
);

/** A link that opens another page in the app. */
export function To({ to, go, children }: { to: string; go: (to: string) => void; children: ReactNode }) {
  return <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}
