import { useEffect, useState } from 'react';
import { type Lab2Feed, addComment, pickOf, saveSpec } from './api';
import { Board, Rules } from './Board';
import { LAB2_SCREENS } from './parts';

// Design Lab 2 index (Ben, 30 Nov 2026: "the one place for every decision"). Every question with its state: not decided, or Ben's
// pick. A question that is a screen in Lab 2 opens that screen; any other question (a direction, or a screen not moved in yet) is a
// card: its pictures, its options with "Save as my pick" (Ben) or "Advise" (others), and its comments. The questions come from the
// hosted Lab (/lab2/questions.json, made from the team page's list), never from this code.

export type Lab2Question = {
  id: string;
  group: string;
  title: string;
  q: string;
  why: string;
  shots: [string, string][];
  opts: { k: string; label: string; desc: string; img: string | null }[];
};
type Filter = 'all' | 'open' | 'picked';

/** The question list of the hosted Lab (null while loading; [] when it is not on this address). */
export function useQuestions(): Lab2Question[] | null {
  const [qs, setQs] = useState<Lab2Question[] | null>(null);
  useEffect(() => {
    fetch('/lab2/questions.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(setQs, () => setQs([]));
  }, []);
  return qs;
}

const fmt = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const screenOf = (q: Lab2Question) => LAB2_SCREENS.find((s) => s.question === q.id) ?? null;
/** Where a question's pick and comments are kept: the Lab screen's key, or the question's own id for a card. */
const keyOf = (q: Lab2Question) => screenOf(q)?.key ?? q.id;

export function Lab2Index({ feed, me, setFeed, onClose }: { feed: Lab2Feed | null; me: string; setFeed: (f: Lab2Feed) => void; onClose: () => void }) {
  const qs = useQuestions();
  const failed = qs !== null && qs.length === 0;
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);
  const [view, setView] = useState<'board' | 'rules' | 'questions'>(() => (new URLSearchParams(location.search).get('lab2view') as 'board' | 'rules' | 'questions' | null) ?? 'board');

  const decider = feed?.decider ?? '';
  const spec = (q: Lab2Question) => pickOf(feed, keyOf(q), q.id);
  const shown = (qs ?? []).filter((q) => filter === 'all' || (filter === 'open' ? !spec(q) : !!spec(q)));
  const nOpen = (qs ?? []).filter((q) => !spec(q)).length;

  return (
    <div className="index" role="dialog" aria-modal="true" aria-label="All questions">
      <div className="index-in">
        <div className="index-head">
          <div>
            <p className="kicker">Design Lab 2</p>
            <h1>{view === 'board' ? 'Decision board' : view === 'rules' ? 'My design rules' : 'All questions'}</h1>
            <p className="row"><a className="btn main" href="/?lab2walk=0">Walk through them in order</a></p>
            <p className="muted">{decider ? `${decider} decides every question. Everyone else's choice is advice.` : ''} Open a screen to use it, comment on any part and save your pick there.</p>
          </div>
          <button type="button" className="btn dark" onClick={onClose}>Close</button>
        </div>
        <div className="chips index-views" role="tablist" aria-label="Views">
          {([['board', 'Decision board'], ['rules', 'My design rules'], ['questions', 'All questions']] as const).map(([k, l]) => (
            <button key={k} type="button" role="tab" className="chip" aria-selected={view === k} aria-pressed={view === k} onClick={() => setView(k)}>{l}</button>
          ))}
        </div>
        {view === 'board' ? <Board feed={feed} /> : view === 'rules' ? <Rules feed={feed} me={me} setFeed={setFeed} /> : <>
        <div className="chips">
          {([['all', `All (${qs?.length ?? 0})`], ['open', `Needs ${decider}’s pick (${nOpen})`], ['picked', `${decider} picked (${(qs?.length ?? 0) - nOpen})`]] as [Filter, string][]).map(([k, l]) => (
            <button key={k} type="button" className="chip" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {failed ? <p className="warn">The question list is not on this address.</p> : null}
        {!qs && !failed ? <p className="muted">Loading…</p> : null}
        <ul className="qlist">
          {shown.map((q, i) => {
            const head = i === 0 || shown[i - 1]?.group !== q.group ? <li key={`g-${q.group}`} className="qgroup">{q.group}</li> : null;
            const sc = screenOf(q);
            const sp = spec(q);
            const key = keyOf(q);
            const advice = Object.entries(feed?.advice ?? {}).flatMap(([p, a]) => { const x = a[key] ?? a[q.id]; return x ? [`${p}: ${x.base}`] : []; });
            const nComments = (feed?.comments ?? []).filter((c) => c.screen === key && !c.del && !c.replyTo).length;
            const label = sp ? q.opts.find((o) => o.k === sp.base)?.label ?? sp.base : '';
            return [
              head,
              <li key={q.id} className="qrow">
                <div className="qline">
                  <b className="qtitle">{q.title}</b>
                  {sp ? <span className="state done">{decider} picked {label} · {fmt(sp.saved)}</span> : <span className="state">Needs {decider}’s pick</span>}
                  {advice.length ? <span className="muted small">Advice: {advice.join(', ')}</span> : null}
                  {nComments ? <span className="muted small">{nComments} comment{nComments === 1 ? '' : 's'}</span> : null}
                  <span className="grow" />
                  {sc ? <a className="btn main" href={`${sc.open}${sc.open.includes('?') ? '&' : '?'}lab2screen=${sc.key}`}>Open in Lab 2</a> : null}
                  <button type="button" className="btn" aria-expanded={open === q.id} onClick={() => setOpen(open === q.id ? null : q.id)}>{sc ? 'Pictures' : 'Vote and comment'}</button>
                </div>
                <Notes notes={feed?.notes[decider]?.[key]} who={decider} />
                {open === q.id ? <Card q={q} qkey={key} feed={feed} me={me} setFeed={setFeed} inLab={!!sc} /> : null}
              </li>,
            ];
          })}
        </ul>
        </>}
      </div>
    </div>
  );
}

/** Ben's likes and dislikes per version, so they can be read back when the final screen is built. */
function Notes({ notes, who }: { notes?: Record<string, { like: string; dislike: string }>; who: string }) {
  const list = Object.entries(notes ?? {}).sort(([a], [b]) => a.localeCompare(b));
  if (!list.length) return null;
  return (
    <div className="vsum">
      {list.map(([v, n]) => <p key={v}><b>{who} on {v}:</b> {n.like ? <span>👍 {n.like}</span> : null} {n.dislike ? <span>👎 {n.dislike}</span> : null}</p>)}
    </div>
  );
}

export function Card({ q, qkey, feed, me, setFeed, inLab }: { q: Lab2Question; qkey: string; feed: Lab2Feed | null; me: string; setFeed: (f: Lab2Feed) => void; inLab: boolean }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const sp = pickOf(feed, qkey, q.id);
  const mine = feed?.advice[me]?.[qkey];
  const isDecider = !!feed && me === feed.decider;
  const comments = (feed?.comments ?? []).filter((c) => c.screen === qkey && !c.del);
  const pick = async (k: string) => {
    if (!me) { setErr('Choose your name in the bar first.'); return; }
    setOk('Saving…');
    try { setFeed((await saveSpec(me, qkey, q.id, k)).feed); setErr(''); setOk(isDecider ? 'Saved as your pick.' : 'Saved as your advice.'); } catch { setOk(''); setErr('Not saved: no connection. Try again.'); }
  };
  const post = async () => {
    const t = text.trim();
    if (!t) return;
    if (!me) { setErr('Choose your name in the bar first.'); return; }
    try { setFeed((await addComment({ person: me, screen: qkey, part: `${qkey}.card`, ver: 'all', text: t })).feed); setText(''); setErr(''); } catch { setErr('Not sent: no connection. Your text is still here.'); }
  };
  return (
    <div className="card">
      <p className="q">{q.q}</p>
      {q.why ? <p className="muted">{q.why}</p> : null}
      {q.shots.length ? (
        <div className="shots">{q.shots.map(([src, cap]) => <a key={src} href={src} target="_blank" rel="noopener"><img src={src} alt={cap} loading="lazy" /><span>{cap}</span></a>)}</div>
      ) : null}
      {inLab ? <p className="muted">This screen is in Lab 2: open it to use it, comment on its parts and save your pick there.</p> : (
        <div className="opts">
          {q.opts.map((o) => (
            <div key={o.k} className={`opt${sp?.base === o.k ? ' on' : ''}`}>
              {o.img ? <img src={o.img} alt="" loading="lazy" /> : null}
              <b>{o.label}</b>
              <span className="muted">{o.desc}</span>
              <button type="button" className={`btn${sp?.base === o.k || mine?.base === o.k ? '' : ' main'}`} onClick={() => void pick(o.k)}>
                {isDecider ? (sp?.base === o.k ? '✓ Your pick' : 'Save as my pick') : mine?.base === o.k ? '✓ Your advice' : 'Advise this'}
              </button>
            </div>
          ))}
        </div>
      )}
      {!inLab ? (
        <div className="cmts">
          {comments.map((c) => <p key={c.id}><b>{c.person}</b> <span className="muted small">{fmt(c.at)}</span><br />{c.text}</p>)}
          <textarea value={text} rows={2} maxLength={2000} placeholder="A comment on this question" onChange={(e) => setText(e.target.value)} />
          <button type="button" className="btn main" disabled={!text.trim()} onClick={() => void post()}>Post</button>
        </div>
      ) : null}
      {ok && !err ? <p className="saved" role="status">{ok}</p> : null}
      {err ? <p className="warn" role="alert">{err}</p> : null}
    </div>
  );
}
