import { DateInput } from '../../../components/DateInput';
import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import { type AltProps, useCompanyName } from '../kit';
import { useT } from '../../words';
import { BillBadge, bills, DAY, itemName, Missing, supExtra, supName, termsOf, Top, usePW } from './lib';
import { PAPER } from './words';

const pp = (k: keyof typeof PAPER) => `${PAPER[k][0]} / ${PAPER[k][1]}`;

// bxbill E: Odoo-style bill beside the supplier's paper (Business Central calls it an incoming document). The supplier's bill shows on
// one side; the booked fields on the other. Pointing at a field lights the place on the paper it came from, so the person can check
// each one; fields can be changed here and saved on this page.

type Spot = 'supplier' | 'ref' | 'date' | 'lines' | 'total' | null;

export function BillE({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const tw = useT().t;
  const company = useCompanyName() || tw('sampleCompany');
  const b = bills(d).find((x) => x.id === id);
  const [spot, setSpot] = useState<Spot>(null);
  const [ref, setRef] = useState(() => (b ? `INV/${b.po.number.slice(-4)}/${new Date(b.date).getFullYear()}` : ''));
  const [date, setDate] = useState(() => (b ? b.date.slice(0, 10) : ''));
  const [terms, setTerms] = useState(() => (b ? termsOf(b.supplierId) : 30));
  const [saved, setSaved] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const p = b.po;
  const due = new Date(new Date(date || b.date).getTime() + terms * DAY).toISOString();
  const x = supExtra(b.supplierId);
  const sup = d.suppliers.find((s) => s.id === b.supplierId);
  const field = (k: Exclude<Spot, null>) => ({ onFocus: () => setSpot(k), onBlur: () => setSpot(null), onMouseEnter: () => setSpot(k), onMouseLeave: () => setSpot(null) });
  const lit = (k: Exclude<Spot, null>) => (spot === k ? ' xp-lit' : '');
  const tick = (k: string) => setChecked(checked.includes(k) ? checked.filter((c) => c !== k) : [...checked, k]);
  const checks = ['supplier', 'ref', 'date', 'lines', 'total'] as const;
  const tickBtn = (k: string) => (
    <button type="button" className="xp-tickbtn" aria-pressed={checked.includes(k)} onClick={() => tick(k)} aria-label={t('markChecked')} title={t('markChecked')}><Icon name="check" size={14} /></button>
  );

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxbill" go={go} crumbs={[{ label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} kicker={t('supplierBill')} title={b.number} badges={<BillBadge s={b.status} part={b.part} />}
        sub={t('checkedNofM', { n: checked.length, m: checks.length })}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/orders/${p.id}`)}><Icon name="cart" size={16} />{p.number}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => setSaved(true)}><Icon name="check" size={16} />{t('save')}</button>
        </>} />
      {saved ? <p className="bx-note bx-note-ok" role="status">{t('savedLocal')}</p> : null}
      <div className="xp-split">
        <figure className="xp-paper" data-part="bxbill.side" aria-label={t('suppliersPaper')}>
          <figcaption className="bx-small bx-muted"><Icon name="file" size={14} /> {t('suppliersPaper')}</figcaption>
          <div className="xp-paper-sheet">
            <header className={`xp-paper-head${lit('supplier')}`}>
              <b>{sup?.name ?? supName(d, b.supplierId)}</b>
              <span>{sup?.city}</span>
              <span>{pp('paperTaxId')} <bdi>{x.tax}</bdi></span>
            </header>
            <h3 className="xp-paper-title">{pp('paperTitle')}</h3>
            <div className="xp-paper-meta">
              <span className={lit('ref').trim() || undefined}>{pp('paperNo')} <b><bdi>{ref}</bdi></b></span>
              <span className={lit('date').trim() || undefined}>{pp('paperDate')} <b><bdi>{f.date(date || b.date)}</bdi></b></span>
              <span>{pp('paperOrder')} <b><bdi>{p.number}</bdi></b></span>
              <span>{pp('paperBillTo')} <b><bdi>{company}</bdi></b></span>
            </div>
            <table className={`xp-paper-lines${lit('lines')}`}>
              <thead><tr><th scope="col">{pp('paperItem')}</th><th scope="col">{pp('paperQty')}</th><th scope="col">{pp('paperPrice')}</th><th scope="col">{pp('paperAmount')}</th></tr></thead>
              <tbody>{p.lines.map((l, i) => <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)}</td><td>{l.qty}</td><td>{money(l.unitCostMinor)}</td><td>{money(l.qty * l.unitCostMinor)}</td></tr>)}</tbody>
            </table>
            <div className={`xp-paper-total${lit('total')}`}>
              <span>{pp('paperSub')} {money(b.subMinor)}</span><span>{pp('paperVat')} {money(b.vatMinor)}</span><b>{pp('paperTotal')} {money(b.subMinor + b.vatMinor)}</b>
            </div>
          </div>
          <p className="bx-small bx-muted">{t('paperSample')}</p>
        </figure>
        <section className="bx-panel xp-pad xp-entry" data-part="bxbill.general" aria-label={t('booked')}>
          <h2 className="bx-h2">{t('booked')}</h2>
          <div className="xp-entry-row" {...field('supplier')}><span className="xp-entry-l">{t('supplier')}</span><span><a href={`/bx/buy/suppliers/${b.supplierId}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/suppliers/${b.supplierId}`); }}>{supName(d, b.supplierId)}</a></span>{tickBtn('supplier')}</div>
          <label className="xp-entry-row" {...field('ref')}><span className="xp-entry-l">{t('supplierRef')}</span><input value={ref} onChange={(e) => { setRef(e.target.value); setSaved(false); }} />{tickBtn('ref')}</label>
          <label className="xp-entry-row" {...field('date')}><span className="xp-entry-l">{t('billDate')}</span><DateInput value={date} onChange={(e) => { setDate(e.target.value); setSaved(false); }} />{tickBtn('date')}</label>
          <label className="xp-entry-row"><span className="xp-entry-l">{t('paymentTerms')}</span>
            <select value={terms} onChange={(e) => { setTerms(Number(e.target.value)); setSaved(false); }}>{[0, 15, 30, 45, 60].map((n) => <option key={n} value={n}>{n ? t('daysN', { n }) : t('onReceipt')}</option>)}</select><span />
          </label>
          <div className="xp-entry-row"><span className="xp-entry-l">{t('dueOn')}</span><b>{f.date(due)}</b><span /></div>
          <div className="xp-entry-lines" {...field('lines')} role="group" aria-label={t('lines')}>
            <div className="xp-entry-row"><span className="xp-entry-l">{t('lines')}</span><span className="bx-small bx-muted">{t('linesFromPo', { n: p.number })}</span>{tickBtn('lines')}</div>
            <ul className="xp-plain">{p.lines.map((l, i) => <li key={`${l.itemId}${i}`}><span>{l.qty} × {itemName(d, l.itemId, ar)}</span><span className="bx-small bx-muted">{t('accStock')}</span><b className="bx-num">{money(l.qty * l.unitCostMinor)}</b></li>)}</ul>
          </div>
          <div className="xp-entry-row xp-entry-total" {...field('total')} data-part="bxbill.totals"><span className="xp-entry-l">{t('totalVat')}</span><b>{money(b.subMinor + b.vatMinor)}</b>{tickBtn('total')}</div>
          <p className="bx-small bx-muted">{t('pointHint')}</p>
        </section>
      </div>
    </div>
  );
}
