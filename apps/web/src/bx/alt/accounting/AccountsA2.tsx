import type { AccountKind, TrialBalanceRow } from '@erp/shared';
import { type ReactNode, useState } from 'react';
import type { Data } from '../../data';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import type { AltProps } from '../kit';
import { chev, Lnk, SortTh, useSort } from '../sales/shared';
import { Ic, leavesOf, natural, type T2, useA2 } from './a2shared';
import { accName, Badge, Head, KIND, kindOf, leafs, sided, sumRows, today } from './shared';

// Accounts and balances (bxaccounts), round 2 (3 Dec 2026: Ben liked D and F; these replace A and B in the Lab list):
// G: D and F merged: D's tree (each heading with its total on its own row, so the list is shorter) under F's equation strip and type
//    tabs. Every column sorts (inside each heading, so the tree keeps its shape). "Only accounts with a balance" is on by default.
// H: balance-sheet shape: what the company owns on one side; what it owes and the owners' part on the other; profit so far is the
//    line that makes the two sides equal.

const trail = (t: T2) => [{ label: t('accounting'), to: '/bx/acc/entries' }, { label: t('trialBalance') }];
const kidsOf = (d: Data, id: string | null) => d.tbAll.filter((r) => r.parentId === id);
const matches = (r: TrialBalanceRow, q: string) => !q.trim() || `${r.code} ${r.name} ${r.nameAr ?? ''}`.toLowerCase().includes(q.trim().toLowerCase());
const tot = (d: Data, r: TrialBalanceRow) => sumRows(leavesOf(d, r));
/** The books' four figures: assets = liabilities + equity + profit so far (each on its normal side). */
function equation(d: Data) {
  const L = leafs(d);
  const sumK = (k: AccountKind) => L.filter((r) => r.kind === k).reduce((s, r) => s + natural(r), 0);
  const assets = sumK('asset');
  const liab = sumK('liability');
  const equity = sumK('equity');
  const profit = sumK('revenue') - sumK('expense');
  return { assets, liab, equity, profit, ok: assets === liab + equity + profit };
}

// ------------------------------------------------------------------ G: D's tree with F's equation and tabs
type GCol = 'code' | 'name' | 'kind' | 'net' | 'bal';
type Tab = 'all' | AccountKind;
export function AccountsG({ d, go }: AltProps) {
  const { t, ar } = useA2();
  const c = chev(ar);
  const [tab, setTab] = useState<Tab>('all');
  const [onlyBal, setOnlyBal] = useState(true);
  const [q, setQ] = useState('');
  const [shut, setShut] = useState<Set<string>>(new Set());
  const { s, by, press } = useSort<GCol>('code', true);
  const eq = equation(d);
  const keepLeaf = (r: TrialBalanceRow) => !onlyBal || r.closingMinor !== 0;
  const keep = (r: TrialBalanceRow) => (r.isLeaf ? keepLeaf(r) : leavesOf(d, r).some(keepLeaf));
  const key = (r: TrialBalanceRow, k: GCol) => {
    const x = tot(d, r);
    return k === 'code' ? r.code : k === 'name' ? accName(r, ar) : k === 'kind' ? t(kindOf(r.kind)[0]) : k === 'net' ? x.dr - x.cr : x.close;
  };
  const rows: { r: TrialBalanceRow; depth: number }[] = [];
  const walk = (r: TrialBalanceRow, depth: number) => {
    if (!keep(r)) return;
    rows.push({ r, depth });
    if (!r.isLeaf && !shut.has(r.accountId)) for (const k of by(kidsOf(d, r.accountId), key)) walk(k, depth + 1);
  };
  if (q.trim()) for (const r of by(leafs(d).filter((x) => matches(x, q) && keepLeaf(x) && (tab === 'all' || x.kind === tab)), key)) rows.push({ r, depth: 0 });
  else for (const r of by(kidsOf(d, null).filter((x) => tab === 'all' || x.kind === tab), key)) walk(r, 0);
  const heads = d.tbAll.filter((r) => !r.isLeaf).map((r) => r.accountId);
  const toggle = (id: string) => { const n = new Set(shut); if (n.has(id)) n.delete(id); else n.add(id); setShut(n); };
  const all = sumRows(leafs(d));
  const L = leafs(d);
  const tabs: Tab[] = ['all', ...(Object.keys(KIND) as AccountKind[])];
  const part = (label: string, value: number, k?: AccountKind) => {
    const inner = <><small>{label}</small><b className="bx-num">{whole(value)}</b></>;
    return k ? <button type="button" className="xa2-eqpart" aria-pressed={tab === k} onClick={() => setTab(tab === k ? 'all' : k)}>{inner}</button> : <span className="xa2-eqpart">{inner}</span>;
  };
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxaccounts.title" go={go} trail={trail(t)} kicker={t('accounting')} title={t('chartOfAccounts')}>
        <div className="xa-acts" data-part="bxaccounts.actions">
          <button type="button" className="bx-btn" onClick={() => setShut(new Set())}>{t('expandAll')}</button>
          <button type="button" className="bx-btn" onClick={() => setShut(new Set(heads))}>{t('collapseAll')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <section className="bx-panel xa2-eq" data-part="bxaccounts.band" aria-labelledby="xa2-eq-h">
        <h2 className="bx-sr" id="xa2-eq-h">{t('equationTitle')}</h2>
        {part(t('kAsset'), eq.assets, 'asset')}<span className="xa2-eqop" aria-hidden="true">=</span>
        {part(t('kLiability'), eq.liab, 'liability')}<span className="xa2-eqop" aria-hidden="true">+</span>
        {part(t('kEquity'), eq.equity, 'equity')}<span className="xa2-eqop" aria-hidden="true">+</span>
        {part(t('profitSoFar'), eq.profit)}
        <p className={eq.ok ? 'xa2-ok xa2-eqsay' : 'xa-bad xa2-eqsay'}>{eq.ok ? `✓ ${t('equationOk')}` : `✗ ${t('equationOff')}`}</p>
      </section>
      <div className="bx-tabs" role="tablist" aria-label={t('kindCol')} data-part="bxaccounts.views">
        {tabs.map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {k === 'all' ? t('all') : t(kindOf(k)[0])}<span className="bx-tab-n">{(k === 'all' ? L : L.filter((r) => r.kind === k)).filter(keepLeaf).length}</span>
          </button>
        ))}
      </div>
      <div className="xa-filterbar" data-part="bxaccounts.filters">
        <label className="xa-fld xa-fld-grow"><span>{t('searchAccounts')}</span><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('accountHint')} /></label>
        <label className="xa-check"><input type="checkbox" checked={onlyBal} onChange={(e) => setOnlyBal(e.target.checked)} />{t('onlyWithBalance')}</label>
      </div>
      <div className="bx-panel bx-tablewrap" role="tabpanel" data-part="bxaccounts.table">
        <table className="bx-table xa-dense xa-coa">
          <thead><tr>
            <SortTh col="code" s={s} press={press} label={t('accountNo')} text />
            <SortTh col="name" s={s} press={press} label={t('accountName')} text />
            <SortTh col="kind" s={s} press={press} label={t('kindCol')} text />
            <SortTh col="net" s={s} press={press} label={t('netChange')} num />
            <SortTh col="bal" s={s} press={press} label={t('balance')} num />
          </tr></thead>
          <tbody>
            {rows.map(({ r, depth }) => {
              const x = tot(d, r);
              const pad = { paddingInlineStart: `${12 + depth * 20}px` };
              const [kw, tone] = kindOf(r.kind);
              if (!r.isLeaf) {
                const open = !shut.has(r.accountId);
                return (
                  <tr key={r.accountId} className="xa-coa-head">
                    <td>{r.code}</td>
                    <td style={pad}><button type="button" className="xa-treebtn" aria-expanded={open} onClick={() => toggle(r.accountId)}><Ic name={open ? 'chevDown' : c.end} />{accName(r, ar)}</button></td>
                    <td className="bx-muted">{t('heading')}</td>
                    <td className="bx-num">{sided(x.dr - x.cr, t)}</td>
                    <td className="bx-num">{sided(x.close, t)}</td>
                  </tr>
                );
              }
              return (
                <tr key={r.accountId}>
                  <td className="bx-muted">{r.code}</td>
                  <td style={pad}><Lnk to={`/bx/acc/accounts/${r.accountId}`} go={go} className="xa-link">{accName(r, ar)}</Lnk></td>
                  <td><Badge tone={tone}>{t(kw)}</Badge></td>
                  <td className="bx-num">{sided(r.debitMinor - r.creditMinor, t)}</td>
                  <td className="bx-num">{sided(r.closingMinor, t)}</td>
                </tr>
              );
            })}
            {!rows.length ? <tr><td colSpan={5} className="bx-muted">{t('nothingFound')}</td></tr> : null}
          </tbody>
          <tfoot><tr><td colSpan={3}>{all.dr === all.cr ? `✓ ${t('booksBalance')}` : `✗ ${t('notBalanced')}`}</td><td className="bx-num">{whole(all.dr)} / {whole(all.cr)}</td><td className="bx-num">{sided(all.close, t)}</td></tr></tfoot>
        </table>
      </div>
      <p className="bx-small bx-muted" data-part="bxaccounts.side">{t('gAccFoot')}</p>
    </div>
  );
}

// ------------------------------------------------------------------ H: balance-sheet shape
type HCol = 'code' | 'name' | 'amt';
function SideTable({ d, go, roots, title, total, onlyBal, extra }: { d: Data; go: AltProps['go']; roots: TrialBalanceRow[]; title: string; total: number; onlyBal: boolean; extra?: ReactNode }) {
  const { t, ar } = useA2();
  const { s, by, press } = useSort<HCol>('code', true);
  const amt = (r: TrialBalanceRow) => leavesOf(d, r).reduce((x, l) => x + natural(l), 0);
  const keepLeaf = (r: TrialBalanceRow) => !onlyBal || r.closingMinor !== 0;
  const key = (r: TrialBalanceRow, k: HCol) => (k === 'code' ? r.code : k === 'name' ? accName(r, ar) : amt(r));
  const rows: { r: TrialBalanceRow; depth: number; root: boolean }[] = [];
  const walk = (r: TrialBalanceRow, depth: number, root: boolean) => {
    if (r.isLeaf ? !keepLeaf(r) : !leavesOf(d, r).some(keepLeaf)) return;
    rows.push({ r, depth, root });
    if (!r.isLeaf) for (const k of by(kidsOf(d, r.accountId), key)) walk(k, depth + 1, false);
  };
  for (const r of by(roots, key)) walk(r, 0, true);
  return (
    <section className="bx-panel xa2-bs-side" aria-label={title}>
      <h2 className="bx-h2 xa-pad">{title}</h2>
      <div className="bx-tablewrap">
        <table className="bx-table xa-dense">
          <thead><tr>
            <SortTh col="code" s={s} press={press} label={t('accountNo')} text />
            <SortTh col="name" s={s} press={press} label={t('accountName')} text />
            <SortTh col="amt" s={s} press={press} label={t('amount')} num />
          </tr></thead>
          <tbody>
            {rows.map(({ r, depth, root }) => {
              const pad = { paddingInlineStart: `${12 + depth * 16}px` };
              const a = amt(r);
              return (
                <tr key={r.accountId} className={root ? 'xa2-bs-root' : !r.isLeaf ? 'xa-coa-head' : undefined}>
                  <td className="bx-muted">{r.code}</td>
                  <td style={pad}>{r.isLeaf ? <Lnk to={`/bx/acc/accounts/${r.accountId}`} go={go} className="xa-link">{accName(r, ar)}</Lnk> : accName(r, ar)}</td>
                  <td className="bx-num">{whole(a)}{a < 0 ? <span className="bx-small bx-muted"> ({t('unusual')})</span> : null}</td>
                </tr>
              );
            })}
            {extra}
          </tbody>
          <tfoot><tr><td colSpan={2}>{t('totalOf', { name: title })}</td><td className="bx-num">{whole(total)}</td></tr></tfoot>
        </table>
      </div>
    </section>
  );
}
export function AccountsH({ d, go }: AltProps) {
  const { t, ar } = useA2();
  const f = useFmt();
  const c = chev(ar);
  const [onlyBal, setOnlyBal] = useState(true);
  const [pl, setPl] = useState(false);
  const eq = equation(d);
  const roots = (k: AccountKind) => kidsOf(d, null).filter((r) => r.kind === k);
  const right = eq.liab + eq.equity + eq.profit;
  const plRows = leafs(d).filter((r) => (r.kind === 'revenue' || r.kind === 'expense') && (!onlyBal || r.closingMinor !== 0)).sort((a, b) => a.code.localeCompare(b.code));
  const profitRow = (
    <>
      <tr className="xa2-bs-profit">
        <td />
        <td><button type="button" className="xa-treebtn" aria-expanded={pl} onClick={() => setPl(!pl)}><Ic name={pl ? 'chevDown' : c.end} />{t('profitSoFar')}</button><div className="bx-small bx-muted">{t('bsProfitHint')}</div></td>
        <td className="bx-num"><b>{whole(eq.profit)}</b></td>
      </tr>
      {pl ? plRows.map((r) => (
        <tr key={r.accountId} className="xa2-bs-pl">
          <td className="bx-muted">{r.code}</td>
          <td style={{ paddingInlineStart: '28px' }}><Lnk to={`/bx/acc/accounts/${r.accountId}`} go={go} className="xa-link">{accName(r, ar)}</Lnk></td>
          <td className="bx-num">{r.kind === 'expense' ? `− ${whole(natural(r))}` : whole(natural(r))}</td>
        </tr>
      )) : null}
    </>
  );
  return (
    <div className="bx-page bx-wide xa-page">
      <Head part="bxaccounts.title" go={go} trail={trail(t)} kicker={<>{t('accounting')} · <bdi>{f.date(today())}</bdi></>} title={t('bsTitle')}>
        <div className="xa-acts" data-part="bxaccounts.actions">
          <button type="button" className="bx-btn" onClick={() => go('/bx/acc/entries')}><Icon name="list" size={16} />{t('journal')}</button>
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/reports')}><Icon name="chart" size={16} />{t('statements')}</button>
        </div>
      </Head>
      <section className="bx-panel xa2-plain" data-part="bxaccounts.band" aria-label={t('hInShort')}>
        <p className="bx-kicker">{t('hInShort')}</p>
        <p className="xa2-plain-head">{t('bsSay', { own: whole(eq.assets), owe: whole(eq.liab), equity: whole(eq.equity), profit: whole(eq.profit) })}</p>
        <p className={eq.ok ? 'xa2-ok' : 'xa-bad'}>{eq.ok ? `✓ ${t('bsEqual', { amount: whole(eq.assets) })}` : `✗ ${t('bsDiffer', { amount: whole(eq.assets - right) })}`}</p>
      </section>
      <div className="xa-filterbar" data-part="bxaccounts.filters">
        <label className="xa-check"><input type="checkbox" checked={onlyBal} onChange={(e) => setOnlyBal(e.target.checked)} />{t('onlyWithBalance')}</label>
        <p className="bx-small bx-muted xa2-hint">{t('bsLead')}</p>
      </div>
      <div className="xa2-bs" data-part="bxaccounts.table">
        <SideTable d={d} go={go} roots={roots('asset')} title={t('bsLeft')} total={eq.assets} onlyBal={onlyBal} />
        <SideTable d={d} go={go} roots={[...roots('liability'), ...roots('equity')]} title={t('bsRight')} total={right} onlyBal={onlyBal} extra={profitRow} />
      </div>
      <p className={`xa2-bs-foot ${eq.ok ? 'xa2-ok' : 'xa-bad'}`} data-part="bxaccounts.side">
        <span>{t('bsLeft')}: <b className="bx-num">{whole(eq.assets)}</b></span>
        <span aria-hidden="true">{eq.ok ? '=' : '≠'}</span>
        <span>{t('bsRight')}: <b className="bx-num">{whole(right)}</b></span>
      </p>
    </div>
  );
}
