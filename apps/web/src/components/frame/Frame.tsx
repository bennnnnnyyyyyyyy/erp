import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { BRAND } from '../../lib/brand';
import { tr } from '../../lib/i18n';
import { Link, navigate } from '../../lib/router';
import { allLinks, pinnedPaths, recentPaths, togglePinned, type Section, type SectionKey, type SectionLink } from '../../lib/sections';
import { AppIcon, PageIcon } from '../icons';
import { useLabChoice } from '../../lib/labChoice';
import './frame.css';

// The new app frame (new UI plan, 23 Nov 2026; Dynamics 365 way of working). Three versions being decided by Ben and Grant, switched in
// the Design Lab ("Screens being decided > Menu"):
//   A  Areas on top (Business Central): the app bar, then a row of the 6 sections; each opens a panel of its pages.
//   B  Left menu (Dynamics Finance / Supply Chain): Home, Recent, Pinned, then the 6 sections with their pages; folds to icons.
//   C  Search first: a big search in the app bar, a slim rail of the 6 sections; each opens a panel of its pages.
// Every version has the same app bar (logo, one search for every page, the company, the person) and keyboard search (Ctrl+K).
//   D  Search first + navigation pane (Dynamics Finance; Ben's note on the menu: "I like C search first but the Dynamics Finance style
//      menu"): C's big search, and a pane with Favorites, Recent, Workspaces and Modules (30 Nov 2026, "3 more options").
//   E  Site map: a slim bar with "All pages", which opens every section's pages at once; a breadcrumb shows where you are.
//   F  Dock: the sections float in a dock at the bottom of the screen; one opens its pages above the dock.
// On a phone D, E and F use the drawer (the phone menu is its own question).
export type FrameVersion = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';

const HOME_ICON = (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 11l9-7 9 7" />
    <path d="M5 10v10h14V10" />
  </svg>
);
const SECTION_APP: Record<SectionKey, string> = { home: '', sell: 'sales', buy: 'purchasing', stock: 'inventory', money: 'finance', settings: 'settings' };
export function SectionIcon({ k }: { k: SectionKey }) {
  return k === 'home' ? HOME_ICON : <AppIcon appKey={SECTION_APP[k]} name={k} />;
}

/** One search for every page the person can open (Ctrl+K or / from anywhere). Records come later with the search endpoint. */
/** Design Lab 2: fixed part names (lab2/parts.ts). The frame holds two Lab screens: the menu ("frame") and the phone menu ("phone"). */
const fpart = (screen: 'frame' | 'phone', id: string) => ({ 'data-part': `${screen}.${id}` });

function PageSearch({ sections, big = false }: { sections: Section[]; big?: boolean }) {
  const { t } = { t: tr };
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const listId = useId();
  const links = useMemo(() => allLinks(sections), [sections]);
  const sectionLabel = (l: SectionLink) => t(sections.find((s) => s.groups.some((g) => g.app === l.app))?.label ?? '');
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    const all = links.map((l) => ({ l, label: t(l.page.label), app: t(l.app.name) }));
    return (s ? all.filter((x) => x.label.toLowerCase().includes(s) || x.app.toLowerCase().includes(s) || x.l.page.label.toLowerCase().includes(s)) : all).slice(0, 8);
  }, [q, links, t]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      // composedPath()[0]: the real element, also inside a shadow root (the Lab bar's comment box), where e.target is only the host.
      const el = (e.composedPath()[0] ?? e.target) as HTMLElement;
      const typing = typeof el?.closest === 'function' && el.closest('input, textarea, select, [contenteditable]');
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, []);
  const go = (to: string) => {
    setOpen(false);
    setQ('');
    input.current?.blur();
    navigate(to);
  };
  return (
    <div className={big ? 'fr-search fr-search-big' : 'fr-search'}>
      <svg className="fr-search-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      <input
        ref={input}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={tr('Search for a page')}
        placeholder={big ? tr('What do you want to do? Type a page, for example "invoice"') : tr('Search for a page')}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, hits.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && hits[active]) { e.preventDefault(); go(hits[active].l.to); }
          else if (e.key === 'Escape') { setOpen(false); input.current?.blur(); }
        }}
      />
      <span className="fr-kbd" aria-hidden="true">Ctrl K</span>
      {open && hits.length > 0 && (
        <ul className="fr-hits" id={listId} role="listbox">
          {hits.map((h, i) => (
            <li key={h.l.to} role="option" aria-selected={i === active} onMouseDown={(e) => { e.preventDefault(); go(h.l.to); }} onMouseEnter={() => setActive(i)}>
              <span className="fr-hit-icon"><PageIcon appKey={h.l.app.key} path={h.l.page.path} /></span>
              <span className="fr-hit-label">{h.label}</span>
              <span className="fr-hit-where">{sectionLabel(h.l)} · {h.app}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** The pages of one section, grouped by app (used by the panels in A and C and the "All pages" map). */
function SectionPanel({ section, current, onPick }: { section: Section; current: string; onPick: () => void }) {
  return (
    <div className="fr-panel-groups">
      {section.groups.map((g) => (
        <div key={g.app.key} className="fr-panel-group">
          <p className="fr-panel-head">{tr(g.app.name)}</p>
          {g.links.map((l) => (
            <Link key={l.to} to={l.to} className={l.to === current ? 'fr-plink active' : 'fr-plink'} onClick={onPick}>
              <span className="fr-plink-icon"><PageIcon appKey={l.app.key} path={l.page.path} /></span>
              {tr(l.page.label)}
            </Link>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Closes an open panel on Escape or a click outside. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && close();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('mousedown', down);
      document.removeEventListener('keydown', key);
    };
  }, [open, close, ref]);
}

type FrameProps = {
  version: FrameVersion;
  sections: Section[];
  current: SectionKey;
  path: string;
  /** Company logo and name, the light/dark switch, the bell, the account menu: the same in every version. */
  end: ReactNode;
  children: ReactNode;
};

function AppBar({ sections, end, big, onMenu, menuOpen }: { sections: Section[]; end: ReactNode; big?: boolean; onMenu: () => void; menuOpen: boolean }) {
  return (
    <header className="fr-bar" {...fpart('frame', 'bar')}>
      <button type="button" {...fpart('phone', 'menu-button')} className="fr-menu-btn" onClick={onMenu} aria-expanded={menuOpen} aria-label={tr('Menu')}>☰</button>
      <Link to="/" className="fr-brand" title={BRAND.name} {...fpart('frame', 'brand')}>
        <img src={BRAND.logo} alt={BRAND.name} />
        <span aria-hidden="true">{BRAND.suffix}</span>
      </Link>
      <div className={big ? 'fr-bar-mid fr-bar-mid-big' : 'fr-bar-mid'} {...fpart('frame', 'search')}><PageSearch sections={sections} big={big} /></div>
      <div className="fr-bar-end" {...fpart('frame', 'account')}>{end}</div>
    </header>
  );
}

/* A: areas on top */
function AreasTop({ sections, current, path, onPick }: { sections: Section[]; current: SectionKey; path: string; onPick: () => void }) {
  const [open, setOpen] = useState<SectionKey | null>(null);
  const ref = useRef<HTMLElement>(null);
  useDismiss(open !== null, () => setOpen(null), ref);
  const cur = sections.find((s) => s.key === current);
  const quick = cur && cur.key !== 'home' ? cur.groups[0]?.links.slice(0, 7) ?? [] : [];
  return (
    <nav className="fr-areas" ref={ref} aria-label={tr('Menu')} {...fpart('frame', 'areas')}>
      <div className="fr-areas-row">
        {sections.map((s) =>
          s.key === 'home' ? (
            <Link key={s.key} to="/" className={current === 'home' ? 'fr-area active' : 'fr-area'}>{tr(s.label)}</Link>
          ) : (
            <button key={s.key} type="button" className={current === s.key ? 'fr-area active' : 'fr-area'} aria-expanded={open === s.key} onClick={() => setOpen(open === s.key ? null : s.key)}>
              {tr(s.label)} <span className="fr-caret" aria-hidden="true">▾</span>
            </button>
          ),
        )}
      </div>
      {quick.length > 0 && (
        <div className="fr-quick" {...fpart('frame', 'quick')}>
          {quick.map((l) => (
            <Link key={l.to} to={l.to} className={l.to === path ? 'fr-qlink active' : 'fr-qlink'}>{tr(l.page.label)}</Link>
          ))}
        </div>
      )}
      {open && (
        <div className="fr-drop" {...fpart('frame', 'dropdown')}>
          <SectionPanel section={sections.find((s) => s.key === open)!} current={path} onPick={() => { setOpen(null); onPick(); }} />
        </div>
      )}
    </nav>
  );
}

/* B: left menu */
function MenuItem({ l, path, folded, pins, onPins }: { l: SectionLink; path: string; folded: boolean; pins: string[]; onPins: (p: string[]) => void }) {
  return (
    <span className="fr-li-row">
      <Link to={l.to} className={l.to === path ? 'fr-li active' : 'fr-li'} aria-current={l.to === path ? 'page' : undefined} title={folded ? tr(l.page.label) : undefined}>
        <span className="fr-li-icon"><PageIcon appKey={l.app.key} path={l.page.path} /></span>
        <span className="fr-li-text">{tr(l.page.label)}</span>
      </Link>
      {!folded && (
        <button type="button" className={pins.includes(l.to) ? 'fr-pin on' : 'fr-pin'} aria-pressed={pins.includes(l.to)} aria-label={tr('Pin to the menu')} onClick={() => { togglePinned(l.to); onPins(pinnedPaths()); }}>★</button>
      )}
    </span>
  );
}

function LeftMenu({ sections, current, path, folded, onFold, onExpand, foldLabel, start }: { sections: Section[]; current: SectionKey; path: string; folded: boolean; onFold: () => void; onExpand?: () => void; foldLabel?: string; start?: SectionKey }) {
  const links = useMemo(() => allLinks(sections), [sections]);
  const byPath = (p: string) => links.find((l) => l.to === p);
  const [openKey, setOpenKey] = useState<SectionKey | null>(start ?? current);
  const [pins, setPins] = useState(pinnedPaths);
  useEffect(() => setOpenKey(start ?? current), [current, start]);
  const recent = recentPaths().map(byPath).filter((l): l is SectionLink => !!l).slice(0, 5);
  const pinned = pins.map(byPath).filter((l): l is SectionLink => !!l);
  return (
    <nav className={folded ? 'fr-left folded' : 'fr-left'} aria-label={tr('Menu')} {...fpart('frame', 'left')}>
      <button type="button" {...fpart('frame', 'left.fold')} className="fr-fold" onClick={onFold} aria-label={foldLabel ?? (folded ? tr('Open the menu') : tr('Fold the menu'))} title={foldLabel}>{foldLabel ? (folded ? '»' : foldLabel) : folded ? '»' : '«'}</button>
      <Link to="/" className={path === '/' || path === '' ? 'fr-li active' : 'fr-li'}>
        <span className="fr-li-icon">{HOME_ICON}</span><span className="fr-li-text">{tr('Home')}</span>
      </Link>
      {!folded && pinned.length > 0 && (
        <div className="fr-lgroup" {...fpart('frame', 'left.pinned')}><p className="fr-lhead">{tr('Pinned')}</p>{pinned.map((l) => <MenuItem path={path} folded={folded} pins={pins} onPins={setPins} key={`p${l.to}`} l={l} />)}</div>
      )}
      {!folded && recent.length > 0 && (
        <div className="fr-lgroup" {...fpart('frame', 'left.recent')}><p className="fr-lhead">{tr('Recent')}</p>{recent.map((l) => <MenuItem path={path} folded={folded} pins={pins} onPins={setPins} key={`r${l.to}`} l={l} />)}</div>
      )}
      <div className="fr-lgroup" {...fpart('frame', 'left.sections')}>
        {!folded && <p className="fr-lhead">{tr('Sections')}</p>}
        {sections.filter((s) => s.key !== 'home').map((s) => (
          <div key={s.key} className="fr-lsec">
            <button type="button" className={current === s.key ? 'fr-lsec-btn active' : 'fr-lsec-btn'} data-sec={s.key} aria-expanded={openKey === s.key} title={folded ? tr(s.label) : undefined}
              onClick={() => (folded ? (onExpand ? (onExpand(), setOpenKey(s.key)) : navigate(s.first)) : setOpenKey(openKey === s.key ? null : s.key))}>
              <span className="fr-li-icon"><SectionIcon k={s.key} /></span>
              <span className="fr-li-text">{tr(s.label)}</span>
              {!folded && <span className="fr-caret" aria-hidden="true">{openKey === s.key ? '▾' : '▸'}</span>}
            </button>
            {!folded && openKey === s.key && (
              <div className="fr-lsec-pages">
                {s.groups.map((g) => (
                  <div key={g.app.key}>
                    {s.groups.length > 1 && <p className="fr-lsub">{tr(g.app.name)}</p>}
                    {g.links.map((l) => <MenuItem path={path} folded={folded} pins={pins} onPins={setPins} key={l.to} l={l} />)}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </nav>
  );
}

/* D: Dynamics Finance navigation pane, beside C's big search. */
function NavPane({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const links = useMemo(() => allLinks(sections), [sections]);
  const byPath = (p: string) => links.find((l) => l.to === p);
  const [pins, setPins] = useState(pinnedPaths);
  const [open, setOpen] = useState<Record<string, boolean>>({ fav: true, recent: true, ws: true, mod: false });
  const [modOpen, setModOpen] = useState<string | null>(null);
  const recent = recentPaths().map(byPath).filter((l): l is SectionLink => !!l).slice(0, 5);
  const pinned = pins.map(byPath).filter((l): l is SectionLink => !!l);
  const apps = sections.flatMap((s) => s.groups);
  const head = (k: string, label: string) => (
    <button type="button" className="fr-nhead" aria-expanded={!!open[k]} onClick={() => setOpen((o) => ({ ...o, [k]: !o[k] }))}>
      <span className="fr-caret" aria-hidden="true">{open[k] ? '▾' : '▸'}</span>{label}
    </button>
  );
  return (
    <nav className="fr-left fr-nav" aria-label={tr('Menu')} {...fpart('frame', 'nav')}>
      <Link to="/" className={path === '/' || path === '' ? 'fr-li active' : 'fr-li'}><span className="fr-li-icon">{HOME_ICON}</span><span className="fr-li-text">{tr('Home')}</span></Link>
      <div {...fpart('frame', 'nav.favorites')}>{head('fav', tr('Favorites'))}
        {open.fav && (pinned.length ? pinned.map((l) => <MenuItem key={`f${l.to}`} l={l} path={path} folded={false} pins={pins} onPins={setPins} />) : <p className="fr-nempty">{tr('Pin a page with ☆ to keep it here.')}</p>)}
      </div>
      <div {...fpart('frame', 'nav.recent')}>{head('recent', tr('Recent'))}
        {open.recent && recent.map((l) => <MenuItem key={`r${l.to}`} l={l} path={path} folded={false} pins={pins} onPins={setPins} />)}
      </div>
      <div {...fpart('frame', 'nav.workspaces')}>{head('ws', tr('Workspaces'))}
        {open.ws && sections.filter((s) => s.key !== 'home').map((s) => (
          <Link key={s.key} to={s.first} className={current === s.key ? 'fr-li active' : 'fr-li'}><span className="fr-li-icon"><SectionIcon k={s.key} /></span><span className="fr-li-text">{tr(s.label)}</span></Link>
        ))}
      </div>
      <div {...fpart('frame', 'nav.modules')}>{head('mod', tr('Modules'))}
        {open.mod && apps.map((g) => (
          <div key={g.app.key}>
            <button type="button" className="fr-nmod" aria-expanded={modOpen === g.app.key} onClick={() => setModOpen(modOpen === g.app.key ? null : g.app.key)}>{tr(g.app.name)}</button>
            {modOpen === g.app.key && g.links.map((l) => <MenuItem key={`m${l.to}`} l={l} path={path} folded={false} pins={pins} onPins={setPins} />)}
          </div>
        ))}
      </div>
    </nav>
  );
}

/* E: site map. "All pages" opens every section's pages at once; a breadcrumb under the bar. */
function SiteMap({ sections, current, path, open, setOpen }: { sections: Section[]; current: SectionKey; path: string; open: boolean; setOpen: (o: boolean) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  const links = useMemo(() => allLinks(sections), [sections]);
  const here = links.find((l) => l.to === path);
  const sec = sections.find((s) => s.key === current);
  return (
    <div className="fr-map" ref={ref}>
      <div className="fr-crumbs" {...fpart('frame', 'crumbs')}>
        <button type="button" className="fr-allbtn" aria-expanded={open} onClick={() => setOpen(!open)} {...fpart('frame', 'all-pages')}>☰ {tr('All pages')}</button>
        <Link to="/">{tr('Home')}</Link>
        {sec && sec.key !== 'home' ? <><span aria-hidden="true">›</span><Link to={sec.first}>{tr(sec.label)}</Link></> : null}
        {here ? <><span aria-hidden="true">›</span><span className="fr-crumb-now">{tr(here.page.label)}</span></> : null}
      </div>
      {open && (
        <div className="fr-mapall" {...fpart('frame', 'sitemap')}>
          {sections.filter((s) => s.key !== 'home').map((s) => (
            <section key={s.key} className="fr-mapsec">
              <h2><span className="fr-li-icon"><SectionIcon k={s.key} /></span>{tr(s.label)}</h2>
              <SectionPanel section={s} current={path} onPick={() => setOpen(false)} />
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

/* F: a dock of the sections at the bottom; one opens its pages above the dock. */
function Dock({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [open, setOpen] = useState<SectionKey | null>(null);
  const ref = useRef<HTMLElement>(null);
  useDismiss(open !== null, () => setOpen(null), ref);
  useEffect(() => setOpen(null), [path]);
  const sec = sections.find((s) => s.key === open);
  return (
    <nav className="fr-dock" ref={ref} aria-label={tr('Menu')} {...fpart('frame', 'dock')}>
      {sec && (
        <div className="fr-dockpanel" {...fpart('frame', 'dock.panel')}>
          <p className="fr-flyout-title">{tr(sec.label)}</p>
          <SectionPanel section={sec} current={path} onPick={() => setOpen(null)} />
        </div>
      )}
      {sections.map((s) => (
        <button key={s.key} type="button" className={current === s.key ? 'fr-dockbtn active' : 'fr-dockbtn'} aria-expanded={s.key === 'home' ? undefined : open === s.key}
          title={tr(s.label)} onClick={() => (s.key === 'home' ? navigate('/') : setOpen(open === s.key ? null : s.key))}>
          <span className="fr-rail-icon"><SectionIcon k={s.key} /></span>
          <span className="fr-dock-text">{tr(s.label)}</span>
        </button>
      ))}
    </nav>
  );
}

/* C: rail + search first */
/* C: the icon rail. Ben (30 Nov and 1 Dec 2026): "C, and it expands to B on demand (hover or click)". Hovering opens the full B menu
   over the rail and it folds back when the pointer leaves; a click opens it at that section and keeps it open until a click outside,
   Escape or the fold button. On a phone the rail is the drawer and a section opens its fly-out, as before. */
function Rail({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [open, setOpen] = useState<SectionKey | null>(null);
  const [wide, setWide] = useState<{ start: SectionKey; stuck: boolean } | null>(null);
  const phone = useMedia('(max-width: 760px)');
  const timer = useRef<number | undefined>(undefined);
  const ref = useRef<HTMLElement>(null);
  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(fn, ms); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => setWide(null), [path]);
  useDismiss(open !== null || wide !== null, () => { setOpen(null); setWide(null); }, ref);
  const sec = sections.find((s) => s.key === open);
  return (
    <nav className={wide ? 'fr-rail wide' : 'fr-rail'} ref={ref} aria-label={tr('Menu')} {...fpart('frame', 'rail')}
      onMouseEnter={() => { if (!phone) later(() => setWide((w) => w ?? { start: current, stuck: false }), 200); }}
      onMouseLeave={() => { if (!phone) later(() => setWide((w) => (w?.stuck ? w : null)), 280); }}>
      {sections.map((s) => (
        <button key={s.key} type="button" className={current === s.key ? 'fr-rail-btn active' : 'fr-rail-btn'} aria-expanded={s.key === 'home' ? undefined : phone ? open === s.key : wide?.start === s.key}
          onClick={() => (s.key === 'home' ? (setOpen(null), setWide(null), navigate('/')) : phone ? setOpen(open === s.key ? null : s.key) : (window.clearTimeout(timer.current), setWide({ start: s.key, stuck: true })))}>
          <span className="fr-rail-icon"><SectionIcon k={s.key} /></span>
          <span className="fr-rail-text">{tr(s.label)}</span>
        </button>
      ))}
      {wide && !phone && (
        <div className="fr-rail-wide" {...fpart('frame', 'left')}>
          <LeftMenu sections={sections} current={current} path={path} folded={false} start={wide.start} onFold={() => setWide(null)} foldLabel="«" />
        </div>
      )}
      {sec && phone && (
        <div className="fr-flyout" {...fpart('frame', 'flyout')}>
          <p className="fr-flyout-title">{tr(sec.label)}</p>
          <SectionPanel section={sec} current={path} onPick={() => setOpen(null)} />
        </div>
      )}
    </nav>
  );
}

/* Phones (new UI, versions being decided: Design Lab "Phone menu"). A is the drawer from the ☰ button (above).
   D round button and sheet, E section title, F icon grid (30 Nov 2026, "3 more options"; below the C swipe rows). */
/* B: a bottom tab bar under the thumb; a tab opens a sheet with that section's pages. */
function BottomBar({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [open, setOpen] = useState<SectionKey | null>(null);
  const ref = useRef<HTMLElement>(null);
  useDismiss(open !== null, () => setOpen(null), ref);
  useEffect(() => setOpen(null), [path]);
  const main = sections.filter((s) => s.key !== 'money' && s.key !== 'settings').slice(0, 4);
  const more = sections.filter((s) => !main.includes(s));
  const sheet = open === ('more' as SectionKey) ? null : sections.find((s) => s.key === open);
  return (
    <nav className="fr-bottom" ref={ref} aria-label={tr('Menu')} {...fpart('phone', 'tabs')}>
      {(sheet || open === ('more' as SectionKey)) && (
        <div className="fr-sheet" {...fpart('phone', 'sheet')}>
          {sheet ? <><p className="fr-flyout-title">{tr(sheet.label)}</p><SectionPanel section={sheet} current={path} onPick={() => setOpen(null)} /></> : (
            more.map((s) => <div key={s.key}><p className="fr-flyout-title">{tr(s.label)}</p><SectionPanel section={s} current={path} onPick={() => setOpen(null)} /></div>)
          )}
        </div>
      )}
      {main.map((s) => (
        <button key={s.key} type="button" className={current === s.key ? 'fr-tab active' : 'fr-tab'} onClick={() => (s.key === 'home' ? navigate('/') : setOpen(open === s.key ? null : s.key))}>
          <span className="fr-rail-icon"><SectionIcon k={s.key} /></span>{tr(s.label)}
        </button>
      ))}
      {more.length > 0 && (
        <button type="button" className={more.some((s) => s.key === current) ? 'fr-tab active' : 'fr-tab'} onClick={() => setOpen(open === ('more' as SectionKey) ? null : ('more' as SectionKey))}>
          <span className="fr-rail-icon fr-more" aria-hidden="true">•••</span>{tr('More')}
        </button>
      )}
    </nav>
  );
}

/* Phone D: a round button at the bottom corner opens a sheet with the page search and the sections (30 Nov 2026, "3 more options"). */
function PhoneFab({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [open, setOpen] = useState(false);
  const [sec, setSec] = useState<SectionKey | null>(current);
  const ref = useRef<HTMLElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  useEffect(() => setOpen(false), [path]);
  return (
    <nav className="fr-fab-wrap" ref={ref} aria-label={tr('Menu')}>
      {open && (
        <div className="fr-fabsheet" {...fpart('phone', 'fab.sheet')}>
          <PageSearch sections={sections} />
          {sections.filter((s) => s.key !== 'home').map((s) => (
            <div key={s.key} className="fr-fabsec">
              <button type="button" className={current === s.key ? 'fr-fabsec-btn active' : 'fr-fabsec-btn'} aria-expanded={sec === s.key} onClick={() => setSec(sec === s.key ? null : s.key)}>
                <span className="fr-rail-icon"><SectionIcon k={s.key} /></span>{tr(s.label)}<span className="fr-caret" aria-hidden="true">{sec === s.key ? '▾' : '▸'}</span>
              </button>
              {sec === s.key && <SectionPanel section={s} current={path} onPick={() => setOpen(false)} />}
            </div>
          ))}
        </div>
      )}
      <button type="button" className="fr-fab" aria-expanded={open} aria-label={tr('Menu')} onClick={() => setOpen((o) => !o)} {...fpart('phone', 'fab')}>{open ? '✕' : '☰'}</button>
    </nav>
  );
}

/* Phone E: the current section's name under the bar; it opens the list of sections and their pages. */
function PhoneTitle({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useDismiss(open, () => setOpen(false), ref);
  useEffect(() => setOpen(false), [path]);
  const links = useMemo(() => allLinks(sections), [sections]);
  const here = links.find((l) => l.to === path);
  const cur = sections.find((s) => s.key === current);
  return (
    <nav className="fr-ptitle" ref={ref} aria-label={tr('Menu')} {...fpart('phone', 'title')}>
      <button type="button" className="fr-ptitle-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className="fr-ptitle-sec">{tr(cur?.label ?? 'Home')}</span>
        {here ? <span className="fr-ptitle-page">{tr(here.page.label)}</span> : null}
        <span className="fr-caret" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="fr-ptitle-list" {...fpart('phone', 'title.list')}>
          {sections.map((s) => (
            <div key={s.key}>
              <Link to={s.first} className={current === s.key ? 'fr-ptitle-s active' : 'fr-ptitle-s'}><span className="fr-rail-icon"><SectionIcon k={s.key} /></span>{tr(s.label)}</Link>
              {current === s.key && s.key !== 'home' ? <SectionPanel section={s} current={path} onPick={() => setOpen(false)} /> : null}
            </div>
          ))}
        </div>
      )}
    </nav>
  );
}

/* Phone F: the ☰ button opens every page as an icon grid, like a phone's home screen. */
function PhoneGrid({ sections, path, open, onClose }: { sections: Section[]; path: string; open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fr-pgrid" role="dialog" aria-label={tr('All pages')} {...fpart('phone', 'grid')}>
      <div className="fr-pgrid-top"><b>{tr('All pages')}</b><button type="button" className="fr-pgrid-x" onClick={onClose} aria-label={tr('Close')}>✕</button></div>
      {sections.map((s) => (
        <section key={s.key} className="fr-pgrid-sec">
          <h2>{tr(s.label)}</h2>
          <div className="fr-pgrid-icons">
            {s.key === 'home' ? (
              <Link to="/" className="fr-pgrid-app" onClick={onClose}><span className="fr-pgrid-ic">{HOME_ICON}</span>{tr('Home')}</Link>
            ) : s.groups.flatMap((g) => g.links).map((l) => (
              <Link key={l.to} to={l.to} className={l.to === path ? 'fr-pgrid-app active' : 'fr-pgrid-app'} onClick={onClose}>
                <span className="fr-pgrid-ic"><PageIcon appKey={l.app.key} path={l.page.path} /></span>{tr(l.page.label)}
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

/* C: two rows that scroll sideways: the sections, then the pages of the current section. */
function SwipeRows({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const cur = sections.find((s) => s.key === current);
  const pages = cur && cur.key !== 'home' ? cur.groups.flatMap((g) => g.links) : [];
  return (
    <nav className="fr-swipe" aria-label={tr('Menu')} {...fpart('phone', 'swipe')}>
      <div className="fr-swipe-row" {...fpart('phone', 'swipe.sections')}>
        {sections.map((s) => <Link key={s.key} to={s.first} className={current === s.key ? 'fr-schip active' : 'fr-schip'}>{tr(s.label)}</Link>)}
      </div>
      {pages.length > 0 && (
        <div className="fr-swipe-row fr-swipe-pages" {...fpart('phone', 'swipe.pages')}>
          {pages.map((l) => <Link key={l.to} to={l.to} className={l.to === path ? 'fr-pchip active' : 'fr-pchip'}>{tr(l.page.label)}</Link>)}
        </div>
      )}
    </nav>
  );
}


/* G (Ben's note on the menu, 30 Nov 2026: "C, and expands to B on demand (hover or click)", "with more life"): C's big search and an
   icon rail that opens into B's full menu (Home, Pinned, Recent, sections) when you rest the mouse on it or click it. The pin keeps it
   open (kept on this computer). Warm dark rail, each section with its own colour; no red text (the colour rule). */
const G_PIN = 'erp.menu.g.pinned';
function RailToMenu({ sections, current, path }: { sections: Section[]; current: SectionKey; path: string }) {
  const [pinned, setPinned] = useState(() => { try { return localStorage.getItem(G_PIN) === '1'; } catch { return false; } });
  const [over, setOver] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const ref = useRef<HTMLDivElement>(null);
  const phone = useMedia('(max-width: 760px)');
  const open = pinned || over || phone;
  const later = (fn: () => void, ms: number) => { window.clearTimeout(timer.current); timer.current = window.setTimeout(fn, ms); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => { if (!pinned) setOver(false); }, [path, pinned]);
  useDismiss(over && !pinned, () => setOver(false), ref);
  const pin = () => { const v = !pinned; setPinned(v); setOver(false); try { localStorage.setItem(G_PIN, v ? '1' : '0'); } catch { /* private mode */ } };
  return (
    <div ref={ref} className={`fr-g-wrap${open ? ' open' : ''}${over && !pinned ? ' over' : ''}`}
      onMouseEnter={() => { if (!pinned && !phone) later(() => setOver(true), 180); }}
      onMouseLeave={() => { if (!pinned && !phone) later(() => setOver(false), 260); }}>
      <LeftMenu sections={sections} current={current} path={path} folded={!open} onFold={pin} onExpand={() => setOver(true)}
        foldLabel={pinned ? tr('Let the menu fold') : tr('Keep the menu open')} />
    </div>
  );
}
function useMedia(q: string): boolean {
  const [on, setOn] = useState(() => window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setOn(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, [q]);
  return on;
}

export function Frame({ version, sections, current, path, end, children }: FrameProps) {
  const [drawer, setDrawer] = useState(false);
  const [folded, setFolded] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const phone = useLabChoice('phone', ['A', 'B', 'C', 'D', 'E', 'F'] as const, 'A');
  const [grid, setGrid] = useState(false);
  useEffect(() => setGrid(false), [path]);
  useEffect(() => setMapOpen(false), [path]);
  useEffect(() => setDrawer(false), [path]);
  return (
    <div className={`fr fr-${version.toLowerCase()} fr-phone-${phone.toLowerCase()}${drawer ? ' fr-drawer-open' : ''}${folded ? ' fr-folded' : ''}`}>
      <AppBar sections={sections} end={end} big={version === 'C' || version === 'D' || version === 'G'} onMenu={() => (phone === 'F' && window.matchMedia('(max-width: 760px)').matches ? setGrid((g) => !g) : setDrawer((d) => !d))} menuOpen={drawer || grid} />
      {version === 'A' && <AreasTop sections={sections} current={current} path={path} onPick={() => setDrawer(false)} />}
      {version === 'B' && <LeftMenu sections={sections} current={current} path={path} folded={folded} onFold={() => setFolded((f) => !f)} />}
      {version === 'C' && <Rail sections={sections} current={current} path={path} />}
      {version === 'G' && <RailToMenu sections={sections} current={current} path={path} />}
      {version === 'D' && <NavPane sections={sections} current={current} path={path} />}
      {version === 'E' && <SiteMap sections={sections} current={current} path={path} open={mapOpen} setOpen={setMapOpen} />}
      {version === 'F' && <Dock sections={sections} current={current} path={path} />}
      {/* E and F have no side menu on a computer; on a phone the drawer opens the left menu. */}
      {(version === 'E' || version === 'F') && <div className="fr-phone-drawer"><LeftMenu sections={sections} current={current} path={path} folded={false} onFold={() => setDrawer(false)} /></div>}
      {phone === 'C' && <SwipeRows sections={sections} current={current} path={path} />}
      <div className="fr-main">{children}</div>
      {phone === 'B' && <BottomBar sections={sections} current={current} path={path} />}
      {phone === 'D' && <PhoneFab sections={sections} current={current} path={path} />}
      {phone === 'E' && <PhoneTitle sections={sections} current={current} path={path} />}
      {phone === 'F' && <PhoneGrid sections={sections} path={path} open={grid} onClose={() => setGrid(false)} />}
    </div>
  );
}
