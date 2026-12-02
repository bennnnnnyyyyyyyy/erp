import type { TrialBalanceRow } from '@erp/shared';
import type { ReactNode } from 'react';
import { whole } from '../../Shell';
import { useFmt } from '../../Shell';
import { useW } from '../kit';
import type { AltProps } from '../kit';
import { accName, accountsOf, bankState, type BankState, daysAgo, DAY, type Payment, sum } from './facts';
import { WORDS } from './words';
import { WM2B } from './wordsM2B';
import './m2b.css';

// Shared pieces of the round-2 versions of "Bank and cash" (G, H, I) and "A bank account" (G, H, I).
// The rule on these pages: every figure names its source. Three sources exist:
//  - the books (the trial balance, d.tbAll; and the account's book lines),
//  - the sample payments (payments() in bx/areas/money.tsx: one per paid invoice or bill),
//  - the sample bank (bankState in facts.ts: a plain clearing rule plus a sample bank fee).
// Where the books and the sample payments differ, one line says by how much and why.

const W = { ...WORDS, ...WM2B };
export function useM2() {
  const { t, ar } = useW(W);
  const f = useFmt();
  return { t, ar, f };
}
export type M2 = ReturnType<typeof useM2>;
export type M2Key = keyof typeof W;

export type Acc = { r: TrialBalanceRow; s: BankState };
export const accsOf = (d: AltProps['d']): Acc[] => accountsOf(d).map((r) => ({ r, s: bankState(d, r) }));
export const nameOf = (m: M2, r: TrialBalanceRow) => accName(r, r.code, m.ar);
export const accTo = (r: TrialBalanceRow) => `/bx/money/bank/${r.accountId}`;
export const EGP = (minor: number) => whole(minor);

/** Sample cash limits for a cash box (not a real policy): above the top, deposit the rest in the bank; below the floor, top it up. */
export const CASH_LIMIT = { topMinor: 4_000_000, floorMinor: 500_000 };

/** A line waiting to be matched with the bank statement: a sample payment since the last match, or a bank line not in our books. */
export type ToMatch = { id: string; date: string; minor: number; who: string; ref: string; to?: string; onBank: boolean; fee: boolean };
export function toMatchOf(m: M2, a: Acc, cleared: (p: Payment) => boolean): ToMatch[] {
  const pays: ToMatch[] = a.s.since.map((p) => ({ id: p.id, date: p.date, minor: p.dir === 'in' ? p.amountMinor : -p.amountMinor, who: p.party, ref: p.number, to: `/bx/money/payments/${p.id}`, onBank: cleared(p), fee: false }));
  const fees: ToMatch[] = a.s.bankOnly.map((b) => ({ id: b.id, date: b.date, minor: b.amountMinor, who: m.t('bankFee'), ref: m.t('bankLine'), onBank: true, fee: true }));
  return [...pays, ...fees].sort((x, y) => x.date.localeCompare(y.date));
}

/** What needs someone on an account, in one verdict: tone, a word, and a sentence. */
export type Verdict = { tone: 'bad' | 'warn' | 'ok'; word: M2Key; text: string; needs: boolean };
export function verdictOf(m: M2, a: Acc): Verdict {
  const { r, s } = a;
  if (r.closingMinor < 0) return { tone: 'bad', word: 'vBelowZero', text: m.t('vBelowZeroT', { amt: EGP(-r.closingMinor) }), needs: true };
  if (s.cash) {
    if (r.closingMinor > CASH_LIMIT.topMinor) return { tone: 'warn', word: 'vCashHigh', text: m.t('vCashHighT', { amt: EGP(r.closingMinor - CASH_LIMIT.topMinor), top: EGP(CASH_LIMIT.topMinor) }), needs: true };
    if (r.closingMinor < CASH_LIMIT.floorMinor) return { tone: 'warn', word: 'vCashLow', text: m.t('vCashLowT', { floor: EGP(CASH_LIMIT.floorMinor) }), needs: true };
    return { tone: 'ok', word: 'vCashOk', text: m.t('vCashOkT', { top: EGP(CASH_LIMIT.topMinor) }), needs: false };
  }
  const age = daysAgo(s.matchedAt);
  if (s.toMatch > 0) return { tone: 'warn', word: 'vToMatch', text: m.t(age > 30 ? 'vToMatchOldT' : 'vToMatchT', { n: s.toMatch, days: age }), needs: true };
  return { tone: 'ok', word: 'vMatched', text: m.t('vMatchedT', { date: m.f.date(s.matchedAt) }), needs: false };
}
export const VerdictBadge = ({ m, v }: { m: M2; v: Verdict }) => (
  <span className={`bx-badge bx-badge-${v.tone}`}><span aria-hidden="true">{v.tone === 'ok' ? '✓ ' : '! '}</span>{m.t(v.word)}</span>
);

/** The small tag that says where a figure comes from. */
export const Src = ({ m, k }: { m: M2; k: 'books' | 'pays' | 'bank' }) => (
  <span className={`xm2b-src xm2b-src-${k}`}>{m.t(k === 'books' ? 'srcBooks' : k === 'pays' ? 'srcPays' : 'srcBank')}</span>
);

/** Books against sample payments, for a set of accounts: the figures and the one reconciling sentence. */
export function reconOf(accs: Acc[]) {
  const bookIn = sum(accs, (a) => a.r.debitMinor), bookOut = sum(accs, (a) => a.r.creditMinor);
  const ps = accs.flatMap((a) => a.s.ps);
  const payIn = sum(ps.filter((p) => p.dir === 'in'), (p) => p.amountMinor), payOut = sum(ps.filter((p) => p.dir === 'out'), (p) => p.amountMinor);
  return { bookIn, bookOut, payIn, payOut, dIn: bookIn - payIn, dOut: bookOut - payOut };
}
export type Recon = ReturnType<typeof reconOf>;
export function ReconLine({ m, x, part, why: whyOver }: { m: M2; x: Recon; part?: string; why?: string }) {
  const same = x.dIn === 0 && x.dOut === 0;
  const booksMore = x.dIn >= 0 && x.dOut >= 0, paysMore = x.dIn <= 0 && x.dOut <= 0;
  const why = same ? '' : whyOver ? whyOver : booksMore ? m.t('whyBooksMore') : paysMore ? m.t('whyPaysMore') : `${m.t('whyBooksMore')} ${m.t('whyPaysMore')}`;
  return (
    <p className="xm2b-recon" role="note" data-part={part}>
      <b>{m.t('reconHead')}</b>{' '}
      {same ? m.t('reconSame') : m.t('reconLine', { bi: EGP(x.bookIn), pi: EGP(x.payIn), di: EGP(Math.abs(x.dIn)), bo: EGP(x.bookOut), po: EGP(x.payOut), dout: EGP(Math.abs(x.dOut)) })}{' '}
      {why}
    </p>
  );
}

/** Books against the bank (sample): the books' balance, what the bank says, and what makes the difference. */
export function BankLine({ m, accs }: { m: M2; accs: Acc[] }) {
  const banks = accs.filter((a) => !a.s.cash);
  if (!banks.length) return null;
  const books = sum(banks, (a) => a.r.closingMinor), says = sum(banks, (a) => a.s.bankSays ?? 0);
  const unc = banks.flatMap((a) => a.s.uncleared), only = banks.flatMap((a) => a.s.bankOnly);
  return (
    <p className="xm2b-recon xm2b-recon-bank" role="note">
      <b>{m.t('bankLineHead')}</b>{' '}
      {books === says ? m.t('bankLineSame') : m.t('bankLineT', { books: EGP(books), says: EGP(says), diff: EGP(Math.abs(books - says)), n: unc.length, unc: EGP(Math.abs(sum(unc, (p) => (p.dir === 'in' ? p.amountMinor : -p.amountMinor)))), fee: EGP(Math.abs(sum(only, (b) => b.amountMinor))) })}
    </p>
  );
}

/** Days from today to an ISO date (negative when it is past). */
export const daysTo = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / DAY);

/** A figure with its label and source, in a definition list. */
export const Fig = ({ label, value, src, big = false }: { label: ReactNode; value: ReactNode; src?: ReactNode; big?: boolean }) => (
  <div className={big ? 'xm2b-fig xm2b-fig-big' : 'xm2b-fig'}><dt>{label}</dt><dd className="bx-num">{value}</dd>{src ? <dd className="xm2b-fig-src">{src}</dd> : null}</div>
);
