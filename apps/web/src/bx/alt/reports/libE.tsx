import { useState } from 'react';
import { Icon } from '../../icons';
import { AgeBar, Spark } from '../../kit/viz';
import { whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { aged, balance, GROUPS, type Group, headline, income, REPORTS, type Rep, share, stockValue, vat } from './calc';
import { Delta } from './ui';
import { XW } from './words';

// Library E, "dashboard" (Business Central role centre with cues, Fiori analytical cards): counters for what needs a look, then one
// tile per report grouped by area, each with its headline figure, a small chart and the change from last month.

const GROUP_ICON = { money: 'coin', sales: 'sales', stock: 'box' } as const;

export function LibE({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(XW);
  const [area, setArea] = useState<Group | 'all'>('all');
  const ag = aged(d), sv = stockValue(d), vt = vat(d), inc = income(d), bal = balance(d);
  const cues = [
    { k: 'late', n: String(ag.late.length), label: t('cueLate'), tone: ag.late.length ? 'bad' : 'ok', to: '/bx/reports/aged' },
    { k: 'low', n: String(sv.low.length), label: t('cueLow'), tone: sv.low.length ? 'warn' : 'ok', to: '/bx/reports/stockvalue' },
    { k: 'vat', n: whole(vt.last?.due ?? 0), label: t('cueVat'), tone: 'info', to: '/bx/reports/vat' },
    { k: 'gp', n: `${share(inc.now.gp, inc.now.sales)}%`, label: t('cueMargin'), tone: 'info', to: '/bx/reports/income' },
  ];
  const visual = (r: Rep, trend: number[] | null) => {
    if (trend) return <Spark values={trend} />;
    if (r.id === 'aged') return <AgeBar parts={ag.bands} total={ag.total} label={t('ageSplit')} />;
    if (r.id === 'balance') return (
      <span className="xr-split" title={t('ownVsOwe')}>
        <span className="xr-split-a" style={{ inlineSize: `${share(bal.assetsT, bal.assetsT + bal.liabsT)}%` }} />
        <span className="xr-split-b" style={{ inlineSize: `${share(bal.liabsT, bal.assetsT + bal.liabsT)}%` }} />
        <span className="bx-sr">{t('ownVsOwe')}</span>
      </span>
    );
    return <span className="bx-small bx-muted">{t('itemsLowN', { n: sv.low.length })}</span>;
  };
  const shown = GROUPS.filter((g) => area === 'all' || g === area);
  return (
    <div className="bx-page bx-wide xr">
      <header className="xr-head">
        <div data-part="bxreports.title">
          <p className="bx-kicker">{t('dashKicker')}</p>
          <h1 className="bx-h1">{tt('reports')}</h1>
          <p className="bx-muted xr-sub">{t('libESub')}</p>
        </div>
        <div className="xr-head-act" data-part="bxreports.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/buildReport')}><Icon name="plus" size={16} />{tt('buildReport')}</button>
        </div>
      </header>

      <section className="xr-cues" aria-label={t('needsLook')} data-part="bxreports.band">
        {cues.map((c) => (
          <button key={c.k} type="button" className={`xr-cue xr-cue-${c.tone}`} onClick={() => go(c.to)}>
            <b>{c.n}</b><span>{c.label}</span>
          </button>
        ))}
      </section>

      <div className="bx-seg xr-areas" role="group" aria-label={t('showArea')} data-part="bxreports.views">
        <button type="button" aria-pressed={area === 'all'} onClick={() => setArea('all')}>{t('all')}</button>
        {GROUPS.map((g) => <button key={g} type="button" aria-pressed={area === g} onClick={() => setArea(g)}>{tt(g)}</button>)}
      </div>

      <div data-part="bxreports.table">
        {shown.map((g) => (
          <section key={g} className="xr-tilegroup" aria-labelledby={`xr-g-${g}`}>
            <h2 className="bx-h3 xr-gtitle" id={`xr-g-${g}`}><Icon name={GROUP_ICON[g]} size={16} />{tt(g)}</h2>
            <div className="xr-tiles">
              {REPORTS.filter((r) => r.group === g).map((r) => {
                const h = headline(r.id, d);
                return (
                  <button key={r.id} type="button" className="xr-tile" onClick={() => go(`/bx/reports/${r.id}`)}>
                    <span className="xr-tile-top"><b>{tt(r.title)}</b><Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></span>
                    <span className="xr-tile-fig">{whole(h.value)}</span>
                    <span className="bx-small bx-muted">{t(h.label as keyof typeof XW)}</span>
                    <span className="xr-tile-vis">{visual(r, h.trend)}</span>
                    <span className="xr-tile-foot">{h.change !== null ? <><Delta pct={h.change} upIsGood={r.id !== 'vat'} plain /><span className="bx-muted bx-small">{t('vsLastMonth')}</span></> : <span className="bx-muted bx-small">{tt(r.about)}</span>}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
