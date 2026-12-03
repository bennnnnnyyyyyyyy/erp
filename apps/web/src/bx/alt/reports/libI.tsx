import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { GROUPS, type Group, REPORTS, runs } from './calc';
import { cards, Chg, ChevEnd, SampleTag } from './r2shared';
import { RW } from './wordsR2';

// Reports list I (round R2): a calm, sortable table of the reports. Columns: report, group, main figure, change on the same period
// last year (a fair compare; last year is sample), last opened. Search on top, "Build a report" beside it.

type Col = 'name' | 'group' | 'fig' | 'chg' | 'opened';

export function LibI({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const f = useFmt();
  const [q, setQ] = useState('');
  const [area, setArea] = useState<Group | 'all'>('all');
  const { s, by, press } = useSort<Col>('opened');
  const opened = runs();
  const cs = cards(d, t, tt, f, ar);
  const rows = REPORTS.map((r) => ({ r, c: cs.find((c) => c.id === r.id)!, opened: opened[r.id] ?? '' }));
  const words = q.trim().toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  const hit = (x: (typeof rows)[number]) =>
    (area === 'all' || x.r.group === area) &&
    (!words.length || words.some((w) => `${tt(x.r.title)} ${tt(x.r.about)} ${tt(x.r.group)} ${x.c.words}`.toLowerCase().includes(w)));
  const shown = by(rows.filter(hit), (x, k) => {
    switch (k) {
      case 'name': return tt(x.r.title);
      case 'group': return tt(x.r.group);
      case 'fig': return x.c.value;
      case 'chg': return x.c.lyPct ?? -1e9;
      default: return x.opened;
    }
  });
  return (
    <div className="bx-page bx-wide xr2">
      <header className="xr2-head">
        <div data-part="bxreports.title">
          <p className="bx-kicker">{tt('reports')}</p>
          <h1 className="bx-h1">{t('libITitle')}</h1>
          <p className="bx-muted">{t('libISub')}</p>
        </div>
      </header>
      <div className="xr2-i-bar">
        <label className="xr2-i-search" data-part="bxreports.filters">
          <Icon name="search" size={16} /><span className="bx-sr">{t('searchReports')}</span>
          <input type="search" value={q} placeholder={t('searchReports')} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="bx-seg" role="group" aria-label={t('showArea')} data-part="bxreports.views">
          <button type="button" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{t('all')}</button>
          {GROUPS.map((g) => <button key={g} type="button" aria-pressed={area === g} onClick={() => setArea(g)}>{tt(g)}</button>)}
        </div>
        <div data-part="bxreports.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/buildReport')}><Icon name="plus" size={16} />{tt('buildReport')}</button>
        </div>
      </div>
      <p className="bx-small bx-muted" aria-live="polite" data-part="bxreports.band">{t('reportsN', { n: shown.length, all: rows.length })}</p>
      <div className="bx-tablewrap" data-part="bxreports.table">
        <table className="bx-table xr2-i-tbl">
          <thead>
            <tr>
              <SortTh col="name" s={s} press={press} label={t('colReport')} text />
              <SortTh col="group" s={s} press={press} label={t('colGroup')} text />
              <SortTh col="fig" s={s} press={press} label={t('colFigure')} num />
              <SortTh col="chg" s={s} press={press} label={t('colChg')} num />
              <SortTh col="opened" s={s} press={press} label={t('colOpened')} />
            </tr>
          </thead>
          <tbody>
            {shown.map(({ r, c, opened: o }) => (
              <tr key={r.id}>
                <td>
                  <button type="button" className="xr2-i-name" onClick={() => go(`/bx/reports/${r.id}`)}>{tt(r.title)}<ChevEnd ar={ar} /></button>
                  <span className="bx-small bx-muted xr2-i-about">{c.words}</span>
                </td>
                <td>{tt(r.group)}</td>
                <td className="bx-num"><b className={c.tone === 'bad' ? 'xr2-bad' : undefined}>{c.tone === 'bad' ? <span aria-hidden="true">! </span> : null}{whole(c.value)}</b><span className="bx-small bx-muted xr2-i-about">{c.what}</span></td>
                <td className="bx-num"><Chg pct={c.lyPct} upIsGood={c.upIsGood} /><span className="bx-small bx-muted xr2-i-about">{t('lyWas', { v: whole(c.ly) })}</span></td>
                <td>{o ? <bdi>{f.date(o)}</bdi> : <span className="bx-muted">{t('notYet')}</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length ? null : <p className="bx-panel xr2-empty">{t('noReportFound')}</p>}
      <p className="bx-small bx-muted xr2-foot"><SampleTag /> {t('lyNoteList')}</p>
    </div>
  );
}
