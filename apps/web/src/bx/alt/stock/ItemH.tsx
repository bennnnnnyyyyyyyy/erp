import { useState } from 'react';
import { onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { ItemWalk, NoItem, StateBadge, signed, To, useWords } from './bits';
import { events, stateOf, whName } from './facts';
import { moveKey } from './ItemG';
import { homeCrumbs, useS } from './s2ishared';

// Item H: the item's story. Every movement in and out, newest first, each with the stock it left behind (the running stock is
// counted back from today's stock, so it always ends at what the warehouses hold). On top, a step line of the stock over time, said
// in words; the reorder level is a dashed line. Below the past, "what comes next": waiting requests, open orders and purchase orders
// on their expected dates (the same events as the other stock pages). Filter by warehouse and by in / out.

type Dir = 'all' | 'in' | 'out';

export function ItemH({ d, id, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const f = useFmt();
  const [wh, setWh] = useState('');
  const [dir, setDir] = useState<Dir>('all');
  const [newest, setNewest] = useState(true);
  const i = d.items.find((x) => x.id === id);
  if (!i) return <NoItem go={go} />;
  const base = '/bx/stock/items';
  const name = ar ? i.nameAr : i.name;
  const unit = u(i.uom);
  const now = onHand(d, i.id, wh || undefined);
  // Newest first, with the stock after each movement, counted back from today's stock.
  const desc = d.ledger.filter((m) => m.itemId === i.id && (!wh || m.warehouseId === wh)).sort((a, b) => b.postedAt.localeCompare(a.postedAt));
  let after = now;
  const story = desc.map((m) => { const row = { m, after }; after -= m.qty; return row; });
  const startAt = after;
  const ins = desc.filter((m) => m.qty > 0).reduce((n, m) => n + m.qty, 0), outs = -desc.filter((m) => m.qty < 0).reduce((n, m) => n + m.qty, 0);
  const shown = story.filter((r) => dir === 'all' || (dir === 'in' ? r.m.qty > 0 : r.m.qty < 0));
  const list = newest ? shown : [...shown].reverse();
  const low = story.length ? story.reduce((a, b) => (b.after < a.after ? b : a)) : null;

  // The step line (oldest to newest), with today's stock at the end.
  const asc = [...story].reverse();
  const t0 = asc.length ? new Date(asc[0]!.m.postedAt).getTime() : Date.now();
  const t1 = Date.now();
  const level = !wh ? i.reorderLevel : null;
  const top = Math.max(1, startAt, ...asc.map((r) => r.after), level ?? 0) * 1.1;
  const W = 600, H = 140;
  const x = (ms: number) => (t1 === t0 ? W : ((ms - t0) / (t1 - t0)) * W);
  const y = (n: number) => H - (Math.max(0, n) / top) * H;
  let path = `M0 ${y(startAt)}`;
  for (const r of asc) { const px = x(new Date(r.m.postedAt).getTime()); path += ` H${px.toFixed(1)} V${y(r.after).toFixed(1)}`; }
  path += ` H${W}`;
  const said = asc.length
    ? t('storySays', { a: startAt, d: f.date(asc[0]!.m.postedAt), n: now, u: unit, i: ins, o: outs }) + (low && low.after < now ? ` ${t('storyLow', { n: low.after, d: f.date(low.m.postedAt) })}` : '')
    : t('storyNone');

  const next = events(d, i.id).filter((e) => e.kind !== 'start');
  const st = stateOf(d, i);

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Crumbs go={go} items={[...homeCrumbs(t), { label: t('items'), to: base }, { label: `${i.sku} · ${name}` }]} />
      <header className="xs2i-story-head">
        <div data-part="bxitem.title">
          <p className="bx-kicker">{t('itemStory')}</p>
          <h1 className="bx-h1">{name} <StateBadge d={d} i={i} /></h1>
          <p className="xs2i-sub">{i.sku} · {t('nowHave', { n: now, u: unit })}{wh ? ` · ${whName(d, wh, ar)}` : ''}</p>
        </div>
        <div className="xs2i-acts" data-part="bxitem.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go(st === 'ok' ? '/bx/soon/askStock' : '/bx/buy/orders')}><Icon name={st === 'ok' ? 'box' : 'cart'} size={16} />{st === 'ok' ? t('askStock') : t('makePo')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <ItemWalk d={d} i={i} go={go} base={base} />
        </div>
      </header>

      <section className="bx-panel xs2i-chart" data-part="bxitem.totals" aria-labelledby="xs2i-h-chart">
        <h2 className="bx-h3" id="xs2i-h-chart">{t('stockOverTime')}</h2>
        <p className="xs2i-says">{said}</p>
        {asc.length ? (
          <figure className="xs2i-step">
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={said}>
              {level !== null ? <line x1={0} x2={W} y1={y(level)} y2={y(level)} className="xs2i-step-level" /> : null}
              <path d={path} className="xs2i-step-line" />
            </svg>
            <figcaption className="xs2i-step-x"><span>{f.date(asc[0]!.m.postedAt)}</span>{level !== null ? <span className="xs2i-step-key">{t('dashIsLevel', { n: level })}</span> : null}<span>{t('today')}</span></figcaption>
          </figure>
        ) : null}
      </section>

      <div className="xs2i-tools" data-part="bxitem.general">
        <label className="xs2i-inline">{t('warehouse')}
          <select className="xs2i-select" value={wh} onChange={(e) => setWh(e.target.value)}>
            <option value="">{t('allBranches')}</option>
            {d.warehouses.map((w) => <option key={w.id} value={w.id}>{whName(d, w.id, ar)}</option>)}
          </select>
        </label>
        <div className="bx-seg" role="group" aria-label={t('show')}>
          {(['all', 'in', 'out'] as Dir[]).map((k) => <button key={k} type="button" aria-pressed={dir === k} className={dir === k ? 'on' : undefined} onClick={() => setDir(k)}>{t(k === 'all' ? 'dirAll' : k === 'in' ? 'dirIn' : 'dirOut')}</button>)}
        </div>
        <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => setNewest(!newest)} aria-pressed={!newest}>{newest ? t('newestFirst') : t('oldestFirst')} ↕</button>
      </div>

      <div className="xs2i-split">
        <section className="bx-panel xs2i-story" data-part="bxitem.lines" aria-labelledby="xs2i-h-past">
          <h2 className="bx-h3" id="xs2i-h-past">{t('whatHappened')}</h2>
          {list.length ? (
            <ol className="xs2i-tl">
              {list.map(({ m, after: left }) => {
                const req = m.requestId ? d.reqs.find((r) => r.id === m.requestId) : undefined;
                const ref = m.requestNumber ?? req?.number ?? m.ref;
                return (
                  <li key={m.id} className={m.qty < 0 ? 'xs2i-tl-out' : 'xs2i-tl-in'}>
                    <span className="xs2i-tl-dot" aria-hidden="true">{m.qty < 0 ? '−' : '+'}</span>
                    <div className="xs2i-tl-body">
                      <p className="xs2i-tl-what"><b>{t(moveKey(m.kind))}</b> <span className={m.qty < 0 ? 'xs2i-out' : 'xs2i-in'}>{signed(m.qty)} {unit}</span></p>
                      <p className="bx-small bx-muted">{f.date(m.postedAt)} · {whName(d, m.warehouseId, ar)}{ref ? <> · {req ? <To go={go} to={`/bx/stock/requests/${req.id}`}>{ref}</To> : ref}</> : null}</p>
                    </div>
                    <span className="xs2i-tl-after"><small>{t('leftAfter')}</small><b>{left}</b></span>
                  </li>
                );
              })}
            </ol>
          ) : <p className="bx-muted">{t('noMoves')}</p>}
          {list.length && !wh && dir === 'all' ? <p className="bx-small bx-muted">{t('startedWith', { n: startAt })}</p> : null}
        </section>

        <aside className="bx-panel xs2i-side" data-part="bxitem.next" aria-labelledby="xs2i-h-next">
          <h2 className="bx-h3" id="xs2i-h-next">{t('comesNext')}</h2>
          {next.length ? (
            <ol className="xs2i-tl xs2i-tl-next">
              {next.map((e) => (
                <li key={e.key} className={e.qty < 0 ? 'xs2i-tl-out' : 'xs2i-tl-in'}>
                  <span className="xs2i-tl-dot" aria-hidden="true">{e.qty < 0 ? '−' : '+'}</span>
                  <div className="xs2i-tl-body">
                    <p className="xs2i-tl-what"><b>{t(e.kind === 'po' ? 'evPo' : e.kind === 'order' ? 'evOrder' : 'evRequest')}</b> <span className={e.qty < 0 ? 'xs2i-out' : 'xs2i-in'}>{signed(e.qty)}</span></p>
                    <p className="bx-small bx-muted">{t('expected', { d: f.date(new Date(e.at).toISOString()) })} · {e.to ? <To go={go} to={e.to}>{e.ref}</To> : e.ref}</p>
                  </div>
                  <span className={`xs2i-tl-after${e.bal < 0 ? ' xs2i-tl-short' : ''}`}><small>{t('freeAfter')}</small><b>{e.bal}</b></span>
                </li>
              ))}
            </ol>
          ) : <p className="bx-muted">{t('nothingComing')}</p>}
          <p className="bx-small bx-muted">{t('nextNote')}</p>
        </aside>
      </div>
    </div>
  );
}
