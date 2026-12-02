import { useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { C2Th, cmoney, CreditExplain, CreditLine, daysFromNow, lastOrderOf, openOf, StatusPill, TelLink, todayIso, useC2 } from './c2shared';
import { cityName, personName, useSeller, useSort } from './shared';
import type { Customer } from '../../data';

// Customers, version I (round 2, from Ben's pick A): who to call today. The critique: "nothing says who to call today; the phone is
// plain text". So the page is a call list: late customers first (the longest late at the top), then the biggest balances. Each card
// has a big tap-to-call button, why to call (which invoices, how much, how late), what to say (filled in with the real amounts), and
// what came of the call (promised a date, no answer, done). The outcome stays on this page (no call log is built yet).
type Outcome = { kind: 'promised' | 'noAnswer' | 'done'; date?: string };
type Col = 'name' | 'owes' | 'last' | 'phone';
const TODAY_MAX = 5;

export function CustomersI({ d, go }: AltProps) {
  const { t, tn, ar } = useC2();
  const f = useFmt();
  const seller = useSeller();
  const [out, setOut] = useState<Record<string, Outcome>>({});
  const [promising, setPromising] = useState<string | null>(null);
  const [pDate, setPDate] = useState(todayIso());
  const [script, setScript] = useState<string | null>(null);
  const { s, by, press } = useSort<Col>('last');
  const lateOnes = d.customers.filter((c) => cmoney(c.id).late > 0).sort((a, b) => cmoney(b.id).days - cmoney(a.id).days || cmoney(b.id).late - cmoney(a.id).late);
  const rest = d.customers.filter((c) => cmoney(c.id).late === 0 && cmoney(c.id).bal > 0).sort((a, b) => cmoney(b.id).bal - cmoney(a.id).bal);
  const queue = [...lateOnes, ...rest].slice(0, Math.max(TODAY_MAX, lateOnes.length));
  const later = by(d.customers.filter((c) => !queue.includes(c)), (c, k) => (k === 'name' ? c.name : k === 'owes' ? cmoney(c.id).bal : k === 'phone' ? c.phone : lastOrderOf(d, c.id)?.createdAt ?? ''));
  const doneN = queue.filter((c) => out[c.id]).length;
  const lateSum = lateOnes.reduce((n, c) => n + cmoney(c.id).late, 0);
  const promisedSum = queue.filter((c) => out[c.id]?.kind === 'promised').reduce((n, c) => n + cmoney(c.id).late, 0);
  const set = (id: string, o: Outcome | null) => setOut((p) => { const n = { ...p }; if (o) n[id] = o; else delete n[id]; return n; });

  const whatToSay = (c: Customer) => {
    const m = cmoney(c.id);
    const open = openOf(d, c.id);
    const lateInv = open.filter((i) => i.status === 'overdue').sort((a, b) => a.due.localeCompare(b.due));
    const next = open.filter((i) => i.status !== 'overdue').sort((a, b) => a.due.localeCompare(b.due))[0];
    if (m.late > 0) return t('sayLate', { n: lateInv.length, who: c.contact.split(' ')[0] ?? c.contact, me: seller, list: lateInv.map((i) => i.number).join(t('listSep')) || '—', amount: whole(m.late), date: lateInv[0] ? f.date(lateInv[0].due) : '—' });
    return t('sayFriendly', { who: c.contact.split(' ')[0] ?? c.contact, me: seller, amount: whole(m.bal), date: next ? f.date(next.due) : '—' });
  };

  return (
    <div className="bx-page bx-wide xs-c2-page">
      <header data-part="bxcustomers.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers') }]} />
        <h1 className="bx-h1">{t('iTitle')}</h1>
        <p className="bx-muted xs-c2-lead">{t('iLead')}</p>
      </header>
      <section className="xs-c2-progress" data-part="bxcustomers.band" aria-label={t('iProgress')}>
        <div>
          <b className="xs-c2-progress-n">{t('calledOf', { n: doneN, of: queue.length })}</b>
          <span className="xs-c2-progress-track" aria-hidden="true"><span style={{ inlineSize: `${queue.length ? (doneN / queue.length) * 100 : 0}%` }} /></span>
        </div>
        <p>{t('iCouldBring', { amount: whole(lateSum), n: lateOnes.length })}{promisedSum > 0 ? <> <b className="xs-c2-good"><Icon name="check" size={12} />{t('iPromised', { amount: whole(promisedSum) })}</b></> : null}</p>
        {doneN ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setOut({})}>{t('startAgain')}</button> : null}
      </section>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcustomers.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remindAllLate')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/customers')}><Icon name="plus" size={16} />{t('newCustomer')}</button>
        <span className="bx-cmd-gap" />
        <span className="bx-small bx-muted">{t('iOrder')}</span>
      </div>
      <ol className="xs-c2-queue" data-part="bxcustomers.table" aria-label={t('iTitle')}>
        {queue.map((c, k) => {
          const m = cmoney(c.id);
          const o = out[c.id];
          const open = openOf(d, c.id);
          const lateInv = open.filter((i) => i.status === 'overdue');
          return (
            <li key={c.id} className={`xs-c2-call${m.late > 0 ? ' late' : ''}${o ? ' done' : ''}`}>
              <span className="xs-c2-call-n" aria-hidden="true">{k + 1}</span>
              <div className="xs-c2-call-who">
                <h2 className="bx-h3"><a href={`/bx/sales/customers/${c.id}`} onClick={(e) => { e.preventDefault(); go(`/bx/sales/customers/${c.id}`); }}>{c.name}</a></h2>
                <p className="bx-muted bx-small">{c.contact} · {cityName(c.city, ar)} · {t('spShort', { who: personName(m.sp, ar) })}</p>
                <StatusPill id={c.id} strong={m.late > 0} />
              </div>
              <div className="xs-c2-call-why">
                <p className="xs-c2-why-h">{t('whyCall')}</p>
                {m.late > 0 ? (
                  <p><b className="bx-bad">{t('lateWords', { amount: whole(m.late), n: m.days })}</b>. {tn('lateInvN', lateInv.length, { list: lateInv.map((i) => i.number).join(t('listSep')) })}</p>
                ) : (
                  <p>{t('bigBalance', { amount: whole(m.bal) })} {open[0] ? t('nextDue', { n: Math.max(0, daysFromNow([...open].sort((a, b) => a.due.localeCompare(b.due))[0]!.due)) }) : null}</p>
                )}
                <CreditLine id={c.id} meter={false} />
                <button type="button" className="xs-c2-linkbtn" aria-expanded={script === c.id} onClick={() => setScript(script === c.id ? null : c.id)}>{t('whatToSay')}</button>
                {script === c.id ? <blockquote className="xs-c2-say">{whatToSay(c)}</blockquote> : null}
              </div>
              <div className="xs-c2-call-act">
                <TelLink phone={c.phone} big label={<span>{t('callWho', { who: c.contact.split(' ')[0] ?? c.contact })} · <bdi className="xs-c2-callnum">{c.phone}</bdi></span>} />
                {o ? (
                  <p className="xs-c2-outcome" role="status">
                    <Icon name={o.kind === 'noAnswer' ? 'clock' : 'check'} size={14} />
                    {o.kind === 'promised' ? t('outPromised', { date: f.date(o.date ?? todayIso()) }) : o.kind === 'noAnswer' ? t('outNoAnswer') : t('outDone')}
                    <button type="button" className="xs-c2-linkbtn" onClick={() => set(c.id, null)}>{t('undo')}</button>
                  </p>
                ) : promising === c.id ? (
                  <div className="xs-c2-promise">
                    <label><span>{t('promisedOn')}</span><DateInput value={pDate} min={todayIso()} onChange={(e) => setPDate(e.target.value)} aria-label={t('promisedOn')} /></label>
                    <button type="button" className="bx-btn bx-btn-yes" onClick={() => { set(c.id, { kind: 'promised', date: pDate }); setPromising(null); }}>{t('save')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPromising(null)}>{t('cancel')}</button>
                  </div>
                ) : (
                  <div className="xs-c2-outs" role="group" aria-label={t('howWent')}>
                    {m.late > 0 ? <button type="button" className="bx-btn" onClick={() => { setPDate(todayIso()); setPromising(c.id); }}>{t('btnPromised')}</button> : <button type="button" className="bx-btn" onClick={() => set(c.id, { kind: 'done' })}>{t('btnDone')}</button>}
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => set(c.id, { kind: 'noAnswer' })}>{t('btnNoAnswer')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remindShort')}</button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="bx-small bx-muted">{t('outcomeNote')}</p>
      <section className="bx-panel" data-part="bxcustomers.side" aria-label={t('canWait')}>
        <h2 className="bx-h3 xs-c2-pad">{t('canWait')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xs-c2-table">
            <thead><tr>
              <C2Th col="name" s={s} press={press} label={t('hCustomer')} text />
              <C2Th col="owes" s={s} press={press} label={t('hOwes')} full={t('hOwesFull')} num />
              <C2Th col="last" s={s} press={press} label={t('hLast')} full={t('hLastFull')} />
              <C2Th col="phone" s={s} press={press} label={t('hPhone')} text />
            </tr></thead>
            <tbody>{later.map((c) => { const lo = lastOrderOf(d, c.id); return (
              <tr key={c.id}>
                <td><a href={`/bx/sales/customers/${c.id}`} className="xs-c2-name" onClick={(e) => { e.preventDefault(); go(`/bx/sales/customers/${c.id}`); }}>{c.name}</a></td>
                <td className="bx-num">{whole(cmoney(c.id).bal)}</td>
                <td className="xs-c2-nowrap">{lo ? f.date(lo.createdAt) : '—'}</td>
                <td><TelLink phone={c.phone} /></td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        {!later.length ? <p className="bx-empty">{t('nobodyElse')}</p> : null}
      </section>
      <CreditExplain />
    </div>
  );
}
