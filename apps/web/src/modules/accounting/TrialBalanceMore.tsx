import { useMemo, useState, type ReactNode } from 'react';
import type { AccountKind, TrialBalanceRow } from '@erp/shared';
import { tr, trf } from '../../lib/i18n';
import { accountName } from './common';

// Trial balance, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same data and rules as A–C
// (useTrialBalance, passed in from TrialBalanceNew.tsx): only detail accounts are added up; a click opens the account's lines.
// Closing balances are signed: above zero is a debit balance, below zero a credit balance.
//   D  Two statements: balance sheet accounts and profit and loss side by side, with the check "assets = liabilities + equity + profit".
//   E  Find an account: one flat list of detail accounts with search, kind chips, "only accounts that moved" and sortable columns.
//   F  Where the balances are: per kind, horizontal bars with full account names (the calmer chart rules: names in full, no red).

type Props = {
  version: 'D' | 'E' | 'F';
  rows: TrialBalanceRow[];
  head: ReactNode;
  filters: ReactNode;
  notice: ReactNode;
  balanced: boolean;
  fmt: (minor: number) => string;
  openAccount: (r: TrialBalanceRow) => void;
  part: (id: string) => { 'data-part': string };
};

const KINDS: AccountKind[] = ['asset', 'liability', 'equity', 'revenue', 'expense'];
const KIND_LABEL: Record<AccountKind, string> = { asset: 'Assets', liability: 'Liabilities', equity: 'Equity', revenue: 'Revenue', expense: 'Expenses' };
const moved = (r: TrialBalanceRow) => r.debitMinor !== 0 || r.creditMinor !== 0;
const used = (r: TrialBalanceRow) => r.openingMinor !== 0 || moved(r);
/** A balance as the person reads it: "EGP 1,000 Dr" or "EGP 1,000 Cr". */
const side = (fmt: (m: number) => string, v: number) => (v === 0 ? fmt(0) : v > 0 ? trf('{amount} Dr', { amount: fmt(v) }) : trf('{amount} Cr', { amount: fmt(-v) }));

export function TrialBalanceMore(p: Props) {
  const leaves = useMemo(() => p.rows.filter((r) => r.isLeaf), [p.rows]);
  return (
    <section className="page pk pk-wide ac">
      {p.head}
      <div {...p.part('filters')}>{p.filters}</div>
      {p.notice}
      {p.version === 'D' ? <Statements {...p} leaves={leaves} /> : p.version === 'E' ? <Finder {...p} leaves={leaves} /> : <Bars {...p} leaves={leaves} />}
    </section>
  );
}

type Inner = Props & { leaves: TrialBalanceRow[] };

function Statements({ leaves, fmt, openAccount, balanced, part }: Inner) {
  const of = (k: AccountKind) => leaves.filter((r) => r.kind === k && used(r));
  const sum = (k: AccountKind) => leaves.filter((r) => r.kind === k).reduce((s, r) => s + r.closingMinor, 0);
  // Assets are debit balances; liabilities, equity and revenue credit balances; expenses debit balances.
  const assets = sum('asset');
  const liabilities = -sum('liability');
  const equity = -sum('equity');
  const profit = -(sum('revenue') + sum('expense'));
  const block = (k: AccountKind, credit: boolean) => (
    <div className="tb-st-block" key={k}>
      <h3 className="tb-st-h">{tr(KIND_LABEL[k])}<span className="pk-num">{fmt(credit ? -sum(k) : sum(k))}</span></h3>
      {of(k).length ? (
        <ul className="tb-st-list">
          {of(k).map((r) => (
            <li key={r.accountId}><button type="button" onClick={() => openAccount(r)}><span><code>{r.code}</code> {accountName(r)}</span><span className="pk-num">{fmt(credit ? -r.closingMinor : r.closingMinor)}</span></button></li>
          ))}
        </ul>
      ) : <p className="pk-muted">{tr('No entries.')}</p>}
    </div>
  );
  return (
    <>
      <p className={`ac-balance ${balanced ? 'ok' : 'bad'}`} role="status" {...part('check')}>
        {balanced
          ? trf('Assets {a} = liabilities {l} + equity {e} + profit so far {p}.', { a: fmt(assets), l: fmt(liabilities), e: fmt(equity), p: fmt(profit) })
          : tr('The books do not balance. This is a system fault: contact support and do not post until it is fixed.')}
      </p>
      <div className="tb-st">
        <section className="tb-st-side" {...part('sheet')}>
          <h2 className="pk-h2">{tr('Balance sheet accounts')}</h2>
          {block('asset', false)}{block('liability', true)}{block('equity', true)}
        </section>
        <section className="tb-st-side" {...part('pl')}>
          <h2 className="pk-h2">{tr('Profit and loss accounts')}</h2>
          {block('revenue', true)}{block('expense', false)}
          <p className={`tb-st-result ${profit < 0 ? 'ac-bad' : ''}`}>
            {profit >= 0 ? trf('Profit for the period: {amount}', { amount: fmt(profit) }) : trf('Loss for the period: {amount}', { amount: fmt(-profit) })}
          </p>
        </section>
      </div>
    </>
  );
}

type SortKey = 'code' | 'closing' | 'movement';

function Finder({ leaves, fmt, openAccount, part }: Inner) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<AccountKind | 'all'>('all');
  const [onlyMoved, setOnlyMoved] = useState(true);
  const [sort, setSort] = useState<{ key: SortKey; down: boolean }>({ key: 'code', down: false });
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const out = leaves.filter((r) => (kind === 'all' || r.kind === kind) && (!onlyMoved || used(r))
      && (!s || r.code.toLowerCase().includes(s) || accountName(r).toLowerCase().includes(s) || r.name.toLowerCase().includes(s)));
    const val = (r: TrialBalanceRow) => (sort.key === 'closing' ? Math.abs(r.closingMinor) : sort.key === 'movement' ? r.debitMinor + r.creditMinor : 0);
    out.sort((a, b) => (sort.key === 'code' ? a.code.localeCompare(b.code) : val(a) - val(b)) * (sort.down ? -1 : 1));
    return out;
  }, [leaves, q, kind, onlyMoved, sort]);
  const by = (key: SortKey) => setSort((s) => ({ key, down: s.key === key ? !s.down : key !== 'code' }));
  const arrow = (key: SortKey) => (sort.key === key ? (sort.down ? ' ↓' : ' ↑') : '');
  const ariaSort = (key: SortKey) => (sort.key === key ? (sort.down ? 'descending' : 'ascending') : 'none');
  return (
    <>
      <div className="tb-find" {...part('search')}>
        <input type="search" className="tb-find-q" value={q} maxLength={60} onChange={(e) => setQ(e.target.value)} placeholder={tr('Find an account: code or name')} aria-label={tr('Find an account: code or name')} />
        <div className="tb-chips" role="group" aria-label={tr('Kind of account')} {...part('kinds')}>
          {(['all', ...KINDS] as const).map((k) => (
            <button key={k} type="button" className="tb-chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{k === 'all' ? tr('All') : tr(KIND_LABEL[k])}</button>
          ))}
        </div>
        <label className="ac-check"><input type="checkbox" checked={onlyMoved} onChange={(e) => setOnlyMoved(e.target.checked)} />{tr('Only accounts with entries')}</label>
      </div>
      <p className="pk-muted" role="status">{trf('{n} accounts', { n: list.length })}</p>
      <div className="pk-table-wrap" {...part('list')}>
        <table className="pk-table">
          <thead><tr>
            <th scope="col" aria-sort={ariaSort('code')}><button type="button" className="tb-sort" onClick={() => by('code')}>{tr('Account')}{arrow('code')}</button></th>
            <th scope="col">{tr('Kind')}</th>
            <th scope="col" className="pk-num" aria-sort={ariaSort('movement')}><button type="button" className="tb-sort" onClick={() => by('movement')}>{tr('Debit')} / {tr('Credit')}{arrow('movement')}</button></th>
            <th scope="col" className="pk-num" aria-sort={ariaSort('closing')}><button type="button" className="tb-sort" onClick={() => by('closing')}>{tr('Closing')}{arrow('closing')}</button></th>
          </tr></thead>
          <tbody>
            {list.map((r) => (
              <tr key={r.accountId} onClick={() => openAccount(r)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openAccount(r)}>
                <td><code>{r.code}</code> {accountName(r)}</td>
                <td className="pk-muted">{tr(KIND_LABEL[r.kind])}</td>
                <td className="pk-num">{moved(r) ? `${fmt(r.debitMinor)} / ${fmt(r.creditMinor)}` : ''}</td>
                <td className="pk-num"><strong>{side(fmt, r.closingMinor)}</strong></td>
              </tr>
            ))}
            {list.length === 0 ? <tr><td colSpan={4} className="pk-muted">{tr('No account matches.')}</td></tr> : null}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Bars({ leaves, fmt, openAccount, balanced, part }: Inner) {
  const kinds = KINDS.map((k) => {
    const accts = leaves.filter((r) => r.kind === k && r.closingMinor !== 0).sort((a, b) => Math.abs(b.closingMinor) - Math.abs(a.closingMinor));
    return { k, accts, total: accts.reduce((s, r) => s + Math.abs(r.closingMinor), 0) };
  }).filter((x) => x.accts.length);
  const biggest = Math.max(1, ...kinds.flatMap((x) => x.accts.map((r) => Math.abs(r.closingMinor))));
  return (
    <>
      {balanced ? null : <p className="ac-balance bad" role="status">{tr('The books do not balance. This is a system fault: contact support and do not post until it is fixed.')}</p>}
      <p className="pk-muted">{tr('Each bar is an account’s closing balance; the longest bar is the biggest balance. Dr is a debit balance, Cr a credit balance.')}</p>
      <div className="tb-bars" {...part('bars')}>
        {kinds.map(({ k, accts, total }) => (
          <section key={k} className="tb-bars-kind">
            <h2 className="pk-h2">{tr(KIND_LABEL[k])} <span className="pk-muted">{fmt(total)}</span></h2>
            <ul>
              {accts.map((r) => (
                <li key={r.accountId}>
                  <button type="button" className="tb-bar-row" onClick={() => openAccount(r)}>
                    <span className="tb-bar-name"><code>{r.code}</code> {accountName(r)}</span>
                    <span className="tb-bar-track" aria-hidden="true"><span className="tb-bar" style={{ inlineSize: `${Math.max(1, (Math.abs(r.closingMinor) / biggest) * 100)}%` }} /></span>
                    <span className="tb-bar-v pk-num">{side(fmt, r.closingMinor)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
