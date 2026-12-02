import { useState } from 'react';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { allInvoices, custName, DAY, daysTo, invTotal, type Invoice, Lnk } from './shared';
import { paidOn } from './facts';
import { SW } from './words';

// Invoices, version E: the money bar (after QuickBooks Online's invoices page: behaviour only). One bar across the top splits the
// money into Unpaid (late, not due yet) and Paid (last 30 days); each block is sized by its amount, says its amount and count in
// words, and filters the list in one press. Each row says plainly where it stands ("12 days late", "Due in 5 days") and offers the
// next thing to do.
type Block = 'late' | 'notdue' | 'paid30' | null;
type Range = 30 | 90 | 365;

export function InvoicesE({ d, go }: AltProps) {
  const { t } = useW(SW);
  const f = useFmt();
  const [block, setBlock] = useState<Block>(null);
  const [range, setRange] = useState<Range>(365);
  const [q, setQ] = useState('');
  const all = allInvoices(d);
  const late = all.filter((i) => i.status === 'overdue');
  const notdue = all.filter((i) => i.status === 'unpaid');
  const paid30 = all.filter((i) => i.status === 'paid' && Date.now() - new Date(paidOn(i)).getTime() <= 30 * DAY);
  const sum = (l: Invoice[]) => l.reduce((s, i) => s + invTotal(i), 0);
  const blocks: { k: Exclude<Block, null>; label: keyof typeof SW; list: Invoice[]; tone: string }[] = [
    { k: 'late', label: 'mbLate', list: late, tone: 'late' }, { k: 'notdue', label: 'mbNotDue', list: notdue, tone: 'notdue' }, { k: 'paid30', label: 'mbPaid30', list: paid30, tone: 'paid' },
  ];
  const unpaidSum = sum(late) + sum(notdue);
  const barTotal = unpaidSum + sum(paid30) || 1;
  const s = q.trim().toLowerCase();
  const rows = (block === 'late' ? late : block === 'notdue' ? notdue : block === 'paid30' ? paid30 : all)
    .filter((i) => Date.now() - new Date(i.date).getTime() <= range * DAY && (!s || i.number.toLowerCase().includes(s) || custName(d, i.customerId).toLowerCase().includes(s)))
    .sort((a, b) => (a.status === 'paid' ? 1 : 0) - (b.status === 'paid' ? 1 : 0) || a.due.localeCompare(b.due));

  const where = (i: Invoice) => {
    const n = daysTo(i.due);
    if (i.status === 'paid') return <span className="xsl-where xsl-where-paid"><Icon name="check" size={14} />{t('paidOnDate', { date: f.short(paidOn(i)) })}</span>;
    if (i.status === 'overdue') return <span className="xsl-where xsl-where-late"><Icon name="alert" size={14} />{t('lateDays', { n: -n })}</span>;
    return <span className={`xsl-where${n <= 7 ? ' xsl-where-soon' : ''}`}><Icon name="clock" size={14} />{n <= 0 ? t('dueToday') : t('dueInDays', { n })}</span>;
  };

  return (
    <div className="bx-page bx-wide xsl-page">
      <header data-part="bxinvoices.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('invoices') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('invoices')}</h1></div>
      </header>
      <section className="xsl-mbar-wrap" data-part="bxinvoices.band" aria-label={t('moneyBar')}>
        <div className="xsl-mbar-heads">
          <p><b>{whole(unpaidSum)}</b> {t('unpaidWord')}<span className="bx-muted bx-small"> · {t('lastYear')}</span></p>
          <p><b>{whole(sum(paid30))}</b> {t('paidWord')}<span className="bx-muted bx-small"> · {t('last30')}</span></p>
        </div>
        <div className="xsl-mbar" role="group" aria-label={t('moneyBar')}>
          {blocks.map((b) => (
            <button key={b.k} type="button" className={`xsl-mb xsl-mb-${b.tone}`} style={{ flexGrow: Math.max(sum(b.list) / barTotal, 0.14) }} aria-pressed={block === b.k} onClick={() => setBlock(block === b.k ? null : b.k)}>
              <b className="bx-num">{whole(sum(b.list))}</b>
              <span>{t(b.label)} · {t('countN', { n: b.list.length })}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxinvoices.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders?view=delivered')}><Icon name="plus" size={16} />{t('newInvoice')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('receivePayment')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchInvoices')} aria-label={t('searchInvoices')} /></label>
      </div>
      <div className="xsl-toolrow" data-part="bxinvoices.filters">
        {block ? <button type="button" className="bx-chip" onClick={() => setBlock(null)} aria-label={t('clearFilter')}>{t(blocks.find((b) => b.k === block)!.label)} <Icon name="x" size={14} /></button> : null}
        <label className="bx-f xsl-f-inline"><span>{t('dates')}</span><select value={range} onChange={(e) => setRange(Number(e.target.value) as Range)}><option value={30}>{t('last30')}</option><option value={90}>{t('last90')}</option><option value={365}>{t('lastYear')}</option></select></label>
        <span className="bx-muted bx-small">{t('rowsN', { n: rows.length })} · {whole(sum(rows))}</span>
      </div>
      <section className="bx-panel bx-tablewrap" data-part="bxinvoices.table">
        <table className="bx-table bx-table-rows">
          <thead><tr><th scope="col">{t('invoiceDate')}</th><th scope="col">{t('number')}</th><th scope="col">{t('customer')}</th><th scope="col">{t('whereItStands')}</th><th scope="col" className="bx-num">{t('amount')}</th><th scope="col" className="bx-num">{t('openBalance')}</th><th scope="col"><span className="bx-sr">{t('actions')}</span></th></tr></thead>
          <tbody>
            {rows.map((i) => (
              <tr key={i.id} onClick={() => go(`/bx/sales/invoices/${i.id}`)}>
                <td>{f.date(i.date)}</td>
                <td><Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></td>
                <td>{custName(d, i.customerId)}</td>
                <td>{where(i)}</td>
                <td className="bx-num">{money(invTotal(i))}</td>
                <td className="bx-num">{i.status === 'paid' ? money(0) : <b>{money(invTotal(i))}</b>}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  {i.status === 'paid' ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/invoices/${i.id}`)}><Icon name="print" size={14} />{t('print')}</button>
                    : i.status === 'overdue' ? <button type="button" className="bx-btn" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remind')}</button>
                    : <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={14} />{t('receivePayment')}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('sampleInvoices')}</p>
    </div>
  );
}
