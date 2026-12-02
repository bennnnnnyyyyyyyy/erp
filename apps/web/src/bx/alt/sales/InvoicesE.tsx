import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, custName, DAY, daysTo, invTotal, type Invoice, Lnk, partPaid, SortTh, useSort, useTn } from './shared';
import { paidOn } from './facts';
import { SW } from './words';

// Invoices, version E: the money bar (after QuickBooks Online's invoices page: behaviour only). One bar across the top splits the
// money into Unpaid (late, not due yet) and Paid (last 30 days); each block is sized by its amount, says its amount and count in
// words, and filters the list in one press. Each row says plainly where it stands ("12 days late", "Due in 5 days") and offers the
// next thing to do.
type Block = 'late' | 'notdue' | 'paid30' | null;
type Range = 30 | 90 | 365;
type Col = 'date' | 'number' | 'customer' | 'where' | 'amount' | 'open';

export function InvoicesE({ d, go }: AltProps) {
  const { t } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [block, setBlock] = useState<Block>(null);
  const [range, setRange] = useState<Range>(365);
  const [q, setQ] = useState('');
  const { s: sort, by, press } = useSort<Col>('date');
  const all = allInvoices(d);
  const late = all.filter((i) => i.status === 'overdue');
  const notdue = all.filter((i) => i.status === 'unpaid');
  // Paid in the last 30 days: in full or in part (a part-paid invoice is also in "not due yet" or "late" for what is still open).
  const paid30 = all.filter((i) => i.paidMinor > 0 && Date.now() - new Date(paidOn(i)).getTime() <= 30 * DAY);
  const sum = (l: Invoice[]) => l.reduce((s, i) => s + invTotal(i), 0);
  const sumOpen = (l: Invoice[]) => l.reduce((s, i) => s + i.openMinor, 0);
  const sumPaid = (l: Invoice[]) => l.reduce((s, i) => s + i.paidMinor, 0);
  const blockSum = (k: Exclude<Block, null>, l: Invoice[]) => (k === 'paid30' ? sumPaid(l) : sumOpen(l));
  const blocks: { k: Exclude<Block, null>; label: keyof typeof SW; list: Invoice[]; tone: string }[] = [
    { k: 'late', label: 'mbLate', list: late, tone: 'late' }, { k: 'notdue', label: 'mbNotDue', list: notdue, tone: 'notdue' }, { k: 'paid30', label: 'mbPaid30', list: paid30, tone: 'paid' },
  ];
  const unpaidSum = sumOpen(late) + sumOpen(notdue);
  const barTotal = unpaidSum + sumPaid(paid30) || 1;
  const s = q.trim().toLowerCase();
  const rows0 = (block === 'late' ? late : block === 'notdue' ? notdue : block === 'paid30' ? paid30 : all)
    .filter((i) => Date.now() - new Date(i.date).getTime() <= range * DAY && (!s || i.number.toLowerCase().includes(s) || custName(d, i.customerId).toLowerCase().includes(s)));
  // "Where it stands" sorts by how soon the money is expected: the latest-late first, paid last.
  const rows = by(rows0, (i, k) => (k === 'date' ? i.date : k === 'number' ? i.number : k === 'customer' ? custName(d, i.customerId)
    : k === 'where' ? (i.status === 'paid' ? -1e6 : -daysTo(i.due)) : k === 'amount' ? invTotal(i) : i.openMinor));
  const th = (col: Col, label: keyof typeof SW, o: { num?: boolean; text?: boolean } = {}) => <SortTh col={col} s={sort} press={press} label={t(label)} num={o.num} text={o.text} />;

  const where = (i: Invoice) => {
    const n = daysTo(i.due);
    if (i.status === 'paid') return <span className="xsl-where xsl-where-paid"><Icon name="check" size={14} />{t('paidOnDate', { date: f.short(paidOn(i)) })}</span>;
    if (i.status === 'overdue') return <span className="xsl-where xsl-where-late"><Icon name="alert" size={14} />{tn('lateDays', -n)}</span>;
    return <span className={`xsl-where${n <= 7 ? ' xsl-where-soon' : ''}`}><Icon name="clock" size={14} />{n <= 0 ? t('dueToday') : t('dueInDays', { n })}</span>;
  };

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('invoices')}</h1></div>
      </header>
      <section className="xsl-mnybar-wrap" data-part="bxinvoices.band" aria-label={t('moneyBar')}>
        <div className="xsl-mnybar-heads">
          <p><b>{whole(unpaidSum)}</b> {t('unpaidWord')}</p>
          <p><b>{whole(sumPaid(paid30))}</b> {t('paidWord')}<span className="bx-muted bx-small"> · {t('last30')}</span></p>
        </div>
        <div className="xsl-mnybar" role="group" aria-label={t('moneyBar')}>
          {blocks.map((b) => (
            <button key={b.k} type="button" className={`xsl-mnyb xsl-mnyb-${b.tone}`} style={{ flexGrow: Math.max(blockSum(b.k, b.list) / barTotal, 0.14) }} aria-pressed={block === b.k} onClick={() => setBlock(block === b.k ? null : b.k)}>
              <b className="bx-num">{whole(blockSum(b.k, b.list))}</b>
              <span>{t(b.label)} · {tn('countN', b.list.length)}</span>
            </button>
          ))}
        </div>
        <p className="xsl-says">{t('mbSays', { late: whole(sumOpen(late)), notdue: whole(sumOpen(notdue)), paid: whole(sumPaid(paid30)) })}</p>
      </section>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('receivePayment')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchInvoices')} aria-label={t('searchInvoices')} /></label>
      </div>
      <div className="xsl-toolrow" data-part="bxinvoices.filters">
        {block ? <button type="button" className="bx-chip" onClick={() => setBlock(null)} aria-label={t('clearFilter')}>{t(blocks.find((b) => b.k === block)!.label)} <Icon name="x" size={14} /></button> : null}
        <label className="xsl-f-inline"><span>{t('dates')}</span><select value={range} onChange={(e) => setRange(Number(e.target.value) as Range)}><option value={30}>{t('last30')}</option><option value={90}>{t('last90')}</option><option value={365}>{t('lastYear')}</option></select></label>
        <span className="bx-muted bx-small xsl-nowrap">{tn('rowsN', rows.length)} · {whole(sum(rows))}</span>
      </div>
      <section className="bx-panel" data-part="bxinvoices.table">
        <p className="bx-small bx-muted xsl-tablehint">{t('newestFirst')}</p>
        <div className="bx-tablewrap">
        <table className="bx-table bx-table-rows xsl-etable">
          <thead><tr>{th('date', 'invoiceDate')}{th('number', 'number', { text: true })}{th('customer', 'customer', { text: true })}{th('where', 'whereItStands')}{th('amount', 'amount', { num: true })}{th('open', 'openBalance', { num: true })}<th scope="col"><span className="bx-sr">{t('actions')}</span></th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                <td className="xsl-nowrap">{f.date(i.date)}</td>
                <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                <td>{custName(d, i.customerId)}</td>
                <td>{where(i)}</td>
                <td className="bx-num">{money(invTotal(i))}</td>
                <td className="bx-num">{i.status === 'paid' ? money(0) : <b>{money(i.openMinor)}</b>}{partPaid(i) ? <small className="xsl-sub">{t('partPaid')}</small> : null}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  {i.status === 'paid' ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/invoices/${i.id}`)}><Icon name="print" size={14} />{t('print')}</button>
                    : i.status === 'overdue' ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remind')}</button>
                    : <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={14} />{t('receivePayment')}</button>}
                </td>
              </tr>
            ))}
          </tbody>
          {rows.length ? <tfoot><tr><td colSpan={4}>{tn('rowsN', rows.length)}</td><td className="bx-num">{money(sum(rows))}</td><td className="bx-num">{money(sumOpen(rows))}</td><td /></tr></tfoot> : null}
        </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleInvoices')}</p>
    </div>
  );
}
