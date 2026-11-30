import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { Lab2Comment, Lab2Spec, Lab2Tweak } from './api';
import { type Draft, emptyDraft, itemText, itemsOf, labelOf, shownPart, versionsWith } from './assemble';
import { type Lab2Screen, partLabel } from './parts';

// The Lab 2 side panel (plan .temp/2026-11-30-lab2-side-panel-plan.md; Ben's go with every advised option, 30 Nov 2026):
//   Q1a it slides in at the side and the page gets narrower; ⇄ moves it to the other side.
//   Q2a a part is picked from the list here (the page click with its confirm step still works).
//   Q3a the versions show as small pictures made at each release (public/lab2shots, by .temp/lab-site/shots.mjs).
//   Q4a what you change is a draft (with Undo); it becomes your pick only with "Save as my pick".
//   Q6a Grant and Chris get the same panel; what they save is advice.
// Steps 2 and 3 (Ben, 30 Nov: "you still didn't give me edits in the tab"): in the Parts tab a selected part is edited right there,
// live on the page: take it from another version (mix) and the five tweaks. Everything goes to the draft (assemble.ts shows it).
// Plain English on purpose: a decision tool, not product UI.

export type EditTab = 'versions' | 'parts' | 'notes' | 'history';
type Step = { at: string; what: string; before: Draft; after: Draft };

const draftKey = (k: string) => `lab2.draft.${k}`;
const histKey = (k: string) => `lab2.hist2.${k}`;
const fromSpec = (s: Lab2Spec): Draft => ({ base: s.base, parts: { ...(s.parts ?? {}) }, tweaks: { ...(s.tweaks ?? {}) } });

/** The screen as it is being assembled (base version, parts from other versions, tweaks), with Undo and Redo. Kept on this computer
 *  until "Save as my pick". With nothing kept here, it starts from the saved pick, else from the version shown. */
export function useDraft(screen: Lab2Screen | null, spec: Lab2Spec | undefined, startVer: () => string) {
  const key = screen?.key ?? null;
  const load = useCallback((): { d: Draft; past: Step[]; future: Step[] } => {
    if (!key) return { d: emptyDraft('A'), past: [], future: [] };
    let d: Draft | null = null;
    try { d = JSON.parse(localStorage.getItem(draftKey(key)) ?? 'null') as Draft | null; } catch { d = null; }
    let h: { past: Step[]; future: Step[] } = { past: [], future: [] };
    try { h = JSON.parse(localStorage.getItem(histKey(key)) ?? '') as typeof h; } catch { /* none yet */ }
    return { d: d ?? (spec ? fromSpec(spec) : emptyDraft(startVer())), ...h };
    // biome-ignore lint/correctness/useExhaustiveDependencies: load once per screen; the saved pick only seeds an empty draft
  }, [key]);
  const [st, setSt] = useState(load);
  useEffect(() => setSt(load()), [load]);
  // The saved pick arrives after the first render: it seeds the draft if nothing was kept on this computer yet.
  // biome-ignore lint/correctness/useExhaustiveDependencies: only when a newer pick arrives
  useEffect(() => {
    if (key && spec && !localStorage.getItem(draftKey(key))) setSt((s) => (s.past.length ? s : { ...s, d: fromSpec(spec) }));
  }, [key, spec?.rev]);
  const store = (n: { d: Draft; past: Step[]; future: Step[] }) => {
    const t = { d: n.d, past: n.past.slice(-80), future: n.future.slice(-80) };
    setSt(t);
    if (key) try { localStorage.setItem(draftKey(key), JSON.stringify(t.d)); localStorage.setItem(histKey(key), JSON.stringify({ past: t.past, future: t.future })); } catch { /* private mode */ }
  };
  return {
    draft: st.d,
    past: st.past,
    future: st.future,
    /** One change to the draft, with its line in History. */
    change: (next: Draft, what: string) => { if (JSON.stringify(next) !== JSON.stringify(st.d)) store({ d: next, past: [...st.past, { at: new Date().toISOString(), what, before: st.d, after: next }], future: [] }); },
    undo: () => { const s = st.past[st.past.length - 1]; if (s) store({ d: s.before, past: st.past.slice(0, -1), future: [...st.future, s] }); },
    redo: () => { const s = st.future[st.future.length - 1]; if (s) store({ d: s.after, past: [...st.past, s], future: st.future.slice(0, -1) }); },
  };
}
export type DraftApi = ReturnType<typeof useDraft>;

const time = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const changed = (d: Draft) => Object.keys(d.parts).length + Object.keys(d.tweaks).length;

export function EditPanel(props: {
  screen: Lab2Screen; pickBase: string | null; decider: string; isDecider: boolean; me: string;
  tab: EditTab; setTab: (t: EditTab) => void; side: 'end' | 'start'; setSide: (s: 'end' | 'start') => void; onClose: () => void;
  choose: (v: string) => void; savePick: () => void; dr: DraftApi; saved: Draft | null;
  comments: Lab2Comment[]; selected: string | null; select: (part: string | null) => void; hoverPart: (part: string | null) => void;
  openNotes: (part: string | null) => void;
  views: ReactNode; notes: ReactNode; partOnPage: (part: string) => boolean;
}) {
  const { screen, pickBase, tab, setTab, dr } = props;
  const ver = dr.draft.base;
  const roots = props.comments.filter((c) => !c.replyTo);
  const countOf = (part: string) => roots.filter((c) => c.part === part && !c.resolved).length;
  const tabs: [EditTab, string][] = [['versions', 'Versions'], ['parts', `Parts${changed(dr.draft) ? ` (${changed(dr.draft)} edited)` : ''}`], ['notes', `Notes (${roots.filter((c) => !c.resolved).length})`], ['history', 'History']];
  const draft = props.saved ? JSON.stringify(props.saved) !== JSON.stringify(dr.draft) : changed(dr.draft) > 0;
  const saveBtn = props.me ? (
    <button type="button" className="btn main" onClick={props.savePick}>{props.isDecider ? (draft || pickBase !== ver ? 'Save as my pick' : '✓ This is your pick') : 'Save as my advice'}</button>
  ) : <span className="muted">Choose your name in the bar to save.</span>;
  return (
    <aside className={`edit ${props.side}`} aria-label="Lab 2 panel">
      <div className="edit-head">
        <b>{screen.label}</b>
        <span className="edit-tools">
          <button type="button" className="btn ghost" onClick={dr.undo} disabled={!dr.past.length} title="Undo (Ctrl+Z)" aria-label="Undo">↶</button>
          <button type="button" className="btn ghost" onClick={dr.redo} disabled={!dr.future.length} title="Redo (Ctrl+Shift+Z)" aria-label="Redo">↷</button>
          <button type="button" className="btn ghost" onClick={() => props.setSide(props.side === 'end' ? 'start' : 'end')} title="Move the panel to the other side" aria-label="Move the panel to the other side">⇄</button>
          <button type="button" className="btn ghost" onClick={props.onClose} title="Close (Ctrl+Shift+D)" aria-label="Close">✕</button>
        </span>
      </div>
      <div className="edit-tabs" role="tablist" aria-label="Panel">
        {tabs.map(([t, label]) => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{label}</button>)}
      </div>
      <div className="edit-draft">
        <span>{draft ? <>Draft: version <b>{ver}</b>{changed(dr.draft) ? `, ${changed(dr.draft)} part${changed(dr.draft) === 1 ? '' : 's'} edited` : ''}{pickBase ? <>; {props.decider}’s pick is <b>{pickBase}</b>{props.saved && changed(props.saved) ? ' with edits' : ''}</> : ''}.</> : <>No changes since the saved pick.</>}</span>
        {saveBtn}
      </div>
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
            <p className="muted">Click a picture to build on that version. Parts you took from other versions and your tweaks stay. Pictures are made at each release.</p>
            {props.views}
          </>
        ) : tab === 'parts' ? (
          <>
            <p className="muted">Rest the mouse on a part to see it outlined; click it to edit it here. Every edit shows on the page at once and goes to the draft.</p>
            <ul className="edit-parts">
              {screen.parts.map((p) => {
                const full = `${screen.key}.${p.id}`;
                const here = props.partOnPage(full);
                const n = countOf(full);
                const edited = !!dr.draft.parts[p.id] || !!dr.draft.tweaks[p.id];
                return (
                  <li key={p.id}>
                    <button type="button" className={`edit-part${props.selected === full ? ' on' : ''}${here ? '' : ' off'}`} aria-pressed={props.selected === full}
                      onMouseEnter={() => props.hoverPart(here ? full : null)} onMouseLeave={() => props.hoverPart(null)} onFocus={() => props.hoverPart(here ? full : null)} onBlur={() => props.hoverPart(null)}
                      onClick={() => props.select(props.selected === full ? null : full)}>
                      <span>{edited ? <span className="edit-dot" title="Edited" aria-hidden="true">● </span> : null}{p.label}</span>
                      <span className="muted">{here ? (n ? `${n} open` : '') : `Not in version ${ver}`}</span>
                    </button>
                    {props.selected === full ? <PartEditor screen={screen} id={p.id} here={here} dr={dr} openNotes={() => props.openNotes(full)} comments={n} /> : null}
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
              <button type="button" className="btn" onClick={dr.undo} disabled={!dr.past.length}>↶ Undo</button>
              <button type="button" className="btn" onClick={dr.redo} disabled={!dr.future.length}>↷ Redo</button>
              {props.saved ? <button type="button" className="btn" disabled={!draft} onClick={() => dr.change(props.saved as Draft, 'Back to the saved pick')}>Back to the saved pick</button> : null}
              <button type="button" className="btn" onClick={() => dr.change(emptyDraft(screen.versions[0]?.value ?? 'A'), 'Back to the start')}>Back to the start ({screen.versions[0]?.value ?? 'A'}, no edits)</button>
            </div>
            <ol className="edit-hist">
              {[...dr.past].reverse().map((e, i) => <li key={`${e.at}-${i}`}><span className="muted">{time(e.at)}</span> {e.what}</li>)}
              {!dr.past.length ? <li className="muted">No changes on this screen yet.</li> : null}
            </ol>
            <p className="muted">History is kept on this computer. “Save as my pick” saves the version, the parts taken from other versions and the tweaks.</p>
          </>
        )}
      </div>
    </aside>
  );
}

/** Editing one part: take it from another version, and the five tweaks. */
function PartEditor({ screen, id, here, dr, openNotes, comments }: { screen: Lab2Screen; id: string; here: boolean; dr: DraftApi; openNotes: () => void; comments: number }) {
  const full = `${screen.key}.${id}`;
  const label = screen.parts.find((p) => p.id === id)?.label ?? id;
  const d = dr.draft;
  const t: Lab2Tweak = d.tweaks[id] ?? {};
  const from = d.parts[id] ?? d.base;
  const [has, setHas] = useState<Record<string, boolean> | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setHas(null);
    if (!screen.noMix) void versionsWith(screen, full).then((h) => { if (live) setHas(h); });
    return () => { live = false; };
  }, [screen, full]);
  // The part's items and heading are read from the page (after a mix they are the other version's).
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-read after each change and every second while open
  useEffect(() => { const i = window.setInterval(() => setTick((n) => n + 1), 1000); return () => window.clearInterval(i); }, []);
  void tick;
  const el = shownPart(full);
  const items = el ? itemsOf(el) : [];
  const head = el ? labelOf(el) : null;
  const setT = (patch: Partial<Lab2Tweak>, what: string) => {
    const nt: Lab2Tweak = { ...t, ...patch };
    for (const k of Object.keys(nt) as (keyof Lab2Tweak)[]) if (nt[k] === undefined) delete nt[k];
    const tweaks = { ...d.tweaks };
    if (Object.keys(nt).length) tweaks[id] = nt; else delete tweaks[id];
    dr.change({ ...d, tweaks }, `${label}: ${what}`);
  };
  const mix = (v: string) => {
    const parts = { ...d.parts };
    if (v === d.base) delete parts[id]; else parts[id] = v;
    // Items and the heading belong to the version shown: a new source starts with the usual order and label.
    const tweaks = { ...d.tweaks };
    if (tweaks[id]) { const { order: _o, label: _l, ...rest } = tweaks[id] as Lab2Tweak; if (Object.keys(rest).length) tweaks[id] = rest; else delete tweaks[id]; }
    dr.change({ ...d, parts, tweaks }, `${label}: taken from version ${v}`);
  };
  const order = t.order ?? items.map((_, i) => i);
  const move = (pos: number, by: number) => {
    const o = [...order];
    const to = pos + by;
    if (to < 0 || to >= o.length) return;
    [o[pos], o[to]] = [o[to] as number, o[pos] as number];
    setT({ order: o.every((v, i) => v === i) ? undefined : o }, `item “${itemText(items[o[to] as number] as HTMLElement)}” moved ${by < 0 ? 'up' : 'down'}`);
  };
  if (!here) {
    return <div className="edit-partbox"><p className="muted">This part is not in version {d.base}. Build on a version that has it (Versions tab), or take it from there into another part of this screen.</p></div>;
  }
  return (
    <div className="edit-partbox">
      <div className="acts">
        <button type="button" className="btn" onClick={openNotes}>{comments ? `Comments (${comments})` : 'Comment on this part'}</button>
        {d.parts[id] || d.tweaks[id] ? <button type="button" className="btn" onClick={() => { const parts = { ...d.parts }; const tweaks = { ...d.tweaks }; delete parts[id]; delete tweaks[id]; dr.change({ ...d, parts, tweaks }, `${label}: back to version ${d.base} as built`); }}>Reset this part</button> : null}
      </div>

      <fieldset className="edit-knob">
        <legend>Take this part from</legend>
        {screen.noMix ? <p className="muted">{screen.noMix}</p> : (
          <>
            <div className="seg">
              {screen.versions.map((v) => {
                const ok = v.value === d.base || (has ? has[v.value] : false);
                const why = v.value === d.base ? 'The version you are building on' : has === null ? 'Checking…' : has[v.value] ? `Show version ${v.value}’s ${label.toLowerCase()} here` : `Version ${v.value} has no ${label.toLowerCase()}`;
                return <button key={v.value} type="button" aria-pressed={from === v.value} disabled={!ok} title={why} onClick={() => mix(v.value)}>{v.value}</button>;
              })}
            </div>
            <p className="muted">{has === null ? 'Checking which versions have this part…' : from !== d.base ? `Showing version ${from}’s ${label.toLowerCase()} (a preview: its buttons work once the screen is built).` : 'Greyed letters: that version has no such part.'}</p>
          </>
        )}
      </fieldset>

      <fieldset className="edit-knob">
        <legend>Show</legend>
        <label className="edit-row"><input type="checkbox" checked={!t.hidden} onChange={(e) => setT({ hidden: e.target.checked ? undefined : true }, e.target.checked ? 'shown' : 'hidden')} /> Show this part</label>
      </fieldset>

      <fieldset className="edit-knob">
        <legend>Spacing</legend>
        <div className="seg">
          {(['tight', 'normal', 'roomy'] as const).map((s) => (
            <button key={s} type="button" aria-pressed={(t.space ?? 'normal') === s} onClick={() => setT({ space: s === 'normal' ? undefined : s }, `spacing ${s}`)}>{s === 'tight' ? 'Tight' : s === 'normal' ? 'Normal' : 'Roomy'}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="edit-knob">
        <legend>Look</legend>
        <div className="seg">
          {([['', 'As built'], ['card', 'Card'], ['plain', 'Plain'], ['highlight', 'Highlight']] as const).map(([v, name]) => (
            <button key={name} type="button" aria-pressed={(t.variant ?? '') === v} onClick={() => setT({ variant: v || undefined }, `look ${name.toLowerCase()}`)}>{name}</button>
          ))}
        </div>
      </fieldset>

      <fieldset className="edit-knob">
        <legend>Order</legend>
        {items.length >= 2 ? (
          <>
            <ol className="edit-order">
              {order.map((i, pos) => (
                <li key={i}>
                  <span>{itemText(items[i] as HTMLElement)}</span>
                  <button type="button" className="btn ghost" disabled={pos === 0} aria-label="Move up" onClick={() => move(pos, -1)}>↑</button>
                  <button type="button" className="btn ghost" disabled={pos === order.length - 1} aria-label="Move down" onClick={() => move(pos, 1)}>↓</button>
                </li>
              ))}
            </ol>
            {t.order ? <button type="button" className="link" onClick={() => setT({ order: undefined }, 'usual order')}>Back to the usual order</button> : null}
          </>
        ) : <p className="muted">This part has no list of items to put in another order.</p>}
      </fieldset>

      <fieldset className="edit-knob">
        <legend>Label</legend>
        {head ? (
          <LabelBoxes key={`${full}-${from}`} now={(head.textContent ?? '').trim()} value={t.label} onSave={(label, what) => setT({ label }, what)} />
        ) : <p className="muted">This part has no heading or label to rename.</p>}
      </fieldset>
    </div>
  );
}

/** The label in English and Arabic: saved to the draft when you leave the box (one History line per change). */
function LabelBoxes({ now, value, onSave }: { now: string; value: Lab2Tweak['label']; onSave: (l: Lab2Tweak['label'] | undefined, what: string) => void }) {
  const [en, setEn] = useState(value?.en ?? '');
  const [ar, setAr] = useState(value?.ar ?? '');
  useEffect(() => { setEn(value?.en ?? ''); setAr(value?.ar ?? ''); }, [value?.en, value?.ar]);
  const commit = () => {
    const e = en.trim(); const a = ar.trim();
    if (e === (value?.en ?? '') && a === (value?.ar ?? '')) return;
    onSave(e || a ? { ...(e ? { en: e } : {}), ...(a ? { ar: a } : {}) } : undefined, e || a ? `label “${e || '…'}”${a ? ` / “${a}”` : ''}` : 'label back to the original');
  };
  return (
    <div className="edit-label">
      <label>English<input value={en} maxLength={80} placeholder={now} onChange={(e) => setEn(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} /></label>
      <label>Arabic<input value={ar} maxLength={80} dir="rtl" placeholder="(the English, until the Arabic is written)" onChange={(e) => setAr(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); }} /></label>
      {value ? <button type="button" className="link" onClick={() => { setEn(''); setAr(''); onSave(undefined, 'label back to the original'); }}>Back to the original</button> : null}
    </div>
  );
}

function ShotImage({ screenKey, v }: { screenKey: string; v: string }) {
  const [ok, setOk] = useState(true);
  return ok ? <img src={`/lab2shots/${screenKey}-${v}.png`} alt="" loading="lazy" onError={() => setOk(false)} /> : <span className="shot-none">{v}</span>;
}
