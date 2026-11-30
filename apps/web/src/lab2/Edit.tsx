import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Lab2Comment } from './api';
import { type Lab2Screen, partLabel } from './parts';

// The Lab 2 side panel (plan .temp/2026-11-30-lab2-side-panel-plan.md; Ben's go with every advised option, 30 Nov 2026):
//   Q1a it slides in at the side and the page gets narrower; ⇄ moves it to the other side.
//   Q2a a part is picked from the list here (the page click with its confirm step still works).
//   Q3a the versions show as small pictures made at each release (public/lab2shots, by .temp/lab-site/shots.mjs).
//   Q4a what you change is a draft (with Undo); it becomes your pick only with "Save as my pick".
//   Q5a the panel comes first; "Take this part from" (mixing) and "Tweak" (the five knobs) fill the Parts tab next.
//   Q6a Grant and Chris get the same panel; what they save is advice.
// Plain English on purpose: a decision tool, not product UI.

export type EditTab = 'versions' | 'parts' | 'notes' | 'history';
export type HistEntry = { at: string; from: string; to: string };

/** The draft's history for one screen: which versions were shown, with Undo and Redo. Kept on this computer. */
export function useVersionHistory(screenKey: string | null) {
  const key = screenKey ? `lab2.hist.${screenKey}` : null;
  const read = useCallback((): { past: HistEntry[]; future: HistEntry[] } => {
    if (!key) return { past: [], future: [] };
    try { return JSON.parse(localStorage.getItem(key) ?? '') as { past: HistEntry[]; future: HistEntry[] }; } catch { return { past: [], future: [] }; }
  }, [key]);
  const [h, setH] = useState(read);
  useEffect(() => setH(read()), [read]);
  const store = (n: { past: HistEntry[]; future: HistEntry[] }) => {
    const trimmed = { past: n.past.slice(-100), future: n.future.slice(-100) };
    setH(trimmed);
    if (key) try { localStorage.setItem(key, JSON.stringify(trimmed)); } catch { /* private mode */ }
  };
  return {
    past: h.past,
    future: h.future,
    record: (from: string, to: string) => { if (from !== to) store({ past: [...h.past, { at: new Date().toISOString(), from, to }], future: [] }); },
    /** Returns the version to show after Undo, or null. */
    undo: (): string | null => {
      const last = h.past[h.past.length - 1];
      if (!last) return null;
      store({ past: h.past.slice(0, -1), future: [...h.future, last] });
      return last.from;
    },
    redo: (): string | null => {
      const next = h.future[h.future.length - 1];
      if (!next) return null;
      store({ past: [...h.past, next], future: h.future.slice(0, -1) });
      return next.to;
    },
  };
}

const time = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function EditPanel(props: {
  screen: Lab2Screen; ver: string; pickBase: string | null; decider: string; isDecider: boolean; me: string;
  tab: EditTab; setTab: (t: EditTab) => void; side: 'end' | 'start'; setSide: (s: 'end' | 'start') => void; onClose: () => void;
  choose: (v: string) => void; savePick: () => void;
  hist: ReturnType<typeof useVersionHistory>; undo: () => void; redo: () => void;
  comments: Lab2Comment[]; selected: string | null; select: (part: string | null) => void; hoverPart: (part: string | null) => void;
  openNotes: (part: string | null) => void;
  views: ReactNode; notes: ReactNode; partOnPage: (part: string) => boolean;
}) {
  const { screen, ver, pickBase, tab, setTab } = props;
  const roots = props.comments.filter((c) => !c.replyTo);
  const countOf = (part: string) => roots.filter((c) => c.part === part && !c.resolved).length;
  const tabs: [EditTab, string][] = [['versions', 'Versions'], ['parts', 'Parts'], ['notes', `Notes (${roots.filter((c) => !c.resolved).length})`], ['history', 'History']];
  const draft = pickBase !== null && pickBase !== ver;
  return (
    <aside className={`edit ${props.side}`} aria-label="Lab 2 panel">
      <div className="edit-head">
        <b>{screen.label}</b>
        <span className="edit-tools">
          <button type="button" className="btn ghost" onClick={props.undo} disabled={!props.hist.past.length} title="Undo (Ctrl+Z)" aria-label="Undo">↶</button>
          <button type="button" className="btn ghost" onClick={props.redo} disabled={!props.hist.future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">↷</button>
          <button type="button" className="btn ghost" onClick={() => props.setSide(props.side === 'end' ? 'start' : 'end')} title="Move the panel to the other side" aria-label="Move the panel to the other side">⇄</button>
          <button type="button" className="btn ghost" onClick={props.onClose} title="Close (Ctrl+Shift+D)" aria-label="Close">✕</button>
        </span>
      </div>
      <div className="edit-tabs" role="tablist" aria-label="Panel">
        {tabs.map(([t, label]) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{label}</button>)}
      </div>
      {draft ? (
        <p className="edit-draft">Draft: you are looking at <b>{ver}</b>; {props.decider}’s saved pick is <b>{pickBase}</b>.{' '}
          <button type="button" className="link" onClick={() => props.choose(pickBase as string)}>Back to the pick</button></p>
      ) : null}
      <div className="edit-body" role="tabpanel">
        {tab === 'versions' ? (
          <>
            <div className="edit-shots">
              {screen.versions.map((v) => (
                <button key={v.value} type="button" className={`shot${ver === v.value ? ' on' : ''}`} aria-pressed={ver === v.value} onClick={() => props.choose(v.value)} title={v.label}>
                  <ShotImage screenKey={screen.key} v={v.value} />
                  <span className="shot-name">{v.label}{pickBase === v.value ? ' ✓' : ''}</span>
                </button>
              ))}
            </div>
            <p className="muted">Pictures are made at each release. Click one to show it; it is a draft until you save it.</p>
            {props.views}
          </>
        ) : tab === 'parts' ? (
          <>
            <p className="muted">Rest the mouse on a part to see it outlined; click it to select it. No click on the page is needed.</p>
            <ul className="edit-parts">
              {screen.parts.map((p) => {
                const full = `${screen.key}.${p.id}`;
                const here = props.partOnPage(full);
                const n = countOf(full);
                return (
                  <li key={p.id}>
                    <button type="button" className={`edit-part${props.selected === full ? ' on' : ''}${here ? '' : ' off'}`} aria-pressed={props.selected === full}
                      onMouseEnter={() => props.hoverPart(here ? full : null)} onMouseLeave={() => props.hoverPart(null)} onFocus={() => props.hoverPart(here ? full : null)} onBlur={() => props.hoverPart(null)}
                      onClick={() => props.select(props.selected === full ? null : full)}>
                      <span>{p.label}</span>
                      <span className="muted">{here ? (n ? `${n} open` : '') : `Not in version ${ver}`}</span>
                    </button>
                    {props.selected === full ? (
                      <div className="edit-partbox">
                        <div className="acts">
                          <button type="button" className="btn main" onClick={() => props.openNotes(full)}>Comment on this part</button>
                          {n ? <button type="button" className="btn" onClick={() => props.openNotes(full)}>Read {n} comment{n === 1 ? '' : 's'}</button> : null}
                        </div>
                        <fieldset className="edit-next" disabled>
                          <legend>Take this part from</legend>
                          <div className="seg">{screen.versions.map((v) => <button key={v.value} type="button" aria-pressed={v.value === ver}>{v.value}</button>)}</div>
                        </fieldset>
                        <fieldset className="edit-next" disabled>
                          <legend>Tweak</legend>
                          <span className="muted">Show or hide · Spacing · Order · Label · Variant</span>
                        </fieldset>
                        <p className="muted">Mixing parts and the five tweaks come in the next steps (Ben’s order: panel, then mixing, then tweaks).</p>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            <p className="muted">{`Plus "${partLabel(screen, `${screen.key}.whole`)}": notes on the whole screen, in Notes.`}</p>
          </>
        ) : tab === 'notes' ? (
          props.notes
        ) : (
          <>
            <div className="acts">
              <button type="button" className="btn" onClick={props.undo} disabled={!props.hist.past.length}>↶ Undo</button>
              <button type="button" className="btn" onClick={props.redo} disabled={!props.hist.future.length}>↷ Redo</button>
              {pickBase ? <button type="button" className="btn" onClick={() => props.choose(pickBase)} disabled={!draft}>Back to the saved pick ({pickBase})</button> : null}
              <button type="button" className="btn" onClick={() => props.choose(screen.versions[0]?.value ?? 'A')}>Back to the start ({screen.versions[0]?.value ?? 'A'})</button>
            </div>
            {props.me ? (
              <button type="button" className="btn main" onClick={props.savePick}>{props.isDecider ? (pickBase === ver ? `✓ ${ver} is your pick` : `Save ${ver} as my pick`) : `Advise ${ver}`}</button>
            ) : <p className="muted">Choose your name in the bar to save.</p>}
            <ol className="edit-hist">
              {[...props.hist.past].reverse().map((e, i) => (
                <li key={`${e.at}-${i}`}><span className="muted">{time(e.at)}</span> Showed version <b>{e.to}</b> (was {e.from})</li>
              ))}
              {!props.hist.past.length ? <li className="muted">No changes on this screen yet.</li> : null}
            </ol>
            <p className="muted">History is kept on this computer. Mixing and tweaks will show here too.</p>
          </>
        )}
      </div>
    </aside>
  );
}

function ShotImage({ screenKey, v }: { screenKey: string; v: string }) {
  const [ok, setOk] = useState(true);
  return ok ? <img src={`/lab2shots/${screenKey}-${v}.png`} alt="" loading="lazy" onError={() => setOk(false)} /> : <span className="shot-none">{v}</span>;
}

