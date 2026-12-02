import { Fragment, useState } from 'react';
import { warehouseName, type Customer } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, InvState, lastOrderOf, mainBranch, openOf, StatusPill, TelLink, useC2 } from './c2shared';
import { chev, cityName, personName, useSort } from './shared';

// Customers, version J (round 2, from Ben's pick A): by salesperson, city or branch, with rows that open. Each group is a band with
// its own totals (customers, owed, late), and the bands on top are buttons that show one group. A customer's row opens in place to
// show their open invoices (what is left to pay, how late), with Call and Open beside them: no need to leave the list. Every column
// sorts, newest order first. Many branches: "Branch" groups by the warehouse that serves the customer most.
type By = 'sp' | 'city' | 'branch';
type Col = 'name' | 'owes' | 'late' | 'open' | 'last';

export function CustomersJ({ d, go }: AltProps) {
  const { t, tn, ar } = useC2();
  const f = useFmt();
  const [groupBy, setGroupBy] = useState<By>('sp');
  const [only, setOnly] = useState<string | null>(null);
  const [openRows, setOpenRows] = useState<Set<string>>(new Set());
  const { s, by, press } = useSort<Col>('last');
  const keyOf = (c: Customer) => (groupBy === 'sp' ? cmoney(c.id).sp : groupBy === 'city' ? c.city : mainBranch(d, c.id));
  const nameOfKey = (k: string) => (!k ? t('noneSet') : groupBy === 'sp' ? personName(k, ar) : groupBy === 'city' ? cityName(k, ar) : warehouseName(d, k));
  const groups = [...new Set(d.customers.map(keyOf))].map((k) => {
    const cs = d.customers.filter((c) => keyOf(c) === k);
    return { k, cs, owed: cs.reduce((n, c) => n + cmoney(c.id).bal, 0), late: cs.reduce((n, c) => n + cmoney(c.id).late, 0) };
  }).sort((a, b) => b.owed - a.owed);
  const shownGroups = groups.filter((g) => !only || g.k === only);
  const sortRows = (cs: Customer[]) => by(cs, (c, k) => (k === 'name' ? c.name : k === 'owes' ? cmoney(c.id).bal : k === 'late' ? cmoney(c.id).late : k === 'open' ? openOf(d, c.id).length : lastOrderOf(d, c.id)?.createdAt ?? ''));
  const toggle = (id: string) => setOpenRows((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allIds = shownGroups.flatMap((g) => g.cs.map((c) => c.id));
  const allOpen = allIds.length > 0 && allIds.every((id) => openRows.has(id));
  const tot = { owed: shownGroups.reduce((n, g) => n + g.owed, 0), late: shownGroups.reduce((n, g) => n + g.late, 0), n: allIds.length };
  const BY_KEY = { sp: 'bySp', city: 'byCity', branch: 'byBranch' } as const;
  const ch = chev(ar);

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <h1 className="bx-h1">{t('customers')}</h1>
        <p className="bx-muted xs-c2-lead">{t('jLead')}</p>
      </header>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" aria-pressed={allOpen} onClick={() => setOpenRows(allOpen ? new Set() : new Set(allIds))}>{allOpen ? t('closeAll') : t('openAll')}</button>
        <span className="bx-cmd-gap" />
        <span className="xs-c2-seglabel" data-part="bxcustomers.filters">
          <span className="bx-small bx-muted">{t('groupBy')}</span>
          <span className="bx-seg" role="group" aria-label={t('groupBy')}>
            {(['sp', 'city', 'branch'] as const).map((k) => <button key={k} type="button" aria-pressed={groupBy === k} onClick={() => { setGroupBy(k); setOnly(null); }}>{t(BY_KEY[k])}</button>)}
          </span>
        </span>
      </div>
      <div className="xs-c2-groups" data-part="bxcustomers.views" role="group" aria-label={t('showGroup')}>
        {groups.map((g) => (
          <button key={g.k || '-'} type="button" className="xs-c2-gtile" aria-pressed={only === g.k} onClick={() => setOnly(only === g.k ? null : g.k)}>
            <b>{nameOfKey(g.k)}</b>
            <span className="bx-num">{whole(g.owed)}</span>
            <small>{tn('custN', g.cs.length)}</small>
            <small>{g.late > 0 ? <span className="bx-bad"><Icon name="alert" size={11} />{t('lateTotal', { amount: whole(g.late) })}</span> : t('nothingLate')}</small>
          </button>
        ))}
      </div>
      <section className="bx-panel xs-c2-tablebox" data-part="bxcustomers.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs-c2-table xs-c2-jtable">
            <thead><tr>
              <th scope="col"><span className="bx-sr">{t('openRow')}</span></th>
              <C2Th col="name" s={s} press={press} label={t('hCustomer')} text />
              <th scope="col">{t('hStatus')}</th>
              <C2Th col="owes" s={s} press={press} label={t('hOwes')} full={t('hOwesFull')} num />
              <C2Th col="late" s={s} press={press} label={t('hLate')} full={t('hLateFull')} num />
              <C2Th col="open" s={s} press={press} label={t('hOpenInv')} full={t('hOpenInvFull')} num />
              <C2Th col="last" s={s} press={press} label={t('hLast')} full={t('hLastFull')} />
            </tr></thead>
            {shownGroups.map((g) => (
              <tbody key={g.k || '-'}>
                <tr className="xs-c2-grow">
                  <th scope="rowgroup" colSpan={3}>{nameOfKey(g.k)} <span className="bx-muted">· {tn('custN', g.cs.length)}</span></th>
                  <td className="bx-num"><b>{whole(g.owed)}</b></td>
                  <td className="bx-num">{g.late > 0 ? <b className="bx-bad">{whole(g.late)}</b> : '—'}</td>
                  <td colSpan={2} />
                </tr>
                {sortRows(g.cs).map((c) => {
                  const m = cmoney(c.id);
                  const open = openOf(d, c.id).sort((a, b) => a.due.localeCompare(b.due));
                  const lo = lastOrderOf(d, c.id);
                  const isOpen = openRows.has(c.id);
                  return (
                    <Fragment key={c.id}>
                      <tr className={`${m.late > 0 ? 'xs-c2-row-late' : ''}${isOpen ? ' xs-c2-row-open' : ''}`}>
                        <td className="xs-c2-tog">
                          <button type="button" className="xs-c2-togbtn" aria-expanded={isOpen} aria-controls={`xs-c2-inv-${c.id}`} onClick={() => toggle(c.id)}>
                            <Icon name={isOpen ? 'chevDown' : ch.end} size={16} /><span className="bx-sr">{t('showInvoicesOf', { name: c.name })}</span>
                          </button>
                        </td>
                        <td><a href={`/bx/sales/customers/${c.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); go(`/bx/sales/customers/${c.id}`); }}>{c.name}</a><span className="xs-c2-sub">{c.contact}</span></td>
                        <td><StatusPill id={c.id} /></td>
                        <td className="bx-num">{whole(m.bal)}</td>
                        <td className="bx-num">{m.late > 0 ? <span className="bx-bad">{whole(m.late)}<span className="xs-c2-sub">{t('daysN', { n: m.days })}</span></span> : '—'}</td>
                        <td className="bx-num">{open.length}</td>
                        <td className="xs-c2-nowrap">{lo ? f.date(lo.createdAt) : '—'}</td>
                      </tr>
                      {isOpen ? (
                        <tr className="xs-c2-inner" id={`xs-c2-inv-${c.id}`}>
                          <td />
                          <td colSpan={6}>
                            <div className="xs-c2-inner-box">
                              <div className="xs-c2-inner-acts">
                                <TelLink phone={c.phone} />
                                <CreditLine id={c.id} meter={false} />
                                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/sales/customers/${c.id}`)}>{t('openCustomer')}<Icon name={ch.end} size={14} /></button>
                              </div>
                              {open.length ? (
                                <table className="bx-table xs-c2-mini">
                                  <caption className="bx-sr">{t('openInvoicesOf', { name: c.name })}</caption>
                                  <thead><tr><th scope="col">{t('hInvoice')}</th><th scope="col">{t('hDate')}</th><th scope="col">{t('hState')}</th><th scope="col" className="bx-num">{t('hLeft')}</th></tr></thead>
                                  <tbody>{open.map((i) => (
                                    <tr key={i.id}>
                                      <td><a href={`/bx/sales/invoices/${i.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); go(`/bx/sales/invoices/${i.id}`); }}>{i.number}</a></td>
                                      <td className="xs-c2-nowrap">{f.date(i.date)}</td>
                                      <td><InvState i={i} /></td>
                                      <td className="bx-num">{money(i.openMinor)}</td>
                                    </tr>
                                  ))}</tbody>
                                </table>
                              ) : <p className="bx-muted bx-small">{t('noOpenInv')}</p>}
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </Fragment>
                  );
                })}
              </tbody>
            ))}
            <tfoot><tr>
              <td />
              <th scope="row" colSpan={2}>{t('shownN', { n: tot.n })}</th>
              <td className="bx-num"><b>{whole(tot.owed)}</b></td>
              <td className="bx-num">{tot.late > 0 ? <b className="bx-bad">{whole(tot.late)}</b> : '—'}</td>
              <td colSpan={2} />
            </tr></tfoot>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted">{t('jNote')}</p>
      <CreditExplain />
    </div>
  );
}
