import { useContext, useEffect, useState } from 'react';
import { useI18n } from '../../lib/i18n';
import { APPS, resolveRoute, visibleApps } from '../../modules/registry';
import { SessionContext } from '../../session';
import { useW } from '../alt/kit';
import { SAMPLE } from '../data';
import { Icon } from '../icons';
import type { Go } from '../Shell';
import { W } from '../words';

// Pages of the new UI on real data (bellvox-app) that need no new API: Recent and Pinned (kept in this browser), Quotes (no quotes in
// the backend yet: a plain page that offers a sales order) and Settings (the real values of the session, each group linking to the
// settings page that changes it; those open inside the new frame). Front end only; nothing here writes to the server.

const PW = {
  recentTitle: ['Recent', 'الأخيرة'],
  recentLead: ['The pages you opened last, newest first. Kept on this computer, in this browser only.', 'آخر الصفحات التي فتحتها، الأحدث أولًا. محفوظة على هذا الجهاز، في هذا المتصفح فقط.'],
  recentNone: ['Nothing yet. Pages you open appear here.', 'لا شيء بعد. الصفحات التي تفتحها تظهر هنا.'],
  pinnedTitle: ['Pinned', 'المثبتة'],
  pinnedLead: ['Pages you pinned, to open them in one click. Kept on this computer, in this browser only.', 'الصفحات التي ثبّتها لتفتحها بنقرة واحدة. محفوظة على هذا الجهاز، في هذا المتصفح فقط.'],
  pinnedNone: ['Nothing pinned yet. Pin a page from Recent with the pin button.', 'لم تثبّت شيئًا بعد. ثبّت صفحة من "الأخيرة" بزر التثبيت.'],
  pin: ['Pin', 'تثبيت'],
  unpin: ['Unpin', 'إلغاء التثبيت'],
  pinThis: ['Pin {page}', 'ثبّت {page}'],
  unpinThis: ['Unpin {page}', 'ألغِ تثبيت {page}'],
  clear: ['Clear the list', 'امسح القائمة'],
  page: ['Page', 'الصفحة'],
  opened: ['Opened', 'فُتحت'],
  quotesTitle: ['Quotes are coming', 'عروض الأسعار قادمة'],
  quotesBody: ['Quotes are not in the system yet. For now, make a sales order: it can be changed or cancelled until it is shipped.', 'عروض الأسعار ليست في النظام بعد. حاليًا، أنشئ أمر بيع: يمكن تعديله أو إلغاؤه حتى يُشحن.'],
  newOrder: ['New sales order', 'أمر بيع جديد'],
  seeOrders: ['See sales orders', 'اعرض أوامر البيع'],
  setTitle: ['Settings', 'الإعدادات'],
  setLead: ['Your company as the system has it now. Each group opens the page that changes it.', 'شركتك كما هي في النظام الآن. كل مجموعة تفتح الصفحة التي تغيّرها.'],
  company: ['Company', 'الشركة'],
  currency: ['Currency', 'العملة'],
  timezone: ['Time zone', 'المنطقة الزمنية'],
  dateFormat: ['Date format', 'صيغة التاريخ'],
  language: ['Company language', 'لغة الشركة'],
  myLanguage: ['My language', 'لغتي'],
  companyDefault: ['Company default', 'افتراضي الشركة'],
  role: ['My role', 'دوري'],
  appsOn: ['Apps switched on', 'التطبيقات المفعّلة'],
  approvals: ['Approvals', 'الاعتمادات'],
  ownSelf: ['Owners may approve their own requests', 'يمكن للمالكين اعتماد طلباتهم'],
  blind: ['Blind stock counts', 'جرد أعمى'],
  on: ['On', 'مفعّل'],
  off: ['Off', 'متوقف'],
  open: ['Open', 'افتح'],
  otherSettings: ['All settings pages', 'كل صفحات الإعدادات'],
  noSession: ['Sign in to see your settings.', 'سجّل الدخول لرؤية إعداداتك.'],
  owner: ['Owner', 'مالك'],
  admin: ['Admin', 'مدير'],
  member: ['Member', 'عضو'],
  viewer: ['Viewer', 'مشاهد'],
  english: ['English', 'الإنجليزية'],
  arabic: ['Arabic', 'العربية'],
} as const satisfies Record<string, readonly [string, string]>;

// ---------------------------------------------------------------- Recent and Pinned: kept in this browser (localStorage)

type Visit = { path: string; title: string; at: number };
const RECENT_KEY = 'bx.live.recent';
const PINNED_KEY = 'bx.live.pinned';
const MAX_RECENT = 30;
const read = (k: string): Visit[] => {
  try {
    const v = JSON.parse(localStorage.getItem(k) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is Visit => !!x && typeof (x as Visit).path === 'string').map((x) => ({ path: x.path, title: String(x.title ?? ''), at: Number(x.at) || 0 })) : [];
  } catch { return []; }
};
const write = (k: string, v: Visit[]) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is off: the list lasts until the page closes */ } };
const subs = new Set<() => void>();
const tell = () => { for (const f of subs) f(); };

/** Pages not worth remembering: Recent and Pinned themselves, and the sign-in pages. */
const skip = (p: string) => p.startsWith('/bx/soon/recent') || p.startsWith('/bx/soon/pinned') || p === '/login' || p.startsWith('/auth');
/** The page's own heading once it has drawn (a record shows its number or name); '' when there is none yet. */
const heading = () => (document.querySelector('main h1')?.textContent ?? '').trim().slice(0, 120);

function remember(path: string) {
  if (skip(path)) return;
  const list = read(RECENT_KEY).filter((x) => x.path !== path);
  write(RECENT_KEY, [{ path, title: '', at: Date.now() }, ...list].slice(0, MAX_RECENT));
  tell();
  // The heading appears when the page has its data: name the visit then (a few tries; stops when the person has moved on).
  for (const ms of [300, 1200, 3500]) {
    setTimeout(() => {
      if (window.location.pathname !== path) return;
      const h = heading();
      if (!h) return;
      const now = read(RECENT_KEY);
      const at = now.findIndex((x) => x.path === path);
      if (at < 0 || now[at]!.title === h) return;
      now[at] = { ...now[at]!, title: h };
      write(RECENT_KEY, now);
      tell();
    }, ms);
  }
}

// On real data only: note every page opened in this tab (the app's router fires 'erp:navigate'; back and forward fire 'popstate').
if (!SAMPLE && typeof window !== 'undefined') {
  const note = () => remember(window.location.pathname);
  window.addEventListener('erp:navigate', note);
  window.addEventListener('popstate', note);
  note();
}

function useStore(k: string): Visit[] {
  const [v, setV] = useState(() => read(k));
  useEffect(() => {
    const f = () => setV(read(k));
    subs.add(f);
    window.addEventListener('storage', f);
    return () => { subs.delete(f); window.removeEventListener('storage', f); };
  }, [k]);
  return v;
}
function togglePin(v: Visit) {
  const list = read(PINNED_KEY);
  write(PINNED_KEY, list.some((x) => x.path === v.path) ? list.filter((x) => x.path !== v.path) : [...list, { ...v, at: Date.now() }]);
  tell();
}

/** A name for a page: its saved heading, else the menu name of its address, else the address itself. */
function useNamer() {
  const sess = useContext(SessionContext)?.session;
  const { t, lang } = useI18n();
  const ar = lang === 'ar';
  const word = (k: keyof typeof W) => W[k][ar ? 1 : 0];
  const BX: [string, keyof typeof W][] = [
    ['/bx/sales/orders', 'salesOrders'], ['/bx/sales/invoices', 'invoices'], ['/bx/sales/customers', 'customers'], ['/bx/sales/collect', 'whoToCall'],
    ['/bx/buy/orders', 'purchaseOrders'], ['/bx/buy/bills', 'bills'], ['/bx/buy/suppliers', 'suppliers'], ['/bx/buy/topay', 'whoToPay'],
    ['/bx/stock/items', 'items'], ['/bx/stock/onhand', 'stockOnHand'], ['/bx/stock/requests', 'requests'], ['/bx/money/payments', 'payments'],
    ['/bx/money/bank', 'bank'], ['/bx/reports', 'reports'], ['/bx/settings', 'settings'], ['/bx/soon/quotes', 'quotes'], ['/bx/all', 'allPages'],
  ];
  const isHome = (p: string) => p === '/bx' || p === '/bx/';
  /** The part of the system a page belongs to, in words ("Bills", "Sales · Customers"); '' when unknown. Shown under the title
   *  instead of the raw address (tester #33, 3 Dec 2026). */
  const area = (path: string): string => {
    if (isHome(path)) return word('home');
    const hit = BX.find(([base]) => path === base || path.startsWith(`${base}/`));
    if (hit) return word(hit[1]);
    if (sess) {
      const r = resolveRoute(path, visibleApps(sess));
      if (r?.page) return `${t(r.app.name)} · ${t(r.page.label)}`;
    }
    return '';
  };
  // Home's heading is a greeting ("Good evening, …"), not a name: Home is always called Home.
  const name = (v: Visit): string => (isHome(v.path) ? word('home') : v.title || area(v.path) || v.path);
  return { name, area };
}

function VisitTable({ rows, go, pinned, when }: { rows: Visit[]; go: Go; pinned: Visit[]; when: boolean }) {
  const { t, ar } = useW(PW);
  const { name, area } = useNamer();
  const loc = ar ? 'ar-EG-u-nu-latn' : 'en-GB';
  return (
    <div className="bx-panel bx-tablewrap">
      <table className="bx-table">
        <thead><tr><th scope="col">{t('page')}</th>{when ? <th scope="col">{t('opened')}</th> : null}<th scope="col"><span className="bx-sr">{t('pin')}</span></th></tr></thead>
        <tbody>
          {rows.map((v) => {
            const isPinned = pinned.some((x) => x.path === v.path);
            const n = name(v);
            const where = area(v.path);
            return (
              <tr key={v.path}>
                <td><a href={v.path} onClick={(e) => { e.preventDefault(); go(v.path); }}>{n}</a>{where && where !== n ? <div className="bx-small bx-muted">{where}</div> : null}</td>
                {when ? <td className="bx-small">{v.at ? new Date(v.at).toLocaleString(loc, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'}</td> : null}
                <td>
                  <button type="button" className="bx-btn" aria-pressed={isPinned} aria-label={t(isPinned ? 'unpinThis' : 'pinThis', { page: n })} onClick={() => togglePin({ ...v, title: v.title || n })}>
                    <Icon name="pin" size={14} />{t(isPinned ? 'unpin' : 'pin')}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function RecentPage({ go }: { go: Go }) {
  const { t } = useW(PW);
  const rows = useStore(RECENT_KEY);
  const pinned = useStore(PINNED_KEY);
  return (
    <div className="bx-page">
      <h1 className="bx-h1"><Icon name="clock" size={20} /> {t('recentTitle')}</h1>
      <p className="bx-muted">{t('recentLead')}</p>
      {rows.length ? (
        <>
          <VisitTable rows={rows} go={go} pinned={pinned} when />
          <p><button type="button" className="bx-btn bx-btn-ghost" onClick={() => { write(RECENT_KEY, []); tell(); }}>{t('clear')}</button></p>
        </>
      ) : <p className="bx-note bx-note-info">{t('recentNone')}</p>}
    </div>
  );
}

export function PinnedPage({ go }: { go: Go }) {
  const { t } = useW(PW);
  const pinned = useStore(PINNED_KEY);
  return (
    <div className="bx-page">
      <h1 className="bx-h1"><Icon name="pin" size={20} /> {t('pinnedTitle')}</h1>
      <p className="bx-muted">{t('pinnedLead')}</p>
      {pinned.length ? <VisitTable rows={pinned} go={go} pinned={pinned} when={false} /> : (
        <p className="bx-note bx-note-info">{t('pinnedNone')} <button type="button" className="bx-link" onClick={() => go('/bx/soon/recent')}>{t('recentTitle')}</button></p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Quotes: not in the backend yet

export function QuotesPage({ go }: { go: Go }) {
  const { t } = useW(PW);
  return (
    <div className="bx-page">
      <div className="bx-soon">
        <span className="bx-soon-ic"><Icon name="file" size={28} /></span>
        <h1 className="bx-h1">{t('quotesTitle')}</h1>
        <p className="bx-lead">{t('quotesBody')}</p>
        <p className="bx-soon-acts">
          <button type="button" className="bx-btn bx-btn-primary" onClick={() => go('/bx/sales/orders/new')}><Icon name="plus" size={16} />{t('newOrder')}</button>
          <button type="button" className="bx-btn" onClick={() => go('/bx/sales/orders')}>{t('seeOrders')}</button>
        </p>
      </div>
    </div>
  );
}

/** The live version of a "coming next" address, or null when it has none (the plain "coming next" page shows then). */
export function liveSoonPage(page: string, go: Go) {
  if (SAMPLE) return null;
  if (page === 'recent') return <RecentPage go={go} />;
  if (page === 'pinned') return <PinnedPage go={go} />;
  if (page === 'quotes') return <QuotesPage go={go} />;
  return null;
}

// ---------------------------------------------------------------- Settings: the real values, each group to the page that changes it

/** What each settings page holds, shown as the real values the session gives. Pages this person may not open are left out. */
export function LiveSettings({ go }: { go: Go }) {
  const { t, ar } = useW(PW);
  const tr = useI18n().t;
  const sess = useContext(SessionContext)?.session;
  if (!sess) return <div className="bx-page"><h1 className="bx-h1">{t('setTitle')}</h1><p className="bx-muted">{t('noSession')}</p></div>;
  const org = sess.org;
  const settings = visibleApps(sess).find((a) => a.basePath === '/settings');
  const can = (path: string) => !!settings?.pages.some((p) => p.path === path);
  const appName = (m: string) => { const a = APPS.find((x) => x.module === m); return a ? tr(a.name) : m; };
  const lang = (l: string | null | undefined) => (l === 'ar' ? t('arabic') : l === 'en' ? t('english') : t('companyDefault'));
  const role = sess.role ? t(sess.role) : '—';
  const onOff = (v: boolean | undefined) => (v ? t('on') : t('off'));
  const all: { to: string; title: string; facts: [string, string][] }[] = [
    { to: '/settings', title: tr('General'), facts: [
      [t('company'), org?.name ?? '—'], [t('currency'), org?.defaultCurrency ?? '—'], [t('timezone'), org?.timezone ?? '—'],
      [t('dateFormat'), org?.dateFormat ?? '—'], [t('language'), lang(org?.language)],
    ] },
    { to: '/settings/apps', title: tr('Apps'), facts: [[t('appsOn'), sess.modules.length ? sess.modules.map(appName).join(ar ? '، ' : ', ') : '—']] },
    { to: '/settings', title: t('approvals'), facts: [[t('ownSelf'), onOff(org?.ownerSelfApproval)], [t('blind'), onOff(org?.blindCounts)]] },
    { to: '/settings/users', title: tr('Users'), facts: [[t('role'), role]] },
    { to: '/settings/me', title: tr('My settings'), facts: [[t('myLanguage'), lang(sess.userLanguage)]] },
  ];
  const groups = all.filter((g) => can(g.to === '/settings' ? '' : g.to.slice('/settings'.length)));
  const shown = new Set(groups.map((g) => g.to));
  const more = (settings?.pages ?? []).filter((p) => p.nav !== false && !p.path.includes(':') && !shown.has(`/settings${p.path}`) && p.path !== '/all');
  return (
    <div className="bx-page bx-wide">
      <h1 className="bx-h1"><Icon name="gear" size={20} /> {t('setTitle')}</h1>
      <p className="bx-muted">{t('setLead')}</p>
      <div className="bx-allpages">
        {groups.map((g) => (
          <section key={`${g.to}-${g.title}`} className="bx-panel bx-pad">
            <h2 className="bx-h3">{g.title}</h2>
            <dl className="bx-small">{g.facts.map(([k, v]) => <div key={k}><dt className="bx-muted">{k}</dt><dd style={{ margin: 0 }}><b>{v}</b></dd></div>)}</dl>
            <p><button type="button" className="bx-btn" onClick={() => go(g.to)}>{t('open')}<Icon name={ar ? 'chevStart' : 'chevEnd'} size={14} /></button></p>
          </section>
        ))}
        {more.length ? (
          <section className="bx-panel bx-pad">
            <h2 className="bx-h3">{t('otherSettings')}</h2>
            <ul>{more.map((p) => { const to = `/settings${p.path}`; return <li key={to}><a href={to} onClick={(e) => { e.preventDefault(); go(to); }}>{tr(p.label)}</a></li>; })}</ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}
