import { Icon } from '../../icons';
import { money, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { SUPPLIER_FACTS } from '../../data';
import type { AltProps } from '../kit';
import { billGross, bills, chev, daysFrom, itemName, Missing, supName, To, useSort } from './lib';
import { BStBadge, BSteps, bSt, Kv, termsOf, useB } from './p2bshared';

// Supplier bill, version G: Ben's pick B, pushed further (critique). The money left to pay comes first, with its date and a bar of what
// is paid; the steps run across the page; the payments are listed; the VAT you can claim back is said once, plainly; paid / left are
// not repeated in a side panel. The lines sort. The supplier box says what we owe them in all and when.
type LCol = 'item' | 'qty' | 'cost' | 'total';

export function BillG({ d, id, go }: AltProps) {
  const { t, ar, f } = useB();
  const s = useSort<LCol>('total');
  const list = bills(d);
  const b = list.find((x) => x.id === id);
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const at = list.indexOf(b);
  const prev = list[at - 1];
  const next = list[at + 1];
  const st = bSt(b);
  const n = daysFrom(b.due);
  const pct = Math.round((b.paidMinor / (billGross(b) || 1)) * 100);
  const lines = s.sort(b.po.lines.map((l, k) => ({ ...l, k })), { item: (l) => itemName(d, l.itemId, ar), qty: (l) => l.qty, cost: (l) => l.unitCostMinor, total: (l) => l.qty * l.unitCostMinor });
  const owe = SUPPLIER_FACTS[b.supplierId]?.owedMinor ?? 0;
  const others = list.filter((x) => x.supplierId === b.supplierId && x.id !== b.id && x.openMinor > 0);
  const say = st === 'paid' ? t('heroPaid', { date: f.date(b.paidAt ?? b.due) })
    : st === 'overdue' ? t('heroLate', { amount: money(b.openMinor), days: -n })
      : t('heroOpen', { amount: money(b.openMinor), date: f.date(b.due), n });

  return (
    <div className="bx-page bx-wide xp2b-page">
      <header data-part="bxbill.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} />
        <div className="xp2b-rtitle"><h1 className="bx-h1">{b.number} · {supName(d, b.supplierId)}</h1><BStBadge b={b} /></div>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxbill.actions">
        {st !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payThis')}</button> : null}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        <span className="bx-cmd-gap" />
        <button type="button" className="bx-btn bx-btn-ghost" disabled={!prev} onClick={() => prev && go(`/bx/buy/bills/${prev.id}`)} aria-label={t('newer')}><Icon name={chev(ar, 'back')} size={16} /></button>
        <span className="bx-small bx-muted">{t('nOfM', { n: at + 1, m: list.length })}</span>
        <button type="button" className="bx-btn bx-btn-ghost" disabled={!next} onClick={() => next && go(`/bx/buy/bills/${next.id}`)} aria-label={t('older')}><Icon name={chev(ar, 'fwd')} size={16} /></button>
      </div>
      <section className={`bx-panel xp2b-hero xp2b-h-${st}`} data-part="bxbill.next">
        <div>
          <p className="xp2b-hero-say">{st === 'overdue' ? <span className="xp2b-ic"><Icon name="alert" size={18} /></span> : st === 'paid' ? <span className="xp2b-ic"><Icon name="check" size={18} /></span> : null}{say}</p>
          <div className="xp2b-paidbar"><span className="xp2b-track" role="img" aria-label={t('paidPct', { pct })}><i style={{ inlineSize: `${pct}%` }} /></span><small>{t('paidPct', { pct })}</small></div>
          <p className="bx-small bx-muted">{t('heroSub', { paid: money(b.paidMinor), total: money(billGross(b)) })}</p>
        </div>
        <BSteps b={b} />
      </section>
      <div className="xp2b-rgrid">
        <div className="xp2b-rmain">
          <section className="bx-panel bx-pad" data-part="bxbill.general">
            <h2 className="bx-h3">{t('details')}</h2>
            <dl className="xp2b-kvs">
              <Kv k={t('supplier')} v={<To go={go} to={`/bx/buy/suppliers/${b.supplierId}`}>{supName(d, b.supplierId)}</To>} />
              <Kv k={t('billDate')} v={f.date(b.date)} />
              <Kv k={t('dueOn')} v={f.date(b.due)} bad={st === 'overdue'} />
              <Kv k={t('fromPo')} v={<To go={go} to={`/bx/buy/orders/${b.po.id}`}>{b.po.number}</To>} />
              <Kv k={t('terms')} v={t('termsDays', { n: termsOf(b.supplierId) })} />
              <Kv k={t('goodsGot')} v={b.po.receivedAt ? f.date(b.po.receivedAt) : '—'} />
            </dl>
          </section>
          <section className="bx-panel" data-part="bxbill.lines">
            <div className="bx-tablewrap">
              <table className="bx-table xp2b-table">
                <thead><tr>{s.th('item', t('item'))}{s.th('qty', t('qty'), true)}{s.th('cost', t('unitCost'), true)}{s.th('total', t('lineTotal'), true)}</tr></thead>
                <tbody>{lines.map((l) => <tr key={l.k}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{money(l.unitCostMinor)}</td><td className="bx-num">{money(l.qty * l.unitCostMinor)}</td></tr>)}</tbody>
              </table>
            </div>
            <dl className="xp2b-totals" data-part="bxbill.totals">
              <Kv k={t('beforeVat')} v={money(b.subMinor)} />
              <Kv k={t('vat14')} v={money(b.vatMinor)} />
              <Kv k={<b>{t('totalWithVat')}</b>} v={<b>{money(billGross(b))}</b>} />
              <Kv k={t('paidSoFar')} v={money(b.paidMinor)} />
              <Kv k={<b>{t('leftToPay')}</b>} v={<b>{money(b.openMinor)}</b>} bad={st === 'overdue'} />
            </dl>
            <p className="xp2b-vatnote"><span className="xp2b-ic"><Icon name="coin" size={14} /></span>{t('vatBack', { amount: money(b.vatMinor) })}</p>
          </section>
        </div>
        <aside className="xp2b-rside" data-part="bxbill.side">
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('payments')}</h2>
            {b.paidMinor > 0 ? <ul className="xp2b-list"><li><span>{b.paidAt ? f.date(b.paidAt) : '—'}</span><span className="bx-num">{money(b.paidMinor)}</span></li></ul> : <p className="bx-small bx-muted">{t('noPayments')}</p>}
          </section>
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('supplier')}</h2>
            <p>{owe > 0 ? t('weOweAll', { amount: whole(owe) }) : t('weOweNothing')}</p>
            {others.length ? <><p className="bx-kicker xp2b-gap">{t('otherOpen')}</p><ul className="xp2b-list">{others.map((o) => <li key={o.id}><To go={go} to={`/bx/buy/bills/${o.id}`}>{o.number}</To><span className="bx-muted">{f.short(o.due)}</span><span className="bx-num">{money(o.openMinor)}</span></li>)}</ul></> : null}
          </section>
        </aside>
      </div>
      <p className="bx-small bx-muted">{t('sampleBill')}</p>
    </div>
  );
}
