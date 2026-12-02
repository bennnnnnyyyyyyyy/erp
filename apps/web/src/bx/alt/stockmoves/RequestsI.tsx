import { useState } from 'react';
import { itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import { useFmt } from '../../Shell';
import type { AltProps } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { Badge, daysAgo, gateOf, hoursBetween, itemName, ME, person, RQ, wh } from './common';
import { allReqs, reasonOf, type XReq } from './facts';
import { Ic, ReqActs, RQ_RANK, SCrumbs, shortLines, SLink, SNote, unitsOf, useAct, useS, useSpan, within } from './s2rshared';

// Stock requests I (2 Dec 2026, round 2): "my queue". The page answers two questions for the signed-in person: what must I decide or
// issue now, and where are the things I asked for. The decision rows are compact (Ben: "pill too tall") and open in place to show
// the stock check before deciding. The rule (nobody approves their own) is said once, where it stops someone: on their own requests.

type K = 'number' | 'date' | 'units' | 'status' | 'took';

export function RequestsI({ d, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const span = useSpan();
  const { msg, run, busy } = useAct(reload);
  const [open, setOpen] = useState<string | null>(null);
  const { s, by, press } = useSort<K>('date');
  const all = allReqs(d);
  const decide = all.filter((r) => gateOf(r) === 'decide');
  const issue = all.filter((r) => !r.past && r.status === 'approved');
  const waitingOthers = all.filter((r) => gateOf(r) === 'own');
  const mine = all.filter((r) => r.requesterId === ME);
  const took = (r: XReq) => hoursBetween(r.createdAt, r.decidedAt);
  const mineRows = by(mine, (r, k) => (k === 'number' ? r.number : k === 'units' ? unitsOf(r.lines) : k === 'status' ? RQ_RANK[r.status] ?? 9 : k === 'took' ? took(r) ?? -1 : r.createdAt));
  const myDecisions = all.filter((r) => r.decidedBy === ME && r.decidedAt && within(r.decidedAt, 60));
  const myYes = myDecisions.filter((r) => r.status !== 'rejected').length;

  const row = (r: XReq, kind: 'decide' | 'issue' | 'own') => {
    const isOpen = open === r.id;
    const short = shortLines(d, r);
    return (
      <li key={r.id} className={`xs2r-qrow xs2r-q-${kind}`}>
        <div className="xs2r-qline">
          <button type="button" className="xs2r-twist" aria-expanded={isOpen} aria-label={t('lookCloser', { n: r.number })} onClick={() => setOpen(isOpen ? null : r.id)}><span aria-hidden="true">{isOpen ? '−' : '+'}</span></button>
          <div className="xs2r-qtext">
            <p><SLink to={`/bx/stock/requests/${r.id}`} go={go} className="xs2r-strong">{r.number}</SLink> <span className="bx-muted">· {person(r.requesterId, ar, r.requesterName)} · {wh(d, r.warehouseId)} · {t('waitingDays', { n: daysAgo(r.createdAt) })}</span></p>
            <p className="xs2r-small">{r.lines.map((l, i) => <span key={`${l.itemId}${i}`} className="xs2r-qitem"><b>{l.qty} {itemOf(d, l.itemId)?.uom}</b> {itemName(d, l.itemId, ar)}</span>)}<span className="bx-muted"> · {reasonOf(r, ar)}</span></p>
          </div>
          {short.length ? <span className="xs2r-small bx-bad xs2r-nowrap">✕ {t('shortN', { n: short.length })}</span> : <span className="xs2r-small bx-good xs2r-nowrap">✓ {t('allThere')}</span>}
          <ReqActs r={r} run={run} busy={busy} compact />
        </div>
        {isOpen ? (
          <table className="bx-table xs2r-inner">
            <thead><tr><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('asked')}</th><th scope="col" className="bx-num">{t('onHandHere')}</th><th scope="col" className="bx-num">{t('after')}</th><th scope="col">{t('otherWh')}</th></tr></thead>
            <tbody>{r.lines.map((l, i) => {
              const here = onHand(d, l.itemId, r.warehouseId);
              const others = d.warehouses.filter((w) => w.id !== r.warehouseId).map((w) => `${wh(d, w.id)}: ${onHand(d, l.itemId, w.id)}`).join(' · ');
              return <tr key={`${l.itemId}${i}`}><td>{itemName(d, l.itemId, ar)}</td><td className="bx-num">{l.qty}</td><td className="bx-num">{here}</td><td className={`bx-num${here - l.qty < 0 ? ' bx-bad' : ''}`}>{here - l.qty < 0 ? `✕ ${here - l.qty}` : here - l.qty}</td><td className="bx-muted xs2r-small">{others || '—'}</td></tr>;
            })}</tbody>
          </table>
        ) : null}
      </li>
    );
  };

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('reqsTitle') }]} />
      <header className="xs2r-head" data-part="bxrequests.title">
        <div>
          <p className="bx-kicker">{t('myQueue')}</p>
          <h1 className="bx-h1">{t('reqsTitle')}</h1>
          <p className="xs2r-sub">{t('queueSentence', { who: person(ME, ar) })}</p>
        </div>
        <div className="xs2r-acts" data-part="bxrequests.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/newRequest')}><Icon name="plus" size={16} />{t('askStock')}</button>
        </div>
      </header>
      <SNote msg={msg} />
      <div className="xs2r-split">
        <div className="xs2r-main">
          <section className={`bx-panel xs2r-queue${decide.length ? ' xs2r-hot' : ''}`} data-part="bxrequests.band">
            <h2 className="bx-h3 xs2r-qh"><Ic name="alert" />{t('mustDecide')}: {decide.length}</h2>
            {decide.length ? <ol className="xs2r-qlist">{decide.map((r) => row(r, 'decide'))}</ol> : <p className="bx-muted xs2r-pad">{t('noneToDecide')}</p>}
          </section>
          <section className="bx-panel xs2r-queue" data-part="bxrequests.views">
            <h2 className="bx-h3 xs2r-qh"><Ic name="truck" />{t('mustIssue')}: {issue.length}</h2>
            {issue.length ? <ol className="xs2r-qlist">{issue.map((r) => row(r, 'issue'))}</ol> : <p className="bx-muted xs2r-pad">{t('noneToIssue')}</p>}
          </section>
          {waitingOthers.length ? (
            <section className="bx-panel xs2r-queue">
              <h2 className="bx-h3 xs2r-qh"><Ic name="user" />{t('waitOthers')}: {waitingOthers.length}</h2>
              <p className="bx-small bx-muted xs2r-pad">{t('ownLong')}</p>
              <ol className="xs2r-qlist">{waitingOthers.map((r) => row(r, 'own'))}</ol>
            </section>
          ) : null}
          <section className="bx-panel xs2r-tablewrap" data-part="bxrequests.table">
            <h2 className="bx-h3 xs2r-pad">{t('whatIAsked')}: {mine.length}</h2>
            <table className="bx-table xs2r-table">
              <thead><tr>
                <SortTh col="number" s={s} press={press} label={t('colNo')} text />
                <th scope="col">{t('colWhat')}</th>
                <SortTh col="units" s={s} press={press} label={t('units')} num />
                <SortTh col="date" s={s} press={press} label={t('date')} />
                <SortTh col="took" s={s} press={press} label={t('colTook')} num />
                <SortTh col="status" s={s} press={press} label={t('status')} text />
              </tr></thead>
              <tbody>{mineRows.map((r) => (
                <tr key={r.id} className={r.past ? 'xs2r-past' : undefined}>
                  <td><SLink to={`/bx/stock/requests/${r.id}`} go={go} className="xs2r-strong">{r.number}</SLink></td>
                  <td><div className="xs2r-clip" title={reasonOf(r, ar)}>{r.lines.map((l) => itemName(d, l.itemId, ar)).join(', ')}</div><div className="xs2r-small bx-muted xs2r-clip">{reasonOf(r, ar)}</div></td>
                  <td className="bx-num">{unitsOf(r.lines)}</td>
                  <td className="xs2r-nowrap">{f.date(r.createdAt)}</td>
                  <td className="bx-num xs2r-nowrap" title={t('tookHint')}>{span(took(r))}</td>
                  <td className="xs2r-nowrap"><Badge map={RQ} s={r.status} /></td>
                </tr>
              ))}</tbody>
            </table>
            {mine.length ? null : <p className="bx-muted xs2r-pad">{t('nothingHere')}</p>}
          </section>
        </div>
        <aside className="xs2r-side" data-part="bxrequests.side">
          <section className="bx-panel xs2r-pad">
            <h2 className="bx-h3">{t('myDecisions')}</h2>
            <p className="xs2r-big">{myDecisions.length}</p>
            <p className="bx-small">{t('myDecisionsWords', { yes: myYes, no: myDecisions.length - myYes })}</p>
            <ul className="xs2r-mini">{myDecisions.slice(0, 5).map((r) => <li key={r.id}><SLink to={`/bx/stock/requests/${r.id}`} go={go}>{r.number}</SLink><span className="bx-muted">{f.date(r.decidedAt!)}</span><Badge map={RQ} s={r.status} /></li>)}</ul>
          </section>
          <section className="bx-panel xs2r-pad">
            <h2 className="bx-h3">{t('ruleTitle')}</h2>
            <p className="bx-small">{t('ruleOnce')}</p>
            <p className="bx-small bx-muted">{t('historyNote')}</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
