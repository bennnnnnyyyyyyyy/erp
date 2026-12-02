import { useState } from 'react';
import { freeQty, onHand } from '../../data';
import { Icon } from '../../icons';
import type { AltProps } from '../kit';
import { cmp, Head, SortTh, StateBadge, useSort, useWords } from './bits';
import { isProblem, stateOf, whName } from './facts';
import { BranchPreview, freeAt, homeCrumbs, isPreviewBranch, kmBetween, qtyAt, StateWord, useS, withBranches } from './s2ishared';

// Stock on hand I: "where is it?". Pick an item (search or tap), say how many you need and for which branch; every branch with the
// item is listed: who has enough, who has some, how far it is (sample distances: the warehouses keep no address yet), and the
// answer in one line: the nearest branch with enough. "Move from here" starts a transfer (not built yet). Works the same for 2 or 40
// branches: one row per branch, sorted by the answer.

type K = 'rank' | 'wh' | 'free' | 'onhand' | 'km';

export function OnHandI({ d: real, go }: AltProps) {
  const { t, ar } = useS();
  const { u } = useWords();
  const [preview, setPreview] = useState(false);
  const d = preview ? withBranches(real) : real;
  const firstLow = d.items.find((i) => isProblem(stateOf(d, i))) ?? d.items[0];
  const [itemId, setItemId] = useState(firstLow?.id ?? '');
  const [q, setQ] = useState('');
  const [need, setNeed] = useState('');
  const [to, setTo] = useState('');
  const [s, by] = useSort<K>('rank');
  const i = d.items.find((x) => x.id === itemId) ?? d.items[0];
  const needle = q.trim().toLowerCase();
  const found = d.items.filter((x) => !needle || `${x.sku} ${x.name} ${x.nameAr}`.toLowerCase().includes(needle));
  const name = (id: string) => whName(d, id, ar);
  if (!i) return <div className="bx-page"><p className="bx-muted">{t('noRows')}</p></div>;
  const n = Math.max(0, Math.floor(Number(need) || 0));
  const dest = d.warehouses.some((w) => w.id === to) ? to : '';
  const rows = d.warehouses.filter((w) => w.id !== dest).map((w) => {
    const free = freeAt(d, i.id, w.id), have = qtyAt(d, i.id, w.id), km = dest ? kmBetween(dest, w.id) : null;
    const fit = free <= 0 ? 2 : n && free < n ? 1 : 0;
    return { w, free, have, km, fit, st: stateOf(d, i, w.id) };
  });
  type R = (typeof rows)[number];
  const val = (r: R): number | string | null => {
    switch (s.k) {
      case 'wh': return name(r.w.id);
      case 'free': return r.free;
      case 'onhand': return r.have;
      case 'km': return r.km;
      default: return r.fit * 1e6 + (r.km ?? 9999) * 100 - Math.min(99, r.free / 100);
    }
  };
  const list = [...rows].sort((a, b) => cmp(val(a), val(b), s.up));
  const unit = u(i.uom);
  const enough = rows.filter((r) => r.fit === 0 && r.free > 0).sort((a, b) => (a.km ?? 9999) - (b.km ?? 9999) || b.free - a.free);
  const best = enough[0];
  const freeAll = rows.reduce((m, r) => m + Math.max(0, r.free), 0);
  const destFree = dest ? freeAt(d, i.id, dest) : 0;
  const answer = !n
    ? t('whereAskN')
    : dest && destFree >= n ? t('whereHereEnough', { b: name(dest), n: destFree, u: unit })
      : best ? (best.km !== null ? t('whereBestKm', { n, u: unit, b: name(best.w.id), km: best.km }) : t('whereBest', { n, u: unit, b: name(best.w.id), f: best.free }))
        : freeAll >= n ? t('whereSplit', { n, u: unit, m: freeAll }) : t('whereNone', { n, u: unit, m: freeAll });

  return (
    <div className="bx-page bx-wide xs2i-page">
      <Head go={go} crumbs={[...homeCrumbs(t), { label: t('stockOnHand') }]} title={t('whereTitle')} titlePart="bxonhand.title" actionsPart="bxonhand.actions"
        sub={t('whereSub')}
        actions={<>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={16} />{t('moveStock')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/askStock')}><Icon name="box" size={16} />{t('askStock')}</button>
        </>} />

      <section className="bx-panel xs2i-ask" data-part="bxonhand.filters" aria-label={t('whereTitle')}>
        <div className="xs2i-ask-item">
          <label className="bx-search xs2i-search"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchItems')} aria-label={t('searchItems')} /></label>
          <div className="xs2i-picklist" role="group" aria-label={t('item')}>
            {found.map((x) => <button key={x.id} type="button" className="bx-chip xs2i-chip" aria-pressed={x.id === i.id} onClick={() => setItemId(x.id)}>{ar ? x.nameAr : x.name}<small>{x.sku}</small></button>)}
            {found.length ? null : <span className="bx-muted">{t('noRows')}</span>}
          </div>
        </div>
        <div className="xs2i-ask-row">
          <label className="xs2i-field">{t('howMany', { u: unit })}
            <input type="text" inputMode="numeric" maxLength={6} value={need} placeholder="0" onChange={(e) => setNeed(e.target.value.replace(/[^0-9]/g, ''))} />
          </label>
          <label className="xs2i-field">{t('forBranch')}
            <select className="xs2i-select" value={dest} onChange={(e) => setTo(e.target.value)}>
              <option value="">{t('anyBranch')}</option>
              {d.warehouses.map((w) => <option key={w.id} value={w.id}>{name(w.id)}</option>)}
            </select>
          </label>
          <BranchPreview d={real} on={preview} set={(v) => { setPreview(v); setTo(''); }} />
        </div>
      </section>

      <p className={`xs2i-answer${n && !best && !(dest && destFree >= n) ? ' xs2i-answer-bad' : ''}`} data-part="bxonhand.band" aria-live="polite">{answer}</p>

      <div className="xs2i-split">
        <div className="bx-panel xs2i-tablebox" data-part="bxonhand.table">
          <div className="xs2i-scroll">
            <table className="bx-table xs2i-table">
              <thead><tr>
                <SortTh s={s} k="rank" by={by} title={t('rankLong')}>{t('fits')}</SortTh>
                <SortTh s={s} k="wh" by={by}>{t('branch')}</SortTh>
                <SortTh s={s} k="free" by={by} num firstUp={false} title={t('freeLong')}>{t('free')}</SortTh>
                <SortTh s={s} k="onhand" by={by} num firstUp={false}>{t('onHand')}</SortTh>
                <SortTh s={s} k="km" by={by} num title={t('kmLong')}>{t('distance')}</SortTh>
                <th scope="col"><span className="bx-sr">{t('more')}</span></th>
              </tr></thead>
              <tbody>
                {list.map((r) => (
                  <tr key={r.w.id} className={r === best ? 'xs2i-best' : undefined}>
                    <td className="xs2i-nowrap">{r.fit === 0 && r.free > 0 ? <span className="xs2i-okword">✓ {n ? t('hasEnough') : t('hasSome')}</span> : r.fit === 1 ? <span className="xs2i-warnword">! {t('hasNofM', { f: r.free, n })}</span> : <span className="xs2i-badword">✕ {t('noneFree')}</span>}{r === best ? <small className="xs2i-sub"><b>{t('nearestWord')}</b></small> : null}</td>
                    <td>{name(r.w.id)}{isPreviewBranch(r.w.id) ? <small className="bx-muted"> · {t('sampleWord')}</small> : null}{r.st !== 'ok' && r.have > 0 ? <small className="xs2i-sub"><StateWord st={r.st} /></small> : null}</td>
                    <td className="bx-num xs2i-nowrap"><b>{r.free}</b></td>
                    <td className="bx-num xs2i-nowrap bx-muted">{r.have}</td>
                    <td className="bx-num xs2i-nowrap">{r.km === null ? <span className="bx-muted">{dest ? t('unknownKm') : '—'}</span> : t('kmN', { n: r.km })}</td>
                    <td className="xs2i-nowrap">{r.free > 0 ? <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => go('/bx/soon/newTransfer')}><Icon name="truck" size={14} />{t('moveFromHere')}</button> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <aside className="bx-panel xs2i-side" data-part="bxonhand.side" aria-labelledby="xs2i-oi-side">
          <p className="bx-kicker">{i.sku}</p>
          <h2 className="bx-h3" id="xs2i-oi-side">{ar ? i.nameAr : i.name} <StateBadge d={d} i={i} /></h2>
          <dl className="xs2i-facts-dl">
            <div><dt>{t('onHand')}</dt><dd>{onHand(d, i.id)} {unit}</dd></div>
            <div><dt>{t('free')}</dt><dd>{freeQty(d, i.id)}</dd></div>
            <div><dt>{t('inBranches')}</dt><dd>{t('nOfM', { n: d.warehouses.filter((w) => qtyAt(d, i.id, w.id) > 0).length, m: d.warehouses.length })}</dd></div>
            {dest ? <div><dt>{t('freeIn', { b: name(dest) })}</dt><dd>{destFree}</dd></div> : null}
          </dl>
          <button type="button" className="bx-btn bx-btn-ghost bx-btn-sm" onClick={() => go(`/bx/stock/items/${i.id}`)}>{t('openItem')}</button>
          <p className="bx-small bx-muted">{t('kmSample')}</p>
        </aside>
      </div>
    </div>
  );
}
