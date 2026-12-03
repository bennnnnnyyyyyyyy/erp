import type { ReactNode } from 'react';
import type { Data } from '../../data';
import { Icon } from '../../icons';
import { type Go, useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, Fold, useW } from '../kit';
import { aged, AGE_BANDS, balance, byCustomer, byItem, change, income, repOf, type RepId, share, stockValue, sum, vat } from './calc';
import { NoReport, ReportHead, type Step, useRun, Waterfall } from './ui';
import { XW } from './words';

// Report page G, "story" (QuickBooks and Zoho Books insights that say in words what changed, with a waterfall like Fiori's and
// Power BI's): first a short summary in plain words, worked out from the figures; then a waterfall that shows how the total is built;
// then what you can do about it; the figures behind the chart are folded at the end.

export type C = { d: Data; t: (k: keyof typeof XW, v?: Record<string, string | number>) => string; tt: ReturnType<typeof useT>['t']; ar: boolean; f: ReturnType<typeof useFmt>; go: Go };
export type Todo = { k: string; text: string; to: string; tone?: 'bad' | 'warn' };
export type Story = { lines: string[]; tone: 'ok' | 'bad' | 'info'; chartTitle: string; steps: Step[]; todo: Todo[] };

const abs = (m: number) => whole(Math.abs(m));
/** Keeps the n largest steps and puts the rest in one "others" step. */
export function topN(steps: Step[], n: number, others: string): Step[] {
  const sorted = [...steps].sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const rest = sorted.slice(n);
  return rest.length ? [...sorted.slice(0, n), { k: 'others', label: others, value: sum(rest, (s) => s.value) }] : sorted;
}

export function story(id: RepId, c: C): Story {
  const { d, t, tt, ar, f } = c;
  const dir = (p: number) => (p >= 0 ? t('rose') : t('fell'));
  switch (id) {
    case 'income': {
      const x = income(d);
      const sp = change(x.now.sales, x.prev.sales);
      const cp = change(x.now.cogs, x.prev.cogs);
      const m = share(x.now.gp, x.now.sales), pm = share(x.prev.gp, x.prev.sales);
      const lines = [
        sp === null ? t('incS1n', { sales: whole(x.now.sales) }) : t('incS1', { sales: whole(x.now.sales), dir: dir(sp), pct: Math.abs(sp) }),
        t('incS2', { gp: whole(x.now.gp), m, pm }),
      ];
      if (sp !== null && cp !== null && m !== pm) lines.push(t(m < pm ? 'incWhyDown' : 'incWhyUp', { cdir: dir(cp), cpct: Math.abs(cp), sdir: dir(sp), spct: Math.abs(sp) }));
      lines.push(x.net >= 0 ? t('incS3', { net: whole(x.net), opex: whole(x.opex) }) : t('incS3loss', { net: abs(x.net), opex: whole(x.opex) }));
      const todo: Todo[] = [];
      if (m < pm) todo.push({ k: 'items', text: t('todoMargin'), to: '/bx/reports/byitem', tone: 'warn' });
      todo.push({ k: 'months', text: t('todoCosts'), to: '/bx/acc/accounts' });
      todo.push({ k: 'journal', text: t('todoJournal'), to: '/bx/acc/entries' });
      return {
        lines, tone: x.net < 0 ? 'bad' : 'ok', chartTitle: t('wfIncome'), todo,
        steps: [
          { k: 'rev', label: tt('kRevenue'), value: x.rev, total: true },
          { k: 'cogs', label: tt('costOfGoods'), value: -x.cogs },
          { k: 'gp', label: tt('grossProfit'), value: x.gross, total: true },
          ...topN(x.opexAcc.filter((a) => a.closingMinor).map((a) => ({ k: a.accountId, label: ar ? a.nameAr ?? a.name : a.name, value: -a.closingMinor })), 4, t('otherCosts')),
          { k: 'net', label: x.net < 0 ? t('netLoss') : tt('netProfit'), value: x.net, total: true },
        ],
      };
    }
    case 'balance': {
      const x = balance(d);
      const lines = [
        x.worth >= 0 ? t('balS1', { own: whole(x.assetsT), owe: whole(x.liabsT), worth: whole(x.worth) }) : t('balS1neg', { own: whole(x.assetsT), owe: whole(x.liabsT), worth: abs(x.worth) }),
        t('balS2', { cash: whole(x.cash), pct: share(x.cash, x.assetsT) }),
        x.diff ? t('balOff', { diff: abs(x.diff) }) : t('balOk'),
      ];
      const nm = (a: { name: string; nameAr: string | null }) => (ar ? a.nameAr ?? a.name : a.name);
      return {
        lines, tone: x.diff || x.worth < 0 ? 'bad' : 'ok', chartTitle: t('wfBalance'),
        steps: [
          ...topN(x.assets.filter((a) => a.closingMinor).map((a) => ({ k: a.accountId, label: nm(a), value: a.closingMinor })), 4, t('otherAssets')),
          { k: 'own', label: t('whatYouOwn'), value: x.assetsT, total: true },
          ...topN(x.liabs.filter((a) => a.closingMinor).map((a) => ({ k: a.accountId, label: nm(a), value: a.closingMinor })), 3, t('otherDebts')),
          { k: 'worth', label: t('netWorth'), value: x.worth, total: true },
        ],
        todo: [
          { k: 'aged', text: t('todoAged'), to: '/bx/reports/aged' },
          { k: 'tb', text: t('todoTb'), to: '/bx/acc/accounts' },
          ...(x.diff ? [{ k: 'fix', text: t('todoFix'), to: '/bx/acc/entries', tone: 'bad' as const }] : []),
        ],
      };
    }
    case 'aged': {
      const x = aged(d);
      const w = x.late[0];
      const lines = [
        x.overdue ? t('agS1', { total: whole(x.total), late: whole(x.overdue), pct: share(x.overdue, x.total) }) : t('agS1ok', { total: whole(x.total) }),
      ];
      if (w) lines.push(t('agS2', { name: w.name, amt: whole(w.overdueMinor), days: w.daysLate }));
      lines.push(t('agS3', { n: x.late.length, all: x.rows.length }));
      return {
        lines, tone: x.overdue ? 'bad' : 'ok', chartTitle: t('wfAged'),
        steps: [...AGE_BANDS.map((b, i) => ({ k: b, label: t(b), value: x.bands[i]! })).filter((s) => s.value), { k: 'tot', label: t('owedToYou'), value: x.total, total: true }],
        todo: x.late.length
          ? x.late.map((r) => ({ k: r.id, text: t('todoRemind', { name: r.name, amt: whole(r.overdueMinor), days: r.daysLate }), to: `/bx/sales/customers/${r.id}`, tone: (r.daysLate > 30 ? 'bad' : 'warn') as 'bad' | 'warn' }))
          : [{ k: 'all', text: t('todoCustomers'), to: '/bx/sales/customers' }],
      };
    }
    case 'vat': {
      const x = vat(d);
      const l = x.last, p = x.prev;
      if (!l) return { lines: [t('vatNone')], tone: 'info', chartTitle: t('wfVat'), steps: [], todo: [{ k: 'all', text: t('todoVatAll'), to: '/bx/acc/vat' }] };
      const lines = [l.due >= 0 ? t('vatS1', { month: f.month(l.month), due: whole(l.due), out: whole(l.out), in: whole(l.in) }) : t('vatS1c', { month: f.month(l.month), due: abs(l.due) })];
      const cp = p ? change(l.due, p.due) : null;
      if (cp !== null) lines.push(t('vatS2', { dir: dir(cp), pct: Math.abs(cp) }));
      if (l.returnDueOn) lines.push(t('vatS3', { date: f.date(l.returnDueOn) }));
      lines.push(t('vatS4', { due: whole(x.due) }));
      return {
        lines, tone: 'info', chartTitle: t('wfVat'),
        steps: [...x.rows.map((r) => ({ k: r.month, label: f.month(r.month), value: r.due })), { k: 'tot', label: t('vatDueYear'), value: x.due, total: true }],
        todo: [{ k: 'm', text: t('todoVatMonth', { month: f.month(l.month) }), to: `/bx/acc/vat/${l.month}` }, { k: 'all', text: t('todoVatAll'), to: '/bx/acc/vat' }],
      };
    }
    case 'bycustomer': {
      const x = byCustomer(d);
      const top = x.rows[0];
      const cp = change(x.now, x.last);
      const lines = [t('bcS1', { total: whole(x.total), n: x.rows.length })];
      if (top) {
        const s = share(top.total, x.total);
        lines.push(t('bcS2', { name: top.name, amt: whole(top.total), pct: s }));
        lines.push(s >= 35 ? t('bcRisk') : t('bcSpread'));
      }
      lines.push(cp === null ? t('bcS4n', { now: whole(x.now) }) : t('bcS4', { now: whole(x.now), dir: dir(cp), pct: Math.abs(cp) }));
      const quiet = x.rows.filter((r) => r.last > 0 && r.now === 0);
      return {
        lines, tone: 'info', chartTitle: t('wfCustomers'),
        steps: [...topN(x.rows.map((r) => ({ k: r.id, label: r.name, value: r.total })), 5, t('otherCustomers')), { k: 'tot', label: t('salesWithVatAll'), value: x.total, total: true }],
        todo: [
          ...quiet.map((r) => ({ k: r.id, text: t('todoQuiet', { name: r.name }), to: `/bx/sales/customers/${r.id}`, tone: 'warn' as const })),
          ...(top ? [{ k: 'top', text: t('todoTop', { name: top.name }), to: `/bx/sales/customers/${top.id}` }] : []),
          { k: 'orders', text: t('todoOrders'), to: '/bx/sales/orders' },
        ],
      };
    }
    case 'byitem': {
      const x = byItem(d);
      const nm = (r: (typeof x.rows)[number]) => (ar ? r.item?.nameAr : r.item?.name) ?? r.id;
      const byGp = [...x.rows].sort((a, b) => b.gp - a.gp);
      const best = byGp[0];
      const thin = [...x.rows].sort((a, b) => share(a.gp, a.value) - share(b.gp, b.value))[0];
      const lines = [t('biS1', { value: whole(x.value), gp: whole(x.gp), m: share(x.gp, x.value) })];
      if (best) lines.push(t('biS2', { name: nm(best), gp: whole(best.gp), m: share(best.gp, best.value) }));
      if (thin && thin !== best) lines.push(t('biS3', { name: nm(thin), m: share(thin.gp, thin.value) }));
      return {
        lines, tone: x.gp < 0 ? 'bad' : 'ok', chartTitle: t('wfItems'),
        steps: [{ k: 'sales', label: t('salesBeforeVat'), value: x.value, total: true }, ...topN(x.rows.filter((r) => r.cost).map((r) => ({ k: r.id, label: t('costOfItem', { name: nm(r) }), value: -r.cost })), 4, t('otherCostItems')), { k: 'gp', label: tt('grossProfit'), value: x.gp, total: true }],
        todo: [
          ...(thin && thin !== best ? [{ k: 'thin', text: t('todoThin', { name: nm(thin) }), to: `/bx/stock/items/${thin.id}`, tone: 'warn' as const }] : []),
          ...(best ? [{ k: 'best', text: t('todoBest', { name: nm(best) }), to: `/bx/stock/items/${best.id}` }] : []),
        ],
      };
    }
    default: {
      const x = stockValue(d);
      const nm = (r: (typeof x.items)[number]) => (ar ? r.item.nameAr : r.item.name);
      const wh = x.houses[0];
      const lines = [t('svS1', { value: whole(x.value), atPrice: whole(x.atPrice), gain: whole(x.atPrice - x.value) })];
      if (wh) lines.push(t('svS2', { name: wh.name, value: whole(wh.value), pct: share(wh.value, x.value) }));
      lines.push(x.low.length ? t('svLow', { n: x.low.length, names: x.low.map(nm).join(ar ? '، ' : ', ') }) : t('svLowNone'));
      return {
        lines, tone: x.low.length ? 'bad' : 'ok', chartTitle: t('wfStock'),
        steps: [...topN(x.items.filter((r) => r.value).map((r) => ({ k: r.id, label: nm(r), value: r.value })), 5, t('otherItems')), { k: 'tot', label: t('stockAtCost'), value: x.value, total: true }],
        todo: [
          ...x.low.map((r) => ({ k: r.id, text: t('todoReorder', { name: nm(r), q: r.qty, u: r.item.uom }), to: `/bx/stock/items/${r.id}`, tone: 'warn' as const })),
          { k: 'onhand', text: t('todoOnHand'), to: '/bx/stock/onhand' },
        ],
      };
    }
  }
}

export function RepG({ d, id, go }: AltProps) {
  const rep = repOf(id);
  useRun(rep?.id);
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const f = useFmt();
  if (!rep) return <NoReport go={go} />;
  const s = story(rep.id, { d, t, tt, ar, f, go });
  const total = s.steps.filter((x) => x.total).slice(-1)[0]?.value ?? 0;
  const mark: Record<Story['tone'], ReactNode> = { ok: '✓', bad: '!', info: 'i' };
  return (
    <div className="bx-page xr xr-story-page">
      <ReportHead rep={rep} go={go} kicker={t('storyKicker')} sub={tt(rep.about)} />
      <section className={`xr-story xr-story-${s.tone}`} aria-labelledby="xr-inshort" data-part="bxreport.general">
        <h2 className="bx-h3" id="xr-inshort"><span className="xr-story-mark" aria-hidden="true">{mark[s.tone]}</span>{t('inShort')}</h2>
        {s.lines.map((l) => <p key={l}>{l}</p>)}
      </section>
      {s.steps.length ? (
        <section className="bx-panel xr-wf-panel" aria-labelledby="xr-wf-h" data-part="bxreport.lines">
          <h2 className="bx-h3" id="xr-wf-h">{s.chartTitle}</h2>
          <Waterfall steps={s.steps} ar={ar} label={s.chartTitle} />
        </section>
      ) : null}
      <section className="xr-todo" aria-labelledby="xr-todo-h" data-part="bxreport.next">
        <h2 className="bx-h3" id="xr-todo-h">{t('whatYouCanDo')}</h2>
        <ul className="xr-plain">
          {s.todo.map((x) => (
            <li key={x.k} className={x.tone ? `xr-todo-${x.tone}` : undefined}>
              <span>{x.tone ? <span className="xr-todo-mark" aria-hidden="true">{x.tone === 'bad' ? '!' : '•'}</span> : null}{x.text}</span>
              <button type="button" className="bx-btn" onClick={() => go(x.to)}>{t('goThere')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
            </li>
          ))}
        </ul>
      </section>
      {s.steps.length ? (
        <div data-part="bxreport.totals">
          <Fold className="bx-panel xr-fold" open={false} title={t('figuresBehind')}>
            <div className="bx-tablewrap">
              <table className="bx-table xr-tbl">
                <thead><tr><th scope="col">{t('line')}</th><th scope="col" className="bx-num">{t('amount')}</th><th scope="col" className="bx-num">{t('shareWord')}</th></tr></thead>
                <tbody>{s.steps.map((x) => <tr key={x.k} className={x.total ? 'xr-st-sub' : undefined}><td>{x.label}</td><td className="bx-num">{x.total ? '' : x.value < 0 ? '− ' : '+ '}{abs(x.value)}</td><td className="bx-num">{total ? `${share(Math.abs(x.value), Math.abs(total))}%` : '—'}</td></tr>)}</tbody>
              </table>
            </div>
          </Fold>
        </div>
      ) : null}
    </div>
  );
}
