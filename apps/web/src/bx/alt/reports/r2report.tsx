import { useState } from 'react';
import type { Data } from '../../data';
import { whole } from '../../Shell';
import { useT } from '../../words';
import { useW } from '../kit';
import { SortTh, useSort } from '../sales/shared';
import { type RepId, share } from './calc';
import { Chg, type Period, PERIODS, pctOf, SampleTag, type SLine, statement, type Stmt } from './r2shared';
import { RW } from './wordsR2';

// Parts shared by report pages H, I and J (round R2): the period switch, the statement table (sortable), and "in short" in words.

/** The statement of one report for the chosen period. The period is kept per page only. */
export function useStmt(id: RepId, d: Data, start: Period = 'year') {
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const [p, setP] = useState<Period>(start);
  const st = statement(id, d, p, t, tt, ar);
  return { p, setP, st };
}

export function PeriodSeg({ p, setP, st }: { p: Period; setP: (p: Period) => void; st: Stmt }) {
  const { t } = useW(RW);
  if (st.asAt) return <p className="bx-small bx-muted xr2-asat">{t('asAtToday')}</p>;
  return (
    <div className="bx-seg xr2-per" role="group" aria-label={t('periodLabel')}>
      {PERIODS.map((x) => <button key={x} type="button" aria-pressed={p === x} onClick={() => setP(x)}>{t(`per_${x}`)}</button>)}
    </div>
  );
}

/** The column names for "now" and "before", for the chosen period. */
export function useColNames(p: Period, st: Stmt) {
  const { t } = useW(RW);
  if (st.asAt) return { now: t('colToday'), before: t('colSameDayLy') };
  return { now: t(`per_${p}`), before: p === 'lastyear' ? t('colYearBefore') : t('colSamePeriodLy') };
}

type Col = 'order' | 'name' | 'now' | 'ly' | 'chg';
const sign = (l: SLine) => (l.kind === 'step' ? (l.now < 0 ? '− ' : '+ ') : '');

/** The statement as a table: line, now, the same period last year (sample), change. Every column sorts; it starts in statement
 *  order. */
export function StmtTable({ st, p, codes = false, go }: { st: Stmt; p: Period; codes?: boolean; go: (to: string) => void }) {
  const { t } = useW(RW);
  const names = useColNames(p, st);
  const { s, by, press } = useSort<Col>('order', true);
  const rows = by(st.lines, (l, k) => (k === 'order' ? l.order : k === 'name' ? l.label : k === 'now' ? l.now : k === 'ly' ? l.ly : pctOf(l.now, l.ly) ?? -1e9));
  return (
    <div className="bx-tablewrap">
      <table className="bx-table xr2-st">
        <thead>
          <tr>
            <SortTh col="order" s={s} press={press} label={t('colNo')} num />
            <SortTh col="name" s={s} press={press} label={t('colLine')} text />
            <SortTh col="now" s={s} press={press} label={names.now} num />
            <SortTh col="ly" s={s} press={press} label={names.before} num />
            <SortTh col="chg" s={s} press={press} label={t('colChange')} num />
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => (
            <tr key={l.k} className={l.kind === 'total' ? 'xr2-st-total' : undefined}>
              <td className="bx-num bx-muted">{l.order + 1}</td>
              <td>
                {codes && l.code ? <span className="xr2-code">{l.code}</span> : null}
                <button type="button" className="xr2-st-link" onClick={() => go(l.to)} title={t('seeEntries')}>{l.label}</button>
                {l.est ? <span className="bx-small bx-muted"> ≈ {t('estimate')}</span> : null}
              </td>
              <td className="bx-num">{sign(l)}{whole(Math.abs(l.now))}</td>
              <td className="bx-num bx-muted">{sign({ ...l, now: l.ly })}{whole(Math.abs(l.ly))}</td>
              <td className="bx-num"><Chg pct={pctOf(Math.abs(l.now), Math.abs(l.ly))} upIsGood={l.upIsGood} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** "In short": the main figure for the period, the fair compare, and the biggest part, in plain words. */
export function shortWords(st: Stmt, p: Period, t: (k: keyof typeof RW, v?: Record<string, string | number>) => string): { lines: string[]; tone: 'ok' | 'bad' | 'info' } {
  const m = st.main;
  if (!m) return { lines: [t('noFigures')], tone: 'info' };
  const when = st.asAt ? t('colToday') : t(`per_${p}`);
  const lines = [t('sMain', { when, label: m.label, amt: (m.now < 0 ? '− ' : '') + whole(Math.abs(m.now)) })];
  const c = pctOf(m.now, m.ly);
  const before = st.asAt ? t('colSameDayLy') : p === 'lastyear' ? t('colYearBefore') : t('colSamePeriodLy');
  lines.push(c === null ? t('sNoLy') : c === 0 ? t('sLySame', { before, ly: whole(m.ly) }) : t('sLy', { before, ly: whole(m.ly), dir: c > 0 ? t('upBy', { pct: c }) : t('downBy', { pct: Math.abs(c) }) }));
  const big = [...st.lines].filter((l) => l.kind === 'step').sort((a, b) => Math.abs(b.now) - Math.abs(a.now))[0];
  // The biggest part, as a share of the line it is part of: the first line when it is a starting figure (revenue, sales), else the
  // first total (what you own; owed to you; stock at cost).
  const ref = st.lines[0]?.kind === 'start' ? st.lines[0] : st.lines.find((l) => l.kind === 'total');
  if (big && ref && ref.now) lines.push(t('sBig', { label: big.label, amt: whole(Math.abs(big.now)), pct: share(Math.abs(big.now), Math.abs(ref.now)), of: ref.label }));
  if (st.est) lines.push(t('sEst'));
  const bad = (m.upIsGood === true && m.now < 0) || (m.upIsGood === true && c !== null && c < 0);
  return { lines, tone: bad ? 'bad' : m.upIsGood === true ? 'ok' : 'info' };
}

/** The sample note under every report page: last year's figures are not real. */
export function LyNote() {
  const { t } = useW(RW);
  return <p className="bx-small bx-muted xr2-foot"><SampleTag /> {t('lyNoteReport')}</p>;
}
