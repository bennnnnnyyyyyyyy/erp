import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { BillBadge, chev, expected, gross, itemName, Missing, supExtra, Top, useSort, whName } from './lib';
import { daysTo, DuePill, dueIn, Hd, Lk, poStands, spendIn, supFacts, tel, useP2S } from './p2sshared';

// bxsupplier H: Ben's pick D with the critique fixes. One money verdict with the date and the bills it is made of (no second "we owe"
// in a side box); the facts strip says terms, buying and what is on the way; the bills and the orders sort by any column (newest
// first), the orders say where each one stands (on the way, billed and open, paid); open bills stand out, paid ones stay quiet.

type BK = 'no' | 'date' | 'due' | 'total' | 'left';
type OK = 'no' | 'date' | 'wh' | 'stand' | 'total';

export function SupH({ d, id, go }: AltProps) {
  const { t, ar } = useP2S();
  const f = useFmt();
  const bs = useSort<BK>('date');
  const os = useSort<OK>('date');
  const s = d.suppliers.find((x) => x.id === id);
  if (!s) return <Missing go={go} back="/bx/buy/suppliers" label={t('backToSuppliers')} />;
  const x = supFacts(d, s);
  const at = d.suppliers.indexOf(s);
  const prev = d.suppliers[at - 1];
  const next = d.suppliers[at + 1];
  const sep = t('listSep');
  const bills = bs.sort(x.bills, { no: (b) => b.number, date: (b) => b.date, due: (b) => b.due, total: (b) => b.subMinor + b.vatMinor, left: (b) => b.openMinor });
  const pos = os.sort(x.pos, { no: (p) => p.number, date: (p) => p.createdAt, wh: (p) => whName(d, p), stand: (p) => t(poStands(p, x.bills).k), total: (p) => gross(p) });

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsupplier" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers'), to: '/bx/buy/suppliers' }, { label: s.name }]} kicker={t('supplier')}
        title={s.name} badges={<DuePill f={x} strong />}
        sub={<>{supExtra(s.id).cat[ar ? 1 : 0]} · {s.city} · {s.contact} · <a className="xp2s-tel" href={tel(s.phone)}><span className="xp2s-ic"><Icon name="phone" size={12} /></span><bdi>{s.phone}</bdi></a></>}
        actions={<>
          <button type="button" className="bx-icon-btn" disabled={!prev} onClick={() => prev && go(`/bx/buy/suppliers/${prev.id}`)} aria-label={t('prev')} title={t('prev')}><Icon name={chev(ar, 'back')} /></button>
          <span className="bx-small bx-muted">{t('nOfM', { n: at + 1, m: d.suppliers.length })}</span>
          <button type="button" className="bx-icon-btn" disabled={!next} onClick={() => next && go(`/bx/buy/suppliers/${next.id}`)} aria-label={t('next')} title={t('next')}><Icon name={chev(ar, 'fwd')} /></button>
          {x.owed > 0 ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : null}
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newPurchaseOrder')}><Icon name="plus" size={16} />{t('newPo')}</button>
        </>} />

      <section className={`xp2s-money${x.owed > 0 ? ' xp2s-money-due' : ''}`} data-part="bxsupplier.next" aria-label={t('moneyVerdict')}>
        <p className="xp2s-money-big">
          {x.owed > 0 && x.dueAt && x.inDays !== null
            ? t('verdictDue', { amount: whole(x.owed), date: f.date(x.dueAt), when: dueIn(t, x.inDays) })
            : t('verdictClear')}
        </p>
        <p className="xp2s-money-why">
          {x.owed > 0 ? t('madeOf', { list: x.open.map((b) => `${b.number} (${whole(b.openMinor)})`).join(sep) }) : x.lastPaid ? t('lastPaidOn', { date: f.date(x.lastPaid) }) : ''}
          {x.coming.length ? ` ${t('onTheWay', { list: x.coming.map((p) => t('poExpectedShort', { n: p.number, date: f.short(expected(p)) })).join(sep) })}` : ''}
        </p>
      </section>

      <dl className="xp2s-strip" data-part="bxsupplier.totals">
        <div><dt>{t('paymentTerms')}</dt><dd>{t('daysN', { n: x.terms })}</dd></div>
        <div><dt>{t('bought30')}</dt><dd>{whole(spendIn(d, s.id, 30, 0))}</dd></div>
        <div><dt>{t('ordersToReceive')}</dt><dd>{x.coming.length}</dd></div>
        <div><dt>{t('hLastFull')}</dt><dd>{x.last ? `${f.short(x.last.receivedAt ?? x.last.createdAt)} · ${x.last.number}` : '—'}</dd></div>
      </dl>

      <section className="bx-panel xp2s-tablebox" data-part="bxsupplier.lines" aria-labelledby="xp2s-h-bills">
        <h2 className="bx-h3 xp2s-boxh" id="xp2s-h-bills">{t('billsN', { n: x.bills.length })}<span className="bx-muted bx-small"> · {t('openN', { n: x.open.length })}</span></h2>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {bs.th('no', <Hd short={t('hBill')} full={t('hBillFull')} />)}
              {bs.th('date', <Hd short={t('hBillDate')} full={t('hBillDateFull')} />)}
              {bs.th('due', <Hd short={t('hDue')} full={t('hDueFull')} />)}
              {bs.th('total', <Hd short={t('total')} full={t('hTotalFull')} />, true)}
              {bs.th('left', <Hd short={t('hLeft')} full={t('hLeftFull')} />, true)}
              <th scope="col">{t('status')}</th>
            </tr></thead>
            <tbody>
              {bills.map((b) => (
                <tr key={b.id} className={`xp2s-click${b.openMinor > 0 ? ' xp2s-row-due' : ' xp2s-row-quiet'}`} onClick={() => go(`/bx/buy/bills/${b.id}`)}>
                  <td><Lk go={go} to={`/bx/buy/bills/${b.id}`}>{b.number}</Lk><span className="xp2s-sub">{t('fromOrder', { n: b.po.number })}</span></td>
                  <td className="xp2s-nowrap">{f.date(b.date)}</td>
                  <td className="xp2s-nowrap">{b.openMinor > 0 ? <><b>{f.date(b.due)}</b><span className="xp2s-sub">{dueIn(t, daysTo(b.due))}</span></> : <span className="bx-muted">{b.paidAt ? t('paidOn', { date: f.short(b.paidAt) }) : '—'}</span>}</td>
                  <td className="bx-num xp2s-nowrap">{money(b.subMinor + b.vatMinor)}</td>
                  <td className="bx-num xp2s-nowrap">{b.openMinor > 0 ? <b>{money(b.openMinor)}</b> : <span className="bx-muted">{money(0)}</span>}</td>
                  <td><BillBadge s={b.status} part={b.part} /></td>
                </tr>
              ))}
              {bills.length ? null : <tr><td colSpan={6} className="bx-muted">{t('noBills')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bx-panel xp2s-tablebox" data-part="bxsupplier.side" aria-labelledby="xp2s-h-pos">
        <h2 className="bx-h3 xp2s-boxh" id="xp2s-h-pos">{t('ordersN', { n: x.pos.length })}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {os.th('no', <Hd short={t('hOrder')} full={t('hOrderFull')} />)}
              {os.th('date', <Hd short={t('hOrdered')} full={t('hOrderedFull')} />)}
              {os.th('wh', <Hd short={t('branch')} full={t('hBranchFull')} />)}
              {os.th('stand', <Hd short={t('hStands')} full={t('hStandsFull')} />)}
              {os.th('total', <Hd short={t('total')} full={t('hTotalFull')} />, true)}
            </tr></thead>
            <tbody>
              {pos.map((p) => {
                const st = poStands(p, x.bills);
                return (
                  <tr key={p.id} className={`xp2s-click${st.tone === 'way' ? ' xp2s-row-way' : st.tone === 'done' || st.tone === 'off' ? ' xp2s-row-quiet' : ''}`} onClick={() => go(`/bx/buy/orders/${p.id}`)}>
                    <td><Lk go={go} to={`/bx/buy/orders/${p.id}`}>{p.number}</Lk><span className="xp2s-sub">{p.lines.map((l) => itemName(d, l.itemId, ar)).join(sep)}</span></td>
                    <td className="xp2s-nowrap">{f.date(p.createdAt)}</td>
                    <td>{whName(d, p)}</td>
                    <td className="xp2s-nowrap"><span className={`xp2s-stand xp2s-stand-${st.tone}`}>{st.tone === 'way' ? <span className="xp2s-ic"><Icon name="truck" size={14} /></span> : null}{t(st.k)}</span>{st.tone === 'way' ? <span className="xp2s-sub">{t('expectedOn', { date: f.short(expected(p)) })}</span> : null}</td>
                    <td className="bx-num xp2s-nowrap">{money(gross(p))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="bx-panel xp2s-pad" data-part="bxsupplier.general" aria-labelledby="xp2s-h-contact">
        <h2 className="bx-h3" id="xp2s-h-contact">{t('details')}</h2>
        <dl className="xp2s-dl">
          <div><dt>{t('contact')}</dt><dd>{s.contact}</dd></div>
          <div><dt>{t('phone')}</dt><dd><a className="xp2s-tel" href={tel(s.phone)}><bdi>{s.phone}</bdi></a></dd></div>
          <div><dt>{t('city')}</dt><dd>{s.city}</dd></div>
          <div><dt>{t('taxNo')}</dt><dd><bdi>{supExtra(s.id).tax}</bdi></dd></div>
          <div><dt>{t('bank')}</dt><dd><bdi>{supExtra(s.id).bank}</bdi></dd></div>
        </dl>
      </section>
      <p className="bx-small bx-muted xp2s-foot">{t('sampleTerms')}</p>
    </div>
  );
}
