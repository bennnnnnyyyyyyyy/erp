import type { TrialBalanceRow } from '@erp/shared';
import { useState } from 'react';
import type { Data } from '../../data';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import type { AltProps } from '../kit';
import { accName, Badge, creditSide, Head, KIND, kindOf, leafs, leavesUnder, sided, sumRows, type Tr, useA } from './shared';

// Accounts and balances (bxaccounts), three new versions:
// D: Business Central chart of accounts: the tree indented, group headings and "Total ..." rows, net change and balance.
// E: SAP Fiori trial balance: one level at a time, drill down a row to the level below; a check that debits equal credits.
// F: Zoho Books / Xero: accounts by type in tabs, each account a card, and the accounting equation on top.

const trail = (t: Tr) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('trialBalance') }];
const kids = (d: Data, id: string | null) => d.tbAll.filter((r) => r.parentId === id).sort((a, b) => a.code.localeCompare(b.code));
const totals = (d: Data, r: TrialBalanceRow) => (r.isLeaf ? { open: r.openingMinor, dr: r.debitMinor, cr: r.creditMinor, close: r.closingMinor } : sumRows(leavesUnder(d, r.accountId)));
const matches = (r: TrialBalanceRow, q: string) => !q || `${r.code} ${r.name} ${r.nameAr ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());

// ------------------------------------------------------------------ D: chart of accounts with totals
type Row = { k: 'head' | 'leaf' | 'end'; r: TrialBalanceRow; depth: number };
export function AccountsD({ d, go }: AltProps) {
  const { t, ar } = useA();
  const [shut, setShut] = useState<Set<string>>(new Set());
  const [onlyBal, setOnlyBal] = useState(false);
  const [q, setQ] = useState('');
  const keep = (r: TrialBalanceRow) => !onlyBal || totals(d, r).close !== 0 || totals(d, r).dr !== 0;
  const rows: Row[] = [];
  const walk = (r: TrialBalanceRow, depth: number) => {
    if (!keep(r)) return;
    if (r.isLeaf) { rows.push({ k: 'leaf', r, depth }); return; }
    rows.push({ k: 'head', r, depth });
    if (shut.has(r.accountId)) return;
    for (const c of kids(d, r.accountId)) walk(c, depth + 1);
    rows.push({ k: 'end', r, depth });
  };
  if (q.trim()) for (const r of leafs(d).filter((x) => matches(x, q) && keep(x))) rows.push({ k: 'leaf', r, depth: 0 });
  else for (const r of kids(d, null)) walk(r, 0);
  const groups = d.tbAll.filter((r) => !r.isLeaf).map((r) => r.accountId);
  const all = sumRows(leafs(d));
  const toggle = (id: string) => { const n = new Set(shut); if (n.has(id)) n.delete(id); else n.add(id); setShut(n); };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxaccounts.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('chartOfAccounts')}>
        <div className="xa-acts" data-part="bxaccounts.actions">
          <button type="button" className="bx-btn" onClick={() => setShut(new Set())}>{t('expandAll')}</button>
          <button type="button" className="bx-btn" onClick={() => setShut(new Set(groups))}>{t('collapseAll')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <p className="bx-muted xa-lead">{t('coaLead')}</p>
      <div className="xa-filterbar" data-part="bxaccounts.filters">
        <label className="xa-fld xa-fld-grow"><span>{t('searchAccounts')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('accountHint')} /></label>
        <label className="xa-check"><input type="checkbox" checked={onlyBal} onChange={(e) => setOnlyBal(e.target.checked)} />{t('onlyWithBalance')}</label>
      </div>
      <div className="bx-panel bx-tablewrap" data-part="bxaccounts.table">
        <table className="bx-table xa-dense xa-coa">
          <thead><tr><th scope="col">{t('accountNo')}</th><th scope="col">{t('accountName')}</th><th scope="col">{t('kindCol')}</th><th scope="col" className="bx-num">{t('netChange')}</th><th scope="col" className="bx-num">{t('balance')}</th></tr></thead>
          <tbody>
            {rows.map(({ k, r, depth }) => {
              const s = totals(d, r);
              const pad = { paddingInlineStart: `${12 + depth * 20}px` };
              if (k === 'end') return <tr key={`${r.accountId}-end`} className="xa-coa-end"><td /><td style={pad}>{t('totalOf', { name: accName(r, ar) })}</td><td /><td className="bx-num">{sided(s.dr - s.cr, t)}</td><td className="bx-num">{sided(s.close, t)}</td></tr>;
              if (k === 'head') {
                const open = !shut.has(r.accountId);
                return (
                  <tr key={r.accountId} className="xa-coa-head">
                    <td>{r.code}</td>
                    <td style={pad}><button type="button" className="xa-treebtn" aria-expanded={open} onClick={() => toggle(r.accountId)}><Icon name={open ? 'chevDown' : ar ? 'chevStart' : 'chevEnd'} size={14} />{accName(r, ar)}</button></td>
                    <td>{t('heading')}</td>
                    <td className="bx-num">{open ? '' : sided(s.dr - s.cr, t)}</td><td className="bx-num">{open ? '' : sided(s.close, t)}</td>
                  </tr>
                );
              }
              const [kw, tone] = kindOf(r.kind);
              return (
                <tr key={r.accountId}>
                  <td className="bx-muted">{r.code}</td>
                  <td style={pad}><a className="xa-link" href={`/bx/acc/accounts/${r.accountId}`} onClick={(x) => { x.preventDefault(); go(`/bx/acc/accounts/${r.accountId}`); }}>{accName(r, ar)}</a></td>
                  <td><Badge tone={tone}>{t(kw)}</Badge></td>
                  <td className="bx-num">{sided(r.debitMinor - r.creditMinor, t)}</td><td className="bx-num">{sided(r.closingMinor, t)}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={5} className="bx-muted">{t('nothingFound')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={3}>{all.dr === all.cr ? `✓ ${t('booksBalance')}` : `✗ ${t('notBalanced')}`}</td><td className="bx-num">{whole(all.dr)} / {whole(all.cr)}</td><td className="bx-num">{sided(all.close, t)}</td></tr></tfoot>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ E: trial balance, drill down level by level
export function AccountsE({ d, go }: AltProps) {
  const { t, ar } = useA();
  const [path, setPath] = useState<string[]>([]);
  const here = path[path.length - 1] ?? null;
  const rows = kids(d, here).map((r) => ({ r, s: totals(d, r) }));
  const max = Math.max(1, ...rows.map((x) => Math.abs(x.s.close)));
  const all = sumRows(leafs(d));
  const sub = sumRows(rows.flatMap((x) => (x.r.isLeaf ? [x.r] : leavesUnder(d, x.r.accountId))));
  const withBal = leafs(d).filter((r) => r.closingMinor !== 0).length;
  const open = (r: TrialBalanceRow) => (r.isLeaf ? go(`/bx/acc/accounts/${r.accountId}`) : setPath([...path, r.accountId]));
  const nameOf = (id: string) => { const r = d.tbAll.find((x) => x.accountId === id); return r ? `${r.code} ${accName(r, ar)}` : id; };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxaccounts.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('trialBalance')}>
        <div className="xa-acts" data-part="bxaccounts.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/entries')}><Icon name="list" size={16} />{t('journal')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <div className="xa-kpis" data-part="bxaccounts.band">
        <div><span>{t('totalDebit')}</span><b className="bx-num">{whole(all.dr)}</b></div>
        <div><span>{t('totalCredit')}</span><b className="bx-num">{whole(all.cr)}</b></div>
        <div><span>{t('difference')}</span><b className={all.dr === all.cr ? 'bx-good' : 'xa-bad'}>{all.dr === all.cr ? `✓ ${t('none')}` : `✗ ${whole(all.dr - all.cr)}`}</b></div>
        <div><span>{t('accountsWithBalance')}</span><b>{withBal}</b></div>
      </div>
      <nav className="xa-drill" aria-label={t('drillPath')} data-part="bxaccounts.filters">
        <button type="button" className="xa-linkbtn" aria-current={!path.length ? 'page' : undefined} onClick={() => setPath([])}>{t('allLevels')}</button>
        {path.map((id, i) => (
          <span key={id}>
            <Icon name={ar ? 'chevStart' : 'chevEnd'} size={12} />
            <button type="button" className="xa-linkbtn" aria-current={i === path.length - 1 ? 'page' : undefined} onClick={() => setPath(path.slice(0, i + 1))}>{nameOf(id)}</button>
          </span>
        ))}
        <span className="bx-small bx-muted xa-drill-hint">{t('drillHint')}</span>
      </nav>
      <div className="bx-panel bx-tablewrap" data-part="bxaccounts.table">
        <table className="bx-table bx-table-rows xa-dense">
          <thead><tr>
            <th scope="col">{t('accountNo')}</th><th scope="col">{t('accountName')}</th><th scope="col" className="bx-num">{t('openingBal')}</th>
            <th scope="col" className="bx-num">{t('debit')}</th><th scope="col" className="bx-num">{t('credit')}</th><th scope="col" className="bx-num">{t('closingBal')}</th><th scope="col">{t('shareCol')}</th>
          </tr></thead>
          <tbody>
            {rows.map(({ r, s }) => (
              <tr key={r.accountId} onClick={() => open(r)}>
                <td className="bx-muted">{r.code}</td>
                <td>
                  <button type="button" className="xa-linkbtn" onClick={(x) => { x.stopPropagation(); open(r); }}>{accName(r, ar)}</button>
                  {!r.isLeaf ? <span className="bx-small bx-muted"> · {t('nUnder', { n: kids(d, r.accountId).length })}</span> : null}
                </td>
                <td className="bx-num bx-muted">{sided(s.open, t)}</td><td className="bx-num">{whole(s.dr)}</td><td className="bx-num">{whole(s.cr)}</td>
                <td className="bx-num"><b>{sided(s.close, t)}</b></td>
                <td><span className="xa-bar" aria-hidden="true"><span style={{ inlineSize: `${(Math.abs(s.close) / max) * 100}%` }} /></span></td>
              </tr>
            ))}
            {!rows.length ? <tr><td colSpan={7} className="bx-muted">{t('nothingFound')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={2}>{here ? t('totalOf', { name: nameOf(here) }) : t('total')}</td><td className="bx-num">{sided(sub.open, t)}</td><td className="bx-num">{whole(sub.dr)}</td><td className="bx-num">{whole(sub.cr)}</td><td className="bx-num">{sided(sub.close, t)}</td><td /></tr></tfoot>
        </table>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ F: by type, cards, the equation
type KindTab = 'all' | keyof typeof KIND;
export function AccountsF({ d, go }: AltProps) {
  const { t, ar } = useA();
  const [tab, setTab] = useState<KindTab>('all');
  const [q, setQ] = useState('');
  const [hideZero, setHideZero] = useState(false);
  const L = leafs(d);
  const sumK = (k: string) => L.filter((r) => r.kind === k).reduce((s, r) => s + r.closingMinor, 0);
  const assets = sumK('asset');
  const liab = -sumK('liability');
  const equity = -sumK('equity');
  const profit = -(sumK('revenue') + sumK('expense'));
  const ok = assets === liab + equity + profit;
  const shown = L.filter((r) => (tab === 'all' || r.kind === tab) && matches(r, q) && (!hideZero || r.closingMinor !== 0)).sort((a, b) => a.code.localeCompare(b.code));
  const tabs: KindTab[] = ['all', ...(Object.keys(KIND) as (keyof typeof KIND)[])];
  return (
    <div className="bx-page xa-page">
      <Head part="bxaccounts.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('accountsTitle')}>
        <div className="xa-acts" data-part="bxaccounts.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <section className="bx-panel xa-equation" data-part="bxaccounts.band" aria-labelledby="xa-eq-h">
        <h2 className="bx-h3" id="xa-eq-h">{t('equationTitle')}</h2>
        <div className="xa-eq">
          <div><small>{t('kAsset')}</small><b className="bx-num">{whole(assets)}</b></div><span aria-hidden="true">=</span>
          <div><small>{t('kLiability')}</small><b className="bx-num">{whole(liab)}</b></div><span aria-hidden="true">+</span>
          <div><small>{t('kEquity')}</small><b className="bx-num">{whole(equity)}</b></div><span aria-hidden="true">+</span>
          <div><small>{t('profitSoFar')}</small><b className="bx-num">{whole(profit)}</b></div>
          <p className={ok ? 'bx-good' : 'xa-bad'}>{ok ? `✓ ${t('equationOk')}` : `✗ ${t('equationOff')}`}</p>
        </div>
      </section>
      <div className="bx-tabs" role="tablist" aria-label={t('kindCol')} data-part="bxaccounts.views">
        {tabs.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {k === 'all' ? t('all') : t(kindOf(k)[0])}<span className="bx-tab-n">{k === 'all' ? L.length : L.filter((r) => r.kind === k).length}</span>
          </button>
        ))}
      </div>
      <div className="xa-filterbar" data-part="bxaccounts.filters">
        <input className="xa-input" type="search" aria-label={t('searchAccounts')} placeholder={t('accountHint')} value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="xa-check"><input type="checkbox" checked={hideZero} onChange={(e) => setHideZero(e.target.checked)} />{t('hideZero')}</label>
      </div>
      <div className="xa-acards" role="tabpanel" data-part="bxaccounts.table">
        {shown.map((r) => {
          const [kw, tone] = kindOf(r.kind);
          const nat = creditSide(r.kind) ? -r.closingMinor : r.closingMinor;
          return (
            <button key={r.accountId} type="button" className="xa-acard" onClick={() => go(`/bx/acc/accounts/${r.accountId}`)}>
              <span className="xa-acard-top"><b>{r.code}</b><Badge tone={tone}>{t(kw)}</Badge></span>
              <span className="xa-acard-name">{accName(r, ar)}</span>
              <b className="xa-acard-bal bx-num">{whole(nat)}{nat < 0 ? ` (${t('unusual')})` : ''}</b>
              <span className="bx-small bx-muted">{t('debit')} {whole(r.debitMinor)} · {t('credit')} {whole(r.creditMinor)}</span>
            </button>
          );
        })}
        {!shown.length ? <p className="bx-muted">{t('nothingFound')}</p> : null}
      </div>
    </div>
  );
}
