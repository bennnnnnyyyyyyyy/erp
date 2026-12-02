import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { aged, balance, byCustomer, byItem, change, GROUPS, type Group, income, repOf, type RepId, share, stockValue, vat } from './calc';
import { Delta } from './ui';
import { XW } from './words';

// Library G, "questions you can ask" (QuickBooks and Zoho Books insight cards, Xero's short answers on its home): the reports as plain
// questions, each already answered with a figure from the books, and the report that explains it one click away.

type Q = { k: string; rep: RepId; q: keyof typeof XW; answer: string; why: string; bad?: boolean; pct?: number | null; upIsGood?: boolean };

export function LibG({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const f = useFmt();
  const [q, setQ] = useState('');
  const [area, setArea] = useState<Group | 'all'>('all');
  const inc = income(d), bal = balance(d), ag = aged(d), vt = vat(d), bc = byCustomer(d), bi = byItem(d), sv = stockValue(d);
  const topC = bc.rows[0];
  const topI = [...bi.rows].sort((a, b) => b.gp - a.gp)[0];
  const itemName = (r?: { id: string; item?: { name: string; nameAr: string } }) => (r ? (ar ? r.item?.nameAr : r.item?.name) ?? r.id : '—');
  const late = ag.late[0];
  const qs: Q[] = [
    { k: 'profit', rep: 'income', q: 'qProfit', answer: whole(inc.net), bad: inc.net < 0, why: inc.net >= 0 ? t('aProfit', { gp: whole(inc.now.gp), m: share(inc.now.gp, inc.now.sales) }) : t('aLoss', { opex: whole(inc.opex) }) },
    { k: 'month', rep: 'income', q: 'qMonth', answer: whole(inc.now.sales), pct: change(inc.now.sales, inc.prev.sales), why: t('aMonth', { last: whole(inc.prev.sales) }) },
    { k: 'owe', rep: 'aged', q: 'qOwe', answer: late ? late.name : t('nobody'), why: late ? t('aOwe', { amt: whole(late.overdueMinor), days: late.daysLate, n: ag.late.length }) : t('aOweNone', { total: whole(ag.total) }), bad: !!late },
    { k: 'vat', rep: 'vat', q: 'qVat', answer: whole(vt.last?.due ?? 0), pct: vt.last && vt.prev ? change(vt.last.due, vt.prev.due) : null, upIsGood: false, why: vt.last ? t('aVat', { month: f.month(vt.last.month), date: vt.last.returnDueOn ? f.date(vt.last.returnDueOn) : '—' }) : t('vatNone') },
    { k: 'worth', rep: 'balance', q: 'qWorth', answer: whole(bal.worth), bad: bal.worth < 0, why: t('aWorth', { own: whole(bal.assetsT), owe: whole(bal.liabsT) }) },
    { k: 'cash', rep: 'balance', q: 'qCash', answer: whole(bal.cash), why: t('aCash', { pct: share(bal.cash, bal.assetsT) }) },
    { k: 'best', rep: 'bycustomer', q: 'qBest', answer: topC?.name ?? '—', why: topC ? t('aBest', { amt: whole(topC.total), pct: share(topC.total, bc.total) }) : t('noSales') },
    { k: 'item', rep: 'byitem', q: 'qItem', answer: itemName(topI), why: topI ? t('aItem', { gp: whole(topI.gp), m: share(topI.gp, topI.value) }) : t('noSales') },
    { k: 'stock', rep: 'stockvalue', q: 'qStock', answer: whole(sv.value), bad: sv.low.length > 0, why: sv.low.length ? t('aStockLow', { n: sv.low.length }) : t('aStockOk') },
  ];
  const words = q.trim().toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const hit = (x: Q) => {
    if (area !== 'all' && repOf(x.rep)?.group !== area) return false;
    if (!words.length) return true;
    const hay = `${XW[x.q][0]} ${XW[x.q][1]} ${tt(repOf(x.rep)!.title)} ${tt(repOf(x.rep)!.about)}`.toLowerCase();
    return words.some((w) => hay.includes(w));
  };
  const shown = qs.filter(hit);
  return (
    <div className="bx-page xr xr-q-page">
      <header className="xr-q-hero" data-part="bxreports.title">
        <p className="bx-kicker">{tt('reports')}</p>
        <h1 className="bx-h1">{t('libGTitle')}</h1>
        <p className="bx-muted">{t('libGSub')}</p>
        <label className="xr-ask" data-part="bxreports.filters">
          <Icon name="search" size={18} /><span className="bx-sr">{t('askLabel')}</span>
          <input type="search" value={q} placeholder={t('askPlaceholder')} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="xr-q-chips" role="group" aria-label={t('showArea')} data-part="bxreports.views">
          <button type="button" className="bx-chip" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{t('all')}</button>
          {GROUPS.map((g) => <button key={g} type="button" className="bx-chip" aria-pressed={area === g} onClick={() => setArea(g)}>{tt(g)}</button>)}
        </div>
      </header>
      <p className="bx-small bx-muted xr-q-count" data-part="bxreports.band" aria-live="polite">{t('qCount', { n: shown.length })}</p>
      <ul className="xr-q-grid" data-part="bxreports.table">
        {shown.map((x) => (
          <li key={x.k} className="xr-q">
            <h2 className="xr-q-q">{t(x.q)}</h2>
            <p className={`xr-q-a${x.bad ? ' xr-q-bad' : ''}`}>{x.bad ? <span aria-hidden="true">! </span> : null}{x.answer}</p>
            {x.pct !== undefined ? <p className="bx-small"><Delta pct={x.pct} upIsGood={x.upIsGood ?? true} /> <span className="bx-muted">{t('vsLastMonth')}</span></p> : null}
            <p className="bx-small bx-muted">{x.why}</p>
            <button type="button" className="bx-btn bx-btn-ghost xr-q-go" onClick={() => go(`/bx/reports/${x.rep}`)}>{t('seeWhy')}: {tt(repOf(x.rep)!.title)}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
          </li>
        ))}
      </ul>
      {shown.length ? null : (
        <div className="bx-panel xr-q-none">
          <p>{t('noQuestion')}</p>
          <div className="xr-q-chips">{(['kwProfit', 'kwVat', 'kwStock', 'kwCustomer'] as const).map((w) => <button key={w} type="button" className="bx-chip" onClick={() => { setQ(t(w)); setArea('all'); }}>{t(w)}</button>)}</div>
        </div>
      )}
    </div>
  );
}
