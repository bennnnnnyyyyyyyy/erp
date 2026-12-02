import { type ReactNode, useState } from 'react';
import { act, COST, type Data, errText, onHand } from '../../data';
import { Icon } from '../../icons';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import { gateOf, hoursBetween, person } from './common';
import type { XReq, XTransfer } from './facts';
import { WS2R } from './wordsS2R';
import './s2r.css';

// Shared pieces of the round-2 versions of stock requests (H, I, J), a stock request (G, H, I) and transfers (G, H, I), 2 Dec 2026.
// Every decision goes through the same real calls as the picks (act.decide, act.issue, act.transfer in bx/data.ts). The database
// refuses self-approval; these pages never hide that: a person who asked sees one line saying so instead of the buttons.

export const useS = () => useW(WS2R);
export type SKey = keyof typeof WS2R;

export type SMsg = { ok: boolean; text: string } | null;
/** Runs one real action, then reloads; says what happened in plain words (the database's refusal included). */
export function useAct(reload: () => void) {
  const { t } = useS();
  const [msg, setMsg] = useState<SMsg>(null);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try { await fn(); setMsg({ ok: true, text: done }); } catch (e) { setMsg({ ok: false, text: t('failed', { why: errText(e) }) }); }
    setBusy(false);
    reload();
  };
  return { msg, run, busy };
}
export type Run = ReturnType<typeof useAct>['run'];
export const SNote = ({ msg }: { msg: SMsg }) => (msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.text}</p> : null);

/** Home > Stock > ... crumbs (the critique: crumbs missed Home). */
export function SCrumbs({ go, items }: { go: (to: string) => void; items: { label: string; to?: string }[] }) {
  const { t } = useS();
  return <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock'), to: '/bx/stock/items' }, ...items]} />;
}

/** A link that opens another page in the app. */
export function SLink({ to, go, children, className }: { to: string; go: (to: string) => void; children: ReactNode; className?: string }) {
  return <a href={to} className={className} onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(to); }}>{children}</a>;
}

/** An icon inside a line of text (bx.css makes icons blocks). */
export const Ic = ({ name, size = 14 }: { name: Parameters<typeof Icon>[0]['name']; size?: number }) => <span className="xs2r-ic" aria-hidden="true"><Icon name={name} size={size} /></span>;

/** Order of the steps, for sorting by status (what needs someone first). */
export const RQ_RANK: Record<string, number> = { submitted: 0, approved: 1, issued: 2, rejected: 3, cancelled: 4 };
export const TR_RANK: Record<string, number> = { submitted: 0, approved: 1, dispatched: 2, received: 3, rejected: 4, cancelled: 5 };

export const valueOf = (lines: { itemId: string; qty: number }[]) => lines.reduce((s, l) => s + l.qty * (COST[l.itemId] ?? 0), 0);
export const unitsOf = (lines: { qty: number }[]) => lines.reduce((s, l) => s + l.qty, 0);
export const DAY_MS = 86_400_000;
export const within = (iso: string, days: number) => Date.now() - new Date(iso).getTime() <= days * DAY_MS;

/** Lines of a request that the warehouse cannot give now (only while it still waits or is approved). */
export const shortLines = (d: Data, r: XReq) =>
  r.status === 'submitted' || r.status === 'approved' ? r.lines.filter((l) => onHand(d, l.itemId, r.warehouseId) < l.qty) : [];

/** Does this request or transfer need someone now (a decision, issuing, sending, receiving)? */
export const reqNeeds = (r: XReq) => !r.past && (r.status === 'submitted' || r.status === 'approved');
export const trNeeds = (x: XTransfer) => !x.past && (x.status === 'submitted' || x.status === 'approved' || x.status === 'dispatched');

/** Why stock left: a plain group from the request's reason (sample reasons; a real company would pick a reason from a list). */
export type ReasonGroup = 'rgOrders' | 'rgStaff' | 'rgSamples' | 'rgSpare' | 'rgOther';
export const REASON_GROUPS: ReasonGroup[] = ['rgOrders', 'rgStaff', 'rgSamples', 'rgSpare', 'rgOther'];
export function reasonGroup(reason: string): ReasonGroup {
  const s = reason.toLowerCase();
  if (/^so-|order|customer|dispatch/.test(s)) return 'rgOrders';
  if (/sample|fair/.test(s)) return 'rgSamples';
  if (/spare|van/.test(s)) return 'rgSpare';
  if (/shift|staff|team|office|use/.test(s)) return 'rgStaff';
  return 'rgOther';
}

/** Average hours between two steps over the records that have both, or null. */
export function avgHours<T>(rows: T[], a: (r: T) => string | null | undefined, b: (r: T) => string | null | undefined) {
  const hs = rows.map((r) => hoursBetween(a(r), b(r))).filter((h): h is number => h !== null);
  return hs.length ? Math.round(hs.reduce((s, h) => s + h, 0) / hs.length) : null;
}
/** Hours as plain words: "5 hours" or "2 days". */
export function useSpan() {
  const { t } = useS();
  return (h: number | null) => (h === null ? '—' : h < 36 ? t('hoursN', { n: h }) : t('daysN', { n: Math.round(h / 24) }));
}

/** The buttons a stock request needs now, or the one line saying why there are none. Real calls only. */
export function ReqActs({ r, run, busy, compact = false }: { r: XReq; run: Run; busy: boolean; compact?: boolean }) {
  const { t, ar } = useS();
  const g = gateOf(r);
  if (g === 'past') return <span className="bx-small bx-muted" title={t('pastLong')}>{t('readOnly')}</span>;
  if (g === 'own') return <span className="xs2r-own" title={t('ownLong')}><Ic name="user" />{compact ? t('ownShort') : t('ownLong')}</span>;
  if (g === 'decide') return (
    <span className="xs2r-acts">
      <button type="button" className={`bx-btn bx-btn-yes${compact ? ' xs2r-btn-sm' : ''}`} disabled={busy} onClick={() => void run(() => act.decide(r.id, 'approve'), t('approvedMsg', { n: r.number }))}><Icon name="check" size={compact ? 14 : 16} />{t('approve')}</button>
      <button type="button" className={`bx-btn bx-btn-no${compact ? ' xs2r-btn-sm' : ''}`} disabled={busy} onClick={() => void run(() => act.decide(r.id, 'reject'), t('rejectedMsg', { n: r.number }))}><Icon name="x" size={compact ? 14 : 16} />{t('reject')}</button>
    </span>
  );
  if (r.status === 'approved') return <button type="button" className={`bx-btn bx-btn-primary${compact ? ' xs2r-btn-sm' : ''}`} disabled={busy} onClick={() => void run(() => act.issue(r.id), t('issuedMsg', { n: r.number }))}><Icon name="truck" size={compact ? 14 : 16} />{t('issueGoods')}</button>;
  return <span className="bx-small bx-muted" title={person(r.requesterId, ar, r.requesterName)}>{t('nothingToDo')}</span>;
}

/** The one step a transfer needs now (approve or reject, send, receive), or the line saying why not. Real calls only. */
export function TrActs({ x, run, busy, compact = false }: { x: XTransfer; run: Run; busy: boolean; compact?: boolean }) {
  const { t } = useS();
  const sm = compact ? ' xs2r-btn-sm' : '';
  const g = gateOf(x);
  if (g === 'past') return <span className="bx-small bx-muted" title={t('pastLong')}>{t('readOnly')}</span>;
  if (g === 'own') return <span className="xs2r-own" title={t('ownTrLong')}><Ic name="user" />{compact ? t('ownShort') : t('ownTrLong')}</span>;
  if (g === 'decide') return (
    <span className="xs2r-acts">
      <button type="button" className={`bx-btn bx-btn-yes${sm}`} disabled={busy} onClick={() => void run(() => act.transfer(x.id, 'approve'), t('trApprovedMsg', { n: x.number }))}><Icon name="check" size={14} />{t('approve')}</button>
      <button type="button" className={`bx-btn bx-btn-no${sm}`} disabled={busy} onClick={() => void run(() => act.transfer(x.id, 'reject'), t('rejectedMsg', { n: x.number }))}><Icon name="x" size={14} />{t('reject')}</button>
    </span>
  );
  if (x.status === 'approved') return <button type="button" className={`bx-btn bx-btn-primary${sm}`} disabled={busy} onClick={() => void run(() => act.transfer(x.id, 'dispatch'), t('sentMsg', { n: x.number }))}><Icon name="truck" size={14} />{t('send')}</button>;
  if (x.status === 'dispatched') return <button type="button" className={`bx-btn bx-btn-primary${sm}`} disabled={busy} onClick={() => void run(() => act.transfer(x.id, 'receive'), t('receivedMsg', { n: x.number }))}><Icon name="box" size={14} />{t('receive')}</button>;
  return <span className="bx-small bx-muted">{t('nothingToDo')}</span>;
}
