import { useState } from 'react';
import { type Lab2Feed, type Lab2Rule, type Lab2Status, addRule, leadOf, pickOf, ruleOp, statusOf, votesOf } from './api';
import { type LiveState, liveStateOf } from '../bx/coverage';
import { L } from './l10n';
import { LAB2_SCREENS } from './parts';

// The decision board and "My design rules" (plan of 2 Dec 2026, pieces 5 and 3). The board: every new ERP screen with where it
// stands, the leading version, open comments and votes, so Ben sees what still needs him and can decide five minutes at a time.
// The rules: what to keep everywhere and what never to do again; track-c reads them before it builds any version.

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short' });
const WORD: Record<Lab2Status, string> = { exploring: 'Exploring', leaning: 'Leaning', picked: 'Picked', final: 'Final' };
const ORDER: Lab2Status[] = ['exploring', 'leaning', 'picked', 'final'];
type Show = 'needs' | Lab2Status | 'all';
/** The live-site filter: one chip per state in bx/coverage.ts (the list the live menu reads), or any. */
type Cov = LiveState | 'any';
const COV_WORD = (k: LiveState) => (k === 'live' ? L('Live') : k === 'sample' ? L('Sample only') : L('Not built'));

export function Board({ feed }: { feed: Lab2Feed | null }) {
  const [show, setShow] = useState<Show>('needs');
  const [cov, setCov] = useState<Cov>('any');
  const screens = LAB2_SCREENS.filter((s) => s.key.startsWith('bx'));
  const rows = screens.map((s) => {
    const st = statusOf(feed, s.key, s.question);
    const open = (feed?.comments ?? []).filter((c) => c.screen === s.key && !c.del && !c.replyTo && !c.resolved && c.text).length;
    const votes = votesOf(feed, s.key);
    const up = Object.values(votes).reduce((n, x) => n + x.up, 0), down = Object.values(votes).reduce((n, x) => n + x.down, 0);
    const lead = leadOf(feed, s.key, s.question);
    const pick = pickOf(feed, s.key, s.question);
    const last = (feed?.comments ?? []).filter((c) => c.screen === s.key && !c.del).map((c) => c.at).sort().pop() ?? pick?.saved ?? '';
    return { s, st, cs: liveStateOf(s.key), open, up, down, lead, pick, last, needs: st === 'exploring' || st === 'leaning' || open > 0 };
  });
  const covOk = (r: (typeof rows)[number], k: Cov) => k === 'any' || r.cs === k;
  const showOk = (r: (typeof rows)[number], k: Show) => k === 'all' || (k === 'needs' ? r.needs : r.st === k);
  const shown = rows.filter((r) => showOk(r, show) && covOk(r, cov));
  const count = (k: Show) => rows.filter((r) => showOk(r, k) && covOk(r, cov)).length;
  const covCount = (k: Cov) => rows.filter((r) => covOk(r, k) && showOk(r, show)).length;
  return (
    <div className="board">
      <p className="muted">Every new ERP screen: where it stands, the leading version, open comments and votes. “Needs you”: not picked yet, or open comments. Final: decided; its parts get their own versions next.</p>
      <div className="chips">
        {(['needs', ...ORDER, 'all'] as Show[]).map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={show === k} onClick={() => setShow(k)}>{k === 'needs' ? 'Needs you' : k === 'all' ? 'All' : WORD[k as Lab2Status]} ({count(k)})</button>
        ))}
      </div>
      <div className="chips" role="group" aria-label={L('On the live site')}>
        {(['live', 'sample', 'none', 'any'] as Cov[]).map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={cov === k} onClick={() => setCov(k)}>{k === 'any' ? L('Any') : COV_WORD(k)} ({covCount(k)})</button>
        ))}
      </div>
      <table className="board-t">
        <thead><tr><th scope="col">Screen</th><th scope="col">Status</th><th scope="col">{L('On the live site')}</th><th scope="col">Leading</th><th scope="col">Open comments</th><th scope="col">Votes</th><th scope="col">Last change</th><th scope="col"><span className="sr">Open</span></th></tr></thead>
        <tbody>
          {shown.map((r) => (
            <tr key={r.s.key} className={r.needs ? 'board-needs' : undefined}>
              <th scope="row">{r.s.label}</th>
              <td><span className={`board-st board-${r.st}`}>{WORD[r.st]}</span></td>
              <td><span className={`live-badge cov-${r.cs}`}>{COV_WORD(r.cs)}</span></td>
              <td>{r.lead ?? '—'}{r.pick && r.lead && r.pick.base !== r.lead ? <span className="muted small"> (pick {r.pick.base})</span> : null}</td>
              <td>{r.open || '—'}</td>
              <td>{r.up || r.down ? `👍 ${r.up} · 👎 ${r.down}` : '—'}</td>
              <td className="muted small">{r.last ? fmt(r.last) : '—'}</td>
              <td><a className="btn" href={`${r.s.open}${r.s.open.includes('?') ? '&' : '?'}lab2screen=${r.s.key}`}>Open</a></td>
            </tr>
          ))}
        </tbody>
      </table>
      {!shown.length ? <p className="muted">Nothing here.</p> : null}
    </div>
  );
}

/** Rules seen again and again in Ben's comments, offered to add with one press (nothing is added for him). */
const SUGGEST: { kind: 'keep' | 'never'; text: string }[] = [
  { kind: 'keep', text: 'Say Good / Watch / Problem in words, not only colour' },
  { kind: 'keep', text: 'Every table sorts by any column; newest first by default' },
  { kind: 'keep', text: 'Red only for bad' },
  { kind: 'keep', text: 'Things that need someone pop and stand out' },
  { kind: 'keep', text: 'Many branches and warehouses must work' },
  { kind: 'never', text: 'Repeated card templates (the same card for everything)' },
  { kind: 'never', text: 'Charts that do not say their point in words' },
  { kind: 'never', text: 'Big kiosk-style buttons' },
  { kind: 'never', text: 'Pills that are too tall or of different sizes' },
];

export function Rules({ feed, me, setFeed }: { feed: Lab2Feed | null; me: string; setFeed: (f: Lab2Feed) => void }) {
  const [kind, setKind] = useState<'keep' | 'never'>('keep');
  const [text, setText] = useState('');
  const [why, setWhy] = useState('');
  const [err, setErr] = useState('');
  const decider = feed?.decider ?? '';
  const all: (Lab2Rule & { who: string })[] = Object.entries(feed?.taste ?? {}).flatMap(([who, t]) => (t.rules ?? []).map((r) => ({ ...r, who })));
  const mine = all.filter((r) => r.who === me);
  const run = async (p: Promise<{ feed: Lab2Feed }>) => { try { setFeed((await p).feed); setErr('Saved ✓'); return true; } catch { setErr('Not saved: no connection. Try again.'); return false; } };
  const add = async (k: 'keep' | 'never', t: string, w = '') => {
    if (!me) { setErr('Choose your name in the bar first.'); return; }
    if (await run(addRule(me, { kind: k, text: t, why: w }))) { setText(''); setWhy(''); }
  };
  const have = new Set(mine.map((r) => r.text.toLowerCase()));
  const list = (k: 'keep' | 'never') => all.filter((r) => r.kind === k).sort((a, b) => Number(b.who === decider) - Number(a.who === decider) || a.at.localeCompare(b.at));
  return (
    <div className="rules">
      <p className="muted">Design rules apply to every screen. {decider}’s rules decide; others’ are advice. Switch a rule off to keep it without using it. Track-c reads these before it builds any version.</p>
      {(['keep', 'never'] as const).map((k) => (
        <section key={k}>
          <h2>{k === 'keep' ? 'Keep everywhere' : 'Never again'}</h2>
          {list(k).length ? (
            <ul className="rule-list">
              {list(k).map((r) => (
                <li key={r.id} className={r.on ? undefined : 'off'}>
                  <span><b>{r.text}</b>{r.why ? <span className="muted"> · {r.why}</span> : null}<span className="muted small"> · {r.who}{r.screen ? ` · from ${r.screen}${r.ver ? ` ${r.ver}` : ''}` : ''} · {fmt(r.at)}{r.on ? '' : ' · off'}</span></span>
                  {r.who === me ? (
                    <span className="row">
                      <button type="button" className="btn" onClick={() => void run(ruleOp(me, 'toggle', r.id))}>{r.on ? 'Switch off' : 'Switch on'}</button>
                      <button type="button" className="btn" onClick={() => void run(ruleOp(me, 'delete', r.id))}>Delete</button>
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : <p className="muted">None yet.</p>}
        </section>
      ))}
      <section>
        <h2>Add a rule</h2>
        <div className="rule-add">
          <span className="chips">
            <button type="button" className="chip" aria-pressed={kind === 'keep'} onClick={() => setKind('keep')}>Keep everywhere</button>
            <button type="button" className="chip" aria-pressed={kind === 'never'} onClick={() => setKind('never')}>Never again</button>
          </span>
          <label>The rule<input value={text} maxLength={300} onChange={(e) => setText(e.target.value)} /></label>
          <label>Why (optional)<input value={why} maxLength={600} onChange={(e) => setWhy(e.target.value)} /></label>
          <button type="button" className="btn main" disabled={!text.trim()} onClick={() => void add(kind, text.trim(), why.trim())}>Add</button>
        </div>
        <h3>Seen often in the comments: add with one press</h3>
        <ul className="rule-list">
          {SUGGEST.filter((s) => !have.has(s.text.toLowerCase())).map((s) => (
            <li key={s.text}><span>{s.kind === 'keep' ? 'Keep: ' : 'Never: '}{s.text}</span><button type="button" className="btn" onClick={() => void add(s.kind, s.text)}>Add</button></li>
          ))}
        </ul>
      </section>
      {err ? (err === 'Saved ✓' ? <p className="saved" role="status">{err}</p> : <p className="warn" role="alert">{err}</p>) : null}
    </div>
  );
}
