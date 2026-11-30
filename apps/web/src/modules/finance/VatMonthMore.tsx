import type { ReactNode } from 'react';
import { formatDay } from '../../lib/format';
import { todayIn } from '../../lib/dates';
import { tr, trf } from '../../lib/i18n';
import { useSession } from '../../session';
import { PURCHASE_KIND, SALES_KIND, type useVatSummary } from './VatSummary';
import type { useVatMonth } from './VatReturnPanel';

// VAT month, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same data, rules and buttons as A–C
// (useVatSummary, useVatMonth and the Actions block, passed in from VatMonthNew.tsx): closing makes a journal that someone else
// approves, or that the owner or head accountant posts.
//   D  Checklist: the month as four steps (documents in, books match, close, pay by the due date), each ticked or flagged, the
//      buttons under the step you are on.
//   E  Where the VAT comes from: output VAT minus input VAT equals the result, as bars per section; a click shows that section's documents.
//   F  Documents first: the month's documents are the page, with a chip per section; the totals and the buttons stay in a bar below.

type Props = {
  version: 'D' | 'E' | 'F';
  vs: ReturnType<typeof useVatSummary>;
  vm: ReturnType<typeof useVatMonth>;
  status: { step: number; text: string };
  picker: ReactNode;
  tools: ReactNode;
  messages: ReactNode;
  actions: ReactNode;
  documents: ReactNode;
  part: (id: string) => { 'data-part': string };
};

export function VatMonthMore(p: Props) {
  return (
    <section className="page pk pk-wide ac">
      <p className="pk-kind">{tr('VAT month')}</p>
      <div {...p.part('title')}>{p.picker}</div>
      <div {...p.part('tools')}>{p.tools}</div>
      <div {...p.part('messages')}>{p.messages}</div>
      {p.version === 'D' ? <Checklist {...p} /> : p.version === 'E' ? <Sources {...p} /> : <DocsFirst {...p} />}
    </section>
  );
}

type Step = { key: string; title: string; text: string; state: 'done' | 'now' | 'todo' | 'bad'; body?: ReactNode };

function Checklist({ vs, vm, status, actions, documents, part }: Props) {
  const session = useSession();
  const s = vs.s;
  const v = vm.v;
  if (!s) return null;
  const badWarnings = s.warnings.filter((w) => w === 'partial_deduction' || w === 'before_vat_from').length;
  const diff = v?.differenceMinor ?? 0;
  const differs = diff !== 0;
  const closed = status.step >= 1 && !!vm.live && vm.live.journalStatus === 'posted';
  const waiting = !!vm.live && vm.live.journalStatus === 'draft';
  const paid = status.step === 2;
  const late = !!v && !paid && v.returnDueOn < todayIn();
  const steps: Step[] = [
    { key: 'docs', title: tr('The documents are in'), state: badWarnings ? 'bad' : 'done',
      text: badWarnings ? trf('{n} documents in this month; check the notes above.', { n: vs.docs.length }) : trf('{n} documents in this month.', { n: vs.docs.length }) },
    { key: 'match', title: tr('The books match the documents'), state: differs ? 'bad' : 'done',
      text: differs ? trf('They differ by {amount}. Check manual journals dated in this month.', { amount: vs.money(diff) }) : tr('Yes: the VAT in the books is the VAT on the documents.') },
    { key: 'close', title: tr('Close the month'), state: closed ? 'done' : waiting ? 'now' : v?.ended ? 'now' : 'todo',
      text: closed ? tr('Closed.') : waiting ? tr('The closing journal waits for approval.') : v?.ended ? tr('The month has ended: you can close it.') : tr('A month can be closed after it has ended.') },
    { key: 'pay', title: v ? trf('Pay by {date}', { date: formatDay(v.returnDueOn, session.org) }) : tr('Pay'), state: paid ? 'done' : late ? 'bad' : closed ? 'now' : 'todo',
      text: paid ? tr('Paid, or nothing to pay.') : vm.live ? trf('{left} left to pay.', { left: vs.money(vm.live.leftMinor) }) : `${s.dueMinor >= 0 ? tr('VAT due') : tr('VAT credit to carry forward')}: ${vs.money(Math.abs(s.dueMinor))}` },
  ];
  // The buttons go under the first step that is not done (closing or paying).
  const current = steps.find((x) => x.state !== 'done')?.key;
  const mark = { done: '✓', now: '→', todo: '', bad: '!' } as const;
  return (
    <>
      <ol className="vm-check" {...part('checklist')}>
        {steps.map((x, i) => (
          <li key={x.key} className={`vm-step ${x.state}`}>
            <span className="vm-step-n" aria-hidden="true">{mark[x.state] || i + 1}</span>
            <div>
              <p className="vm-step-t">{x.title}{x.state === 'bad' && x.key === 'pay' ? ` · ${tr('late')}` : ''}</p>
              <p className="vm-step-x">{x.text}</p>
              {x.key === current && (x.key === 'close' || x.key === 'pay') ? <div {...part('actions')}>{actions}</div> : null}
            </div>
          </li>
        ))}
      </ol>
      <div {...part('documents')}>{documents}</div>
    </>
  );
}

function Sources({ vs, actions, documents, part }: Props) {
  const s = vs.s;
  if (!s) return null;
  const rows = [
    ...s.sales.map((r) => ({ k: vs.key('sales', r.kind, r.rate), side: 'out' as const, label: r.kind === 'taxable' ? trf('Taxable sales at {rate}%', { rate: r.rate }) : tr(SALES_KIND[r.kind] ?? r.kind), tax: r.taxMinor })),
    ...s.purchases.map((r) => ({ k: vs.key('purchases', r.kind, 0), side: 'in' as const, label: tr(PURCHASE_KIND[r.kind] ?? r.kind), tax: r.deductibleTaxMinor })),
  ];
  const biggest = Math.max(1, s.outputTaxMinor, s.inputTaxMinor, ...rows.map((r) => Math.abs(r.tax)));
  const bar = (v: number) => <span className="tb-bar-track" aria-hidden="true"><span className="tb-bar" style={{ inlineSize: `${Math.max(v ? 1 : 0, (Math.abs(v) / biggest) * 100)}%` }} /></span>;
  const line = (label: ReactNode, v: number, strong = false, sign = '') => (
    <div className={`vm-src-row${strong ? ' strong' : ''}`}><span className="tb-bar-name">{label}</span>{bar(v)}<span className="tb-bar-v pk-num">{sign}{vs.money(Math.abs(v))}</span></div>
  );
  const group = (side: 'out' | 'in') => rows.filter((r) => r.side === side).map((r) => (
    <li key={r.k}>
      <button type="button" className={`tb-bar-row${vs.section === r.k ? ' on' : ''}`} aria-pressed={vs.section === r.k} onClick={() => (vs.section === r.k ? vs.setSection(null) : vs.pick(r.k))}>
        <span className="tb-bar-name">{r.label}</span>{bar(r.tax)}<span className="tb-bar-v pk-num">{vs.money(r.tax)}</span>
      </button>
    </li>
  ));
  return (
    <>
      <div className="vm-src" {...part('sum')}>
        {line(tr('Output VAT'), s.outputTaxMinor, true)}
        {line(tr('Input VAT deducted'), s.inputTaxMinor, true, s.inputTaxMinor ? '− ' : '')}
        {line(s.dueMinor >= 0 ? tr('VAT due') : tr('VAT credit to carry forward'), s.dueMinor, true, '= ')}
      </div>
      <div className="vm-src-groups" {...part('sections')}>
        <section><h2 className="pk-h2">{tr('Sales (output VAT)')}</h2>{rows.some((r) => r.side === 'out') ? <ul className="vm-src-list">{group('out')}</ul> : <p className="pk-muted">{tr('No sales in this period.')}</p>}</section>
        <section><h2 className="pk-h2">{tr('Purchases (input VAT)')}</h2>{rows.some((r) => r.side === 'in') ? <ul className="vm-src-list">{group('in')}</ul> : <p className="pk-muted">{tr('No purchases in this period.')}</p>}</section>
      </div>
      <p className="pk-muted">{tr('Click a section to see only its documents.')}</p>
      <div {...part('actions')}>{actions}</div>
      <div {...part('documents')}>{documents}</div>
    </>
  );
}

function DocsFirst({ vs, status, actions, documents, part }: Props) {
  const s = vs.s;
  if (!s) return null;
  const chips = [
    ...s.sales.map((r) => ({ k: vs.key('sales', r.kind, r.rate), label: r.kind === 'taxable' ? trf('Taxable sales at {rate}%', { rate: r.rate }) : tr(SALES_KIND[r.kind] ?? r.kind) })),
    ...s.purchases.map((r) => ({ k: vs.key('purchases', r.kind, 0), label: tr(PURCHASE_KIND[r.kind] ?? r.kind) })),
  ];
  return (
    <>
      <div className="tb-chips vm-chips" role="group" aria-label={tr('Section')} {...part('chips')}>
        <button type="button" className="tb-chip" aria-pressed={!vs.section} onClick={() => vs.setSection(null)}>{trf('All ({n})', { n: vs.docs.length })}</button>
        {chips.map((c) => <button key={c.k} type="button" className="tb-chip" aria-pressed={vs.section === c.k} onClick={() => vs.pick(c.k)}>{c.label}</button>)}
      </div>
      <div className="vm-docs" {...part('documents')}>{documents}</div>
      <div className="vm-sumbar" {...part('sum')}>
        <dl>
          <div><dt>{tr('Output VAT')}</dt><dd>{vs.money(s.outputTaxMinor)}</dd></div>
          <div><dt>{tr('Input VAT deducted')}</dt><dd>{vs.money(s.inputTaxMinor)}</dd></div>
          <div><dt>{s.dueMinor >= 0 ? tr('VAT due') : tr('VAT credit to carry forward')}</dt><dd><strong>{vs.money(Math.abs(s.dueMinor))}</strong></dd></div>
          <div><dt>{tr('Status')}</dt><dd>{status.text}</dd></div>
        </dl>
        <div {...part('actions')}>{actions}</div>
      </div>
    </>
  );
}
