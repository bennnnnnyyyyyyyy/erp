import { useT } from '../../words';
import { type AltProps, Fold, useW } from '../kit';
import { repOf } from './calc';
import { Waterfall2 } from './r2shared';
import { LyNote, PeriodSeg, shortWords, StmtTable, useColNames, useStmt } from './r2report';
import { NoReport, ReportHead, useRun } from './ui';
import { RW } from './wordsR2';

// Report J (round R2), for accountants: the statement as a table first (account code, line, this period, the same period last year,
// change); the words and the waterfall are folded above it, closed.

export function RepJ(props: AltProps) {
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
  return (
    <div className="bx-page bx-wide xr2 xr2-rep">
      <ReportHead rep={rep} go={go} kicker={t('repJKicker')} sub={tt(rep.about)} actions={<PeriodSeg p={p} setP={setP} st={st} />} />
      <div className="xr2-j-folds" data-part="bxreport.general">
        <Fold className="bx-panel xr2-fold" open={false} title={t('inShort')}>
          <div className={`xr2-short xr2-short-${s.tone} xr2-short-flat`}>{s.lines.map((l) => <p key={l}>{l}</p>)}</div>
        </Fold>
        {st.lines.length ? (
          <Fold className="bx-panel xr2-fold" open={false} title={t('wfTitle', { when: names.now })}>
            <Waterfall2 lines={st.lines} ar={ar} label={s.lines.join(' ')} />
          </Fold>
        ) : null}
      </div>
      <section aria-labelledby="xr2-j-st" data-part="bxreport.lines">
        <h2 className="bx-h3" id="xr2-j-st">{t('stmtTitle', { now: names.now, before: names.before })}</h2>
        <StmtTable st={st} p={p} go={go} codes />
      </section>
      <LyNote />
    </div>
  );
}
