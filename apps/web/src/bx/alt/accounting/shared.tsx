import type { AccountLine, LedgerEntry, ManualJournal, TrialBalanceRow, VatMonth, VatSummary } from '@erp/shared';
import { type ReactNode, useEffect, useState } from 'react';
import { api } from '../../../lib/api';
import { type Data, errText, plainEntry, plainMemo, SAMPLE } from '../../data';
import { type Go, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { useW } from '../kit';
import { W } from './words';

// Shared helpers for the accounting section's new versions (bx/alt/accounting): words, source and kind names, small data hooks with a
// cache (the list of entries comes without lines, so pages ask for the entries they show), and VAT month arithmetic.

export const useA = () => useW(W);
export type WKey = keyof typeof W;
export type Tr = ReturnType<typeof useA>['t'];
export type Tone = 'ok' | 'info' | 'warn' | 'bad' | 'done' | 'off';

export const SRC: Record<string, [WKey, Tone]> = {
  customer_invoice: ['srcSales', 'ok'], supplier_invoice: ['srcPurchases', 'info'], payment: ['srcPayments', 'done'], stock_move: ['srcStock', 'warn'],
  expense: ['srcExpenses', 'done'], manual_journal: ['srcManual', 'done'], vat_close: ['srcVat', 'done'],
};
export const srcOf = (s: string): [WKey, Tone] => SRC[s] ?? ['srcManual', 'done'];
export const Badge = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className={`bx-badge bx-badge-${tone}`}>{children}</span>;

export const KIND: Record<string, [WKey, Tone]> = { asset: ['kAsset', 'info'], liability: ['kLiability', 'warn'], equity: ['kEquity', 'done'], revenue: ['kRevenue', 'ok'], expense: ['kExpense', 'bad'] };
export const kindOf = (k: string): [WKey, Tone] => KIND[k] ?? ['kAsset', 'done'];
/** Accounts whose balance is normally on the credit side: shown with the sign turned, so a normal balance reads positive. */
export const creditSide = (k: string) => k === 'liability' || k === 'equity' || k === 'revenue';

export const accName = (r: { name: string; nameAr: string | null } | undefined, ar: boolean) => (r ? (ar ? r.nameAr ?? r.name : r.name) : '—');
export const accOf = (d: Data, id: string) => d.tbAll.find((r) => r.accountId === id);
export const leafs = (d: Data) => d.tbAll.filter((r) => r.isLeaf);

/** An amount with its side in words: "EGP 1,200 Dr" / "EGP 1,200 Cr"; zero is a dash. */
export const sided = (minor: number, t: Tr) => (minor === 0 ? '—' : `${whole(Math.abs(minor))} ${minor > 0 ? t('dr') : t('cr')}`);
export const blank = (minor: number) => (minor ? whole(minor) : '');

const loc = (ar: boolean) => (ar ? 'ar-EG-u-nu-latn' : 'en-GB');
export const monthLong = (ym: string, ar: boolean) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(loc(ar), { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const monthShort = (ym: string, ar: boolean) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(loc(ar), { month: 'short', timeZone: 'UTC' });
export const today = () => new Date().toISOString().slice(0, 10);
export const daysTo = (iso: string) => Math.ceil((new Date(`${iso.slice(0, 10)}T23:59:59`).getTime() - Date.now()) / 86_400_000);
export const lastDayOf = (ym: string) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(Date.UTC(y!, m!, 0)).getUTCDate()).padStart(2, '0')}`; };

/** A record that is not in the books (a wrong address): says so and offers the way back. */
export function Missing({ go, back, backLabel, text }: { go: Go; back: string; backLabel: string; text: string }) {
  return <div className="bx-page"><p className="bx-note bx-note-info">{text}</p><button type="button" className="bx-btn" onClick={() => go(back)}>{backLabel}</button></div>;
}

/** The page head every version shares: the crumbs and the title (the rest of each page is its own). */
export function Head({ part, go, trail, kicker, title, children }: { part: string; go: Go; trail: { label: string; to?: string }[]; kicker?: ReactNode; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="xa-head" data-part={part}>
      <Crumbs items={trail} go={go} />
      <div className="xa-head-row">
        <div>{kicker ? <p className="bx-kicker">{kicker}</p> : null}<h1 className="bx-h1">{title}</h1></div>
        {children ? <div className="xa-head-acts">{children}</div> : null}
      </div>
    </header>
  );
}

// ---- data, with a cache shared by the pages (an entry's lines do not change: posted entries are never edited)
const entryCache = new Map<string, LedgerEntry>();
/** The full entries (with lines) for these ids; asks only for the ones not seen yet. */
export function useEntries(ids: string[]) {
  const key = ids.join(',');
  const [, setTick] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const miss = key ? key.split(',').filter((id) => !entryCache.has(id)) : [];
    if (!miss.length) return;
    Promise.all(miss.map((id) => api<LedgerEntry>(`/v1/accounting/entries/${id}`).then((e) => { entryCache.set(id, plainEntry(e)); }))).then(
      () => { if (live) setTick((n) => n + 1); },
      (x) => { if (live) setErr(errText(x)); },
    );
    return () => { live = false; };
  }, [key]);
  const got = new Map<string, LedgerEntry>();
  for (const id of ids) { const e = entryCache.get(id); if (e) got.set(id, e); }
  return { got, loading: got.size < ids.length && !err, err };
}
export function useEntry(id: string) {
  const { got, loading, err } = useEntries(id ? [id] : []);
  return { e: got.get(id) ?? null, loading, err };
}

const linesCache = new Map<string, AccountLine[]>();
/** An account's lines with the running balance, from the start of the books. */
export function useAccountLines(id: string) {
  const [rows, setRows] = useState<AccountLine[] | null>(linesCache.get(id) ?? null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const have = linesCache.get(id);
    if (have) { setRows(have); return; }
    if (!id) { setRows([]); return; }
    setRows(null);
    api<AccountLine[]>(`/v1/accounting/accounts/${id}/lines?from=2000-01-01`).then(
      (x) => { const ls = (Array.isArray(x) ? x : []).map((l) => ({ ...l, memo: plainMemo(l.memo) })); linesCache.set(id, ls); if (live) setRows(ls); },
      (x) => { if (live) { setErr(errText(x)); setRows([]); } },
    );
    return () => { live = false; };
  }, [id]);
  return { rows, err };
}

/** Manual journals waiting for a decision (drafts). */
export function useDrafts(tick: number) {
  const [rows, setRows] = useState<ManualJournal[] | null>(null);
  useEffect(() => {
    let live = true;
    api<ManualJournal[]>('/v1/accounting/journals?status=draft').then((x) => { if (live) setRows(x.filter((j) => j.status === 'draft')); }, () => { if (live) setRows([]); });
    return () => { live = false; };
  }, [tick]);
  return rows;
}

/** The VAT position of a month, from its documents, laid out like the return. */
export function useVatSummary(month: string) {
  const [s, setS] = useState<VatSummary | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setS(null); setErr(null);
    api<VatSummary>(`/v1/finance/vat-summary?from=${month}-01&to=${lastDayOf(month)}`).then((x) => { if (live) setS(x); }, (x) => { if (live) setErr(errText(x)); });
    return () => { live = false; };
  }, [month]);
  return { s, err };
}

/** A VAT month: from the loaded months, else asked for (an earlier year). */
export function useVatMonth(d: Data, month: string) {
  const have = d.vatMonths.find((v) => v.month === month) ?? null;
  const [v, setV] = useState<VatMonth | null>(have);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (have) { setV(have); return; }
    let live = true;
    api<VatMonth>(`/v1/accounting/vat-months/${month}`).then((x) => { if (live) setV(normVatMonth(x)); }, (x) => { if (live) setErr(errText(x)); });
    return () => { live = false; };
  }, [month, have]);
  return { v, err };
}

// ---- VAT months
/** The API gives dates (month '2026-11-01', end, returnDueOn); the pages key months as 'YYYY-MM' (the sample build already does). */
export const normVatMonth = (v: VatMonth): VatMonth => ({ ...v, month: String(v.month ?? '').slice(0, 7), end: String(v.end ?? '').slice(0, 10), returnDueOn: String(v.returnDueOn ?? '').slice(0, 10) });
/** none (real data only): an ended month with no VAT in the books and nothing closed; the database refuses to close it, so there is
 *  nothing to file and it is never late. */
export type VatStep = 'open' | 'none' | 'file' | 'pay' | 'paid';
export const vatStep = (v: VatMonth): VatStep => (!v.ended ? 'open'
  : !SAMPLE && !v.period && !v.ledgerOutputMinor && !v.ledgerInputMinor ? 'none'
  : !v.period || v.period.journalStatus !== 'posted' ? 'file' : v.period.leftMinor > 0 ? 'pay' : 'paid');
export const VSTEP: Record<VatStep, [WKey, Tone]> = { open: ['vOpen', 'info'], none: ['vNone', 'done'], file: ['vFile', 'warn'], pay: ['vPay', 'bad'], paid: ['vPaid', 'ok'] };
/** Credit carried between months (oldest first): a credit month adds to it; a month with tax due uses it first. */
export function carry(months: VatMonth[]) {
  const asc = [...months].sort((a, b) => a.month.localeCompare(b.month));
  const out = new Map<string, { creditIn: number; toPay: number; creditOut: number }>();
  let c = 0;
  for (const v of asc) {
    const due = v.ledgerDueMinor;
    const toPay = Math.max(0, due - c);
    const creditOut = due < 0 ? c - due : Math.max(0, c - due);
    out.set(v.month, { creditIn: c, toPay, creditOut });
    c = creditOut;
  }
  return out;
}
/** On real data closing a month writes a journal, so it is asked first (a click in a demo must not close a month by mistake). */
export const confirmClose = (text: string) => SAMPLE || (typeof window !== 'undefined' && window.confirm(text));
export const closeVatMonth = (month: string) => api<unknown>(`/v1/accounting/vat-months/${month}/close`, { method: 'POST', body: JSON.stringify({ post: false }) });

/** Sums of a list of leaf rows. */
export const sumRows = (rows: TrialBalanceRow[]) => rows.reduce((s, r) => ({ open: s.open + r.openingMinor, dr: s.dr + r.debitMinor, cr: s.cr + r.creditMinor, close: s.close + r.closingMinor }), { open: 0, dr: 0, cr: 0, close: 0 });
/** All leaf accounts under a row (itself when it is a leaf). */
export function leavesUnder(d: Data, id: string): TrialBalanceRow[] {
  const kids = d.tbAll.filter((r) => r.parentId === id);
  if (!kids.length) { const me = accOf(d, id); return me && me.isLeaf ? [me] : []; }
  return kids.flatMap((k) => leavesUnder(d, k.accountId));
}
