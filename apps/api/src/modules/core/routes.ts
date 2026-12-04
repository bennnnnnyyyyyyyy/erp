import { Hono, type Context } from 'hono';
import type { LiveChanges, SessionInfo } from '@erp/shared';
import { isMissingSchema } from '../../lib/errors';
import { fiscalYearDates } from '../../lib/periodContext';
import type { AppEnv } from '../../env';
import { userDb } from '../../lib/db.user';
import { callRpc } from '../../lib/rpc';
import { ok } from '../../lib/response';
import { invalid, jsonBody } from '../../lib/body';
import { requirePermission } from '../../middleware/tenant';
import { pageRange } from '../../lib/paging';
import { branchRoutes } from './branchRoutes';
import { aiRoutes } from './aiRoutes';
import { attachmentRoutes } from './attachmentRoutes';
import { noteRoutes } from './noteRoutes';
import { scanRoutes } from './scanRoutes';
import { homeRoutes } from './homeRoutes';
import { fxRoutes, integrationRoutes } from './integrationRoutes';
import { memberRoutes } from './memberRoutes';
import { moduleRoutes } from './moduleRoutes';
import { orgRoutes } from './org';
import { reportLinkRoutes } from './reportLinkRoutes';
import { docSettingsRoutes } from './docSettingsRoutes';
import { templateRoutes } from './templateRoutes';
import { licenceRoutes } from './licenceRoutes';
import { readLicence } from '../../lib/licence';

export const coreRoutes = new Hono<AppEnv>();

coreRoutes.route('/org', orgRoutes);
coreRoutes.route('/licence', licenceRoutes);
coreRoutes.route('/members', memberRoutes);
coreRoutes.route('/modules', moduleRoutes);
coreRoutes.route('/branches', branchRoutes);
coreRoutes.route('/integrations', integrationRoutes);
coreRoutes.route('/attachments', attachmentRoutes);
coreRoutes.route('/notes', noteRoutes);
coreRoutes.route('/scan-sessions', scanRoutes);
coreRoutes.route('/home-layout', homeRoutes);
coreRoutes.route('/fx', fxRoutes);
coreRoutes.route('/report-links', reportLinkRoutes);
coreRoutes.route('/doc-settings', docSettingsRoutes);
coreRoutes.route('/templates', templateRoutes);
coreRoutes.route('/ai', aiRoutes);

// The person's own saved language (sql/038). A display preference, not essential: if it cannot be read (for example the migration is not
// applied yet) the session still loads and the person simply follows the company default.
async function savedLanguage(c: Context<AppEnv>): Promise<{ language: 'en' | 'ar' | null; asked: boolean }> {
  try {
    const { data, error } = await userDb(c).from('user_preferences').select('language').eq('user_id', c.var.user.id).maybeSingle();
    if (error || !data) return { language: null, asked: false };
    const l = (data as { language: string | null }).language;
    // A row means the person was asked, even when they chose the company default (language null).
    return { language: l === 'ar' || l === 'en' ? l : null, asked: true };
  } catch {
    return { language: null, asked: false };
  }
}

// The person's own display name, from the same database function every screen uses (core_org_people, sql/016 and 025), so a name
// changed in the database shows in the top bar at the next page load, without signing in again (the sign-in token's copy is stale
// until then). Not essential: on any error the session loads without it.
async function ownName(c: Context<AppEnv>): Promise<string | null> {
  try {
    const people = await callRpc<{ user_id: string; name: string }[]>(userDb(c), 'core_org_people', {});
    return people.find((p) => p.user_id === c.var.user.id)?.name ?? null;
  } catch {
    return null;
  }
}

// Whether the signed-in person may approve or reject their own requests (stock requests, notes, orders...): the same rule as the
// database helper core__sole_approver (sql/063, 065, 077). An owner when the company lets owners approve their own (D1c); an owner or
// admin when no other active owner or admin exists (D1). Only so screens hide buttons the database would refuse; the database still
// decides. Not essential: on any error it is false (the buttons hide, the database is unchanged).
async function mayApproveOwn(c: Context<AppEnv>): Promise<boolean> {
  const { role, ownerSelfApproval } = c.var.tenant;
  if (role !== 'owner' && role !== 'admin') return false;
  if (role === 'owner' && ownerSelfApproval) return true;
  try {
    const members = await callRpc<{ user_id: string; role: string; disabled_at: string | null }[]>(userDb(c), 'core_list_members', {});
    return !members.some((m) => m.user_id !== c.var.user.id && !m.disabled_at && (m.role === 'owner' || m.role === 'admin'));
  } catch {
    return false;
  }
}

// Live updates (sql/123): the newest change number of the caller's company and the kinds of record changed since `since`. Any
// member; the database answers for the signed-in company only and returns no row data. Before sql/123 it answers seq null, and the
// app then does not poll.
coreRoutes.get('/changes', requirePermission('core.org.read'), async (c) => {
  const raw = c.req.query('since');
  if (raw !== undefined && raw !== '' && !/^\d{1,15}$/.test(raw)) invalid('since is a change number');
  try {
    const got = await callRpc<{ seq: number; types: string[]; all: boolean }>(userDb(c), 'core_changes_since', {
      p_since: raw ? Number(raw) : null,
    });
    return ok<LiveChanges>(c, { seq: Number(got.seq), types: got.types ?? [], all: got.all === true });
  } catch (err) {
    if (isMissingSchema(err)) return ok<LiveChanges>(c, { seq: null, types: [], all: false });
    throw err;
  }
});

coreRoutes.get('/session', async (c) => {
  const { user, tenant } = c.var;
  // The licence state for the banners (on-premises servers; sql/119). Not essential: on any error the session loads without it.
  const licence = readLicence(c)
    .then((l) => ({ state: l.state, expires: l.expires, graceUntil: l.graceUntil }))
    .catch(() => undefined);
  const [saved, name, approveOwn, lic, fiscalYears] = await Promise.all([
    savedLanguage(c),
    ownName(c),
    mayApproveOwn(c),
    licence,
    fiscalYearDates(c),
  ]);
  const session: SessionInfo = {
    userId: user.id,
    email: user.email,
    name,
    org: {
      id: tenant.orgId,
      name: tenant.orgName,
      slug: tenant.orgSlug,
      defaultCurrency: tenant.defaultCurrency,
      timezone: tenant.timezone,
      dateFormat: tenant.dateFormat,
      language: tenant.language,
      showTutorial: tenant.showTutorial,
      showTour: tenant.showTour,
      blindCounts: tenant.blindCounts,
      ownerSelfApproval: tenant.ownerSelfApproval,
      workWeek: tenant.workWeek,
      phoneRegion: tenant.phoneRegion,
      weekStart: tenant.weekStart,
      fiscalYears,
    },
    role: tenant.role,
    permissions: tenant.permissions,
    mayApproveOwn: approveOwn,
    ...(lic ? { licence: lic } : {}),
    modules: tenant.modules,
    userLanguage: saved.language,
    userLanguageAsked: saved.asked,
  };
  return ok(c, session);
});

// Save (or clear, with null) the signed-in person's own language. Any signed-in member may do this for themselves only; the database
// function uses the caller's own identity, so there is no way to set another person's language.
coreRoutes.post('/me/language', async (c) => {
  const body = await jsonBody(c);
  const language = body.language;
  if (language !== null && language !== 'en' && language !== 'ar') invalid('Language must be en, ar or null');
  await callRpc<void>(userDb(c), 'core_set_my_language', { p_language: language });
  return ok(c, { language });
});

// Names only (no email, role or sign-in data), for any member, so every screen can show who did what.
coreRoutes.get('/people', async (c) => {
  const people = await callRpc<{ user_id: string; name: string }[]>(userDb(c), 'core_org_people', {});
  return ok(
    c,
    people.map((p) => ({ userId: p.user_id, name: p.name })),
  );
});

coreRoutes.get('/audit', requirePermission('core.audit.read'), async (c) => {
  const limit = Math.min(Number(c.req.query('limit') ?? 50) || 50, 200);
  // Optional: only the entries about one record (a detail page's History). Ignored unless it is a uuid.
  const entity = c.req.query('entity') ?? '';
  let q = userDb(c)
    .from('audit_log')
    .select('id, occurred_at, actor_user_id, action, entity_type, entity_id, summary')
    .eq('org_id', c.var.tenant.orgId);
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(entity)) q = q.eq('entity_id', entity);
  // `id` is the insertion order. Several entries from one database function share the same timestamp,
  // so ordering by time alone would shuffle them.
  // Older entries page by page (?offset=; input and speed audit: the log stopped at 200).
  const { data, error } = await q.order('id', { ascending: false }).range(...pageRange(c, limit));
  if (error) throw error;
  return ok(c, data);
});
