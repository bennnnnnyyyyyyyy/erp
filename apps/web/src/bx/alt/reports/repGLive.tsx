import type { ReactNode } from 'react';
import { type FinancialLine, STATEMENT_LINE_LABELS } from '@erp/shared';
import { tr } from '../../../lib/i18n';
import { type Data, itemOf } from '../../data';
import { Icon } from '../../icons';
import { AGE_BUCKETS, type AgeingRow, ageTotals, type LiveReports, reloadLiveReports, type SalesRow, useLiveReports } from '../../live/reports';
import { type Go, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type Key, useT } from '../../words';
import { type AltProps, Fold, useW } from '../kit';
import { AGE_BANDS, change, share, sum } from './calc';
import { type LiveId, type LiveRep, liveRepOf, say } from './liveLib';
import { type Story, story, type Todo, topN } from './repG';
import { NoReport, type Step, useRun, Waterfall } from './ui';
import { XW } from './words';
import { type LK, LW } from './wordsLive';

// Report page G ("story") on real data (bellvox-app): the same layout as the sample page (repG.tsx): a summary in plain words, a
// waterfall, what you can do, the figures folded at the end. The figures come from the real statements, trial balance, ageing and
// gross margin (live/reports.ts); VAT from the VAT months already loaded. No last-year or forecast figure unless the API gives it
// (the income statement's own comparison with the same days last year). A report that failed to load says so; nothing is invented.

type W = (k: Key | LK, v?: Record<string, string | number>) => string;
type LiveStory = Story & { table?: ReactNode; note?: string };
const abs = (m: number) => whole(Math.abs(m));
const lineName = (l: FinancialLine) => tr(STATEMENT_LINE_LABELS[l]);
const nm = (ar: boolean, a: { name: string; nameAr: string | null }) => (ar ? a.nameAr ?? a.name : a.name);

function ageStory(dir: 'in' | 'out', rows: AgeingRow[], w: W, xt: (k: keyof typeof XW) => string): LiveStory {
  const x = ageTotals(rows);
  const party = (r: AgeingRow) => r.partyName || (dir === 'out' && !r.partyId ? w('lvNoSupplier') : '—');
  const lateOf = (r: AgeingRow) => r.totalMinor - r.buckets.not_due;
  const top = x.lateRows[0];
  const lines = !rows.length ? [w('agNone')] : [
    x.late ? w(dir === 'in' ? 'aiL1' : 'aoL1', { total: whole(x.total), late: whole(x.late), pct: share(x.late, x.total) }) : w(dir === 'in' ? 'aiL1ok' : 'aoL1ok', { total: whole(x.total) }),
    ...(top ? [w('agMost', { name: party(top), amt: whole(lateOf(top)) })] : []),
    w(dir === 'in' ? 'aiL2' : 'aoL2', { n: x.lateRows.length, all: rows.length }),
  ];
  const link = (r: AgeingRow) => (r.partyId ? (dir === 'in' ? `/bx/sales/customers/${r.partyId}` : `/bx/buy/suppliers/${r.partyId}`) : dir === 'in' ? '/bx/sales/customers' : '/bx/buy/suppliers');
  const todo: Todo[] = x.lateRows.slice(0, 6).map((r, i) => ({
    k: `${r.partyId ?? 'none'}-${i}`, text: w(dir === 'in' ? 'lvTodoRemind' : 'lvTodoPay', { name: party(r), amt: whole(lateOf(r)) }), to: link(r),
    tone: r.buckets['31_60'] + r.buckets['61_90'] + r.buckets.over_90 > 0 ? 'bad' : 'warn',
  }));
  if (!todo.length) todo.push({ k: 'all', text: w(dir === 'in' ? 'lvTodoCustomers' : 'lvTodoSuppliers'), to: dir === 'in' ? '/bx/sales/customers' : '/bx/buy/suppliers' });
  return {
    lines, tone: x.late ? 'bad' : rows.length ? 'ok' : 'info', chartTitle: xt('ageSplit'), todo,
    steps: rows.length ? [...AGE_BANDS.map((b, i) => ({ k: b, label: xt(b), value: x.bands[i]! })).filter((s) => s.value), { k: 'tot', label: w(dir === 'in' ? 'lvOwedToYou' : 'lvYouOwe'), value: x.total, total: true }] : [],
    table: rows.length ? (
      <table className="bx-table xr-tbl">
        <thead><tr><th scope="col">{w('lvParty')}</th>{AGE_BANDS.map((b) => <th key={b} scope="col" className="bx-num">{xt(b)}</th>)}<th scope="col" className="bx-num">{w('lvTotal')}</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={`${r.partyId ?? 'none'}-${i}`}><td>{party(r)}</td>{AGE_BUCKETS.map((b, j) => <td key={b} className={`bx-num${j > 0 && r.buckets[b] ? ' bx-bad' : ''}`}>{r.buckets[b] ? whole(r.buckets[b]) : '—'}</td>)}<td className="bx-num"><b>{whole(r.totalMinor)}</b></td></tr>)}</tbody>
        <tfoot><tr><td>{w('lvTotal')}</td>{x.bands.map((v, i) => <td key={AGE_BUCKETS[i]} className="bx-num">{whole(v)}</td>)}<td className="bx-num">{whole(x.total)}</td></tr></tfoot>
      </table>
    ) : undefined,
  };
}

function liveStory(id: LiveId, r: LiveReports, d: Data, w: W, xt: (k: keyof typeof XW) => string, ar: boolean, f: ReturnType<typeof useFmt>, goTo: Go): LiveStory | null {
  switch (id) {
    case 'income': {
      if (!r.income) return null;
      const s = r.income.now, p = r.income.prior;
      const sec = (l: FinancialLine) => s.sections.find((x) => x.line === l);
      const tot = (l: FinancialLine) => sec(l)?.totalMinor ?? 0;
      const rev = tot('revenue');
      const cp = p ? change(rev, p.sections.find((x) => x.line === 'revenue')?.totalMinor ?? 0) : null;
      if (!s.sections.some((x) => x.rows.length)) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }] };
      const lines = [
        cp === null ? w('incL1', { rev: whole(rev) }) : w('incL1c', { rev: whole(rev), pct: Math.abs(cp), dir: cp >= 0 ? w('lvUp') : w('lvDown') }),
        w('incL2', { gp: whole(s.grossProfitMinor), m: share(s.grossProfitMinor, rev) }),
        s.netProfitMinor >= 0 ? w('incL3', { net: whole(s.netProfitMinor) }) : w('incL3loss', { net: abs(s.netProfitMinor) }),
      ];
      const opex = (sec('operating_expenses')?.rows ?? []).filter((a) => a.amountMinor).map((a) => ({ k: a.accountId ?? a.name, label: nm(ar, a), value: -a.amountMinor }));
      const steps: Step[] = [
        { k: 'rev', label: w('kRevenue'), value: rev, total: true },
        ...(tot('cost_of_sales') ? [{ k: 'cogs', label: w('costOfGoods'), value: -tot('cost_of_sales') }] : []),
        { k: 'gp', label: w('grossProfit'), value: s.grossProfitMinor, total: true },
        ...(tot('other_income') ? [{ k: 'oi', label: lineName('other_income'), value: tot('other_income') }] : []),
        ...topN(opex, 4, w('lvOtherCosts')),
        ...(tot('finance_costs') ? [{ k: 'fin', label: lineName('finance_costs'), value: -tot('finance_costs') }] : []),
        ...(tot('income_tax') ? [{ k: 'tax', label: lineName('income_tax'), value: -tot('income_tax') }] : []),
        { k: 'net', label: s.netProfitMinor < 0 ? w('lvNetLoss') : w('netProfit'), value: s.netProfitMinor, total: true },
      ];
      return {
        lines, tone: s.netProfitMinor < 0 ? 'bad' : 'ok', chartTitle: xt('wfIncome'), steps,
        todo: [{ k: 'margin', text: w('lvTodoMargin'), to: '/bx/reports/margin' }, { k: 'accounts', text: w('lvTodoAccounts'), to: '/bx/acc/accounts' }, { k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }],
      };
    }
    case 'balance': {
      const b = r.balance;
      if (!b) return null;
      if (!b.assets.some((x) => x.rows.length) && !b.claims.some((x) => x.rows.length)) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }] };
      const cash = b.assets.find((x) => x.line === 'cash')?.totalMinor ?? 0;
      const lines = [
        w('balL1', { own: whole(b.totalAssetsMinor), owe: whole(b.totalLiabilitiesMinor), worth: whole(b.totalEquityMinor) }),
        w('balL2', { cash: whole(cash), pct: share(cash, b.totalAssetsMinor) }),
        b.differenceMinor ? w('balancesOff', { diff: abs(b.differenceMinor) }) : w('balancesOk'),
        w('balOwe'),
      ];
      return {
        lines, tone: b.differenceMinor || b.totalEquityMinor < 0 ? 'bad' : 'ok', chartTitle: xt('wfBalance'),
        steps: [
          ...b.assets.filter((x) => x.totalMinor).map((x) => ({ k: x.line, label: lineName(x.line), value: x.totalMinor })),
          { k: 'own', label: w('lvWhatYouOwn'), value: b.totalAssetsMinor, total: true },
          ...b.claims.filter((x) => x.line !== 'equity' && x.totalMinor).map((x) => ({ k: x.line, label: lineName(x.line), value: -x.totalMinor })),
          { k: 'worth', label: w('lvOwners'), value: b.totalEquityMinor, total: true },
        ],
        todo: [{ k: 'aged', text: w('lvTodoAged'), to: '/bx/reports/aged' }, { k: 'tb', text: w('lvTodoAccounts'), to: '/bx/acc/accounts' }, ...(b.differenceMinor ? [{ k: 'fix', text: w('lvTodoEntries'), to: '/bx/acc/entries', tone: 'bad' as const }] : [])],
      };
    }
    case 'cashflow': {
      const c = r.cashFlow;
      if (!c) return null;
      const wc = c.operatingTotalMinor - c.netProfitMinor;
      if (!c.openingCashMinor && !c.closingCashMinor && !c.netChangeMinor) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'bank', text: w('lvTodoBank'), to: '/bx/money/bank' }] };
      const lines = [
        w('cfL1', { start: whole(c.openingCashMinor), end: whole(c.closingCashMinor) }),
        w('cfL2', { op: whole(c.operatingTotalMinor), p: whole(c.netProfitMinor) }),
        w('cfL3', { inv: whole(c.investingTotalMinor), fin: whole(c.financingTotalMinor) }),
        ...(c.differenceMinor ? [w('cfOff', { diff: abs(c.differenceMinor) })] : []),
      ];
      const parts = [...c.operating, ...c.investing, ...c.financing].flatMap((l) => l.rows.map((x) => ({ line: l.line, ...x })));
      return {
        lines, tone: c.differenceMinor ? 'bad' : c.closingCashMinor < c.openingCashMinor ? 'info' : 'ok', chartTitle: w('lvCashFlow'),
        steps: [
          { k: 'start', label: w('lvCashStart'), value: c.openingCashMinor, total: true },
          ...(c.netProfitMinor ? [{ k: 'p', label: w('lvProfit'), value: c.netProfitMinor }] : []),
          ...(wc ? [{ k: 'wc', label: w('lvWorking'), value: wc }] : []),
          ...(c.investingTotalMinor ? [{ k: 'inv', label: w('lvInvesting'), value: c.investingTotalMinor }] : []),
          ...(c.financingTotalMinor ? [{ k: 'fin', label: w('lvFinancing'), value: c.financingTotalMinor }] : []),
          { k: 'end', label: w('lvCashEnd'), value: c.closingCashMinor, total: true },
        ],
        todo: [{ k: 'bank', text: w('lvTodoBank'), to: '/bx/money/bank' }, { k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }],
        table: parts.length ? (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{xt('line')}</th><th scope="col">{w('lvAccount')}</th><th scope="col" className="bx-num">{xt('amount')}</th></tr></thead>
            <tbody>{parts.map((x, i) => <tr key={`${x.line}-${x.accountId ?? x.name}-${i}`}><td>{lineName(x.line)}</td><td>{x.code ? `${x.code} ` : ''}{nm(ar, x)}</td><td className="bx-num">{x.amountMinor < 0 ? '− ' : '+ '}{abs(x.amountMinor)}</td></tr>)}</tbody>
          </table>
        ) : undefined,
      };
    }
    case 'equity': {
      const e = r.equity;
      if (!e) return null;
      const t = e.total;
      if (!e.rows.length || (!t.openingMinor && !t.closingMinor)) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }] };
      return {
        lines: [w('eqL1', { open: whole(t.openingMinor), close: whole(t.closingMinor) }), w('eqL2', { p: whole(t.profitMinor), o: whole(t.otherMinor) })],
        tone: t.closingMinor < 0 ? 'bad' : 'ok', chartTitle: w('lvEquity'),
        steps: [
          { k: 'open', label: w('lvEqStart'), value: t.openingMinor, total: true },
          ...(t.profitMinor ? [{ k: 'p', label: w('lvProfit'), value: t.profitMinor }] : []),
          ...(t.otherMinor ? [{ k: 'o', label: w('lvEqOther'), value: t.otherMinor }] : []),
          { k: 'close', label: w('lvEqEnd'), value: t.closingMinor, total: true },
        ],
        todo: [{ k: 'accounts', text: w('lvTodoAccounts'), to: '/bx/acc/accounts' }, { k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }],
        table: (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w('lvAccount')}</th><th scope="col" className="bx-num">{w('lvOpening')}</th><th scope="col" className="bx-num">{w('lvProfit')}</th><th scope="col" className="bx-num">{w('lvEqOther')}</th><th scope="col" className="bx-num">{w('lvClosing')}</th></tr></thead>
            <tbody>{e.rows.map((x, i) => <tr key={`${x.accountId ?? 'profit'}-${i}`}><td>{x.code ? `${x.code} ` : ''}{nm(ar, x)}</td><td className="bx-num">{whole(x.openingMinor)}</td><td className="bx-num">{whole(x.profitMinor)}</td><td className="bx-num">{whole(x.otherMinor)}</td><td className="bx-num"><b>{whole(x.closingMinor)}</b></td></tr>)}</tbody>
            <tfoot><tr><td>{w('lvTotal')}</td><td className="bx-num">{whole(t.openingMinor)}</td><td className="bx-num">{whole(t.profitMinor)}</td><td className="bx-num">{whole(t.otherMinor)}</td><td className="bx-num">{whole(t.closingMinor)}</td></tr></tfoot>
          </table>
        ),
      };
    }
    case 'tb': {
      const rows = d.tbAll.filter((x) => x.isLeaf && x.closingMinor).sort((a, b) => a.code.localeCompare(b.code));
      if (!rows.length) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }] };
      const dr = sum(rows, (x) => Math.max(0, x.closingMinor)), cr = sum(rows, (x) => Math.max(0, -x.closingMinor));
      return {
        lines: [w('tbL1', { n: rows.length, dr: whole(dr), cr: whole(cr) }), dr === cr ? w('tbOk') : w('tbOff', { diff: abs(dr - cr) })],
        tone: dr === cr ? 'ok' : 'bad', chartTitle: '', steps: [],
        todo: [{ k: 'accounts', text: w('lvTodoAccounts'), to: '/bx/acc/accounts' }, { k: 'journal', text: w('lvTodoEntries'), to: '/bx/acc/entries' }],
        table: (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w('lvCode')}</th><th scope="col">{w('lvAccount')}</th><th scope="col" className="bx-num">{w('lvDebit')}</th><th scope="col" className="bx-num">{w('lvCredit')}</th></tr></thead>
            <tbody>{rows.map((x) => <tr key={x.accountId}><td>{x.code}</td><td>{nm(ar, x)}</td><td className="bx-num">{x.closingMinor > 0 ? whole(x.closingMinor) : ''}</td><td className="bx-num">{x.closingMinor < 0 ? whole(-x.closingMinor) : ''}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={2}>{w('lvTotal')}</td><td className="bx-num">{whole(dr)}</td><td className="bx-num">{whole(cr)}</td></tr></tfoot>
          </table>
        ),
      };
    }
    case 'aged': return r.ageIn ? ageStory('in', r.ageIn, w, xt) : null;
    case 'agedout': return r.ageOut ? ageStory('out', r.ageOut, w, xt) : null;
    case 'margin': {
      const g = r.margin;
      if (g && (g.items.length || g.customers.length)) {
        const rev = sum(g.items, (x) => x.revenueMinor), cost = sum(g.items, (x) => x.costMinor), gp = rev - cost;
        const byGp = [...g.items].sort((a, b) => b.marginMinor - a.marginMinor);
        const best = byGp[0];
        const thin = [...g.items].filter((x) => x.revenueMinor > 0).sort((a, b) => share(a.marginMinor, a.revenueMinor) - share(b.marginMinor, b.revenueMinor))[0];
        const topC = g.customers[0];
        const ms = r.months ?? [];
        const now = ms[ms.length - 1], prev = ms[ms.length - 2];
        const lines = [w('mgY1', { rev: whole(rev), cost: whole(cost), gp: whole(gp), m: share(gp, rev) })];
        if (best) lines.push(w('mgBest', { name: best.name, gp: whole(best.marginMinor), m: share(best.marginMinor, best.revenueMinor) }));
        if (thin && thin !== best) lines.push(w('mgThin', { name: thin.name, m: share(thin.marginMinor, thin.revenueMinor) }));
        if (topC) lines.push(w('mgTopC', { name: topC.name, gp: whole(topC.marginMinor), m: share(topC.marginMinor, topC.revenueMinor) }));
        if (now?.sales && prev?.sales) lines.push(w('mgL2', { m: share(now.sales - now.cogs, now.sales), pm: share(prev.sales - prev.cogs, prev.sales) }));
        if (g.otherRows) lines.push(w('lvOtherCur', { n: g.otherRows }));
        const mt = (xs: typeof g.items, item: boolean) => (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w(item ? 'lvItem' : 'lvCustomer')}</th><th scope="col" className="bx-num">{w('lvSales')}</th><th scope="col" className="bx-num">{w('lvCost')}</th><th scope="col" className="bx-num">{w('grossProfit')}</th><th scope="col" className="bx-num">{w('lvMarginCol')}</th></tr></thead>
            <tbody>{xs.map((x, i) => <tr key={`${x.id}-${i}`}><td>{item && x.sku ? `${x.sku} ` : ''}{x.name}</td><td className="bx-num">{whole(x.revenueMinor)}</td><td className="bx-num">{whole(x.costMinor)}</td><td className={`bx-num${x.marginMinor < 0 ? ' bx-bad' : ''}`}>{whole(x.marginMinor)}</td><td className="bx-num">{x.revenueMinor ? `${share(x.marginMinor, x.revenueMinor)}%` : '—'}</td></tr>)}</tbody>
          </table>
        );
        return {
          lines, tone: gp < 0 ? 'bad' : 'ok', chartTitle: w('lvMargin'),
          steps: [{ k: 'sales', label: w('lvSales'), value: rev, total: true }, ...topN(g.items.filter((x) => x.costMinor).map((x) => ({ k: x.id, label: w('lvCostOf', { name: x.name }), value: -x.costMinor })), 4, w('lvOtherCosts')), { k: 'gp', label: w('grossProfit'), value: gp, total: true }],
          todo: [
            ...(thin && thin !== best ? [{ k: 'thin', text: w('lvTodoThin', { name: thin.name }), to: thin.id ? `/bx/stock/items/${thin.id}` : '/bx/stock/items', tone: 'warn' as const }] : []),
            { k: 'income', text: w('lvTodoIncome'), to: '/bx/reports/income' },
          ],
          table: <>{g.items.length ? <><h3 className="bx-h3">{w('lvByItem')}</h3>{mt(g.items, true)}</> : null}{g.customers.length ? <><h3 className="bx-h3">{w('lvByCustomer')}</h3>{mt(g.customers, false)}</> : null}</>,
        };
      }
      const ms = r.months;
      if (!ms) return null;
      const sales = sum(ms, (m) => m.sales), cogs = sum(ms, (m) => m.cogs);
      if (!sales && !cogs) return { lines: [w('lvNothing')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'income', text: w('lvTodoIncome'), to: '/bx/reports/income' }] };
      const now = ms[ms.length - 1], prev = ms[ms.length - 2];
      const lines = [w('mgL1', { n: ms.length, sales: whole(sales), cogs: whole(cogs), gp: whole(sales - cogs), m: share(sales - cogs, sales) })];
      if (now?.sales && prev?.sales) lines.push(w('mgL2', { m: share(now.sales - now.cogs, now.sales), pm: share(prev.sales - prev.cogs, prev.sales) }));
      return {
        lines, tone: sales - cogs < 0 ? 'bad' : 'ok', chartTitle: w('lvMargin'),
        steps: [{ k: 'sales', label: w('lvSales'), value: sales, total: true }, { k: 'cogs', label: w('costOfGoods'), value: -cogs }, { k: 'gp', label: w('grossProfit'), value: sales - cogs, total: true }],
        todo: [{ k: 'income', text: w('lvTodoIncome'), to: '/bx/reports/income' }, { k: 'items', text: w('lvTodoItems'), to: '/bx/stock/items' }],
        table: (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w('lvMonth')}</th><th scope="col" className="bx-num">{w('lvSales')}</th><th scope="col" className="bx-num">{w('costOfGoods')}</th><th scope="col" className="bx-num">{w('grossProfit')}</th><th scope="col" className="bx-num">{w('lvMarginCol')}</th></tr></thead>
            <tbody>{ms.map((m) => <tr key={m.month}><td>{f.month(m.month)} {m.month.slice(0, 4)}</td><td className="bx-num">{whole(m.sales)}</td><td className="bx-num">{whole(m.cogs)}</td><td className="bx-num">{whole(m.sales - m.cogs)}</td><td className="bx-num">{m.sales ? `${share(m.sales - m.cogs, m.sales)}%` : '—'}</td></tr>)}</tbody>
          </table>
        ),
      };
    }
    case 'bycustomer':
    case 'byitem': {
      const item = id === 'byitem';
      const xs = item ? r.sales?.items : r.sales?.customers;
      if (!xs) return null;
      const name = (x: SalesRow) => {
        if (x.name) return x.name;
        const it = item ? itemOf(d, x.id) : d.customers.find((c) => c.id === x.id);
        return (it ? (item && ar ? (it as { nameAr?: string }).nameAr || it.name : it.name) : '') || '—';
      };
      const to = (x: SalesRow) => (x.id ? (item ? `/bx/stock/items/${x.id}` : `/bx/sales/customers/${x.id}`) : item ? '/bx/stock/items' : '/bx/sales/customers');
      const sold = xs.filter((x) => x.revenueMinor);
      if (!sold.length) return { lines: [w('lvNoSales')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'orders', text: w('lvTodoOrders'), to: '/bx/sales/orders' }] };
      const total = sum(sold, (x) => x.revenueMinor);
      const top = sold[0]!;
      const anyMargin = item && sold.some((x) => x.marginMinor !== null);
      const lines = [
        w(item ? 'biL1' : 'bcL1', { total: whole(total), n: sold.length }),
        w(item ? 'biL2' : 'bcL2', { name: name(top), amt: whole(top.revenueMinor), pct: share(top.revenueMinor, total) }),
        ...(!item && sold.length > 3 ? [w('bcL3', { pct: share(sum(sold.slice(0, 3), (x) => x.revenueMinor), total) })] : []),
        ...(item && !anyMargin ? [w('biNoMargin')] : []),
        ...(r.sales?.otherRows ? [w('lvOtherCur', { n: r.sales.otherRows })] : []),
      ];
      const head = sold.slice(0, 5), rest = sold.slice(5);
      return {
        lines, tone: 'ok', chartTitle: say(item ? 'rByItem' : 'rByCustomer', ar, (k) => w(k)),
        steps: [
          ...head.map((x, i) => ({ k: `${x.id}-${i}`, label: name(x), full: name(x), value: x.revenueMinor })),
          ...(rest.length ? [{ k: 'others', label: w('lvOthers', { n: rest.length }), value: sum(rest, (x) => x.revenueMinor) }] : []),
          { k: 'tot', label: w('lvSales'), value: total, total: true },
        ],
        todo: [
          ...head.slice(0, 3).map((x, i) => ({ k: `open-${i}`, text: w(item ? 'lvTodoItem' : 'lvTodoCustomer', { name: name(x) }), to: to(x) })),
          { k: 'margin', text: w('lvTodoMargin'), to: '/bx/reports/margin' },
        ],
        table: (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w(item ? 'lvItem' : 'lvCustomer')}</th>{item ? <th scope="col" className="bx-num">{w('lvQty')}</th> : null}<th scope="col" className="bx-num">{w('lvSales')}</th><th scope="col" className="bx-num">{w('lvShare')}</th>{anyMargin || !item ? <th scope="col" className="bx-num">{w('grossProfit')}</th> : null}</tr></thead>
            <tbody>{sold.map((x, i) => <tr key={`${x.id}-${i}`}><td>{x.id ? <a href={to(x)} onClick={(e) => { e.preventDefault(); goTo(to(x)); }}>{item && x.sku ? `${x.sku} ` : ''}{name(x)}</a> : name(x)}</td>{item ? <td className="bx-num">{f.num(x.qty)}</td> : null}<td className="bx-num">{whole(x.revenueMinor)}</td><td className="bx-num">{share(x.revenueMinor, total)}%</td>{anyMargin || !item ? <td className={`bx-num${(x.marginMinor ?? 0) < 0 ? ' bx-bad' : ''}`}>{x.marginMinor === null ? '—' : whole(x.marginMinor)}</td> : null}</tr>)}</tbody>
            <tfoot><tr><td>{w('lvTotal')}</td>{item ? <td /> : null}<td className="bx-num">{whole(total)}</td><td className="bx-num">100%</td>{anyMargin || !item ? <td /> : null}</tr></tfoot>
          </table>
        ),
      };
    }
    case 'stockvalue': {
      const xs = r.stock;
      if (!xs) return null;
      if (!xs.length) return { lines: [w('lvNoStock')], tone: 'info', chartTitle: '', steps: [], todo: [{ k: 'onhand', text: w('lvTodoOnHand'), to: '/bx/stock/onhand' }] };
      const book = sum(xs, (x) => x.bookMinor), target = sum(xs, (x) => x.targetMinor);
      const top = xs[0]!;
      const lines = [
        w('svL1', { book: whole(book), n: xs.length }),
        w('svL2', { name: `${top.sku ? `${top.sku} ` : ''}${top.name}`, amt: whole(top.bookMinor), pct: share(top.bookMinor, book) }),
        book === target ? w('svOk') : w('svOff', { target: whole(target), diff: abs(book - target) }),
      ];
      const head = xs.slice(0, 5), rest = xs.slice(5);
      return {
        lines, tone: book === target ? 'ok' : 'info', chartTitle: say('rStockValue', ar, (k) => w(k)),
        steps: [
          ...head.map((x, i) => ({ k: `${x.itemId}-${i}`, label: x.name || x.sku || '—', full: x.name || x.sku || '—', value: x.bookMinor })),
          ...(rest.length ? [{ k: 'others', label: w('lvOthers', { n: rest.length }), value: sum(rest, (x) => x.bookMinor) }] : []),
          { k: 'tot', label: w('lvBookValue'), value: book, total: true },
        ],
        todo: [
          ...(book !== target ? [{ k: 'fix', text: w('lvTodoStockValue'), to: '/accounting/stock-value', tone: 'warn' as const }] : []),
          { k: 'onhand', text: w('lvTodoOnHand'), to: '/bx/stock/onhand' },
          { k: 'balance', text: w('lvTodoBalance'), to: '/bx/reports/balance' },
        ],
        table: (
          <table className="bx-table xr-tbl">
            <thead><tr><th scope="col">{w('lvItem')}</th><th scope="col" className="bx-num">{w('lvOnHand')}</th><th scope="col" className="bx-num">{w('lvAvgCost')}</th><th scope="col" className="bx-num">{w('lvBookValue')}</th><th scope="col" className="bx-num">{w('lvAtAvg')}</th></tr></thead>
            <tbody>{xs.map((x, i) => <tr key={`${x.itemId}-${i}`}><td>{x.itemId ? <a href={`/bx/stock/items/${x.itemId}`} onClick={(e) => { e.preventDefault(); goTo(`/bx/stock/items/${x.itemId}`); }}>{x.sku ? `${x.sku} ` : ''}{x.name}</a> : x.name}</td><td className="bx-num">{f.num(x.onHand)}</td><td className="bx-num">{x.avgCostMinor === null ? '—' : whole(x.avgCostMinor)}</td><td className="bx-num"><b>{whole(x.bookMinor)}</b></td><td className={`bx-num${x.targetMinor !== x.bookMinor ? ' bx-bad' : ''}`}>{whole(x.targetMinor)}</td></tr>)}</tbody>
            <tfoot><tr><td colSpan={3}>{w('lvTotal')}</td><td className="bx-num">{whole(book)}</td><td className="bx-num">{whole(target)}</td></tr></tfoot>
          </table>
        ),
      };
    }
    default: return null;
  }
}

function Head({ rep, go, kicker, title, sub }: { rep: LiveRep; go: Go; kicker: string; title: string; sub: string }) {
  const { t } = useT();
  return (
    <header className="xr-head">
      <div data-part="bxreport.title">
        <Crumbs go={go} items={[{ label: t('reports'), to: '/bx/reports' }, { label: title }]} />
        <p className="bx-kicker">{kicker}</p>
        <h1 className="bx-h1" data-report={rep.id}>{title}</h1>
        <p className="bx-muted xr-sub">{sub}</p>
      </div>
      <div className="xr-head-act" data-part="bxreport.actions">
        <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
      </div>
    </header>
  );
}

export function RepGLive({ d, id, go }: AltProps) {
  const rep = liveRepOf(id);
  useRun(rep?.id);
  const { t: tt, ar } = useT();
  const { t: xt } = useW(XW);
  const f = useFmt();
  const { r, err } = useLiveReports();
  if (!rep) return <NoReport go={go} />;
  const w: W = (k, v = {}) => {
    if (!(k in LW)) return tt(k as Key, v);
    let s: string = LW[k as LK][ar ? 1 : 0];
    for (const [key, val] of Object.entries(v)) s = s.split(`{${key}}`).join(String(val));
    return s;
  };
  const title = say(rep.title, ar, tt), sub = say(rep.about, ar, tt);
  const head = <Head rep={rep} go={go} kicker={xt('storyKicker')} title={title} sub={sub} />;
  // VAT comes from the VAT months already loaded (real in this build): the sample page's own story.
  const needsLive = rep.id !== 'vat' && rep.id !== 'tb';
  if (needsLive && !r) {
    return (
      <div className="bx-page xr xr-story-page">
        {head}
        {err ? <p className="bx-muted">{w('lvFailed')} <button type="button" className="bx-btn" onClick={reloadLiveReports}>{w('lvRetry')}</button></p> : <p className="bx-muted">{w('lvLoading')}</p>}
      </div>
    );
  }
  const s: LiveStory | null = rep.id === 'vat' ? story('vat', { d, t: xt, tt, ar, f, go }) : r || rep.id === 'tb' ? liveStory(rep.id, r ?? EMPTY, d, w, xt, ar, f, go) : null;
  if (!s) {
    return (
      <div className="bx-page xr xr-story-page">
        {head}
        <p className="bx-muted">{w('lvFailed')} <button type="button" className="bx-btn" onClick={reloadLiveReports}>{w('lvRetry')}</button></p>
      </div>
    );
  }
  const total = s.steps.filter((x) => x.total).slice(-1)[0]?.value ?? 0;
  const mark: Record<Story['tone'], ReactNode> = { ok: '✓', bad: '!', info: 'i' };
  const isAge = rep.id === 'aged' || rep.id === 'agedout';
  // The trial balance and the sales and stock lists are the report itself: their table shows open, not folded.
  const tableUp = rep.id === 'tb' || rep.id === 'bycustomer' || rep.id === 'byitem' || rep.id === 'stockvalue';
  // The table's heading says what the table is (tester #29/#30: a sales report said "Balances today").
  const tableHead = w(rep.id === 'bycustomer' ? 'lvEveryCustomer' : rep.id === 'byitem' ? 'lvEveryItem' : rep.id === 'stockvalue' ? 'lvEveryStock' : 'lvBalances');
  const note = isAge && r?.otherCurrencyRows ? w('lvOtherCur', { n: r.otherCurrencyRows }) : null;
  return (
    <div className="bx-page xr xr-story-page">
      {head}
      <section className={`xr-story xr-story-${s.tone}`} aria-labelledby="xr-inshort" data-part="bxreport.general">
        <h2 className="bx-h3" id="xr-inshort"><span className="xr-story-mark" aria-hidden="true">{mark[s.tone]}</span>{xt('inShort')}</h2>
        {s.lines.map((l) => <p key={l}>{l}</p>)}
        {note ? <p className="bx-muted bx-small">{note}</p> : null}
      </section>
      {s.steps.length ? (
        <section className="bx-panel xr-wf-panel" aria-labelledby="xr-wf-h" data-part="bxreport.lines">
          <h2 className="bx-h3" id="xr-wf-h">{s.chartTitle}</h2>
          <Waterfall steps={s.steps} ar={ar} label={s.chartTitle} />
        </section>
      ) : null}
      {tableUp && s.table ? <section className="bx-panel" aria-label={tableHead} data-part="bxreport.lines"><h2 className="bx-h3">{tableHead}</h2><div className="bx-tablewrap">{s.table}</div></section> : null}
      <section className="xr-todo" aria-labelledby="xr-todo-h" data-part="bxreport.next">
        <h2 className="bx-h3" id="xr-todo-h">{xt('whatYouCanDo')}</h2>
        <ul className="xr-plain">
          {s.todo.map((x) => (
            <li key={x.k} className={x.tone ? `xr-todo-${x.tone}` : undefined}>
              <span>{x.tone ? <span className="xr-todo-mark" aria-hidden="true">{x.tone === 'bad' ? '!' : '•'}</span> : null}{x.text}</span>
              <button type="button" className="bx-btn" onClick={() => go(x.to)}>{xt('goThere')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
            </li>
          ))}
        </ul>
      </section>
      {s.steps.length ? (
        <div data-part="bxreport.totals">
          <Fold className="bx-panel xr-fold" open={false} title={xt('figuresBehind')}>
            <div className="bx-tablewrap">
              {(!tableUp && s.table) || (
                <table className="bx-table xr-tbl">
                  <thead><tr><th scope="col">{xt('line')}</th><th scope="col" className="bx-num">{xt('amount')}</th><th scope="col" className="bx-num">{xt('shareWord')}</th></tr></thead>
                  <tbody>{s.steps.map((x) => <tr key={x.k} className={x.total ? 'xr-st-sub' : undefined}><td>{x.label}</td><td className="bx-num">{x.total ? '' : x.value < 0 ? '− ' : '+ '}{abs(x.value)}</td><td className="bx-num">{total ? `${share(Math.abs(x.value), Math.abs(total))}%` : '—'}</td></tr>)}</tbody>
                </table>
              )}
            </div>
          </Fold>
        </div>
      ) : null}
    </div>
  );
}

const EMPTY: LiveReports = { from: '', to: '', currency: '', income: null, balance: null, cashFlow: null, equity: null, ageIn: null, ageOut: null, otherCurrencyRows: 0, months: null, margin: null, sales: null, stock: null };
