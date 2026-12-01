import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { subscribeChanges } from '../lib/liveChanges';
import { hasPermission } from '@erp/shared';
import { api } from '../lib/api';
import { readableMessage } from '../lib/auditText';
import { formatDateTime, formatDay } from '../lib/format';
import { Link, navigate } from '../lib/router';
import { useSession } from '../session';
import { LOW_STOCK_EVENT } from './LowStockPopup';
import { readyReportOr } from '../modules/reports/reportLinks';

import { tr, trf } from '../lib/i18n';
/** `reportId`: for a report alert, the saved report it watches (sent to owners and admins, who may read alert rules). */
export type AppNotification = { id: string; title: string; body: string; entityType: string | null; entityId: string | null; readAt: string | null; createdAt: string; reportId?: string | null };

/** The page each kind of alert rule opens. */
const ALERT_TARGET: Record<string, string> = {
  stock_below: '/inventory/restock',
  forecast_stockout: '/inventory/forecast',
  expiry_within: '/inventory/batches',
  receivable_overdue: '/finance/owed',
  profit_negative: '/finance/overview',
  report_value: '/reports', // sql/111: "alert me when" on a saved report
};

/** Where a notification leads when clicked. */
/** `access`: the person's modules and permissions, so a shortcut about a report opens it in Reports & Insights when they can. */
export function notificationTarget(n: Pick<AppNotification, 'entityType' | 'entityId' | 'reportId'>, access?: { modules: readonly string[]; permissions: readonly string[] }): string | null {
  if (n.entityType === 'stock_request' && n.entityId) return `/inventory/requests/${n.entityId}`;
  if (n.entityType === 'task' && n.entityId) return `/tasks/${n.entityId}`;
  // Shortcut audit 24 Nov: transfers, counts and adjustments notified people but opened nothing (sql/033, 042, 012).
  if (n.entityType === 'stock_transfer' && n.entityId) return `/inventory/transfers/${n.entityId}`;
  if (n.entityType === 'stock_count' && n.entityId) return `/inventory/counts/${n.entityId}`;
  if (n.entityType === 'stock_adjustment') return '/inventory/adjustments';
  // A scheduled report and, since sql/112, a report alert carry the report itself, so members open it too.
  if (n.entityType === 'report' && n.entityId) return `/reports/${n.entityId}`;
  // Report alerts queued before sql/112 carry the alert rule; the API looks up its report (owners and admins only).
  if (n.entityType === 'alert:report_value' && n.reportId) return `/reports/${n.reportId}`;
  // Ben, 24 Nov: money overdue opens the ready-made "Money owed by age" (when Reports & Insights is on for this person).
  if (n.entityType === 'alert:receivable_overdue' && access) return readyReportOr(access, 'receivables_ageing', '/finance/owed');
  // Alerts (sql/104 gives them "alert:<rule kind>"; UX audit 20 Nov: they opened nothing).
  if (n.entityType?.startsWith('alert:')) return ALERT_TARGET[n.entityType.slice(6)] ?? '/alerts';
  return null;
}

// The bell in the top bar: unread count, the latest notifications, mark as read. Messages are delivered into this
// inbox by the delivery job; a notification can open the request or task, but it never approves or changes anything.
/** `canOpen`: whether this person can open a page (the Shell knows the apps). A link to a page they cannot open goes to the messages page instead: an alert can reach staff about a page only owners open (dead-ends audit, 25 Nov 2026). */
export function NotificationBell({ canOpen }: { canOpen?: (path: string) => boolean } = {}) {
  const session = useSession();
  const enabled = session.modules.includes('messaging') && hasPermission(session.permissions, 'messaging.notifications.read');
  const [data, setData] = useState<{ items: AppNotification[]; unread: number } | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  // A low stock alert that arrives while the person works opens the low stock pop-up (sql/106, phase 1a).
  const seen = useRef<Set<string> | null>(null);
  const load = useCallback(() => {
    api<{ items: AppNotification[]; unread: number }>('/v1/messaging/notifications')
      .then((d) => {
        const fresh = seen.current ? d.items.filter((n) => !seen.current!.has(n.id) && !n.readAt && n.entityType === 'alert:stock_below') : [];
        seen.current = new Set(d.items.map((n) => n.id));
        if (fresh.length) window.dispatchEvent(new CustomEvent(LOW_STOCK_EVENT));
        setData(d);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!enabled) return;
    load();
    const timer = setInterval(load, 15000);
    // Live updates: any change in the company (a request to approve, a reply) refreshes the bell at once (lib/liveChanges.ts).
    const stopLive = subscribeChanges('any', load);
    return () => {
      clearInterval(timer);
      stopLive();
    };
  }, [enabled, load]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!enabled) return null;

  async function openItem(n: AppNotification) {
    setOpen(false);
    if (!n.readAt) await api('/v1/messaging/notifications/read', { method: 'POST', body: JSON.stringify({ id: n.id }) }).catch(() => undefined);
    load();
    const to = notificationTarget(n, session);
    if (to) navigate(!canOpen || canOpen(to) ? to : '/messaging');
  }

  async function markAll() {
    await api('/v1/messaging/notifications/read', { method: 'POST', body: JSON.stringify({}) }).catch(() => undefined);
    load();
  }

  const unread = data?.unread ?? 0;
  return (
    <div className="bell" ref={ref}>
      <button ref={button} className="icon-btn bell-btn" aria-controls={open ? menuId : undefined} onClick={() => { setOpen((o) => !o); load(); }} aria-expanded={open} aria-label={trf('Notifications, {n} unread', { n: unread > 9 ? '9+' : unread })}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 8a6 6 0 1112 0c0 7 3 8 3 8H3s3-1 3-8" />
          <path d="M10.3 20a1.9 1.9 0 003.4 0" />
        </svg>
        {unread > 0 && <span className="bell-badge">{unread > 9 ? '9+' : unread}</span>}
      </button>
      {open && (
        <div className="menu bell-menu" id={menuId}>
          <div className="bell-head">
            <strong>{tr('Notifications')}</strong>
            <span className="spacer" />
            {unread > 0 && <button className="link-btn" onClick={markAll}>{tr('Mark all read')}</button>}
          </div>
          {(data?.items ?? []).length === 0 && <p className="muted small bell-empty">{tr('Nothing yet.')}</p>}
          <div className="bell-list">
            {(data?.items ?? []).slice(0, 8).map((n) => (
              <button key={n.id} className={n.readAt ? 'bell-item' : 'bell-item unread'} onClick={() => openItem(n)}>
                <span className="bell-title">{n.title}</span>
                {n.body && <MessageBody body={n.body} />}
                <span className="muted small">{formatDateTime(n.createdAt, session.org)}</span>
              </button>
            ))}
          </div>
          <Link to="/messaging" className="bell-all" onClick={() => setOpen(false)}>{tr('See all')}</Link>
        </div>
      )}
    </div>
  );
}

/** A notification's text: its first line, money and dates formatted, and "+ N more" for a list (lib/auditText.ts, UX audit 20 Nov). */
export function MessageBody({ body }: { body: string }) {
  const session = useSession();
  const { first, more } = readableMessage(body, (d) => formatDay(d, session.org));
  return (
    <span className="muted small">
      {first}
      {more > 0 ? <> {trf('+ {count} more', { count: more })}</> : null}
    </span>
  );
}
