import { Suspense, useEffect, useMemo, useState } from 'react';
import { Loading } from '../../components/Loading';
import { tr } from '../../lib/i18n';
import { useLabChoice } from '../../lib/labChoice';
import { Link, navigate } from '../../lib/router';
import { useSession } from '../../session';
import { visibleApps, type AppPage } from '../registry';
import '../sales/pagekit.css';

// New UI (plan of 23 Nov 2026): how people find their way through Settings, in three versions (Design Lab "Settings"). The settings
// pages themselves are unchanged; this page only lists the ones the person may open (visibleApps: permissions and modules).
//   A  Grouped list (Dynamics): Company, People, Documents and data, Records; one row per setting with a line that says what it is.
//   B  Two panes: the list stays on one side; the chosen settings page opens beside it.
//   C  Search first: "Find a setting", then one short list that filters as you type.
//   D  Tabs: one tab per group across the top, its settings below (30 Nov 2026, "3 more options").
//   E  "I want to…": every setting written as a task, in the person's words.
//   F  Most used first: the settings this person opens most, then everything A–Z under letters.
const VERSIONS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;
/** Design Lab 2: fixed part names (lab2/parts.ts). */
const part = (id: string) => ({ 'data-part': `settings.${id}` });
const TASK: Record<string, string> = {
  '': 'Change the company name, language, currency or VAT',
  '/branches': 'Add or change a branch',
  '/apps': 'Turn a module on or off',
  '/users': 'Invite someone or change their role',
  '/me': 'Change my language, phone or password',
  '/documents': 'Change the logo or the text on invoices',
  '/import': 'Bring in items, customers or suppliers from a file',
  '/integrations': 'Connect WhatsApp, the e-invoice portal, a store or payments',
  '/audit': 'See who changed what, and when',
};
const USE_KEY = 'erp.settings.used';
const readUse = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(USE_KEY) ?? '{}') as Record<string, number>; } catch { return {}; } };
const countUse = (path: string) => { try { const u = readUse(); u[path] = (u[path] ?? 0) + 1; localStorage.setItem(USE_KEY, JSON.stringify(u)); } catch { /* private mode */ } };
const ABOUT: Record<string, { group: string; text: string }> = {
  '': { group: 'Company', text: 'Name, language, currency, time zone, VAT and company options.' },
  '/branches': { group: 'Company', text: 'Branches and where each one works.' },
  '/apps': { group: 'Company', text: 'Switch modules on or off for the whole company.' },
  '/users': { group: 'People', text: 'Invite people, set their role, remove access.' },
  '/me': { group: 'People', text: 'Your own language, phone for WhatsApp, and password.' },
  '/documents': { group: 'Documents and data', text: 'Logo, letterhead and texts on invoices and notes.' },
  '/import': { group: 'Documents and data', text: 'Bring in items, customers or suppliers from a CSV or Excel file.' },
  '/integrations': { group: 'Documents and data', text: 'Connect WhatsApp, the e-invoice portal, a store, payments.' },
  '/audit': { group: 'Records', text: 'Every change and decision, who made it and when. Nobody can change it.' },
};
const GROUP_ORDER = ['Company', 'People', 'Documents and data', 'Records'];

export function SettingsNew() {
  const version = useLabChoice('settings', VERSIONS, 'A');
  const session = useSession();
  const app = visibleApps(session).find((a) => a.key === 'settings');
  const pages = (app?.pages ?? []).filter((p) => p.nav !== false && p.path !== '/all');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<AppPage | null>(null);
  const label = (p: AppPage) => tr(p.label);
  const text = (p: AppPage) => tr(ABOUT[p.path]?.text ?? '');
  const groups = useMemo(
    () => GROUP_ORDER.map((g) => ({ g, ps: pages.filter((p) => (ABOUT[p.path]?.group ?? 'Records') === g) })).filter((x) => x.ps.length),
    [pages],
  );
  const [tabG, setTabG] = useState<string | null>(null);
  const [use, setUse] = useState<Record<string, number>>({});
  useEffect(() => setUse(readUse()), []);
  const go = (p: AppPage) => { countUse(p.path); navigate(`/settings${p.path}`); };
  const row = (p: AppPage, onClick?: () => void) => (
    <li key={p.path}>
      {onClick ? (
        <button type="button" className={open?.path === p.path ? 'st-row active' : 'st-row'} onClick={onClick}>
          <span className="st-name">{label(p)}</span><span className="st-text">{text(p)}</span>
        </button>
      ) : (
        <Link to={`/settings${p.path}`} className="st-row" onClick={() => countUse(p.path)}>
          <span className="st-name">{label(p)}</span><span className="st-text">{text(p)}</span><span className="st-go" aria-hidden="true">›</span>
        </Link>
      )}
    </li>
  );

  if (version === 'D') {
    const cur = groups.find((x) => x.g === tabG) ?? groups[0];
    return (
      <section className="page pk st-d">
        <div className="pk-head" {...part('title')}><h1>{tr('Settings')}</h1></div>
        <div className="pk-tabs" role="tablist" aria-label={tr('Settings')} {...part('tabs')}>
          {groups.map(({ g, ps }) => (
            <button key={g} type="button" role="tab" aria-selected={cur?.g === g} className={cur?.g === g ? 'pk-tab active' : 'pk-tab'} onClick={() => setTabG(g)}>
              {tr(g)} <span className="pk-group-n">{ps.length}</span>
            </button>
          ))}
        </div>
        <ul className="st-list" {...part('list')}>{(cur?.ps ?? []).map((p) => row(p))}</ul>
      </section>
    );
  }
  if (version === 'E') {
    return (
      <section className="page pk st-e">
        <div className="pk-head" {...part('title')}><h1>{tr('I want to…')}</h1></div>
        <ul className="st-tasks" {...part('list')}>
          {pages.map((p) => (
            <li key={p.path}>
              <button type="button" className="st-task" onClick={() => go(p)}>
                <span>{tr(TASK[p.path] ?? p.label)}</span><span className="st-task-where">{tr('Settings')} › {label(p)}</span><span className="st-go" aria-hidden="true">›</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }
  if (version === 'F') {
    const most = pages.filter((p) => (use[p.path] ?? 0) > 0).sort((a, b) => (use[b.path] ?? 0) - (use[a.path] ?? 0)).slice(0, 4);
    const az = [...pages].sort((a, b) => label(a).localeCompare(label(b)));
    const letters = [...new Set(az.map((p) => label(p).charAt(0).toLocaleUpperCase()))];
    return (
      <section className="page pk st-f">
        <div className="pk-head" {...part('title')}><h1>{tr('Settings')}</h1></div>
        <section {...part('most')}>
          <h2 className="pk-h2">{tr('You use these most')}</h2>
          {most.length ? <ul className="st-list">{most.map((p) => row(p))}</ul> : <p className="pk-muted">{tr('The settings you open most will show here.')}</p>}
        </section>
        <section {...part('list')}>
          <h2 className="pk-h2">{tr('Everything, A to Z')}</h2>
          {letters.map((l) => (
            <div key={l} className="st-letter"><span className="st-letter-h" aria-hidden="true">{l}</span><ul className="st-list">{az.filter((p) => label(p).charAt(0).toLocaleUpperCase() === l).map((p) => row(p))}</ul></div>
          ))}
        </section>
      </section>
    );
  }
  if (version === 'B') {
    const cur = open ?? pages[0] ?? null;
    const Page = cur?.component;
    return (
      <section className="page pk pk-wide st-b">
        <div className="pk-head" {...part('title')}><h1>{tr('Settings')}</h1></div>
        <div className="st-panes">
          <nav aria-label={tr('Settings')} {...part('list')}>
            {groups.map(({ g, ps }) => (
              <div key={g}><p className="pk-h2">{tr(g)}</p><ul className="st-list">{ps.map((p) => row(p, () => setOpen(p)))}</ul></div>
            ))}
          </nav>
          <div className="st-pane" {...part('pane')}>{Page ? <Suspense fallback={<Loading />}><Page /></Suspense> : null}</div>
        </div>
      </section>
    );
  }
  if (version === 'C') {
    const s = q.trim().toLowerCase();
    const hits = pages.filter((p) => !s || label(p).toLowerCase().includes(s) || text(p).toLowerCase().includes(s)).sort((a, b) => label(a).localeCompare(label(b)));
    return (
      <section className="page pk st-c">
        <div className="pk-head" {...part('title')}><h1>{tr('Settings')}</h1></div>
        <input className="st-search" type="search" {...part('search')} autoFocus aria-label={tr('Find a setting')} placeholder={tr('Find a setting, for example "VAT" or "logo"')} value={q} onChange={(e) => setQ(e.target.value)} />
        <ul className="st-list" {...part('list')}>{hits.map((p) => row(p))}</ul>
        {hits.length === 0 && <p className="pk-empty">{tr('No setting matches. Try another word.')}</p>}
      </section>
    );
  }
  return (
    <section className="page pk st-a">
      <div className="pk-head" {...part('title')}><h1>{tr('Settings')}</h1></div>
      {groups.map(({ g, ps }) => (
        <section key={g} {...part('list')}><h2 className="pk-h2">{tr(g)}</h2><ul className="st-list">{ps.map((p) => row(p))}</ul></section>
      ))}
    </section>
  );
}
