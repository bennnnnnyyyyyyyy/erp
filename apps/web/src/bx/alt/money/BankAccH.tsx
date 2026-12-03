import { useState } from 'react';
import { Icon } from '../../icons';
import { money } from '../../Shell';
import { SortTh, useSort } from '../sales/shared';
import type { AltProps } from '../kit';
import { Head, NotFound, SampleNote, Signed, To } from './common';
import { cleared, DAY, type Payment, sum } from './facts';
import { type Acc, accsOf, EGP, Fig, type M2, nameOf, Src, useM2 } from './m2bshared';

// A bank account, H: match our side with the bank statement. Left, our side (the sample payments on this account since the last
// match); right, a sample bank statement for the same days (each payment that has cleared, plus a bank fee). Tick lines on both
// sides; when they add up to the same amount, match them. "Match the same amounts" does the easy ones. Nothing is saved: the
// statement is a sample and matching is not built yet. A cash box has no statement: count the notes instead.

const S = 'bxbankacc';
type Line = { id: string; date: string; minor: number; text: string; sub: string; to?: string; payId?: string };
type Col = 'date' | 'text' | 'amt';
const flip = (set: Set<string>, k: string) => { const n = new Set(set); if (n.has(k)) n.delete(k); else n.add(k); return n; };

/** The sample statement: each payment since the last match that has cleared, on the day it cleared, plus the bank's own lines. */
function statementOf(m: M2, a: Acc): Line[] {
  const clearDays = (p: Payment) => (p.method === 'cheque' ? 15 : 2);
  const fromPays = a.s.since.filter(cleared).map((p): Line => {
    const on = Math.min(Date.now(), new Date(p.date).getTime() + clearDays(p) * DAY);
    return { id: `st-${p.id}`, date: new Date(on).toISOString(), minor: p.dir === 'in' ? p.amountMinor : -p.amountMinor, text: m.t(p.method === 'cheque' ? 'hStCheque' : p.dir === 'in' ? 'hStIn' : 'hStOut'), sub: p.party, payId: p.id };
  });
  const own = a.s.bankOnly.map((b): Line => ({ id: `st-${b.id}`, date: b.date, minor: b.amountMinor, text: m.t('bankFee'), sub: m.t('hStFeeSub') }));
  return [...fromPays, ...own];
}

function Side({ m, go, title, src, lines, picked, onPick, done, idp }: { m: M2; go: AltProps['go']; title: string; src: 'pays' | 'bank'; lines: Line[]; picked: Set<string>; onPick: (id: string) => void; done: Set<string>; idp: string }) {
  const { s, by, press } = useSort<Col>('date');
  const open = lines.filter((l) => !done.has(l.id));
  const rows = by(open, (l, k) => (k === 'date' ? l.date : k === 'text' ? `${l.text} ${l.sub}` : l.minor));
  return (
    <section className="bx-panel" aria-labelledby={`${idp}-h`}>
      <header className="xm2b-panel-head xy-pad">
        <h2 className="bx-h2" id={`${idp}-h`}>{title}</h2>
        <span><Src m={m} k={src} /> <span className="bx-small bx-muted">{m.t('hLeftN', { n: open.length })}</span></span>
      </header>
      {rows.length ? (
        <div className="bx-tablewrap">
          <table className="bx-table xm2b-table">
            <thead><tr>
              <th scope="col" className="xm2b-pick"><span className="bx-sr">{m.t('pick')}</span></th>
              <SortTh col="date" s={s} press={press} label={m.t('date')} />
              <SortTh col="text" s={s} press={press} label={m.t('description')} text />
              <SortTh col="amt" s={s} press={press} label={m.t('amount')} num />
            </tr></thead>
            <tbody>{rows.map((l) => (
              <tr key={l.id} className={picked.has(l.id) ? 'xm2b-row-picked' : undefined}>
                <td className="xm2b-pick"><input type="checkbox" checked={picked.has(l.id)} onChange={() => onPick(l.id)} aria-label={m.t('pickOne', { n: `${l.text} ${money(Math.abs(l.minor))}` })} /></td>
                <td className="xm2b-nowrap">{m.f.short(l.date)}</td>
                <td>{l.to ? <To go={go} to={l.to}>{l.text}</To> : l.text}<small className="bx-muted xm2b-under">{l.sub}</small></td>
                <td className="bx-num xm2b-nowrap"><Signed m={m} minor={l.minor} /></td>
              </tr>
            ))}</tbody>
            <tfoot><tr><td colSpan={3}>{m.t('hLeftTotal')}</td><td className="bx-num xm2b-nowrap"><Signed m={m} minor={sum(open, (l) => l.minor)} /></td></tr></tfoot>
          </table>
        </div>
      ) : <p className="xy-pad"><span className="xy-tick">✓ {m.t('hAllMatched')}</span></p>}
    </section>
  );
}

const NOTES = [200, 100, 50, 20, 10, 5, 1] as const;
function CashCount({ m, a }: { m: M2; a: Acc }) {
  const [n, setN] = useState<Record<number, string>>({});
  const counted = sum([...NOTES], (v) => (Number(n[v] ?? '0') || 0) * v * 100);
  const any = NOTES.some((v) => (n[v] ?? '') !== '');
  const diff = counted - a.r.closingMinor;
  return (
    <section className="bx-panel xy-pad" data-part={`${S}.lines`} aria-labelledby="xm2b-ah-count">
      <h2 className="bx-h2" id="xm2b-ah-count">{m.t('hCountHead')}</h2>
      <p className="bx-small bx-muted">{m.t('hCountSub')}</p>
      <div className="xm2b-notes">
        {NOTES.map((v) => (
          <label key={v} className="xm2b-note">
            <span>{m.t('hNote', { v })}</span>
            <input className="xy-input" inputMode="numeric" value={n[v] ?? ''} placeholder="0" onChange={(e) => setN({ ...n, [v]: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
            <small className="bx-num bx-muted">{EGP((Number(n[v] ?? '0') || 0) * v * 100)}</small>
          </label>
        ))}
      </div>
      <dl className="xm2b-figs xm2b-figs-row" data-part={`${S}.totals`}>
        <Fig label={m.t('balanceInBooks')} value={EGP(a.r.closingMinor)} src={<Src m={m} k="books" />} />
        <Fig label={m.t('hCounted')} value={EGP(counted)} />
        <Fig label={m.t('difference')} value={any ? (diff ? EGP(Math.abs(diff)) : '✓ 0') : '—'} />
      </dl>
      <p className={`bx-note ${!any ? 'bx-note-info' : diff === 0 ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">
        {!any ? m.t('typeCount') : diff === 0 ? `✓ ${m.t('countAgrees')}` : `! ${m.t(diff > 0 ? 'countMore' : 'countLess', { amt: EGP(Math.abs(diff)) })}`}
      </p>
      <p className="bx-muted bx-small">{m.t('countNotSaved')}</p>
    </section>
  );
}

export function BankAccH({ d, id, go }: AltProps) {
  const m = useM2();
  const [pickB, setPickB] = useState<Set<string>>(new Set());
  const [pickS, setPickS] = useState<Set<string>>(new Set());
  const [groups, setGroups] = useState<{ b: string[]; s: string[] }[]>([]);
  const [msg, setMsg] = useState('');
  const a = accsOf(d).find((x) => x.r.accountId === id);
  if (!a) return <NotFound m={m} go={go} to="/bx/money/bank" />;
  const { r, s } = a;
  const name = nameOf(m, r);
  const head = (
    <Head m={m} go={go} screen={S} crumbs={[{ label: m.t('bank'), to: '/bx/money/bank' }, { label: name }]} kicker={m.t(s.cash ? 'cashCount' : 'hMatchKicker')} title={name}
      sub={m.t(s.cash ? 'cashCountSub' : 'hMatchSub', { date: m.f.date(s.matchedAt) })}
      actions={<button type="button" className="bx-btn" onClick={() => go(`/bx/acc/accounts/${r.accountId}`)}><Icon name="book" size={16} />{m.t('openLedger')}</button>} />
  );
  if (s.cash) return <div className="bx-page bx-wide xm2b-page">{head}<CashCount m={m} a={a} /><SampleNote m={m} text={m.t('m2bNote')} /></div>;

  const books: Line[] = s.since.map((p) => ({ id: p.id, date: p.date, minor: p.dir === 'in' ? p.amountMinor : -p.amountMinor, text: p.number, sub: `${p.party} · ${m.t(p.method === 'bank' ? 'mBank' : p.method === 'cash' ? 'mCash' : 'mCheque')}`, to: `/bx/money/payments/${p.id}`, payId: p.id }));
  const stmt = statementOf(m, a);
  const doneB = new Set(groups.flatMap((g) => g.b)), doneS = new Set(groups.flatMap((g) => g.s));
  const selB = sum(books.filter((l) => pickB.has(l.id)), (l) => l.minor), selS = sum(stmt.filter((l) => pickS.has(l.id)), (l) => l.minor);
  const canMatch = pickB.size > 0 && pickS.size > 0 && selB === selS;
  const match = () => {
    if (!canMatch) return;
    setGroups([...groups, { b: [...pickB], s: [...pickS] }]);
    setMsg(m.t('hMatchedMsg', { n: pickB.size + pickS.size }));
    setPickB(new Set()); setPickS(new Set());
  };
  const auto = () => {
    const add: { b: string[]; s: string[] }[] = [];
    const usedS = new Set(doneS);
    for (const b of books.filter((l) => !doneB.has(l.id))) {
      const hit = stmt.find((l) => !usedS.has(l.id) && l.payId === b.payId && l.minor === b.minor);
      if (hit) { usedS.add(hit.id); add.push({ b: [b.id], s: [hit.id] }); }
    }
    setGroups([...groups, ...add]);
    setPickB(new Set()); setPickS(new Set());
    setMsg(add.length ? m.t('hAutoMsg', { n: add.length }) : m.t('hAutoNone'));
  };
  const leftB = books.filter((l) => !doneB.has(l.id)), leftS = stmt.filter((l) => !doneS.has(l.id));
  const fee = leftS.find((l) => !l.payId);
  return (
    <div className="bx-page bx-wide xm2b-page">
      {head}
      <dl className="xm2b-figs xm2b-figs-row xm2b-strip" data-part={`${S}.general`}>
        <Fig label={m.t('statementBal')} value={EGP(s.bankSays ?? 0)} src={<Src m={m} k="bank" />} />
        <Fig label={m.t('balanceInBooks')} value={EGP(r.closingMinor)} src={<Src m={m} k="books" />} />
        <Fig label={m.t('difference')} value={s.diff ? EGP(Math.abs(s.diff)) : '✓ 0'} src={<span className="bx-small">{m.t('hDiffWhy', { n: leftB.filter((l) => !stmt.some((x) => x.payId === l.payId)).length })}</span>} />
        <Fig label={m.t('hLeftBoth')} value={`${leftB.length} · ${leftS.length}`} />
      </dl>
      <div className="xm2b-matchbar" role="group" aria-label={m.t('hMatchBar')} data-part={`${S}.next`}>
        <button type="button" className="bx-btn bx-btn-primary" onClick={auto} disabled={!leftB.length}><Icon name="check" size={16} />{m.t('hAuto')}</button>
        <span className="xm2b-matchbar-sel">
          {m.t('pickedBooks')}: <b className="bx-num">{money(selB)}</b> · {m.t('pickedBank')}: <b className="bx-num">{money(selS)}</b>
          {pickB.size + pickS.size ? <> · {selB === selS ? <span className="xy-tick">✓ {m.t('sidesAgree')}</span> : <span>! {m.t('sidesDiffer', { amt: money(Math.abs(selB - selS)) })}</span>}</> : null}
        </span>
        <button type="button" className="bx-btn" onClick={match} disabled={!canMatch} title={canMatch ? undefined : m.t('pickHint')}>{m.t('matchPicked')}</button>
        {groups.length ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setGroups([]); setMsg(m.t('hResetMsg')); }}><Icon name="x" size={14} />{m.t('hReset')}</button> : null}
      </div>
      <p className="bx-small" role="status">{msg}</p>
      <div className="xm2b-two" data-part={`${S}.lines`}>
        <Side m={m} go={go} idp="xm2b-ah-b" title={m.t('hOurSide')} src="pays" lines={books} picked={pickB} onPick={(k) => setPickB(flip(pickB, k))} done={doneB} />
        <Side m={m} go={go} idp="xm2b-ah-s" title={m.t('hStatement')} src="bank" lines={stmt} picked={pickS} onPick={(k) => setPickS(flip(pickS, k))} done={doneS} />
      </div>
      {fee ? (
        <p className="xm2b-recon xm2b-recon-warn" role="note">
          <b>{m.t('hFeeHead')}</b> {m.t('hFeeLine', { amt: EGP(Math.abs(fee.minor)) })}{' '}
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/reconcile')}>{m.t('hFeeBook')}</button>
        </p>
      ) : null}
      <section className="bx-panel xy-pad" data-part={`${S}.totals`} aria-labelledby="xm2b-ah-done">
        <h2 className="bx-h3" id="xm2b-ah-done">{m.t('hDoneHead', { n: groups.length })}</h2>
        {groups.length ? (
          <ul className="xm2b-list">{groups.map((g, k) => {
            const gb = books.filter((l) => g.b.includes(l.id)), gs = stmt.filter((l) => g.s.includes(l.id));
            return (
              <li key={k}>
                <span className="xm2b-grow">{gb.map((l) => l.text).join(', ')} <span aria-hidden="true">↔</span> {gs.map((l) => `${l.text} ${m.f.short(l.date)}`).join(', ')}</span>
                <Signed m={m} minor={sum(gb, (l) => l.minor)} />
                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setGroups(groups.filter((_, j) => j !== k))}>{m.t('hUndo')}</button>
              </li>
            );
          })}</ul>
        ) : <p className="bx-muted bx-small">{m.t('hNoneDone')}</p>}
        <p className="bx-muted bx-small">{m.t('hNotSaved')}</p>
      </section>
      <SampleNote m={m} text={m.t('bankSampleNote')} />
    </div>
  );
}
