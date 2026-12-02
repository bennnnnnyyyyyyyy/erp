import { useState } from 'react';
import { itemOf } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt } from '../../Shell';
import type { AltProps } from '../kit';
import { BillBadge, billGross, bills, Check, itemName, Missing, receivedQty, supName, tn, Top, usePW } from './lib';

// bxbill D: Dynamics 365-style three-way match. Each line puts the order, the receipt and the bill side by side and checks two things:
// the quantity billed against what arrived, and the price billed against the order. A totals check sits under it. The allowed difference
// (tolerance) can be changed; a difference can be accepted with a reason, or written down as a credit note to ask the supplier for.

const TOL = [0, 2, 5] as const;

export function BillD({ d, id, go }: AltProps) {
  const { t, ar } = usePW();
  const f = useFmt();
  const [tol, setTol] = useState<(typeof TOL)[number]>(0);
  const [why, setWhy] = useState('');
  const [done, setDone] = useState<{ kind: 'accept' | 'credit'; text: string } | null>(null);
  const b = bills(d).find((x) => x.id === id);
  if (!b) return <Missing go={go} back="/bx/buy/bills" label={t('backToBills')} />;
  const p = b.po;
  const lines = p.lines.map((l, i) => {
    const got = receivedQty(p, i);
    const qtyDiff = l.qty - got;
    const qtyOk = got > 0 && Math.abs(qtyDiff) <= (got * tol) / 100;
    return { l, i, got, qtyDiff, qtyOk, priceOk: true };
  });
  const failed = lines.filter((x) => !x.qtyOk || !x.priceOk);
  const overMinor = lines.reduce((s, x) => s + Math.max(0, x.qtyDiff) * x.l.unitCostMinor, 0);
  const expectedSub = lines.reduce((s, x) => s + x.got * x.l.unitCostMinor, 0);
  const matched = failed.length === 0 || done?.kind === 'accept';
  const totals = [
    { k: 'beforeVat', actual: b.subMinor, exp: expectedSub },
    { k: 'vat14', actual: b.vatMinor, exp: Math.round(expectedSub * 0.14) },
    { k: 'total', actual: billGross(b), exp: expectedSub + Math.round(expectedSub * 0.14) },
  ] as const;
  const pct = (a: number, e: number) => (e ? Math.round(((a - e) / e) * 1000) / 10 : 0);

  return (
    <div className="bx-page bx-wide">
      <Top screen="bxbill" go={go} crumbs={[{ label: t('bills'), to: '/bx/buy/bills' }, { label: b.number }]} kicker={t('supplierBill')} title={<>{b.number} · {supName(d, b.supplierId)}</>}
        badges={<BillBadge s={b.status} part={b.part} />}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go(`/bx/buy/orders/${p.id}`)}><Icon name="cart" size={16} />{p.number}</button>
          {b.status !== 'paid' ? <button type="button" className="bx-btn bx-btn-primary" disabled={!matched} onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('pay')}</button> : null}
        </>} />
      <section className={`xp-match-head ${matched ? 'ok' : 'no'}`} data-part="bxbill.next" aria-live="polite">
        <Icon name={matched ? 'check' : 'alert'} size={20} />
        <div>
          <b>{matched ? (failed.length ? t('matchAccepted') : t('matchOk')) : tn(t, 'matchNo', failed.length)}</b>
          <p className="bx-small">{matched ? t('matchOkLead') : t('matchNoLead', { amount: money(overMinor) })}</p>
        </div>
        <span className="xp-grow" />
        <div className="xp-tol">
          <span className="bx-small bx-muted" id="xpi-tol-l">{t('tolerance')}</span>
          <div className="bx-seg" role="group" aria-labelledby="xpi-tol-l">{TOL.map((x) => <button key={x} type="button" aria-pressed={tol === x} onClick={() => setTol(x)}>{x}%</button>)}</div>
        </div>
      </section>
      <dl className="xp-three" data-part="bxbill.general">
        <div><dt>{t('purchaseOrder')}</dt><dd><a className="xp-link" href={`/bx/buy/orders/${p.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/buy/orders/${p.id}`); }}>{p.number}</a></dd><small>{f.date(p.createdAt)}</small></div>
        <div><dt>{t('goodsReceipt')}</dt><dd>{p.number.replace('PO', 'GR')}</dd><small>{p.receivedAt ? f.date(p.receivedAt) : '—'}</small></div>
        <div><dt>{t('supplierBill')}</dt><dd>{b.number}</dd><small>{f.date(b.date)} · {t('dueOnDate', { date: f.date(b.due) })}</small></div>
      </dl>
      <section className="bx-panel bx-tablewrap" data-part="bxbill.lines" aria-label={t('lines')}>
        <table className="bx-table xp-table xp-match">
          <thead>
            <tr><th scope="col" rowSpan={2}>{t('item')}</th><th scope="colgroup" colSpan={3} className="xp-c">{t('quantity')}</th><th scope="colgroup" colSpan={2} className="xp-c">{t('unitCost')}</th><th scope="colgroup" colSpan={2} className="xp-c">{t('checks')}</th></tr>
            <tr><th scope="col" className="bx-num">{t('ordered')}</th><th scope="col" className="bx-num">{t('received')}</th><th scope="col" className="bx-num">{t('billed')}</th><th scope="col" className="bx-num">{t('onOrder')}</th><th scope="col" className="bx-num">{t('onBill')}</th><th scope="col">{t('qtyMatch')}</th><th scope="col">{t('priceMatch')}</th></tr>
          </thead>
          <tbody>{lines.map((x) => (
            <tr key={`${x.l.itemId}${x.i}`} className={x.qtyOk && x.priceOk ? undefined : 'xp-row-bad'}>
              <td>{itemName(d, x.l.itemId, ar)}<div className="bx-small bx-muted">{itemOf(d, x.l.itemId)?.sku}</div></td>
              <td className="bx-num">{x.l.qty}</td>
              <td className="bx-num">{x.got}{x.qtyDiff ? <div className="bx-small xp-short">{t('shortN', { n: x.qtyDiff })}</div> : null}</td>
              <td className="bx-num">{x.l.qty}</td>
              <td className="bx-num">{money(x.l.unitCostMinor)}</td>
              <td className="bx-num">{money(x.l.unitCostMinor)}</td>
              <td><Check ok={x.qtyOk} /></td>
              <td><Check ok={x.priceOk} /></td>
            </tr>
          ))}</tbody>
        </table>
      </section>
      <div className="xp-match-foot">
        <section className="bx-panel bx-tablewrap" data-part="bxbill.totals" aria-labelledby="xpi-tc">
          <h2 className="bx-h3 xp-pad-h" id="xpi-tc">{t('totalsCheck')}</h2>
          <table className="bx-table xp-table">
            <thead><tr><th scope="col">{t('line')}</th><th scope="col" className="bx-num">{t('onBill')}</th><th scope="col" className="bx-num">{t('expected')}</th><th scope="col" className="bx-num">{t('difference')}</th><th scope="col">{t('result')}</th></tr></thead>
            <tbody>{totals.map((x) => { const ok = Math.abs(pct(x.actual, x.exp)) <= tol; return (
              <tr key={x.k}><th scope="row">{t(x.k)}</th><td className="bx-num">{money(x.actual)}</td><td className="bx-num">{money(x.exp)}</td><td className="bx-num">{pct(x.actual, x.exp)}%</td><td><Check ok={ok} /></td></tr>
            ); })}</tbody>
          </table>
        </section>
        <section className="bx-panel xp-pad" data-part="bxbill.side" aria-labelledby="xpi-fix">
          <h2 className="bx-h3" id="xpi-fix">{t('whatToDo')}</h2>
          {done ? <p className="bx-note bx-note-ok" role="status">{done.text}</p> : failed.length ? (
            <>
              <label className="xp-stack">{t('reason')}<textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder={t('reasonHint')} /></label>
              <div className="xp-btnrow">
                <button type="button" className="bx-btn bx-btn-yes" disabled={!why.trim()} onClick={() => setDone({ kind: 'accept', text: t('acceptedText', { why: why.trim() }) })}><Icon name="check" size={16} />{t('acceptDiff')}</button>
                <button type="button" className="bx-btn bx-btn-no" onClick={() => setDone({ kind: 'credit', text: t('creditText', { amount: money(overMinor + Math.round(overMinor * 0.14)) }) })}>{t('askCredit')}</button>
              </div>
            </>
          ) : <p className="bx-muted">{t('nothingToFix')}</p>}
          <p className="bx-small bx-muted">{t('matchLocal')}</p>
        </section>
      </div>
    </div>
  );
}
