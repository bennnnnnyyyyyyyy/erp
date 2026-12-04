import { type Context, Hono } from 'hono';
import { DEFAULT_HOME_TILES, homeTilesProblem, type HomeTile } from '@erp/shared';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { isMissingSchema } from '../../lib/errors';
import { ok } from '../../lib/response';
import { callRpc } from '../../lib/rpc';
import { requirePermission } from '../../middleware/tenant';

// Home page tiles (20 Nov meeting, Batch 1; sql/136). A company default (owners and admins) and each person's own layout. What a person
// sees: their own, else the company default, else the built-in default (DEFAULT_HOME_TILES). Read with the person's own sign-in: row
// level security shows them only the company default and their own row. Before sql/136 the reads fall back to the built-in default and
// the saves answer 503 not_set_up.
export const homeRoutes = new Hono<AppEnv>();

type Row = { user_id: string | null; tiles: HomeTile[]; updated_at: string };

homeRoutes.get('/', requirePermission('core.org.read'), async (c) => {
  const { data, error } = await userDb(c).from('core_home_layouts').select('user_id,tiles,updated_at').eq('org_id', c.var.tenant.orgId);
  if (error && !isMissingSchema(error)) throw error;
  const rows = (data ?? []) as Row[];
  const company = rows.find((r) => r.user_id === null) ?? null;
  const mine = rows.find((r) => r.user_id === c.var.user.id) ?? null;
  const source = mine ? 'mine' : company ? 'company' : 'built_in';
  return ok(c, {
    source,
    tiles: mine?.tiles ?? company?.tiles ?? DEFAULT_HOME_TILES,
    company: company?.tiles ?? null,
    mine: mine?.tiles ?? null,
    builtIn: DEFAULT_HOME_TILES,
  });
});

async function save(c: Context<AppEnv>, scope: 'company' | 'mine') {
  const body = await jsonBody(c);
  const problem = homeTilesProblem(body.tiles);
  if (problem) invalid(problem);
  const tiles = await callRpc<HomeTile[]>(userDb(c), 'core_save_home_layout', { p_scope: scope, p_tiles: body.tiles });
  return ok(c, { scope, tiles });
}
homeRoutes.put('/company', requirePermission('core.org.manage'), (c) => save(c, 'company'));
homeRoutes.put('/mine', requirePermission('core.org.read'), (c) => save(c, 'mine'));
homeRoutes.delete('/mine', requirePermission('core.org.read'), async (c) => {
  await callRpc(userDb(c), 'core_reset_my_home_layout', {});
  return ok(c, { reset: true });
});
