import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { type Lab2Comment, type Lab2Feed, type Lab2Pin, addComment, deleteComment, loadFeed, pickOf, resolveComment, saveSpec } from './api';
import { ASSEMBLE_CSS, type Draft, applyDraft, clearDraft, emptyDraft, shownPart } from './assemble';
import { type EditTab, EditPanel, ShotImage, useDraft } from './Edit';
import { Lab2Index, useQuestions } from './Index';
import { L, N } from './l10n';
import { Views, WALKED, WALK_SCREENS, screenUrl } from './Walk';
import { liveStateOf } from '../bx/coverage';
import { KIT_LIVE, KIT_SCREENS } from './kitScreens';
import { LAB2_CSS } from './lab2Css';
import { LAB2_SCREENS, type Lab2Screen, currentPart, isWhole, partLabel, screensFor, wholeOf } from './parts';
import { FinalButton, RuleButtons, StatusPick, VoteRow } from './Taste';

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
const PANEL = 'lab2.panel';
/** Set when the first-time intro was started (Ben's fresh start, 1 Dec 2026). */
const INTRO = 'lab2.start.2026-12-01';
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
  // On the new screens (bx) the panel offers only bx screens (not the old menu screen that matches every page).
  const screens = useMemo(() => { const all = screensFor(location.pathname, location.search); return location.pathname.startsWith('/bx') ? all.filter((s) => s.key.startsWith('bx')) : all; }, [loc]);
  const [selKey, setSelKey] = useState<string | null>(() => new URLSearchParams(location.search).get('lab2screen'));
  const screen = screens.find((s) => s.key === selKey) ?? screens[0] ?? null;
  const [feed, setFeed] = useState<Lab2Feed | null>(null);
  const [offline, setOffline] = useState(false);
  const [me, setMe] = useState(() => localStorage.getItem(ME) ?? '');
  const [mode, setMode] = useState<Mode>('use');
  const [ver, setVerState] = useState('A');
  const [picked, setPicked] = useState<Picked | null>(null);
  // The side panel is the way into the Lab (Ben, 1 Dec 2026): open unless folded to its edge tab; folded in the phone frame.
  const [panel, setPanelState] = useState(() => !framed && localStorage.getItem(PANEL) !== 'folded');
  const setPanel = (v: boolean | ((p: boolean) => boolean)) => setPanelState((p) => {
    const n = typeof v === 'function' ? v(p) : v;
    if (!framed) try { localStorage.setItem(PANEL, n ? 'open' : 'folded'); } catch { /* private mode */ }
    return n;
  });
  // Phone widths (erp-master, 1 Dec 2026): the panel is a bottom sheet with three heights, opening at "peek" (one row), so the screen
  // being judged stays in view; half and full show the whole panel.
  const [phone, setPhone] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => { const m = window.matchMedia('(max-width: 760px)'); const f = () => setPhone(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  const [sheet, setSheetState] = useState<'peek' | 'half' | 'full'>(() => (localStorage.getItem('lab2.sheet') as 'peek' | 'half' | 'full' | null) ?? 'peek');
  const setSheet = (v: 'peek' | 'half' | 'full') => { setSheetState(v); try { localStorage.setItem('lab2.sheet', v); } catch { /* private mode */ } };
  // First time (Ben, 1 Dec 2026: "consider I didn't choose anything and it's my first time"): a short intro in the panel.
  const [intro] = useState(() => !framed && !localStorage.getItem(INTRO));
  const [hover, setHover] = useState<{ part: string; rect: DOMRect } | null>(null);
  const [armed, setArmed] = useState<Armed | null>(null);
  const armedRef = useRef<Armed | null>(null);
  armedRef.current = armed;
  const [frame, setFrame] = useState<number | null>(null);
  // Room under the page for the bottom sheet on phone widths.
  useEffect(() => {
    document.body.style.paddingBlockEnd = phone && panel && !frame ? (sheet === 'peek' ? '72px' : sheet === 'half' ? '52vh' : '') : '';
    return () => { document.body.style.paddingBlockEnd = ''; };
  }, [phone, panel, sheet, frame]);
  const [tick, setTick] = useState(0);
  const [msg, setMsg] = useState('');
  const [index, setIndex] = useState(() => new URLSearchParams(location.search).get('lab2') === 'index');
  const qs = useQuestions();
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
    // Open: the page gets 400 px narrower; folded: room for the thin edge tab. Not over the phone frame, not at phone widths.
    const room = framed || frame || !wide ? '' : panel ? '400px' : '34px';
    document.body.style.marginInlineEnd = side === 'end' ? room : '';
    document.body.style.marginInlineStart = side === 'start' ? room : '';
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
  // A screen whose version is in the address (the Directions' jobs): the draft follows the address.
  // biome-ignore lint/correctness/useExhaustiveDependencies: follow the address only
  useEffect(() => {
    const v = screen?.pathVer?.from(location.pathname);
    if (v && v !== dr.draft.base) dr.change({ ...dr.draft, base: v }, `Opened version ${v}`);
  }, [loc, screen?.key]);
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
      if (!el) { setArmed(null); setMsg(L('That spot is not a named part. Click inside an outlined part, or press Note on this screen.')); return; }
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
    (): Lab2Comment[] => {
      if (!screen || !feed) return [];
      const live = feed.comments.filter((c) => c.screen === screen.key && !c.del);
      const ids = new Set(live.map((c) => c.id));
      // A reply whose comment was deleted would show nowhere (Ben's Home notes, 30 Nov: two replies under a deleted empty comment):
      // it becomes a comment of its own, so every note Ben wrote stays visible.
      return live.map((c) => {
        const own: Lab2Comment = c.replyTo && !ids.has(c.replyTo) ? (({ replyTo: _r, ...rest }) => rest)(c) : c;
        return { ...own, part: currentPart(screen, c.part) };
      });
    },
    [feed, screen],
  );
  const roots = comments.filter((c) => !c.replyTo);
  const pins = roots.filter((c) => c.pin && c.ver === ver && !c.resolved);

  const chooseMe = (p: string) => { setMe(p); try { localStorage.setItem(ME, p); } catch { /* ignore */ } };
  const indexView = index ? <Lab2Index feed={feed} me={me} setFeed={setFeed} onClose={() => setIndex(false)} /> : null;
  const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en';
  const switchLang = () => {
    try { localStorage.setItem('erp.lang', lang === 'ar' ? 'en' : 'ar'); localStorage.setItem('erp.lang.asked', '1'); } catch { /* ignore */ }
    location.reload();
  };
  // The walk: every Lab screen in the order a new user meets them, with Back, Next and how many are picked.
  const at = screen ? WALK_SCREENS.findIndex((s) => s.key === screen.key) : -1;
  const pickedCount = WALK_SCREENS.filter((s) => pickOf(feed, s.key, s.question)).length;
  const go = (s: (typeof WALK_SCREENS)[number] | undefined) => { if (s) location.href = screenUrl(s); };
  // Phone widths: a handle to make the sheet smaller or bigger.
  const handle = phone ? (
    <div className="sheet-handle">
      <button type="button" className="btn ghost" aria-label={L('Show less')} title={L('Show less')} onClick={() => setSheet(sheet === 'full' ? 'half' : 'peek')}>▾</button>
      <span className="sheet-grip" aria-hidden="true" />
      <button type="button" className="btn ghost" aria-label={L('Show more')} title={L('Show more')} disabled={sheet === 'full'} onClick={() => setSheet('full')}>▴</button>
    </div>
  ) : null;
  const top = (
    <div className="edit-top">
      {handle}
      <div className="edit-row-who">
        {feed ? (
          <select aria-label={L('Your name…')} value={me} onChange={(e) => chooseMe(e.target.value)}>
            <option value="">{L('Your name…')}</option>
            {feed.people.map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        ) : null}
        {!framed ? <button type="button" className="btn small" onClick={switchLang}>{lang === 'ar' ? 'English' : 'عربي'}</button> : null}
        {!framed && screen ? <button type="button" className="btn small" onClick={() => setFrame(390)}>{L('Phone 390')}</button> : null}
        {!framed && screen ? <button type="button" className="btn small" onClick={() => setFrame(360)}>{L('Phone 360')}</button> : null}
        {!framed && isParked(screen) ? <button type="button" className="btn small" onClick={() => setIndex(true)}>{L('All questions')}</button> : null}
      </div>
      <div className="edit-walk">
        <div className="walk-line" aria-hidden="true"><i style={{ width: `${(pickedCount / WALK_SCREENS.length) * 100}%` }} /></div>
        <div className="edit-walk-row">
          <button type="button" className="btn small" disabled={at <= 0} onClick={() => go(WALK_SCREENS[at - 1])}>{L('← Back')}</button>
          <select aria-label={L('Go to a screen')} value={at >= 0 ? (WALK_SCREENS[at]?.key ?? '') : ''} onChange={(e) => go(WALK_SCREENS.find((s) => s.key === e.target.value))}>
            {at < 0 ? <option value="">—</option> : null}
            {WALK_SCREENS.map((s, n) => <option key={s.key} value={s.key}>{`${n + 1}. ${N(s.label)}${pickOf(feed, s.key, s.question) ? ' ✓' : ''}`}</option>)}
          </select>
          <button type="button" className="btn small main" disabled={at >= WALK_SCREENS.length - 1} onClick={() => go(at < 0 ? WALK_SCREENS[0] : WALK_SCREENS[at + 1])}>{L('Next →')}</button>
        </div>
        <p className="muted">{L('{i} of {n} · {p} picked', { i: at >= 0 ? at + 1 : '–', n: WALK_SCREENS.length, p: pickedCount })}</p>
      </div>
      {offline ? <p className="warn">{L('Comments are not connected on this address.')}</p> : null}
      {msg ? <p className="msg" role="status">{msg}</p> : null}
    </div>
  );
  const fold = () => { setPanel(false); setPicked(null); setListHover(null); };
  const edgeTab = (
    <button type="button" className={`edgetab ${side}`} onClick={() => setPanel(true)} title={L('Open the Design Lab (Ctrl+Shift+D)')} aria-label={L('Open the Design Lab (Ctrl+Shift+D)')}>
      <span>{L('Design Lab')} · <bdi>{at >= 0 ? L('{i} of {n}', { i: at + 1, n: WALK_SCREENS.length }) : WALK_SCREENS.length}</bdi></span>
    </button>
  );
  const shell = (body: ReactNode) => (
    <aside className={`edit ${side}${phone ? ` sheet ${sheet === 'full' ? 'full' : 'half'}` : ''}`} aria-label={L('Design Lab')}>
      <div className="edit-head">
        <b className="edit-brand">{L('Design Lab')}</b>
        <span className="edit-tools">
          <button type="button" className="btn ghost" onClick={() => setSide(side === 'end' ? 'start' : 'end')} title={L('Move the panel to the other side')} aria-label={L('Move the panel to the other side')}>⇄</button>
          <button type="button" className="btn ghost" onClick={fold} title={L('Fold the panel (Ctrl+Shift+D)')} aria-label={L('Fold the panel (Ctrl+Shift+D)')}>⇥</button>
        </span>
      </div>
      {body}
    </aside>
  );
  // First time: three lines, who you are, Start. Start forgets this computer's old drafts and versions (your comments stay).
  if (intro && !framed) {
    const start = () => {
      try {
        for (const k of Object.keys(localStorage)) if (/^lab2\.(v|draft|hist|hist2)\./.test(k)) localStorage.removeItem(k);
        localStorage.setItem(INTRO, new Date().toISOString());
        localStorage.setItem(WALKED, '1');
        localStorage.setItem(PANEL, 'open');
      } catch { /* private mode */ }
      location.href = screenUrl(WALK_SCREENS[0] as (typeof WALK_SCREENS)[number]);
    };
    return (
      <>
        {shell(
          <div className="edit-body edit-intro">
            <h2>{L('Welcome to the Design Lab')}</h2>
            <p>{L('You will go through every screen, from Sign in onwards. On each one:')}</p>
            <ol>
              <li>{L('Pick a version (A, B, C…).')}</li>
              <li>{L('Edit its parts: take a part from another version, hide it, space it, rename it.')}</li>
              <li>{L('Save your pick.')}</li>
            </ol>
            <label className="edit-who">{L('Who are you?')}
              <select value={me} onChange={(e) => chooseMe(e.target.value)}>
                <option value="">{L('Your name…')}</option>
                {(feed?.people ?? []).map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
            <button type="button" className="btn main big" disabled={!me} onClick={start}>{L('Start')}</button>
            <p className="muted">{L('Your comments and notes are kept.')}</p>
            <button type="button" className="btn small" onClick={switchLang}>{lang === 'ar' ? 'English' : 'عربي'}</button>
          </div>,
        )}
      </>
    );
  }
  if (!screen) {
    return (
      <>
        {indexView}
        {panel ? shell(<>{top}<div className="edit-body"><p className="muted">{L('This page is not a Lab screen. Use the list or Next to go to one.')}</p></div></>) : edgeTab}
      </>
    );
  }

  const isDecider = !!feed && me === feed.decider;
  // Every version change is a draft step with Undo (Q4a); it becomes the pick only with "Save as my pick".
  const choose = (v: string) => {
    if (v === dr.draft.base) return;
    if (screen?.pathVer) { history.pushState(null, '', screen.pathVer.to(v)); dispatchEvent(new PopStateEvent('popstate')); }
    const parts = Object.fromEntries(Object.entries(dr.draft.parts).filter(([, x]) => x !== v));
    dr.change({ ...dr.draft, base: v, parts }, `Built on version ${v}`);
    setPicked(null);
  };
  const savePick = async () => {
    if (isParked(screen)) { setMsg(L('Parked: this screen is in the archive, read only. Picks are made on the new screens now.')); return; }
    if (!me) { setMsg(L('Choose your name first.')); return; }
    try {
      const d = dr.draft;
      const r = await saveSpec(me, screen.key, screen.question, d.base, d.parts, d.tweaks);
      setFeed(r.feed);
      setMsg(isDecider ? L('Saved: this is your pick.') : L('Saved as your advice.'));
    } catch { setMsg(L('Not saved: no connection. Try again.')); }
  };
  // One save, one label: in the panel only.
  const nEdits = Object.keys(dr.draft.parts).length + Object.keys(dr.draft.tweaks).length;
  const savedDraft = spec ? { base: spec.base, parts: spec.parts ?? {}, tweaks: spec.tweaks ?? {} } : null;
  const unsaved = !savedDraft || JSON.stringify(savedDraft) !== JSON.stringify(dr.draft);
  const editsText = nEdits === 1 ? L(' (1 edit)') : nEdits ? L(' ({n} edits)', { n: nEdits }) : '';
  const saveLabel = isParked(screen) ? L('Parked · read-only') : isDecider ? (unsaved ? `${L('Save as my pick')}${editsText}` : L('✓ This is your pick')) : `${L('Save as my advice')}${editsText}`;
  const title = (
    <>
      {screens.length > 1 ? (
        <label className="edit-onpage"><span className="muted">{L('Screen on this page')}</span>
        <select className="screen" aria-label={L('Screen on this page')} value={screen.key} onChange={(e) => { setSelKey(e.target.value); setPicked(null); }}>
          {screens.map((s) => <option key={s.key} value={s.key}>{N(s.label)}</option>)}
        </select></label>
      ) : <b>{N(screen.label)}</b>}
      {!isParked(screen) ? <LiveBadge s={screen} picked={!!spec} /> : null}
      {!isParked(screen) ? <span className="taste-final-wrap"><FinalButton screen={screen.key} question={screen.question} isDecider={isDecider} hasPick={!!spec} feed={feed} me={me} setFeed={setFeed} onErr={setMsg} /></span> : null}
      {isParked(screen) ? <span className="parked"><span className="live-badge lab">{L('Parked · read-only')}</span> <a href="/bx">{L('Back to the new screens')}</a></span> : <a className="archive-link" href="/directions">{L('Archive')}</a>}
      <div className="edit-verrow">
        <fieldset className="seg" aria-label={L('Version')}>
          {screen.versions.map((v) => (
            <button key={v.value} type="button" className={spec?.base === v.value ? 'picked' : undefined} aria-pressed={ver === v.value} title={`${N(v.label)}${spec?.base === v.value ? ` · ${L('Picked')}` : ''}`} onClick={() => choose(v.value)}>{v.value}{spec?.base === v.value ? ' ✓' : ''}</button>
          ))}
        </fieldset>
      </div>
      <div className="acts">
        <button type="button" className="btn small" aria-pressed={mode === 'comment'} onClick={() => { const on = mode !== 'comment'; setMode(on ? 'comment' : 'use'); setMsg(on ? L('Click a part to select it, then confirm. Esc goes back.') : ''); }}>{L('Comment on a part')}</button>
        <button type="button" className="btn small" aria-pressed={panel && tab === 'notes' && !!picked && isWhole(picked.part)} title={L('A note on the whole screen, not on one part')}
          onClick={() => { setMode('use'); openPart({ part: wholeOf(screen), pin: null, hint: '' }); }}>{L('Note on this screen')}</button>
      </div>
      {screen.phoneOnly && !framed ? <p className="warn">{L('The phone menu shows at phone width: press Phone 390.')}</p> : null}
    </>
  );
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
        const topY = Math.min(armed.y + 14, window.innerHeight - 120);
        const left = Math.max(8, Math.min(armed.x - 20, window.innerWidth - 260));
        return (
          <>
            <div className="hover armed" style={{ left: r.left - GAP, top: r.top - GAP, width: r.width + 2 * GAP, height: r.height + 2 * GAP }}>
              <span>{partLabel(screen, armed.part)}</span>
            </div>
            <div className="arm" role="dialog" aria-label={L('Comment on {part}?', { part: partLabel(screen, armed.part) })} style={{ left, top: topY }}>
              <p>{L('Comment on {part}?', { part: partLabel(screen, armed.part) })}</p>
              <div className="acts">
                <button type="button" className="btn main" onClick={() => openPart(armed)}>{L('Comment here')}</button>
                <button type="button" className="btn" onClick={() => setArmed(null)}>{L('Cancel')}</button>
              </div>
              <p className="muted">{L('Or click it again. Esc cancels.')}</p>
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
            title={`${c.person}: ${c.text}`} aria-label={`${c.person}: ${c.text}`}
            onClick={() => { setPicked({ part: c.part, pin: null, hint: '' }); setTab('notes'); setPanel(true); }}>{n}</button>
        );
      })}

      {indexView}
      {panel && !frame && phone && sheet === 'peek' ? (
        <aside className="edit sheet peek" aria-label={L('Design Lab')}>
          <div className="peek-row">
            <button type="button" className="btn small" disabled={at <= 0} aria-label={L('← Back')} onClick={() => go(WALK_SCREENS[at - 1])}>{lang === 'ar' ? '→' : '←'}</button>
            <bdi className="peek-pos">{at >= 0 ? L('{i} of {n}', { i: at + 1, n: WALK_SCREENS.length }) : '–'}</bdi>
            <button type="button" className="btn small main" disabled={at >= WALK_SCREENS.length - 1} aria-label={L('Next →')} onClick={() => go(at < 0 ? WALK_SCREENS[0] : WALK_SCREENS[at + 1])}>{lang === 'ar' ? '←' : '→'}</button>
            {me ? <button type="button" className="btn small main peek-save" onClick={() => void savePick()}>{saveLabel}</button> : <span className="muted peek-save">{L('Choose your name above to save.')}</span>}
            <button type="button" className="btn small" onClick={() => setSheet('half')}>{L('More ▴')}</button>
          </div>
        </aside>
      ) : panel && !frame ? (
        <EditPanel screen={screen} cls={phone ? `sheet ${sheet}` : undefined} pickBase={spec?.base ?? null} decider={feed?.decider ?? 'Ben'} isDecider={isDecider} me={me}
          tab={tab} setTab={setTab} side={side} setSide={setSide} onFold={fold} top={top} title={title}
          choose={choose} savePick={() => void savePick()} saveLabel={saveLabel} dr={dr} saved={savedDraft}
          comments={comments} selected={selected} select={(p) => { setSelected(p); const el = p ? partEl(p) : null; el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }}
          hoverPart={setListHover} partOnPage={(p) => !!partEl(p)}
          openNotes={(p) => { setPicked(p ? { part: p, pin: null, hint: '' } : null); setTab('notes'); }}
          views={<Views screen={screen} question={(qs ?? []).find((q) => q.id === screen.question) ?? null} ver={ver} choose={choose} me={me} feed={feed} setFeed={setFeed}
            onClose={fold} />}
          notes={<Panel screen={screen} ver={ver} me={isParked(screen) ? '' : me} feed={feed} comments={comments} picked={picked} setPicked={setPicked}
            setFeed={setFeed} onClose={fold} />}
          undecided={0}
          voteFor={isParked(screen) ? undefined : (v) => <VoteRow screen={screen.key} ver={v} feed={feed} me={me} setFeed={setFeed} onErr={setMsg} />}
          status={isParked(screen) ? undefined : <StatusPick screen={screen.key} question={screen.question} isDecider={isDecider} feed={feed} me={me} setFeed={setFeed} onErr={setMsg} />}
          ruleFor={isParked(screen) ? undefined : (part, label, v) => <RuleButtons key={part} screen={screen.key} part={part} partLabel={label} ver={v} feed={feed} me={me} setFeed={setFeed} onErr={setMsg} />}
          fast={null} />
      ) : !frame ? edgeTab : null}

      {frame ? (
        <div className="frame" role="dialog" aria-label={`Phone width ${frame}`}>
          <div className="frame-top">
            <b>{L('Phone width {w} px', { w: frame })}</b>
            <span className="muted">{L('The same page; comments and pins work here too.')}</span>
            <button type="button" className="btn" onClick={() => setFrame(null)}>{L('Close')}</button>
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
    if (!me) { setErr(L('Choose your name first.')); return; }
    const parent = reply ? comments.find((c) => c.id === reply) : null;
    const part = parent?.part ?? picked?.part;
    if (!part) { setErr(L('Pick a part first: press “Comment on a part” and click it.')); return; }
    try {
      const r = await addComment({ person: me, screen: screen.key, part, ver: parent?.ver ?? ver, text: t, ...(parent ? { replyTo: parent.id } : picked?.pin ? { pin: picked.pin } : {}), ...(picked?.hint && !parent ? { hint: picked.hint } : {}) });
      setFeed(r.feed);
      setText('');
      setReply(null);
      setErr('');
      if (!parent && picked) setPicked({ ...picked, pin: null });
    } catch { setErr(L('Not sent: no connection. Your text is still here; try again.')); }
  };
  const act = async (f: () => Promise<{ feed: Lab2Feed }>) => { try { setFeed((await f()).feed); } catch { setErr(L('No connection. Try again.')); } };

  return (
    <aside className="panel" aria-label={L('Notes ({n})', { n: roots.length })}>
      <div className="panel-head">
        <div>
          <b>{picked ? (isWhole(picked.part) ? L('The whole screen') : partLabel(screen, picked.part)) : L('{screen}: all comments', { screen: N(screen.label) })}</b>
          {picked?.hint ? <span className="muted"> · “{picked.hint}”</span> : null}
        </div>
        <button type="button" className="btn" onClick={onClose}>{L('Close')}</button>
      </div>
      {picked ? <button type="button" className="link" onClick={() => setPicked(null)}>{L('← All comments on this screen')}</button> : null}
      {!feed ? <p className="muted">{L('Comments are not connected on this address.')}</p> : null}
      {feed && shown.length === 0 ? <p className="muted">{picked ? (isWhole(picked.part) ? L('No notes on the whole screen yet.') : L('No comments on this part yet.')) : L('No comments on this screen yet. Write a note below, or press “Comment on a part” and click a part.')}</p> : null}
      <ol className="thread">
        {shown.map((c) => (
          <li key={c.id} className={c.resolved ? 'done' : undefined}>
            <div className="meta">
              <b>{c.person}</b> <span className="muted">· {L('version {v}', { v: c.ver })} · {fmt(c.at)}</span>
              {!picked ? <button type="button" className="link" onClick={() => setPicked({ part: c.part, pin: null, hint: '' })}>{isWhole(c.part) ? L('The whole screen') : partLabel(screen, c.part)}{onPage(c.part) ? '' : L(' (not on this version)')}</button> : null}
            </div>
            {c.hint ? <div className="muted">{L('On “{h}”', { h: c.hint })}</div> : null}
            <p>{c.text}</p>
            {repliesOf(c.id).map((x) => (
              <div key={x.id} className="reply"><b>{x.person}</b> <span className="muted">{fmt(x.at)}</span><p>{x.text}</p>
                {x.person === me ? <button type="button" className="link" onClick={() => void act(() => deleteComment(me, x.id))}>{L('Delete')}</button> : null}</div>
            ))}
            <div className="acts">
              <button type="button" className="link" onClick={() => { setReply(c.id); box.current?.focus(); }}>{L('Reply')}</button>
              {me ? <button type="button" className="link" onClick={() => void act(() => resolveComment(me, c.id, !c.resolved))}>{c.resolved ? L('Open again') : L('Done')}</button> : null}
              {c.person === me ? <button type="button" className="link" onClick={() => void act(() => deleteComment(me, c.id))}>{L('Delete')}</button> : null}
            </div>
          </li>
        ))}
      </ol>
      {feed && (picked || reply) ? (
        <div className="write">
          {reply ? <p className="muted">{L('Replying to {who}.', { who: comments.find((c) => c.id === reply)?.person ?? '' })} <button type="button" className="link" onClick={() => setReply(null)}>{L('Cancel')}</button></p>
            : picked && isWhole(picked.part) ? <p className="muted">{L('A note on the whole screen, version {v}.', { v: ver })}</p>
            : picked?.pin ? <p className="muted">{L('Pinned where you clicked, on version {v}.', { v: ver })}</p> : <p className="muted">{L('On this part, version {v}.', { v: ver })}</p>}
          <textarea ref={box} value={text} maxLength={2000} rows={3} placeholder={picked && isWhole(picked.part) ? L('What should change on this screen?') : L('What should change here?')} onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void post(); }} />
          <div className="acts"><button type="button" className="btn main" disabled={!text.trim()} onClick={() => void post()}>{L('Post')}</button><span className="muted">Ctrl+Enter</span></div>
        </div>
      ) : feed ? (
        <div className="write">
          <button type="button" className="btn main" onClick={() => setPicked({ part: wholeOf(screen), pin: null, hint: '' })}>{L('Write a note on the whole screen')}</button>
        </div>
      ) : null}
      {err ? <p className="warn" role="alert">{err}</p> : null}
    </aside>
  );
}

/** Where a screen stands on the live new UI (bellvox-app): original screens follow a pick at once; kit screens once built for real. */
const KIT_KEYS = new Set(KIT_SCREENS.map((s) => s.key));
/** The old screens' versions are parked (Ben, 1 Dec 2026): read-only, comments kept. Only the Directions take picks and comments. */
// Since the reset of 1 Dec 2026 (late): only the new ERP screens (bx) take picks and comments; the Directions and the old screens are
// the archive.
export const isParked = (s: Lab2Screen | null | undefined) => !!s && !s.key.startsWith('bx');
function liveState(s: Lab2Screen, picked: boolean): 'live' | 'building' | 'lab' {
  if (!KIT_KEYS.has(s.key) || KIT_LIVE.includes(s.key)) return 'live';
  return picked ? 'building' : 'lab';
}
/** The words of a new screen's state on the live site (bx/coverage.ts, the same list the live menu reads). */
const coverageWord = (st: 'live' | 'sample' | 'none') => (st === 'live' ? L('Live') : st === 'sample' ? L('Sample only') : L('Not built'));
function LiveBadge({ s, picked }: { s: Lab2Screen; picked: boolean }) {
  if (s.key.startsWith('bx')) {
    const cs = liveStateOf(s.key);
    return <span className={`live-badge cov-${cs}`} title={L('On the live site (bellvox-app)')}>{coverageWord(cs)}</span>;
  }
  const st = liveState(s, picked);
  return <span className={`live-badge ${st}`}>{st === 'live' ? L('Live: built') : st === 'building' ? L('Picked, being built') : L('Lab only for now')}</span>;
}

/* "Choose fast" (Ben, 1 Dec 2026, via erp-master): every screen without a pick, in walk order, its version pictures side by side.
   One click saves that version as the pick (or as advice for anyone but the decider) and moves on. Skip moves on without saving. */
function ChooseFast({ feed, me, isDecider, setFeed }: { feed: Lab2Feed | null; me: string; isDecider: boolean; setFeed: (f: Lab2Feed) => void }) {
  const [skipped, setSkipped] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const open = WALK_SCREENS.filter((s) => !pickOf(feed, s.key, s.question));
  const done = WALK_SCREENS.length - open.length;
  const next = open.find((s) => !skipped.includes(s.key)) ?? null;
  const pick = async (s: Lab2Screen, v: string) => {
    if (!me) { setMsg(L('Choose your name first.')); return; }
    setBusy(true);
    try { const r = await saveSpec(me, s.key, s.question, v, {}, {}); setFeed(r.feed); setMsg(L('{screen}: {v} saved.', { screen: N(s.label), v })); }
    catch { setMsg(L('Not saved: no connection. Try again.')); }
    setBusy(false);
  };
  if (!feed) return <p className="muted">{L('Comments are not connected on this address.')}</p>;
  return (
    <div className="fast">
      <p className="fast-progress"><b>{L('{d} of {n} decided', { d: done, n: WALK_SCREENS.length })}</b></p>
      <div className="fast-bar" aria-hidden="true"><span style={{ inlineSize: `${(done / Math.max(1, WALK_SCREENS.length)) * 100}%` }} /></div>
      {!isDecider && me ? <p className="muted">{L('You are not the decider: a click saves your advice.')}</p> : null}
      {next ? (
        <>
          <p className="fast-name"><b>{N(next.label)}</b> <LiveBadge s={next} picked={false} /></p>
          <div className="edit-shots fast-shots">
            {next.versions.map((v) => (
              <button key={v.value} type="button" className="shot" disabled={busy} onClick={() => void pick(next, v.value)} title={N(v.label)}>
                <ShotImage screenKey={next.key} v={v.value} />
                <span className="shot-name">{N(v.label)}</span>
              </button>
            ))}
          </div>
          <div className="acts">
            <button type="button" className="btn" onClick={() => setSkipped([...skipped, next.key])}>{L('Skip')}</button>
            <a className="btn ghost" href={screenUrl(next)}>{L('Look at it')}</a>
          </div>
        </>
      ) : <p>{open.length ? L('You skipped the rest. Open them from the list when you are ready.') : L('Every screen has a pick.')}</p>}
      {skipped.length ? <button type="button" className="link" onClick={() => setSkipped([])}>{L('Show the skipped screens again ({n})', { n: skipped.length })}</button> : null}
      {msg ? <p className="muted" role="status">{msg}</p> : null}
    </div>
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
  (window as unknown as { __LAB2_SCREENS: unknown }).__LAB2_SCREENS = LAB2_SCREENS.map((s) => ({ key: s.key, label: s.label, kit: KIT_KEYS.has(s.key), live: KIT_LIVE.includes(s.key), coverage: s.key.startsWith('bx') ? liveStateOf(s.key) : undefined, open: s.open, phoneOnly: !!s.phoneOnly, versions: s.versions.map((v) => v.value) }));
  // Apply the versions chosen earlier on this computer before the first screen renders.
  for (const s of LAB2_SCREENS) {
    const v = localStorage.getItem(verKey(s.key));
    if (v) document.documentElement.setAttribute(`data-d-${s.key}`, v);
  }
  const host = document.createElement('div');
  // First visit (no intro started yet) at the Lab's front page: open Sign in, where the panel shows the intro (Ben, 1 Dec 2026).
  if (!framed && location.pathname === '/' && !q.has('lab2screen') && !q.has('preview') && !q.has('lab2')) {
    // Since 1 Dec 2026 (Ben): the Lab's front page is the Directions; the old screens are a parked archive.
    location.replace('/bx'); return;
  }
  host.id = 'lab2-root';
  host.style.setProperty('--barh', '0px'); // no bottom bar any more: the panel runs the full height
  document.body.appendChild(host);
  const shadow = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = LAB2_CSS;
  const mount = document.createElement('div');
  shadow.append(style, mount);
  createRoot(mount).render(<Lab2 />);
}
