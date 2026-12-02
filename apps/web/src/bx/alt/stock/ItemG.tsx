import { useState } from 'react';
import { COST, freeQty, onHand, PRICE } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, Fold } from '../kit';
import { cmp, ItemWalk, NoItem, SortTh, StateBadge, signed, useSort, useWords } from './bits';
import { isProblem, LEAD_DAYS, mainSupplier, stateOf, whName } from './facts';
import { cover30, coverTone, coverWords, homeCrumbs, usedIn, useS } from './s2ishared';

// Item G: Ben's pick B, pushed further (critique-stock.md, Item B P2). The same record (general facts, stock by warehouse,
// movements, "what happens next"), plus: a verdict line on top that says how long the stock lasts; the warehouse table has a total
// row and "move from here" on each branch; movements sort by any column (newest first); usage over six 30-day windows, said in words.

export const MOVE_W = { receipt: 'mvIn', issue: 'mvOut', transfer_out: 'mvTrOut', transfer_in: 'mvTrIn', adjustment: 'mvCount' } as const;
export type MoveKey = (typeof MOVE_W)[keyof typeof MOVE_W] | 'mvOther';
export const moveKey = (kind: string): MoveKey => (MOVE_W as Record<string, MoveKey>)[kind] ?? (kind.includes('adj') ? 'mvCount' : 'mvOther');

type WK = 'wh' | 'onhand' | 'res' | 'free' | 'share';
type MK = 'date' | 'kind' | 'wh' | 'ref' | 'qty';

export function ItemG({ d, id, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const f = useFmt();
  const i = d.items.find((x) => x.id === id);
  const [ws, wby] = useSort<WK>('onhand', false);
  const [ms, mby] = useSort<MK>('date', false);
  const [all, setAll] = useState(false);
  if (!i) return <NoItem go={go} />;
  const base = '/bx/stock/items';
  const name = ar ? i.nameAr : i.name;
  const have = onHand(d, i.id), free = freeQty(d, i.id), st = stateOf(d, i), cover = cover30(d, i.id), unit = u(i.uom);
  const rows = d.stock.filter((s) => s.itemId === i.id).map((s) => ({ s, res: s.onHand - s.available, share: have ? s.onHand / have : 0 }));
  type WR = (typeof rows)[number];
  const wval = (r: WR): number | string => (ws.k === 'wh' ? whName(d, r.s.warehouseId, ar) : ws.k === 'onhand' ? r.s.onHand : ws.k === 'res' ? r.res : ws.k === 'free' ? r.s.available : r.share);
  const wrows = [...rows].sort((a, b) => cmp(wval(a), wval(b), ws.up));
  const moves = d.ledger.filter((m) => m.itemId === i.id).map((m) => ({ m, ref: m.requestNumber ?? (m.requestId ? d.reqs.find((r) => r.id === m.requestId)?.number : null) ?? m.ref ?? '' }));
  type MR = (typeof moves)[number];
  const mval = (r: MR): number | string => (ms.k === 'date' ? r.m.postedAt : ms.k === 'kind' ? t(moveKey(r.m.kind)) : ms.k === 'wh' ? whName(d, r.m.warehouseId, ar) : ms.k === 'ref' ? r.ref : r.m.qty);
  const mrows = [...moves].sort((a, b) => cmp(mval(a), mval(b), ms.up));
  const windows = [5, 4, 3, 2, 1, 0].map((k) => ({ k, n: usedIn(d, i.id, (k + 1) * 30, k * 30) }));
  const maxW = Math.max(1, ...windows.map((w) => w.n));
  const last = windows[5]!.n, before = windows[4]!.n;
  const change = before ? Math.round(((last - before) / before) * 100) : null;
  const usage = last === before ? t('usageSame', { n: last, u: unit }) : change === null ? t('usageNew', { n: last, u: unit }) : change > 0 ? t('usageUp', { n: last, m: before, p: change, u: unit }) : t('usageDown', { n: last, m: before, p: -change, u: unit });
  const lead = LEAD_DAYS[i.id] ?? 7;
  // One verdict (stateOf, from stockVerdict): the words and the "lasts" figure come from the same coverDays.
  const verdict = st === 'out' ? t('verdictOut') : st === 'low' ? t('verdictLow', { n: have, level: i.reorderLevel ?? 0, u: unit })
    : st === 'soon' ? t('verdictSoon', { n: have, u: unit, c: coverWords(t, cover), lead }) : st === 'watch' ? t('verdictWatch', { n: have, u: unit, c: coverWords(t, cover), lead })
    : t('verdictOk', { n: have, u: unit, c: coverWords(t, cover) });
  const buy = isProblem(st);
  const sup = mainSupplier(d, i.id);
  const winLabel = (k: number) => (k === 0 ? t('last30') : t('daysAgo', { a: k * 30, b: (k + 1) * 30 }));

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Crumbs go={go} items={[...homeCrumbs(t), { label: t('items'), to: base }, { label: `${i.sku} · ${name}` }]} />
      <div className="bx-panel xs2i-cmdbar" data-part="bxitem.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(buy ? '/bx/buy/orders' : '/bx/soon/askStock')}><Icon name={buy ? 'cart' : 'box'} size={16} />{buy ? t('makePo') : t('askStock')}</button>
        <button type="button" className="bx-btn" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/stock/counts')}><Icon name="check" size={16} />{t('countStock')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <span className="xs2i-grow" />
        <ItemWalk d={d} i={i} go={go} base={base} />
      </div>

      <div className="xs2i-split">
        <article className="bx-panel xs2i-rec">
          <header className="xs2i-rec-head" data-part="bxitem.title">
            <div>
              <p className="bx-kicker">{t('item')}</p>
              <h1 className="bx-h1">{i.sku} · {name}</h1>
            </div>
            <StateBadge d={d} i={i} />
          </header>
          <p className={`xs2i-verdict xs2i-verdict-${st}`}>{verdict}</p>

          <Fold title={t('general')} className="xs2i-fold">
            <dl className="xs2i-fields" data-part="bxitem.general">
              <div><dt>{t('code')}</dt><dd>{i.sku}</dd></div>
              <div><dt>{t('nameEn')}</dt><dd>{i.name}</dd></div>
              <div><dt>{t('nameAr')}</dt><dd lang="ar">{i.nameAr}</dd></div>
              <div><dt>{t('unit')}</dt><dd>{unit}</dd></div>
              <div><dt>{t('reorderAt')}</dt><dd>{i.reorderLevel ?? <span className="bx-muted">{t('notSet')}</span>}</dd></div>
              <div><dt>{t('supplier')}</dt><dd>{sup?.name ?? '—'} <small className="bx-muted">{t('leadSample', { n: LEAD_DAYS[i.id] ?? 7 })}</small></dd></div>
              <div><dt>{t('price')}</dt><dd>{PRICE[i.id] ? money(PRICE[i.id]!) : '—'}</dd></div>
              <div><dt>{t('cost')}</dt><dd>{COST[i.id] ? money(COST[i.id]!) : '—'}</dd></div>
            </dl>
          </Fold>

          <Fold title={t('byWarehouse')} className="xs2i-fold">
            <div className="xs2i-scroll" data-part="bxitem.lines">
              <table className="bx-table xs2i-table">
                <thead>
                  <tr>
                    <SortTh s={ws} k="wh" by={wby}>{t('warehouse')}</SortTh>
                    <SortTh s={ws} k="onhand" by={wby} num firstUp={false}>{t('onHand')}</SortTh>
                    <SortTh s={ws} k="res" by={wby} num firstUp={false} title={t('reservedLong')}>{t('reserved')}</SortTh>
                    <SortTh s={ws} k="free" by={wby} num firstUp={false} title={t('freeLong')}>{t('free')}</SortTh>
                    <SortTh s={ws} k="share" by={wby} num firstUp={false}>{t('share')}</SortTh>
                    <th scope="col"><span className="bx-sr">{t('more')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {wrows.map((r) => (
                    <tr key={r.s.warehouseId}>
                      <td>{whName(d, r.s.warehouseId, ar)}</td>
                      <td className="bx-num">{r.s.onHand}</td>
                      <td className="bx-num bx-muted">{r.res}</td>
                      <td className="bx-num">{r.s.available}</td>
                      <td className="bx-num bx-muted">{Math.round(r.share * 100)}%</td>
                      <td className="xs2i-nowrap">{r.s.available > 0 ? <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={14} />{t('moveFromHere')}</button> : <span className="bx-muted bx-small">{t('nothingFree')}</span>}</td>
                    </tr>
                  ))}
                  {wrows.length ? null : <tr><td colSpan={6} className="bx-muted">{t('inNoWarehouse')}</td></tr>}
                </tbody>
                <tfoot>
                  <tr className="xs2i-total"><th scope="row">{t('total')}</th><td className="bx-num"><b>{have}</b></td><td className="bx-num">{have - free}</td><td className="bx-num"><b>{free}</b></td><td className="bx-num">100%</td><td /></tr>
                </tfoot>
              </table>
            </div>
          </Fold>

          <Fold title={t('usage')} className="xs2i-fold">
            <p className="xs2i-says">{usage}</p>
            <div className="xs2i-usage" role="img" aria-label={usage}>
              {windows.map((w) => (
                <div key={w.k} className={`xs2i-usage-col${w.k === 0 ? ' xs2i-usage-now' : ''}`}>
                  <span className="xs2i-usage-n">{w.n}</span>
                  <span className="xs2i-usage-bar"><span style={{ blockSize: `${(w.n / maxW) * 100}%` }} /></span>
                  <small>{winLabel(w.k)}</small>
                </div>
              ))}
            </div>
          </Fold>

          <Fold title={t('movements')} className="xs2i-fold">
            {mrows.length ? (
              <div className="xs2i-scroll">
                <table className="bx-table xs2i-table">
                  <thead>
                    <tr>
                      <SortTh s={ms} k="date" by={mby} firstUp={false}>{t('date')}</SortTh>
                      <SortTh s={ms} k="kind" by={mby}>{t('movement')}</SortTh>
                      <SortTh s={ms} k="wh" by={mby}>{t('warehouse')}</SortTh>
                      <SortTh s={ms} k="ref" by={mby}>{t('reference')}</SortTh>
                      <SortTh s={ms} k="qty" by={mby} num firstUp={false}>{t('qty')}</SortTh>
                    </tr>
                  </thead>
                  <tbody>
                    {(all ? mrows : mrows.slice(0, 10)).map((r) => (
                      <tr key={r.m.id}>
                        <td className="xs2i-nowrap">{f.date(r.m.postedAt)}</td>
                        <td>{t(moveKey(r.m.kind))}</td>
                        <td>{whName(d, r.m.warehouseId, ar)}</td>
                        <td className="bx-muted">{r.ref || '—'}</td>
                        <td className={`bx-num ${r.m.qty < 0 ? 'xs2i-out' : 'xs2i-in'}`}>{signed(r.m.qty)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {mrows.length > 10 ? <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" aria-expanded={all} onClick={() => setAll(!all)}>{all ? t('showFewer') : t('showAllN', { n: mrows.length })}</button> : null}
              </div>
            ) : <p className="bx-muted">{t('noMoves')}</p>}
          </Fold>
        </article>

        <aside className="xs2i-side-stack" data-part="bxitem.side">
          <section className={`bx-panel xs2i-next xs2i-next-${st}`} data-part="bxitem.next" aria-labelledby="xs2i-g-next">
            <h2 className="bx-h3" id="xs2i-g-next">{t('whatNext')}</h2>
            <p>{st === 'ok' ? t('nextOk') : st === 'soon' ? t('nextSoon', { c: coverWords(t, cover), lead }) : st === 'watch' ? t('nextWatch', { c: coverWords(t, cover), lead }) : t('nextBuy', { n: have, level: i.reorderLevel ?? 0 })}</p>
            <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(st === 'ok' ? '/bx/soon/askStock' : '/bx/buy/orders')}><Icon name={st === 'ok' ? 'box' : 'cart'} size={16} />{st === 'ok' ? t('askStock') : t('makePo')}</button>
          </section>
          <section className="bx-panel xs2i-facts" data-part="bxitem.totals" aria-labelledby="xs2i-g-facts">
            <h2 className="bx-h3" id="xs2i-g-facts">{t('stock')}</h2>
            <dl>
              <div><dt>{t('onHand')}</dt><dd>{have} {unit}</dd></div>
              <div><dt>{t('free')}</dt><dd>{free}</dd></div>
              <div><dt>{t('lasts')}</dt><dd className={coverTone(st)}>{coverWords(t, cover)}</dd></div>
              <div><dt>{t('stockValue')}</dt><dd>{whole(have * (COST[i.id] ?? 0))}</dd></div>
            </dl>
          </section>
        </aside>
      </div>
      <p className="bx-small bx-muted xs2i-note">{t('paceNote')}</p>
    </div>
  );
}
