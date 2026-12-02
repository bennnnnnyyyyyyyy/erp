import { useState } from 'react';
import { Icon } from '../../icons';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { call, itemName, Note, To, uom, useRun, wh } from './common';
import { allCounts } from './facts';
import { useC } from './s2cshared';

// Stock counts, version G: what to count next. Counts had no pick (Ben disliked A-F), so this starts from his patterns: what needs
// someone stands out, plain words. Every item in every branch gets a reason to be counted (never counted, not counted for N days,
// moved a lot lately, low stock) and the list puts the most urgent first. Each row has its own count box: type what is on the shelf
// and send it; it goes for approval through the same call as the old count page (the stock changes only once someone approves).
type Spot = { itemId: string; wh: string; onHand: number; last: string | null; moves: number; low: boolean; score: number };

export function CountsG({ d, go, reload }: AltProps) {
  const { t, ar, f } = useC();
  const r = useRun(reload);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [showAll, setShowAll] = useState(false);
  const counts = allCounts(d);
  const since = Date.now() - 30 * 86_400_000;
  const spots: Spot[] = d.stock.map((s) => {
    const mine = counts.filter((c) => c.itemId === s.itemId && c.warehouseId === s.warehouseId && c.status === 'applied');
    const last = mine.length ? mine.map((c) => c.createdAt).sort().reverse()[0]! : null;
    const moves = d.ledger.filter((m) => m.itemId === s.itemId && m.warehouseId === s.warehouseId && new Date(m.postedAt).getTime() >= since).length;
    const item = d.items.find((i) => i.id === s.itemId);
    const low = item?.reorderLevel != null && s.onHand <= item.reorderLevel;
    const age = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86_400_000) : 999;
    return { itemId: s.itemId, wh: s.warehouseId, onHand: s.onHand, last, moves, low, score: Math.min(age, 120) + moves * 8 + (low ? 40 : 0) };
  }).sort((a, b) => b.score - a.score);
  const waiting = counts.filter((c) => c.status === 'submitted' && !c.past);
  const shown = showAll ? spots : spots.slice(0, 6);
  const key = (s: Spot) => `${s.itemId}|${s.wh}`;
  const why = (s: Spot) => [
    s.last ? t('lastCounted', { n: Math.floor((Date.now() - new Date(s.last).getTime()) / 86_400_000) }) : t('neverCounted'),
    s.moves ? t('movedN', { n: s.moves }) : null,
    s.low ? t('lowNow') : null,
  ].filter(Boolean).join(' · ');
  const send = (s: Spot) => {
    const n = Number(typed[key(s)]);
    void r.run(() => call.newCount(s.itemId, s.wh, n, t('cycleReason')), t('countSent', { item: itemName(d, s.itemId, ar), n }));
    setTyped({ ...typed, [key(s)]: '' });
  };

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcounts.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts') }]} />
        <h1 className="bx-h1">{t('countNextTitle')}</h1>
        <p className="xs2c-say">{t('countNextSay', { n: spots.length })}{waiting.length ? <b> {t('waitingN', { n: waiting.length })}</b> : null}</p>
      </header>
      {waiting.length ? (
        <section className="bx-panel bx-pad xs2c-wait" data-part="bxcounts.band">
          <p className="bx-kicker">{t('waitingTitle')}</p>
          <ul className="xs2c-list">{waiting.map((c) => <li key={c.id}><To go={go} to={`/bx/stock/counts/${c.id}`}>{c.number}</To><span>{itemName(d, c.itemId, ar)} · {wh(d, c.warehouseId)}</span><span className={c.delta < 0 ? 'bx-bad' : undefined}>{c.delta > 0 ? `+${c.delta}` : c.delta}</span></li>)}</ul>
        </section>
      ) : null}
      <Note msg={r.msg} />
      <section className="bx-panel" data-part="bxcounts.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs2c-table">
            <thead><tr><th scope="col">#</th><th scope="col">{t('item')}</th><th scope="col">{t('warehouse')}</th><th scope="col">{t('whyCount')}</th><th scope="col" className="bx-num">{t('inBooks')}</th><th scope="col">{t('onShelf')}</th></tr></thead>
            <tbody>{shown.map((s, n) => {
              const v = typed[key(s)] ?? '';
              const diff = v === '' ? null : Number(v) - s.onHand;
              return (
                <tr key={key(s)} className={n < 3 ? 'xs2c-r-top' : undefined}>
                  <td className="bx-muted">{n + 1}</td>
                  <td><To go={go} to={`/bx/stock/items/${s.itemId}`}>{itemName(d, s.itemId, ar)}</To></td>
                  <td>{wh(d, s.wh)}</td>
                  <td className="bx-small">{why(s)}{s.last ? <small className="xs2c-sub">{f.date(s.last)}</small> : null}</td>
                  <td className="bx-num">{s.onHand} {uom(d, s.itemId)}</td>
                  <td><div className="xs2c-count-in">
                    <input inputMode="numeric" value={v} placeholder={t('typeCount')} aria-label={t('countedOf', { item: itemName(d, s.itemId, ar) })} onChange={(e) => setTyped({ ...typed, [key(s)]: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
                    <button type="button" className="bx-btn" disabled={v === '' || r.busy} onClick={() => send(s)}><Icon name="send" size={14} />{t('sendCount')}</button>
                  </div>{diff !== null ? <small className={`xs2c-sub${diff ? ' bx-bad' : ''}`}>{diff === 0 ? t('matches') : diff < 0 ? t('shortBy', { n: -diff }) : t('tooMany', { n: diff })}</small> : null}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        {spots.length > 6 ? <button type="button" className="bx-btn bx-btn-ghost xs2c-more" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? t('showTop') : t('showAllN', { n: spots.length })}</button> : null}
      </section>
      <p className="bx-small bx-muted">{t('countRule')}</p>
    </div>
  );
}
