import { useFmt, whole } from '../../Shell';
import { itemOf, onHand } from '../../data';
import { Icon } from '../../icons';
import type { AltProps } from '../kit';
import { Badge, gateOf, itemName, ME, person, RQ, wh } from './common';
import { allReqs, reasonOf, type XReq } from './facts';
import { Ic, ReqActs, SCrumbs, SLink, SNote, unitsOf, useAct, useS, valueOf } from './s2rshared';

// A stock request G (2 Dec 2026, round 2): Ben's pick A, fixed. Ben (1 Dec): "why do I see 2 approve and twice the wording for the
// OUT-0002 and the rules". G shows the number once (the title), the decision in one place (a bar right under the title), and the
// rule once, short, beside the buttons. Who asked and who may decide are said in words. The steps run across the top.

export function Missing({ go }: { go: AltProps['go'] }) {
  const { t } = useS();
  return <div className="bx-page"><p className="bx-note bx-note-bad">{t('notFound')}</p><button type="button" className="bx-btn" onClick={() => go('/bx/stock/requests')}>{t('backToList')}</button></div>;
}

/** Earlier and later request, for moving through the list without going back. */
export function PrevNext({ list, id, go }: { list: XReq[]; id: string; go: AltProps['go'] }) {
  const { t, ar } = useS();
  const i = list.findIndex((r) => r.id === id);
  const prev = i > 0 ? list[i - 1] : undefined;
  const next = i >= 0 && i < list.length - 1 ? list[i + 1] : undefined;
  return (
    <nav className="xs2r-pn" aria-label={t('moveThrough')}>
      <button type="button" className="bx-btn bx-btn-ghost xs2r-btn-sm" disabled={!prev} onClick={() => prev && go(`/bx/stock/requests/${prev.id}`)} aria-label={t('newer')}><Icon name={ar ? 'chevEnd' : 'chevStart'} size={14} /></button>
      <span className="bx-small bx-muted">{t('nOfAll', { n: i + 1, all: list.length })}</span>
      <button type="button" className="bx-btn bx-btn-ghost xs2r-btn-sm" disabled={!next} onClick={() => next && go(`/bx/stock/requests/${next.id}`)} aria-label={t('older')}><Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button>
    </nav>
  );
}

export function RequestG({ d, id, go, reload }: AltProps) {
  const { t, ar } = useS();
  const f = useFmt();
  const { msg, run, busy } = useAct(reload);
  const list = allReqs(d);
  const r = list.find((x) => x.id === id);
  if (!r) return <Missing go={go} />;
  const g = gateOf(r);
  const asker = person(r.requesterId, ar, r.requesterName);
  const steps = [
    { k: 'stepAsked' as const, done: true, at: r.createdAt, by: asker },
    { k: r.status === 'rejected' ? ('stepRejected' as const) : ['approved', 'issued'].includes(r.status) ? ('stepDecided' as const) : ('stepDecide' as const), done: ['approved', 'issued', 'rejected'].includes(r.status), at: r.decidedAt ?? null, by: r.decidedBy ? person(r.decidedBy, ar) : null, bad: r.status === 'rejected' },
    { k: r.status === 'issued' ? ('stepIssued' as const) : ('stepIssue' as const), done: r.status === 'issued', at: r.issuedAt ?? null, by: null },
  ];
  const nowAt = r.status === 'rejected' || r.status === 'cancelled' ? -1 : steps.findIndex((s) => !s.done);
  const whoDecides = g === 'decide' ? t('decidesYou', { me: person(ME, ar) }) : g === 'own' ? t('decidesOther') : r.decidedBy ? person(r.decidedBy, ar) : t('aManager');
  const barText = r.status === 'submitted' ? (g === 'own' ? t('barWaitOther') : g === 'past' ? t('pastLong') : t('barDecide')) : r.status === 'approved' ? (r.past ? t('pastLong') : t('barIssue')) : t('barDone');

  return (
    <div className="bx-page bx-wide xs2r-page">
      <SCrumbs go={go} items={[{ label: t('reqsTitle'), to: '/bx/stock/requests' }, { label: r.number }]} />
      <header className="xs2r-head" data-part="bxrequest.title">
        <div>
          <h1 className="bx-h1 xs2r-h1">{r.number} <Badge map={RQ} s={r.status} /></h1>
          <p className="xs2r-sub">{t('reqSentence', { who: asker, n: unitsOf(r.lines), where: wh(d, r.warehouseId) })}</p>
        </div>
        <PrevNext list={list} id={r.id} go={go} />
      </header>

      <ol className="xs2r-steps" data-part="bxrequest.next" aria-label={t('steps')}>{steps.map((s, i) => (
        <li key={s.k} className={s.done ? (s.bad ? 'xs2r-st-bad' : 'xs2r-st-done') : i === nowAt ? 'xs2r-st-now' : undefined} aria-current={i === nowAt ? 'step' : undefined}>
          <span className="xs2r-st-dot" aria-hidden="true">{s.done ? (s.bad ? '✕' : '✓') : i + 1}</span>
          <span><b>{t(s.k)}</b><span className="xs2r-small bx-muted">{s.done && s.at ? ` · ${f.date(s.at)}` : i === nowAt ? ` · ${t('now')}` : ''}{s.done && s.by ? ` · ${s.by}` : ''}</span></span>
        </li>
      ))}</ol>

      <section className={`xs2r-decide${g === 'decide' || (r.status === 'approved' && !r.past) ? ' xs2r-hot' : ''}`} data-part="bxrequest.actions" aria-label={t('decision')}>
        <dl className="xs2r-who">
          <div><dt>{t('askedBy')}</dt><dd>{asker}</dd></div>
          <div><dt>{t('decides')}</dt><dd>{whoDecides}</dd></div>
        </dl>
        <div className="xs2r-decide-main">
          <p className="xs2r-say">{barText}</p>
          {r.status === 'submitted' && g === 'decide' ? <p className="xs2r-small bx-muted"><Ic name="check" />{t('ruleShort')}</p> : null}
        </div>
        <div className="xs2r-decide-acts"><ReqActs r={r} run={run} busy={busy} /></div>
      </section>
      <SNote msg={msg} />

      <section className="bx-panel xs2r-pad" data-part="bxrequest.general">
        <dl className="xs2r-facts">
          <div><dt>{t('reason')}</dt><dd>{reasonOf(r, ar)}</dd></div>
          <div><dt>{t('colWh')}</dt><dd>{wh(d, r.warehouseId)}</dd></div>
          <div><dt>{t('date')}</dt><dd>{f.date(r.createdAt)}</dd></div>
          <div><dt>{t('valueAtCost')}</dt><dd>{whole(valueOf(r.lines))}</dd></div>
        </dl>
      </section>

      <section className="bx-panel xs2r-tablewrap" data-part="bxrequest.lines">
        <h2 className="bx-h3 xs2r-pad">{t('whatAsked')}</h2>
        <table className="bx-table xs2r-table">
          <thead><tr><th scope="col">{t('code')}</th><th scope="col">{t('item')}</th><th scope="col" className="bx-num">{t('asked')}</th><th scope="col" className="bx-num" title={t('onHandHereLong')}>{t('onHandHere')}</th><th scope="col" className="bx-num" title={t('afterLong')}>{t('after')}</th><th scope="col">{t('check')}</th></tr></thead>
          <tbody>{r.lines.map((l, i) => {
            const here = onHand(d, l.itemId, r.warehouseId);
            const live = r.status === 'submitted' || r.status === 'approved';
            const after = here - l.qty;
            return (
              <tr key={`${l.itemId}${i}`}>
                <td className="bx-muted">{itemOf(d, l.itemId)?.sku}</td>
                <td><SLink to={`/bx/stock/items/${l.itemId}`} go={go}>{itemName(d, l.itemId, ar)}</SLink></td>
                <td className="bx-num xs2r-nowrap"><b>{l.qty}</b> {itemOf(d, l.itemId)?.uom}</td>
                <td className="bx-num">{here}</td>
                <td className={`bx-num${live && after < 0 ? ' bx-bad' : ''}`}>{live ? after : '—'}</td>
                <td className="xs2r-nowrap">{!live ? <span className="bx-muted">—</span> : after < 0 ? <span className="bx-bad">✕ {t('shortBy', { n: -after })}</span> : <span className="bx-good">✓ {t('enough')}</span>}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </section>
      {r.past ? <p className="bx-small bx-muted">{t('historyNote')}</p> : null}
    </div>
  );
}
