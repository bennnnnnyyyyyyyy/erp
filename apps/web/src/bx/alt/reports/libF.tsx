import { useState } from 'react';
import { Icon } from '../../icons';
import { whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { favs, GROUPS, headline, REPORTS, type Rep, runs, setFav } from './calc';
import { XW } from './words';

// Library F, "printed index" (NetSuite's report menu with saved favourites, Xero's reports page with favourites and a search): the
// reports as the contents page of a printed pack, each with a star, when you last ran it and its figure at the end of a dotted line.

export function LibF({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const [q, setQ] = useState('');
  const [fav, setFavs] = useState(favs);
  const ran = runs();
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  const when = (iso?: string) => (iso ? new Date(iso).toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : t('notRunYet'));
  const match = (r: Rep) => !q.trim() || `${tt(r.title)} ${tt(r.about)}`.toLowerCase().includes(q.trim().toLowerCase());
  const toggle = (id: string) => { const on = !fav[id]; setFav(id, on); setFavs(favs()); };
  const recent = REPORTS.filter((r) => ran[r.id]).sort((a, b) => (ran[b.id] ?? '').localeCompare(ran[a.id] ?? '')).slice(0, 5);
  const row = (r: Rep) => {
    const n = REPORTS.indexOf(r) + 1;
    const h = headline(r.id, d);
    return (
      <li key={r.id} className="xr-ix-row">
        <button type="button" className="xr-star" aria-pressed={!!fav[r.id]} aria-label={fav[r.id] ? t('unfav', { name: tt(r.title) }) : t('fav', { name: tt(r.title) })} onClick={() => toggle(r.id)}>{fav[r.id] ? '★' : '☆'}</button>
        <span className="xr-ix-n">{n}.</span>
        <button type="button" className="xr-ix-main" onClick={() => go(`/bx/reports/${r.id}`)}>
          <span className="xr-ix-line"><b>{tt(r.title)}</b><span className="xr-leader" aria-hidden="true" /><span className="bx-num xr-ix-fig">{whole(h.value)}</span></span>
          <span className="xr-ix-meta"><span>{tt(r.about)}</span><span className="xr-ix-run"><Icon name="clock" size={12} />{t('lastRun')}: {when(ran[r.id])}</span></span>
        </button>
      </li>
    );
  };
  const favRows = REPORTS.filter((r) => fav[r.id] && match(r));
  const any = REPORTS.some(match);
  return (
    <div className="bx-page xr xr-ix-page">
      <header className="xr-head">
        <div data-part="bxreports.title">
          <p className="bx-kicker">{t('indexKicker')}</p>
          <h1 className="bx-h1">{tt('reports')}</h1>
          <p className="bx-muted xr-sub">{t('libFSub')}</p>
        </div>
        <div className="xr-head-act" data-part="bxreports.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/buildReport')}><Icon name="plus" size={16} />{tt('buildReport')}</button>
        </div>
      </header>
      <div className="xr-ix-grid">
        <div>
          <label className="xr-find" data-part="bxreports.filters">
            <Icon name="search" size={16} /><span className="bx-sr">{t('findReport')}</span>
            <input type="search" value={q} placeholder={t('findReport')} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="xr-ix" data-part="bxreports.table">
            {favRows.length ? (
              <section aria-labelledby="xr-ix-fav"><h2 className="xr-ix-h" id="xr-ix-fav">★ {t('favourites')}</h2><ol className="xr-ix-list">{favRows.map(row)}</ol></section>
            ) : null}
            {GROUPS.map((g) => {
              const rows = REPORTS.filter((r) => r.group === g && match(r));
              return rows.length ? <section key={g} aria-labelledby={`xr-ix-${g}`}><h2 className="xr-ix-h" id={`xr-ix-${g}`}>{tt(g)}</h2><ol className="xr-ix-list">{rows.map(row)}</ol></section> : null;
            })}
            {any ? null : <p className="bx-muted">{t('noMatch', { q })}</p>}
          </div>
        </div>
        <aside className="bx-panel xr-ix-side" data-part="bxreports.side">
          <h2 className="bx-h3">{t('recentlyRun')}</h2>
          {recent.length ? (
            <ul className="xr-plain">{recent.map((r) => <li key={r.id}><button type="button" className="xr-link" onClick={() => go(`/bx/reports/${r.id}`)}>{tt(r.title)}</button><span className="bx-small bx-muted">{when(ran[r.id])}</span></li>)}</ul>
          ) : <p className="bx-small bx-muted">{t('noneRunYet')}</p>}
          <p className="bx-small bx-muted">{t('favTip')}</p>
        </aside>
      </div>
    </div>
  );
}
