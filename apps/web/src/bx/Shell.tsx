import { type ReactNode, useContext, useEffect, useState } from 'react';
import { SessionContext } from '../session';
import { formatMoney } from '@erp/shared';
import { useI18n } from '../lib/i18n';
import { useTheme } from '../lib/theme';
import { Icon, type IconName } from './icons';
import { RoleCentre } from './RoleCentre';
import { AltGate } from './alt/gate';
import { useCompanyName } from './alt/kit';
import { areaPage, screenOfPath } from './routes';
import { SalesOrder } from './SalesOrder';
import { SalesOrders } from './SalesOrders';
import { ComingNext } from './ui';
import { SOON_OLD } from './live/actions';
import { AllPages, OldPage } from './OldPage';
import { usePath, navigate } from '../lib/router';
import { SAMPLE } from './data';
import { LIVE_HIDDEN } from './coverage';
import { W } from './words';
import { type Key, useT } from './words';
import './bx.css';

// The new ERP screens (Ben, 1 Dec 2026: "base it on Dynamics 365 and other real ERPs; real density done well"). Fresh code: an app
// bar, a left menu that folds to a rail, and the page. Only in the Design Lab build, at /bx; not released.

export type Go = (to: string) => void;
export const money = (minor: number, cur = 'EGP') => formatMoney({ amountMinor: minor, currency: cur });
export const whole = (minor: number) => `EGP ${(Math.round(minor / 100) || 0).toLocaleString('en-US')}`;
export function useFmt() {
  const { ar } = useT();
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  return {
    date: (iso: string) => new Date(iso).toLocaleDateString(loc, { day: '2-digit', month: 'short', year: 'numeric' }),
    short: (iso: string) => new Date(iso).toLocaleDateString(loc, { day: 'numeric', month: 'short' }),
    month: (ym: string) => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(loc, { month: 'short', timeZone: 'UTC' }),
    num: (n: number) => n.toLocaleString('en-US'),
  };
}

// The address, shared with the app's router (lib/router.tsx), so the old pages opened inside the new frame (bx/OldPage.tsx) and the new
// screens move each other.
function useAddress(): [string, Go] {
  const path = usePath();
  const go: Go = (to) => { navigate(to); window.scrollTo(0, 0); };
  return [path, go];
}

/** On real data (bellvox-app), pages that are still sample only stay out of the menu until they are wired to the real API. The Lab
 *  (sample build) shows everything. Remove an address here once its page reads real data. */
// The list of what is live is one shared list (bx/coverage.ts), also read by the Design Lab.
export { LIVE_HIDDEN };
const shown = (to?: string) => SAMPLE || !to || !LIVE_HIDDEN.has(to);
const NAV: { area: Key; icon: IconName; links: { k: Key; to?: string }[]; to?: string }[] = [
  { area: 'sales', icon: 'sales', links: [{ k: 'salesOrders', to: '/bx/sales/orders' }, { k: 'quotes', to: '/bx/soon/quotes' }, { k: 'invoices', to: '/bx/sales/invoices' }, { k: 'customers', to: '/bx/sales/customers' }, { k: 'whoToCall', to: '/bx/sales/collect' }] },
  { area: 'purchasing', icon: 'cart', links: [{ k: 'purchaseOrders', to: '/bx/buy/orders' }, { k: 'bills', to: '/bx/buy/bills' }, { k: 'suppliers', to: '/bx/buy/suppliers' }, { k: 'whoToPay', to: '/bx/buy/topay' }] },
  { area: 'stock', icon: 'box', links: [{ k: 'items', to: '/bx/stock/items' }, { k: 'stockOnHand', to: '/bx/stock/onhand' }, { k: 'requests', to: '/bx/stock/requests' }, { k: 'transfers', to: '/bx/stock/transfers' }, { k: 'counts', to: '/bx/stock/counts' }] },
  { area: 'money', icon: 'coin', links: [{ k: 'payments', to: '/bx/money/payments' }, { k: 'bank', to: '/bx/money/bank' }] },
  { area: 'accounting', icon: 'book', links: [{ k: 'journal', to: '/bx/acc/entries' }, { k: 'trialBalance', to: '/bx/acc/accounts' }, { k: 'vatMonths', to: '/bx/acc/vat' }] },
  { area: 'reports', icon: 'chart', links: [], to: '/bx/reports' },
];

function Nav({ path, go, folded, onFold, onPick }: { path: string; go: Go; folded: boolean; onFold: () => void; onPick: () => void }) {
  const { t, ar } = useT();
  // The group of the page shown is open (a payment page opens Money, not Sales; tester, 3 Dec 2026); a click still opens another.
  const areaOf = (p: string) => NAV.find((g) => g.links.some((l) => !!l.to && !l.to.startsWith('/bx/soon') && p.startsWith(l.to.split('/').slice(0, 3).join('/') + '/')))?.area ?? null;
  const [open, setOpen] = useState<Key | null>(() => areaOf(path) ?? 'sales');
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the address only
  useEffect(() => { const a = areaOf(path); if (a) setOpen(a); }, [path]);
  const link = (k: Key, to: string | undefined, icon?: IconName, sub = false) => {
    const on = !!to && (to === '/bx' ? path === '/bx' || path === '/bx/' : path.startsWith(to));
    return (
      <a key={k} href={to ?? '#'} className={`bx-nav-link${on ? ' on' : ''}${sub ? ' sub' : ''}${to ? '' : ' soon'}`} aria-current={on ? 'page' : undefined} title={folded ? t(k) : undefined}
        onClick={(e) => { e.preventDefault(); if (to) { go(to); onPick(); } }}>
        {icon ? <Icon name={icon} /> : null}<span>{t(k)}</span>
      </a>
    );
  };
  return (
    <nav className={`bx-nav${folded ? ' folded' : ''}`} aria-label={t('menu')}>
      <button type="button" className="bx-nav-fold" onClick={onFold} aria-label={folded ? t('expand') : t('collapse')} title={folded ? t('expand') : t('collapse')}>
        <Icon name={folded === ar ? 'chevStart' : 'chevEnd'} size={16} />
      </button>
      {link('home', '/bx', 'home')}
      {shown('/bx/soon/recent') ? link('recent', '/bx/soon/recent', 'clock') : null}
      {shown('/bx/soon/pinned') ? link('pinned', '/bx/soon/pinned', 'pin') : null}
      <div className="bx-nav-rule" />
      {NAV.map((g) => ({ ...g, links: g.links.filter((l) => shown(l.to)) })).filter((g) => (g.to ? shown(g.to) : g.links.length > 0)).map((g) => (
        <div key={g.area} className="bx-nav-group">
          <button type="button" className="bx-nav-link bx-nav-area" aria-expanded={open === g.area} title={folded ? t(g.area) : undefined} onClick={() => (g.to ? (go(g.to), onPick()) : folded ? (onFold(), setOpen(g.area)) : setOpen(open === g.area ? null : g.area))}>
            <Icon name={g.icon} /><span>{t(g.area)}</span>{g.links.length && !folded ? <Icon name="chevDown" size={14} className={open === g.area ? 'bx-rot' : undefined} /> : null}
          </button>
          {!folded && open === g.area ? g.links.map((l) => link(l.k, l.to, undefined, true)) : null}
        </div>
      ))}
      <div className="bx-nav-end">{SAMPLE ? null : link('allPages', '/bx/all', 'grid')}{shown('/bx/settings') ? link('settings', '/bx/settings', 'gear') : null}</div>
    </nav>
  );
}

/** On real data the app bar shows the signed-in person and offers switching company and signing out (from App.tsx). */
export type Exits = { onSignOut?: () => void; onSwitchOrg?: () => void };
function AppBar({ onMenu, exits }: { onMenu: () => void; exits: Exits }) {
  const sess = useContext(SessionContext)?.session;
  const [menu, setMenu] = useState(false);
  const who = sess ? sess.name || sess.email : 'Layla Hassan';
  const ini = who.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((x) => x.charAt(0).toUpperCase()).join('');
  const { t, ar } = useT();
  const { setPersonalLang } = useI18n();
  const { dark, toggle } = useTheme();
  const company = useCompanyName();
  return (
    <header className="bx-bar">
      <button type="button" className="bx-icon-btn bx-only-phone" onClick={onMenu} aria-label={t('menu')}><Icon name="menu" /></button>
      <span className="bx-brand"><span className="bx-brand-mark" aria-hidden="true">B</span><span className="bx-brand-name">{t('appName')}</span></span>
      <span className="bx-company">{company || t('sampleCompany')}{SAMPLE ? <small>{t('sample')}</small> : null}</span>
      <label className="bx-search">
        <Icon name="search" size={16} />
        <input type="search" placeholder={t('search')} aria-label={t('search')} />
        <kbd>Ctrl K</kbd>
      </label>
      <span className="bx-bar-end">
        <button type="button" className="bx-icon-btn" onClick={() => setPersonalLang(ar ? 'en' : 'ar')} aria-label={ar ? 'English' : 'العربية'} title={ar ? 'English' : 'العربية'}><Icon name="globe" /></button>
        <button type="button" className="bx-icon-btn" onClick={toggle} aria-label={t('lightDark')} title={t('lightDark')} aria-pressed={dark}><Icon name="moon" /></button>
        <button type="button" className="bx-icon-btn bx-has-dot" aria-label={t('alerts')} title={t('alerts')}><Icon name="bell" /></button>
        {exits.onSignOut ? (
          <span className="bx-me">
            <button type="button" className="bx-avatar bx-avatar-btn" title={who} aria-expanded={menu} onClick={() => setMenu(!menu)}>{ini}</button>
            {menu ? (
              <span className="bx-me-menu" role="menu">
                <span className="bx-me-who">{who}</span>
                {exits.onSwitchOrg ? <button type="button" role="menuitem" onClick={exits.onSwitchOrg}>{t('switchCompany')}</button> : null}
                <button type="button" role="menuitem" onClick={exits.onSignOut}>{t('signOut')}</button>
              </span>
            ) : null}
          </span>
        ) : <span className="bx-avatar" title={who}>{ini}</span>}
      </span>
    </header>
  );
}

/** Replaces the address with another one and lets the router draw it (no extra history step). */
function GoTo({ to }: { to: string }) {
  useEffect(() => { window.history.replaceState(window.history.state, '', to); window.dispatchEvent(new Event('erp:navigate')); }, [to]);
  return null;
}

export function BxApp(exits: Exits = {}) {
  const [path, go] = useAddress();
  const { t } = useT();
  const [folded, setFolded] = useState(() => localStorage.getItem('bx.nav.folded') === '1');
  const [drawer, setDrawer] = useState(false);
  const fold = () => { const v = !folded; setFolded(v); localStorage.setItem('bx.nav.folded', v ? '1' : '0'); };
  // Built: Home, the sales orders list, a sales order (and a new one). Every other menu target opens a plain "coming next" page.
  const doc = /^\/bx\/sales\/orders\/([^/]+)\/?$/.exec(path)?.[1];
  const soon = /^\/bx\/soon\/([a-zA-Z]+)\/?$/.exec(path)?.[1];
  let page: ReactNode;
  if (doc) page = <SalesOrder key={doc} id={doc} go={go} />;
  else if (/^\/bx\/sales\/orders\/?$/.test(path)) page = <SalesOrders go={go} />;
  // On real data a "coming next" address is never shown: it opens its real page at once (the address is replaced, so Back works).
  else if (soon && !SAMPLE && SOON_OLD[soon]) page = <GoTo to={SOON_OLD[soon] as string} />;
  else if (soon && soon in W) page = <ComingNext page={soon as Key} go={go} />;
  else if (path === '/bx' || path === '/bx/') page = <RoleCentre go={go} />;
  else if (path === '/bx/all' || path === '/bx/all/') page = <AllPages go={go} title={t('allPages')} lead={t('allPagesLead')} />;
  // On real data, any other address of the app opens its page inside the new frame (the old screen until a new one is built).
  else if (!SAMPLE && !path.startsWith('/bx')) page = <OldPage path={path} go={go} />;
  else {
    // An area page, or a plain "coming next" page for an address that is not built yet (never Home, never a dead page).
    const seg = path.split('/').filter(Boolean).slice(1).reverse().find((x) => x in W);
    // On real data never "coming next": an address with no page here says plainly that it cannot be opened (bx/OldPage.tsx).
    page = areaPage(path, go) ?? (SAMPLE ? <ComingNext page={(seg ?? 'appName') as Key} go={go} /> : <OldPage path={path} go={go} />);
  }
  // A screen's new version (bx/alt), when one is chosen in the Lab or picked; else the page above, unchanged.
  const scr = screenOfPath(path);
  if (scr) page = <AltGate key={`${scr.screen}:${scr.id ?? ''}`} screen={scr.screen} id={scr.id} go={go}>{page}</AltGate>;
  return (
    <div className={`bx${folded ? ' bx-folded' : ''}${drawer ? ' bx-drawer' : ''}`}>
      <AppBar onMenu={() => setDrawer(!drawer)} exits={exits} />
      <div className="bx-body">
        <Nav path={path} go={go} folded={folded && !drawer} onFold={drawer ? () => setDrawer(false) : fold} onPick={() => setDrawer(false)} />
        {drawer ? <button type="button" className="bx-scrim" aria-label="×" onClick={() => setDrawer(false)} /> : null}
        <main className="bx-main" data-part="bx.page">{page}</main>
      </div>
    </div>
  );
}
