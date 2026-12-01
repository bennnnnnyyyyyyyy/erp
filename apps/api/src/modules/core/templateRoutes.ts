import { type WordTemplate, type WordTemplateList, unknownPlaceholders } from '@erp/shared';
import { Hono } from 'hono';
import type { AppEnv } from '../../env';
import { invalid, jsonBody } from '../../lib/body';
import { userDb } from '../../lib/db.user';
import { HttpError, isMissingSchema } from '../../lib/errors';
import { ok } from '../../lib/response';
import { callRpc } from '../../lib/rpc';
import { asArrayBuffer, checkDocx, fromBase64, MAX_TEMPLATE_BYTES, sampleDocx } from '../../lib/wordDocs';
import { requirePermission } from '../../middleware/tenant';

// Word templates for invoices and notes (phase 1e, sql/122; Ben's answers 1 Dec 2026). Anyone who may read invoices lists the company's
// templates and downloads the sample; owners and admins (core.templates.manage) add, set the default and remove, through the audited
// database functions. The file itself is read only when filling (sales/printing.ts), never sent back here.

export const templateRoutes = new Hono<AppEnv>();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notSetUp = () => new HttpError(503, 'Word templates need a database update (sql/122).', 'not_set_up');
const idOf = (raw: string | undefined) => {
  if (!raw || !UUID_RE.test(raw)) invalid('Invalid id');
  return raw;
};
export const DOCX_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

type Row = {
  id: string;
  doc_type: 'invoice' | 'note';
  name: string;
  language: WordTemplate['language'];
  file_size: number;
  sha256: string;
  placeholders: string[];
  is_default: boolean;
  created_at: string;
};

templateRoutes.get('/', requirePermission('sales.invoices.read'), async (c) => {
  const { data, error } = await userDb(c)
    .from('core_doc_templates')
    .select('id, doc_type, name, language, file_size, sha256, placeholders, is_default, created_at')
    .eq('org_id', c.var.tenant.orgId)
    .is('deleted_at', null)
    .order('doc_type')
    .order('name');
  if (error) {
    if (isMissingSchema(error)) return ok<WordTemplateList>(c, { templates: [], pdfAvailable: false });
    throw error;
  }
  const templates = ((data ?? []) as Row[]).map((r) => ({
    id: r.id,
    docType: r.doc_type,
    name: r.name,
    language: r.language,
    fileSize: r.file_size,
    sha256: r.sha256,
    placeholders: r.placeholders ?? [],
    isDefault: r.is_default,
    createdAt: r.created_at,
  }));
  return ok<WordTemplateList>(c, { templates, pdfAvailable: !!c.env.GOTENBERG_URL });
});

// A Word file with every placeholder, to start from (Ben, Q8 = A).
templateRoutes.get('/sample', requirePermission('sales.invoices.read'), (c) =>
  c.body(asArrayBuffer(sampleDocx()), 200, {
    'Content-Type': DOCX_TYPE,
    'Content-Disposition': 'attachment; filename="invoice-template-sample.docx"',
  }),
);

// Upload: { docType, name, language, file (base64 .docx), default }. Checked here (a real Word file, no macros or outside links, known
// placeholders) and again in the database (size, zip, names). The answer names the fonts that will be replaced (Ben, Q3 = A).
templateRoutes.post('/', requirePermission('core.templates.manage'), async (c) => {
  const b = await jsonBody(c);
  const docType = b.docType;
  const language = b.language;
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (docType !== 'invoice' && docType !== 'note') invalid('Choose invoices or credit and debit notes');
  if (language !== 'ar' && language !== 'en' && language !== 'both') invalid('Choose the template language');
  if (!name || name.length > 100) invalid('Give the template a name (up to 100 characters)');
  if (typeof b.file !== 'string' || !/^[A-Za-z0-9+/]+=*$/.test(b.file) || b.file.length > Math.ceil((MAX_TEMPLATE_BYTES * 4) / 3) + 4)
    invalid('Choose a Word file (.docx) of up to 2 MB');
  const check = checkDocx(fromBase64(b.file));
  if (!check.ok) invalid(check.problem);
  const unknown = unknownPlaceholders(check.placeholders);
  if (unknown.length)
    invalid(
      `These placeholders are not known: ${unknown.slice(0, 10).join(', ')}. Check the spelling against the sample file. The company's own fields (cf.) come later.`,
    );
  try {
    const id = await callRpc<string>(userDb(c), 'core_add_doc_template', {
      p_doc_type: docType,
      p_name: name,
      p_language: language,
      p_file: b.file,
      p_placeholders: check.placeholders,
      p_default: b.default === true,
    });
    return ok(c, { id, fonts: check.fonts }, 201);
  } catch (err) {
    if (isMissingSchema(err)) throw notSetUp();
    throw err;
  }
});

templateRoutes.put('/:id', requirePermission('core.templates.manage'), async (c) => {
  const id = idOf(c.req.param('id'));
  const b = await jsonBody(c);
  const name = b.name === undefined ? null : typeof b.name === 'string' ? b.name.trim() : '';
  if (name !== null && (!name || name.length > 100)) invalid('Give the template a name (up to 100 characters)');
  if (b.default !== undefined && typeof b.default !== 'boolean') invalid('default must be true or false');
  try {
    await callRpc<void>(userDb(c), 'core_update_doc_template', { p_id: id, p_name: name, p_default: b.default ?? null });
    return ok(c, { id });
  } catch (err) {
    if (isMissingSchema(err)) throw notSetUp();
    throw err;
  }
});

templateRoutes.delete('/:id', requirePermission('core.templates.manage'), async (c) => {
  const id = idOf(c.req.param('id'));
  try {
    await callRpc<void>(userDb(c), 'core_remove_doc_template', { p_id: id });
    return ok(c, { id, removed: true });
  } catch (err) {
    if (isMissingSchema(err)) throw notSetUp();
    throw err;
  }
});
