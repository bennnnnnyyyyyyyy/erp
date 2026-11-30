import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Button } from './components/ui/button';
import { defaultPermissionsFor, type ModuleStatus, type Role, type SessionInfo } from '@erp/shared';
import { Shell } from './components/Shell';
import { newUi } from './lib/uiMode';

const ShellNew = lazy(() => import('./components/ShellNew').then((m) => ({ default: m.ShellNew })));
import { demoActor, demoApi } from './lib/demo';
import { demoPhone } from './lib/demoTrade';
import { ACTOR_NAMES } from './lib/demoInventory';
import { tr } from './lib/i18n';
import { SessionContext } from './session';

const ROLES: Role[] = ['owner', 'admin', 'member', 'viewer'];
// Each role is a different person, so "you cannot approve your own request" can be tried for real.
const ACTOR_BY_ROLE: Record<Role, string> = { owner: 'u1', admin: 'u2', member: 'u3', viewer: 'u4' };

// Runs the real shell and screens on sample data (see lib/demo.ts). The banner lets you switch role
// to check what each role can see; modules are switched on from Settings > Apps.
export function DemoApp() {
  const [role, setRole] = useState<Role>('owner');
  const [tick, setTick] = useState(0);
  const [modules, setModules] = useState<string[] | null>(null);
  const [rtl, setRtl] = useState(false);
  // Flips the whole layout to right-to-left. Screen text is still English: translations come later.
  useEffect(() => {
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
    document.documentElement.lang = rtl ? 'ar' : 'en';
  }, [rtl]);
  // Set before any screen loads, so every call is made as the person currently chosen.
  demoActor.id = ACTOR_BY_ROLE[role];
  demoActor.role = role;

  useEffect(() => {
    demoApi<ModuleStatus[]>('/v1/core/modules').then((list) => setModules(list.filter((m) => m.enabled).map((m) => m.key)));
  }, [tick]);

  const session = useMemo<SessionInfo | null>(
    () =>
      modules && {
        userId: ACTOR_BY_ROLE[role],
        email: `${(ACTOR_NAMES[ACTOR_BY_ROLE[role]] ?? 'demo user').toLowerCase().replace(/[^a-z]+/g, '.')}@demo.example`,
        org: { id: 'demo-org', name: 'Demo Trading Co.', slug: 'demo-trading', defaultCurrency: 'EGP', timezone: 'Africa/Cairo', dateFormat: 'DD/MM/YYYY', language: 'en', showTutorial: false, showTour: true, blindCounts: false, phoneRegion: demoPhone.region },
        userLanguage: null,
        userLanguageAsked: true,
        role,
        permissions: defaultPermissionsFor(role),
        modules,
      },
    // tick: Settings reloads the session after changing the phone region.
    // biome-ignore lint/correctness/useExhaustiveDependencies: tick re-reads demoPhone.region
    [role, modules, tick],
  );

  if (!session) return null;

  return (
    <SessionContext.Provider value={{ session, reload: () => setTick((t) => t + 1) }}>
      <div className="demo-banner" role="status">
        <span className="demo-tag">{tr('DEMO')}</span>
        <span>{tr('Demo environment: sample data only. Nothing is saved; reload resets it.')}</span>
        <label>
          {tr('Acting as')}{' '}
          <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ACTOR_NAMES[ACTOR_BY_ROLE[r]]} ({r})
              </option>
            ))}
          </select>
        </label>
        <Button variant="outline" type="submit" onClick={() => setRtl((v) => !v)} aria-pressed={rtl}>
          {rtl ? tr('LTR · English layout') : tr('RTL · Arabic layout')}
        </Button>
      </div>
      {newUi ? (
        <Suspense fallback={null}><ShellNew key={role} onSwitchOrg={() => undefined} onSignOut={() => undefined} /></Suspense>
      ) : (
        <Shell key={role} onSwitchOrg={() => undefined} onSignOut={() => undefined} />
      )}
    </SessionContext.Provider>
  );
}
