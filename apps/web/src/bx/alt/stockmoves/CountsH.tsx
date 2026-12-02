import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, call, CT, gateOf, itemName, Note, person, To, uom, useRun, wh } from './common';
import { allCounts, reasonOf } from './facts';
import { countValue, DeltaWords, useC } from './s2cshared';

// Stock counts, version H: results in money. The top line says what counting found over the last 90 days, in money at cost (lost and
// found, and the net), and which item costs the most. The table sorts on every column (newest first) and leads with the difference
// in words and its value. A count that waits for a decision gets approve / reject in its row (the pick's real calls; your own count
// says it needs someone else).
type Col = 'date' | 'number' | 'item' | 'wh' | 'delta' | 'value' | 'status';

export function CountsH({ d, go, reload }: AltProps) {
  const { t, ar, f } = useC();
  const r = useRun(reload);
  const s = useSort<Col>('date');
  const all = allCounts(d);
  const d90 = all.filter((c) => c.status === 'applied' && Date.now() - new Date(c.createdAt).getTime() <= 90 * 86_400_000);
  const lost = d90.filter((c) => c.delta < 0).reduce((x, c) => x + countValue(c), 0);
  const found = d90.filter((c) => c.delta > 0).reduce((x, c) => x + countValue(c), 0);
  const byItem = new Map<string, number>();
  for (const c of d90) byItem.set(c.itemId, (byItem.get(c.itemId) ?? 0) + countValue(c));
  const worst = [...byItem.entries()].sort((a, b) => a[1] - b[1])[0];
  const rows = s.by(all, (c, k) => (k === 'date' ? c.createdAt : k === 'number' ? c.number : k === 'item' ? itemName(d, c.itemId, ar) : k === 'wh' ? wh(d, c.warehouseId) : k === 'delta' ? c.delta : k === 'value' ? countValue(c) : c.status));
  const th = (c: Col, label: Parameters<typeof t>[0], num = false) => <SortTh col={c} s={s.s} press={s.press} label={t(label)} num={num} text={c === 'item' || c === 'wh' || c === 'number'} />;

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcounts.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts') }]} />
        <h1 className="bx-h1">{t('countResults')}</h1>
      </header>
      <section className="bx-panel bx-pad xs2c-money" data-part="bxcounts.band">
        <div><span className="bx-kicker">{t('lost90')}</span><b className="bx-bad">{money(-lost)}</b></div>
        <div><span className="bx-kicker">{t('found90')}</span><b>{money(found)}</b></div>
        <div><span className="bx-kicker">{t('net90')}</span><b className={lost + found < 0 ? 'bx-bad' : undefined}>{money(lost + found)}</b></div>
        <p className="xs2c-say">{t('moneySay', { n: d90.length, net: money(Math.abs(lost + found)), way: t(lost + found < 0 ? 'wayLost' : 'wayFound') })}{worst && worst[1] < 0 ? ` ${t('worstSay', { item: itemName(d, worst[0], ar), amount: money(-worst[1]) })}` : ''}</p>
      </section>
      <Note msg={r.msg} />
      <section className="bx-panel" data-part="bxcounts.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs2c-table">
            <thead><tr>{th('date', 'date')}{th('number', 'number')}{th('item', 'item')}{th('wh', 'warehouse')}{th('delta', 'difference', true)}{th('value', 'valueAtCost', true)}{th('status', 'status')}<th scope="col"><span className="bx-sr">{t('decide')}</span></th></tr></thead>
            <tbody>{rows.map((c) => {
              const g = gateOf(c);
              return (
                <tr key={c.id} className={c.status === 'submitted' && !c.past ? 'xs2c-r-wait' : undefined}>
                  <td className="xs2c-nowrap">{f.date(c.createdAt)}</td>
                  <td className="xs2c-nowrap"><To go={go} to={`/bx/stock/counts/${c.id}`}>{c.number}</To></td>
                  <td>{itemName(d, c.itemId, ar)}<small className="xs2c-sub">{reasonOf(c, ar)} · {person(c.requesterId, ar)}</small></td>
                  <td>{wh(d, c.warehouseId)}</td>
                  <td className="bx-num"><DeltaWords c={c} unit={uom(d, c.itemId)} /></td>
                  <td className={`bx-num${countValue(c) < 0 ? ' bx-bad' : ''}`}>{money(countValue(c))}</td>
                  <td><Badge map={CT} s={c.status} /></td>
                  <td>{g === 'decide' ? <div className="xs2c-row-btns">
                    <button type="button" className="bx-btn bx-btn-yes" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'approve'), t('doneApproved', { n: c.number }))}><Icon name="check" size={14} />{t('approve')}</button>
                    <button type="button" className="bx-btn bx-btn-no" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'reject'), t('doneRejected', { n: c.number }))}><Icon name="x" size={14} />{t('reject')}</button>
                  </div> : g === 'own' ? <span className="bx-small bx-muted">{t('ownWait')}</span> : null}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted">{t('costNote')}</p>
    </div>
  );
}
