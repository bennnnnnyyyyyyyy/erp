import { DateInput } from '../../../components/DateInput';
import type { LedgerEntry } from '@erp/shared';
import { type MouseEvent, useState } from 'react';
import { api } from '../../../lib/api';
import { type Data, errText, PEOPLE } from '../../data';
import { Icon } from '../../icons';
import { type Go, money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { accName, accOf, Badge, blank, Head, kindOf, Missing, monthLong, sided, srcOf, today, type Tr, useA, useEntry } from './shared';

// A journal entry (bxentry), three new versions:
// D: Dynamics 365 voucher: the lines, "Find entries" (related entries) on the side, and Reverse with a date and a reason.
// E: NetSuite journal form: a header, then tabs for the lines (a memo on each line), the effect on each account, and system notes.
// F: SAP Fiori "Display journal entry": key figures on top and a switch between the table and T-accounts.

type Line = NonNullable<LedgerEntry['lines']>[number];
const trail = (t: Tr, n: string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('journal'), to: '/bx/acc/entries' }, { label: n }];
const person = (id: string | null, ar: boolean, t: Tr) => (id && PEOPLE[id] ? (ar ? PEOPLE[id]!.nameAr : PEOPLE[id]!.name) : id ? t('someone') : '—');
const toAcc = (go: Go, id: string) => (x: MouseEvent) => { x.preventDefault(); go(`/bx/acc/accounts/${id}`); };
const toEntry = (go: Go, id: string) => (x: MouseEvent) => { x.preventDefault(); go(`/bx/acc/entries/${id}`); };
function useMeta(d: Data, id: string | undefined) {
  const meta = d.entries.find((e) => e.id === id) ?? null;
  const { e, err } = useEntry(id ?? '');
  const lines: Line[] = e?.lines ?? [];
  const dr = lines.reduce((s, l) => s + l.debitMinor, 0);
  const cr = lines.reduce((s, l) => s + l.creditMinor, 0);
  return { meta, e, err, lines, dr, cr };
}
function NotFound({ go }: { go: Go }) {
  const { t } = useA();
  return <Missing go={go} back="/bx/acc/entries" backLabel={t('backToJournal')} text={t('entryMissing')} />;
}
function LinesTable({ d, go, lines, dr, cr, memo, loading }: { d: Data; go: Go; lines: Line[]; dr: number; cr: number; memo: boolean; loading: string | null }) {
  const { t, ar } = useA();
  return (
    <div className="bx-tablewrap">
      <table className="bx-table xa-dense">
        <thead><tr><th scope="col">#</th><th scope="col">{t('accountNo')}</th><th scope="col">{t('accountName')}</th>{memo ? <th scope="col">{t('lineMemo')}</th> : null}<th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
        <tbody>
          {lines.map((l) => { const a = accOf(d, l.accountId); return (
            <tr key={l.lineNo}>
              <td className="bx-muted">{l.lineNo}</td><td className="bx-muted">{a?.code ?? '—'}</td>
              <td>{a ? <a className="xa-link" href={`/bx/acc/accounts/${a.accountId}`} onClick={toAcc(go, a.accountId)}>{accName(a, ar)}</a> : l.accountId}</td>
              {memo ? <td>{l.memo ?? '—'}</td> : null}
              <td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td>
            </tr>
          ); })}
          {!lines.length ? <tr><td colSpan={memo ? 6 : 5} className="bx-muted">{loading ?? t('loading')}</td></tr> : null}
        </tbody>
        <tfoot><tr><td colSpan={memo ? 4 : 3}>{dr === cr ? `✓ ${t('balanced')}` : `✗ ${t('notBalanced')}`}</td><td className="bx-num">{money(dr)}</td><td className="bx-num">{money(cr)}</td></tr></tfoot>
      </table>
    </div>
  );
}

// ------------------------------------------------------------------ D: voucher, find entries, reverse
export function EntryD({ d, id, go, reload }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const [rev, setRev] = useState(false);
  const [date, setDate] = useState(today());
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  if (!meta) return <NotFound go={go} />;
  const [sk, tone] = srcOf(meta.sourceType);
  const manual = meta.sourceType === 'manual_journal';
  const reversedBy = d.entries.find((x) => x.reversesEntryId === meta.id);
  const reverses = meta.reversesEntryId ? d.entries.find((x) => x.id === meta.reversesEntryId) : undefined;
  const sameDay = d.entries.filter((x) => x.entryDate === meta.entryDate && x.id !== meta.id);
  const sameKind = d.entries.filter((x) => x.sourceType === meta.sourceType && x.entryDate.slice(0, 7) === meta.entryDate.slice(0, 7) && x.id !== meta.id);
  const accts = new Set(lines.map((l) => l.accountId));
  const reverse = async () => {
    setBusy(true); setMsg(null);
    try {
      await api(`/v1/accounting/journals/${meta.sourceId}/reverse`, { method: 'POST', body: JSON.stringify({ date, memo: why.trim() }) });
      setMsg({ ok: true, text: t('reversedMsg') }); setRev(false); reload();
    } catch (x) { setMsg({ ok: false, text: t('failed', { why: errText(x) }) }); } finally { setBusy(false); }
  };
  return (
    <div className="bx-page xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={<>{t('voucher')} · {meta.number}</>} title={meta.memo ?? meta.number}>
        <div className="xa-acts" data-part="bxentry.actions">
          <button type="button" className="bx-btn" aria-expanded={rev} disabled={!!reversedBy} onClick={() => setRev(!rev)}><Icon name="arrowEnd" size={16} className={ar ? undefined : 'bx-rot'} />{t('reverse')}</button>
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </div>
      </Head>
      <p className="xa-chips"><Badge tone="done">{t('posted')}</Badge><Badge tone={tone}>{t(sk)}</Badge><span className="bx-small bx-muted">{t('lockedNote')}</span></p>
      {msg ? <p className={`bx-note ${msg.ok ? 'bx-note-ok' : 'bx-note-bad'}`} role="status">{msg.ok ? '✓ ' : '✗ '}{msg.text}</p> : null}
      {reversedBy ? <p className="bx-note bx-note-info">{t('reversedBy')} <a className="xa-link" href={`/bx/acc/entries/${reversedBy.id}`} onClick={toEntry(go, reversedBy.id)}>{reversedBy.number}</a></p> : null}
      {reverses ? <p className="bx-note bx-note-info">{t('reversesOf')} <a className="xa-link" href={`/bx/acc/entries/${reverses.id}`} onClick={toEntry(go, reverses.id)}>{reverses.number}</a></p> : null}
      {rev ? (
        <section className="bx-panel xa-reverse" data-part="bxentry.next" aria-labelledby="xa-rev-h">
          <h2 className="bx-h2" id="xa-rev-h">{t('reverseTitle')}</h2>
          <p className="bx-small">{t('reverseLead')}</p>
          {manual ? (
            <>
              <div className="bx-tablewrap">
                <table className="bx-table xa-dense">
                  <caption className="bx-small bx-muted xa-caption">{t('reversePreview')}</caption>
                  <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
                  <tbody>{lines.map((l) => { const a = accOf(d, l.accountId); return <tr key={l.lineNo}><td>{a ? `${a.code} · ${accName(a, ar)}` : l.accountId}</td><td className="bx-num">{blank(l.creditMinor)}</td><td className="bx-num">{blank(l.debitMinor)}</td></tr>; })}</tbody>
                </table>
              </div>
              <div className="xa-form">
                <label className="xa-fld"><span>{t('reverseDate')}</span><DateInput value={date} onChange={(e) => setDate(e.target.value)} /></label>
                <label className="xa-fld xa-fld-grow"><span>{t('reverseWhy')}</span><input type="text" maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} placeholder={t('reverseWhyHint')} /></label>
              </div>
              <p className="xa-acts">
                <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !why.trim() || !date} onClick={() => void reverse()}>{t('reverseConfirm')}</button>
                <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setRev(false)}>{t('cancel')}</button>
              </p>
              {!why.trim() ? <p className="bx-small bx-muted">{t('reasonNeeded')}</p> : null}
            </>
          ) : <p className="bx-note bx-note-info">{t('fromDocNote')}</p>}
        </section>
      ) : null}
      <div className="xa-split">
        <div>
          <section className="bx-panel xa-block" data-part="bxentry.general">
            <h2 className="bx-h2 xa-pad">{t('general')}</h2>
            <dl className="xa-fields">
              <div><dt>{t('postingDate')}</dt><dd>{f.date(meta.entryDate)}</dd></div>
              <div><dt>{t('period')}</dt><dd>{monthLong(meta.entryDate.slice(0, 7), ar)}</dd></div>
              <div><dt>{t('source')}</dt><dd>{t(sk)}</dd></div>
              <div><dt>{t('currency')}</dt><dd>{meta.currency}</dd></div>
              <div><dt>{t('postedBy')}</dt><dd>{person(meta.postedBy, ar, t)}</dd></div>
              <div><dt>{t('approvedBy')}</dt><dd>{meta.approvedBy ? person(meta.approvedBy, ar, t) : manual ? t('directPost') : t('byDocument')}</dd></div>
            </dl>
          </section>
          <section className="bx-panel" data-part="bxentry.lines">
            <h2 className="bx-h2 xa-pad">{t('lines')}</h2>
            <LinesTable d={d} go={go} lines={lines} dr={dr} cr={cr} memo={false} loading={err ? t('failed', { why: err }) : null} />
          </section>
        </div>
        <aside className="bx-panel xa-side" data-part="bxentry.side" aria-labelledby="xa-find-h">
          <h2 className="bx-h2" id="xa-find-h">{t('findEntries')}</h2>
          <p className="bx-small bx-muted">{t('relatedLead')}</p>
          <ul className="xa-found">
            <li><span>{t('sameDay')}</span><b className="bx-num">{sameDay.length}</b></li>
            <li><span>{t('sameKindMonth', { kind: t(sk) })}</span><b className="bx-num">{sameKind.length}</b></li>
            <li><span>{t('accountsTouched')}</span><b className="bx-num">{accts.size}</b></li>
          </ul>
          {sameDay.length ? <h3 className="bx-h3">{t('sameDay')}</h3> : null}
          <ul className="xa-linklist">{sameDay.slice(0, 6).map((x) => <li key={x.id}><a className="xa-link" href={`/bx/acc/entries/${x.id}`} onClick={toEntry(go, x.id)}>{x.number}</a> <span className="bx-small bx-muted">{x.memo}</span></li>)}</ul>
          {accts.size ? <h3 className="bx-h3">{t('accountsTouched')}</h3> : null}
          <ul className="xa-linklist">{[...accts].map((aid) => { const a = accOf(d, aid); return a ? <li key={aid}><a className="xa-link" href={`/bx/acc/accounts/${aid}`} onClick={toAcc(go, aid)}>{a.code} · {accName(a, ar)}</a></li> : null; })}</ul>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ E: form with tabs
type Tab = 'lines' | 'impact' | 'notes';
export function EntryE({ d, id, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const [tab, setTab] = useState<Tab>('lines');
  if (!meta) return <NotFound go={go} />;
  const i = d.entries.findIndex((x) => x.id === meta.id);
  const newer = d.entries[i - 1];
  const older = d.entries[i + 1];
  const [sk] = srcOf(meta.sourceType);
  const manual = meta.sourceType === 'manual_journal';
  const byAcc = [...new Set(lines.map((l) => l.accountId))].map((aid) => ({ a: accOf(d, aid), aid, net: lines.filter((l) => l.accountId === aid).reduce((s, l) => s + l.debitMinor - l.creditMinor, 0) }));
  const tabs: [Tab, 'linesTab' | 'impactTab' | 'notesTab'][] = [['lines', 'linesTab'], ['impact', 'impactTab'], ['notes', 'notesTab']];
  return (
    <div className="bx-page xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={t('journalEntry')} title={meta.number}>
        <div className="xa-acts" data-part="bxentry.actions">
          <button type="button" className="bx-btn" disabled={!newer} onClick={() => newer && go(`/bx/acc/entries/${newer.id}`)}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={16} />{t('newer')}</button>
          <button type="button" className="bx-btn" disabled={!older} onClick={() => older && go(`/bx/acc/entries/${older.id}`)}>{t('older')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={16} /></button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <section className="bx-panel xa-form-head" data-part="bxentry.general">
        <h2 className="bx-sr">{t('primaryInfo')}</h2>
        <dl className="xa-fields xa-fields-4">
          <div><dt>{t('entryNo')}</dt><dd>{meta.number}</dd></div>
          <div><dt>{t('date')}</dt><dd>{f.date(meta.entryDate)}</dd></div>
          <div><dt>{t('period')}</dt><dd>{monthLong(meta.entryDate.slice(0, 7), ar)}</dd></div>
          <div><dt>{t('currency')}</dt><dd>{meta.currency}</dd></div>
          <div className="xa-span2"><dt>{t('memo')}</dt><dd>{meta.memo ?? '—'}</dd></div>
          <div><dt>{t('source')}</dt><dd>{t(sk)}</dd></div>
          <div><dt>{t('approvalStatus')}</dt><dd className="xa-wrapbadge"><Badge tone="ok">{meta.approvedBy ? t('approvedWord') : manual ? t('directPost') : t('byDocument')}</Badge></dd></div>
        </dl>
      </section>
      <div className="bx-tabs" role="tablist" aria-label={t('journalEntry')}>
        {tabs.map(([k, w]) => <button key={k} type="button" role="tab" id={`xa-tab-${k}`} aria-selected={tab === k} aria-controls={`xa-tp-${k}`} onClick={() => setTab(k)}>{t(w)}</button>)}
      </div>
      <div className="bx-panel" role="tabpanel" id={`xa-tp-${tab}`} aria-labelledby={`xa-tab-${tab}`} data-part={tab === 'lines' ? 'bxentry.lines' : 'bxentry.side'}>
        {tab === 'lines' ? <LinesTable d={d} go={go} lines={lines} dr={dr} cr={cr} memo loading={err ? t('failed', { why: err }) : null} /> : null}
        {tab === 'impact' ? (
          <div className="bx-tablewrap">
            <p className="bx-small bx-muted xa-pad">{t('impactLead')}</p>
            <table className="bx-table xa-dense">
              <thead><tr><th scope="col">{t('account')}</th><th scope="col">{t('kindCol')}</th><th scope="col" className="bx-num">{t('thisEntry')}</th><th scope="col" className="bx-num">{t('balanceToday')}</th></tr></thead>
              <tbody>{byAcc.map(({ a, aid, net }) => (
                <tr key={aid}>
                  <td>{a ? <a className="xa-link" href={`/bx/acc/accounts/${aid}`} onClick={toAcc(go, aid)}>{a.code} · {accName(a, ar)}</a> : aid}</td>
                  <td>{a ? t(kindOf(a.kind)[0]) : '—'}</td>
                  <td className="bx-num">{sided(net, t)}</td>
                  <td className="bx-num">{a ? sided(a.closingMinor, t) : '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : null}
        {tab === 'notes' ? (
          <ol className="xa-notes">
            <li><b>{t('noteCreated')}</b><span>{f.date(meta.createdAt)} · {person(meta.postedBy, ar, t)}</span></li>
            <li><b>{t('notePosted')}</b><span>{f.date(meta.entryDate)} · {t(sk)}</span></li>
            <li><b>{t('noteApproval')}</b><span>{meta.approvedBy ? person(meta.approvedBy, ar, t) : manual ? t('directPost') : t('byDocument')}</span></li>
            {meta.reversesEntryId ? <li><b>{t('reversesOf')}</b><span>{d.entries.find((x) => x.id === meta.reversesEntryId)?.number ?? '—'}</span></li> : null}
            <li><b>{t('noteLocked')}</b><span>{t('lockedNote')}</span></li>
          </ol>
        ) : null}
      </div>
      <dl className="xa-totals" data-part="bxentry.totals">
        <div><dt>{t('totalDebit')}</dt><dd className="bx-num">{money(dr)}</dd></div>
        <div><dt>{t('totalCredit')}</dt><dd className="bx-num">{money(cr)}</dd></div>
        <div><dt>{t('difference')}</dt><dd className="bx-num">{dr === cr ? `✓ ${whole(0)}` : `✗ ${money(dr - cr)}`}</dd></div>
      </dl>
    </div>
  );
}

// ------------------------------------------------------------------ F: key figures, table or T-accounts
export function EntryF({ d, id, go }: AltProps) {
  const { t, ar } = useA();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const [view, setView] = useState<'t' | 'table'>('t');
  if (!meta) return <NotFound go={go} />;
  const [sk, tone] = srcOf(meta.sourceType);
  const accts = [...new Set(lines.map((l) => l.accountId))];
  const sameDay = d.entries.filter((x) => x.entryDate === meta.entryDate && x.id !== meta.id);
  const i = d.entries.findIndex((x) => x.id === meta.id);
  return (
    <div className="bx-page xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={<>{t('journalEntry')} · {f.date(meta.entryDate)}</>} title={<>{meta.number} <span className="xa-title-sub">{meta.memo}</span></>}>
        <div className="xa-acts" data-part="bxentry.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/entries')}>{t('backToJournal')}</button>
          <button type="button" className="bx-btn" disabled={i <= 0} onClick={() => i > 0 && go(`/bx/acc/entries/${d.entries[i - 1]!.id}`)}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={16} /><span className="bx-sr">{t('newer')}</span></button>
          <button type="button" className="bx-btn" disabled={i >= d.entries.length - 1} onClick={() => i < d.entries.length - 1 && go(`/bx/acc/entries/${d.entries[i + 1]!.id}`)}><Icon name={ar ? 'chevStart' : 'chevEnd'} size={16} /><span className="bx-sr">{t('older')}</span></button>
        </div>
      </Head>
      <div className="xa-kpis" data-part="bxentry.totals">
        <div><span>{t('amount')}</span><b className="bx-num">{money(meta.totalMinor)}</b></div>
        <div><span>{t('lines')}</span><b>{lines.length || '…'}</b></div>
        <div><span>{t('accountsTouched')}</span><b>{accts.length || '…'}</b></div>
        <div><span>{t('check')}</span><b className={dr === cr ? 'bx-good' : 'xa-bad'}>{dr === cr ? `✓ ${t('balancedShort')}` : `✗ ${t('notBalanced')}`}</b></div>
        <div><span>{t('source')}</span><b><Badge tone={tone}>{t(sk)}</Badge></b></div>
      </div>
      <div className="xa-row-between" data-part="bxentry.general">
        <h2 className="bx-h2">{t('lines')}</h2>
        <div className="bx-seg" role="group" aria-label={t('viewAs')}>
          <button type="button" aria-pressed={view === 't'} onClick={() => setView('t')}>{t('tAccounts')}</button>
          <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t('tableView')}</button>
        </div>
      </div>
      <section data-part="bxentry.lines">
        {view === 'table' ? <div className="bx-panel"><LinesTable d={d} go={go} lines={lines} dr={dr} cr={cr} memo loading={err ? t('failed', { why: err }) : null} /></div> : (
          <div className="xa-tgrid">
            {!lines.length ? <p className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</p> : null}
            {accts.map((aid) => {
              const a = accOf(d, aid);
              const ls = lines.filter((l) => l.accountId === aid);
              const net = ls.reduce((s, l) => s + l.debitMinor - l.creditMinor, 0);
              return (
                <article key={aid} className="xa-t">
                  <header>
                    <a className="xa-link" href={`/bx/acc/accounts/${aid}`} onClick={toAcc(go, aid)}><b>{a?.code}</b> {accName(a, ar)}</a>
                    {a ? <Badge tone={kindOf(a.kind)[1]}>{t(kindOf(a.kind)[0])}</Badge> : null}
                  </header>
                  <div className="xa-t-body">
                    <div><small>{t('debit')}</small>{ls.filter((l) => l.debitMinor).map((l) => <span key={l.lineNo} className="bx-num">{whole(l.debitMinor)}</span>)}</div>
                    <div><small>{t('credit')}</small>{ls.filter((l) => l.creditMinor).map((l) => <span key={l.lineNo} className="bx-num">{whole(l.creditMinor)}</span>)}</div>
                  </div>
                  <footer className="bx-small">{t('effect')}: <b>{sided(net, t)}</b></footer>
                </article>
              );
            })}
          </div>
        )}
      </section>
      <section className="xa-block" data-part="bxentry.side" aria-labelledby="xa-rel-h">
        <h2 className="bx-h2" id="xa-rel-h">{t('relatedItems')}</h2>
        <p className="bx-small bx-muted">{t('sameDay')}: {sameDay.length ? null : t('none')}</p>
        <p className="xa-chips">{sameDay.map((x) => <a key={x.id} className="bx-chip" href={`/bx/acc/entries/${x.id}`} onClick={toEntry(go, x.id)}>{x.number} · {x.memo}</a>)}</p>
      </section>
    </div>
  );
}
