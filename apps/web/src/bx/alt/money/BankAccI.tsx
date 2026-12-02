import type { AccountLine } from '@erp/shared';
import { useState } from 'react';
import { Icon } from '../../icons';
import { useAccountLines } from '../accounting/shared';
import { SortTh, useSort } from '../sales/shared';
import type { AltProps } from '../kit';
import { Head, NotFound, SampleNote, To } from './common';
import { DAY, dayKey, downloadCsv, sum } from './facts';
import { accsOf, EGP, Fig, type M2, type M2Key, nameOf, ReconLine, Src, useM2 } from './m2bshared';

// A bank account, I: the statement view, from the books only. Every line the books hold for this account, with the balance after
// each line; a period switch (30 days, 90 days, this year, all); every column sorts, newest first. The figures on top are the same
// lines added up (start + in − out = end). One line under the table compares the period's payment lines in the books with the
// sample payments for the same days, and says why they differ.

const S = 'bxbankacc';
type Col = 'date' | 'entry' | 'what' | 'in' | 'out' | 'bal';
type Period = '30' | '90' | 'year' | 'all';
const SRC_WORD: Record<string, M2Key> = { payment: 'iSrcPayment', expense: 'iSrcExpense', manual_journal: 'iSrcManual', customer_invoice: 'iSrcSales', supplier_invoice: 'iSrcBuy', stock_move: 'iSrcStock' };
const srcWord = (m: M2, l: AccountLine) => m.t(SRC_WORD[l.sourceType ?? ''] ?? 'iSrcOther');

function fromOf(p: Period): string {
  if (p === 'all') return '';
  if (p === 'year') return `${new Date().getFullYear()}-01-01`;
  return dayKey(new Date(Date.now() - (p === '30' ? 30 : 90) * DAY).toISOString());
}

export function BankAccI({ d, id, go }: AltProps) {
  const m = useM2();
  const [period, setPeriod] = useState<Period>('90');
  const [q, setQ] = useState('');
  const { s: sort, by, press } = useSort<Col>('date');
  const a = accsOf(d).find((x) => x.r.accountId === id);
  const { rows, err } = useAccountLines(a?.r.accountId ?? '');
  if (!a) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r, s } = a;
  const name = nameOf(m, r);
  const from = fromOf(period);
  const all = (rows ?? []).filter((l) => !l.isOpening);
  const inP = all.filter((l) => !from || l.entryDate.slice(0, 10) >= from);
  const before = all.filter((l) => from && l.entryDate.slice(0, 10) < from);
  const startBal = before.length ? before[before.length - 1]!.balanceMinor : (rows?.find((l) => l.isOpening)?.balanceMinor ?? 0);
  const pIn = sum(inP, (l) => l.debitMinor), pOut = sum(inP, (l) => l.creditMinor);
  const endBal = startBal + pIn - pOut;
  const needle = q.trim().toLowerCase();
  const shown = inP.filter((l) => !needle || `${l.entryNumber ?? ''} ${l.memo ?? ''} ${srcWord(m, l)}`.toLowerCase().includes(needle));
  const sorted = by(shown, (l, k) => (k === 'date' ? `${l.entryDate}-${String(l.lineId ?? 0).padStart(6, '0')}` : k === 'entry' ? l.entryNumber ?? '' : k === 'what' ? srcWord(m, l) : k === 'in' ? l.debitMinor : k === 'out' ? l.creditMinor : l.balanceMinor));
  // The period's payment lines in the books against the sample payments of the same days, on this account.
  const bookPay = inP.filter((l) => l.sourceType === 'payment');
  const samplePays = s.ps.filter((p) => !from || dayKey(p.date) >= from);
  const recon = { bookIn: sum(bookPay, (l) => l.debitMinor), bookOut: sum(bookPay, (l) => l.creditMinor), payIn: sum(samplePays.filter((p) => p.dir === 'in'), (p) => p.amountMinor), payOut: sum(samplePays.filter((p) => p.dir === 'out'), (p) => p.amountMinor), dIn: 0, dOut: 0 };
  recon.dIn = recon.bookIn - recon.payIn; recon.dOut = recon.bookOut - recon.payOut;
  const bySrc = [...new Set(inP.map((l) => srcWord(m, l)))].map((w) => { const xs = inP.filter((l) => srcWord(m, l) === w); return { w, n: xs.length, in: sum(xs, (l) => l.debitMinor), out: sum(xs, (l) => l.creditMinor) }; }).sort((x, y) => y.in + y.out - (x.in + x.out));
  const csv = () => downloadCsv(`statement-${r.code}.csv`, [m.t('date'), m.t('iEntry'), m.t('iWhat'), m.t('moneyIn'), m.t('moneyOut'), m.t('iBalAfter')],
    sorted.map((l) => [l.entryDate.slice(0, 10), l.entryNumber ?? '', `${srcWord(m, l)}${l.memo ? ` · ${l.memo}` : ''}`, l.debitMinor / 100, l.creditMinor / 100, l.balanceMinor / 100]));
  return (
    <div className="bx-page bx-wide xm2b-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank'), to: '/bx/money/bank' }, { label: name }]} kicker={m.t('iKicker')} title={name} sub={m.t('iAccSub')}
        actions={<><button type="button" className="bx-btn" onClick={csv} disabled={!sorted.length}><Icon name="download" size={16} />{m.t('downloadCsv')}</button><button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{m.t('print')}</button></>} />
      <dl className="xm2b-figs xm2b-figs-row xm2b-strip" data-part={`${S}.general`}>
        <Fig label={m.t('account')} value={<>{r.code}{s.cash ? '' : ` · •••• ${s.last4}`} · {r.currency}</>} />
        <Fig label={m.t('iStart')} value={EGP(startBal)} src={<Src m={m} k="books" />} />
        <Fig label={m.t('moneyIn')} value={<span className="xy-in">+ {EGP(pIn)}</span>} />
        <Fig label={m.t('moneyOut')} value={<>− {EGP(pOut)}</>} />
        <Fig label={m.t('iEnd')} value={<b>{EGP(endBal)}</b>} big />
      </dl>
      <div className="xy-filterbar" data-part={`${S}.next`}>
        <div className="bx-seg" role="group" aria-label={m.t('period')}>
          {(['30', '90', 'year', 'all'] as const).map((k) => <button key={k} type="button" aria-pressed={period === k} onClick={() => setPeriod(k)}>{k === 'year' ? m.t('iThisYear') : k === 'all' ? m.t('all') : m.t('lastDays', { n: k })}</button>)}
        </div>
        <label className="xy-field xy-grow"><span>{m.t('search')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={m.t('iSearchLines')} /></label>
      </div>
      <div className="xm2b-rec">
        <div className="xm2b-rec-main">
          <div className="bx-panel bx-tablewrap" data-part={`${S}.lines`}>
            {rows === null ? <p className="bx-muted xy-pad" role="status">{m.t('iLoading')}</p> : err ? <p className="bx-note bx-note-bad" role="alert">{err}</p> : (
              <table className="bx-table xm2b-table">
                <thead><tr>
                  <SortTh col="date" s={sort} press={press} label={m.t('date')} />
                  <SortTh col="entry" s={sort} press={press} label={m.t('iEntry')} text />
                  <SortTh col="what" s={sort} press={press} label={m.t('iWhat')} text />
                  <SortTh col="in" s={sort} press={press} label={m.t('moneyIn')} num />
                  <SortTh col="out" s={sort} press={press} label={m.t('moneyOut')} num />
                  <SortTh col="bal" s={sort} press={press} label={m.t('iBalAfter')} num />
                </tr></thead>
                <tbody>
                  {sorted.map((l) => (
                    <tr key={`${l.entryId}-${l.lineId}`} className={l.entryId ? 'xy-click' : undefined} onClick={() => { if (l.entryId) go(`/bx/acc/entries/${l.entryId}`); }}>
                      <td className="xm2b-nowrap">{m.f.date(l.entryDate)}</td>
                      <td className="xm2b-nowrap">{l.entryId ? <To go={go} to={`/bx/acc/entries/${l.entryId}`}>{l.entryNumber}</To> : '—'}</td>
                      <td>{srcWord(m, l)}{l.memo ? <small className="bx-muted xm2b-under" dir="auto">{l.memo}</small> : null}</td>
                      <td className="bx-num xm2b-nowrap xy-in">{l.debitMinor ? EGP(l.debitMinor) : ''}</td>
                      <td className="bx-num xm2b-nowrap">{l.creditMinor ? EGP(l.creditMinor) : ''}</td>
                      <td className={`bx-num xm2b-nowrap ${l.balanceMinor < 0 ? 'bx-bad' : ''}`}>{EGP(l.balanceMinor)}</td>
                    </tr>
                  ))}
                  {sorted.length ? null : <tr><td colSpan={6} className="bx-muted">{m.t('iNoLines')}</td></tr>}
                </tbody>
                <tfoot data-part={`${S}.totals`}><tr>
                  <td colSpan={3}>{m.t('countN', { n: sorted.length })}{needle ? ` · ${m.t('iFiltered')}` : ''}</td>
                  <td className="bx-num xm2b-nowrap">{EGP(sum(sorted, (l) => l.debitMinor))}</td>
                  <td className="bx-num xm2b-nowrap">{EGP(sum(sorted, (l) => l.creditMinor))}</td>
                  <td className="bx-num xm2b-nowrap"><b>{needle ? '' : EGP(endBal)}</b></td>
                </tr></tfoot>
              </table>
            )}
          </div>
          {rows ? <ReconLine m={m} x={recon} why={m.t('iWhy')} /> : null}
        </div>
        <aside className="xm2b-rec-side" data-part={`${S}.side`}>
          <section className="bx-panel xy-pad" aria-labelledby="xm2b-ai-src">
            <h2 className="bx-h3" id="xm2b-ai-src">{m.t('iBySrc')} <Src m={m} k="books" /></h2>
            {bySrc.length ? (
              <table className="bx-table xm2b-table xm2b-mini">
                <thead><tr><th scope="col">{m.t('iWhat')}</th><th scope="col" className="bx-num">{m.t('moneyIn')}</th><th scope="col" className="bx-num">{m.t('moneyOut')}</th></tr></thead>
                <tbody>{bySrc.map((x) => <tr key={x.w}><td>{x.w}<small className="bx-muted xm2b-under">{m.t('countN', { n: x.n })}</small></td><td className="bx-num xm2b-nowrap">{x.in ? EGP(x.in) : ''}</td><td className="bx-num xm2b-nowrap">{x.out ? EGP(x.out) : ''}</td></tr>)}</tbody>
              </table>
            ) : <p className="bx-muted bx-small">{m.t('iNoLines')}</p>}
            <p className="bx-small bx-muted">{m.t('iEqSay', { start: EGP(startBal), ins: EGP(pIn), outs: EGP(pOut), end: EGP(endBal) })}</p>
          </section>
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(`/bx/acc/accounts/${r.accountId}`)}><Icon name="book" size={16} />{m.t('openLedger')}</button>
        </aside>
      </div>
      <SampleNote m={m} text={m.t('iNote')} />
    </div>
  );
}
