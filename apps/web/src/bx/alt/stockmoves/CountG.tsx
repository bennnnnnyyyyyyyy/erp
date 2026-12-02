import { Icon } from '../../icons';
import { money } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { Badge, call, CT, gateOf, GateLine, itemName, Note, person, To, uom, useRun, wh } from './common';
import { allCounts, reasonOf } from './facts';
import { CountBars, countValue, DeltaWords, Kv, stockAt, useC } from './s2cshared';

// Stock count, version G: Ben's pick D, pushed further. One verdict line says it all ("4 rolls missing, EGP 84 at cost: damaged");
// the two bars sit on one scale under it; a waiting count has approve / reject right there (the pick's real calls), or one line
// that says why not (your own count, or sample history). The crumbs start at Home. The other counts of the same item follow, so a
// repeating loss shows.

export function CountG({ d, id, go, reload }: AltProps) {
  const { t, ar, f } = useC();
  const r = useRun(reload);
  const all = allCounts(d);
  const c = all.find((x) => x.id === id);
  if (!c) return <div className="bx-page"><p className="bx-empty">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/counts')}>{t('backToCounts')}</button></div>;
  const g = gateOf(c);
  const unit = uom(d, c.itemId);
  const same = all.filter((x) => x.itemId === c.itemId && x.id !== c.id);
  const lostBefore = same.filter((x) => x.status === 'applied' && x.delta < 0).reduce((s, x) => s + countValue(x), 0);

  return (
    <div className="bx-page bx-wide xs2c-page">
      <header data-part="bxcount.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('stock') }, { label: t('counts'), to: '/bx/stock/counts' }, { label: c.number }]} />
        <div className="xs2c-title"><h1 className="bx-h1">{c.number}</h1><Badge map={CT} s={c.status} /></div>
        <p className="xs2c-sub"><To go={go} to={`/bx/stock/items/${c.itemId}`}>{itemName(d, c.itemId, ar)}</To> · {wh(d, c.warehouseId)}</p>
      </header>
      <section className={`bx-panel xs2c-verdict${c.delta < 0 ? ' xs2c-v-bad' : ''}`} data-part="bxcount.next">
        <p className="xs2c-v-say"><DeltaWords c={c} unit={unit} />{c.delta ? <span className="xs2c-v-why"> — {reasonOf(c, ar)}</span> : null}</p>
        <CountBars c={c} />
        <div className="xs2c-v-act" data-part="bxcount.actions">
          {g === 'decide' ? <>
            <button type="button" className="bx-btn bx-btn-yes" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'approve'), t('doneApproved', { n: c.number }))}><Icon name="check" size={16} />{t('approveCount', { n: c.countedQty, unit })}</button>
            <button type="button" className="bx-btn bx-btn-no" disabled={r.busy} onClick={() => void r.run(() => call.decideCount(c.id, 'reject'), t('doneRejected', { n: c.number }))}><Icon name="x" size={16} />{t('reject')}</button>
          </> : <GateLine gate={g} who="" kind="count" />}
          {c.status === 'applied' ? <p className="bx-small bx-muted">{t('appliedSay')}</p> : c.status === 'rejected' ? <p className="bx-small bx-muted">{t('rejectedSay')}</p> : null}
        </div>
      </section>
      <Note msg={r.msg} />
      <div className="xs2c-grid">
        <section className="bx-panel bx-pad" data-part="bxcount.general">
          <dl className="xs2c-kvs xs2c-kvs3">
            <Kv k={t('countedBy')} v={person(c.requesterId, ar)} />
            <Kv k={t('date')} v={f.date(c.createdAt)} />
            <Kv k={t('valueAtCost')} v={money(countValue(c))} bad={countValue(c) < 0} />
            <Kv k={t('onHandNow')} v={`${stockAt(d, c.itemId, c.warehouseId)} ${unit}`} />
            <Kv k={t('reason')} v={reasonOf(c, ar)} />
          </dl>
        </section>
        <aside className="bx-panel bx-pad" data-part="bxcount.side">
          <h2 className="bx-h3">{t('sameItem')}</h2>
          {same.length ? <ul className="xs2c-list">{same.map((x) => <li key={x.id}><To go={go} to={`/bx/stock/counts/${x.id}`}>{x.number}</To><span className="bx-muted">{f.short(x.createdAt)} · {wh(d, x.warehouseId)}</span><span className={x.delta < 0 ? 'bx-bad' : undefined}>{x.delta > 0 ? `+${x.delta}` : x.delta}</span></li>)}</ul> : <p className="bx-small bx-muted">{t('firstCount')}</p>}
          {lostBefore < 0 ? <p className="bx-small bx-bad">{t('lostBefore', { amount: money(-lostBefore) })}</p> : null}
        </aside>
      </div>
      <p className="bx-small bx-muted">{c.past ? t('pastNote') : t('countRule')}</p>
    </div>
  );
}
