import { useState, type ReactNode } from 'react';
import { tr } from '../../lib/i18n';
import { Link, navigate } from '../../lib/router';
import type { LibGroup, LibRow } from './LibraryNew';

// The report library, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same reports and the same rule as A–C
// (a report shows only when the person can open it; LibraryNew passes them in).
//   D  Mine first: pinned reports (☆) and the ones opened lately at the top, then every area.
//   E  Columns: pick an area, then a report, then see what it answers and open it (like a file browser).
//   F  A to Z: every report alphabetically, with a letter bar to jump.

type Props = { version: 'D' | 'E' | 'F'; groups: LibGroup[]; all: LibRow[]; head: ReactNode; search: ReactNode; empty: ReactNode; part: (id: string) => { 'data-part': string } };

const PIN = 'erp.reports.pinned';
const SEEN = 'erp.reports.seen';
const read = (k: string): string[] => { try { const v = JSON.parse(localStorage.getItem(k) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (k: string, v: string[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const remember = (to: string) => write(SEEN, [to, ...read(SEEN).filter((x) => x !== to)].slice(0, 6));

export function LibraryMore(p: Props) {
  return (
    <section className="page pk pk-wide rl">
      {p.head}
      {p.search}
      {p.empty}
      {p.version === 'D' ? <Mine {...p} /> : p.version === 'E' ? <Columns {...p} /> : <AtoZ {...p} />}
    </section>
  );
}

function Mine({ groups, all, part }: Props) {
  const [pins, setPins] = useState(() => read(PIN));
  const seen = read(SEEN);
  const toggle = (to: string) => { const v = pins.includes(to) ? pins.filter((x) => x !== to) : [...pins, to]; setPins(v); write(PIN, v); };
  const row = (r: LibRow) => (
    <li key={r.key} className="rlm-row">
      <button type="button" className={pins.includes(r.to) ? 'rlm-star on' : 'rlm-star'} aria-pressed={pins.includes(r.to)} aria-label={tr('Pin to the top')} onClick={() => toggle(r.to)}>{pins.includes(r.to) ? '★' : '☆'}</button>
      <Link to={r.to} onClick={() => remember(r.to)}><b>{r.title}</b><span>{r.description}</span></Link>
    </li>
  );
  const pinned = all.filter((r) => pins.includes(r.to));
  const recent = seen.map((to) => all.find((r) => r.to === to)).filter((r): r is LibRow => !!r && !pins.includes(r.to));
  return (
    <>
      <section {...part('mine')}>
        <h2 className="pk-h2">{tr('Pinned and recent')}</h2>
        {pinned.length + recent.length ? <ul className="rlm-list">{[...pinned, ...recent].map(row)}</ul> : <p className="pk-muted">{tr('Pin a report with ☆, or open one: it shows here.')}</p>}
      </section>
      {groups.map((g) => (
        <section key={g.key} {...part(`group.${g.key}`)}>
          <h2 className="pk-h2">{tr(g.label)}</h2>
          <ul className="rlm-list">{g.rows.map(row)}</ul>
        </section>
      ))}
    </>
  );
}

function Columns({ groups, part }: Props) {
  const [g, setG] = useState(groups[0]?.key ?? '');
  const cur = groups.find((x) => x.key === g) ?? groups[0];
  const [pick, setPick] = useState<string | null>(null);
  const sel = cur?.rows.find((r) => r.key === pick) ?? cur?.rows[0] ?? null;
  return (
    <div className="rlc" {...part('list')}>
      <ul className="rlc-col" aria-label={tr('Areas')}>
        {groups.map((x) => (
          <li key={x.key}><button type="button" className={x.key === cur?.key ? 'rlc-item active' : 'rlc-item'} onClick={() => { setG(x.key); setPick(null); }}>{tr(x.label)} <span className="pk-group-n">{x.rows.length}</span> <span aria-hidden="true">›</span></button></li>
        ))}
      </ul>
      <ul className="rlc-col">
        {(cur?.rows ?? []).map((r) => (
          <li key={r.key}><button type="button" className={r.key === sel?.key ? 'rlc-item active' : 'rlc-item'} onClick={() => setPick(r.key)} onDoubleClick={() => navigate(r.to)}>{r.title} <span aria-hidden="true">›</span></button></li>
        ))}
      </ul>
      <div className="rlc-col rlc-detail" {...part('side')}>
        {sel ? (
          <>
            <p className="pk-side-title">{sel.title}</p>
            <p className="pk-muted">{sel.description}</p>
            <Link to={sel.to} className="pk-act pk-act-main" onClick={() => remember(sel.to)}>{tr('Open and run')}</Link>
          </>
        ) : <p className="pk-muted">{tr('No reports are open to you yet. Ask an admin for access.')}</p>}
      </div>
    </div>
  );
}

function AtoZ({ all, part }: Props) {
  const sorted = [...all].sort((a, b) => a.title.localeCompare(b.title));
  const letters = [...new Set(sorted.map((r) => r.title.charAt(0).toLocaleUpperCase()))];
  return (
    <>
      <nav className="rlz-bar" aria-label={tr('Letters')} {...part('letters')}>
        {letters.map((l) => <a key={l} href={`#rl-${l}`}>{l}</a>)}
      </nav>
      <div className="rlz" {...part('list')}>
        {letters.map((l) => (
          <section key={l} id={`rl-${l}`} className="st-letter">
            <span className="st-letter-h" aria-hidden="true">{l}</span>
            <ul className="rlm-list">
              {sorted.filter((r) => r.title.charAt(0).toLocaleUpperCase() === l).map((r) => (
                <li key={r.key} className="rlm-row"><Link to={r.to} onClick={() => remember(r.to)}><b>{r.title}</b><span>{tr(r.area)}</span></Link></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
