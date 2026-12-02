import { useState } from 'react';
import { Icon } from '../../icons';
import { AgeBar } from '../../kit/viz';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, lastOrderOf, StatusPill, TelLink, useC2, verdictOf, DAY } from './c2shared';
import { AgeKey, ages, cityName, downloadCsv, OwedTiles, owedFigures, useSort } from './shared';

// Customers, version H (round 2, from Ben's pick A): customers D's three top figures and its status, kept as Ben liked them; one
// "whole book" bar that says its point in words; filter chips over the table instead of a side filter panel; every column sorts,
// newest order first. Each row says what is late in words ("EGP 21,000 late, 18 days") and the credit limit with a verdict, marked
// sample. "What is a credit limit?" answers Ben's question on D.
type Col = 'name' | 'status' | 'owes' | 'late' | 'credit' | 'last' | 'phone';
type Chip = 'all' | 'late' | 'ontime' | 'near' | 'quiet';

export function CustomersH({ d, go }: AltProps) {
  const { t, tn, ar } = useC2();
  const f = useFmt();
  const [chip, setChip] = useState<Chip>('all');
  const [q, setQ] = useState('');
  const { s, by, press } = useSort<Col>('last');
  const o = owedFigures(d);
  const lastAt = (id: string) => lastOrderOf(d, id)?.createdAt ?? '';
  const test: Record<Chip, (id: string) => boolean> = {
    all: () => true,
    late: (id) => cmoney(id).late > 0,
    ontime: (id) => cmoney(id).late === 0,
    near: (id) => cmoney(id).pct >= 50,
    quiet: (id) => { const l = lastAt(id); return !l || Date.now() - new Date(l).getTime() > 30 * DAY; },
  };
  const needle = q.trim().toLowerCase();
  const rows0 = d.customers.filter((c) => test[chip](c.id) && (!needle || `${c.name} ${c.city} ${c.contact} ${c.phone}`.toLowerCase().includes(needle)));
  const rows = by(rows0, (c, k) => {
    const m = cmoney(c.id);
    return k === 'name' ? c.name : k === 'status' ? (m.late > 0 ? 2 : m.bal > 0 ? 1 : 0) * 1000 + m.days : k === 'owes' ? m.bal : k === 'late' ? m.late : k === 'credit' ? m.pct : k === 'phone' ? c.phone : lastAt(c.id);
  });
  const shownOwed = rows.reduce((n, c) => n + cmoney(c.id).bal, 0);
  const shownLate = rows.reduce((n, c) => n + cmoney(c.id).late, 0);
  const oldest = [...d.customers].filter((c) => cmoney(c.id).late > 0).sort((a, b) => cmoney(b.id).days - cmoney(a.id).days)[0];
  const latePct = o.owed ? Math.round((o.late / o.owed) * 100) : 0;
  const bookAges = d.customers.reduce<number[]>((acc, c) => ages(c.id).map((v, i) => v + (acc[i] ?? 0)), [0, 0, 0, 0]);
  const chips: Chip[] = ['all', 'late', 'ontime', 'near', 'quiet'];
  const CHIP_KEY: Record<Chip, Parameters<typeof t>[0]> = { all: 'chipAll', late: 'chipLate', ontime: 'chipOnTime', near: 'chipNear', quiet: 'chipQuiet' };
  const th = (col: Col, label: Parameters<typeof t>[0], full: Parameters<typeof t>[0], o2: { num?: boolean; text?: boolean } = {}) => <C2Th col={col} s={s} press={press} label={t(label)} full={t(full)} num={o2.num} text={o2.text} />;
  const csv = () => downloadCsv('customers.csv', [[t('hCustomer'), t('hCity'), t('hPhone'), t('hOwes'), t('hLate'), t('hDaysLate')], ...rows.map((c) => { const m = cmoney(c.id); return [c.name, cityName(c.city, ar), c.phone, Math.round(m.bal / 100), Math.round(m.late / 100), m.days]; })]);

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <h1 className="bx-h1">{t('customers')}</h1>
        <p className="bx-muted xs-c2-lead">{t('hLead')}</p>
      </header>
      <div data-part="bxcustomers.band">
        <OwedTiles d={d} lateOn={chip === 'late'} onLate={() => setChip(chip === 'late' ? 'all' : 'late')} />
        <section className="xs-c2-book" aria-label={t('bookTitle')}>
          <p className="xs-c2-book-says">
            <b>{t('bookSays', { owed: whole(o.owed), late: whole(o.late), pct: latePct })}</b>
            {oldest ? <> {t('bookOldest', { name: oldest.name, n: cmoney(oldest.id).days })}</> : null}
          </p>
          <span className="xs-c2-book-bar"><AgeBar notDue={o.owed - o.late} parts={bookAges} total={o.owed} label={t('bookSays', { owed: whole(o.owed), late: whole(o.late), pct: latePct })} /></span>
          <AgeKey />
        </section>
      </div>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={csv}><Icon name="download" size={16} />{t('export')}</button>
        <span className="bx-cmd-gap" />
        <label className="xs-c2-search" data-part="bxcustomers.filters">
          <Icon name="search" size={16} />
          <span className="bx-sr">{t('search')}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchHint')} />
        </label>
      </div>
      <div className="xs-c2-chips" role="group" aria-label={t('show')} data-part="bxcustomers.views">
        {chips.map((k) => <button key={k} type="button" className="xs-c2-chip" aria-pressed={chip === k} onClick={() => setChip(k)}>{t(CHIP_KEY[k])}<span className="xs-c2-chip-n">{d.customers.filter((c) => test[k](c.id)).length}</span></button>)}
      </div>
      <section className="bx-panel xs-c2-tablebox" data-part="bxcustomers.table">
        <div className="bx-tablewrap">
          <table className="bx-table xs-c2-table xs-c2-htable">
            <thead><tr>
              {th('name', 'hCustomer', 'hCustomer', { text: true })}{th('status', 'hStatus', 'hStatusFull')}{th('owes', 'hOwes', 'hOwesFull', { num: true })}
              {th('late', 'hLate', 'hLateFull')}{th('credit', 'hCredit', 'hCreditFull')}{th('last', 'hLast', 'hLastFull')}{th('phone', 'hPhone', 'hPhone', { text: true })}
            </tr></thead>
            <tbody>
              {rows.map((c) => {
                const m = cmoney(c.id);
                const lo = lastOrderOf(d, c.id);
                return (
                  <tr key={c.id} className={`xs-c2-click${m.late > 0 ? ' xs-c2-row-late' : ''}`} onClick={() => go(`/bx/sales/customers/${c.id}`)}>
                    <td><a href={`/bx/sales/customers/${c.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); e.stopPropagation(); go(`/bx/sales/customers/${c.id}`); }}>{c.name}</a><span className="xs-c2-sub">{cityName(c.city, ar)} · {c.contact}</span></td>
                    <td><StatusPill id={c.id} /></td>
                    <td className="bx-num"><b>{whole(m.bal)}</b>{m.bal > 0 ? <span className="xs-c2-sub">{t('notDueN', { amount: whole(m.notDue) })}</span> : null}</td>
                    <td>{m.late > 0 ? <span className="xs-c2-latewords"><Icon name="alert" size={12} />{t('lateWords', { amount: whole(m.late), n: m.days })}</span> : <span className="bx-muted">{t('nothingLate')}</span>}</td>
                    <td><CreditLine id={c.id} /></td>
                    <td className="xs-c2-nowrap">{lo ? f.date(lo.createdAt) : '—'}</td>
                    <td><TelLink phone={c.phone} /></td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot><tr>
              <th scope="row">{t('shownN', { n: rows.length })}</th><td />
              <td className="bx-num"><b>{whole(shownOwed)}</b></td>
              <td>{shownLate > 0 ? <b className="bx-bad">{t('lateTotal', { amount: whole(shownLate) })}</b> : null}</td>
              <td colSpan={3} className="bx-muted">{tn('nearN', rows.filter((c) => verdictOf(cmoney(c.id).pct) !== 'fine').length)}</td>
            </tr></tfoot>
          </table>
        </div>
        {!rows.length ? <p className="bx-empty">{t('noResults')}</p> : null}
      </section>
      <p className="bx-small bx-muted">{t('newestFirst')}</p>
      <CreditExplain />
    </div>
  );
}
