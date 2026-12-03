import { useState } from 'react';
import { Icon } from '../../icons';
import { useFmt, whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { REPORTS, type RepId, runs } from './calc';
import { cards, ChevEnd, MiniChart, readPins, writePins } from './r2shared';
import { RW } from './wordsR2';

// Reports list J (round R2): "My reports". The pinned reports sit on top, each with a small chart that says its point in words;
// then all reports in a sortable table, each with a pin. Pins are a SAMPLE: kept in this browser only, and the page says so.

type Col = 'name' | 'group' | 'fig' | 'opened';
const START: RepId[] = ['income', 'aged'];

export function LibJ({ d, go }: AltProps) {
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const f = useFmt();
  const [pins, setPins] = useState<RepId[]>(() => readPins() ?? START);
  const { s, by, press } = useSort<Col>('opened');
  const opened = runs();
  const cs = cards(d, t, tt, f, ar);
  const toggle = (id: RepId) => {
    const next = pins.includes(id) ? pins.filter((p) => p !== id) : [...pins, id];
    setPins(next);
    writePins(next);
  };
  const pinned = pins.map((id) => ({ r: REPORTS.find((r) => r.id === id), c: cs.find((c) => c.id === id) })).filter((x) => x.r && x.c);
  const rows = by(REPORTS.map((r) => ({ r, c: cs.find((c) => c.id === r.id)!, o: opened[r.id] ?? '' })), (x, k) =>
    k === 'name' ? tt(x.r.title) : k === 'group' ? tt(x.r.group) : k === 'fig' ? x.c.value : x.o);
  return (
    <div className="bx-page bx-wide xr2">
      <header className="xr2-head">
        <div data-part="bxreports.title">
          <p className="bx-kicker">{tt('reports')}</p>
          <h1 className="bx-h1">{t('libJTitle')}</h1>
          <p className="bx-muted">{t('libJSub')}</p>
        </div>
        <div className="xr2-head-act" data-part="bxreports.actions">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/soon/buildReport')}><Icon name="plus" size={16} />{tt('buildReport')}</button>
        </div>
      </header>
      <p className="bx-note xr2-j-note" role="note">{t('pinSample')}</p>

      <section aria-labelledby="xr2-j-pinned" data-part="bxreports.band">
        <h2 className="bx-h2" id="xr2-j-pinned">{t('pinnedN', { n: pinned.length })}</h2>
        {pinned.length ? (
          <ul className="xr2-j-pins">
            {pinned.map(({ r, c }) => (
              <li key={r!.id} className={`xr2-j-pin xr2-j-${c!.tone}`}>
                <div className="xr2-j-top">
                  <h3 className="bx-h3">{tt(r!.title)}</h3>
                  <button type="button" className="bx-btn bx-btn-ghost xr2-j-unpin" aria-pressed="true" onClick={() => toggle(r!.id)} title={t('unpin')}><Icon name="pin" size={14} /><span>{t('unpin')}</span></button>
                </div>
                <p className="xr2-j-fig"><b className={c!.tone === 'bad' ? 'xr2-bad' : undefined}>{c!.tone === 'bad' ? <span aria-hidden="true">! </span> : null}{whole(c!.value)}</b> <span className="bx-small bx-muted">{c!.what}</span></p>
                <div className="xr2-j-chart"><MiniChart c={c!} /></div>
                <p className="xr2-j-words">{c!.words}</p>
                <button type="button" className="bx-btn xr2-j-open" onClick={() => go(`/bx/reports/${r!.id}`)}>{t('openReport')}<ChevEnd ar={ar} /></button>
              </li>
            ))}
          </ul>
        ) : <p className="bx-panel xr2-empty">{t('noPins')}</p>}
      </section>

      <section aria-labelledby="xr2-j-all" data-part="bxreports.table">
        <h2 className="bx-h2" id="xr2-j-all">{t('allReportsN', { n: rows.length })}</h2>
        <div className="bx-tablewrap">
          <table className="bx-table xr2-j-tbl">
            <thead>
              <tr>
                <th scope="col"><span className="bx-sr">{t('pinCol')}</span></th>
                <SortTh col="name" s={s} press={press} label={t('colReport')} text />
                <SortTh col="group" s={s} press={press} label={t('colGroup')} text />
                <SortTh col="fig" s={s} press={press} label={t('colFigure')} num />
                <SortTh col="opened" s={s} press={press} label={t('colOpened')} />
              </tr>
            </thead>
            <tbody>
              {rows.map(({ r, c, o }) => {
                const on = pins.includes(r.id);
                return (
                  <tr key={r.id}>
                    <td><button type="button" className={`xr2-j-pinbtn${on ? ' on' : ''}`} aria-pressed={on} onClick={() => toggle(r.id)}><Icon name="pin" size={14} /><span>{on ? t('pinnedWord') : t('pin')}</span></button></td>
                    <td><button type="button" className="xr2-i-name" onClick={() => go(`/bx/reports/${r.id}`)}>{tt(r.title)}<ChevEnd ar={ar} /></button><span className="bx-small bx-muted xr2-i-about">{tt(r.about)}</span></td>
                    <td>{tt(r.group)}</td>
                    <td className="bx-num">{whole(c.value)}<span className="bx-small bx-muted xr2-i-about">{c.what}</span></td>
                    <td>{o ? <bdi>{f.date(o)}</bdi> : <span className="bx-muted">{t('notYet')}</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
