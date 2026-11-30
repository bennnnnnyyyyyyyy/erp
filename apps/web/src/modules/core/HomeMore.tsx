import { useState, type ReactNode } from 'react';
import { tr, trf } from '../../lib/i18n';
import { Link } from '../../lib/router';
import { useSession } from '../../session';
import { PageIcon } from '../../components/icons';
import { type Figure, Figures, type Todo, TodoList } from './HomeNew';

// Home page, versions D, E and F (Ben, 30 Nov 2026: "3 more options on everything"). The same data as A–C (useHomeData in
// HomeNew.tsx); only the layout differs.
//   D  Briefing: the day written as a few plain sentences, every number a link to the list behind it.
//   E  Board: three columns by urgency ("Needs you now", "Keep an eye on", "Start something"), figures above.
//   F  My blocks: the person turns blocks on and off and puts them in their own order (Ben's note on the home page: "each role should
//      have different things to see, all customizable"). Kept on this computer for now; saving it for the company needs the server.

type Recent = { to: string; label: string; app: string; appKey: string; path: string };
type Data = { s: unknown; todos: Todo[]; figures: Figure[]; loading: boolean };
/** quick: "Start something" with its own heading and Choose; quickBare: the same without the heading, for F, whose blocks have titles. */
type Props = { version: 'D' | 'E' | 'F'; d: Data; quick: ReactNode; quickBare: ReactNode; recent: Recent[]; noMoney: ReactNode; part: (id: string) => { 'data-part': string } };

const BLOCKS = ['todos', 'figures', 'quick', 'recent'] as const;
type Block = (typeof BLOCKS)[number];
const BLOCK_LABEL: Record<Block, string> = { todos: 'Things that need you', figures: 'Your business', quick: 'Start something', recent: 'Continue where you left off' };

function RecentList({ recent }: { recent: Recent[] }) {
  if (!recent.length) return <p className="hm-empty">{tr('Pages you open will show here.')}</p>;
  return (
    <ul className="hm-recent">
      {recent.map((l) => <li key={l.to}><Link to={l.to}><span className="hm-recent-icon"><PageIcon appKey={l.appKey} path={l.path} /></span>{l.label}<span className="hm-recent-app">{l.app}</span></Link></li>)}
    </ul>
  );
}

export function HomeMore({ version, d, quick, quickBare, recent, noMoney, part }: Props) {
  if (version === 'D') {
    return (
      <div className="hm-brief" {...part('todos')}>
        {d.s ? (
          <>
            <p className="hm-brief-lead">{d.todos.length ? trf('{n} things need you today:', { n: d.todos.length }) : tr('Nothing needs you right now.')}</p>
            <ol className="hm-brief-list">
              {d.todos.map((t) => <li key={t.key} className={`hm-${t.tone}`}>{t.text}. <Link to={t.to}>{t.action} →</Link></li>)}
            </ol>
            <p className="hm-brief-figs" {...part('figures')}>
              {d.figures.map((f, i) => (
                <span key={f.key}>{i > 0 ? ' · ' : ''}{f.label}: <Link to={f.to}><b>{f.value}</b></Link>{f.note ? ` (${f.note})` : ''}</span>
              ))}
            </p>
          </>
        ) : noMoney}
        {quick ? <div className="hm-brief-quick">{quick}</div> : null}
      </div>
    );
  }
  if (version === 'E') {
    const now = d.todos.filter((t) => t.tone === 'bad');
    const watch = d.todos.filter((t) => t.tone !== 'bad');
    return (
      <>
        {d.s ? <div {...part('figures')}><Figures figures={d.figures} compact /></div> : null}
        <div className="hm-board">
          <section className="hm-lane hm-lane-now" {...part('todos')}>
            <h2 className="hm-h2">{tr('Needs you now')} <span className="hm-lane-n">{now.length}</span></h2>
            {d.s ? <TodoList todos={now} /> : noMoney}
          </section>
          <section className="hm-lane">
            <h2 className="hm-h2">{tr('Keep an eye on')} <span className="hm-lane-n">{watch.length}</span></h2>
            {d.s ? <TodoList todos={watch} /> : null}
          </section>
          <section className="hm-lane" {...part('quick')}>
            {quick}
            <h2 className="hm-h2">{tr('Continue where you left off')}</h2>
            <div {...part('recent')}><RecentList recent={recent} /></div>
          </section>
        </div>
      </>
    );
  }
  return <MyBlocks d={d} quick={quickBare} recent={recent} noMoney={noMoney} part={part} />;
}

function MyBlocks({ d, quick, recent, noMoney, part }: Omit<Props, 'version' | 'quickBare'>) {
  const session = useSession();
  const key = `erp.home.blocks.${session.userId}`;
  const [order, setOrder] = useState<Block[]>(() => {
    try {
      const v = JSON.parse(localStorage.getItem(key) ?? 'null') as Block[] | null;
      return Array.isArray(v) ? v.filter((b) => (BLOCKS as readonly string[]).includes(b)) : [...BLOCKS];
    } catch {
      return [...BLOCKS];
    }
  });
  const [edit, setEdit] = useState(false);
  const save = (o: Block[]) => { setOrder(o); try { localStorage.setItem(key, JSON.stringify(o)); } catch { /* private mode */ } };
  const move = (b: Block, by: number) => {
    const i = order.indexOf(b);
    const j = i + by;
    if (i < 0 || j < 0 || j >= order.length) return;
    const o = [...order];
    [o[i], o[j]] = [o[j] as Block, o[i] as Block];
    save(o);
  };
  const body = (b: Block): ReactNode =>
    b === 'todos' ? (d.s ? <TodoList todos={d.todos} /> : noMoney)
      : b === 'figures' ? (d.s ? <Figures figures={d.figures} compact /> : null)
        : b === 'quick' ? quick
          : <RecentList recent={recent} />;
  const hidden = BLOCKS.filter((b) => !order.includes(b));
  return (
    <div className="hm-blocks-wrap">
      <div className="hm-blocks-bar" {...part('customise')}>
        <button type="button" className="pk-act" aria-pressed={edit} onClick={() => setEdit((e) => !e)}>{edit ? tr('Done') : tr('Arrange my home page')}</button>
        {edit && hidden.length ? (
          <span className="hm-blocks-add">{tr('Add back:')} {hidden.map((b) => <button key={b} type="button" className="pk-link" onClick={() => save([...order, b])}>{tr(BLOCK_LABEL[b])}</button>)}</span>
        ) : null}
      </div>
      <div className="hm-blocks">
        {order.map((b, i) => (
          <section key={b} className={`hm-block hm-block-${b}`} {...part(b)}>
            <div className="hm-block-head">
              <h2 className="hm-h2">{tr(BLOCK_LABEL[b])}</h2>
              {edit ? (
                <span className="hm-block-tools">
                  <button type="button" className="pk-act" disabled={i === 0} onClick={() => move(b, -1)} aria-label={tr('Move up')}>↑</button>
                  <button type="button" className="pk-act" disabled={i === order.length - 1} onClick={() => move(b, 1)} aria-label={tr('Move down')}>↓</button>
                  <button type="button" className="pk-act" onClick={() => save(order.filter((x) => x !== b))}>{tr('Hide')}</button>
                </span>
              ) : null}
            </div>
            {body(b)}
          </section>
        ))}
      </div>
    </div>
  );
}
