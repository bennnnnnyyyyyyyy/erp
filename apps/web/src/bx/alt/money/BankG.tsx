import { useState } from 'react';
import { Icon } from '../../icons';
import { Meter } from '../../kit/viz';
import type { AltProps } from '../kit';
import { Head, SampleNote, Signed, To } from './common';
import { cleared, daysAgo, sum } from './facts';
import { type Acc, accsOf, accTo, BankLine, CASH_LIMIT, EGP, Fig, type M2, nameOf, ReconLine, reconOf, Src, toMatchOf, verdictOf, VerdictBadge, useM2 } from './m2bshared';

// Bank and cash, G: each account with its verdict (Ben had no pick; B showed a two-row list with no verdict). The accounts that need
// someone come first and stand out; each says in one sentence what to do, how many items wait to be matched, for how much, and since
// when. The balance is from the books; "to match" is from the sample payments and the sample bank rule; each figure says so.

const S = 'bxbank';

function AccountBlock({ m, a, go }: { m: M2; a: Acc; go: AltProps['go'] }) {
  const { r, s } = a;
  const v = verdictOf(m, a);
  const items = toMatchOf(m, a, cleared);
  const money = sum(items, (x) => Math.abs(x.minor));
  return (
    <article className={`xm2b-acc ${v.needs ? 'xm2b-acc-needs' : ''} xm2b-tone-${v.tone}`} aria-labelledby={`xm2b-g-${r.code}`}>
      <header className="xm2b-acc-head">
        <div>
          <h2 className="bx-h2" id={`xm2b-g-${r.code}`}><To go={go} to={accTo(r)}>{nameOf(m, r)}</To></h2>
          <p className="bx-muted bx-small">{r.code} · {m.t(s.cash ? 'cashBox' : 'bankAcc')}{s.cash ? '' : ` · •••• ${s.last4}`}</p>
        </div>
        <VerdictBadge m={m} v={v} />
      </header>
      <p className="xm2b-verdict"><span aria-hidden="true" className="xm2b-verdict-mark">{v.tone === 'ok' ? '✓' : '!'}</span>{v.text}</p>
      <dl className="xm2b-figs">
        <Fig label={m.t('balanceInBooks')} value={EGP(r.closingMinor)} src={<Src m={m} k="books" />} big />
        {s.cash ? (
          <div className="xm2b-fig xm2b-fig-wide">
            <dt>{m.t('cashLimitUse')}</dt>
            <dd><Meter used={Math.max(0, r.closingMinor)} of={CASH_LIMIT.topMinor} label={m.t('cashLimitUse')} /></dd>
            <dd className="xm2b-fig-src bx-small">{m.t('cashLimitWords', { amt: EGP(r.closingMinor), top: EGP(CASH_LIMIT.topMinor) })}</dd>
          </div>
        ) : (
          <>
            <Fig label={m.t('toMatchCount')} value={`${items.length}`} src={<Src m={m} k="pays" />} />
            <Fig label={m.t('toMatchMoney')} value={EGP(money)} />
            <Fig label={m.t('lastMatchedCol')} value={<>{m.f.date(s.matchedAt)} <small className="bx-muted">· {m.t('daysAgoN', { n: daysAgo(s.matchedAt) })}</small></>} />
          </>
        )}
      </dl>
      {!s.cash && items.length ? (
        <div className="xm2b-peek">
          <p className="bx-small bx-muted xm2b-peek-head">{m.t('oldestToMatch')}</p>
          <ul className="xm2b-peek-list">
            {items.slice(0, 3).map((x) => (
              <li key={x.id}>
                <span className="xm2b-nowrap">{m.f.short(x.date)}</span>
                <span className="xm2b-grow">{x.to ? <To go={go} to={x.to}>{x.ref}</To> : x.ref} <small className="bx-muted">· {x.who}</small></span>
                <span className="bx-small bx-muted">{x.onBank ? m.t('onBankShort') : m.t('notOnBankShort')}</span>
                <Signed m={m} minor={x.minor} whole />
              </li>
            ))}
          </ul>
          {items.length > 3 ? <p className="bx-small bx-muted">{m.t('andMoreN', { n: items.length - 3 })}</p> : null}
        </div>
      ) : null}
      <footer className="xm2b-acc-foot">
        {s.cash
          ? <button type="button" className="bx-btn" onClick={() => go(accTo(r))}>{m.t('countCash')}</button>
          : <button type="button" className={`bx-btn ${items.length ? 'bx-btn-primary' : ''}`} onClick={() => go(items.length ? accTo(r) : '/bx/soon/reconcile')}><Icon name="check" size={16} />{items.length ? m.t('matchItemsN', { n: items.length }) : m.t('nothingToMatch')}</button>}
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go(accTo(r))}>{m.t('openAccount')}<Icon name={m.ar ? 'chevStart' : 'chevEnd'} size={16} /></button>
      </footer>
    </article>
  );
}

export function BankG({ d, go }: AltProps) {
  const m = useM2();
  const [show, setShow] = useState<'all' | 'needs' | 'ok'>('all');
  const all = accsOf(d);
  const withV = all.map((a) => ({ a, v: verdictOf(m, a) }));
  const needs = withV.filter((x) => x.v.needs);
  // The accounts that need someone first, then by balance.
  const shown = withV.filter((x) => (show === 'all' ? true : show === 'needs' ? x.v.needs : !x.v.needs)).sort((x, y) => Number(y.v.needs) - Number(x.v.needs) || y.a.r.closingMinor - x.a.r.closingMinor);
  const total = sum(all, (a) => a.r.closingMinor);
  const head = needs.length
    ? m.t('gHeadNeeds', { n: needs.length, all: all.length, names: needs.map((x) => nameOf(m, x.a.r)).join(m.ar ? '، ' : ', ') })
    : m.t('gHeadOk', { all: all.length });
  return (
    <div className="bx-page bx-wide xm2b-page">
      <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank') }]} kicker={m.t('accountsKicker')} title={m.t('bank')} sub={m.t('gSub')}
        actions={<button type="button" className="bx-btn" onClick={() => go('/bx/money/payments')}>{m.t('payments')}</button>} />
      <section className={`xm2b-band ${needs.length ? 'xm2b-band-needs' : ''}`} data-part={`${S}.band`} aria-label={m.t('summary')}>
        <p className="xm2b-band-say"><span aria-hidden="true">{needs.length ? '! ' : '✓ '}</span>{head}</p>
        <dl className="xm2b-figs xm2b-figs-row">
          <Fig label={m.t('totalInBooks')} value={EGP(total)} src={<Src m={m} k="books" />} big />
          <Fig label={m.t('needsSomeone')} value={`${needs.length}`} />
          <Fig label={m.t('toMatchCount')} value={`${sum(all, (a) => (a.s.cash ? 0 : a.s.toMatch))}`} src={<Src m={m} k="pays" />} />
        </dl>
      </section>
      <div className="xy-filterbar" data-part={`${S}.views`}>
        <div className="bx-seg" role="group" aria-label={m.t('show')}>
          <button type="button" aria-pressed={show === 'all'} onClick={() => setShow('all')}>{m.t('all')} ({all.length})</button>
          <button type="button" aria-pressed={show === 'needs'} onClick={() => setShow('needs')}>{m.t('needsSomeone')} ({needs.length})</button>
          <button type="button" aria-pressed={show === 'ok'} onClick={() => setShow('ok')}>{m.t('upToDate')} ({all.length - needs.length})</button>
        </div>
      </div>
      <div className="xm2b-accs" data-part={`${S}.table`}>
        {shown.map(({ a }) => <AccountBlock key={a.r.accountId} m={m} a={a} go={go} />)}
        {shown.length ? null : <p className="bx-muted">{m.t('noneFound')}</p>}
      </div>
      <section className="xm2b-recons" data-part={`${S}.side`} aria-label={m.t('reconHead')}>
        <BankLine m={m} accs={all} />
        <ReconLine m={m} x={reconOf(all)} />
      </section>
      <SampleNote m={m} text={m.t('m2bNote')} />
    </div>
  );
}
