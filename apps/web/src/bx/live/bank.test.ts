import type { TreasuryAccount, TrialBalanceRow } from '@erp/shared';
import { describe, expect, it, vi } from 'vitest';

// No DOM library here: the few browser globals the page modules read when they load, before they are imported.
vi.hoisted(() => {
  const store = new Map<string, string>();
  const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); }, clear: () => store.clear(), key: () => null, length: 0 };
  const g = globalThis as Record<string, unknown>;
  g.localStorage ??= ls; g.sessionStorage ??= ls;
  g.location ??= { pathname: '/', search: '', hash: '', href: 'http://localhost/', origin: 'http://localhost', hostname: 'localhost' };
  g.window ??= Object.assign(globalThis, { addEventListener: () => {}, removeEventListener: () => {}, matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) });
  g.document ??= { documentElement: { lang: 'en', dir: 'ltr', getAttribute: () => null, setAttribute: () => {}, classList: { add: () => {}, remove: () => {}, toggle: () => {} }, style: {} }, createElement: () => ({ style: {}, setAttribute: () => {}, appendChild: () => {} }), head: { appendChild: () => {} }, addEventListener: () => {}, querySelector: () => null };
  g.navigator ??= { language: 'en', userAgent: 'node' };
});
import { bankList } from '../areas/money';
import { type Data, SAMPLE, cashKindOf, cashRows } from '../data';

// Bank and cash on real data (bellvox-app, 3 Dec 2026: the page stayed empty three times). The answer of GET /v1/treasury/accounts as
// the API sends it (apps/api/src/modules/treasury/routes.ts loadAccounts; keys from the tester): a real company's chart does not keep
// its cash and banks under the sample chart's 11 codes, and an account with no movement is not in the trial balance yet.
const TREASURY: TreasuryAccount[] = [
  { id: 't1', code: 'BANK-MAIN', name: 'Main bank', nameAr: null, kind: 'bank', currency: 'EGP', branchId: null, ledgerAccountId: 'a-bank', bankName: 'CIB', bankAccountNo: '1234', active: true, balanceMinor: -395486100 },
  { id: 't2', code: 'CASH-MAIN', name: 'Main cash box', nameAr: null, kind: 'cash', currency: 'EGP', branchId: null, ledgerAccountId: 'a-cash', bankName: null, bankAccountNo: null, active: true, balanceMinor: 366994300 },
  { id: 't3', code: 'CARD-CLR', name: 'Card clearing', nameAr: null, kind: 'clearing', currency: 'EGP', branchId: null, ledgerAccountId: 'a-card', bankName: null, bankAccountNo: null, active: true, balanceMinor: 0 },
  { id: 't4', code: 'CHQ-IN', name: 'Cheques in', nameAr: null, kind: 'clearing', currency: 'EGP', branchId: null, ledgerAccountId: 'a-chqin', bankName: null, bankAccountNo: null, active: true, balanceMinor: 0 },
  { id: 't5', code: 'CHQ-OUT', name: 'Cheques out', nameAr: null, kind: 'clearing', currency: 'EGP', branchId: null, ledgerAccountId: 'a-chqout', bankName: null, bankAccountNo: null, active: true, balanceMinor: 0 },
  { id: 't6', code: 'OTHER-CLR', name: 'Other clearing', nameAr: null, kind: 'clearing', currency: 'EGP', branchId: null, ledgerAccountId: 'a-other', bankName: null, bankAccountNo: null, active: true, balanceMinor: 0 },
] as TreasuryAccount[];
const row = (accountId: string, code: string, name: string, closingMinor: number): TrialBalanceRow => ({ accountId, code, name, nameAr: null, kind: 'asset', parentId: null, isLeaf: true, currency: 'EGP', openingMinor: 0, debitMinor: 0, creditMinor: 0, closingMinor });
// Unified chart codes (no 11 prefix); the four clearing accounts have no line in the trial balance yet.
const TB: TrialBalanceRow[] = [row('a-bank', '1213', 'Banks', -395486100), row('a-cash', '1211', 'Cash on hand', 366994300), row('a-recv', '1221', 'Customers', 100)];
const data = (treasury: TreasuryAccount[]) => ({ tbAll: TB, treasury } as unknown as Data);

describe('bank and cash on real data', () => {
  it('runs as the real-data build in tests', () => {
    expect(SAMPLE).toBe(false);
  });
  it('lists every treasury account, even one the trial balance does not have', () => {
    const rows = bankList.rows(data(TREASURY));
    expect(rows).toHaveLength(6);
    expect(rows.map((r) => r.accountId).sort()).toEqual(['a-bank', 'a-card', 'a-cash', 'a-chqin', 'a-chqout', 'a-other']);
    // Balances from the books where there is a line, else the treasury's own.
    expect(rows.find((r) => r.accountId === 'a-cash')?.closingMinor).toBe(366994300);
    expect(rows.find((r) => r.accountId === 'a-card')?.closingMinor).toBe(0);
  });
  it('gives each account its own kind', () => {
    const d = data(TREASURY);
    expect(cashRows(d).map((r) => cashKindOf(d, r))).toEqual(['bank', 'cash', 'clearing', 'clearing', 'clearing', 'clearing']);
  });
  it('never lists customers or other assets', () => {
    expect(bankList.rows(data(TREASURY)).some((r) => r.accountId === 'a-recv')).toBe(false);
  });
});
