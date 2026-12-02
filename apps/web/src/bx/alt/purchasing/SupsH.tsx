import { useState } from 'react';
import { warehouseName } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { expected, itemName, Top, useSort } from './lib';
import { DuePill, dueIn, Hd, Lk, spendIn, supFacts, useP2S } from './p2sshared';

// bxsuppliers H: Ben's pick D pushed further with the critique fixes. The three figures say what they mean in words ("due this week"
// names who and when, and says when it is all we owe); every column sorts (newest delivery first by default); the next payment names
// the date, the bill and the amount; what we buy and what we bought in 30 days show per supplier; suppliers that need paying stand out
// with an edge and a strong word. A branch filter keeps the page usable with many warehouses.

type K = 'name' | 'buys' | 'pay' | 'last' | 'coming' | 'spend' | 'owed';
type View = 'all' | 'due' | 'clear';

export function SupsH({ d, go }: AltProps) {
  const { t, ar } = useP2S();
  const f = useFmt();
  const [q, setQ] = useState('');
  const [view, setView] = useState<View>('all');
  const [wh, setWh] = useState('');
  const so = useSort<K>('last');
  const all = d.suppliers.map((s) => ({ ...supFacts(d, s), spend: spendIn(d, s.id, 30, 0) }));
  const owedAll = all.reduce((n, r) => n + r.owed, 0);
  const week = all.filter((r) => r.inDays !== null && r.inDays <= 7).sort((a, b) => (a.inDays ?? 0) - (b.inDays ?? 0));
  const weekSum = week.reduce((n, r) => n + r.owed, 0);
  const coming = d.pos.filter((p) => p.status === 'ordered');
  const isDue = (r: (typeof all)[number]) => r.owed > 0;
  const rows = all
    .filter((r) => (view === 'all' ? true : view === 'due' ? isDue(r) : !isDue(r)))
    .filter((r) => !wh || r.pos.some((p) => (p.warehouseId ?? 'w1') === wh))
    .filter((r) => !q.trim() || `${r.s.name} ${r.s.city} ${r.s.contact} ${r.items.map((i) => itemName(d, i, false)).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()));
  const shown = so.sort(rows, {
    name: (r) => r.s.name, buys: (r) => r.items.length, pay: (r) => (r.inDays === null ? -9999 : -r.inDays), last: (r) => r.last?.receivedAt ?? '',
    coming: (r) => r.coming.length, spend: (r) => r.spend, owed: (r) => r.owed,
  });
  const nDue = all.filter(isDue).length;
  const sep = t('listSep');

  return (
    <div className="bx-page bx-wide xp2s-page">
      <Top screen="bxsuppliers" go={go} crumbs={[{ label: t('home'), to: '/bx' }, { label: t('purchasing'), to: '/bx/buy/orders' }, { label: t('suppliers') }]} title={t('suppliers')}
        actions={<>
          <button type="button" className="bx-btn" onClick={() => go('/bx/soon/recordPayment')}><Icon name="wallet" size={16} />{t('payBills')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newSupplier')}><Icon name="plus" size={16} />{t('newSupplier')}</button>
        </>} />

      <dl className="xp2s-said" data-part="bxsuppliers.band">
        <div>
          <dt>{t('weOwe')}</dt><dd>{whole(owedAll)}</dd>
          <p>{t('owedToN', { n: all.filter(isDue).length, of: all.length })}</p>
        </div>
        <div className={weekSum > 0 ? 'xp2s-said-due' : undefined}>
          <dt>{t('dueNext7')}</dt><dd>{whole(weekSum)}</dd>
          <p>{week.length ? `${week.map((r) => t('whoWhen', { who: r.s.name, date: r.dueAt ? f.short(r.dueAt) : '—' })).join(sep)}.${weekSum === owedAll ? ` ${t('thatIsAll')}` : ` ${t('restLater', { amount: whole(owedAll - weekSum) })}`}` : t('nothingThisWeek')}</p>
        </div>
        <div>
          <dt>{t('ordersToReceive')}</dt><dd>{coming.length}</dd>
          <p>{coming.length ? coming.slice(0, 2).map((p) => t('poExpected', { n: p.number, who: d.suppliers.find((s) => s.id === p.supplierId)?.name ?? '', date: f.short(expected(p)) })).join(sep) : t('nothingComing')}</p>
        </div>
      </dl>

      <div className="xp2s-bar" data-part="bxsuppliers.filters">
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxsuppliers.views">
          <button type="button" aria-pressed={view === 'all'} onClick={() => setView('all')}>{t('viewAll', { n: all.length })}</button>
          <button type="button" aria-pressed={view === 'due'} onClick={() => setView('due')}>{t('viewDue', { n: nDue })}</button>
          <button type="button" aria-pressed={view === 'clear'} onClick={() => setView('clear')}>{t('viewClear', { n: all.length - nDue })}</button>
        </div>
        <label className="xp2s-field"><span>{t('branch')}</span>
          <select value={wh} onChange={(e) => setWh(e.target.value)}>
            <option value="">{t('allBranches')}</option>
            {d.warehouses.map((w) => <option key={w.id} value={w.id}>{warehouseName(d, w.id)}</option>)}
          </select>
        </label>
        <label className="xp2s-search"><Icon name="search" size={16} /><span className="bx-sr">{t('search')}</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchHint')} />
        </label>
      </div>

      <section className="bx-panel xp2s-tablebox" data-part="bxsuppliers.table" aria-label={t('suppliers')}>
        <div className="bx-tablewrap">
          <table className="bx-table xp2s-table">
            <thead><tr>
              {so.th('name', <Hd short={t('hSupplier')} full={t('hSupplierFull')} />)}
              {so.th('buys', <Hd short={t('hBuys')} full={t('hBuysFull')} />)}
              {so.th('pay', <Hd short={t('hNextPay')} full={t('hNextPayFull')} />)}
              {so.th('last', <Hd short={t('hLast')} full={t('hLastFull')} />)}
              {so.th('coming', <Hd short={t('hComing')} full={t('hComingFull')} />, true)}
              {so.th('spend', <Hd short={t('hSpend30')} full={t('hSpend30Full')} />, true)}
              {so.th('owed', <Hd short={t('weOwe')} full={t('hOwedFull')} />, true)}
            </tr></thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.s.id} className={`xp2s-click${isDue(r) ? ' xp2s-row-due' : ' xp2s-row-quiet'}`} onClick={() => go(`/bx/buy/suppliers/${r.s.id}`)}>
                  <td><Lk go={go} to={`/bx/buy/suppliers/${r.s.id}`} className="xp2s-name">{r.s.name}</Lk><span className="xp2s-sub">{r.s.city} · {r.s.contact}</span></td>
                  <td><span className="xp2s-buys">{r.items.slice(0, 2).map((i) => itemName(d, i, ar)).join(sep)}{r.items.length > 2 ? ` ${t('plusN', { n: r.items.length - 2 })}` : ''}</span></td>
                  <td>
                    <DuePill f={r} strong />
                    {r.owed > 0 ? <span className="xp2s-sub">{r.inDays === null ? '' : `${dueIn(t, r.inDays)} · `}{r.open.map((b) => b.number).join(sep) || '—'}</span> : <span className="xp2s-sub">{r.lastPaid ? t('lastPaidOn', { date: f.short(r.lastPaid) }) : '—'}</span>}
                  </td>
                  <td className="xp2s-nowrap">{r.last ? <>{f.short(r.last.receivedAt ?? r.last.createdAt)}<span className="xp2s-sub">{r.last.number}</span></> : '—'}</td>
                  <td className="bx-num">{r.coming.length ? <b>{r.coming.length}</b> : <span className="bx-muted">0</span>}</td>
                  <td className="bx-num xp2s-nowrap">{whole(r.spend)}</td>
                  <td className="bx-num xp2s-nowrap">{r.owed > 0 ? <b>{whole(r.owed)}</b> : <span className="bx-muted">{whole(0)}</span>}</td>
                </tr>
              ))}
              {shown.length ? null : <tr><td colSpan={7} className="bx-muted">{t('noMatch')}</td></tr>}
            </tbody>
            <tfoot><tr>
              <th scope="row" colSpan={4}>{t('rowsN', { n: shown.length })}</th>
              <td className="bx-num">{shown.reduce((n, r) => n + r.coming.length, 0)}</td>
              <td className="bx-num xp2s-nowrap">{whole(shown.reduce((n, r) => n + r.spend, 0))}</td>
              <td className="bx-num xp2s-nowrap">{whole(shown.reduce((n, r) => n + r.owed, 0))}</td>
            </tr></tfoot>
          </table>
        </div>
      </section>
      <p className="bx-small bx-muted xp2s-foot">{t('sortTip')} {t('sampleTerms')}</p>
    </div>
  );
}
