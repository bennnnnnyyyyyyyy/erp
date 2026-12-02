import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { itemName, Top, useSort } from './lib';
import { Hd, Lk, priceMove, PriceWord, spendIn, supFacts, supNameOf, useP2S } from './p2sshared';

// bxsuppliers J: spend and price change per supplier. What we bought from each supplier in the last 30 or 60 days, against the same
// number of days before it (like with like), with the change said in words; then every item whose price moved, dearer first in words
// and with a symbol. The bars only repeat what the words say.

type Win = 30 | 60;
type SK = 'name' | 'now' | 'before' | 'change' | 'share' | 'dearer';
type PK = 'item' | 'sup' | 'before' | 'last' | 'pct' | 'when';

const pctOf = (now: number, before: number) => (before ? Math.round(((now - before) / before) * 100) : null);

export function SupsJ({ d, go }: AltProps) {
  const { t, ar } = useP2S();
  const f = useFmt();
  const [win, setWin] = useState<Win>(30);
  const [sup, setSup] = useState('');
  const ss = useSort<SK>('now');
  const ps = useSort<PK>('when');
  const rows = d.suppliers.map((s) => {
    const x = supFacts(d, s);
    const moves = x.items.map((i) => ({ i, m: priceMove(d, s.id, i) })).filter((r) => r.m && r.m.before);
    return { s, now: spendIn(d, s.id, win, 0), before: spendIn(d, s.id, win * 2, win), moves, dearer: moves.filter((r) => (r.m?.pct ?? 0) > 0).length, cheaper: moves.filter((r) => (r.m?.pct ?? 0) < 0).length };
  });
  const totNow = rows.reduce((n, r) => n + r.now, 0);
  const totBefore = rows.reduce((n, r) => n + r.before, 0);
  const max = Math.max(1, ...rows.flatMap((r) => [r.now, r.before]));
  const top = [...rows].sort((a, b) => b.now - a.now)[0];
  const chg = pctOf(totNow, totBefore);
  const change = (now: number, before: number) => {
    const p = pctOf(now, before);
    if (p === null) return now ? t('newInWindow') : t('noneBoth');
    if (p === 0) return t('sameAsBefore');
    return p > 0 ? t('upPct', { n: p }) : t('downPct', { n: -p });
  };
  const shownS = ss.sort(rows, { name: (r) => r.s.name, now: (r) => r.now, before: (r) => r.before, change: (r) => pctOf(r.now, r.before) ?? -9999, share: (r) => r.now, dearer: (r) => r.dearer - r.cheaper });
  const prices = rows.filter((r) => !sup || r.s.id === sup).flatMap((r) => r.moves.map((x) => ({ s: r.s, i: x.i, m: x.m! })));
  const shownP = ps.sort(prices, {
    item: (r) => itemName(d, r.i, ar), sup: (r) => r.s.name, before: (r) => r.m.before?.cost ?? 0, last: (r) => r.m.last.cost, pct: (r) => r.m.pct ?? 0, when: (r) => r.m.last.at,
  });
  const nDearer = prices.filter((r) => (r.m.pct ?? 0) > 0).length;

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} kicker={t('suppliers')} title={t('spendTitle')}
        actions={<button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>} />

      <div className="xp2s-bar" data-part="bxsuppliers.filters">
        <div className="bx-seg" role="group" aria-label={t('period')} data-part="bxsuppliers.views">
          {([30, 60] as const).map((w) => <button key={w} type="button" aria-pressed={win === w} onClick={() => setWin(w)}>{t('lastNDays', { n: w })}</button>)}
        </div>
        <span className="bx-small bx-muted">{t('comparedWith', { n: win })}</span>
      </div>

      <p className="xp2s-verdict" data-part="bxsuppliers.band">
        <span className="xp2s-ic"><Icon name="chart" size={18} /></span>
        <span>
          {t('spendSays', { n: win, amount: whole(totNow), change: chg === null ? t('newInWindow') : chg === 0 ? t('sameAsBefore') : chg > 0 ? t('upPct', { n: chg }) : t('downPct', { n: -chg }), before: whole(totBefore) })}
          {top && top.now > 0 ? ` ${t('topShare', { who: top.s.name, n: Math.round((top.now / (totNow || 1)) * 100) })}` : ''}
        </span>
      </p>

      <section className="bx-panel xp2s-tablebox" data-part="bxsuppliers.table" aria-label={t('spendBySupplier')}>
        <h2 className="bx-h3 xp2s-boxh">{t('spendBySupplier')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {ss.th('name', <Hd short={t('hSupplier')} full={t('hSupplierFull')} />)}
              {ss.th('now', <Hd short={t('hLastN', { n: win })} full={t('hLastNFull', { n: win })} />, true)}
              {ss.th('before', <Hd short={t('hBefore')} full={t('hBeforeFull', { n: win })} />, true)}
              <th scope="col"><span className="bx-sr">{t('chart')}</span></th>
              {ss.th('change', <Hd short={t('hChange')} full={t('hChangeFull')} />)}
              {ss.th('share', <Hd short={t('hShare')} full={t('hShareFull')} />, true)}
              {ss.th('dearer', <Hd short={t('hPrices')} full={t('hPricesFull')} />)}
            </tr></thead>
            <tbody>
              {shownS.map((r) => {
                const p = pctOf(r.now, r.before);
                return (
                  <tr key={r.s.id} className={sup === r.s.id ? 'xp2s-picked' : undefined}>
                    <td><Lk go={go} to={`/bx/buy/suppliers/${r.s.id}`} className="xp2s-name">{r.s.name}</Lk><span className="xp2s-sub">{r.s.city}</span></td>
                    <td className="bx-num xp2s-nowrap"><b>{whole(r.now)}</b></td>
                    <td className="bx-num xp2s-nowrap bx-muted">{whole(r.before)}</td>
                    <td className="xp2s-barcell"><div className="xp2s-twobar" aria-hidden="true"><span className="xp2s-b-now" style={{ inlineSize: `${(r.now / max) * 100}%` }} /><span className="xp2s-b-before" style={{ inlineSize: `${(r.before / max) * 100}%` }} /></div></td>
                    <td className="xp2s-nowrap">{p !== null && p > 0 ? <span aria-hidden="true">▲ </span> : p !== null && p < 0 ? <span aria-hidden="true">▼ </span> : null}{change(r.now, r.before)}</td>
                    <td className="bx-num">{totNow ? `${Math.round((r.now / totNow) * 100)}%` : '—'}</td>
                    <td>
                      {r.moves.length ? <span className={r.dearer ? 'xp2s-pw-up' : undefined}>{t('pricesSummary', { up: r.dearer, down: r.cheaper, same: r.moves.length - r.dearer - r.cheaper })}</span> : <span className="bx-muted">{t('noPriceHistory')}</span>}
                      <span className="xp2s-sub"><button type="button" className="xp2s-linkbtn" aria-pressed={sup === r.s.id} onClick={() => setSup(sup === r.s.id ? '' : r.s.id)}>{sup === r.s.id ? t('showAllPrices') : t('showItsPrices')}</button></span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr>
              <th scope="row">{t('total')}</th>
              <td className="bx-num xp2s-nowrap">{whole(totNow)}</td>
              <td className="bx-num xp2s-nowrap">{whole(totBefore)}</td>
              <td />
              <td className="xp2s-nowrap">{change(totNow, totBefore)}</td>
              <td className="bx-num">{totNow ? '100%' : '—'}</td>
              <td />
            </tr></tfoot>
          </table>
        </div>
        <p className="bx-legend xp2s-key"><span><i className="xp2s-k-now" />{t('lastNDays', { n: win })}</span><span><i className="xp2s-k-before" />{t('theNBefore', { n: win })}</span></p>
      </section>

      <section className="bx-panel xp2s-tablebox" data-part="bxsuppliers.side" aria-labelledby="xp2s-j-prices">
        <div className="xp2s-boxhead">
          <h2 className="bx-h3" id="xp2s-j-prices">{t('priceChanges')}</h2>
          <label className="xp2s-field"><span>{t('hSupplier')}</span>
            <select value={sup} onChange={(e) => setSup(e.target.value)}>
              <option value="">{t('allSuppliers')}</option>
              {d.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          </label>
        </div>
        <p className="xp2s-says">{prices.length ? (nDearer ? t('dearerSays', { n: nDearer, of: prices.length }) : t('noneDearer', { of: prices.length })) : t('noPriceHistory')}</p>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {ps.th('item', <Hd short={t('hItem')} full={t('hItem')} />)}
              {ps.th('sup', <Hd short={t('hSupplier')} full={t('hSupplierFull')} />)}
              {ps.th('before', <Hd short={t('hPriceBefore')} full={t('hPriceBeforeFull')} />, true)}
              {ps.th('last', <Hd short={t('hPriceLast')} full={t('hPriceLastFull')} />, true)}
              {ps.th('pct', <Hd short={t('hChange')} full={t('hPriceChangeFull')} />)}
              {ps.th('when', <Hd short={t('hLastBought')} full={t('hLastBoughtFull')} />)}
            </tr></thead>
            <tbody>
              {shownP.map((r) => (
                <tr key={`${r.s.id}${r.i}`} className={(r.m.pct ?? 0) > 0 ? 'xp2s-row-up' : undefined}>
                  <td>{itemName(d, r.i, ar)}</td>
                  <td>{supNameOf(d, r.s.id)}</td>
                  <td className="bx-num xp2s-nowrap bx-muted">{r.m.before ? money(r.m.before.cost) : '—'}</td>
                  <td className="bx-num xp2s-nowrap"><b>{money(r.m.last.cost)}</b></td>
                  <td className="xp2s-nowrap"><PriceWord pct={r.m.pct} /></td>
                  <td className="xp2s-nowrap">{f.date(r.m.last.at)}<span className="xp2s-sub"><Lk go={go} to={`/bx/buy/orders/${r.m.last.po.id}`}>{r.m.last.po.number}</Lk></span></td>
                </tr>
              ))}
              {shownP.length ? null : <tr><td colSpan={6} className="bx-muted">{t('noPriceHistory')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted xp2s-foot">{t('spendNote')}</p>
    </div>
  );
}
