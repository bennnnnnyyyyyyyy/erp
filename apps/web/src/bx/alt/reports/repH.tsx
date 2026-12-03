import { useT } from '../../words';
import { type AltProps, useW } from '../kit';
import { repOf } from './calc';
import { Waterfall2 } from './r2shared';
import { LyNote, PeriodSeg, shortWords, StmtTable, useColNames, useStmt } from './r2report';
import { NoReport, ReportHead, useRun } from './ui';
import { RW } from './wordsR2';

// Report H (round R2): G (in short, the waterfall) plus a period switch (this month so far, this quarter so far, this year so far,
// last year) and a fair compare column: the same period last year. The waterfall stays.

export function RepH(props: AltProps) {
  const rep = repOf(props.id);
  useRun(rep?.id);
  if (!rep) return <NoReport go={props.go} />;
  return <Inner {...props} id={rep.id} />;
}

function Inner({ d, id, go }: AltProps & { id: string }) {
  const rep = repOf(id)!;
  const { t: tt } = useT();
  const { t, ar } = useW(RW);
  const { p, setP, st } = useStmt(rep.id, d);
  const names = useColNames(p, st);
  const s = shortWords(st, p, t);
  const mark = { ok: '✓', bad: '!', info: 'i' }[s.tone];
  return (
    <div className="bx-page xr2 xr2-rep">
      <ReportHead rep={rep} go={go} kicker={t('repHKicker')} sub={tt(rep.about)} actions={<PeriodSeg p={p} setP={setP} st={st} />} />
      <section className={`xr2-short xr2-short-${s.tone}`} aria-labelledby="xr2-short-h" data-part="bxreport.general">
        <h2 className="bx-h3" id="xr2-short-h"><span className="xr2-short-mark" aria-hidden="true">{mark}</span>{t('inShort')}</h2>
        {s.lines.map((l) => <p key={l}>{l}</p>)}
      </section>
      {st.lines.length ? (
        <section className="bx-panel xr2-wf-panel" aria-labelledby="xr2-wf-h" data-part="bxreport.lines">
          <h2 className="bx-h3" id="xr2-wf-h">{t('wfTitle', { when: names.now })}</h2>
          <Waterfall2 lines={st.lines} ar={ar} label={s.lines.join(' ')} />
        </section>
      ) : null}
      <section aria-labelledby="xr2-cmp-h" data-part="bxreport.totals">
        <h2 className="bx-h3" id="xr2-cmp-h">{t('cmpTitle', { before: names.before })}</h2>
        <StmtTable st={st} p={p} go={go} />
      </section>
      <LyNote />
    </div>
  );
}
