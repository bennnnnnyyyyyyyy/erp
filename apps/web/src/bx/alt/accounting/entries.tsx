import type { LedgerEntry, ManualJournal } from '@erp/shared';
import { useState } from 'react';
import { api } from '../../../lib/api';
import { errText, PEOPLE } from '../../data';
import { Icon } from '../../icons';
import { MoreNote } from '../../ui';
import { Spark } from '../../kit/viz';
import { money, useFmt, whole } from '../../Shell';
import { type AltProps, Fold } from '../kit';
import { accName, accOf, Badge, blank, Head, leafs, monthLong, sided, srcOf, SRC, type Tr, useA, useDrafts, useEntries, useEntry } from './shared';

// Journal entries (bxentries), three new versions:
// D: Business Central "General ledger entries": one row per posted line, a filter pane and "Find entries".
// E: NetSuite: journals waiting for approval first, then the posted register by month, with a memo on each line.
// F: Odoo: one card per journal (sales, purchases, bank...), the card filters the list below.

const trail = (t: Tr) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('journal') }];
const monthsOf = (es: LedgerEntry[]) => [...new Set(es.map((e) => e.entryDate.slice(0, 7)))].sort().reverse();
const has = (e: LedgerEntry, q: string) => !q || `${e.number} ${e.memo ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());

// ------------------------------------------------------------------ D: G/L entries, one row per line
export function EntriesD({ d, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const [acct, setAcct] = useState('');
  const [src, setSrc] = useState('');
  const [month, setMonth] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(30);
  const [find, setFind] = useState(false);
  const [fq, setFq] = useState('');
  const ents = d.entries.filter((e) => (!src || e.sourceType === src) && (!month || e.entryDate.startsWith(month)) && has(e, q));
  const shown = ents.slice(0, limit);
  const { got, loading, err } = useEntries(shown.map((e) => e.id));
  const rows = shown.flatMap((e) => (got.get(e.id)?.lines ?? []).filter((l) => !acct || l.accountId === acct).map((l) => ({ e, l })));
  const dr = rows.reduce((s, r) => s + r.l.debitMinor, 0);
  const cr = rows.reduce((s, r) => s + r.l.creditMinor, 0);
  const fl = fq.trim().toLowerCase();
  const foundEntries = fl ? d.entries.filter((e) => has(e, fl)).length : 0;
  const foundAccts = fl ? leafs(d).filter((r) => `${r.code} ${r.name} ${r.nameAr ?? ''}`.toLowerCase().includes(fl)).slice(0, 5) : [];
  const clear = () => { setAcct(''); setSrc(''); setMonth(''); setQ(''); };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('glEntries')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn" aria-expanded={find} onClick={() => setFind(!find)}><Icon name="search" size={16} />{t('findEntries')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <p className="bx-muted xa-lead">{t('glLead')}</p>
      <div className={find ? 'xa-split' : 'xa-split xa-split-one'}>
        <div>
          <div className="xa-filterbar" data-part="bxentries.filters">
            <label className="xa-fld"><span>{t('account')}</span>
              <select value={acct} onChange={(e) => setAcct(e.target.value)}>
                <option value="">{t('allAccounts')}</option>
                {leafs(d).map((r) => <option key={r.accountId} value={r.accountId}>{r.code} · {accName(r, ar)}</option>)}
              </select>
            </label>
            <label className="xa-fld"><span>{t('source')}</span>
              <select value={src} onChange={(e) => setSrc(e.target.value)}>
                <option value="">{t('allSources')}</option>
                {Object.keys(SRC).map((s) => <option key={s} value={s}>{t(srcOf(s)[0])}</option>)}
              </select>
            </label>
            <label className="xa-fld"><span>{t('month')}</span>
              <select value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="">{t('allMonths')}</option>
                {monthsOf(d.entries).map((m) => <option key={m} value={m}>{monthLong(m, ar)}</option>)}
              </select>
            </label>
            <label className="xa-fld xa-fld-grow"><span>{t('searchEntries')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchHint')} /></label>
            {acct || src || month || q ? <button type="button" className="bx-btn bx-btn-ghost" onClick={clear}><Icon name="x" size={14} />{t('clearFilters')}</button> : null}
          </div>
          <div className="bx-panel bx-tablewrap" data-part="bxentries.table">
            <table className="bx-table xa-dense">
              <thead><tr>
                <th scope="col">{t('postingDate')}</th><th scope="col">{t('entryNo')}</th><th scope="col">{t('source')}</th><th scope="col">{t('accountNo')}</th>
                <th scope="col">{t('accountName')}</th><th scope="col">{t('description')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th>
              </tr></thead>
              <tbody>
                {rows.map(({ e, l }) => { const a = accOf(d, l.accountId); const [sk, tone] = srcOf(e.sourceType); return (
                  <tr key={`${e.id}-${l.lineNo}`}>
                    <td className="bx-muted">{f.date(e.entryDate)}</td>
                    <td><a href={`/bx/acc/entries/${e.id}`} className="xa-link" onClick={(x) => { x.preventDefault(); go(`/bx/acc/entries/${e.id}`); }}>{e.number}</a></td>
                    <td><Badge tone={tone}>{t(sk)}</Badge></td>
                    <td className="bx-muted">{a?.code ?? '—'}</td>
                    <td>{a ? <a href={`/bx/acc/accounts/${a.accountId}`} className="xa-link" onClick={(x) => { x.preventDefault(); go(`/bx/acc/accounts/${a.accountId}`); }}>{accName(a, ar)}</a> : l.accountId}</td>
                    <td>{l.memo ?? e.memo ?? '—'}</td>
                    <td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td>
                  </tr>
                ); })}
                {!rows.length ? <tr><td colSpan={8} className="bx-muted">{err ? t('failed', { why: err }) : loading ? t('loading') : t('noLines')}</td></tr> : null}
              </tbody>
              <tfoot><tr>
                <td colSpan={6}>{acct ? `${t('netChange')}: ${sided(dr - cr, t)}` : dr === cr ? `✓ ${t('balanced')}` : `✗ ${t('notBalanced')}`}</td>
                <td className="bx-num">{whole(dr)}</td><td className="bx-num">{whole(cr)}</td>
              </tr></tfoot>
            </table>
          </div>
          <p className="xa-pager bx-small bx-muted">
            {t('showingEntries', { n: shown.length, of: ents.length })}
            {ents.length > shown.length ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setLimit(limit + 30)}>{t('showMore')}</button> : null}
          </p>
        </div>
        {find ? (
          <aside className="bx-panel xa-side" data-part="bxentries.side" aria-label={t('findEntries')}>
            <h2 className="bx-h2">{t('findEntries')}</h2>
            <p className="bx-small bx-muted">{t('findLead')}</p>
            <label className="xa-fld"><span>{t('findWhat')}</span><input type="search" value={fq} onChange={(e) => setFq(e.target.value)} placeholder={t('findHint')} /></label>
            {fl ? (
              <ul className="xa-found">
                <li><button type="button" className="xa-linkbtn" disabled={!foundEntries} onClick={() => { clear(); setQ(fq); }}>{t('journalEntries')}</button><b className="bx-num">{foundEntries}</b></li>
                {foundAccts.map((a) => <li key={a.accountId}><button type="button" className="xa-linkbtn" onClick={() => { clear(); setAcct(a.accountId); }}>{t('linesOn', { acc: `${a.code} ${accName(a, ar)}` })}</button><span className="bx-num bx-muted">{whole(a.debitMinor + a.creditMinor)}</span></li>)}
                {!foundEntries && !foundAccts.length ? <li className="bx-muted">{t('nothingFound')}</li> : null}
              </ul>
            ) : null}
          </aside>
        ) : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ E: approvals first, then the register by month
function LinesInline({ id, d }: { id: string; d: AltProps['d'] }) {
  const { t, ar } = useA();
  const { e, err } = useEntry(id);
  if (!e) return <p className="bx-muted bx-small">{err ? t('failed', { why: err }) : t('loading')}</p>;
  return (
    <table className="bx-table xa-dense xa-inner">
      <thead><tr><th scope="col">#</th><th scope="col">{t('account')}</th><th scope="col">{t('lineMemo')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
      <tbody>{(e.lines ?? []).map((l) => { const a = accOf(d, l.accountId); return <tr key={l.lineNo}><td className="bx-muted">{l.lineNo}</td><td>{a ? `${a.code} · ${accName(a, ar)}` : l.accountId}</td><td>{l.memo ?? e.memo ?? '—'}</td><td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td></tr>; })}</tbody>
    </table>
  );
}
export function EntriesE({ d, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const [tick, setTick] = useState(0);
  const drafts = useDrafts(tick);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [by, setBy] = useState<'all' | 'hand' | 'docs'>('all');
  const [open, setOpen] = useState<string | null>(null);
  const decide = async (j: ManualJournal, a: 'approve' | 'reject') => {
    setBusy(j.id); setMsg(null);
    try {
      await api(`/v1/accounting/journals/${j.id}/${a}`, { method: 'POST', body: JSON.stringify({ comment: '' }) });
      setMsg({ ok: true, text: t(a === 'approve' ? 'approvedMsg' : 'rejectedMsg', { n: j.number }) });
      setTick((n) => n + 1); reload();
    } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(null); }
  };
  const ents = d.entries.filter((e) => by === 'all' || (by === 'hand') === (e.sourceType === 'manual_journal'));
  const months = monthsOf(ents);
  const thisM = new Date().toISOString().slice(0, 7);
  const nowE = d.entries.filter((e) => e.entryDate.startsWith(thisM));
  return (
    <div className="bx-page xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('journalEntries')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <div className="xa-stats" data-part="bxentries.band">
        <div><span>{t('waitingApproval')}</span><b>{drafts ? drafts.length : '…'}</b></div>
        <div><span>{t('postedThisMonth')}</span><b>{nowE.length}</b></div>
        <div><span>{t('totalThisMonth')}</span><b>{whole(nowE.reduce((s, e) => s + e.totalMinor, 0))}</b></div>
        <div><span>{t('byHandThisMonth')}</span><b>{nowE.filter((e) => e.sourceType === 'manual_journal').length}</b></div>
      </div>
      {msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null}
      <section className="xa-block" data-part="bxentries.side" aria-labelledby="xa-wait">
        <h2 className="bx-h2" id="xa-wait">{t('waitingApproval')}</h2>
        {!drafts ? <p className="bx-muted">{t('loading')}</p> : !drafts.length ? <p className="bx-muted">✓ {t('noneWaiting')}</p> : (
          <ul className="xa-approvals">
            {drafts.map((j) => (
              <li key={j.id} className="bx-panel">
                <div className="xa-approval-main">
                  <p className="bx-kicker">{j.number} · {f.date(j.entryDate)}</p>
                  <p className="xa-approval-memo">{j.memo}</p>
                  <p className="bx-small bx-muted">{t('writtenBy', { who: PEOPLE[j.createdBy] ? (ar ? PEOPLE[j.createdBy]!.nameAr : PEOPLE[j.createdBy]!.name) : t('someone') })} · {(j.lines ?? []).length} {t('linesWord')}</p>
                </div>
                <b className="bx-num xa-approval-amt">{money(j.totalMinor)}</b>
                <div className="xa-approval-acts">
                  <button type="button" className="bx-btn bx-btn-yes" disabled={busy === j.id} onClick={() => void decide(j, 'approve')}><Icon name="check" size={16} />{t('approve')}</button>
                  <button type="button" className="bx-btn bx-btn-no" disabled={busy === j.id} onClick={() => void decide(j, 'reject')}><Icon name="x" size={16} />{t('reject')}</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="bx-small bx-muted">{t('approvalRule')}</p>
      </section>
      <div className="xa-row-between">
        <h2 className="bx-h2">{t('postedRegister')}</h2>
        <div className="bx-seg" role="group" aria-label={t('show')} data-part="bxentries.filters">
          {(['all', 'hand', 'docs'] as const).map((k) => <button key={k} type="button" aria-pressed={by === k} onClick={() => setBy(k)}>{t(k === 'all' ? 'all' : k === 'hand' ? 'byHand' : 'fromDocs')}</button>)}
        </div>
      </div>
      <div className="bx-panel" data-part="bxentries.table">
        {months.map((m, i) => {
          const es = ents.filter((e) => e.entryDate.startsWith(m));
          return (
            <Fold key={`${by}${m}`} open={i === 0} className="bx-fasttab" title={<><span>{monthLong(m, ar)}</span><span className="bx-muted">{t('nEntries', { n: es.length })} · {whole(es.reduce((s, e) => s + e.totalMinor, 0))}</span></>}>
              <div className="bx-fasttab-body bx-tablewrap">
                <table className="bx-table xa-dense">
                  <thead><tr><th scope="col"><span className="bx-sr">{t('lines')}</span></th><th scope="col">{t('date')}</th><th scope="col">{t('entryNo')}</th><th scope="col">{t('memo')}</th><th scope="col">{t('source')}</th><th scope="col" className="bx-num">{t('amount')}</th></tr></thead>
                  <tbody>
                    {es.map((e) => { const [sk, tone] = srcOf(e.sourceType); const isOpen = open === e.id; return [
                      <tr key={e.id}>
                        <td><button type="button" className="xa-iconbtn" aria-expanded={isOpen} aria-label={t('showLines')} onClick={() => setOpen(isOpen ? null : e.id)}><Icon name={isOpen ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} /></button></td>
                        <td className="bx-muted">{f.short(e.entryDate)}</td>
                        <td><a href={`/bx/acc/entries/${e.id}`} className="xa-link" onClick={(x) => { x.preventDefault(); go(`/bx/acc/entries/${e.id}`); }}>{e.number}</a></td>
                        <td>{e.memo ?? '—'}</td><td><Badge tone={tone}>{t(sk)}</Badge></td><td className="bx-num">{money(e.totalMinor)}</td>
                      </tr>,
                      isOpen ? <tr key={`${e.id}-l`} className="xa-expanded"><td /><td colSpan={5}><LinesInline id={e.id} d={d} /></td></tr> : null,
                    ]; })}
                  </tbody>
                </table>
              </div>
            </Fold>
          );
        })}
        {!months.length ? <p className="bx-pad bx-muted">{t('noEntries')}</p> : null}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ F: journals as cards
const JOURNALS: { k: string; w: 'jSales' | 'jPurchases' | 'jBank' | 'jStock' | 'jExpenses' | 'jMisc'; src: string[] }[] = [
  { k: 'sales', w: 'jSales', src: ['customer_invoice'] }, { k: 'buy', w: 'jPurchases', src: ['supplier_invoice'] }, { k: 'bank', w: 'jBank', src: ['payment'] },
  { k: 'stock', w: 'jStock', src: ['stock_move'] }, { k: 'exp', w: 'jExpenses', src: ['expense'] }, { k: 'misc', w: 'jMisc', src: ['manual_journal', 'vat_close'] },
];
type SortK = 'date' | 'number' | 'amount';
export function EntriesF({ d, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const [jk, setJk] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ k: SortK; up: boolean }>({ k: 'date', up: false });
  const last6 = Array.from({ length: 6 }, (_, i) => { const x = new Date(); x.setDate(1); x.setMonth(x.getMonth() - (5 - i)); return x.toISOString().slice(0, 7); });
  const thisM = last6[5]!;
  const j = JOURNALS.find((x) => x.k === jk);
  const rows = d.entries.filter((e) => (!j || j.src.includes(e.sourceType)) && has(e, q)).sort((a, b) => {
    const v = sort.k === 'date' ? a.entryDate.localeCompare(b.entryDate) : sort.k === 'number' ? a.number.localeCompare(b.number) : a.totalMinor - b.totalMinor;
    return sort.up ? v : -v;
  });
  const th = (k: SortK, label: string, num = false) => (
    <th scope="col" className={num ? 'bx-num' : undefined} aria-sort={sort.k === k ? (sort.up ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="xa-sortbtn" onClick={() => setSort({ k, up: sort.k === k ? !sort.up : k !== 'date' })}>{label}{sort.k === k ? (sort.up ? ' ↑' : ' ↓') : ''}</button>
    </th>
  );
  return (
    <div className="bx-page xa-page">
      <Head part="bxentries.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('journalsTitle')}>
        <div className="xa-acts" data-part="bxentries.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/accounts')}><Icon name="book" size={16} />{t('trialBalance')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <div className="xa-jcards" data-part="bxentries.views">
        {JOURNALS.map((x) => {
          const es = d.entries.filter((e) => x.src.includes(e.sourceType));
          const per = last6.map((m) => es.filter((e) => e.entryDate.startsWith(m)).reduce((s, e) => s + e.totalMinor, 0));
          return (
            <button key={x.k} type="button" className="xa-jcard" aria-pressed={jk === x.k} onClick={() => setJk(jk === x.k ? null : x.k)}>
              <span className="xa-jcard-top"><b>{t(x.w)}</b>{jk === x.k ? <Icon name="check" size={16} /> : null}</span>
              <span className="bx-small bx-muted">{t('nEntries', { n: es.length })}</span>
              <span className="xa-jcard-fig"><small>{t('thisMonth')}</small><b className="bx-num">{whole(per[5] ?? 0)}</b></span>
              <Spark values={per} />
              <span className="bx-small bx-muted">{monthLong(last6[0]!, ar)} – {monthLong(thisM, ar)}</span>
            </button>
          );
        })}
      </div>
      <div className="xa-row-between" data-part="bxentries.filters">
        <h2 className="bx-h2">{j ? t(j.w) : t('allJournals')} <span className="bx-muted bx-small">({rows.length})</span> <MoreNote d={d} /></h2>
        <div className="xa-acts">
          {j ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setJk(null)}><Icon name="x" size={14} />{t('allJournals')}</button> : null}
          <input className="xa-input" type="search" aria-label={t('searchEntries')} placeholder={t('searchHint')} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxentries.table">
        <table className="bx-table bx-table-rows xa-dense">
          <thead><tr>{th('date', t('date'))}{th('number', t('entryNo'))}<th scope="col">{t('memo')}</th><th scope="col">{t('journalCol')}</th>{th('amount', t('amount'), true)}</tr></thead>
          <tbody>
            {rows.slice(0, 60).map((e) => { const jj = JOURNALS.find((x) => x.src.includes(e.sourceType)); return (
              <tr key={e.id} onClick={() => go(`/bx/acc/entries/${e.id}`)}>
                <td className="bx-muted">{f.date(e.entryDate)}</td>
                <td><a href={`/bx/acc/entries/${e.id}`} onClick={(x) => { x.preventDefault(); x.stopPropagation(); go(`/bx/acc/entries/${e.id}`); }}>{e.number}</a></td>
                <td>{e.memo ?? '—'}</td><td>{jj ? t(jj.w) : '—'}</td><td className="bx-num">{money(e.totalMinor)}</td>
              </tr>
            ); })}
            {!rows.length ? <tr><td colSpan={5} className="bx-muted">{t('noEntries')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={4}>{rows.length > 60 ? t('first60', { n: rows.length }) : t('total')}</td><td className="bx-num">{whole(rows.reduce((s, e) => s + e.totalMinor, 0))}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}
