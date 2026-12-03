import { useState } from 'react';
import { DateInput } from '../../../components/DateInput';
import { type Customer, SAMPLE } from '../../data';
import { useLiveSales } from '../../live/sales';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { Crumbs } from '../../ui';
import type { AltProps } from '../kit';
import { CreditLine, StatusPill, TelLink } from './c2shared';
import { allInvoices, cityName, facts, Lnk, personName, useSeller, useSort } from './shared';
import { Chips, Day, daysAway, S3Th, todayIso, useS3 } from './s3shared';

// "Who to call today" (bxcollect, version A; Ben, 2 Dec 2026: "I should be there but in another page"). The call list that was
// customers I is now its own page, linked from the customers list and back. Who owes us late money comes first (the longest late on
// top), then the biggest balances, up to five calls a day. Each card says why to call (which invoices, how much, how late), what to
// say (filled in with the real amounts), has a big tap-to-call button and keeps what came of the call. Each salesperson can see only
// their own calls. Outcomes stay on this page only: no call log is built yet (said on the page).
type Outcome = { kind: 'promised' | 'noAnswer' | 'done'; date?: string };
type Col = 'name' | 'owes' | 'next' | 'last';
const TODAY_MAX = 5;

export function CollectA({ d, go }: AltProps) {
  // Real data: draws again when the open items come (bx/live/sales.ts). Salespeople and credit limits are sample-only (hidden there).
  useLiveSales();
  const { t, ar, f } = useS3();
  const seller = useSeller();
  const [who, setWho] = useState('all');
  const [out, setOut] = useState<Record<string, Outcome>>({});
  const [promising, setPromising] = useState<string | null>(null);
  const [pDate, setPDate] = useState(todayIso());
  const [say, setSay] = useState<string | null>(null);
  const { s, by, press } = useSort<Col>('last');
  const inv = allInvoices(d);
  const openOf = (id: string) => inv.filter((i) => i.customerId === id && i.status !== 'paid');
  const bal = (id: string) => facts(id)?.balanceMinor ?? 0;
  const late = (id: string) => facts(id)?.overdueMinor ?? 0;
  const days = (id: string) => (late(id) > 0 ? facts(id)?.daysLate ?? 0 : 0);
  const sp = (id: string) => facts(id)?.salesperson ?? '';
  const people = [...new Set(d.customers.map((c) => sp(c.id)).filter(Boolean))].sort();
  const mine = d.customers.filter((c) => who === 'all' || sp(c.id) === who);
  const lateOnes = mine.filter((c) => late(c.id) > 0).sort((a, b) => days(b.id) - days(a.id) || late(b.id) - late(a.id));
  const big = mine.filter((c) => late(c.id) === 0 && bal(c.id) > 0).sort((a, b) => bal(b.id) - bal(a.id));
  const queue = [...lateOnes, ...big].slice(0, Math.max(TODAY_MAX, lateOnes.length));
  const nextDue = (id: string) => openOf(id).filter((i) => i.status !== 'overdue').sort((a, b) => a.due.localeCompare(b.due))[0]?.due ?? '';
  const lastAt = (id: string) => d.orders.filter((o) => o.customerId === id && o.status !== 'cancelled').reduce((m, o) => (o.createdAt > m ? o.createdAt : m), '');
  const later = by(mine.filter((c) => !queue.includes(c)), (c, k) => (k === 'name' ? c.name : k === 'owes' ? bal(c.id) : k === 'next' ? -(nextDue(c.id) ? new Date(nextDue(c.id)).getTime() : 0) : lastAt(c.id)));
  const doneN = queue.filter((c) => out[c.id]).length;
  const lateSum = lateOnes.reduce((n, c) => n + late(c.id), 0);
  const promised = queue.filter((c) => out[c.id]?.kind === 'promised').reduce((n, c) => n + late(c.id), 0);
  const set = (id: string, o: Outcome | null) => setOut((p) => { const n = { ...p }; if (o) n[id] = o; else delete n[id]; return n; });
  const first = (c: Customer) => c.contact.split(' ')[0] ?? c.contact;
  const words = (c: Customer) => {
    const open = openOf(c.id);
    const lateInv = open.filter((i) => i.status === 'overdue').sort((a, b) => a.due.localeCompare(b.due));
    if (late(c.id) > 0) return t('sayLate', { who: first(c), me: seller, list: lateInv.map((i) => i.number).join(t('listSep')) || '—', amount: whole(late(c.id)), date: lateInv[0] ? f.date(lateInv[0].due) : '—' });
    const nd = nextDue(c.id);
    return t('sayFriendly', { who: first(c), me: seller, amount: whole(bal(c.id)), date: nd ? f.date(nd) : '—' });
  };

  return (
    <div className="bx-page bx-wide xs3-page">
      <header data-part="bxcollect.title">
        <Crumbs go={go} items={[{ label: t('home'), to: '/bx' }, { label: t('sales') }, { label: t('customers'), to: '/bx/sales/customers' }, { label: t('collectTitle') }]} />
        <div className="xs3-titlerow">
          <h1 className="bx-h1">{t('collectTitle')}</h1>
          <span className="bx-cmd-gap" />
          <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/customers')}><Icon name="list" size={16} />{t('allCustomers')}</button>
        </div>
        <p className="bx-muted xs3-lead">{t('collectLead')}</p>
      </header>
      <section className="bx-panel xs3-progress" data-part="bxcollect.band" aria-label={t('progress')}>
        <div className="xs3-progress-top">
          <b className="xs3-progress-n">{t('calledOf', { n: doneN, of: queue.length })}</b>
          <span className="xs3-track" aria-hidden="true"><span style={{ inlineSize: `${queue.length ? (doneN / queue.length) * 100 : 0}%` }} /></span>
          {doneN ? <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setOut({})}>{t('startAgain')}</button> : null}
        </div>
        <p className="xs3-says">
          {lateOnes.length ? t('couldBring', { amount: whole(lateSum), n: lateOnes.length }) : t('nobodyLate')}
          {promised > 0 ? <> <b className="xs3-good"><span className="xs3-ico"><Icon name="check" size={12} /></span>{t('promisedSum', { amount: whole(promised) })}</b></> : null}
        </p>
      </section>
      <div className="bx-cmd" role="toolbar" aria-label={t('actions')} data-part="bxcollect.actions">
        <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={16} />{t('remindAllLate')}</button>
        <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/sales/invoices')}><Icon name="file" size={16} />{t('invoices')}</button>
        <span className="bx-cmd-gap" />
        {SAMPLE ? <div data-part="bxcollect.filters">
          <Chips<string> label={t('whoseCalls')} value={who} set={setWho} items={[
            { k: 'all', label: t('everyone') },
            ...people.map((p) => ({ k: p, label: personName(p, ar), n: d.customers.filter((c) => sp(c.id) === p && (late(c.id) > 0 || bal(c.id) > 0)).length })),
          ]} />
        </div> : null}
      </div>
      <ol className="xs3-queue" data-part="bxcollect.table" aria-label={t('collectTitle')}>
        {queue.map((c, k) => {
          const o = out[c.id];
          const lateInv = openOf(c.id).filter((i) => i.status === 'overdue');
          const nd = nextDue(c.id);
          return (
            <li key={c.id} className={`xs3-call${late(c.id) > 0 ? ' xs3-call-late' : ''}${o ? ' xs3-call-done' : ''}`}>
              <span className="xs3-call-n" aria-hidden="true">{k + 1}</span>
              <div className="xs3-call-who">
                <h2 className="bx-h3"><Lnk to={`/bx/sales/customers/${c.id}`} go={go}>{c.name}</Lnk></h2>
                {SAMPLE ? <p className="bx-muted bx-small">{c.contact} · {cityName(c.city, ar)} · {t('spShort', { who: personName(sp(c.id), ar) })}</p> : <p className="bx-muted bx-small">{[c.contact, cityName(c.city, ar)].filter(Boolean).join(' · ')}</p>}
                <StatusPill id={c.id} strong={late(c.id) > 0} />
              </div>
              <div className="xs3-call-why">
                <p className="xs3-mini-h">{t('whyCall')}</p>
                {late(c.id) > 0 ? (
                  <p><b className="bx-bad">{t('lateWords', { amount: whole(late(c.id)), n: days(c.id) })}</b>{' '}
                    {lateInv.length ? <>{t('onInvoices')} {lateInv.map((i, n) => <span key={i.id}>{n ? t('listSep') : ''}<Lnk to={`/bx/sales/invoices/${i.id}`} go={go}>{i.number}</Lnk></span>)}</> : null}
                  </p>
                ) : (
                  <p>{t('bigBalance', { amount: whole(bal(c.id)) })} {nd ? <>{t('nextDueOn')} <Day iso={nd} /> ({daysAway(nd) <= 0 ? t('dueToday') : t('dueInDays', { n: daysAway(nd) })}).</> : null}</p>
                )}
                {SAMPLE ? <CreditLine id={c.id} meter={false} /> : null}
                <button type="button" className="xs3-linkbtn" aria-expanded={say === c.id} onClick={() => setSay(say === c.id ? null : c.id)}>{t('whatToSay')}</button>
                {say === c.id ? <blockquote className="xs3-say">{words(c)}</blockquote> : null}
              </div>
              <div className="xs3-call-act">
                {c.phone?.trim() ? <TelLink phone={c.phone} big label={<span>{t('callWho', { who: first(c) })} · <bdi>{c.phone}</bdi></span>} /> : <span className="bx-muted bx-small">{t('noPhone')}</span>}
                {o ? (
                  <p className="xs3-outcome" role="status">
                    <span className="xs3-ico"><Icon name={o.kind === 'noAnswer' ? 'clock' : 'check'} size={14} /></span>
                    {o.kind === 'promised' ? t('outPromised', { date: f.date(o.date ?? todayIso()) }) : o.kind === 'noAnswer' ? t('outNoAnswer') : t('outDone')}
                    <button type="button" className="xs3-linkbtn" onClick={() => set(c.id, null)}>{t('undo')}</button>
                  </p>
                ) : promising === c.id ? (
                  <div className="xs3-promise">
                    <label><span>{t('promisedOn')}</span><DateInput value={pDate} min={todayIso()} onChange={(e) => setPDate(e.target.value)} aria-label={t('promisedOn')} /></label>
                    <button type="button" className="bx-btn bx-btn-yes" onClick={() => { set(c.id, { kind: 'promised', date: pDate }); setPromising(null); }}>{t('save')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => setPromising(null)}>{t('cancel')}</button>
                  </div>
                ) : (
                  <div className="xs3-outs" role="group" aria-label={t('howWent')}>
                    {late(c.id) > 0 ? <button type="button" className="bx-btn" onClick={() => { setPDate(todayIso()); setPromising(c.id); }}>{t('btnPromised')}</button> : <button type="button" className="bx-btn" onClick={() => set(c.id, { kind: 'done' })}>{t('btnDone')}</button>}
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => set(c.id, { kind: 'noAnswer' })}>{t('btnNoAnswer')}</button>
                    <button type="button" className="bx-btn bx-btn-ghost" onClick={() => go('/bx/soon/remind')}><Icon name="send" size={14} />{t('remindShort')}</button>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      {!queue.length ? <p className="bx-empty">{t('nobodyToCall')}</p> : null}
      <p className="bx-small bx-muted">{t('outcomeNote')}</p>
      <section className="bx-panel" data-part="bxcollect.side" aria-labelledby="xs3-canwait">
        <h2 className="bx-h3 xs3-pad" id="xs3-canwait">{t('canWait')}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xs3-table">
            <thead><tr>
              <S3Th col="name" s={s} press={press} label={t('hCustomer')} text />
              <S3Th col="owes" s={s} press={press} label={t('hOwes')} full={t('hOwesFull')} num />
              <S3Th col="next" s={s} press={press} label={t('hNextDue')} full={t('hNextDueFull')} />
              <S3Th col="last" s={s} press={press} label={t('hLast')} full={t('hLastFull')} />
              <th scope="col">{t('hPhone')}</th>
            </tr></thead>
            <tbody>{later.map((c) => { const lo = lastAt(c.id); const nd = nextDue(c.id); return (
              <tr key={c.id}>
                <td><Lnk to={`/bx/sales/customers/${c.id}`} go={go} className="xs3-name">{c.name}</Lnk></td>
                <td className="bx-num">{bal(c.id) ? whole(bal(c.id)) : <span className="bx-muted">{t('owesNothing')}</span>}</td>
                <td>{nd ? <Day iso={nd} /> : <span className="bx-muted">—</span>}</td>
                <td>{lo ? <Day iso={lo} /> : <span className="bx-muted">—</span>}</td>
                <td>{c.phone?.trim() ? <TelLink phone={c.phone} /> : '—'}</td>
              </tr>
            ); })}</tbody>
          </table>
        </div>
        {!later.length ? <p className="bx-empty">{t('nobodyElse')}</p> : null}
      </section>
      {SAMPLE ? <p className="bx-small bx-muted">{t('creditSample')}</p> : null}
    </div>
  );
}
