import { liveTo } from '../live/actions';
import type { TrialBalanceRow } from '@erp/shared';
import { cashKindOf, cashRows, type Data, SAMPLE } from '../data';
import { livePayments, LiveSync, useLiveMoney } from '../live/money';
import { MoneyNote } from '../live/MoneyNote';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import { money, whole } from '../Shell';
import { bills } from './purchasing';
import { invoices } from './sales';

// Money area of the new ERP screens (bx): payments (in and out) and bank and cash accounts, on the shared list and record pages.
// The sample build keeps no payments: every paid invoice has a payment in, every paid bill a payment out (sample, marked). The
// accounts and their balances are the real sample ledger (trial balance, accounts under 11).

const DAY = 86_400_000;
export type Payment = { id: string; number: string; dir: 'in' | 'out'; party: string; partyTo: string; docNumber: string; docTo: string; date: string; amountMinor: number; method: 'bank' | 'cash' | 'cheque'; accountCode: string };
/** The payments: sample payments in the sample build; on real data, the company's own (bx/live/money.ts). */
export function payments(d: Data): Payment[] {
  return SAMPLE ? samplePayments(d) : livePayments(d);
}
function samplePayments(d: Data): Payment[] {
  // One payment in for every invoice with money paid on it (in full or in part), for what was paid, on the day it was paid.
  const ins: Payment[] = invoices(d).filter((i) => i.paidMinor > 0).map((i, k) => ({
    id: `pin-${i.id}`, number: `RCV-${i.number.slice(4)}`, dir: 'in', party: d.customers.find((c) => c.id === i.customerId)?.name ?? i.customerId, partyTo: `/bx/sales/customers/${i.customerId}`,
    docNumber: i.number, docTo: `/bx/sales/invoices/${i.id}`, date: i.paidAt ?? i.date, amountMinor: i.paidMinor,
    method: k % 5 === 3 ? 'cheque' : k % 7 === 6 ? 'cash' : 'bank', accountCode: k % 7 === 6 ? '1101' : '1102',
  }));
  const outs: Payment[] = bills(d).filter((b) => b.paidMinor > 0).map((b) => ({
    id: `pout-${b.id}`, number: `PAY-${b.number.slice(5)}`, dir: 'out', party: d.suppliers.find((s) => s.id === b.supplierId)?.name ?? b.supplierId, partyTo: `/bx/buy/suppliers/${b.supplierId}`,
    docNumber: b.number, docTo: `/bx/buy/bills/${b.id}`, date: b.paidAt ?? b.date, amountMinor: b.paidMinor,
    method: 'bank', accountCode: '1102',
  }));
  return [...ins, ...outs].sort((a, b) => b.date.localeCompare(a.date));
}
/** Cash boxes and bank accounts: the sample chart's 11 accounts, or on real data the treasury accounts' ledger accounts (bx/data.ts). */
const accountsOf = (d: Data) => cashRows(d);
const accName = (h: H, r: TrialBalanceRow | undefined, code: string) => (r ? (h.ar ? r.nameAr ?? r.name : r.name) : code);
const linkTo = (h: H, to: string, text: string) => <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); h.go(to); }}>{text}</a>;
const dirLabel = (s: string, h: H) => h.t(s === 'in' ? 'payIn' : 'payOut');
const dirTone = (s: string): Tone => (s === 'in' ? 'ok' : 'info');
const signed = (p: Payment) => (p.dir === 'in' ? p.amountMinor : -p.amountMinor);

export const paymentsList: ListCfg<Payment> = {
  key: 'bxpayments', title: 'payments', area: 'money', areaTo: '/bx/money/payments',
  rows: (d) => payments(d), id: (p) => p.id, search: (p) => `${p.number} ${p.party} ${p.docNumber}`,
  cols: [
    { k: 'number', label: 'number', get: (p) => p.number, sort: (p) => p.number },
    { k: 'party', label: 'paidByTo', get: (p) => p.party, sort: (p) => p.party },
    { k: 'doc', label: 'forDoc', get: (p) => p.docNumber, muted: true },
    { k: 'date', label: 'date', get: (p, h) => h.f.date(p.date), sort: (p) => p.date },
    { k: 'amount', label: 'amount', get: (p) => <span className={p.dir === 'in' ? 'bx-good' : undefined}>{p.dir === 'in' ? '+' : '−'} {money(p.amountMinor)}</span>, sort: (p) => signed(p), num: true },
  ],
  status: { get: (p) => p.dir, label: dirLabel, tone: dirTone, order: ['in', 'out'] },
  total: (p) => signed(p),
  facts: (p, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{dirLabel(p.dir, h)}</p><h2 className="bx-h2">{p.number}</h2></div></header>
      <Facts items={[{ label: h.t('paidByTo'), value: p.party }, { label: h.t('amount'), value: money(p.amountMinor) }, { label: h.t('date'), value: h.f.date(p.date) }, { label: h.t('method'), value: h.t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque') }, { label: h.t('forDoc'), value: p.docNumber }]} />
    </>
  ),
  open: (p) => `/bx/money/payments/${p.id}`,
  actions: [{ label: 'recordPayment', icon: 'plus', primary: true, to: liveTo('/bx/soon/recordPayment') }],
  // On real data the list redraws when the payments arrive (they come after the page data).
  ...(SAMPLE ? {} : { band: (_rows: Payment[], h: H) => <MoneyNote reload={h.reload} /> }),
};

export const paymentRecord: RecCfg<Payment> = {
  key: 'bxpayment', area: 'money', areaTo: '/bx/money/payments', list: 'payments', listTo: '/bx/money/payments',
  find: (d, id) => {
    // biome-ignore lint/correctness/useHookAtTopLevel: called once per draw from BxRecord's find; SAMPLE never changes while the app runs
    if (!SAMPLE) useLiveMoney();
    return payments(d).find((p) => p.id === id);
  },
  all: (d) => payments(d), id: (p) => p.id,
  kicker: 'payment', title: (p) => `${p.number} · ${p.party}`,
  status: (p, h) => ({ label: dirLabel(p.dir, h), tone: dirTone(p.dir) }),
  next: (p, h) => h.t(p.dir === 'in' ? 'nextPayIn' : 'nextPayOut', { doc: p.docNumber }),
  primary: (p) => ({ label: 'openDoc', icon: 'file', to: p.docTo }),
  summary: (p, h) => [{ label: 'paidByTo', value: p.party }, { label: 'amount', value: money(p.amountMinor) }, { label: 'date', value: h.f.date(p.date) }, { label: 'method', value: h.t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque') }],
  sections: (p, h) => { const acc = h.d.tbAll.find((r) => r.code === p.accountCode); return [
    { title: 'general', body: <Fields items={[{ label: h.t('paidByTo'), value: linkTo(h, p.partyTo, p.party) }, { label: h.t('amount'), value: money(p.amountMinor) }, { label: h.t('date'), value: h.f.date(p.date) }, { label: h.t('method'), value: h.t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque') }, { label: h.t('account'), value: acc ? linkTo(h, `/bx/money/bank/${acc.accountId}`, accName(h, acc, p.accountCode)) : p.accountCode }, { label: h.t('forDoc'), value: linkTo(h, p.docTo, p.docNumber) }]} /> },
  ]; },
  // The sample entry names sample accounts; a real payment's entry is on the ledger (hidden on real data).
  side: (p, h) => (!SAMPLE ? [] : [{ title: 'entryTitle', body: <Facts items={p.dir === 'in' ? [{ label: h.t('debitAcc', { acc: p.accountCode }), value: money(p.amountMinor) }, { label: h.t('creditAcc', { acc: '1201' }), value: money(p.amountMinor) }] : [{ label: h.t('debitAcc', { acc: '2101' }), value: money(p.amountMinor) }, { label: h.t('creditAcc', { acc: p.accountCode }), value: money(p.amountMinor) }]} /> }]),
  note: (_p, h) => (SAMPLE ? h.t('samplePayment') : null),
};

export const bankList: ListCfg<TrialBalanceRow> = {
  key: 'bxbank', title: 'bank', area: 'money', areaTo: '/bx/money/payments',
  rows: (d) => accountsOf(d), id: (r) => r.accountId, search: (r) => `${r.code} ${r.name} ${r.nameAr ?? ''}`,
  // On real data the accounts come from the treasury list, which loads after the page: draw again when it arrives.
  band: SAMPLE ? undefined : (_rows, h) => <LiveSync reload={h.reload} />,
  cols: [
    { k: 'name', label: 'account', get: (r, h) => accName(h, r, r.code), sort: (r) => r.name },
    { k: 'code', label: 'code', get: (r) => r.code, muted: true },
    { k: 'in', label: 'moneyIn', get: (r) => whole(r.debitMinor), num: true, muted: true },
    { k: 'out', label: 'moneyOut', get: (r) => whole(r.creditMinor), num: true, muted: true },
    { k: 'bal', label: 'balance', get: (r) => whole(r.closingMinor), sort: (r) => r.closingMinor, num: true },
  ],
  status: { get: (r, d) => cashKindOf(d, r), label: (s, h) => h.t(s === 'cash' ? 'mCash' : s === 'clearing' ? 'mClearing' : 'mBankAcc'), tone: () => 'done', order: ['bank', 'cash', 'clearing'] },
  total: (r) => r.closingMinor,
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{r.code}</p><h2 className="bx-h2">{accName(h, r, r.code)}</h2></div></header>
      <Facts items={[{ label: h.t('balance'), value: whole(r.closingMinor) }, { label: h.t('openingBal'), value: whole(r.openingMinor) }, { label: h.t('moneyIn'), value: whole(r.debitMinor) }, { label: h.t('moneyOut'), value: whole(r.creditMinor) }]} />
    </>
  ),
  open: (r) => `/bx/money/bank/${r.accountId}`,
  actions: [{ label: 'reconcile', icon: 'check', primary: true, to: liveTo('/bx/soon/reconcile') }],
};

export const bankRecord: RecCfg<TrialBalanceRow> = {
  key: 'bxbankacc', area: 'money', areaTo: '/bx/money/payments', list: 'bank', listTo: '/bx/money/bank',
  find: (d, id) => accountsOf(d).find((r) => r.accountId === id), all: (d) => accountsOf(d), id: (r) => r.accountId,
  kicker: 'account', title: (r, h) => `${r.code} · ${accName(h, r, r.code)}`,
  next: (_r, h) => h.t('nextReconcile'),
  primary: () => ({ label: 'reconcile', icon: 'check', to: liveTo('/bx/soon/reconcile') }),
  summary: (r) => [{ label: 'balance', value: whole(r.closingMinor) }, { label: 'openingBal', value: whole(r.openingMinor) }, { label: 'moneyIn', value: whole(r.debitMinor) }, { label: 'moneyOut', value: whole(r.creditMinor) }],
  sections: (r, h) => {
    const ps = payments(h.d).filter((p) => p.accountCode === r.code).slice(0, 15);
    return [
      { title: 'general', body: <Fields items={[{ label: h.t('account'), value: accName(h, r, r.code) }, { label: h.t('code'), value: r.code }, { label: h.t('currency'), value: r.currency }, { label: h.t('balance'), value: whole(r.closingMinor) }]} /> },
      { title: 'payments', open: true, body: ps.length ? <table className="bx-table bx-table-rows"><tbody>{ps.map((p) => <tr key={p.id} onClick={() => h.go(`/bx/money/payments/${p.id}`)}><td>{linkTo(h, `/bx/money/payments/${p.id}`, p.number)}</td><td>{p.party}</td><td className="bx-muted">{h.f.date(p.date)}</td><td className={`bx-num ${p.dir === 'in' ? 'bx-good' : ''}`}>{p.dir === 'in' ? '+' : '−'} {money(p.amountMinor)}</td></tr>)}</tbody></table> : <p className="bx-muted">{h.t('noMoves')}</p> },
    ];
  },
  side: (r, h) => [{ title: 'balance', body: <Facts items={[{ label: h.t('balance'), value: whole(r.closingMinor) }, { label: h.t('openingBal'), value: whole(r.openingMinor) }]} /> }],
};
