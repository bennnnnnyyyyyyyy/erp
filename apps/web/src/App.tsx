import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Loading } from './components/Loading';
import type { Session } from '@supabase/supabase-js';
import type { SessionInfo } from '@erp/shared';
import { api, ApiError, getActiveOrgId, setActiveOrgId } from './lib/api';
import { arrivedFromInvite, arrivedToSetPassword, supabase } from './lib/supabase';
import { SessionContext } from './session';
import { setCompanyTimeZone } from './lib/dates';
import { reloadMode, sessionKey } from './lib/sessionKey';
import { SignIn } from './components/SignIn';
import {useI18n, tr } from './lib/i18n';
import { SetPassword } from './components/SetPassword';
import { OrgPicker } from './components/OrgPicker';
import { Shell } from './components/Shell';
import { rememberReturnPath, takeReturnPath } from './lib/returnTo';
import { navigate } from './lib/router';
import { newUi } from './lib/uiMode';

// The new UI (lib/uiMode.ts) loads as separate chunks, only when it is switched on; the live build only runs the old UI.
const SignInNew = lazy(() => import('./components/SignInNew').then((m) => ({ default: m.SignInNew })));
// The new ERP screens on real data (bellvox-app, BX_LIVE=1): after sign-in and the company, /bx is the app (constant-false elsewhere).
const bxLive = import.meta.env.VITE_BX_LIVE === '1';
const BxApp = lazy(() => import('./bx/Shell').then((m) => ({ default: m.BxApp })));
const ShellNew = lazy(() => import('./components/ShellNew').then((m) => ({ default: m.ShellNew })));

export function App() {
  const { lang } = useI18n();
  const [auth, setAuth] = useState<Session | null | undefined>(undefined);
  const [orgId, setOrgId] = useState<string | null>(getActiveOrgId());
  const [session, setSession] = useState<SessionInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sessionTick, setSessionTick] = useState(0);
  const [recovering, setRecovering] = useState(arrivedToSetPassword);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuth(data.session));
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      setAuth(s);
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // Deep links through sign-in (lib/returnTo.ts): signed out, keep the page asked for; signed in, open it if the sign-in came back to home.
  const signedIn = auth ? auth.user.id : auth === null ? null : undefined;
  useEffect(() => {
    if (signedIn === null) rememberReturnPath(window.location.pathname + window.location.search);
    else if (signedIn) {
      const back = takeReturnPath(window.location.pathname);
      if (back) navigate(back);
    }
  }, [signedIn]);

  // Reload the session only when the signed-in person or the company changes, or a screen asks (sessionTick); never on a token
  // renewal or the tab regaining focus, which are new `auth` objects for the same person (see lib/sessionKey.ts).
  const loadKey = sessionKey(auth?.user.id, orgId);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  // The new screens on real data only (bellvox-app): a session call that fails for a passing reason (slow or busy server, no network)
  // is tried again instead of forgetting the company, so a reload goes straight back in (tester, 3 Dec 2026: after a hard reload the
  // busy server timed the session call out and the company picker showed). A real refusal (not a member) still clears the company.
  // erp-live (the old UI) is unchanged.
  const retries = useRef(0);
  useEffect(() => {
    const mode = reloadMode(loadedFor, loadKey);
    if (mode !== 'refresh') setSession(null);
    if (mode === 'none') return;
    api<SessionInfo>('/v1/core/session')
      .then((s) => {
        retries.current = 0;
        setSession(s);
        setLoadedFor(loadKey);
      })
      .catch((e: Error) => {
        const passing = e instanceof ApiError && (e.status === 0 || e.status >= 500);
        if (bxLive && passing && retries.current < 4) {
          retries.current += 1;
          window.setTimeout(() => setSessionTick((t) => t + 1), 1500 * retries.current);
          return;
        }
        retries.current = 0;
        setError(e.message);
        chooseOrg(null);
      });
    // loadedFor is read here, not a reason to reload: leaving it out of the dependencies is deliberate.
  }, [loadKey, sessionTick]);

  function chooseOrg(id: string | null) {
    if (id) setError(null);
    setActiveOrgId(id);
    setOrgId(id);
  }

  if (auth === undefined) return null;
  if (!auth) return newUi ? <Suspense fallback={null}><SignInNew key={lang} /></Suspense> : <SignIn key={lang} />;
  if (recovering) return <SetPassword key={lang} invited={arrivedFromInvite} onDone={() => setRecovering(false)} />;
  if (!orgId) {
    return (
      <>
        {error && <p className="error banner">{error}</p>}
        <OrgPicker key={lang} onPick={chooseOrg} />
      </>
    );
  }
  if (!session) return <main className="center"><Loading /></main>;
  // Default dates on every form follow the company's time zone (lib/dates.ts, decision D11).
  setCompanyTimeZone(session.org?.timezone);

  return (
    <SessionContext.Provider value={{ session, reload: () => setSessionTick((t) => t + 1) }}>
      {(() => {
        const props = {
          onSwitchOrg: () => chooseOrg(null),
          onSignOut: () => {
            chooseOrg(null);
            // The low stock pop-up shows once each sign-in (components/LowStockPopup.tsx): forget that it was shown.
            for (const k of Object.keys(sessionStorage)) if (k.startsWith('lowStockShown:')) sessionStorage.removeItem(k);
            supabase.auth.signOut();
          },
        };
        if (bxLive) {
          if (window.location.pathname === '/' || window.location.pathname === '') window.history.replaceState(null, '', '/bx');
          return <Suspense fallback={<main className="center"><Loading /></main>}><BxApp {...props} /></Suspense>;
        }
        return newUi ? <Suspense fallback={<main className="center"><Loading /></main>}><ShellNew {...props} /></Suspense> : <Shell {...props} />;
      })()}
    </SessionContext.Provider>
  );
}
