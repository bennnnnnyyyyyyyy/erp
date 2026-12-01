import { useEffect, useRef, useState } from 'react';
import { type Lab2Feed, pickOf, saveNote, saveSpec } from './api';
import { Card, type Lab2Question } from './Index';
import { L, N } from './l10n';
import { LAB2_SCREENS, type Lab2Screen } from './parts';

// Design Lab 2 walk (Ben, 30 Nov 2026: "the lab should introduce me from the sign up page then the next, same as the team link for
// voting was"). A short intro, then every question in the order a new user meets the screens: sign up, create company, the setup
// intro, home, menu, phone menu, then the rest. A step that is a Lab screen opens the real screen with "Your view" beside it (what you
// like and dislike in each version, then your pick); any other step shows its card. "Screen n of N", Back, Next and a progress bar.

const WALK_ORDER = [
  'signin', 'restyle', 'createco', 'sample', 'emptypage', 'homepage', 'menu', 'phonemenu',
  'first', 'listpage', 'docpage', 'recordpage', 'formpage', 'reportpage', 'approvalspage', 'settingspage',
  'clerkform', 'confirmstyle', 'insightswhere', 'replib', 'repbuild', 'repfc', 'journalpage', 'tbpage', 'vatpage',
];
export const WALKED = 'lab2.walked';

/** The Lab screens in walk order (the side panel's screen list, Next and Back; Ben, 1 Dec 2026): Sign in first, then the order a new
 *  user meets them. Questions that are only cards (no screen) are reached from "All questions". */
// Design Lab v3 (Ben, 1 Dec 2026): the walk holds ONLY the new ERP screens (bx). The old screens, the old Home versions and the
// Directions are in the archive (reached by its link), never in the walk, the screen list or the counts.
export const WALK_SCREENS: Lab2Screen[] = LAB2_SCREENS.filter((s) => s.key.startsWith('bx'));
/** The address that opens a Lab screen. */
export const screenUrl = (s: Lab2Screen) => `${s.open}${s.open.includes('?') ? '&' : '?'}lab2screen=${s.key}`;

/** The questions in walk order; questions not in the list (added later) come at the end, in the team page's order. */
export function walkSteps(qs: Lab2Question[]): Lab2Question[] {
  const rank = (q: Lab2Question) => { const i = WALK_ORDER.indexOf(q.id); return i < 0 ? WALK_ORDER.length + qs.indexOf(q) : i; };
  return [...qs].sort((a, b) => rank(a) - rank(b));
}
export const screenOfQuestion = (id: string): Lab2Screen | null => LAB2_SCREENS.find((s) => s.question === id) ?? null;

/** The address of step n (1-based): a Lab screen opens its page; any other step shows its card over the home page. */
export function stepUrl(steps: Lab2Question[], n: number): string {
  if (n <= 0) return '/?lab2walk=0';
  const q = steps[n - 1];
  const sc = q ? screenOfQuestion(q.id) : null;
  if (!sc) return `/?lab2walk=${n}`;
  return `${sc.open}${sc.open.includes('?') ? '&' : '?'}lab2walk=${n}&lab2screen=${sc.key}`;
}

/** Back, "n of N", Next and the progress line, for the bottom bar. */
export function WalkNav({ steps, n }: { steps: Lab2Question[]; n: number }) {
  const q = steps[n - 1];
  return (
    <span className="walk">
      <span className="walk-line" aria-hidden="true"><i style={{ width: `${(n / Math.max(1, steps.length)) * 100}%` }} /></span>
      <a className="btn" href={stepUrl(steps, n - 1)}>← Back</a>
      <b title={q?.title}>{n} of {steps.length}</b>
      {n < steps.length ? <a className="btn main" href={stepUrl(steps, n + 1)}>Next →</a> : <a className="btn main" href="/?lab2=index">Finish: all questions</a>}
    </span>
  );
}

export function WalkIntro({ steps, feed, me, setMe }: { steps: Lab2Question[]; feed: Lab2Feed | null; me: string; setMe: (p: string) => void }) {
  const start = () => { try { localStorage.setItem(WALKED, '1'); } catch { /* ignore */ } location.href = stepUrl(steps, 1); };
  return (
    <div className="index" role="dialog" aria-modal="true" aria-label="Design Lab 2">
      <div className="index-in intro">
        <p className="kicker">Bellvox ERP · Design Lab 2</p>
        <h1>Choose how the new ERP looks and works</h1>
        <p>You will walk through the real screens in the order a new customer meets them: sign up, create the company, the first steps,
          the home page, the menu, then every other page. {steps.length} steps.</p>
        <ul>
          <li><b>Use</b> each screen for real. Switch between its versions (A, B, C…) in the bar at the bottom.</li>
          <li>For each version, say <b>what you like</b> and <b>what you dislike</b>. It is saved as you type.</li>
          <li>Switch to <b>Comment</b> and click any part (a button, a column, a menu) to pin a comment on that exact spot.</li>
          <li>Then <b>save your pick</b>. {feed?.decider ? `${feed.decider} decides; everyone else's choice is advice.` : ''}</li>
        </ul>
        <label className="who">Who are you?
          <select value={me} onChange={(e) => setMe(e.target.value)}>
            <option value="">Choose your name…</option>
            {(feed?.people ?? []).map((p) => <option key={p} value={p}>{p}</option>)}
          </select>
        </label>
        <div className="row">
          <button type="button" className="btn main big" disabled={!me || steps.length === 0} onClick={start}>Start: step 1 of {steps.length} →</button>
          <a className="btn" href="/?lab2=index">Or jump to the list of all questions</a>
        </div>
        {!feed ? <p className="warn">The Lab's store is not reachable on this address, so names and answers cannot be saved here.</p> : null}
      </div>
    </div>
  );
}

/** A step that is not a Lab screen: its card over the page, with the walk's buttons. */
export function WalkCard({ steps, n, feed, me, setFeed }: { steps: Lab2Question[]; n: number; feed: Lab2Feed | null; me: string; setFeed: (f: Lab2Feed) => void }) {
  const q = steps[n - 1];
  if (!q) return null;
  return (
    <div className="index" role="dialog" aria-modal="true" aria-label={q.title}>
      <div className="index-in">
        <p className="kicker">Step {n} of {steps.length} · {q.group}</p>
        <h1>{q.title}</h1>
        <Card q={q} qkey={q.id} feed={feed} me={me} setFeed={setFeed} inLab={false} />
        <div className="row"><WalkNav steps={steps} n={n} /></div>
      </div>
    </div>
  );
}

/** "Your view": what you like and dislike in the version on screen, saved per version, then your pick. */
export function Views({ screen, question, ver, choose, me, feed, setFeed, onClose }: {
  screen: Lab2Screen; question: Lab2Question | null; ver: string; choose: (v: string) => void; me: string; feed: Lab2Feed | null;
  setFeed: (f: Lab2Feed) => void; onClose: () => void;
}) {
  const saved = feed?.notes[me]?.[screen.key]?.[ver];
  const [like, setLike] = useState(saved?.like ?? '');
  const [dislike, setDislike] = useState(saved?.dislike ?? '');
  const [status, setStatus] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  // Another version (or fresh data from the store) shows that version's own notes, unless you are typing.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reload the boxes only when the version or the saved text changes
  useEffect(() => { if (!dirty.current) { setLike(saved?.like ?? ''); setDislike(saved?.dislike ?? ''); } }, [ver, saved?.like, saved?.dislike]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new version starts clean
  useEffect(() => { dirty.current = false; }, [ver]);
  const queue = (l: string, d: string) => {
    dirty.current = true;
    if (!me) { setStatus(L('Choose your name above to save your notes.')); return; }
    setStatus(L('Saving…'));
    if (timer.current) clearTimeout(timer.current);
    const v = ver;
    timer.current = setTimeout(() => {
      saveNote(me, screen.key, v, l, d).then((r) => { setFeed(r.feed); dirty.current = false; setStatus(L('Saved for version {v} ✓', { v })); }, () => setStatus(L('Not saved: no connection. Keep typing to try again.')));
    }, 800);
  };
  const isDecider = !!feed && me === feed.decider;
  const spec = pickOf(feed, screen.key, screen.question);
  const advice = feed?.advice[me]?.[screen.key];
  const pick = async () => {
    if (!me) { setStatus('Choose your name in the bar first.'); return; }
    try { setFeed((await saveSpec(me, screen.key, screen.question, ver)).feed); setStatus(isDecider ? `${ver} is your pick ✓` : `Saved as your advice: ${ver}`); } catch { setStatus('Not saved: no connection.'); }
  };
  const mine = feed?.notes[me]?.[screen.key] ?? {};
  // Inside the side panel's Versions tab: only what you like and dislike in the version shown. The version letters and the one save
  // are in the panel itself (a second save here sent only the version and would drop the parts and tweaks).
  void onClose; void pick; void isDecider; void spec; void advice; void question;
  return (
    <div className="views" aria-label={N(screen.label)}>
      <p className="muted">{N(screen.versions.find((v) => v.value === ver)?.label ?? '')}</p>
      <label className="vbox">{L('What do you like in this version?')}
        <textarea rows={3} value={like} maxLength={2000} onChange={(e) => { setLike(e.target.value); queue(e.target.value, dislike); }} />
      </label>
      <label className="vbox">{L('What do you dislike?')}
        <textarea rows={3} value={dislike} maxLength={2000} onChange={(e) => { setDislike(e.target.value); queue(like, e.target.value); }} />
      </label>
      <p className="muted small" role="status">{status}</p>
      {Object.keys(mine).length ? (
        <div className="vsum">
          <b>{L('Your notes on this screen')}</b>
          {Object.entries(mine).sort(([a], [b]) => a.localeCompare(b)).map(([v, n]) => (
            <p key={v}><b>{v}</b> {n.like ? <span>👍 {n.like}</span> : null} {n.dislike ? <span>👎 {n.dislike}</span> : null}</p>
          ))}
        </div>
      ) : null}
    </div>
  );
}
