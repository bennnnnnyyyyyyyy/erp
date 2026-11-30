import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Lab2Comment, type Lab2Feed, type Lab2Pin, addComment, deleteComment, loadFeed, pickOf, resolveComment, saveSpec } from './api';
import { ASSEMBLE_CSS, type Draft, applyDraft, clearDraft, emptyDraft, shownPart } from './assemble';
import { type EditTab, EditPanel, useDraft } from './Edit';
import { Lab2Index, useQuestions } from './Index';
import { Views, WALKED, WalkCard, WalkIntro, WalkNav, screenOfQuestion, stepUrl, walkSteps } from './Walk';
import { LAB2_CSS } from './lab2Css';
import { LAB2_SCREENS, type Lab2Screen, currentPart, isWhole, partLabel, screensFor, wholeOf } from './parts';

// Design Lab 2 (plan: .temp/2026-11-30-design-lab-2-plan.md; Ben's go 30 Nov 2026). A bar on the real screens of the sample build:
//   Use      the screen works as normal.
//   Comment  hovering outlines the part under the mouse; a first click only selects it (solid outline and a small "Comment on …?"
//            question); a second click on it, or "Comment here", opens that part's comments and pins the spot (Ben misclicked parts).
//   Note     a note on the whole screen, not on one part; kept with the screen's other comments.
// Version choice per screen; Ben's "Save as my pick" is stored as the screen's spec (others' choices are advice). Phone widths open the
// same page in a frame of that width; the language switch reloads in Arabic or English. Only in a build made with LAB2=1 (vite.config.ts),
// never in the live app. Everything is inside a shadow root, so the Lab's styles and the app's styles never mix.
// First slice: the three report screens. Mixing parts and the tweaks (show/hide, spacing, order, label, variant) come next.

const ME = 'lab2.me';
const verKey = (k: string) => `lab2.v.${k}`;
const framed = new URLSearchParams(location.search).has('lab2frame');
type Mode = 'use' | 'comment';
type Picked = { part: string; pin: Lab2Pin | null; hint: string };
type Armed = Picked & { x: number; y: number };

const here = () => location.pathname + location.search;
const rtl = () => document.documentElement.dir === 'rtl';
/** The outline is drawn this far outside the part, so it never touches the part's own text (a part may have no padding of its own). */
const GAP = 8;
const partEl = (part: string) => shownPart(part); // the copy from another version when the part is mixed (assemble.ts)
const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const readVer = (s: Lab2Screen) => document.documentElement.getAttribute(`data-d-${s.key}`) ?? s.versions[0]?.value ?? 'A';
function setVer(s: Lab2Screen, v: string) {
  document.documentElement.setAttribute(`data-d-${s.key}`, v);
  try { localStorage.setItem(verKey(s.key), v); } catch { /* private mode */ }
}

/** Where on the part the click was, from the start side (so a pin mirrors correctly in Arabic), in % of the part's box. */
function pinOf(el: HTMLElement, x: number, y: number): Lab2Pin {
  const r = el.getBoundingClientRect();
  const fromStart = rtl() ? r.right - x : x - r.left;
  const pct = (n: number, d: number) => Math.round(Math.min(100, Math.max(0, (n / Math.max(1, d)) * 100)) * 10) / 10;
  return { x: pct(fromStart, r.width), y: pct(y - r.top, r.height) };
}
function pinPoint(el: HTMLElement, pin: Lab2Pin): { left: number; top: number } | null {
  const r = el.getBoundingClientRect();
  if (r.width === 0 && r.height === 0) return null;
  const dx = (pin.x / 100) * r.width;
  return { left: rtl() ? r.right - dx : r.left + dx, top: r.top + (pin.y / 100) * r.height };
}

function Lab2() {
  const [loc, setLoc] = useState(here);
  // A page can hold more than one Lab screen (the page itself, the menu, the phone menu): the bar offers them, the page's own first.
  // biome-ignore lint/correctness/useExhaustiveDependencies: loc is the address the screens are read from
  const screens = useMemo(() => screensFor(location.pathname, location.search), [loc]);
  const [selKey, setSelKey] = useState<string | null>(() => new URLSearchParams(location.search).get('lab2screen'));
  const screen = screens.find((s) => s.key === selKey) ?? screens[0] ?? null;
  const [feed, setFeed] = useState<Lab2Feed | null>(null);
  const [offline, setOffline] = useState(false);
  const [me, setMe] = useState(() => localStorage.getItem(ME) ?? '');
  const [mode, setMode] = useState<Mode>('use');
  const [ver, setVerState] = useState('A');
  const [picked, setPicked] = useState<Picked | null>(null);
  const [panel, setPanel] = useState(false);
  const [hover, setHover] = useState<{ part: string; rect: DOMRect } | null>(null);
  const [armed, setArmed] = useState<Armed | null>(null);
  const armedRef = useRef<Armed | null>(null);
  armedRef.current = armed;
  const [frame, setFrame] = useState<number | null>(null);
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState('');
  const [index, setIndex] = useState(() => new URLSearchParams(location.search).get('lab2') === 'index');
  // In the phone frame the bar would cover the page's own bottom bar (phone menu B): it folds into a small tab at the side.
  const [folded, setFolded] = useState(framed);
  // The walk (Walk.tsx): ?lab2walk=0 is the intro, n the n-th step. A first visit with no Lab address starts at the intro.
  const [walkN] = useState<number | null>(() => {
    if (framed) return null;
    const q = new URLSearchParams(location.search);
    const w = q.get('lab2walk');
    if (w !== null) return Math.max(0, Number.parseInt(w, 10) || 0);
    const anyLab = [...q.keys()].some((k) => k.startsWith('lab2') || k === 'preview');
    return !anyLab && location.pathname === '/' && !localStorage.getItem(WALKED) ? 0 : null;
  });
  const qs = useQuestions();
  const steps = walkSteps(qs ?? []);
  const stepQ = walkN && walkN > 0 ? steps[walkN - 1] ?? null : null;
  const stepScreen = stepQ ? screenOfQuestion(stepQ.id) : null;
  const stepIsScreen = !!stepScreen;
  // A walk address that is not on its step's own page (an old link, or a step that became a Lab screen later) moves to that page,
  // so the step always shows the real screen and its votes (Ben, 30 Nov: "/?lab2walk=5 is broken").
  useEffect(() => {
    if (!walkN || !qs || !stepScreen) return;
    const onPage = screensFor(location.pathname, location.search);
    if (!onPage.some((s) => s.key === stepScreen.key) || new URLSearchParams(location.search).get('lab2screen') !== stepScreen.key) location.replace(stepUrl(steps, walkN));
  }, [walkN, qs, stepScreen, steps]);
  // The side panel shows "Your view" (likes, dislikes, pick) or the comments on a part.
  const [tab, setTabState] = useState<EditTab>(() => (localStorage.getItem('lab2.tab') as EditTab | null) ?? 'versions');
  const setTab = (t: EditTab) => { setTabState(t); try { localStorage.setItem('lab2.tab', t); } catch { /* private mode */ } };
  // The side panel (Edit.tsx): which side, the part picked from its list, the part outlined while the mouse rests on a row.
  const [side, setSideState] = useState<'end' | 'start'>(() => (localStorage.getItem('lab2.side') === 'start' ? 'start' : 'end'));
  const setSide = (v: 'end' | 'start') => { setSideState(v); try { localStorage.setItem('lab2.side', v); } catch { /* private mode */ } };
  const [selected, setSelected] = useState<string | null>(null);
  const [listHover, setListHover] = useState<string | null>(null);
  const undoRef = useRef<() => void>(() => {});
  const redoRef = useRef<() => void>(() => {});
  // Q1a: the page gets narrower while the panel is open, so nothing is hidden under it (not at phone widths, not over the phone frame).
  useEffect(() => {
    const wide = window.innerWidth > 760;
    const on = panel && !framed && !frame && wide;
    document.body.style.marginInlineEnd = on && side === 'end' ? '400px' : '';
    document.body.style.marginInlineStart = on && side === 'start' ? '400px' : '';
    return () => { document.body.style.marginInlineEnd = ''; document.body.style.marginInlineStart = ''; };
  }, [panel, side, frame]);
  // Ctrl+Shift+D opens and closes the panel; Ctrl+Z and Ctrl+Shift+Z undo and redo while it is open (not while typing).
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.composedPath()[0] as HTMLElement | undefined;
      const typing = !!el && typeof el.closest === 'function' && !!el.closest('input, textarea, select, [contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') { e.preventDefault(); setPanel((p) => !p); return; }
      if (!panel || typing || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return;
      e.preventDefault();
      (e.shiftKey ? redoRef : undoRef).current();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [panel]);
  useEffect(() => { setSelected(null); setListHover(null); }, [screen?.key]);
  // The bar can wrap to two lines: the side panel and the page's bottom space follow its real height.
  const barRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const fit = () => {
      const h = Math.ceil(el.getBoundingClientRect().height);
      (el.getRootNode() as ShadowRoot).host?.setAttribute('style', `--barh:${h}px`);
      if (!framed) document.body.style.paddingBlockEnd = `${h + 8}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: open the Versions tab once when a walk step is a screen
  useEffect(() => { if (stepIsScreen) { setPanel(true); setTabState('versions'); } }, [stepIsScreen]);

  // The app's router changes the address without reloading: follow it.
  useEffect(() => {
    const t = setInterval(() => { if (here() !== loc) { setLoc(here()); setPicked(null); } }, 250);
    return () => clearInterval(t);
  }, [loc]);
  // Opened for the phone menu (team page link): show it at phone width straight away.
  useEffect(() => {
    if (!framed && new URLSearchParams(location.search).get('lab2screen') === 'phone') setFrame(390);
  }, []);

  const refresh = useCallback(() => loadFeed().then((f) => { setFeed(f); setOffline(false); }, () => setOffline(true)), []);
  useEffect(() => {
    void refresh();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, 20000);
    return () => clearInterval(t);
  }, [refresh]);

  // The screen being assembled (Edit.tsx useDraft): the version to build on, parts from other versions, tweaks. It starts from what
  // you did last on this computer, else Ben's saved pick, else the version shown.
  const spec = screen ? pickOf(feed, screen.key, screen.question) : undefined;
  const dr = useDraft(screen, spec, () => (screen ? localStorage.getItem(verKey(screen.key)) ?? readVer(screen) : 'A'));
  undoRef.current = dr.undo;
  redoRef.current = dr.redo;
  const base = dr.draft.base;
  useEffect(() => {
    if (!screen) return;
    if (readVer(screen) !== base) setVer(screen, base);
    setVerState(base);
  }, [screen, base]);
  // Show the draft on the page (copies of mixed parts, tweaks); re-applied on every tick, as the page re-renders.
  // biome-ignore lint/correctness/useExhaustiveDependencies: tick re-applies after the page changes
  useEffect(() => { if (screen && !framed) applyDraft(screen, dr.draft, panel); }, [screen, dr.draft, panel, tick]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: clear when another screen is chosen
  useEffect(() => () => clearDraft(), [screen?.key]);

  // Pins follow the page: re-measure on scroll, resize and a slow tick (lists load, panels open).
  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener('scroll', bump, true);
    window.addEventListener('resize', bump);
    const t = setInterval(bump, 500);
    return () => { window.removeEventListener('scroll', bump, true); window.removeEventListener('resize', bump); clearInterval(t); };
  }, []);

  // Comment mode: the page does not react to clicks; a click picks the part instead.
  useEffect(() => {
    if (mode !== 'comment') { setHover(null); return; }
    const inLab = (e: Event) => e.composedPath().some((n) => n instanceof HTMLElement && n.id === 'lab2-root');
    const partOf = (e: Event) => (e.target instanceof Element ? e.target.closest<HTMLElement>('[data-part]') : null);
    const move = (e: MouseEvent) => {
      if (inLab(e)) return;
      const el = partOf(e);
      setHover(el ? { part: el.dataset.part as string, rect: el.getBoundingClientRect() } : null);
    };
    const block = (e: Event) => { if (!inLab(e)) { e.preventDefault(); e.stopPropagation(); } };
    const click = (e: MouseEvent) => {
      if (inLab(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const el = partOf(e);
      if (!el) { setArmed(null); setMsg('That spot is not a named part. Click inside an outlined part, or press Note for the whole screen.'); return; }
      const hint = (e.target instanceof HTMLElement ? (e.target.getAttribute('aria-label') ?? e.target.textContent ?? '') : '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const name = el.dataset.part as string;
      const next: Armed = { part: name, pin: pinOf(el, e.clientX, e.clientY), hint, x: e.clientX, y: e.clientY };
      // First click selects; a second click on the same part confirms (so a stray click never opens a comment).
      const cur = armedRef.current;
      if (cur && cur.part === name) openPart(cur);
      else setArmed(next);
      setMsg('');
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (armedRef.current) setArmed(null);
      else setMode('use');
    };
    document.addEventListener('mousemove', move, true);
    for (const t of ['mousedown', 'pointerdown', 'mouseup', 'dblclick', 'submit']) document.addEventListener(t, block, true);
    document.addEventListener('click', click, true);
    document.addEventListener('keydown', key, true);
    return () => {
      document.removeEventListener('mousemove', move, true);
      for (const t of ['mousedown', 'pointerdown', 'mouseup', 'dblclick', 'submit']) document.removeEventListener(t, block, true);
      document.removeEventListener('click', click, true);
      document.removeEventListener('keydown', key, true);
    };
  }, [mode]);
  useEffect(() => { if (mode !== 'comment') setArmed(null); }, [mode]);

  // Opens the comments for a part (from the armed question) or for the whole screen (the Note button).
  function openPart(p: Picked) {
    setSelKey(p.part.split('.')[0] ?? null); // a click on the menu while on the home page comments on the menu
    setPicked({ part: p.part, pin: p.pin, hint: p.hint });
    setTab('notes');
    setPanel(true);
    setArmed(null);
  }

  const comments = useMemo(
    () => (screen && feed ? feed.comments.filter((c) => c.screen === screen.key && !c.del).map((c) => ({ ...c, part: currentPart(screen, c.part) })) : []),
    [feed, screen],
  );
  const roots = comments.filter((c) => !c.replyTo);
  const pins = roots.filter((c) => c.pin && c.ver === ver && !c.resolved);

  const chooseMe = (p: string) => { setMe(p); try { localStorage.setItem(ME, p); } catch { /* ignore */ } };
  const walkView = walkN === 0 ? <WalkIntro steps={steps} feed={feed} me={me} setMe={chooseMe} />
    : stepQ && !stepIsScreen ? <WalkCard steps={steps} n={walkN as number} feed={feed} me={me} setFeed={setFeed} /> : null;
  const indexView = index ? <Lab2Index feed={feed} me={me} setFeed={setFeed} onClose={() => setIndex(false)} /> : null;
  if (!screen) {
    return (
      <>
        {walkView}
        {indexView}
        <section className={`bar${framed ? ' framed' : ''}`} aria-label="Design Lab 2">
          <b className="brand">Design Lab 2</b>
          <span className="muted">This page is not in Lab 2 yet.</span>
          <button type="button" className="btn main" onClick={() => setIndex(true)}>All questions</button>
        </section>
      </>
    );
  }

  const isDecider = !!feed && me === feed.decider;
  // Every version change is a draft step with Undo (Q4a); it becomes the pick only with "Save as my pick".
  const choose = (v: string) => {
    if (v === dr.draft.base) return;
    const parts = Object.fromEntries(Object.entries(dr.draft.parts).filter(([, x]) => x !== v));
    dr.change({ ...dr.draft, base: v, parts }, `Built on version ${v}`);
    setPicked(null);
  };
  const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const switchLang = () => {
    try { localStorage.setItem('erp.lang', lang === 'ar' ? 'en' : 'ar'); localStorage.setItem('erp.lang.asked', '1'); } catch { /* ignore */ }
    location.reload();
  };
  const savePick = async () => {
    if (!me) { setMsg('Choose your name first.'); return; }
    try {
      const d = dr.draft;
      const r = await saveSpec(me, screen.key, screen.question, d.base, d.parts, d.tweaks);
      setFeed(r.feed);
      const n = Object.keys(d.parts).length + Object.keys(d.tweaks).length;
      const what = `${d.base}${n ? ` with ${n} part${n === 1 ? '' : 's'} edited` : ''}`;
      setMsg(isDecider ? `Saved: ${what} is your pick for the ${screen.label.toLowerCase()}.` : `Saved as your advice: ${what}.`);
    } catch { setMsg('Not saved: no connection. Try again.'); }
  };
  // One save, one label (Ben misclicks two buttons): the bar's button hides while the panel (with its own) is open; both save the draft.
  const nEdits = Object.keys(dr.draft.parts).length + Object.keys(dr.draft.tweaks).length;
  const savedDraft = spec ? { base: spec.base, parts: spec.parts ?? {}, tweaks: spec.tweaks ?? {} } : null;
  const unsaved = !savedDraft || JSON.stringify(savedDraft) !== JSON.stringify(dr.draft);
  const editsText = nEdits ? ` (${nEdits} edit${nEdits === 1 ? '' : 's'})` : '';
  const saveLabel = isDecider ? (unsaved ? `Save as my pick${editsText}` : '✓ This is your pick') : `Save as my advice${editsText}`;
  void tick; // re-render for pin positions

  return (
    <>
      {(() => {
        // Parts tab: the row under the mouse is outlined (dashed); the selected part stays outlined (solid).
        const shown = [listHover ? { p: listHover, cls: 'hover' } : null, panel && tab === 'parts' && selected ? { p: selected, cls: 'hover armed' } : null];
        return shown.map((x) => {
          if (!x) return null;
          const r = partEl(x.p)?.getBoundingClientRect();
          if (!r) return null;
          return <div key={x.cls} className={x.cls} style={{ left: r.left - GAP, top: r.top - GAP, width: r.width + 2 * GAP, height: r.height + 2 * GAP }}><span>{partLabel(screen, x.p)}</span></div>;
        });
      })()}
      {mode === 'comment' && hover ? (
        <div className="hover" style={{ left: hover.rect.left - GAP, top: hover.rect.top - GAP, width: hover.rect.width + 2 * GAP, height: hover.rect.height + 2 * GAP }}>
          <span>{partLabel(screen, hover.part)}</span>
        </div>
      ) : null}
      {mode === 'comment' && armed ? (() => {
        const el = partEl(armed.part);
        const r = el?.getBoundingClientRect();
        if (!r) return null;
        const top = Math.min(armed.y + 14, window.innerHeight - 120);
        const left = Math.max(8, Math.min(armed.x - 20, window.innerWidth - 260));
        return (
          <>
            <div className="hover armed" style={{ left: r.left - GAP, top: r.top - GAP, width: r.width + 2 * GAP, height: r.height + 2 * GAP }}>
              <span>{partLabel(screen, armed.part)}</span>
            </div>
            <div className="arm" role="dialog" aria-label="Comment on this part?" style={{ left, top }}>
              <p>Comment on <b>{partLabel(screen, armed.part)}</b>?</p>
              <div className="acts">
                <button type="button" className="btn main" onClick={() => openPart(armed)}>Comment here</button>
                <button type="button" className="btn" onClick={() => setArmed(null)}>Cancel</button>
              </div>
              <p className="muted">Or click it again. Esc cancels.</p>
            </div>
          </>
        );
      })() : null}
      {pins.map((c) => {
        const el = partEl(c.part);
        const pt = el && c.pin ? pinPoint(el, c.pin) : null;
        if (!pt) return null;
        const n = roots.indexOf(c) + 1;
        return (
          <button key={c.id} type="button" className={`pin${picked?.part === c.part ? ' on' : ''}`} style={{ left: pt.left - 12, top: pt.top - 12 }}
            title={`${c.person}: ${c.text}`} aria-label={`Comment ${n} by ${c.person}`}
            onClick={() => { setPicked({ part: c.part, pin: null, hint: '' }); setTab('notes'); setPanel(true); }}>{n}</button>
        );
      })}

      {framed && folded ? (
        <button type="button" className="unfold" onClick={() => setFolded(false)} aria-label="Open the Lab 2 bar">Lab 2</button>
      ) : null}
      <section ref={barRef} className={`bar${framed ? ' framed' : ''}`} hidden={framed && folded} aria-label="Design Lab 2">
        <b className="brand">Lab 2</b>
        {!framed ? <button type="button" className="btn" onClick={() => setIndex(true)}>All questions</button> : null}
        {stepIsScreen && walkN ? <WalkNav steps={steps} n={walkN} /> : null}
        {framed ? <button type="button" className="btn" onClick={() => setFolded(true)}>Fold</button> : null}
        {screens.length > 1 ? (
          <select className="screen" aria-label="Screen" value={screen.key} onChange={(e) => { setSelKey(e.target.value); setPicked(null); }}>
            {screens.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        ) : <span className="screen">{screen.label}</span>}
        <fieldset className="seg" aria-label="Version">
          {screen.versions.map((v) => (
            <button key={v.value} type="button" aria-pressed={ver === v.value} title={v.label} onClick={() => choose(v.value)}>
              {v.value}{spec?.base === v.value ? ' ✓' : ''}
            </button>
          ))}
        </fieldset>
        <fieldset className="seg" aria-label="Mode">
          <button type="button" aria-pressed={mode === 'use'} onClick={() => setMode('use')}>Use</button>
          <button type="button" aria-pressed={mode === 'comment'} onClick={() => { setMode('comment'); setMsg('Click a part to select it, then confirm. Esc goes back to Use.'); }}>Comment on a part</button>
        </fieldset>
        <button type="button" className="btn" aria-pressed={panel && tab === 'notes' && !!picked && isWhole(picked.part)} title="A note on the whole screen, not on one part"
          onClick={() => { setMode('use'); openPart({ part: wholeOf(screen), pin: null, hint: '' }); }}>Note on this screen</button>
        <button type="button" className="btn edit-btn" aria-pressed={panel} title="Versions, parts, notes and history (Ctrl+Shift+D)" onClick={() => setPanel((p) => !p)}>Edit{roots.length ? ` · ${roots.length} comment${roots.length === 1 ? '' : 's'}` : ''}</button>
        {!framed && (
          <fieldset className="seg" aria-label="Width">
            <button type="button" onClick={() => setFrame(390)}>Phone 390</button>
            <button type="button" onClick={() => setFrame(360)}>360</button>
          </fieldset>
        )}
        {!framed && <button type="button" className="btn" onClick={switchLang}>{lang === 'ar' ? 'English' : 'عربي'}</button>}
        <span className="grow" />
        {feed ? (
          <select aria-label="Your name" value={me} onChange={(e) => chooseMe(e.target.value)}>
            <option value="">Your name…</option>
            {feed.people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        ) : null}
        {feed && me && !panel ? (
          <button type="button" className="btn main" onClick={() => void savePick()}>
            {saveLabel}
          </button>
        ) : null}
        {spec ? <span className="muted">{feed?.decider} picked {spec.base} · {fmt(spec.saved)}</span> : <span className="muted">{feed ? `Needs ${feed.decider}’s pick` : ''}</span>}
        {screen.phoneOnly && !framed ? <span className="warn">The phone menu shows at phone width: press Phone 390.</span> : null}
        {offline ? <span className="warn">Comments are not connected on this address.</span> : null}
        {msg ? <span className="msg" role="status">{msg}</span> : null}
      </section>

      {walkView}
      {indexView}
      {panel && !frame ? (
        <EditPanel screen={screen} pickBase={spec?.base ?? null} decider={feed?.decider ?? 'Ben'} isDecider={isDecider} me={me}
          tab={tab} setTab={setTab} side={side} setSide={setSide} onClose={() => { setPanel(false); setPicked(null); setListHover(null); }}
          choose={choose} savePick={() => void savePick()} saveLabel={saveLabel} dr={dr} saved={savedDraft}
          comments={comments} selected={selected} select={(p) => { setSelected(p); const el = p ? partEl(p) : null; el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}
          hoverPart={setListHover} partOnPage={(p) => !!partEl(p)}
          openNotes={(p) => { setPicked(p ? { part: p, pin: null, hint: '' } : null); setTab('notes'); }}
          views={<Views screen={screen} question={(qs ?? []).find((q) => q.id === screen.question) ?? null} ver={ver} choose={choose} me={me} feed={feed} setFeed={setFeed}
            onClose={() => setPanel(false)} />}
          notes={<Panel screen={screen} ver={ver} me={me} feed={feed} comments={comments} picked={picked} setPicked={setPicked}
            setFeed={setFeed} onClose={() => { setPanel(false); setPicked(null); }} />} />
      ) : null}

      {frame ? (
        <div className="frame" role="dialog" aria-label={`Phone width ${frame}`}>
          <div className="frame-top">
            <b>Phone width {frame} px</b>
            <span className="muted">The same page; comments and pins work here too.</span>
            <button type="button" className="btn" onClick={() => setFrame(null)}>Close</button>
          </div>
          <iframe title={`Phone ${frame}`} src={`${location.pathname}${location.search ? `${location.search}&` : '?'}lab2frame=1&lab2screen=${screen.key}`} style={{ width: frame }} />
        </div>
      ) : null}
    </>
  );
}

function Panel(props: {
  screen: Lab2Screen; ver: string; me: string; feed: Lab2Feed | null; comments: Lab2Comment[];
  picked: Picked | null; setPicked: (p: Picked | null) => void; setFeed: (f: Lab2Feed) => void; onClose: () => void;
}) {
  const { screen, ver, me, feed, comments, picked, setPicked, setFeed, onClose } = props;
  const [text, setText] = useState('');
  const [reply, setReply] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (picked) box.current?.focus(); }, [picked]);

  const roots = comments.filter((c) => !c.replyTo);
  const shown = picked ? roots.filter((c) => c.part === picked.part) : roots;
  const repliesOf = (id: string) => comments.filter((c) => c.replyTo === id);
  const onPage = (part: string) => isWhole(part) || !!partEl(part);
  const post = async () => {
    const t = text.trim();
    if (!t) return;
    if (!me) { setErr('Choose your name in the bar first.'); return; }
    const parent = reply ? comments.find((c) => c.id === reply) : null;
    const part = parent?.part ?? picked?.part;
    if (!part) { setErr('Pick a part first: switch to Comment and click it.'); return; }
    try {
      const r = await addComment({ person: me, screen: screen.key, part, ver: parent?.ver ?? ver, text: t, ...(parent ? { replyTo: parent.id } : picked?.pin ? { pin: picked.pin } : {}), ...(picked?.hint && !parent ? { hint: picked.hint } : {}) });
      setFeed(r.feed);
      setText('');
      setReply(null);
      setErr('');
      if (!parent && picked) setPicked({ ...picked, pin: null });
    } catch { setErr('Not sent: no connection. Your text is still here; try again.'); }
  };
  const act = async (f: () => Promise<{ feed: Lab2Feed }>) => { try { setFeed((await f()).feed); } catch { setErr('No connection. Try again.'); } };

  return (
    <aside className="panel" aria-label="Comments">
      <div className="panel-head">
        <div>
          <b>{picked ? partLabel(screen, picked.part) : `${screen.label}: all comments`}</b>
          {picked?.hint ? <span className="muted"> · “{picked.hint}”</span> : null}
        </div>
        <button type="button" className="btn" onClick={onClose}>Close</button>
      </div>
      {picked ? <button type="button" className="link" onClick={() => setPicked(null)}>← All comments on this screen</button> : null}
      {!feed ? <p className="muted">Comments are not connected on this address.</p> : null}
      {feed && shown.length === 0 ? <p className="muted">{picked ? (isWhole(picked.part) ? 'No notes on the whole screen yet.' : 'No comments on this part yet.') : 'No comments on this screen yet. Write a note below, or press "Comment on a part" and click a part.'}</p> : null}
      <ol className="thread">
        {shown.map((c) => (
          <li key={c.id} className={c.resolved ? 'done' : undefined}>
            <div className="meta">
              <b>{c.person}</b> <span className="muted">· version {c.ver} · {fmt(c.at)}</span>
              {!picked ? <button type="button" className="link" onClick={() => setPicked({ part: c.part, pin: null, hint: '' })}>{partLabel(screen, c.part)}{onPage(c.part) ? '' : ' (not on this version)'}</button> : null}
            </div>
            {c.hint ? <div className="muted">On “{c.hint}”</div> : null}
            <p>{c.text}</p>
            {repliesOf(c.id).map((x) => (
              <div key={x.id} className="reply"><b>{x.person}</b> <span className="muted">{fmt(x.at)}</span><p>{x.text}</p>
                {x.person === me ? <button type="button" className="link" onClick={() => void act(() => deleteComment(me, x.id))}>Delete</button> : null}</div>
            ))}
            <div className="acts">
              <button type="button" className="link" onClick={() => { setReply(c.id); box.current?.focus(); }}>Reply</button>
              {me ? <button type="button" className="link" onClick={() => void act(() => resolveComment(me, c.id, !c.resolved))}>{c.resolved ? 'Open again' : 'Done'}</button> : null}
              {c.person === me ? <button type="button" className="link" onClick={() => void act(() => deleteComment(me, c.id))}>Delete</button> : null}
            </div>
          </li>
        ))}
      </ol>
      {feed && (picked || reply) ? (
        <div className="write">
          {reply ? <p className="muted">Replying to {comments.find((c) => c.id === reply)?.person}. <button type="button" className="link" onClick={() => setReply(null)}>Cancel</button></p>
            : picked && isWhole(picked.part) ? <p className="muted">A note on the whole screen, version {ver}.</p>
            : picked?.pin ? <p className="muted">Pinned where you clicked, on version {ver}.</p> : <p className="muted">On this part, version {ver}.</p>}
          <textarea ref={box} value={text} maxLength={2000} rows={3} placeholder={picked && isWhole(picked.part) ? 'What should change on this screen?' : 'What should change here?'} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void post(); }} />
          <div className="acts"><button type="button" className="btn main" disabled={!text.trim()} onClick={() => void post()}>Post</button><span className="muted">Ctrl+Enter</span></div>
        </div>
      ) : feed ? (
        <div className="write">
          <button type="button" className="btn main" onClick={() => setPicked({ part: wholeOf(screen), pin: null, hint: '' })}>Write a note on the whole screen</button>
        </div>
      ) : null}
      {err ? <p className="warn" role="alert">{err}</p> : null}
    </aside>
  );
}

export function mountLab2() {
  // A hidden copy opened by the mixing step (assemble.ts probe): only the screen in the asked version, no Lab bar.
  const q = new URLSearchParams(location.search);
  if (q.has('lab2probe')) {
    for (const s of LAB2_SCREENS) { const v = localStorage.getItem(verKey(s.key)); if (v) document.documentElement.setAttribute(`data-d-${s.key}`, v); }
    const k = q.get('lab2screen'); const v = q.get('lab2v');
    if (k && v && /^[A-Za-z0-9-]{1,30}$/.test(k) && /^[A-Za-z0-9-]{1,12}$/.test(v)) document.documentElement.setAttribute(`data-d-${k}`, v);
    return;
  }
  const css = document.createElement('style');
  css.id = 'lab2-assemble';
  css.textContent = ASSEMBLE_CSS;
  document.head.appendChild(css);
  // For the release script that takes the Versions tab's pictures (.temp/lab-site/shots.mjs): which screens and versions exist.
  (window as unknown as { __LAB2_SCREENS: unknown }).__LAB2_SCREENS = LAB2_SCREENS.map((s) => ({ key: s.key, open: s.open, phoneOnly: !!s.phoneOnly, versions: s.versions.map((v) => v.value) }));
  // Apply the versions chosen earlier on this computer before the first screen renders.
  for (const s of LAB2_SCREENS) {
    const v = localStorage.getItem(verKey(s.key));
    if (v) document.documentElement.setAttribute(`data-d-${s.key}`, v);
  }
  const host = document.createElement('div');
  host.id = 'lab2-root';
  document.body.appendChild(host);
  if (!framed) document.body.style.paddingBlockEnd = '64px';
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = LAB2_CSS;
  const mount = document.createElement('div');
  shadow.append(style, mount);
  createRoot(mount).render(<Lab2 />);
}
