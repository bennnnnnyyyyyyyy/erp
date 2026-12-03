import { liveTo } from '../live/actions';
import type { AccountLine, LedgerEntry, TrialBalanceRow, VatMonth } from '@erp/shared';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { H, ListCfg, Tone } from '../kit/BxList';
import { Facts, Fields, type RecCfg } from '../kit/BxRecord';
import { plainEntry, plainMemo } from '../data';
import { money, whole } from '../Shell';
import { type Key, useT } from '../words';

// Accounting area of the new ERP screens (bx): journal entries, the chart of accounts with balances (trial balance) and VAT months,
// on the shared list and record pages. All of it is the real sample ledger (read only here: entries are posted by the documents).

const SRC: Record<string, [Key, Tone]> = { customer_invoice: ['srcSales', 'ok'], supplier_invoice: ['srcPurchases', 'info'], payment: ['srcPayments', 'done'], stock_move: ['srcStock', 'warn'], expense: ['srcExpenses', 'off'], manual_journal: ['srcManual', 'off'], vat_close: ['srcVat', 'off'] };
const src = (s: string) => SRC[s] ?? (['srcManual', 'off'] as [Key, Tone]);
const accLabel = (h: H, r: { name: string; nameAr: string | null } | undefined) => (r ? (h.ar ? r.nameAr ?? r.name : r.name) : '—');
const linkTo = (h: H, to: string, text: string) => <a href={to} onClick={(e) => { e.preventDefault(); e.stopPropagation(); h.go(to); }}>{text}</a>;

/** An entry's lines: the list of entries comes without them, so the page asks for this one entry. */
function EntryLines({ id, h }: { id: string; h: H }) {
  const { t } = useT();
  const [e, setE] = useState<LedgerEntry | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { let live = true; api<LedgerEntry>(`/v1/accounting/entries/${id}`).then((x) => live && setE(plainEntry(x)), (x) => live && setErr(String(x))); return () => { live = false; }; }, [id]);
  if (!e) return <p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p>;
  const lines = e.lines ?? [];
  const dr = lines.reduce((s, l) => s + l.debitMinor, 0); const cr = lines.reduce((s, l) => s + l.creditMinor, 0);
  return (
    <table className="bx-table bx-lines">
      <thead><tr><th scope="col">{t('code')}</th><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
      <tbody>{lines.map((l) => { const a = h.d.tbAll.find((r) => r.accountId === l.accountId); return <tr key={l.lineNo}><td className="bx-muted">{a?.code}</td><td>{a ? linkTo(h, `/bx/acc/accounts/${a.accountId}`, accLabel(h, a)) : l.accountId}</td><td className="bx-num">{l.debitMinor ? money(l.debitMinor) : ''}</td><td className="bx-num">{l.creditMinor ? money(l.creditMinor) : ''}</td></tr>; })}</tbody>
      <tfoot><tr><td colSpan={2}>{dr === cr ? t('balanced') : t('notBalanced')}</td><td className="bx-num">{money(dr)}</td><td className="bx-num">{money(cr)}</td></tr></tfoot>
    </table>
  );
}

export const entriesList: ListCfg<LedgerEntry> = {
  key: 'bxentries', title: 'journal', area: 'accounting', areaTo: '/bx/acc/entries',
  rows: (d) => d.entries, id: (e) => e.id, search: (e) => `${e.number} ${e.memo ?? ''}`,
  cols: [
    { k: 'number', label: 'number', get: (e) => e.number, sort: (e) => e.number },
    { k: 'date', label: 'date', get: (e, h) => h.f.date(e.entryDate), sort: (e) => e.entryDate },
    { k: 'memo', label: 'description', get: (e) => e.memo ?? '—' },
    { k: 'total', label: 'amount', get: (e) => money(e.totalMinor), sort: (e) => e.totalMinor, num: true },
  ],
  status: { get: (e) => e.sourceType, label: (s, h) => h.t(src(s)[0]), tone: (s) => src(s)[1], order: Object.keys(SRC) },
  facts: (e, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t(src(e.sourceType)[0])}</p><h2 className="bx-h2">{e.number}</h2></div></header>
      <Facts items={[{ label: h.t('date'), value: h.f.date(e.entryDate) }, { label: h.t('description'), value: e.memo ?? '—' }, { label: h.t('amount'), value: money(e.totalMinor) }]} />
    </>
  ),
  open: (e) => `/bx/acc/entries/${e.id}`,
  actions: [{ label: 'newJournal', icon: 'plus', primary: true, to: liveTo('/bx/soon/newJournal') }],
};

export const entryRecord: RecCfg<LedgerEntry> = {
  key: 'bxentry', area: 'accounting', areaTo: '/bx/acc/entries', list: 'journal', listTo: '/bx/acc/entries',
  find: (d, id) => d.entries.find((e) => e.id === id), all: (d) => d.entries, id: (e) => e.id,
  kicker: 'entry', title: (e) => `${e.number} · ${e.memo ?? ''}`,
  status: (_e, h) => ({ label: h.t('posted'), tone: 'done' }),
  next: (_e, h) => h.t('nextPosted'),
  summary: (e, h) => [{ label: 'date', value: h.f.date(e.entryDate) }, { label: 'amount', value: money(e.totalMinor) }, { label: 'source', value: h.t(src(e.sourceType)[0]) }, { label: 'currency', value: e.currency }],
  sections: (e, h) => [{ title: 'general', body: <Fields items={[{ label: h.t('date'), value: h.f.date(e.entryDate) }, { label: h.t('description'), value: e.memo ?? '—' }, { label: h.t('source'), value: h.t(src(e.sourceType)[0]) }, { label: h.t('currency'), value: e.currency }]} /> }],
  lines: (e, h) => <EntryLines id={e.id} h={h} />,
  side: (_e, h) => [{ title: 'rulesTitle', body: <p className="bx-small">{h.t('entryRules')}</p> }],
};

// Chart of accounts with balances (the trial balance, all of the sample's history).
const KIND: Record<string, [Key, Tone]> = { asset: ['kAsset', 'info'], liability: ['kLiability', 'warn'], equity: ['kEquity', 'done'], revenue: ['kRevenue', 'ok'], expense: ['kExpense', 'bad'] };
const kind = (k: string) => KIND[k] ?? (['kAsset', 'off'] as [Key, Tone]);
function AccountLines({ id, h }: { id: string; h: H }) {
  const { t } = useT();
  const [rows, setRows] = useState<AccountLine[] | null>(null);
  useEffect(() => { let live = true; api<AccountLine[]>(`/v1/accounting/accounts/${id}/lines?from=2000-01-01`).then((x) => live && setRows((Array.isArray(x) ? x : []).map((l) => ({ ...l, memo: plainMemo(l.memo) }))), () => live && setRows([])); return () => { live = false; }; }, [id]);
  if (!rows) return <p className="bx-muted">{t('loading')}</p>;
  const shown = rows.filter((r) => !r.isOpening).slice(-15).reverse();
  return shown.length ? (
    <table className="bx-table">
      <thead><tr><th scope="col">{t('date')}</th><th scope="col">{t('entry')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
      <tbody>{shown.map((r, i) => <tr key={r.lineId ?? i}><td className="bx-muted">{h.f.date(r.entryDate)}</td><td>{r.entryId ? linkTo(h, `/bx/acc/entries/${r.entryId}`, r.entryNumber ?? '') : '—'}</td><td>{r.memo ?? '—'}</td><td className="bx-num">{r.debitMinor ? money(r.debitMinor) : ''}</td><td className="bx-num">{r.creditMinor ? money(r.creditMinor) : ''}</td><td className="bx-num">{money(r.balanceMinor)}</td></tr>)}</tbody>
    </table>
  ) : <p className="bx-muted">{t('noMoves')}</p>;
}
const leafs = (d: { tbAll: TrialBalanceRow[] }) => d.tbAll.filter((r) => r.isLeaf);
export const accountsList: ListCfg<TrialBalanceRow> = {
  key: 'bxaccounts', title: 'trialBalance', area: 'accounting', areaTo: '/bx/acc/entries',
  rows: (d) => leafs(d), id: (r) => r.accountId, search: (r) => `${r.code} ${r.name} ${r.nameAr ?? ''}`,
  cols: [
    { k: 'code', label: 'code', get: (r) => r.code, sort: (r) => r.code },
    { k: 'name', label: 'account', get: (r, h) => accLabel(h, r), sort: (r) => r.name },
    { k: 'dr', label: 'debit', get: (r) => whole(r.debitMinor), sort: (r) => r.debitMinor, num: true, muted: true },
    { k: 'cr', label: 'credit', get: (r) => whole(r.creditMinor), sort: (r) => r.creditMinor, num: true, muted: true },
    { k: 'bal', label: 'balance', get: (r) => whole(r.closingMinor), sort: (r) => r.closingMinor, num: true },
  ],
  status: { get: (r) => r.kind, label: (s, h) => h.t(kind(s)[0]), tone: (s) => kind(s)[1], order: Object.keys(KIND) },
  facts: (r, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{r.code}</p><h2 className="bx-h2">{accLabel(h, r)}</h2></div></header>
      <Facts items={[{ label: h.t('kindCol'), value: h.t(kind(r.kind)[0]) }, { label: h.t('openingBal'), value: whole(r.openingMinor) }, { label: h.t('debit'), value: whole(r.debitMinor) }, { label: h.t('credit'), value: whole(r.creditMinor) }, { label: h.t('balance'), value: whole(r.closingMinor) }]} />
    </>
  ),
  open: (r) => `/bx/acc/accounts/${r.accountId}`,
  actions: [{ label: 'statements', icon: 'chart', primary: true, to: '/bx/reports' }],
};
export const accountRecord: RecCfg<TrialBalanceRow> = {
  key: 'bxaccount', area: 'accounting', areaTo: '/bx/acc/entries', list: 'trialBalance', listTo: '/bx/acc/accounts',
  find: (d, id) => leafs(d).find((r) => r.accountId === id), all: (d) => leafs(d), id: (r) => r.accountId,
  kicker: 'account', title: (r, h) => `${r.code} · ${accLabel(h, r)}`,
  status: (r, h) => ({ label: h.t(kind(r.kind)[0]), tone: kind(r.kind)[1] }),
  summary: (r) => [{ label: 'openingBal', value: whole(r.openingMinor) }, { label: 'debit', value: whole(r.debitMinor) }, { label: 'credit', value: whole(r.creditMinor) }, { label: 'balance', value: whole(r.closingMinor) }],
  sections: (r, h) => [
    { title: 'general', body: <Fields items={[{ label: h.t('code'), value: r.code }, { label: h.t('nameEn'), value: r.name }, { label: h.t('nameAr'), value: r.nameAr ?? '—' }, { label: h.t('kindCol'), value: h.t(kind(r.kind)[0]) }, { label: h.t('balance'), value: whole(r.closingMinor) }]} /> },
    { title: 'movements', open: true, body: <AccountLines id={r.accountId} h={h} /> },
  ],
  side: (r, h) => [{ title: 'balance', body: <Facts items={[{ label: h.t('openingBal'), value: whole(r.openingMinor) }, { label: h.t('balance'), value: whole(r.closingMinor) }]} /> }],
};

// VAT months: open, to file, to pay, paid.
const vatState = (v: VatMonth) => (!v.ended ? 'open' : !v.period || v.period.journalStatus !== 'posted' ? 'file' : v.period.leftMinor > 0 ? 'pay' : 'paid');
const VS: Record<string, [Key, Tone]> = { file: ['vFile', 'warn'], pay: ['vPay', 'bad'], open: ['vOpen', 'info'], paid: ['stPaid', 'ok'] };
export const vatList: ListCfg<VatMonth> = {
  key: 'bxvat', title: 'vatMonths', area: 'accounting', areaTo: '/bx/acc/entries',
  rows: (d) => d.vatMonths, id: (v) => v.month, search: (v, h) => `${v.month} ${h.f.month(v.month)}`,
  cols: [
    { k: 'month', label: 'month', get: (v, h) => h.f.month(v.month), sort: (v) => v.month },
    { k: 'out', label: 'vatOnSales', get: (v) => whole(v.ledgerOutputMinor), num: true, muted: true },
    { k: 'in', label: 'vatOnBuys', get: (v) => whole(v.ledgerInputMinor), num: true, muted: true },
    { k: 'due', label: 'vatDueCol', get: (v) => whole(v.ledgerDueMinor), sort: (v) => v.ledgerDueMinor, num: true },
    { k: 'by', label: 'returnBy', get: (v, h) => h.f.date(v.returnDueOn), muted: true },
  ],
  status: { get: (v) => vatState(v), label: (s, h) => h.t(VS[s]![0]), tone: (s) => VS[s]![1], order: ['file', 'pay', 'open', 'paid'], active: ['file', 'pay'] },
  total: (v) => v.ledgerDueMinor,
  facts: (v, h) => (
    <>
      <header className="bx-fact-head"><div><p className="bx-kicker">{h.t('vatMonth')}</p><h2 className="bx-h2">{h.f.month(v.month)}</h2></div></header>
      <Facts items={[{ label: h.t('vatOnSales'), value: whole(v.ledgerOutputMinor) }, { label: h.t('vatOnBuys'), value: whole(v.ledgerInputMinor) }, { label: h.t('vatDueCol'), value: whole(v.ledgerDueMinor) }, { label: h.t('returnBy'), value: h.f.date(v.returnDueOn) }]} />
    </>
  ),
  open: (v) => `/bx/acc/vat/${v.month}`,
  actions: [{ label: 'vatReport', icon: 'file', primary: true, to: liveTo('/bx/soon/vatReport') }],
};
export const vatRecord: RecCfg<VatMonth> = {
  key: 'bxvatmonth', area: 'accounting', areaTo: '/bx/acc/entries', list: 'vatMonths', listTo: '/bx/acc/vat',
  find: (d, id) => d.vatMonths.find((v) => v.month === id), all: (d) => d.vatMonths, id: (v) => v.month,
  kicker: 'vatMonth', title: (v, h) => h.f.month(v.month),
  status: (v, h) => ({ label: h.t(VS[vatState(v)]![0]), tone: VS[vatState(v)]![1] }),
  next: (v, h) => { const s = vatState(v); return s === 'file' ? h.t('nextVatFile', { date: h.f.date(v.returnDueOn) }) : s === 'pay' ? h.t('nextVatPay', { amount: whole(v.period?.leftMinor ?? 0) }) : s === 'open' ? h.t('nextVatOpen') : h.t('nextPaid'); },
  primary: (v) => (vatState(v) === 'file' ? { label: 'prepareReturn', icon: 'file', to: liveTo('/bx/soon/vatReport') } : vatState(v) === 'pay' ? { label: 'pay', icon: 'wallet', to: liveTo('/bx/soon/recordPayment') } : null),
  summary: (v, h) => [{ label: 'vatOnSales', value: whole(v.ledgerOutputMinor) }, { label: 'vatOnBuys', value: whole(v.ledgerInputMinor) }, { label: 'vatDueCol', value: whole(v.ledgerDueMinor) }, { label: 'returnBy', value: h.f.date(v.returnDueOn) }],
  sections: (v, h) => [
    { title: 'general', body: <Fields items={[{ label: h.t('month'), value: h.f.month(v.month) }, { label: h.t('vatOnSales'), value: whole(v.ledgerOutputMinor) }, { label: h.t('vatOnBuys'), value: whole(v.ledgerInputMinor) }, { label: h.t('vatDueCol'), value: <b>{whole(v.ledgerDueMinor)}</b> }, { label: h.t('returnBy'), value: h.f.date(v.returnDueOn) }, { label: h.t('paidSoFar'), value: v.period ? whole(v.period.paidMinor) : '—' }]} /> },
  ],
  side: (v, h) => [{ title: 'vatChecks', body: <Facts items={[{ label: h.t('vatDiff'), value: v.differenceMinor ? whole(v.differenceMinor) : h.t('none'), bad: !!v.differenceMinor }, { label: h.t('creditMonths'), value: v.creditStreak }]} /> }],
};
