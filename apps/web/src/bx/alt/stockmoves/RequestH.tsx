import { useState } from 'react';
import { act, itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useCompanyName } from '../kit';
import { gateOf, itemName, person, wh } from './common';
import { allReqs, reasonOf } from './facts';
import { Missing, PrevNext } from './RequestG';
import { ReqActs, SCrumbs, SNote, unitsOf, useAct, useS } from './s2rshared';

// A stock request H (2 Dec 2026, round 2): the paper. The page is the issue slip the warehouse picks from: the company, the number,
// who asked, the lines with a box to tick for each one picked, and lines to sign. A stamp says whether it may be picked. The one
// action sits above the paper: decide while it waits; once approved, tick each line as it is picked, then Issue (the real call).

export function RequestH({ d, id, go, reload }: AltProps) {
  const { t, ar } = useS();
  const tt = useT();
  const f = useFmt();
  const company = useCompanyName() || tt.t('sampleCompany');
  const { msg, run, busy } = useAct(reload);
  const [ticks, setTicks] = useState<Record<string, boolean>>({});
  const list = allReqs(d);
  const r = list.find((x) => x.id === id);
  if (!r) return <Missing go={go} />;
  const g = gateOf(r);
  const canPick = !r.past && r.status === 'approved';
  const key = (i: number) => `${r.id}:${i}`;
  const picked = r.lines.filter((_, i) => ticks[key(i)]).length;
  const allPicked = picked === r.lines.length;
  const stamp = r.status === 'submitted' ? t('stampWait') : r.status === 'approved' ? t('stampPick') : r.status === 'issued' ? t('stampIssued') : r.status === 'rejected' ? t('stampRejected') : t('stampCancelled');
  const stampTone = r.status === 'approved' ? 'ok' : r.status === 'issued' ? 'done' : r.status === 'submitted' ? 'warn' : 'bad';

  return (
    <div className="bx-page bx-wide xs2r-page">
      <div className="xs2r-noprint">
        <SCrumbs go={go} items={[{ label: t('reqsTitle'), to: '/bx/stock/requests' }, { label: r.number }]} />
      </div>
      <header className="xs2r-head xs2r-noprint" data-part="bxrequest.actions">
        <div className="xs2r-paperbar">
          {canPick ? (
            <>
              <p className="xs2r-say">{t('pickedOf', { n: picked, all: r.lines.length })}</p>
              <button type="button" className="bx-btn bx-btn-primary" disabled={busy || !allPicked} onClick={() => void run(() => act.issue(r.id), t('issuedMsg', { n: r.number }))}><Icon name="truck" size={16} />{t('issueGoods')}</button>
              {allPicked ? null : <span className="xs2r-small bx-muted">{t('tickFirst')}</span>}
            </>
          ) : (
            <>
              <p className="xs2r-say">{r.status === 'submitted' ? (g === 'decide' ? t('slipDecide') : t('slipNotYet')) : t('barDone')}</p>
              <ReqActs r={r} run={run} busy={busy} />
            </>
          )}
        </div>
        <div className="xs2r-acts">
          <button type="button" className="bx-btn" onClick={() => window.print()}><Icon name="print" size={16} />{t('print')}</button>
          <PrevNext list={list} id={r.id} go={go} />
        </div>
      </header>
      <div className="xs2r-noprint"><SNote msg={msg} /></div>

      <article className="xs2r-paper" aria-label={t('slipTitle')}>
        <header className="xs2r-paper-head" data-part="bxrequest.title">
          <div>
            <p className="xs2r-company">{company}</p>
            <h1 className="xs2r-paper-h">{t('slipTitle')}</h1>
          </div>
          <div className="xs2r-paper-no">
            <p className="xs2r-mono">{r.number}</p>
            <p className="xs2r-small">{f.date(r.createdAt)}</p>
            <p className={`xs2r-stamp xs2r-stamp-${stampTone}`}>{stamp}</p>
          </div>
        </header>
        <dl className="xs2r-paper-facts" data-part="bxrequest.general">
          <div><dt>{t('fromStore')}</dt><dd>{wh(d, r.warehouseId)}</dd></div>
          <div><dt>{t('askedBy')}</dt><dd>{person(r.requesterId, ar, r.requesterName)}</dd></div>
          <div><dt>{t('reason')}</dt><dd>{reasonOf(r, ar)}</dd></div>
        </dl>
        <table className="xs2r-paper-table" data-part="bxrequest.lines">
          <thead><tr><th scope="col">#</th><th scope="col">{t('code')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('asked')}</th><th scope="col" className="bx-num" title={t('onHandHereLong')}>{t('onShelf')}</th><th scope="col" className="xs2r-c">{t('picked')}</th></tr></thead>
          <tbody>{r.lines.map((l, i) => {
            const it = itemOf(d, l.itemId);
            const on = !!ticks[key(i)] || r.status === 'issued';
            return (
              <tr key={key(i)}>
                <td>{i + 1}</td>
                <td className="xs2r-mono">{it?.sku}</td>
                <td>{itemName(d, l.itemId, ar)}</td>
                <td className="bx-num xs2r-nowrap"><b>{l.qty}</b> {it?.uom}</td>
                <td className="bx-num">{onHand(d, l.itemId, r.warehouseId)}</td>
                <td className="xs2r-c">
                  {canPick ? <button type="button" className="xs2r-tick" aria-pressed={on} aria-label={t('tickLine', { n: i + 1 })} onClick={() => setTicks({ ...ticks, [key(i)]: !on })}>{on ? '✓' : ''}</button> : <span className="xs2r-tick xs2r-tick-off" aria-label={on ? t('picked') : t('notPicked')}>{on ? '✓' : ''}</span>}
                </td>
              </tr>
            );
          })}</tbody>
          <tfoot><tr><th scope="row" colSpan={3}>{t('total')}</th><td className="bx-num"><b>{unitsOf(r.lines)}</b></td><td /><td /></tr></tfoot>
        </table>
        <div className="xs2r-signs">
          <div><span className="xs2r-signline">{person(r.requesterId, ar, r.requesterName)}</span><span className="xs2r-small">{t('signAsked')}</span></div>
          <div><span className="xs2r-signline">{r.decidedBy ? person(r.decidedBy, ar) : ''}</span><span className="xs2r-small">{t('signApproved')}</span></div>
          <div><span className="xs2r-signline" /><span className="xs2r-small">{t('signPicked')}</span></div>
          <div><span className="xs2r-signline" /><span className="xs2r-small">{t('signReceived')}</span></div>
        </div>
        <p className="xs2r-small xs2r-paper-foot">{t('slipFoot')}</p>
      </article>
      {r.past ? <p className="bx-small bx-muted xs2r-noprint">{t('historyNote')}</p> : null}
    </div>
  );
}
