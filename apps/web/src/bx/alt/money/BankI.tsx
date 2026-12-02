import { useState } from 'react';
import { Icon } from '../../icons';
import { SortTh, useSort } from '../sales/shared';
import type { AltProps } from '../kit';
import { Head, SampleNote, To } from './common';
import { cleared, daysAgo, downloadCsv, sum } from './facts';
import { accsOf, accTo, BankLine, EGP, nameOf, ReconLine, reconOf, Src, toMatchOf, useM2, verdictOf, VerdictBadge } from './m2bshared';

// Bank and cash, I: a calm table of the accounts. Every column sorts (newest move first by default); a row that needs someone is
// tinted and says why in a word; a row opens its account. The money columns are the books; the "to match" columns are the sample
// payments and the sample bank; the two lines under the table reconcile them.

const S = 'bxbank';
type Col = 'name' | 'kind' | 'bal' | 'in' | 'out' | 'n' | 'amt' | 'matched' | 'last';

export function BankI({ d, go }: AltProps) {
  const m = useM2();
  const [kind, setKind] = useState<'all' | 'bank' | 'cash'>('all');
  const [q, setQ] = useState('');
  const { s: sort, by, press } = useSort<Col>('last');
  const all = accsOf(d);
  const needle = q.trim().toLowerCase();
  const rows = all
    .filter((a) => kind === 'all' || (kind === 'cash') === a.s.cash)
    .filter((a) => !needle || `${a.r.code} ${a.r.name} ${a.r.nameAr ?? ''}`.toLowerCase().includes(needle))
    .map((a) => { const items = toMatchOf(m, a, cleared); return { a, v: verdictOf(m, a), items, amt: sum(items, (x) => Math.abs(x.minor)), last: a.s.ps[0]?.date ?? '' }; });
  const sorted = by(rows, (x, k) => {
    switch (k) {
      case 'name': return nameOf(m, x.a.r);
      case 'kind': return x.a.s.cash ? 1 : 0;
      case 'bal': return x.a.r.closingMinor;
      case 'in': return x.a.r.debitMinor;
      case 'out': return x.a.r.creditMinor;
      case 'n': return x.items.length;
      case 'amt': return x.amt;
      case 'matched': return x.a.s.cash ? '' : x.a.s.matchedAt;
      default: return x.last;
    }
  });
  const shownAccs = rows.map((x) => x.a);
  const csv = () => downloadCsv('bank-and-cash.csv', [m.t('code'), m.t('account'), m.t('balanceInBooks'), m.t('iInBooks'), m.t('iOutBooks'), m.t('toMatchCount'), m.t('toMatchMoney')],
    sorted.map((x) => [x.a.r.code, nameOf(m, x.a.r), x.a.r.closingMinor / 100, x.a.r.debitMinor / 100, x.a.r.creditMinor / 100, x.items.length, x.amt / 100]));
  return (
    <div className="bx-page bx-wide xm2b-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('accountsKicker')} title={m.t('bank')} sub={m.t('iSub')}
        actions={<button type="button" className="bx-btn" onClick={csv}><Icon name="download" size={16} />{m.t('downloadCsv')}</button>} />
      <div className="xy-filterbar" data-part={`${S}.filters`}>
        <div className="bx-seg" role="group" aria-label={m.t('show')}>
          {(['all', 'bank', 'cash'] as const).map((k) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{m.t(k === 'all' ? 'all' : k === 'bank' ? 'bankAccs' : 'cashBoxes')}</button>)}
        </div>
        <label className="xy-field xy-grow"><span>{m.t('search')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.t('iSearch')} /></label>
      </div>
      <div className="bx-panel bx-tablewrap" data-part={`${S}.table`}>
        <table className="bx-table xm2b-table">
          <thead>
            <tr className="xm2b-srcrow"><td colSpan={3} /><th scope="colgroup" colSpan={3}><Src m={m} k="books" /></th><th scope="colgroup" colSpan={3}><Src m={m} k="pays" /></th><td /></tr>
            <tr>
              <SortTh col="name" s={sort} press={press} label={m.t('account')} text />
              <SortTh col="kind" s={sort} press={press} label={m.t('kind')} />
              <th scope="col">{m.t('status')}</th>
              <SortTh col="bal" s={sort} press={press} label={m.t('balance')} num />
              <SortTh col="in" s={sort} press={press} label={m.t('moneyIn')} num />
              <SortTh col="out" s={sort} press={press} label={m.t('moneyOut')} num />
              <SortTh col="n" s={sort} press={press} label={m.t('iToMatchN')} num />
              <SortTh col="amt" s={sort} press={press} label={m.t('iToMatchAmt')} num />
              <SortTh col="matched" s={sort} press={press} label={m.t('lastMatchedCol')} />
              <SortTh col="last" s={sort} press={press} label={m.t('iLastMove')} />
            </tr>
          </thead>
          <tbody>
            {sorted.map(({ a, v, items, amt, last }) => (
              <tr key={a.r.accountId} className={`xy-click ${v.needs ? `xm2b-row-needs xm2b-row-${v.tone}` : ''}`} onClick={() => go(accTo(a.r))}>
                <td><To go={go} to={accTo(a.r)}>{nameOf(m, a.r)}</To><small className="bx-muted xm2b-under">{a.r.code}{a.s.cash ? '' : ` · •••• ${a.s.last4}`}</small></td>
                <td>{m.t(a.s.cash ? 'cashBox' : 'bankAcc')}</td>
                <td><VerdictBadge m={m} v={v} /></td>
                <td className="bx-num xm2b-nowrap"><b>{EGP(a.r.closingMinor)}</b></td>
                <td className="bx-num xm2b-nowrap bx-muted">{EGP(a.r.debitMinor)}</td>
                <td className="bx-num xm2b-nowrap bx-muted">{EGP(a.r.creditMinor)}</td>
                <td className="bx-num">{a.s.cash ? '—' : items.length}</td>
                <td className="bx-num xm2b-nowrap">{a.s.cash ? '—' : EGP(amt)}</td>
                <td className="xm2b-nowrap">{a.s.cash ? <span className="bx-muted">{m.t('iNoStatement')}</span> : <>{m.f.short(a.s.matchedAt)}<small className="bx-muted xm2b-under">{m.t('daysAgoN', { n: daysAgo(a.s.matchedAt) })}</small></>}</td>
                <td className="xm2b-nowrap">{last ? m.f.short(last) : '—'}</td>
              </tr>
            ))}
            {sorted.length ? null : <tr><td colSpan={10} className="bx-muted">{m.t('noneFound')}</td></tr>}
          </tbody>
          <tfoot data-part={`${S}.band`}>
            <tr>
              <td colSpan={3}>{m.t('total')} · {m.t('accountsN', { n: rows.length })}</td>
              <td className="bx-num xm2b-nowrap"><b>{EGP(sum(rows, (x) => x.a.r.closingMinor))}</b></td>
              <td className="bx-num xm2b-nowrap">{EGP(sum(rows, (x) => x.a.r.debitMinor))}</td>
              <td className="bx-num xm2b-nowrap">{EGP(sum(rows, (x) => x.a.r.creditMinor))}</td>
              <td className="bx-num">{sum(rows, (x) => (x.a.s.cash ? 0 : x.items.length))}</td>
              <td className="bx-num xm2b-nowrap">{EGP(sum(rows, (x) => (x.a.s.cash ? 0 : x.amt)))}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
      <section className="xm2b-recons" data-part={`${S}.side`} aria-label={m.t('reconHead')}>
        <ReconLine m={m} x={reconOf(shownAccs)} />
        <BankLine m={m} accs={shownAccs} />
      </section>
      <SampleNote m={m} text={m.t('m2bNote')} />
    </div>
  );
}
