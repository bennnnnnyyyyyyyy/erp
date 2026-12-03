import { whole } from '../../Shell';
import { useT } from '../../words';
import { type AltProps, Fold, useW } from '../kit';
import { repOf } from './calc';
import { Chg, ChevEnd, pctOf, SampleTag, Waterfall2 } from './r2shared';
import { LyNote, shortWords, StmtTable, useColNames, useStmt } from './r2report';
import { NoReport, ReportHead, useRun } from './ui';
import { RW } from './wordsR2';

// Report I (round R2): G plus "why it moved": the 3 biggest changes against the same period last year, each in words, with a link to
// the entries behind it. This year so far; last year is sample.

export function RepI(props: AltProps) {
  const rep = repOf(props.id);
  useRun(rep?.id);
  if (!rep) return <NoReport go={props.go} />;
  return <Inner {...props} id={rep.id} />;
}

function Inner({ d, id, go }: AltProps & { id: string }) {
  const rep = repOf(id)!;
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const { p, st } = useStmt(rep.id, d);
  const names = useColNames(p, st);
  const s = shortWords(st, p, t);
  const mark = { ok: '✓', bad: '!', info: 'i' }[s.tone];
  const moved = st.lines.filter((l) => l.kind === 'step' && l.now !== l.ly).sort((a, b) => Math.abs(b.now - b.ly) - Math.abs(a.now - a.ly)).slice(0, 3);
  return (
    <div className="bx-page xr2 xr2-rep">
      <ReportHead rep={rep} go={go} kicker={t('repIKicker')} sub={tt(rep.about)} />
      <section className={`xr2-short xr2-short-${s.tone}`} aria-labelledby="xr2-short-h" data-part="bxreport.general">
        <h2 className="bx-h3" id="xr2-short-h"><span className="xr2-short-mark" aria-hidden="true">{mark}</span>{t('inShort')}</h2>
        {s.lines.map((l) => <p key={l}>{l}</p>)}
      </section>
      <section className="xr2-why" aria-labelledby="xr2-why-h" data-part="bxreport.next">
        <h2 className="bx-h3" id="xr2-why-h">{t('whyMoved')} <SampleTag /></h2>
        <p className="bx-small bx-muted">{t('whyMovedSub', { before: names.before })}</p>
        {moved.length ? (
          <ol className="xr2-why-list">
            {moved.map((l, i) => {
              const diff = Math.abs(l.now) - Math.abs(l.ly);
              const pct = pctOf(Math.abs(l.now), Math.abs(l.ly));
              return (
                <li key={l.k} className="xr2-why-row">
                  <span className="xr2-why-n" aria-hidden="true">{i + 1}</span>
                  <div className="xr2-why-txt">
                    <h3 className="xr2-why-t">{l.label} <Chg pct={pct} upIsGood={l.upIsGood} /></h3>
                    <p className="bx-small">{t(diff > 0 ? 'movedMore' : 'movedLess', { now: whole(Math.abs(l.now)), ly: whole(Math.abs(l.ly)), diff: whole(Math.abs(diff)) })}</p>
                  </div>
                  <button type="button" className="bx-btn" onClick={() => go(l.to)}>{t('seeEntries')}<ChevEnd ar={ar} /></button>
                </li>
              );
            })}
          </ol>
        ) : <p className="bx-muted">{t('nothingMoved')}</p>}
      </section>
      {st.lines.length ? (
        <section className="bx-panel xr2-wf-panel" aria-labelledby="xr2-wf-h" data-part="bxreport.lines">
          <h2 className="bx-h3" id="xr2-wf-h">{t('wfTitle', { when: names.now })}</h2>
          <Waterfall2 lines={st.lines} ar={ar} label={s.lines.join(' ')} />
        </section>
      ) : null}
      <div data-part="bxreport.totals">
        <Fold className="bx-panel xr2-fold" open={false} title={t('figuresBehind')}>
          <StmtTable st={st} p={p} go={go} />
        </Fold>
      </div>
      <LyNote />
    </div>
  );
}
