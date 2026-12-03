import { Suspense, useContext } from 'react';
import { Loading } from '../components/Loading';
import { useI18n } from '../lib/i18n';
import { ParamsContext } from '../lib/router';
import { resolveRoute, visibleApps } from '../modules/registry';
import { SessionContext } from '../session';
import type { Go } from './Shell';
import { useT } from './words';

/** A page this person cannot open here (not in their apps, or no right to it): said plainly, with the way on. Never "coming next". */
function NotHere({ go }: { go: Go }) {
  const { t } = useT();
  return (
    <div className="bx-page">
      <h1 className="bx-h1">{t('notHereTitle')}</h1>
      <p className="bx-lead">{t('notHereBody')}</p>
      <p><button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/all')}>{t('allPages')}</button> <button type="button" className="bx-btn" onClick={() => go('/bx')}>{t('goHome')}</button></p>
    </div>
  );
}

// Every page of the app on real data (Ben, 3 Dec 2026: "all pages ready tonight"). A page the new UI has no screen for yet opens its
// old screen inside the new frame, from the same page list and permissions as the old UI (modules/registry.tsx), so nothing is a dead
// end. The new screens replace them one by one (bx/coverage.ts says which are new and live).

/** The old page at this address (null when the address is not a page this person may open). */
export function OldPage({ path, go }: { path: string; go: Go }) {
  const sess = useContext(SessionContext)?.session;
  const { lang } = useI18n();
  if (!sess) return <NotHere go={go} />;
  const route = resolveRoute(path, visibleApps(sess));
  const Page = route?.page ? route.page.newComponent ?? route.page.component : null;
  if (!Page) return <NotHere go={go} />;
  return (
    <div className="bx-oldpage">
      <ParamsContext.Provider value={route?.params ?? {}}>
        <Suspense fallback={<section className="page"><Loading /></section>}>
          <Page key={`${lang}:${path}`} />
        </Suspense>
      </ParamsContext.Provider>
    </div>
  );
}

/** "All pages": every page this person may open, by area, as plain links (the old pages open inside the new frame). */
export function AllPages({ go, title, lead }: { go: Go; title: string; lead: string }) {
  const sess = useContext(SessionContext)?.session;
  const { t } = useI18n();
  if (!sess) return null;
  const apps = visibleApps(sess);
  return (
    <div className="bx-page bx-wide">
      <h1 className="bx-h1">{title}</h1>
      <p className="bx-muted">{lead}</p>
      <div className="bx-allpages">
        {apps.map((a) => {
          const pages = a.pages.filter((p) => p.nav !== false && !p.path.includes(':'));
          if (!pages.length) return null;
          return (
            <section key={a.basePath} className="bx-panel bx-pad">
              <h2 className="bx-h3">{t(a.name)}</h2>
              <ul>
                {pages.map((p) => {
                  const to = `${a.basePath}${p.path}` || '/';
                  return <li key={to}><a href={to} onClick={(e) => { e.preventDefault(); go(to); }}>{t(p.label)}</a></li>;
                })}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
