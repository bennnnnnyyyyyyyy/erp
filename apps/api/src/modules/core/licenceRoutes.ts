import { Hono } from 'hono';
import { readLicenceFile, verifyLicence } from '@erp/shared';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { HttpError } from '../../lib/errors';
import { forgetLicenceState, readLicence } from '../../lib/licence';
import { ok } from '../../lib/response';
import { callRpc } from '../../lib/rpc';
import { requirePermission } from '../../middleware/tenant';

// Settings → Licence (documentation/plans/LICENCE_PLAN.md, sql/119). Any member sees the state (for the banners); owners and admins
// also see the limits and usage (the database decides). Owners upload a new licence file: its signature is checked here with our
// public key, then the database checks its fields, saves it and writes the audit log.
export const licenceRoutes = new Hono<AppEnv>();

licenceRoutes.get('/', requirePermission('core.org.read'), async (c) => ok(c, await readLicence(c)));

licenceRoutes.put('/', requirePermission('core.org.manage'), async (c) => {
  const file = (await jsonBody(c)).file;
  if (typeof file !== 'string' || !file.trim() || file.length > 30_000) invalid('Choose the licence file you received');
  const read = readLicenceFile(file);
  if (!read.ok) invalid(read.problem);
  const key = c.env.LICENCE_PUBLIC_KEY;
  if (!key)
    throw new HttpError(503, 'This server can not check licences yet: it needs the update that holds our licence key', 'not_set_up');
  if (!(await verifyLicence(read.licence, read.signature, key)))
    throw new HttpError(400, 'This licence file is not signed by us, or it was changed after signing', 'invalid_licence');
  await callRpc<unknown>(userDb(c), 'core_import_licence', { p_text: read.licence, p_signature: read.signature });
  forgetLicenceState();
  return ok(c, await readLicence(c));
});
