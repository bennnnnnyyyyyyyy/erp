import type { LedgerEntry, ManualJournal } from '@erp/shared';
import { Fragment, useState } from 'react';
import { api } from '../../../lib/api';
import { type Data, errText } from '../../data';
import { Icon } from '../../icons';
import { money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { chev, Lnk, SortTh, useSort } from '../sales/shared';
import { addYm, byHand, Ic, JOURNALS, type JKey, journalOf, type K2, pctChange, person, sumOf, type T2, useA2, ymNow } from './a2shared';
import { accName, accOf, blank, Head, monthLong, monthShort, srcOf, useDrafts, useEntry, vatStep } from './shared';

// Journal entries (bxentries), round 2 (3 Dec 2026, from Ben's pick F and the critique):
// G: F fixed. One strip of journals, each saying its point in words; pressing one filters the list. Entries waiting for approval
//    come first and stand out; entries made by hand are marked. Every column sorts.
// H: the month view: a month-end checklist (sales in, purchases in, stock cost, money in and out, expenses, VAT close), each line
//    opens its entries.
// I: a calm, dense table grouped by journal; a row opens in place to show the entry's lines.

const trail = (t: T2) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('journal') }];
const has = (e: { number: string; memo: string | null }, q: string) => !q.trim() || `${e.number} ${e.memo ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());
const toEntry = (id: string) => `/bx/acc/entries/${id}`;

/** The change from one month to the next in words; never "up" when the two are equal. */
function changeWords(t: T2, now: number, before: number, month: string) {
  const p = pctChange(now, before);
  if (p === null) return t('gNoBefore');
  if (p === 0) return t('gSame', { month });
  return t(p > 0 ? 'gUp' : 'gDown', { pct: Math.abs(p), month });
}

// ------------------------------------------------------------------ G: F fixed
type GCol = 'date' | 'number' | 'memo' | 'journal' | 'made' | 'amount';
export function EntriesG({ d, go, reload }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const [jk, setJk] = useState<JKey | null>(null);
  const [q, setQ] = useState('');
  const [onlyHand, setOnlyHand] = useState(false);
  const [limit, setLimit] = useState(40);
  const [tick, setTick] = useState(0);
  const drafts = useDrafts(tick);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const { s, by, press } = useSort<GCol>('date');
  const now = ymNow();
  const last = addYm(now, -1);
  const before = addYm(now, -2);
  const decide = async (j: ManualJournal, a: 'approve' | 'reject') => {
    setBusy(j.id); setMsg(null);
    try {
      await api(`/v1/accounting/journals/${j.id}/${a}`, { method: 'POST', body: JSON.stringify({ comment: '' }) });
      setMsg({ ok: true, text: t(a === 'approve' ? 'approvedMsg' : 'rejectedMsg', { n: j.number }) });
      setTick((n) => n + 1); reload();
    } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(null); }
  };
  const inJ = (src: string) => !jk || journalOf(src).k === jk;
  const rows = by(d.entries.filter((e) => inJ(e.sourceType) && has(e, q) && (!onlyHand || byHand(e))), (e, k) => {
    if (k === 'date') return e.entryDate;
    if (k === 'number') return e.number;
    if (k === 'memo') return e.memo ?? '';
    if (k === 'journal') return t(journalOf(e.sourceType).w);
    if (k === 'made') return byHand(e) ? 0 : 1;
    return e.totalMinor;
  });
  const waiting = (drafts ?? []).filter((j) => inJ('manual_journal') && has(j, q));
  const shown = rows.slice(0, limit);
  const j = JOURNALS.find((x) => x.k === jk);
  const say = (x: (typeof JOURNALS)[number]) => {
    const es = d.entries.filter((e) => journalOf(e.sourceType).k === x.k);
    const of = (ym: string) => sumOf(es.filter((e) => e.entryDate.startsWith(ym)));
    return {
      n: es.length,
      main: t('gSay', { month: monthLong(last, ar), amount: whole(of(last)) }),
      change: changeWords(t, of(last), of(before), monthShort(before, ar)),
      soFar: t('gSoFar', { month: monthShort(now, ar), amount: whole(of(now)) }),
    };
  };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('journalsTitle')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/accounts')}><Icon name="book" size={16} />{t('trialBalance')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <p className="bx-small bx-muted xa-lead">{t('gLead', { last: monthLong(last, ar), before: monthLong(before, ar) })}</p>
      <ul className="xa2-strip" data-part="bxentries.views" aria-label={t('journalsTitle')}>
        {JOURNALS.map((x) => {
          const w = say(x);
          return (
            <li key={x.k}>
              <button type="button" className="xa2-jbtn" aria-pressed={jk === x.k} onClick={() => { setJk(jk === x.k ? null : x.k); setLimit(40); }}>
                <span className="xa2-jbtn-top"><b>{t(x.w)}</b>{jk === x.k ? <Ic name="check" /> : <span className="bx-small bx-muted">{t('nEntriesA2', { n: w.n })}</span>}</span>
                <span className="xa2-jbtn-say">{w.main}</span>
                <span className="bx-small bx-muted">{w.change}</span>
                <span className="bx-small bx-muted">{w.soFar}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null}
      <div className="xa-row-between" data-part="bxentries.filters">
        <h2 className="bx-h2">{j ? t(j.w) : t('allJournals')} <span className="bx-muted bx-small">· {t('countLabel', { n: rows.length })}</span></h2>
        <div className="xa-acts">
          {j ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setJk(null)}><Icon name="x" size={14} />{t('allJournals')}</button> : null}
          <label className="xa-check"><input type="checkbox" checked={onlyHand} onChange={(e) => setOnlyHand(e.target.checked)} />{t('gOnlyHand')}</label>
          <input className="xa-input" type="search" aria-label={t('searchEntries')} placeholder={t('searchHint')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxentries.table">
        <table className="bx-table xa-dense xa2-table">
          <thead><tr>
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="number" s={s} press={press} label={t('entryNo')} text />
            <SortTh col="memo" s={s} press={press} label={t('memo')} text />
            <SortTh col="journal" s={s} press={press} label={t('journalCol')} text />
            <SortTh col="made" s={s} press={press} label={t('gMade')} text />
            <SortTh col="amount" s={s} press={press} label={t('amount')} num />
          </tr></thead>
          {waiting.length ? (
            <tbody className="xa2-needs">
              <tr><th scope="rowgroup" colSpan={6} className="xa2-needs-head"><Ic name="clock" />{t('gWaiting', { n: waiting.length })}<span className="bx-small bx-muted"> · {t('approvalRule')}</span></th></tr>
              {waiting.map((x) => (
                <tr key={x.id}>
                  <td><bdi>{f.date(x.entryDate)}</bdi></td>
                  <td><b>{x.number}</b></td>
                  <td>{x.memo}<div className="bx-small bx-muted">{t('writtenBy', { who: person(x.createdBy, ar, t('someone')) })}</div></td>
                  <td><span className="bx-badge bx-badge-warn">{t('waitingApproval')}</span></td>
                  <td>
                    <span className="xa2-decide">
                      <button type="button" className="bx-btn bx-btn-yes" disabled={busy === x.id} onClick={() => void decide(x, 'approve')}><Icon name="check" size={14} />{t('approve')}</button>
                      <button type="button" className="bx-btn bx-btn-no" disabled={busy === x.id} onClick={() => void decide(x, 'reject')}><Icon name="x" size={14} />{t('reject')}</button>
                    </span>
                  </td>
                  <td className="bx-num"><b>{money(x.totalMinor)}</b></td>
                </tr>
              ))}
            </tbody>
          ) : null}
          <tbody>
            {shown.map((e) => (
              <tr key={e.id} className={byHand(e) ? 'xa2-hand' : undefined}>
                <td className="bx-muted"><bdi>{f.date(e.entryDate)}</bdi></td>
                <td><Lnk to={toEntry(e.id)} go={go} className="xa-link">{e.number}</Lnk></td>
                <td>{e.memo ?? '—'}</td>
                <td>{t(journalOf(e.sourceType).w)}</td>
                <td>{byHand(e) ? <span className="xa2-tag"><Ic name="user" size={12} />{t('byHand')}</span> : <span className="bx-muted">{t('fromDocs')}</span>}</td>
                <td className="bx-num">{money(e.totalMinor)}</td>
              </tr>
            ))}
            {!rows.length ? <tr><td colSpan={6} className="bx-muted">{t('noEntries')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={5}>{t('totalOfShown', { n: rows.length })}</td><td className="bx-num">{whole(sumOf(rows))}</td></tr></tfoot>
        </table>
      </div>
      {rows.length > shown.length ? (
        <p className="xa-pager bx-small bx-muted">{t('nOfM', { n: shown.length, m: rows.length })}<button type="button" className="bx-btn bx-btn-ghost" onClick={() => setLimit(limit + 40)}>{t('showMore')}</button></p>
      ) : null}
      <p className="bx-small bx-muted" data-part="bxentries.side">{drafts === null ? t('loading') : !drafts.length ? `✓ ${t('noneWaiting')}` : null}</p>
    </div>
  );
}

// ------------------------------------------------------------------ H: the month view, a month-end checklist
type Ck = { k: string; w: K2; hint: K2; src: string[]; optional?: true };
const CHECKS: Ck[] = [
  { k: 'sales', w: 'ckSales', hint: 'ckSalesHint', src: ['customer_invoice'] },
  { k: 'buy', w: 'ckBuys', hint: 'ckBuysHint', src: ['supplier_invoice'] },
  { k: 'cost', w: 'ckCost', hint: 'ckCostHint', src: ['stock_move'] },
  { k: 'bank', w: 'ckBank', hint: 'ckBankHint', src: ['payment'] },
  { k: 'exp', w: 'ckExp', hint: 'ckExpHint', src: ['expense'] },
  { k: 'hand', w: 'ckHand', hint: 'ckHandHint', src: ['manual_journal'], optional: true },
];
type CkState = 'in' | 'none' | 'missing' | 'notYet' | 'todo' | 'late';
const CK_LOOK: Record<CkState, [string, 'ok' | 'off' | 'bad' | 'info' | 'warn', K2]> = {
  in: ['✓', 'ok', 'stIn'], none: ['–', 'off', 'stNone'], missing: ['!', 'bad', 'stMissing'], notYet: ['…', 'info', 'stNotYet'], todo: ['→', 'warn', 'stToDoA2'], late: ['!', 'bad', 'stLate'],
};
/** A small sortable table of entries (the lines of the checklist open to it). */
function EntryRows({ es, go }: { es: LedgerEntry[]; go: AltProps['go'] }) {
  const { t } = useA2();
  const f = useFmt();
  const { s, by, press } = useSort<'date' | 'number' | 'memo' | 'amount'>('date');
  const rows = by(es, (e, k) => (k === 'date' ? e.entryDate : k === 'number' ? e.number : k === 'memo' ? e.memo ?? '' : e.totalMinor));
  return (
    <div className="bx-tablewrap">
      <table className="bx-table xa-dense xa-inner">
        <thead><tr>
          <SortTh col="date" s={s} press={press} label={t('date')} />
          <SortTh col="number" s={s} press={press} label={t('entryNo')} text />
          <SortTh col="memo" s={s} press={press} label={t('memo')} text />
          <SortTh col="amount" s={s} press={press} label={t('amount')} num />
        </tr></thead>
        <tbody>{rows.map((e) => (
          <tr key={e.id}>
            <td className="bx-muted"><bdi>{f.date(e.entryDate)}</bdi></td>
            <td><Lnk to={toEntry(e.id)} go={go} className="xa-link">{e.number}</Lnk></td>
            <td>{e.memo ?? '—'}</td><td className="bx-num">{money(e.totalMinor)}</td>
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}
export function EntriesH({ d, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const now = ymNow();
  const [ym, setYm] = useState(now);
  const [open, setOpen] = useState<string | null>(null);
  const c = chev(ar);
  const first = d.entries.length ? d.entries.reduce((m, e) => (e.entryDate < m ? e.entryDate : m), d.entries[0]!.entryDate).slice(0, 7) : now;
  const ended = ym < now;
  const prev = addYm(ym, -1);
  const inMonth = (m: string, src: string[]) => d.entries.filter((e) => e.entryDate.startsWith(m) && src.includes(e.sourceType));
  const lines = CHECKS.map((ck) => {
    const es = inMonth(ym, ck.src);
    const before = inMonth(prev, ck.src).length;
    const st: CkState = es.length ? 'in' : ck.optional ? 'none' : ended ? 'missing' : 'notYet';
    const memos = [...new Set(es.map((e) => e.memo).filter((m): m is string => !!m))];
    const detail = es.length
      ? t('ckInWords', { n: es.length, amount: whole(sumOf(es)) })
      : before ? t('ckLastHad', { n: before, month: monthShort(prev, ar) }) : t(ck.hint);
    return { ck, es, st, detail, memos };
  });
  // VAT: from the VAT month itself (closed, approved, paid), the same state the VAT pages show.
  const v = d.vatMonths.find((x) => x.month === ym);
  const vStep = v ? vatStep(v) : null;
  const vLate = !!v && vStep !== 'paid' && vStep !== 'none' && v.ended && v.returnDueOn < new Date().toISOString().slice(0, 10);
  const vSt: CkState = !v ? 'none' : vStep === 'open' ? 'notYet' : vStep === 'paid' || vStep === 'none' ? 'in' : vLate ? 'late' : 'todo';
  const vDetail = !v ? t('ckVatNone') : vStep === 'open' ? t('afterMonthEnds') : vStep === 'paid' ? t('ckVatDone') : t(vStep === 'file' ? 'ckVatFile' : 'ckVatPay', { date: f.date(v.returnDueOn) });
  const need = [...lines.filter((x) => !x.ck.optional), { st: vSt, ck: { w: 'ckVat' as K2 } }];
  const inCount = need.filter((x) => x.st === 'in').length;
  const bad = need.filter((x) => x.st === 'missing' || x.st === 'late');
  const say = bad.length
    ? t('hSayBad', { month: monthLong(ym, ar), n: inCount, of: need.length, list: bad.map((x) => t(x.ck.w)).join(t('listSepA2')) })
    : t(ended ? 'hSayOk' : 'hSayRunning', { month: monthLong(ym, ar), n: inCount, of: need.length });
  const months: string[] = [];
  for (let m = now; m >= first && months.length < 24; m = addYm(m, -1)) months.push(m);
  return (
    <div className="bx-page xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('hTitle')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn" onClick={() => go(`/bx/acc/vat/${ym}`)}><Icon name="file" size={16} />{t('hVatBtn')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <nav className="xa2-monthnav" aria-label={t('month')} data-part="bxentries.views">
        <button type="button" className="bx-btn" disabled={ym <= first} onClick={() => { setYm(prev); setOpen(null); }}><Icon name={c.start} size={16} /><span className="bx-sr">{t('hPrev')}</span></button>
        <label className="xa-fld"><span className="bx-sr">{t('month')}</span>
          <select value={ym} onChange={(e) => { setYm(e.target.value); setOpen(null); }}>
            {months.map((m) => <option key={m} value={m}>{monthLong(m, ar)}{m === now ? ` · ${t('monthRunning')}` : ''}</option>)}
          </select>
        </label>
        <button type="button" className="bx-btn" disabled={ym >= now} onClick={() => { setYm(addYm(ym, 1)); setOpen(null); }}><Icon name={c.end} size={16} /><span className="bx-sr">{t('hNext')}</span></button>
        {ym !== now ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => { setYm(now); setOpen(null); }}>{t('thisMonth')}</button> : null}
      </nav>
      <section className={`bx-panel xa2-say${bad.length ? ' xa2-say-bad' : ''}`} data-part="bxentries.band" aria-live="polite">
        <p className="xa2-say-big">{bad.length ? <Ic name="alert" size={18} /> : null}{say}</p>
        <span className="xa2-progress" aria-hidden="true"><span style={{ inlineSize: `${(inCount / need.length) * 100}%` }} /></span>
        <p className="bx-small bx-muted">{t('hLead')}</p>
      </section>
      <ol className="xa2-ck" data-part="bxentries.table" aria-label={t('hTitle')}>
        {lines.map(({ ck, es, st, detail, memos }) => {
          const [mark, tone, word] = CK_LOOK[st];
          const isOpen = open === ck.k;
          return (
            <li key={ck.k} className={`bx-panel xa2-ck-${tone}`}>
              <button type="button" className="xa2-ck-row" aria-expanded={isOpen} disabled={!es.length} onClick={() => setOpen(isOpen ? null : ck.k)}>
                <span className="xa2-ck-mark" aria-hidden="true">{mark}</span>
                <span className="xa2-ck-body">
                  <b>{t(ck.w)}</b>
                  <span className="bx-small bx-muted">{detail}{memos.length ? ` · ${memos.join(t('listSepA2'))}` : ''}</span>
                </span>
                <span className={`bx-badge bx-badge-${tone}`}>{t(word)}</span>
                {es.length ? <Ic name={isOpen ? 'chevDown' : c.end} /> : <span />}
              </button>
              {isOpen ? <div className="xa2-ck-open"><EntryRows es={es} go={go} /></div> : null}
            </li>
          );
        })}
        <li className={`bx-panel xa2-ck-${CK_LOOK[vSt][1]}`}>
          <button type="button" className="xa2-ck-row" onClick={() => go(`/bx/acc/vat/${ym}`)}>
            <span className="xa2-ck-mark" aria-hidden="true">{CK_LOOK[vSt][0]}</span>
            <span className="xa2-ck-body"><b>{t('ckVat')}</b><span className="bx-small bx-muted">{vDetail}</span></span>
            <span className={`bx-badge bx-badge-${CK_LOOK[vSt][1]}`}>{t(CK_LOOK[vSt][2])}</span>
            <Ic name={c.end} />
          </button>
        </li>
      </ol>
      <p className="bx-small bx-muted" data-part="bxentries.side">{t('hFoot')}</p>
    </div>
  );
}

// ------------------------------------------------------------------ I: dense, grouped by journal, rows open in place
function LinesHere({ id, d }: { id: string; d: Data }) {
  const { t, ar } = useA2();
  const { e, err } = useEntry(id);
  const { s, by, press } = useSort<'no' | 'acc' | 'dr' | 'cr'>('no', true);
  if (!e) return <p className="bx-muted bx-small">{err ? t('failed', { why: err }) : t('loading')}</p>;
  const ls = by(e.lines ?? [], (l, k) => (k === 'no' ? l.lineNo : k === 'acc' ? accOf(d, l.accountId)?.code ?? l.accountId : k === 'dr' ? l.debitMinor : l.creditMinor));
  const dr = (e.lines ?? []).reduce((x, l) => x + l.debitMinor, 0);
  const cr = (e.lines ?? []).reduce((x, l) => x + l.creditMinor, 0);
  return (
    <table className="bx-table xa-dense xa-inner">
      <thead><tr>
        <SortTh col="no" s={s} press={press} label="#" num />
        <SortTh col="acc" s={s} press={press} label={t('account')} text />
        <th scope="col">{t('lineMemo')}</th>
        <SortTh col="dr" s={s} press={press} label={t('debit')} num />
        <SortTh col="cr" s={s} press={press} label={t('credit')} num />
      </tr></thead>
      <tbody>{ls.map((l) => { const a = accOf(d, l.accountId); return <tr key={l.lineNo}><td className="bx-muted bx-num">{l.lineNo}</td><td>{a ? `${a.code} · ${accName(a, ar)}` : l.accountId}</td><td>{l.memo ?? '—'}</td><td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td></tr>; })}</tbody>
      <tfoot><tr><td colSpan={3}>{dr === cr ? `✓ ${t('balancedShort')}` : `✗ ${t('notBalanced')}`}</td><td className="bx-num">{whole(dr)}</td><td className="bx-num">{whole(cr)}</td></tr></tfoot>
    </table>
  );
}
type ICol = 'date' | 'number' | 'memo' | 'source' | 'amount';
export function EntriesI({ d, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const [month, setMonth] = useState('');
  const [q, setQ] = useState('');
  const [shut, setShut] = useState<Set<JKey>>(new Set());
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [more, setMore] = useState<Set<JKey>>(new Set());
  const { s, by, press } = useSort<ICol>('date');
  const c = chev(ar);
  const months = [...new Set(d.entries.map((e) => e.entryDate.slice(0, 7)))].sort().reverse();
  const ents = d.entries.filter((e) => (!month || e.entryDate.startsWith(month)) && has(e, q));
  const key = (e: LedgerEntry, k: ICol) => (k === 'date' ? e.entryDate : k === 'number' ? e.number : k === 'memo' ? e.memo ?? '' : k === 'source' ? t(srcOf(e.sourceType)[0]) : e.totalMinor);
  const groups = JOURNALS.map((j) => ({ j, es: by(ents.filter((e) => journalOf(e.sourceType).k === j.k), key) })).filter((g) => g.es.length);
  const flip = <T,>(set: Set<T>, v: T) => { const n = new Set(set); if (n.has(v)) n.delete(v); else n.add(v); return n; };
  const CAP = 12;
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('journalEntries')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn" onClick={() => setShut(new Set())}>{t('expandAll')}</button>
          <button type="button" className="bx-btn" onClick={() => { setShut(new Set(JOURNALS.map((j) => j.k))); setOpened(new Set()); }}>{t('collapseAll')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <div className="xa-filterbar" data-part="bxentries.filters">
        <label className="xa-fld"><span>{t('month')}</span>
          <select value={month} onChange={(e) => setMonth(e.target.value)}>
            <option value="">{t('allMonths')}</option>
            {months.map((m) => <option key={m} value={m}>{monthLong(m, ar)}</option>)}
          </select>
        </label>
        <label className="xa-fld xa-fld-grow"><span>{t('searchEntries')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchHint')} /></label>
        <p className="bx-small bx-muted xa2-hint">{t('iHint')}</p>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxentries.table">
        <table className="bx-table xa-dense xa2-table xa2-grouped">
          <thead><tr>
            <th scope="col"><span className="bx-sr">{t('showLines')}</span></th>
            <SortTh col="date" s={s} press={press} label={t('date')} />
            <SortTh col="number" s={s} press={press} label={t('entryNo')} text />
            <SortTh col="memo" s={s} press={press} label={t('memo')} text />
            <SortTh col="source" s={s} press={press} label={t('source')} text />
            <SortTh col="amount" s={s} press={press} label={t('amount')} num />
          </tr></thead>
          {groups.map(({ j, es }) => {
            const isShut = shut.has(j.k);
            const list = more.has(j.k) ? es : es.slice(0, CAP);
            return (
              <tbody key={j.k}>
                <tr className="xa2-grp">
                  <th scope="rowgroup" colSpan={5}>
                    <button type="button" className="xa-treebtn" aria-expanded={!isShut} onClick={() => setShut(flip(shut, j.k))}><Ic name={isShut ? c.end : 'chevDown'} />{t(j.w)}</button>
                    <span className="bx-small bx-muted"> · {t('countLabel', { n: es.length })}</span>
                  </th>
                  <td className="bx-num"><b>{whole(sumOf(es))}</b></td>
                </tr>
                {!isShut ? list.map((e) => {
                  const isOpen = opened.has(e.id);
                  return (
                    <Fragment key={e.id}>
                      <tr>
                        <td><button type="button" className="xa-iconbtn" aria-expanded={isOpen} aria-label={`${t('showLines')}: ${e.number}`} onClick={() => setOpened(flip(opened, e.id))}><Icon name={isOpen ? 'chevDown' : c.end} size={14} /></button></td>
                        <td className="bx-muted"><bdi>{f.date(e.entryDate)}</bdi></td>
                        <td><Lnk to={toEntry(e.id)} go={go} className="xa-link">{e.number}</Lnk></td>
                        <td>{e.memo ?? '—'}</td>
                        <td className="bx-muted">{t(srcOf(e.sourceType)[0])}</td>
                        <td className="bx-num">{money(e.totalMinor)}</td>
                      </tr>
                      {isOpen ? <tr className="xa-expanded"><td /><td colSpan={5}><LinesHere id={e.id} d={d} /></td></tr> : null}
                    </Fragment>
                  );
                }) : null}
                {!isShut && es.length > CAP ? (
                  <tr><td /><td colSpan={5}><button type="button" className="xa-linkbtn bx-small" onClick={() => setMore(flip(more, j.k))}>{more.has(j.k) ? t('iFewer') : t('iAll', { n: es.length })}</button></td></tr>
                ) : null}
              </tbody>
            );
          })}
          {!groups.length ? <tbody><tr><td colSpan={6} className="bx-muted">{t('noEntries')}</td></tr></tbody> : null}
          <tfoot><tr><td colSpan={5}>{t('totalOfShown', { n: ents.length })}</td><td className="bx-num">{whole(sumOf(ents))}</td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted" data-part="bxentries.side">{t('iFoot')}</p>
    </div>
  );
}
