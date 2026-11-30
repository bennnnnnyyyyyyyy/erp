import { useState, type ReactNode } from 'react';
import type { DemoRequest } from '../../lib/demoInventory';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { StatusPill } from './inventoryShared';

// Approvals, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). Deciding is exactly as in A–C (ApprovalsNew passes
// in decide(): the same POST .../approve | reject, the same "not your own request" rule, the database decides and writes the audit row);
// approving several at once simply decides them one by one. Only the layout differs.
//   D  By person, several at once: the waiting requests grouped by who asked, each with a tick; approve the ticked ones together.
//   E  Board: waiting, approved (not sent out yet), decided; the waiting cards have their own Approve and Reject.
//   F  Oldest first: every waiting request with a bar of how long it has waited, red after a day.

type Props = {
  version: 'D' | 'E' | 'F';
  all: DemoRequest[];
  who: (id: string) => string;
  warehouseName: (id: string) => string;
  lines: (r: DemoRequest) => string;
  age: (iso: string) => string;
  canDecide: (r: DemoRequest) => boolean;
  decide: (r: DemoRequest, action: 'approve' | 'reject') => Promise<void>;
  busy: string | null;
  message: (r: DemoRequest) => ReactNode;
  ownNote: (r: DemoRequest) => ReactNode;
  notManager: ReactNode;
  part: (id: string) => { 'data-part': string };
};

const buttons = (p: Props, r: DemoRequest) =>
  p.canDecide(r) ? (
    <span className="ap-inline" {...p.part('decide')}>
      <button type="button" className="pk-act pk-act-main" disabled={p.busy === r.id} onClick={() => void p.decide(r, 'approve')}>{tr('Approve')}</button>
      <button type="button" className="pk-act ap-reject" disabled={p.busy === r.id} onClick={() => void p.decide(r, 'reject')}>{tr('Reject')}</button>
    </span>
  ) : p.ownNote(r);

export function ApprovalsMore(p: Props) {
  return (
    <section className="page pk pk-wide">
      <div className="pk-head" {...p.part('title')}><h1>{tr('Approvals')}</h1></div>
      {p.notManager}
      {p.version === 'D' ? <ByPerson {...p} /> : p.version === 'E' ? <Board {...p} /> : <Oldest {...p} />}
      <p className="pk-muted" {...p.part('all-requests')}><Link to="/inventory/requests">{tr('All stock requests')} →</Link></p>
    </section>
  );
}

function ByPerson(p: Props) {
  const waiting = p.all.filter((r) => r.status === 'submitted');
  const [ticked, setTicked] = useState<string[]>([]);
  const [working, setWorking] = useState(false);
  const people = [...new Set(waiting.map((r) => r.requesterId))];
  const mine = (ids: string[]) => waiting.filter((r) => ids.includes(r.id) && p.canDecide(r));
  const approveTicked = async () => {
    setWorking(true);
    for (const r of mine(ticked)) await p.decide(r, 'approve');
    setTicked([]);
    setWorking(false);
  };
  const toggle = (id: string) => setTicked((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));
  return (
    <>
      <div className="pk-bar" {...p.part('bulk')}>
        <span>{trf('{n} ticked', { n: mine(ticked).length })}</span>
        <button type="button" className="pk-act pk-act-main" disabled={!mine(ticked).length || working} onClick={() => void approveTicked()}>{working ? tr('Working…') : tr('Approve the ticked ones')}</button>
        <button type="button" className="pk-act" onClick={() => setTicked(waiting.filter(p.canDecide).map((r) => r.id))}>{tr('Tick all I may approve')}</button>
      </div>
      {people.map((pid) => (
        <section key={pid} className="ap-person" {...p.part('list')}>
          <h2 className="pk-h2">{p.who(pid)} <span className="pk-group-n">{waiting.filter((r) => r.requesterId === pid).length}</span></h2>
          <ul className="ap-rows">
            {waiting.filter((r) => r.requesterId === pid).map((r) => (
              <li key={r.id}>
                <input type="checkbox" aria-label={trf('Tick {n}', { n: r.number })} disabled={!p.canDecide(r)} checked={ticked.includes(r.id)} onChange={() => toggle(r.id)} />
                <div className="ap-row-what">
                  <span><Link to={`/inventory/requests/${r.id}`}><code>{r.number}</code></Link> · {p.lines(r)}</span>
                  <span className="pk-muted">{p.warehouseName(r.warehouseId)} · {p.age(r.createdAt)}{r.reason ? ` · “${r.reason}”` : ''}</span>
                  {p.message(r)}
                </div>
                {buttons(p, r)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {waiting.length === 0 ? <p className="pk-empty">{tr('Nothing waits for your decision.')}</p> : null}
    </>
  );
}

function Board(p: Props) {
  const cols: { key: string; label: string; rs: DemoRequest[] }[] = [
    { key: 'waiting', label: 'Waiting for a decision', rs: p.all.filter((r) => r.status === 'submitted') },
    { key: 'approved', label: 'Approved, not sent out', rs: p.all.filter((r) => r.status === 'approved') },
    { key: 'decided', label: 'Decided', rs: p.all.filter((r) => r.status === 'issued' || r.status === 'rejected') },
  ];
  return (
    <div className="sl-board ap-board" {...p.part('board')}>
      {cols.map((c) => (
        <section key={c.key} className="sl-col">
          <h2 className="sl-col-h">{tr(c.label)} <span className="pk-group-n">{c.rs.length}</span></h2>
          {c.rs.map((r) => (
            <div key={r.id} className="sl-card ap-card-s">
              <span className="sl-card-top"><Link to={`/inventory/requests/${r.id}`}><code>{r.number}</code></Link><StatusPill status={r.status} /></span>
              <span className="sl-card-who">{p.who(r.requesterId)}</span>
              <span className="sl-card-when">{p.lines(r)} · {p.age(r.createdAt)}</span>
              {c.key === 'waiting' ? buttons(p, r) : null}
              {p.message(r)}
            </div>
          ))}
          {c.rs.length === 0 ? <p className="sl-none">{tr('Nothing here.')}</p> : null}
        </section>
      ))}
    </div>
  );
}

function Oldest(p: Props) {
  const waiting = p.all.filter((r) => r.status === 'submitted').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const hours = (iso: string) => Math.max(0, (Date.now() - new Date(iso).getTime()) / 3600000);
  const max = Math.max(24, ...waiting.map((r) => hours(r.createdAt)));
  return (
    <ul className="ap-oldest" {...p.part('list')}>
      {waiting.map((r) => {
        const h = hours(r.createdAt);
        return (
          <li key={r.id} className={h >= 24 ? 'late' : undefined}>
            <div className="ap-row-what">
              <span><strong>{p.who(r.requesterId)}</strong> · <Link to={`/inventory/requests/${r.id}`}><code>{r.number}</code></Link> · {p.lines(r)}</span>
              <span className="ap-wait" aria-hidden="true"><i style={{ inlineSize: `${Math.min(100, (h / max) * 100)}%` }} /></span>
              <span className="pk-muted">{trf('Waiting {time}', { time: p.age(r.createdAt) })} · {p.warehouseName(r.warehouseId)}</span>
              {p.message(r)}
            </div>
            {buttons(p, r)}
          </li>
        );
      })}
      {waiting.length === 0 ? <li className="pk-empty">{tr('Nothing waits for your decision.')}</li> : null}
    </ul>
  );
}
