import { useMemo } from 'react';
import { act, itemOf, PEOPLE, poTotal, vatOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { type AltProps, useCompanyName } from '../kit';
import { bills, chev, expected, gross, itemName, Missing, supName, Top, useRun, useSort, whName } from './lib';
import { daysTxt, StandWords, standing, termsDays, useP2O } from './p2oshared';

// bxpo I: Ben's pick D as the paper the supplier gets. A calm page: our company and the supplier, where to deliver and by when, the
// lines, the totals and who ordered it, as it would be printed or sent. One quiet line above the paper says where the order stands;
// receive (the pick's real call), print and send sit there too.

type K = 'no' | 'item' | 'qty' | 'cost' | 'total';

export function PoI({ d, id, go, reload }: AltProps) {
  const { t, ar } = useP2O();
  const f = useFmt();
  const company = useCompanyName();
  const { busy, run, note } = useRun(reload);
  const s = useSort<K>('no', 'asc');
  const bl = useMemo(() => bills(d), [d]);
  const p = d.pos.find((x) => x.id === id);
  if (!p) return <Missing go={go} back="/bx/buy/orders" label={t('backToOrders')} />;
  const sup = d.suppliers.find((x) => x.id === p.supplierId);
  const at = d.pos.indexOf(p);
  const prev = d.pos[at - 1];
  const next = d.pos[at + 1];
  const st = standing(p, bl);
  const who = p.createdBy ? PEOPLE[p.createdBy] : undefined;
  const rows = s.sort(p.lines.map((l, i) => ({ l, i })), { no: (r) => r.i, item: (r) => itemName(d, r.l.itemId, ar), qty: (r) => r.l.qty, cost: (r) => r.l.unitCostMinor, total: (r) => r.l.qty * r.l.unitCostMinor });

  return (
    <div className="bx-page bx-wide xp2o-page">
      <Top screen="bxpo" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('purchaseOrders'), to: '/bx/buy/orders' }, { label: p.number }]}
        title={<>{p.number} · {supName(d, p.supplierId)}</>}
        actions={<>
          {p.status === 'ordered' && !p.past ? <button type="button" className="bx-btn bx-btn-primary" disabled={busy} onClick={() => run(() => act.receive(p.id), t('receivedDone', { n: p.number }))}><Icon name="truck" size={16} />{t('receiveGoods')}</button> : null}
          {st.bill ? <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/bills/${st.bill!.id}`)}><Icon name="file" size={16} />{t('openBill')}</button> : null}
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/sendEmail')}><Icon name="send" size={16} />{t('sendSupplier')}</button>
          <span className="xp2o-pager">
            <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/orders/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
            <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/orders/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          </span>
        </>} />
      {note}
      <p className="xp2o-calmline" data-part="bxpo.next"><StandWords s={st} fmt={f.date} wide />{p.past && p.status === 'ordered' ? <span className="bx-muted"> · {t('sampleReadOnly')}</span> : null}</p>
      <article className="xp2o-paper" aria-label={t('paperLabel', { n: p.number })}>
        <header className="xp2o-paper-head" data-part="bxpo.general">
          <div>
            <p className="xp2o-paper-co">{company}</p>
            <p className="bx-small bx-muted">{t('fromUs')}</p>
          </div>
          <div className="xp2o-paper-title">
            <h2>{t('purchaseOrder')}</h2>
            <dl className="xp2o-dl xp2o-dl-1">
              <div className="xp2o-pair"><dt>{t('hNo')}</dt><dd><b>{p.number}</b></dd></div>
              <div className="xp2o-pair"><dt>{t('hOrdered')}</dt><dd>{f.date(p.createdAt)}</dd></div>
            </dl>
          </div>
        </header>
        <div className="xp2o-paper-cols">
          <section>
            <h3 className="xp2o-paper-k">{t('toSupplier')}</h3>
            <p><b>{supName(d, p.supplierId)}</b></p>
            {sup ? <p className="bx-small">{sup.address ?? sup.city}<br />{sup.contact} · <bdi>{sup.phone}</bdi></p> : null}
          </section>
          <section>
            <h3 className="xp2o-paper-k">{t('deliverTo')}</h3>
            <p><b>{whName(d, p)}</b></p>
            <p className="bx-small">{t('deliverBy', { date: f.date(expected(p)) })}</p>
          </section>
          <section>
            <h3 className="xp2o-paper-k">{t('paymentTerms')}</h3>
            <p><b>{daysTxt(t, termsDays(p.supplierId))}</b></p>
            <p className="bx-small">{t('termsLine')}</p>
          </section>
        </div>
        <div className="bx-tablewrap" data-part="bxpo.lines">
          <table className="bx-table xp2o-table xp2o-paper-table">
            <thead><tr>{s.th('no', '#')}<th scope="col">{t('code')}</th>{s.th('item', t('item'))}{s.th('qty', t('hQty'), true)}{s.th('cost', t('hCost'), true)}<th scope="col" className="bx-num">{t('vat')}</th>{s.th('total', t('hTotal'), true)}</tr></thead>
            <tbody>{rows.map(({ l, i }) => {
              const it = itemOf(d, l.itemId);
              return (
                <tr key={`${l.itemId}${i}`}>
                  <td className="bx-muted">{i + 1}</td>
                  <td className="bx-muted">{it?.sku}</td>
                  <td>{itemName(d, l.itemId, ar)}</td>
                  <td className="bx-num xp2o-nw">{l.qty} {it?.uom}</td>
                  <td className="bx-num xp2o-nw">{money(l.unitCostMinor)}</td>
                  <td className="bx-num">14%</td>
                  <td className="bx-num xp2o-nw">{money(l.qty * l.unitCostMinor)}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <div className="xp2o-paper-foot">
          <div className="bx-small">
            <p><b>{t('pleaseNote')}</b> {t('quoteNumber', { n: p.number })}</p>
            <p>{t('orderedByLine', { name: who ? (ar ? who.nameAr : who.name) : '—', date: f.date(p.createdAt) })}</p>
          </div>
          <dl className="xp2o-totals" data-part="bxpo.totals">
            <div className="xp2o-pair"><dt>{t('beforeVat')}</dt><dd>{money(poTotal(p))}</dd></div>
            <div className="xp2o-pair"><dt>{t('vat14')}</dt><dd>{money(vatOf(poTotal(p)))}</dd></div>
            <div className="xp2o-pair xp2o-grand"><dt>{t('totalWithVat')}</dt><dd>{money(gross(p))}</dd></div>
          </dl>
        </div>
        {p.status === 'cancelled' ? <p className="xp2o-stamp" role="note">{t('stCancelled')}</p> : null}
      </article>
      <p className="bx-small bx-muted xp2o-foot" data-part="bxpo.side">{t('paperFoot')}</p>
    </div>
  );
}
