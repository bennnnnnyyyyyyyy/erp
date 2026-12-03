import { useState } from 'react';
import { type Lab2Feed, type Lab2Status, addRule, rank, setStatus, statusOf, vote, votesOf } from './api';
import { L } from './l10n';

// Ben's taste, kept so it builds up instead of being said again each round (plan of 2 Dec 2026, pieces 1 and 3; Ben's "final
// decision", 2 Dec 21:02): thumbs and a 1st / 2nd / 3rd rank per version, the screen's status (Final starts the part versions), and
// "keep this everywhere" / "never again" rules on a part. Everything is saved at once in the Lab store; nothing touches the ERP.

type Common = { feed: Lab2Feed | null; me: string; setFeed: (f: Lab2Feed) => void; onErr: (m: string) => void };
const ORD = ['1st', '2nd', '3rd'] as const;

async function run(p: Promise<{ feed: Lab2Feed }>, c: Common) {
  try { c.setFeed((await p).feed); c.onErr(L('Saved ✓')); } catch { c.onErr(L('Not saved: no connection. Try again.')); }
}

/** Under one version's picture: my thumbs (with everyone's count) and my rank. */
export function VoteRow({ screen, ver, ...c }: Common & { screen: string; ver: string }) {
  const mine = c.feed?.taste?.[c.me];
  const v = mine?.votes?.[screen]?.[ver]?.v ?? 0;
  const n = votesOf(c.feed, screen)[ver] ?? { up: 0, down: 0 };
  const order = mine?.ranks?.[screen]?.order ?? [];
  const at = order.indexOf(ver);
  const need = () => { if (!c.me) { c.onErr(L('Choose your name above to save.')); return false; } return true; };
  const thumb = (x: 1 | -1) => { if (need()) void run(vote(c.me, screen, ver, v === x ? 0 : x), c); };
  const place = (i: number) => {
    if (!need()) return;
    const rest = order.filter((o) => o !== ver);
    const next = at === i ? rest : [...rest.slice(0, i), ver, ...rest.slice(i)].slice(0, 3);
    void run(rank(c.me, screen, next), c);
  };
  return (
    <span className="taste-row" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      <button type="button" className="taste-b" aria-pressed={v === 1} title={L('I like this version')} aria-label={L('I like this version')} onClick={() => thumb(1)}>👍{n.up ? ` ${n.up}` : ''}</button>
      <button type="button" className="taste-b" aria-pressed={v === -1} title={L('I do not like this version')} aria-label={L('I do not like this version')} onClick={() => thumb(-1)}>👎{n.down ? ` ${n.down}` : ''}</button>
      <span className="taste-rank" role="group" aria-label={L('My rank')}>
        {ORD.map((o, i) => <button key={o} type="button" className="taste-b" aria-pressed={at === i} title={L('Rank this version {o}', { o: L(o) })} onClick={() => place(i)}>{L(o)}</button>)}
      </span>
    </span>
  );
}

const STATUS: [Lab2Status, string, string][] = [
  ['exploring', 'Exploring', 'Still looking at versions.'],
  ['leaning', 'Leaning', 'A version leads; not decided.'],
  ['picked', 'Picked', 'Decided for now.'],
  ['final', 'Final', 'Decided. Its parts (tiles, tables, charts) get their own versions next.'],
];

/** Where the screen stands. Only the decider sets it; others see it. */
export function StatusPick({ screen, question, isDecider, ...c }: Common & { screen: string; question?: string; isDecider: boolean }) {
  const s = statusOf(c.feed, screen, question);
  const say = STATUS.find((x) => x[0] === s)!;
  return (
    <div className="taste-status">
      <span className="seg" role="group" aria-label={L('Status of this screen')}>
        {STATUS.map(([k, label]) => (
          <button key={k} type="button" aria-pressed={s === k} disabled={!isDecider} title={isDecider ? L(STATUS.find((x) => x[0] === k)![2]) : L('Only {who} sets the status.', { who: c.feed?.decider ?? '' })}
            onClick={() => void run(setStatus(c.me, screen, k), c)}>{L(label)}</button>
        ))}
      </span>
      <span className="muted small">{L(say[2])}</span>
    </div>
  );
}

/** On a part: make what is liked (or hated) in it a rule for every screen. */
export function RuleButtons({ screen, part, partLabel, ver, ...c }: Common & { screen: string; part: string; partLabel: string; ver: string }) {
  const [kind, setKind] = useState<'keep' | 'never' | null>(null);
  const [text, setText] = useState('');
  const [why, setWhy] = useState('');
  const open = (k: 'keep' | 'never') => { setKind(kind === k ? null : k); setText(k === 'keep' ? L('Keep like {v}: {part}', { v: ver, part: partLabel }) : L('Never like {v}: {part}', { v: ver, part: partLabel })); };
  const save = () => {
    if (!c.me) { c.onErr(L('Choose your name above to save.')); return; }
    if (!kind || !text.trim()) return;
    void run(addRule(c.me, { kind, text: text.trim(), why: why.trim(), screen, part, ver }), c).then(() => { setKind(null); setWhy(''); });
  };
  return (
    <div className="taste-rule">
      <span className="row">
        <button type="button" className="btn small" aria-pressed={kind === 'keep'} onClick={() => open('keep')}>{L('Keep this everywhere')}</button>
        <button type="button" className="btn small" aria-pressed={kind === 'never'} onClick={() => open('never')}>{L('Never do this again')}</button>
      </span>
      {kind ? (
        <span className="taste-form">
          <label>{L('The rule')}<input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></label>
          <label>{L('Why (optional)')}<input value={why} maxLength={600} onChange={(e) => setWhy(e.target.value)} /></label>
          <button type="button" className="btn main small" disabled={!text.trim()} onClick={save}>{L('Add to my design rules')}</button>
        </span>
      ) : null}
    </div>
  );
}

/** "Mark as Final" in the panel header (Ben's go, 3 Dec 2026): a confirm first ("Final: its parts get their own versions next"), and
 *  "Undo final" afterwards, which goes back to Picked (or Leaning / Exploring when there is no pick). Only the decider sees the button;
 *  others see the word Final when it is set. */
export function FinalButton({ screen, question, isDecider, hasPick, ...c }: Common & { screen: string; question?: string; isDecider: boolean; hasPick: boolean }) {
  const [ask, setAsk] = useState(false);
  const s = statusOf(c.feed, screen, question);
  const ranked = !!c.feed?.taste?.[c.feed.decider]?.ranks?.[screen]?.order.length;
  const back: Lab2Status = hasPick ? 'picked' : ranked ? 'leaning' : 'exploring';
  if (!isDecider) return s === 'final' ? <span className="taste-final-on">{L('Final')}</span> : null;
  if (s === 'final') {
    return (
      <span className="taste-final">
        <span className="taste-final-on">✓ {L('Final')}</span>
        <button type="button" className="btn small" onClick={() => void run(setStatus(c.me, screen, back), c)}>{L('Undo final')}</button>
      </span>
    );
  }
  return ask ? (
    <span className="taste-final" role="group" aria-label={L('Mark as Final')}>
      <span className="small">{L('Final: its parts get their own versions next.')}</span>
      <button type="button" className="btn small main" onClick={() => { setAsk(false); void run(setStatus(c.me, screen, 'final'), c); }}>{L('Yes, mark Final')}</button>
      <button type="button" className="btn small" onClick={() => setAsk(false)}>{L('Cancel')}</button>
    </span>
  ) : <button type="button" className="btn small" onClick={() => setAsk(true)}>{L('Mark as Final')}</button>;
}
