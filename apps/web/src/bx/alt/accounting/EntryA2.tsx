import type { AuditEntry, LedgerEntry } from '@erp/shared';
import { useEffect, useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { api } from '../../../lib/api';
import { type Data, errText } from '../../data';
import { Icon } from '../../icons';
import { type Go, money, useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { chev, Lnk, SortTh, useSort } from '../sales/shared';
import { byHand, Ic, journalOf, type K2, natural, person, SampleNote, srcPage, type T2, useA2 } from './a2shared';
import { accName, accOf, Badge, blank, Head, kindOf, Missing, monthLong, srcOf, today, useAccountLines, useEntry } from './shared';

// A journal entry (bxentry), round 2 (3 Dec 2026, from Ben's pick E and the critique):
// G: E fixed. The source is a link to its documents; each line shows the account's balance before and after this entry; the side
//    holds the facts, the check and the entries of the same day (no empty half page).
// H: plain words first ("EGP 45,000 left the bank for Salaries"), then the lines, then T-accounts.
// I: the trail: made, approved, posted, every audit-log row for it (append-only), and Reverse (a sample here: it saves nothing).

type Line = NonNullable<LedgerEntry['lines']>[number];
const trail = (t: T2, n: string) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('journal'), to: '/bx/acc/entries' }, { label: n }];
function useMeta(d: Data, id: string | undefined) {
  const meta = d.entries.find((e) => e.id === id) ?? null;
  const { e, err } = useEntry(id ?? '');
  const lines: Line[] = e?.lines ?? [];
  const dr = lines.reduce((s, l) => s + l.debitMinor, 0);
  const cr = lines.reduce((s, l) => s + l.creditMinor, 0);
  return { meta, err, lines, dr, cr };
}
function NotFound({ go }: { go: Go }) {
  const { t } = useA2();
  return <Missing go={go} back="/bx/acc/entries" backLabel={t('backToJournal')} text={t('entryMissing')} />;
}
/** Approval in words: who approved it, or why no one had to. */
const approvalWords = (meta: LedgerEntry, ar: boolean, t: T2) => (meta.approvedBy ? t('approvedByWho', { who: person(meta.approvedBy, ar, t('someone')) }) : byHand(meta) ? t('directPost') : t('byDocument'));
/** Newer / Older buttons (the list is newest first). */
function NewerOlder({ d, meta, go }: { d: Data; meta: LedgerEntry; go: Go }) {
  const { t, ar } = useA2();
  const c = chev(ar);
  const i = d.entries.findIndex((x) => x.id === meta.id);
  const newer = d.entries[i - 1];
  const older = d.entries[i + 1];
  return (
    <>
      <button type="button" className="bx-btn" disabled={!newer} onClick={() => newer && go(`/bx/acc/entries/${newer.id}`)}><Icon name={c.start} size={16} />{t('newer')}</button>
      <button type="button" className="bx-btn" disabled={!older} onClick={() => older && go(`/bx/acc/entries/${older.id}`)}>{t('older')}<Icon name={c.end} size={16} /></button>
    </>
  );
}
/** The link to the documents that made this entry. */
function SourceLink({ meta, go }: { meta: LedgerEntry; go: Go }) {
  const { t } = useA2();
  const [to, w] = srcPage(meta.sourceType);
  return <Lnk to={to} go={go} className="xa-link">{t(srcOf(meta.sourceType)[0])} <span className="xa2-arrow">· {t(w)}</span></Lnk>;
}

// ------------------------------------------------------------------ G: E fixed
/** The account's balance just before and just after this entry, from its running balance (its normal side, so normal reads positive). */
function useBeforeAfter(aid: string, entryId: string, net: number) {
  const { rows } = useAccountLines(aid);
  if (!rows) return null;
  const mine = rows.filter((r) => r.entryId === entryId);
  const after = mine.length ? mine[mine.length - 1]!.balanceMinor : null;
  return after === null ? null : { before: after - net, after };
}
function EffectCells({ d, aid, entryId, net, first, firstNo }: { d: Data; aid: string; entryId: string; net: number; first: boolean; firstNo: number }) {
  const { t } = useA2();
  const ba = useBeforeAfter(aid, entryId, net);
  const a = accOf(d, aid);
  if (!first) return <><td className="bx-num bx-muted" colSpan={2}>{t('gSameAcc', { n: firstNo })}</td></>;
  if (!ba || !a) return <><td className="bx-num bx-muted">…</td><td className="bx-num bx-muted">…</td></>;
  const nat = (m: number) => natural({ kind: a.kind, closingMinor: m });
  const up = nat(ba.after) > nat(ba.before);
  return (
    <>
      <td className="bx-num bx-muted">{whole(nat(ba.before))}</td>
      <td className="bx-num"><b>{whole(nat(ba.after))}</b><div className="bx-small bx-muted">{t(up ? 'wentUp' : 'wentDown', { amount: whole(Math.abs(nat(ba.after) - nat(ba.before))) })}</div></td>
    </>
  );
}
type LCol = 'no' | 'acc' | 'dr' | 'cr';
export function EntryG({ d, id, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const { s, by, press } = useSort<LCol>('no', true);
  if (!meta) return <NotFound go={go} />;
  const [, tone] = srcOf(meta.sourceType);
  const netOf = (aid: string) => lines.filter((l) => l.accountId === aid).reduce((x, l) => x + l.debitMinor - l.creditMinor, 0);
  const firstLine = new Map<string, number>();
  for (const l of lines) if (!firstLine.has(l.accountId)) firstLine.set(l.accountId, l.lineNo);
  const rows = by(lines, (l, k) => (k === 'no' ? l.lineNo : k === 'acc' ? accOf(d, l.accountId)?.code ?? l.accountId : k === 'dr' ? l.debitMinor : l.creditMinor));
  const sameDay = d.entries.filter((x) => x.entryDate === meta.entryDate && x.id !== meta.id);
  const reversedBy = d.entries.find((x) => x.reversesEntryId === meta.id);
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={<>{t('journalEntry')} · <bdi>{f.date(meta.entryDate)}</bdi></>} title={<>{meta.number} <span className="xa-title-sub">{meta.memo}</span></>}>
        <div className="xa-acts" data-part="bxentry.actions">
          <NewerOlder d={d} meta={meta} go={go} />
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newJournal')}><Icon name="plus" size={16} />{t('newJournal')}</button>
        </div>
      </Head>
      <div className="xa-split xa2-split">
        <div>
          <section className="bx-panel" data-part="bxentry.lines" aria-labelledby="xa2-g-lines">
            <div className="xa-row-between xa-pad">
              <h2 className="bx-h2" id="xa2-g-lines">{t('gLinesTitle')}</h2>
              <span className={dr === cr ? 'xa2-ok' : 'xa-bad'}>{dr === cr ? `✓ ${t('balanced')}` : `✗ ${t('notBalanced')}`}</span>
            </div>
            <div className="bx-tablewrap">
              <table className="bx-table xa-dense">
                <thead><tr>
                  <SortTh col="no" s={s} press={press} label="#" num />
                  <SortTh col="acc" s={s} press={press} label={t('account')} text />
                  <SortTh col="dr" s={s} press={press} label={t('debit')} num />
                  <SortTh col="cr" s={s} press={press} label={t('credit')} num />
                  <th scope="col" className="bx-num" title={t('beforeFull')}>{t('beforeCol')}</th>
                  <th scope="col" className="bx-num" title={t('afterFull')}>{t('afterCol')}</th>
                </tr></thead>
                <tbody>
                  {rows.map((l) => { const a = accOf(d, l.accountId); return (
                    <tr key={l.lineNo}>
                      <td className="bx-muted bx-num">{l.lineNo}</td>
                      <td>{a ? <Lnk to={`/bx/acc/accounts/${a.accountId}`} go={go} className="xa-link">{a.code} · {accName(a, ar)}</Lnk> : l.accountId}{l.memo ? <div className="bx-small bx-muted">{l.memo}</div> : null}</td>
                      <td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td>
                      <EffectCells d={d} aid={l.accountId} entryId={meta.id} net={netOf(l.accountId)} first={firstLine.get(l.accountId) === l.lineNo} firstNo={firstLine.get(l.accountId) ?? l.lineNo} />
                    </tr>
                  ); })}
                  {!lines.length ? <tr><td colSpan={6} className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</td></tr> : null}
                </tbody>
                <tfoot><tr><td colSpan={2}>{t('total')}</td><td className="bx-num">{money(dr)}</td><td className="bx-num">{money(cr)}</td><td colSpan={2} /></tr></tfoot>
              </table>
            </div>
            <p className="bx-small bx-muted xa-pad">{t('gEffectLead')}</p>
          </section>
          <section className="xa-block" data-part="bxentry.next" aria-labelledby="xa2-g-day">
            <h2 className="bx-h3" id="xa2-g-day">{t('sameDay')}: {sameDay.length}</h2>
            {sameDay.length ? (
              <ul className="xa2-daylist">{sameDay.slice(0, 8).map((x) => (
                <li key={x.id}><Lnk to={`/bx/acc/entries/${x.id}`} go={go} className="xa-link">{x.number}</Lnk><span>{x.memo ?? '—'}</span><span className="bx-muted">{t(journalOf(x.sourceType).w)}</span><b className="bx-num">{whole(x.totalMinor)}</b></li>
              ))}</ul>
            ) : <p className="bx-small bx-muted">{t('none')}</p>}
          </section>
        </div>
        <aside className="bx-panel xa-side" data-part="bxentry.general" aria-labelledby="xa2-g-facts">
          <h2 className="bx-h2" id="xa2-g-facts">{t('primaryInfo')}</h2>
          <dl className="xa2-facts">
            <div><dt>{t('date')}</dt><dd><bdi>{f.date(meta.entryDate)}</bdi></dd></div>
            <div><dt>{t('period')}</dt><dd>{monthLong(meta.entryDate.slice(0, 7), ar)}</dd></div>
            <div><dt>{t('source')}</dt><dd><SourceLink meta={meta} go={go} /></dd></div>
            <div><dt>{t('journalCol')}</dt><dd><Badge tone={tone}>{t(journalOf(meta.sourceType).w)}</Badge></dd></div>
            <div><dt>{t('approvalStatus')}</dt><dd>{approvalWords(meta, ar, t)}</dd></div>
            <div><dt>{t('postedBy')}</dt><dd>{person(meta.postedBy, ar, t('someone'))}</dd></div>
            <div><dt>{t('currency')}</dt><dd>{meta.currency}</dd></div>
          </dl>
          <p className="bx-small bx-muted">{t('lockedNote')}</p>
          {reversedBy ? <p className="bx-note bx-note-info">{t('reversedBy')} <Lnk to={`/bx/acc/entries/${reversedBy.id}`} go={go} className="xa-link">{reversedBy.number}</Lnk></p> : null}
          <dl className="xa2-facts xa2-facts-tot" data-part="bxentry.totals">
            <div><dt>{t('totalDebit')}</dt><dd className="bx-num">{money(dr)}</dd></div>
            <div><dt>{t('totalCredit')}</dt><dd className="bx-num">{money(cr)}</dd></div>
            <div><dt>{t('difference')}</dt><dd className="bx-num">{dr === cr ? `✓ ${whole(0)}` : `✗ ${money(dr - cr)}`}</dd></div>
          </dl>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ H: plain words first
const PHRASE: Record<string, [K2, K2]> = {
  asset: ['pAssetDr', 'pAssetCr'], liability: ['pLiabDr', 'pLiabCr'], equity: ['pEqDr', 'pEqCr'], revenue: ['pRevDr', 'pRevCr'], expense: ['pExpDr', 'pExpCr'],
};
/** One sentence per line, by the account's kind and side, and a headline for the whole entry. */
function plainWords(d: Data, lines: Line[], total: number, ar: boolean, t: T2) {
  const nm = (aid: string) => accName(accOf(d, aid), ar);
  const each = lines.map((l) => {
    const a = accOf(d, l.accountId);
    const debit = l.debitMinor > 0;
    const [kd, kc] = PHRASE[a?.kind ?? 'asset'] ?? PHRASE.asset!;
    return { no: l.lineNo, text: t(debit ? kd : kc, { amount: whole(debit ? l.debitMinor : l.creditMinor), acc: nm(l.accountId) }) };
  });
  const drs = [...new Set(lines.filter((l) => l.debitMinor > 0).map((l) => l.accountId))];
  const crs = [...new Set(lines.filter((l) => l.creditMinor > 0).map((l) => l.accountId))];
  const isAsset = (aid: string) => accOf(d, aid)?.kind === 'asset';
  const v = { amount: whole(total), from: crs.map(nm).join(t('andA2')), to: drs.map(nm).join(t('andA2')) };
  const head = crs.some(isAsset) && !drs.some(isAsset) ? t('hOut', v) : drs.some(isAsset) && !crs.some(isAsset) ? t('hIn', v) : t('hMove', v);
  return { head, each };
}
export function EntryH({ d, id, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const { s, by, press } = useSort<LCol>('no', true);
  if (!meta) return <NotFound go={go} />;
  const words = lines.length ? plainWords(d, lines, dr, ar, t) : null;
  const accts = [...new Set(lines.map((l) => l.accountId))];
  const rows = by(lines, (l, k) => (k === 'no' ? l.lineNo : k === 'acc' ? accOf(d, l.accountId)?.code ?? l.accountId : k === 'dr' ? l.debitMinor : l.creditMinor));
  return (
    <div className="bx-page xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={<>{t('journalEntry')} · {meta.number}</>} title={meta.memo ?? meta.number}>
        <div className="xa-acts" data-part="bxentry.actions">
          <NewerOlder d={d} meta={meta} go={go} />
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
        </div>
      </Head>
      <section className="bx-panel xa2-plain" data-part="bxentry.general" aria-labelledby="xa2-h-say">
        <p className="bx-kicker">{t('hInShort')}</p>
        <h2 className="xa2-plain-head" id="xa2-h-say">{words ? words.head : err ? t('failed', { why: err }) : t('loading')}</h2>
        {words ? <ul className="xa2-plain-list">{words.each.map((w) => <li key={w.no}>{w.text}</li>)}</ul> : null}
        <p className="bx-small bx-muted xa2-plain-meta">
          <bdi>{f.date(meta.entryDate)}</bdi> · <SourceLink meta={meta} go={go} /> · {approvalWords(meta, ar, t)} · {dr === cr ? `✓ ${t('balancedShort')}` : `✗ ${t('notBalanced')}`}
        </p>
      </section>
      <section className="bx-panel" data-part="bxentry.lines" aria-labelledby="xa2-h-lines">
        <h2 className="bx-h2 xa-pad" id="xa2-h-lines">{t('lines')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xa-dense">
            <thead><tr>
              <SortTh col="no" s={s} press={press} label="#" num />
              <SortTh col="acc" s={s} press={press} label={t('account')} text />
              <th scope="col">{t('hMeans')}</th>
              <SortTh col="dr" s={s} press={press} label={t('debit')} num />
              <SortTh col="cr" s={s} press={press} label={t('credit')} num />
            </tr></thead>
            <tbody>
              {rows.map((l) => { const a = accOf(d, l.accountId); return (
                <tr key={l.lineNo}>
                  <td className="bx-muted bx-num">{l.lineNo}</td>
                  <td>{a ? <Lnk to={`/bx/acc/accounts/${a.accountId}`} go={go} className="xa-link">{a.code} · {accName(a, ar)}</Lnk> : l.accountId}</td>
                  <td className="bx-muted">{words?.each.find((w) => w.no === l.lineNo)?.text ?? '—'}</td>
                  <td className="bx-num">{blank(l.debitMinor)}</td><td className="bx-num">{blank(l.creditMinor)}</td>
                </tr>
              ); })}
              {!lines.length ? <tr><td colSpan={5} className="bx-muted">{err ? t('failed', { why: err }) : t('loading')}</td></tr> : null}
            </tbody>
            <tfoot><tr><td colSpan={3}>{dr === cr ? `✓ ${t('balanced')}` : `✗ ${t('notBalanced')}`}</td><td className="bx-num">{money(dr)}</td><td className="bx-num">{money(cr)}</td></tr></tfoot>
          </table>
        </div>
      </section>
      <section className="xa-block" data-part="bxentry.side" aria-labelledby="xa2-h-t">
        <h2 className="bx-h2" id="xa2-h-t">{t('tAccounts')}</h2>
        <p className="bx-small bx-muted">{t('hTLead')}</p>
        <div className="xa-tgrid">
          {accts.map((aid) => {
            const a = accOf(d, aid);
            const ls = lines.filter((l) => l.accountId === aid);
            const net = ls.reduce((x, l) => x + l.debitMinor - l.creditMinor, 0);
            const nat = a ? natural({ kind: a.kind, closingMinor: net }) : net;
            return (
              <article key={aid} className="xa-t">
                <header>
                  <Lnk to={`/bx/acc/accounts/${aid}`} go={go} className="xa-link"><b>{a?.code}</b> {accName(a, ar)}</Lnk>
                  {a ? <Badge tone={kindOf(a.kind)[1]}>{t(kindOf(a.kind)[0])}</Badge> : null}
                </header>
                <div className="xa-t-body">
                  <div><small>{t('debit')}</small>{ls.filter((l) => l.debitMinor).map((l) => <span key={l.lineNo} className="bx-num">{whole(l.debitMinor)}</span>)}</div>
                  <div><small>{t('credit')}</small>{ls.filter((l) => l.creditMinor).map((l) => <span key={l.lineNo} className="bx-num">{whole(l.creditMinor)}</span>)}</div>
                </div>
                <footer className="bx-small">{t(nat >= 0 ? 'wentUp' : 'wentDown', { amount: whole(Math.abs(nat)) })}</footer>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ------------------------------------------------------------------ I: the trail, and Reverse (sample)
function useAudit(ids: string[]) {
  const key = ids.join(',');
  const [rows, setRows] = useState<AuditEntry[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    const want = key.split(',').filter(Boolean);
    api<AuditEntry[]>('/v1/core/audit?limit=200').then(
      (x) => { if (live) setRows(x.filter((r) => r.entity_id !== null && want.includes(r.entity_id))); },
      (x) => { if (live) { setErr(errText(x)); setRows([]); } },
    );
    return () => { live = false; };
  }, [key]);
  return { rows, err };
}
export function EntryI({ d, id, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const { meta, err, lines, dr, cr } = useMeta(d, id);
  const audit = useAudit(meta ? [meta.id, meta.sourceId] : []);
  const [rev, setRev] = useState(false);
  const [date, setDate] = useState(today());
  const [why, setWhy] = useState('');
  const [done, setDone] = useState<string | null>(null);
  if (!meta) return <NotFound go={go} />;
  const reversedBy = d.entries.find((x) => x.reversesEntryId === meta.id);
  const reverses = meta.reversesEntryId ? d.entries.find((x) => x.id === meta.reversesEntryId) : undefined;
  const time = (iso: string) => new Date(iso).toLocaleTimeString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  const steps: { k: string; icon: 'file' | 'check' | 'book' | 'arrowEnd'; title: string; when: string; who: string }[] = [
    { k: 'made', icon: 'file', title: byHand(meta) ? t('iMadeHand') : t('iMadeDoc', { src: t(srcOf(meta.sourceType)[0]) }), when: `${f.date(meta.createdAt)} ${time(meta.createdAt)}`, who: person(meta.postedBy, ar, t('someone')) },
    { k: 'ok', icon: 'check', title: approvalWords(meta, ar, t), when: meta.approvedBy ? f.date(meta.createdAt) : '—', who: meta.approvedBy ? person(meta.approvedBy, ar, t('someone')) : '—' },
    { k: 'posted', icon: 'book', title: t('iPosted'), when: f.date(meta.entryDate), who: t('iLockedShort') },
  ];
  if (reverses) steps.push({ k: 'rev', icon: 'arrowEnd', title: `${t('reversesOf')} ${reverses.number}`, when: f.date(meta.entryDate), who: '—' });
  if (reversedBy) steps.push({ k: 'revby', icon: 'arrowEnd', title: `${t('reversedBy')} ${reversedBy.number}`, when: f.date(reversedBy.entryDate), who: person(reversedBy.postedBy, ar, t('someone')) });
  return (
    <div className="bx-page xa-page">
      <Head part="bxentry.title" go={go} trail={trail(t, meta.number)} kicker={<>{t('journalEntry')} · <bdi>{f.date(meta.entryDate)}</bdi></>} title={<>{meta.number} <span className="xa-title-sub">{meta.memo}</span></>}>
        <div className="xa-acts" data-part="bxentry.actions">
          <NewerOlder d={d} meta={meta} go={go} />
          <button type="button" className="bx-btn" aria-expanded={rev} disabled={!!reversedBy} onClick={() => { setRev(!rev); setDone(null); }}><Icon name="arrowEnd" size={16} className={ar ? undefined : 'bx-rot'} />{t('reverse')}</button>
        </div>
      </Head>
      <p className="xa-chips" data-part="bxentry.general">
        <Badge tone="done">{t('posted')}</Badge>
        <span className="bx-small">{t(journalOf(meta.sourceType).w)} · <SourceLink meta={meta} go={go} /> · <b className="bx-num">{money(meta.totalMinor)}</b> · {dr === cr ? `✓ ${t('balancedShort')}` : `✗ ${t('notBalanced')}`}</span>
      </p>
      {rev ? (
        <section className="bx-panel xa-reverse" data-part="bxentry.next" aria-labelledby="xa2-i-rev">
          <h2 className="bx-h2" id="xa2-i-rev">{t('reverseTitle')}</h2>
          <SampleNote>{t('iSample')}</SampleNote>
          <p className="bx-small">{t('reverseLead')}</p>
          <div className="bx-tablewrap">
            <table className="bx-table xa-dense">
              <caption className="bx-small bx-muted xa-caption">{t('reversePreview')}</caption>
              <thead><tr><th scope="col">{t('account')}</th><th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th></tr></thead>
              <tbody>{lines.map((l) => { const a = accOf(d, l.accountId); return <tr key={l.lineNo}><td>{a ? `${a.code} · ${accName(a, ar)}` : l.accountId}</td><td className="bx-num">{blank(l.creditMinor)}</td><td className="bx-num">{blank(l.debitMinor)}</td></tr>; })}</tbody>
            </table>
          </div>
          {!byHand(meta) ? <p className="bx-note bx-note-info">{t('fromDocNote')}</p> : null}
          <div className="xa-form">
            <label className="xa-fld"><span>{t('reverseDate')}</span><DateInput value={date} onChange={(e) => setDate(e.target.value)} /></label>
            <label className="xa-fld xa-fld-grow"><span>{t('reverseWhy')}</span><input type="text" maxLength={500} value={why} onChange={(e) => setWhy(e.target.value)} placeholder={t('reverseWhyHint')} /></label>
          </div>
          <p className="xa-acts">
            <button type="button" className="bx-btn bx-btn-primary" disabled={!why.trim() || !date} onClick={() => { setDone(t('iSampleDone', { date: f.date(date) })); setRev(false); }}>{t('iSampleBtn')}</button>
            <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setRev(false)}>{t('cancel')}</button>
          </p>
          {!why.trim() ? <p className="bx-small bx-muted">{t('reasonNeeded')}</p> : null}
        </section>
      ) : null}
      {done ? <p className="bx-note bx-note-info" role="status">{done}</p> : null}
      <section className="bx-panel xa-pad" aria-labelledby="xa2-i-trail" data-part="bxentry.lines">
        <h2 className="bx-h2" id="xa2-i-trail">{t('iTrail')}</h2>
        <ol className="xa2-trail">
          {steps.map((x) => (
            <li key={x.k}>
              <span className="xa2-trail-dot" aria-hidden="true"><Icon name={x.icon} size={14} /></span>
              <div><b>{x.title}</b><p className="bx-small bx-muted"><bdi>{x.when}</bdi> · {x.who}</p></div>
            </li>
          ))}
        </ol>
      </section>
      <section className="bx-panel" data-part="bxentry.side" aria-labelledby="xa2-i-audit">
        <div className="xa-pad">
          <h2 className="bx-h2" id="xa2-i-audit">{t('iAudit')}</h2>
          <p className="bx-small bx-muted">{t('iAuditLead')}</p>
        </div>
        <div className="bx-tablewrap">
          <table className="bx-table xa-dense">
            <thead><tr><th scope="col">{t('iWhen')}</th><th scope="col">{t('iWho')}</th><th scope="col">{t('iWhat')}</th><th scope="col">{t('iDetails')}</th></tr></thead>
            <tbody>
              {(audit.rows ?? []).map((r) => (
                <tr key={r.id}><td className="bx-muted"><bdi>{f.date(r.occurred_at)} {time(r.occurred_at)}</bdi></td><td>{r.actor_user_id ? person(r.actor_user_id, ar, t('someone')) : t('iSystem')}</td><td><code>{r.action}</code></td><td>{r.summary ?? '—'}</td></tr>
              ))}
              {!audit.rows ? <tr><td colSpan={4} className="bx-muted">{t('loading')}</td></tr> : null}
              {audit.rows && !audit.rows.length ? <tr><td colSpan={4} className="bx-muted">{audit.err ? t('iAuditNo', { why: audit.err }) : t('iAuditNone')}</td></tr> : null}
            </tbody>
          </table>
        </div>
      </section>
      <dl className="xa-totals" data-part="bxentry.totals">
        <div><dt>{t('totalDebit')}</dt><dd className="bx-num">{money(dr)}</dd></div>
        <div><dt>{t('totalCredit')}</dt><dd className="bx-num">{money(cr)}</dd></div>
        <div><dt>{t('lines')}</dt><dd className="bx-num">{lines.length || (err ? '—' : '…')}</dd></div>
      </dl>
    </div>
  );
}
