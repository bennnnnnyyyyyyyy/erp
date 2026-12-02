import { itemOf, LEAD_DAYS, onHand, usedOut30 } from '../../data';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { Badge, gateOf, itemName, person, RQ, wh } from './common';
import { allReqs, reasonOf } from './facts';
import { Missing, PrevNext } from './RequestG';
import { ReqActs, SCrumbs, SLink, SNote, unitsOf, useAct, useS, valueOf, within } from './s2rshared';

// A stock request I (2 Dec 2026, round 2): decide with context. Each line says what the stock does if this request is given: how
// much stays here, whether it falls under the reorder level, how long it lasts at the last 30 days' pace, what else is waiting for the
// same item, and which other branch has some. The decision sits beside it with a one-line verdict and the asker's record.

const WINDOW = 30;

export function RequestI({ d, id, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const { msg, run, busy } = useAct(reload);
  const list = allReqs(d);
  const r = list.find((x) => x.id === id);
  if (!r) return <Missing go={go} />;
  const g = gateOf(r);
  const live = r.status === 'submitted' || r.status === 'approved';
  const asker = person(r.requesterId, ar, r.requesterName);

  const lines = r.lines.map((l) => {
    const it = itemOf(d, l.itemId);
    const here = onHand(d, l.itemId, r.warehouseId);
    const after = here - l.qty;
    const reorder = it?.reorderLevel ?? null;
    // Pace: what left this branch for this item in the last 30 days, from the stock's own movements (usedOut30, the same pace as the
    // one stock verdict in data.ts), so "lasts" agrees with the stock pages.
    const used = usedOut30(d, l.itemId, r.warehouseId);
    const perDay = used / WINDOW;
    const lasts = perDay > 0 && after > 0 ? Math.floor(after / perDay) : null;
    const lead = LEAD_DAYS[l.itemId] ?? 7;
    const others = list.filter((x) => x.id !== r.id && !x.past && (x.status === 'submitted' || x.status === 'approved') && x.lines.some((y) => y.itemId === l.itemId));
    const elsewhere = d.warehouses.filter((w) => w.id !== r.warehouseId).map((w) => ({ w, n: onHand(d, l.itemId, w.id) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
    const scale = Math.max(here, l.qty, (reorder ?? 0) * 2, 1);
    // The one stock rule (stockVerdict), applied to what stays after this request: short; at or below the reorder level; lasts less than
    // the supplier's lead time (runs out soon); lasts less than the lead time + 7 days (watch); otherwise fine.
    const verdict: 'short' | 'below' | 'soon' | 'watch' | 'ok' = after < 0 ? 'short' : reorder !== null && after <= reorder ? 'below'
      : perDay > 0 && (lasts ?? 0) < lead ? 'soon' : lasts !== null && lasts < lead + 7 ? 'watch' : 'ok';
    return { l, it, here, after, reorder, used, lasts, lead, others, elsewhere, scale, verdict };
  });
  const shortN = lines.filter((x) => x.verdict === 'short').length;
  const belowN = lines.filter((x) => x.verdict === 'below' || x.verdict === 'soon').length;
  const watchN = lines.filter((x) => x.verdict === 'watch').length;
  const verdict = !live ? t('barDone') : shortN ? t('vShort', { n: shortN }) : belowN ? t('vBelow', { n: belowN }) : watchN ? t('vWatch', { n: watchN }) : t('vOk');
  const theirs = list.filter((x) => x.requesterId === r.requesterId && x.id !== r.id && within(x.createdAt, 60));
  const theirsYes = theirs.filter((x) => x.status === 'approved' || x.status === 'issued').length;
  const theirsNo = theirs.filter((x) => x.status === 'rejected').length;

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('reqsTitle'), to: '/bx/stock/requests' }, { label: r.number }]} />
      <header className="xs2r-head" data-part="bxrequest.title">
        <div>
          <p className="bx-kicker">{t('decideContext')}</p>
          <h1 className="bx-h1 xs2r-h1">{r.number} <Badge map={RQ} s={r.status} /></h1>
          <p className="xs2r-sub">{t('reqSentence', { who: asker, n: unitsOf(r.lines), where: wh(d, r.warehouseId) })} {t('because', { why: reasonOf(r, ar) })}</p>
        </div>
        <PrevNext list={list} id={r.id} go={go} />
      </header>
      <SNote msg={msg} />
      <div className="xs2r-split">
        <div className="xs2r-main" data-part="bxrequest.lines">
          {lines.map((x, i) => (
            <section key={`${x.l.itemId}${i}`} className={`bx-panel xs2r-ctx xs2r-ctx-${live ? x.verdict : 'ok'}`}>
              <header className="xs2r-ctx-head">
                <h2 className="bx-h3"><SLink to={`/bx/stock/items/${x.l.itemId}`} go={go}>{itemName(d, x.l.itemId, ar)}</SLink> <span className="bx-muted xs2r-small">{x.it?.sku}</span></h2>
                <span className="xs2r-nowrap"><b>{x.l.qty}</b> {x.it?.uom}</span>
              </header>
              {live ? (
                <>
                  <div className="xs2r-ctxbar" role="img" aria-label={t('barAria', { here: x.here, after: Math.max(0, x.after), reorder: x.reorder ?? '—' })}>
                    <span className="xs2r-ctx-after" style={{ inlineSize: `${Math.max(0, (x.after / x.scale) * 100)}%` }} />
                    <span className="xs2r-ctx-take" style={{ inlineSize: `${(Math.min(x.l.qty, x.here) / x.scale) * 100}%` }} />
                    {x.reorder !== null ? <span className="xs2r-ctx-mark" style={{ insetInlineStart: `${(x.reorder / x.scale) * 100}%` }} /> : null}
                  </div>
                  <p className="xs2r-say">
                    {x.verdict === 'short' ? <span className="bx-bad">✕ {t('lineShort', { here: x.here, n: -x.after, uom: x.it?.uom ?? '' })}</span>
                      : x.verdict === 'below' ? <span className="bx-bad">! {t('lineBelow', { after: x.after, reorder: x.reorder ?? 0 })}</span>
                      : x.verdict === 'soon' ? <span className="bx-bad">! {t('lineSoon', { after: x.after, n: x.lasts ?? 0, lead: x.lead })}</span>
                      : x.verdict === 'watch' ? <span className="xs2r-warnword">~ {t('lineWatch', { after: x.after, n: x.lasts ?? 0, lead: x.lead })}</span>
                      : <span className="bx-good">✓ {t('lineOk', { after: x.after, reorder: x.reorder ?? '—' })}</span>}
                  </p>
                  <ul className="xs2r-ctxlist">
                    <li>{x.used ? t('paceWords', { used: x.used, uom: x.it?.uom ?? '' }) + (x.lasts !== null ? ` ${t('lastsWords', { n: x.lasts })}` : '') : t('noPace')}</li>
                    <li>{x.others.length ? <>{t('alsoWaiting')} {x.others.map((o, k) => <span key={o.id}>{k ? ', ' : ''}<SLink to={`/bx/stock/requests/${o.id}`} go={go}>{o.number}</SLink> ({o.lines.filter((y) => y.itemId === x.l.itemId).reduce((m, y) => m + y.qty, 0)})</span>)}</> : t('noOthers')}</li>
                    <li>{x.elsewhere.length ? t('elsewhere', { list: x.elsewhere.slice(0, 3).map((e) => `${wh(d, e.w.id)}: ${e.n}`).join(' · ') }) + (x.elsewhere.length > 3 ? ` ${t('moreN', { n: x.elsewhere.length - 3 })}` : '') : t('nowhereElse')}</li>
                  </ul>
                </>
              ) : <p className="bx-small bx-muted">{t('closedLine', { here: x.here })}</p>}
            </section>
          ))}
        </div>
        <aside className="xs2r-side">
          <section className={`bx-panel xs2r-pad xs2r-sticky${g === 'decide' || (r.status === 'approved' && !r.past) ? ' xs2r-hot' : ''}`} data-part="bxrequest.actions" aria-label={t('decision')}>
            <h2 className="bx-h3">{t('verdict')}</h2>
            <p className={`xs2r-say${live && shortN ? ' bx-bad' : ''}`}>{verdict}</p>
            <dl className="xs2r-who xs2r-who-col">
              <div><dt>{t('askedBy')}</dt><dd>{asker}</dd></div>
              <div><dt>{t('valueAtCost')}</dt><dd>{whole(valueOf(r.lines))}</dd></div>
              <div><dt>{t('date')}</dt><dd>{f.date(r.createdAt)}</dd></div>
            </dl>
            <div className="xs2r-decide-acts"><ReqActs r={r} run={run} busy={busy} /></div>
            {g === 'decide' ? <p className="xs2r-small bx-muted">{t('ruleShort')}</p> : null}
          </section>
          <section className="bx-panel xs2r-pad" data-part="bxrequest.side">
            <h2 className="bx-h3">{t('askerRecord', { who: asker })}</h2>
            <p className="bx-small">{theirs.length ? t('askerWords', { n: theirs.length, yes: theirsYes, no: theirsNo }) : t('askerNone')}</p>
            <p className="bx-small bx-muted">{t('historyNote')}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
