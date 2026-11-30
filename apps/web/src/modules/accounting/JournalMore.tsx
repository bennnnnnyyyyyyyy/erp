import { useMemo, useState, type ReactNode } from 'react';
import type { Account } from '@erp/shared';
import { tr, trf } from '../../lib/i18n';
import { accountLabel, money } from './common';
import { blankLine, type DraftLine, type JournalForm } from './Ledger';

// Manual journal, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same checks, the same "save for approval"
// or "post now" as A–C (useJournalEditor, passed in from JournalFormNew.tsx); nothing is saved until a button is pressed.
//   D  T-accounts: the lines on one side, each account drawn as a "T" (debits left, credits right) that fills in as you type.
//   E  Start from a common entry: rent, the owner puts money in, depreciation, a correction, opening balances; then the lines.
//   F  Paste lines: "account code, debit, credit, note", one line each, with a live check of what was understood.

type Props = {
  version: 'D' | 'E' | 'F';
  f: JournalForm;
  set: (patch: Partial<JournalForm>) => void;
  accounts: Account[];
  dr: number;
  cr: number;
  head: ReactNode;
  general: ReactNode;
  grid: ReactNode;
  totals: ReactNode;
  bar: ReactNode;
  foot: ReactNode;
  part: (id: string) => { 'data-part': string };
};

const minor = (s: string) => Math.round((Number(s) || 0) * 100);

export function JournalMore(p: Props) {
  return (
    <section className="page pk pk-wide ac">
      {p.head}
      {p.version === 'D' ? <TAccounts {...p} /> : p.version === 'E' ? <Starters {...p} /> : <Paste {...p} />}
      {p.bar}
      {p.foot}
    </section>
  );
}

function TAccounts({ f, accounts, general, grid, totals, part }: Props) {
  const used = [...new Set(f.lines.map((l) => l.accountId).filter(Boolean))];
  return (
    <>
      <div {...part('general')}>{general}</div>
      <div className="ac-t-wrap">
        <div className="ac-t-lines" {...part('lines')}><div className="pk-table-wrap">{grid}</div>{totals}</div>
        <div className="ac-t-boards" {...part('taccounts')}>
          {used.map((aid) => {
            const a = accounts.find((x) => x.id === aid);
            const mine = f.lines.filter((l) => l.accountId === aid);
            const d = mine.reduce((s, l) => s + minor(l.debit), 0);
            const c = mine.reduce((s, l) => s + minor(l.credit), 0);
            // Assets and expenses go up with a debit; liabilities, equity and revenue go up with a credit.
            const up = a && (a.kind === 'asset' || a.kind === 'expense') ? d - c : c - d;
            return (
              <div key={aid} className="ac-t">
                <p className="ac-t-name">{a ? accountLabel(a) : '—'}</p>
                <div className="ac-t-body">
                  <div><span className="pk-muted">{tr('Debit')}</span>{mine.filter((l) => l.debit).map((l, i) => <b key={`d${i}`}>{money(minor(l.debit), f.currency)}</b>)}</div>
                  <div><span className="pk-muted">{tr('Credit')}</span>{mine.filter((l) => l.credit).map((l, i) => <b key={`c${i}`}>{money(minor(l.credit), f.currency)}</b>)}</div>
                </div>
                <p className="ac-t-net">{up >= 0 ? trf('Goes up by {amount}', { amount: money(up, f.currency) }) : trf('Goes down by {amount}', { amount: money(-up, f.currency) })}</p>
              </div>
            );
          })}
          {used.length === 0 ? <p className="pk-muted">{tr('Choose accounts on the lines: each one appears below as a T.')}</p> : null}
        </div>
      </div>
    </>
  );
}

const STARTERS: { key: string; title: string; text: string; memo: string; kind: 'manual' | 'opening'; lines: number }[] = [
  { key: 'rent', title: 'Pay rent or a bill', text: 'An expense goes up (debit); the bank or cash goes down (credit).', memo: 'Rent', kind: 'manual', lines: 2 },
  { key: 'owner', title: 'The owner puts money in', text: 'The bank goes up (debit); the owner’s capital goes up (credit).', memo: 'Owner’s money in', kind: 'manual', lines: 2 },
  { key: 'dep', title: 'Depreciation', text: 'Depreciation expense (debit); accumulated depreciation (credit).', memo: 'Depreciation', kind: 'manual', lines: 2 },
  { key: 'fix', title: 'Correct a posting', text: 'Move an amount from the wrong account to the right one.', memo: 'Correction', kind: 'manual', lines: 2 },
  { key: 'open', title: 'Opening balances', text: 'Every account’s balance on the first day; the difference on the opening balances account.', memo: 'Opening balances', kind: 'opening', lines: 4 },
];

function Starters({ f, set, general, grid, totals, part }: Props) {
  const [chosen, setChosen] = useState<string | null>(null);
  const pick = (s: (typeof STARTERS)[number]) => {
    setChosen(s.key);
    set({ memo: tr(s.memo), kind: s.kind, lines: Array.from({ length: s.lines }, () => blankLine()) });
  };
  return (
    <>
      <section {...part('starters')}>
        <h2 className="pk-h2">{tr('What kind of entry is it?')}</h2>
        <div className="ac-starters">
          {STARTERS.map((s) => (
            <button key={s.key} type="button" className={chosen === s.key ? 'ac-starter on' : 'ac-starter'} aria-pressed={chosen === s.key} onClick={() => pick(s)}>
              <b>{tr(s.title)}</b><span>{tr(s.text)}</span>
            </button>
          ))}
          <button type="button" className={chosen === 'other' ? 'ac-starter on' : 'ac-starter'} aria-pressed={chosen === 'other'} onClick={() => setChosen('other')}>
            <b>{tr('Something else')}</b><span>{tr('Start from empty lines.')}</span>
          </button>
        </div>
      </section>
      {chosen || f.lines.some((l) => l.accountId) ? (
        <>
          <div {...part('general')}>{general}</div>
          <div {...part('lines')}><div className="pk-table-wrap">{grid}</div>{totals}</div>
        </>
      ) : null}
    </>
  );
}

function Paste({ f, set, accounts, general, grid, totals, part }: Props) {
  const [text, setText] = useState('');
  const parsed = useMemo(() => text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean).map((raw) => {
    const [code = '', debit = '', credit = '', ...rest] = raw.split(/[\t,;]/).map((x) => x.trim());
    const a = accounts.find((x) => x.code === code);
    const num = (v: string) => v === '' || /^\d+(\.\d{1,2})?$/.test(v);
    const ok = !!a && num(debit) && num(credit) && (debit !== '') !== (credit !== '');
    return { raw, a, debit, credit, memo: rest.join(', '), ok };
  }), [text, accounts]);
  const good = parsed.filter((x) => x.ok);
  const use = () => {
    const lines: DraftLine[] = good.map((x) => ({ ...blankLine(), accountId: x.a?.id ?? '', debit: x.debit, credit: x.credit, memo: x.memo }));
    set({ lines: [...f.lines.filter((l) => l.accountId), ...lines] });
    setText('');
  };
  return (
    <>
      <div {...part('general')}>{general}</div>
      <label className="ac-field" {...part('paste')}>
        <span>{tr('Type or paste lines: account code, debit, credit, note (one of debit or credit)')}</span>
        <textarea className="fm-paste" rows={6} value={text} dir="ltr" onChange={(e) => setText(e.target.value)} placeholder={'1101, 5000, , Owner money\n3101, , 5000'} />
      </label>
      {parsed.length ? (
        <div className="fm-check" {...part('check')}>
          <ul>
            {parsed.map((x, i) => (
              <li key={`${i}-${x.raw}`} className={x.ok ? 'ok' : 'bad'}>
                <span aria-hidden="true">{x.ok ? '✓' : '✕'}</span>
                <code dir="ltr">{x.raw}</code>
                <span>{x.ok && x.a ? `${accountLabel(x.a)} · ${x.debit ? `${tr('Debit')} ${x.debit}` : `${tr('Credit')} ${x.credit}`}` : !x.a ? tr('No account with this code') : tr('Give a debit or a credit, not both')}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="pk-act pk-act-main" disabled={!good.length} onClick={use}>{trf('Add {n} lines', { n: good.length })}</button>
        </div>
      ) : null}
      <div {...part('lines')}><div className="pk-table-wrap">{grid}</div>{totals}</div>
    </>
  );
}
