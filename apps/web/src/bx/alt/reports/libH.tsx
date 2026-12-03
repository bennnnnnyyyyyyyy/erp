import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { aged, balance, GROUPS, type Group, income, repOf, type RepId, share, stockValue } from './calc';
import { Chg, ChevEnd, endedVat, fullMonths, last30, pctOf, vatToPay } from './r2shared';
import { RW } from './wordsR2';

// Reports list H (round R2): E and G merged. G's plain questions, each with E's figure, as ONE list grouped by Money / Sales / Stock.
// Each row: the question, the answer in words, the figure, "See why". What needs someone comes first (late payers, items to reorder,
// VAT to pay). Every compare is fair: a full month against the full month before, or 30 days against the 30 days before.

type Row = { k: string; rep: RepId; group: Group; q: string; answer: string; fig: string; pct?: number | null; upIsGood?: boolean | null; vs?: string; need?: 'bad' | 'warn' };

export function LibH({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const f = useFmt();
  const [area, setArea] = useState<Group | 'all'>('all');
  const inc = income(d), bal = balance(d), ag = aged(d), sv = stockValue(d);
  const fm = fullMonths(d), ev = endedVat(d), l30 = last30(d), toPay = vatToPay(d);
  const m1 = fm[fm.length - 1], m0 = fm[fm.length - 2];
  const v1 = ev[ev.length - 1], v0 = ev[ev.length - 2];
  const custNm = (id: string) => d.customers.find((c) => c.id === id)?.name ?? id;
  const itemNm = (id: string) => { const i = d.items.find((x) => x.id === id); return i ? (ar ? i.nameAr : i.name) : id; };
  const topC = l30.customers[0], topI = l30.items[0];
  const wh = sv.houses[0];

  const needs: Row[] = [];
  if (ag.late.length) {
    const w = ag.late[0]!;
    needs.push({ k: 'late', rep: 'aged', group: 'money', need: 'bad', q: t('qLate'), fig: whole(ag.overdue), answer: t('aLate', { n: ag.late.length, name: w.name, amt: whole(w.overdueMinor), days: w.daysLate }) });
  }
  if (sv.low.length) needs.push({ k: 'low', rep: 'stockvalue', group: 'stock', need: 'warn', q: t('qReorder'), fig: t('itemsN', { n: sv.low.length }), answer: t('aReorder', { names: sv.low.map((r) => (ar ? r.item.nameAr : r.item.name)).join(ar ? '، ' : ', ') }) });
  for (const v of toPay) needs.push({ k: `vat${v.month}`, rep: 'vat', group: 'money', need: 'warn', q: t('qVatPay', { m: f.month(v.month) }), fig: whole(v.left), answer: t('aVatPay', { date: f.date(v.dueOn) }) });

  const rows: Row[] = [
    { k: 'profit', rep: 'income', group: 'money', q: t('qProfit'), fig: whole(inc.net), answer: inc.net >= 0 ? t('aProfit', { opex: whole(inc.opex) }) : t('aLoss', { opex: whole(inc.opex) }) },
    { k: 'worth', rep: 'balance', group: 'money', q: t('qWorth'), fig: whole(bal.worth), answer: t('wBalance', { own: whole(bal.assetsT), owe: whole(bal.liabsT), pct: share(bal.liabsT, bal.assetsT) }) },
    { k: 'cash', rep: 'balance', group: 'money', q: t('qCash'), fig: whole(bal.cash), answer: t('aCash', { pct: share(bal.cash, bal.assetsT) }) },
    ...(ag.late.length ? [] : [{ k: 'owed', rep: 'aged' as const, group: 'money' as const, q: t('qOwed'), fig: whole(ag.total), answer: t('wAgedNone', { total: whole(ag.total) }) }]),
    ...(v1 ? [{ k: 'vat', rep: 'vat' as const, group: 'money' as const, q: t('qVat', { m: f.month(v1.month) }), fig: whole(v1.due), pct: v0 ? pctOf(v1.due, v0.due) : null, upIsGood: null, vs: v0 ? t('vsMonth', { m: f.month(v0.month) }) : undefined, answer: t('aVat', { out: whole(v1.out), in: whole(v1.in) }) }] : []),
    ...(m1 ? [{ k: 'month', rep: 'income' as const, group: 'sales' as const, q: t('qLastMonth', { m: f.month(m1.month) }), fig: whole(m1.sales), pct: m0 ? pctOf(m1.sales, m0.sales) : null, upIsGood: true, vs: m0 ? t('vsMonth', { m: f.month(m0.month) }) : undefined, answer: t('aLastMonth', { gp: whole(m1.gp), m: share(m1.gp, m1.sales) }) }] : []),
    { k: 's30', rep: 'bycustomer', group: 'sales', q: t('q30'), fig: whole(l30.salesNow), pct: pctOf(l30.salesNow, l30.salesBefore), upIsGood: true, vs: t('vs30'), answer: t('a30', { before: whole(l30.salesBefore) }) },
    { k: 'best', rep: 'bycustomer', group: 'sales', q: t('qBest'), fig: topC ? custNm(topC.id) : '—', answer: topC ? t('aBest', { amt: whole(topC.now), pct: share(topC.now, l30.salesNow) }) : t('noSales') },
    { k: 'item', rep: 'byitem', group: 'sales', q: t('qItem'), fig: topI ? itemNm(topI.id) : '—', pct: topI ? pctOf(topI.now, topI.before) : undefined, upIsGood: true, vs: t('vs30'), answer: topI ? t('aItem', { gp: whole(topI.now) }) : t('noSales') },
    { k: 'stock', rep: 'stockvalue', group: 'stock', q: t('qStock'), fig: whole(sv.value), answer: t('aStock', { atPrice: whole(sv.atPrice) }) },
    ...(wh ? [{ k: 'house', rep: 'stockvalue' as const, group: 'stock' as const, q: t('qHouse'), fig: wh.name, answer: t('aHouse', { value: whole(wh.value), pct: share(wh.value, sv.value), n: sv.houses.length }) }] : []),
  ];
  const keep = (r: Row) => area === 'all' || r.group === area;
  const shownNeeds = needs.filter(keep);

  const line = (r: Row) => (
    <li key={r.k} className={`xr2-h-row${r.need ? ` xr2-h-${r.need}` : ''}`}>
      <div className="xr2-h-q">
        <h3 className="xr2-h-qt">{r.need ? <span className="xr2-h-mark" aria-hidden="true">{r.need === 'bad' ? '!' : '•'}</span> : null}{r.q}</h3>
        <p className="bx-small bx-muted">{r.answer}</p>
      </div>
      <div className="xr2-h-fig">
        <b>{r.fig}</b>
        {r.pct !== undefined ? <span className="bx-small"><Chg pct={r.pct} upIsGood={r.upIsGood ?? null} /> {r.vs ? <span className="bx-muted">{r.vs}</span> : null}</span> : null}
      </div>
      <button type="button" className="bx-btn xr2-h-go" onClick={() => go(`/bx/reports/${r.rep}`)}>{t('seeWhy')}<span className="bx-sr">: {tt(repOf(r.rep)!.title)}</span><ChevEnd ar={ar} /></button>
    </li>
  );

  return (
    <div className="bx-page bx-wide xr2">
      <header className="xr2-head">
        <div data-part="bxreports.title">
          <p className="bx-kicker">{tt('reports')}</p>
          <h1 className="bx-h1">{t('libHTitle')}</h1>
          <p className="bx-muted">{t('libHSub')}</p>
        </div>
        <div className="xr2-head-act" data-part="bxreports.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/buildReport')}><Icon name="plus" size={16} />{tt('buildReport')}</button>
        </div>
      </header>

      <div className="bx-seg xr2-areas" role="group" aria-label={t('showArea')} data-part="bxreports.views">
        <button type="button" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{t('all')}</button>
        {GROUPS.map((g) => <button key={g} type="button" aria-pressed={area === g} onClick={() => setArea(g)}>{tt(g)}</button>)}
      </div>

      {shownNeeds.length ? (
        <section className="xr2-h-needs" aria-labelledby="xr2-h-needs" data-part="bxreports.band">
          <h2 className="bx-h3" id="xr2-h-needs">{t('needsSomeone', { n: shownNeeds.length })}</h2>
          <ul className="xr2-h-list">{shownNeeds.map(line)}</ul>
        </section>
      ) : (
        <p className="bx-note bx-note-ok xr2-h-none" data-part="bxreports.band">✓ {t('nothingWaits')}</p>
      )}

      <div data-part="bxreports.table">
        {GROUPS.filter((g) => area === 'all' || g === area).map((g) => {
          const rs = rows.filter((r) => r.group === g);
          return rs.length ? (
            <section key={g} className="xr2-h-group" aria-labelledby={`xr2-h-${g}`}>
              <h2 className="bx-h3 xr2-h-gt" id={`xr2-h-${g}`}>{tt(g)}</h2>
              <ul className="xr2-h-list">{rs.map(line)}</ul>
            </section>
          ) : null;
        })}
      </div>
      <p className="bx-small bx-muted xr2-foot">{t('fairNote')}</p>
    </div>
  );
}
