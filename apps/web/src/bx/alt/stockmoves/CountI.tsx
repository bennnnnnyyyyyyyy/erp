import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { Badge, CT, itemName, To, uom, wh } from './common';
import { allCounts, reasonOf } from './facts';
import { costOf, countValue, DeltaWords, useC } from './s2cshared';

// Stock count, version I: what the count does. Two plain pictures of the effect: the stock (book before, after the count, the
// difference) and the books (the entry it makes, in plain words: a loss goes to stock losses, a gain back into stock, at cost). A
// waiting or rejected count says nothing has changed yet. Account names and amounts are sample; the cost is the item's sample cost.

export function CountI({ d, id, go }: AltProps) {
  const { t, ar, f } = useC();
  const c = allCounts(d).find((x) => x.id === id);
  if (!c) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}>{t('backToCounts')}</button></div>;
  const unit = uom(d, c.itemId);
  const v = Math.abs(countValue(c));
  const applied = c.status === 'applied';
  const entry = c.delta < 0
    ? [{ acc: t('accLoss'), dr: v, cr: 0 }, { acc: t('accStock'), dr: 0, cr: v }]
    : c.delta > 0 ? [{ acc: t('accStock'), dr: v, cr: 0 }, { acc: t('accGain'), dr: 0, cr: v }] : [];

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcount.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts'), to: '/bx/stock/counts' }, { label: c.number }]} />
        <p className="bx-kicker">{t('effectKicker')}</p>
        <div className="xs2c-title"><h1 className="bx-h1">{c.number}</h1><Badge map={CT} s={c.status} /></div>
        <p className="xs2c-sub"><To go={go} to={`/bx/stock/items/${c.itemId}`}>{itemName(d, c.itemId, ar)}</To> · {wh(d, c.warehouseId)} · {f.date(c.createdAt)} · {reasonOf(c, ar)}</p>
      </header>
      <p className="xs2c-say" data-part="bxcount.next">{applied ? t('effectApplied') : c.status === 'submitted' ? t('effectWaiting') : t('effectNone')}</p>
      <div className="xs2c-two">
        <section className="bx-panel bx-pad" data-part="bxcount.general">
          <h2 className="bx-h3">{t('onStock')}</h2>
          <div className="xs2c-flow">
            <div><span className="bx-kicker">{t('bookBefore')}</span><b>{c.expectedQty} {unit}</b></div>
            <span className="xs2c-flow-op" aria-hidden="true">{c.delta < 0 ? '−' : '+'}</span>
            <div><span className="bx-kicker">{t('difference')}</span><b className={c.delta < 0 ? 'bx-bad' : undefined}>{Math.abs(c.delta)} {unit}</b></div>
            <span className="xs2c-flow-op" aria-hidden="true">=</span>
            <div><span className="bx-kicker">{t('bookAfter')}</span><b>{c.countedQty} {unit}</b></div>
          </div>
          <p className="bx-small"><DeltaWords c={c} unit={unit} /></p>
        </section>
        <section className="bx-panel bx-pad" data-part="bxcount.side">
          <h2 className="bx-h3">{t('onBooks')}</h2>
          {entry.length ? <>
            <p className="bx-small">{c.delta < 0 ? t('booksLoss', { amount: money(v), n: Math.abs(c.delta), cost: money(costOf(c.itemId)) }) : t('booksGain', { amount: money(v), n: c.delta, cost: money(costOf(c.itemId)) })}</p>
            <table className="bx-table xs2c-je">
              <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
              <tbody>{entry.map((e) => <tr key={e.acc}><td>{e.acc}</td><td className="bx-num">{e.dr ? money(e.dr) : ''}</td><td className="bx-num">{e.cr ? money(e.cr) : ''}</td></tr>)}</tbody>
            </table>
          </> : <p className="bx-small bx-muted">{t('noEntry')}</p>}
          <p className="bx-small bx-muted">{t('booksNote')}</p>
        </section>
      </div>
    </div>
  );
}
