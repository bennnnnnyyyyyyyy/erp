import { useState } from 'react';
import type { Customer } from '../../data';
import { Icon } from '../../icons';
import { Initial } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import { type AltProps, useW } from '../kit';
import { AgeKey, AgeWords, cityName, CreditWords, daysSince, facts, Lnk, OwedTiles, personName, withVat, useTn } from './shared';
import { SW } from './words';

// Customers, version E: cards you can group (after Odoo's contacts kanban with "Group by": behaviour only). Ben (2 Dec 2026) liked
// customers D's three top figures and its status, but found the graphs hard to read: so the same three figures sit on top, each card
// starts with a clear status in words, and each graph says its point under it ("EGP 21,000 late, 1–30 days"; "43% of a EGP 150,000
// limit"). Money not yet due is grey, never a late colour. Group the cards by city or by salesperson; each group shows its total.
type Group = 'none' | 'city' | 'rep';
type Sort = 'balance' | 'late' | 'name' | 'recent';

export function CustomersE({ d, go }: AltProps) {
  const { t, ar } = useW(SW);
  const tn = useTn();
  const f = useFmt();
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<Group>('none');
  const [sort, setSort] = useState<Sort>('balance');
  const [onlyLate, setOnlyLate] = useState(false);
  const last = (c: Customer) => d.orders.find((o) => o.customerId === c.id && o.status !== 'cancelled');
  const s = q.trim().toLowerCase();
  const list = d.customers
    .filter((c) => (!s || `${c.name} ${c.city} ${cityName(c.city, true)} ${c.contact}`.toLowerCase().includes(s)) && (!onlyLate || (facts(c.id)?.overdueMinor ?? 0) > 0))
    .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name)
      : sort === 'recent' ? (last(b)?.createdAt ?? '').localeCompare(last(a)?.createdAt ?? '')
      : sort === 'late' ? (facts(b.id)?.overdueMinor ?? 0) - (facts(a.id)?.overdueMinor ?? 0) || (facts(b.id)?.daysLate ?? 0) - (facts(a.id)?.daysLate ?? 0)
      : (facts(b.id)?.balanceMinor ?? 0) - (facts(a.id)?.balanceMinor ?? 0)));
  const keyOf = (c: Customer) => (group === 'city' ? cityName(c.city, ar) : group === 'rep' ? personName(facts(c.id)?.salesperson, ar) : '');
  const groups = group === 'none' ? [''] : [...new Set(list.map(keyOf))].sort((a, b) => a.localeCompare(b));

  const card = (c: Customer) => {
    const x = facts(c.id);
    const o = last(c);
    const orders = d.orders.filter((y) => y.customerId === c.id && y.status !== 'cancelled');
    const late = (x?.overdueMinor ?? 0) > 0;
    const quiet = !o || daysSince(o.createdAt) > 30;
    return (
      <li key={c.id} className={`xsl-ccard${late ? ' xsl-ccard-late' : ''}`}>
        <p className="xsl-ccard-status">
          {late ? <span className="bx-badge bx-badge-bad bx-badge-strong">{t('tagLate', { n: x?.daysLate ?? 0 })}</span>
            : (x?.balanceMinor ?? 0) > 0 ? <span className="bx-badge bx-badge-ok">{t('stOnTime')}</span> : <span className="bx-badge bx-badge-done">{t('stNothing')}</span>}
          {quiet ? <span className="bx-badge bx-badge-done">{t('tagQuiet')}</span> : null}
        </p>
        <div className="xsl-ccard-top">
          <Initial name={c.name} />
          <div className="xsl-ccard-id">
            <Lnk to={`/bx/sales/customers/${c.id}`} go={go} className="xsl-ccard-name">{c.name}</Lnk>
            <span className="xsl-sub">{cityName(c.city, ar)} · {c.contact}</span>
          </div>
          <a className="bx-icon-btn" href={`tel:${c.phone.replace(/\s/g, '')}`} aria-label={t('callName', { name: c.contact })} title={t('callName', { name: c.contact })}><Icon name="phone" size={16} /></a>
        </div>
        <div className="xsl-ccard-graphs">
          <div><span className="xsl-graph-h">{t('owesCard')} <b className={`bx-num${late ? ' bx-bad' : ''}`}>{whole(x?.balanceMinor ?? 0)}</b></span><AgeWords id={c.id} wide /></div>
          <div><span className="xsl-graph-h">{t('creditCard')} <span className="bx-muted">{t('sampleWord')}</span></span><CreditWords id={c.id} /></div>
        </div>
        <dl className="xsl-ccard-nums">
          <div><dt>{t('ordersWord')}</dt><dd className="bx-num">{orders.length}</dd></div>
          <div><dt>{t('lastOrder')}</dt><dd className="xsl-nowrap">{o ? f.short(o.createdAt) : '—'}</dd></div>
          <div><dt>{t('spent')}</dt><dd className="bx-num">{whole(orders.reduce((n, y) => n + withVat(y), 0))}</dd></div>
        </dl>
        <div className="xsl-ccard-acts">
          <button type="button" className="bx-btn" onClick={() => go(`/bx/sales/customers/${c.id}`)}>{t('open')}</button>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={14} />{t('newOrder')}</button>
          {late ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remind')}</button> : null}
        </div>
      </li>
    );
  };

  return (
    <div className="bx-page bx-wide xsl-page xsl-ci">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <div className="xsl-title"><h1 className="bx-h1">{t('customers')}</h1><span className="bx-muted">{tn('nCustomers', d.customers.length)}</span></div>
      </header>
      <div data-part="bxcustomers.band">
        <OwedTiles d={d} lateOn={onlyLate} onLate={() => setOnlyLate(!onlyLate)} />
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <span className="bx-cmd-gap" />
        <label className="bx-search bx-search-in"><Icon name="search" size={16} /><input type="search" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={t('searchCustomers')} aria-label={t('searchCustomers')} /></label>
      </div>
      <div className="xsl-toolrow" data-part="bxcustomers.filters">
        <div className="xsl-seglabel"><span className="bx-muted bx-small">{t('groupByWord')}</span>
          <div className="bx-seg" role="group" aria-label={t('groupByWord')}>
            {(['none', 'city', 'rep'] as const).map((g) => <button key={g} type="button" aria-pressed={group === g} onClick={() => setGroup(g)}>{t(g === 'none' ? 'gNone' : g === 'city' ? 'city' : 'salesperson')}</button>)}
          </div>
        </div>
        <label className="xsl-f-inline"><span>{t('sortBy')}</span><select value={sort} onChange={(e) => setSort(e.target.value as Sort)}><option value="balance">{t('sortBalance')}</option><option value="late">{t('sortLate')}</option><option value="name">{t('sortName')}</option><option value="recent">{t('sortRecent')}</option></select></label>
        <label className="xsl-check"><input type="checkbox" checked={onlyLate} onChange={(e) => setOnlyLate(e.target.checked)} />{t('onlyLate')}</label>
      </div>
      <div data-part="bxcustomers.table">
        {groups.map((g) => {
          const mine = list.filter((c) => group === 'none' || keyOf(c) === g);
          return (
            <section key={g || 'all'} className="xsl-cgroup" aria-label={g || t('customers')}>
              {group !== 'none' ? <h2 className="bx-h3 xsl-cgroup-h">{g} <span className="bx-count">{mine.length}</span><span className="bx-muted bx-small">{t('owesTotal', { amount: whole(mine.reduce((n, c) => n + (facts(c.id)?.balanceMinor ?? 0), 0)) })}</span></h2> : null}
              <ul className="xsl-cards">{mine.map(card)}</ul>
            </section>
          );
        })}
        {!list.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </div>
      <AgeKey />
      <p className="bx-small bx-muted">{t('creditSampleNote')}</p>
    </div>
  );
}
