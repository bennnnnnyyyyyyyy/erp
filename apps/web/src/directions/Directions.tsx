import { useEffect, useState } from 'react';
import { useI18n } from '../lib/i18n';
import { formatWhole } from '../lib/money';
import { PEOPLE, type PersonId, usePerson } from './core';
import { DirA } from './DirA';
import { DirB } from './DirB';
import { DirC } from './DirC';
import { type WordKey, useWords } from './words';
import './directions.css';

// Directions (Ben's GO, 1 Dec 2026): three whole-app directions, each a clickable prototype of the same five jobs, designed from the
// tasks and not from the old pages. Only in the Design Lab build. Addresses: /directions (choose), /directions/<a|b|c>[/<job>].
// Nothing here uses the old app's menu, page kits or page styles.

export const money = (minor: number) => formatWhole(minor, 'EGP');
/** Design Lab 2 part names (lab2/parts.ts, screen 'directions'), so comments stick to a part. */
export const part = (id: string) => ({ 'data-part': `directions.${id}` });
export type Go = (to: string) => void;
export type DirProps = { job: string | null; go: Go; person: PersonId; setPerson: (p: PersonId) => void };

function useAddress(): [string, Go] {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const on = () => setPath(location.pathname);
    window.addEventListener('popstate', on);
    return () => window.removeEventListener('popstate', on);
  }, []);
  const go: Go = (to) => { history.pushState(null, '', to); setPath(to); window.scrollTo(0, 0); };
  return [path, go];
}

/** The slim strip on every Directions screen: back to the three ways, language, who is using it, and the sample note. */
export function Strip({ go, person, setPerson, tone = 'light' }: { go: Go; person: PersonId; setPerson: (p: PersonId) => void; tone?: 'light' | 'dark' }) {
  const { w, ar } = useWords();
  const { setPersonalLang } = useI18n();
  return (
    <div className={`dx-strip dx-strip-${tone}`} {...part('strip')}>
      <button type="button" className="dx-strip-back" onClick={() => go('/directions')}>{ar ? '→' : '←'} {w('allDirections')}</button>
      <span className="dx-strip-note">{w('sampleNote')}</span>
      <label className="dx-strip-person">
        <span>{w('youAre')}</span>
        <select value={person} onChange={(e) => setPerson(e.target.value as PersonId)}>
          {PEOPLE.map((p) => <option key={p.id} value={p.id}>{w(`person_${p.id}` as WordKey)}</option>)}
        </select>
      </label>
      <button type="button" className="dx-strip-lang" onClick={() => setPersonalLang(ar ? 'en' : 'ar')} lang={ar ? 'en' : 'ar'}>{ar ? 'English' : 'العربية'}</button>
    </div>
  );
}

const JOBS = ['job1', 'job2', 'job3', 'job4', 'job5'] as const;

type Feed = { comments: { screen: string; ver: string; del?: boolean; resolved?: boolean; replyTo?: string }[]; specs: Record<string, { base: string }> };
/** The Lab's comments and picks (read only), for the counts and Ben's pick on this page. Empty outside the hosted Lab. */
function useFeed(): Feed | null {
  const [f, setF] = useState<Feed | null>(null);
  useEffect(() => { void fetch('/lab2api/feed').then((r) => (r.ok ? r.json() : null)).then((x) => setF(x as Feed | null)).catch(() => setF(null)); }, []);
  return f;
}
/** How far each direction's jobs are built (all five are clickable prototypes, 1 Dec 2026). */
const BUILT: Record<string, 'built' | 'doing' | 'todo'> = { a: 'built', b: 'built', c: 'built' };

function Choose({ go }: { go: Go }) {
  const { w } = useWords();
  const feed = useFeed();
  const picked = feed?.specs?.directions?.base?.toLowerCase() ?? null;
  const notes = (screen: string, ver: string) => (feed?.comments ?? []).filter((c) => c.screen === screen && c.ver.toLowerCase() === ver && !c.del && !c.replyTo).length;
  const ways = [
    { key: 'a', title: w('dirA'), sub: w('dirAsub') },
    { key: 'b', title: w('dirB'), sub: w('dirBsub') },
    { key: 'c', title: w('dirC'), sub: w('dirCsub') },
  ];
  return (
    <main className="dx-choose" {...part('choose')}>
      <h1>{w('directions')}</h1>
      <p className="dx-choose-lead">{w('pickNote')}</p>
      <ol className="dx-ways">
        {ways.map((x) => (
          <li key={x.key} className={`dx-way dx-way-${x.key}${picked === x.key ? ' dx-picked' : ''}`}>
            {picked === x.key ? <p className="dx-pick-tag">✓ {w('picked')}</p> : null}
            <button type="button" className="dx-way-main" onClick={() => go(`/directions/${x.key}`)}>
              <span className="dx-way-title">{x.title}</span>
              <span className="dx-way-sub">{x.sub}</span>
            </button>
            <p className="dx-way-jobs-h">{w('tryJobs')}</p>
            <ul className="dx-way-jobs">
              {JOBS.map((j, i) => {
                const n = notes(`dir${j}`, x.key);
                return <li key={j}><button type="button" onClick={() => go(`/directions/${x.key}/${j}`)}><b>{i + 1}</b> <span className="dx-job-name">{w(j)}</span><span className={`dx-state dx-${BUILT[x.key]}`}>{w(BUILT[x.key] === 'built' ? 'stBuilt' : BUILT[x.key] === 'doing' ? 'stDoing' : 'stTodo')}</span>{n ? <span className="dx-notes">💬 {n}</span> : null}</button></li>;
              })}
            </ul>
          </li>
        ))}
      </ol>
      <p className="dx-archive"><a href="/?lab2screen=home">{w('archive')}</a> <span>{w('archiveNote')}</span></p>
    </main>
  );
}

export function DirectionsApp() {
  const [path, go] = useAddress();
  const [person, setPerson] = usePerson();
  const [, way, job] = /^\/directions\/?([abc])?\/?([a-z0-9]+)?/.exec(path) ?? [];
  const props: DirProps = { job: job ?? null, go, person, setPerson };
  return (
    <div className={`dx dx-v-${way ?? 'front'}`}>
      {way ? null : <Strip go={go} person={person} setPerson={setPerson} />}
      {way === 'a' ? <DirA {...props} /> : way === 'b' ? <DirB {...props} /> : way === 'c' ? <DirC {...props} /> : <Choose go={go} />}
    </div>
  );
}
