import Docxtemplater from 'docxtemplater';
import PizZip from 'pizzip';

// Word templates (phase 1e, sql/122): check an uploaded .docx, fill it, and build the sample. docxtemplater (MIT) and pizzip (used
// under MIT) are pure JavaScript, so this runs in the Cloudflare Worker and on the on-prem server alike. Every value put in is escaped
// by docxtemplater (a customer called "A&B <Ltd>" can not break the file). A template is refused when it is not a Word file, is
// too large unpacked (a "zip bomb"), holds macros or embedded programs, or links to something outside the file.

export const MAX_TEMPLATE_BYTES = 2 * 1024 * 1024;
const MAX_UNPACKED = 40 * 1024 * 1024;
const MAX_ENTRIES = 2000;

export function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** The bytes as an ArrayBuffer of their own (a Response body). */
export const asArrayBuffer = (b: Uint8Array): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Fonts the converter has (free fonts, on-prem). Others are replaced; the upload says by what (Ben, Q3 = A).
const FONT_REPLACEMENTS: Record<string, string> = {
  arial: 'Liberation Sans',
  helvetica: 'Liberation Sans',
  'times new roman': 'Liberation Serif',
  'courier new': 'Liberation Mono',
  calibri: 'Carlito',
  cambria: 'Caladea',
  'simplified arabic': 'Noto Naskh Arabic',
  'traditional arabic': 'Amiri',
  'arabic typesetting': 'Amiri',
  tahoma: 'Noto Naskh Arabic',
  'segoe ui': 'Liberation Sans',
};
const FONTS_WE_HAVE = ['amiri', 'noto naskh arabic', 'liberation sans', 'liberation serif', 'liberation mono', 'carlito', 'caladea'];
// fonts Word lists for symbols and maths only, not for text
const IGNORED_FONTS = ['symbol', 'wingdings', 'cambria math'];

export type FontNote = { font: string; replacedBy: string };
export type DocxCheck = { ok: true; placeholders: string[]; fonts: FontNote[] } | { ok: false; problem: string };

function openZip(bytes: Uint8Array): PizZip | string {
  let zip: PizZip;
  try {
    zip = new PizZip(bytes);
  } catch {
    return 'The file is not a Word file (.docx).';
  }
  const names = Object.keys(zip.files);
  if (names.length > MAX_ENTRIES) return 'The Word file has too many parts.';
  let unpacked = 0;
  for (const n of names) {
    const size = (zip.files[n] as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    unpacked += size;
  }
  if (unpacked > MAX_UNPACKED) return 'The Word file is too large once unpacked.';
  if (!zip.file('word/document.xml')) return 'The file is not a Word file (.docx).';
  if (names.some((n) => /^word\/vbaProject\.bin$/i.test(n) || /\.(bin|exe|dll|js|vbs)$/i.test(n) || n.startsWith('word/activeX/')))
    return 'The Word file holds macros or embedded programs. Save it as a plain .docx without them.';
  for (const n of names.filter((x) => x.endsWith('.rels'))) {
    const xml = zip.file(n)?.asText() ?? '';
    for (const rel of xml.match(/<Relationship\b[^>]*>/g) ?? []) {
      if (/TargetMode="External"/.test(rel) && !/\/hyperlink"/.test(rel))
        return 'The Word file links to another file or address. Remove the link and upload it again.';
    }
  }
  return zip;
}

/** Checks an uploaded template and reads its placeholders and fonts. */
export function checkDocx(bytes: Uint8Array): DocxCheck {
  if (bytes.length === 0 || bytes.length > MAX_TEMPLATE_BYTES) return { ok: false, problem: 'The file is empty or larger than 2 MB.' };
  const zip = openZip(bytes);
  if (typeof zip === 'string') return { ok: false, problem: zip };
  // docxtemplater calls the parser once for every tag while it compiles the template: that is the list of placeholders (its own
  // inspect module needs lodash, which is not installed).
  const tags = new Set<string>();
  const parser = (tag: string) => {
    if (tag.trim()) tags.add(tag.trim());
    return { get: () => '' };
  };
  try {
    new Docxtemplater(zip, { parser, paragraphLoop: true, linebreaks: true });
  } catch (e) {
    const errs = (e as { properties?: { errors?: { properties?: { explanation?: string } }[] } }).properties?.errors ?? [];
    const first = errs[0]?.properties?.explanation ?? (e as Error).message;
    return { ok: false, problem: `A placeholder in the file is not written correctly: ${first}` };
  }
  const fonts: FontNote[] = [];
  const fontXml = zip.file('word/fontTable.xml')?.asText() ?? '';
  for (const m of fontXml.matchAll(/<w:font\b[^>]*w:name="([^"]+)"/g)) {
    const font = m[1] ?? '';
    const key = font.toLowerCase();
    if (!font || FONTS_WE_HAVE.includes(key) || IGNORED_FONTS.includes(key)) continue;
    fonts.push({ font, replacedBy: FONT_REPLACEMENTS[key] ?? 'Noto Naskh Arabic / Liberation Sans' });
  }
  return { ok: true, placeholders: [...tags].sort(), fonts };
}

/** Fills a template with the values. Throws when the template can not be filled. */
export function fillDocx(bytes: Uint8Array, values: Record<string, unknown>): Uint8Array {
  const zip = openZip(bytes);
  if (typeof zip === 'string') throw new Error(zip);
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true, nullGetter: () => '' });
  doc.render(values);
  return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}

// ---------------------------------------------------------------- the sample template (Ben, Q8 = A)

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const p = (text: string, opts: { bold?: boolean; size?: number; rtl?: boolean } = {}) =>
  `<w:p>${opts.rtl ? '<w:pPr><w:bidi/></w:pPr>' : ''}<w:r><w:rPr><w:rFonts w:ascii="Liberation Sans" w:hAnsi="Liberation Sans" w:cs="Noto Naskh Arabic"/>${opts.bold ? '<w:b/><w:bCs/>' : ''}${opts.size ? `<w:sz w:val="${opts.size}"/><w:szCs w:val="${opts.size}"/>` : ''}${opts.rtl ? '<w:rtl/>' : ''}</w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;
const cell = (text: string, bold = false) => `<w:tc><w:tcPr><w:tcW w:w="0" w:type="auto"/></w:tcPr>${p(text, { bold })}</w:tc>`;
const row = (cells: string[], bold = false) => `<w:tr>${cells.map((c) => cell(c, bold)).join('')}</w:tr>`;

/** A sample Word template with every placeholder, in English and Arabic labels. */
export function sampleDocx(): Uint8Array {
  const body = [
    p('{doc_title}', { bold: true, size: 32 }),
    p('{#is_draft}DRAFT / مسودة{/is_draft}', { bold: true }),
    p('{company_name} · {company_legal_name}'),
    p('Tax number / الرقم الضريبي: {company_tax_number} · Activity / النشاط: {company_activity_code}'),
    p('{company_address} · {branch_name} ({branch_code})'),
    p('{header_text}'),
    p(''),
    p('Number / الرقم: {invoice_number}   Date / التاريخ: {invoice_date}{#has_due_date}   Due / الاستحقاق: {due_date}{/has_due_date}'),
    p('Order / أمر البيع: {order_number}   Status / الحالة: {status}'),
    p('{#is_note}Corrects invoice / يصحح الفاتورة: {corrects_invoice} ({corrects_invoice_date}) · Reason / السبب: {reason}{/is_note}'),
    p(''),
    p('Customer / العميل: {customer_name} ({customer_code})', { bold: true }),
    p('{customer_contact} · {customer_phone} · Tax ID / الرقم الضريبي: {customer_tax_id}'),
    p('{customer_address}'),
    p(
      'City / المدينة: {customer_city} · Each part / كل جزء: {customer_street}, {customer_building}, {customer_region}, {customer_governorate}, {customer_country}',
    ),
    p(''),
    `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="5000" w:type="pct"/><w:tblBorders><w:top w:val="single" w:sz="4"/><w:bottom w:val="single" w:sz="4"/><w:insideH w:val="single" w:sz="4"/><w:insideV w:val="single" w:sz="4"/><w:left w:val="single" w:sz="4"/><w:right w:val="single" w:sz="4"/></w:tblBorders></w:tblPr>`,
    row(['#', 'Item / الصنف', 'Code / الكود', 'Qty / الكمية', 'Price / السعر', 'VAT / الضريبة', 'Total / الإجمالي'], true),
    row([
      '{#lines}{line_no}',
      '{item_name}',
      '{item_code} {item_eta_code}',
      '{qty} {unit}',
      '{unit_price}',
      '{vat_rate} · {line_vat}',
      '{line_net} → {line_total}{/lines}',
    ]),
    '</w:tbl>',
    p(''),
    p('Net / الصافي: {net} {currency}'),
    p('{#vat_registered}VAT / ضريبة القيمة المضافة: {vat} {currency}{/vat_registered}'),
    p('Total / الإجمالي: {total} {currency}', { bold: true }),
    p('{total_in_words}'),
    p(''),
    p('{payment_terms}'),
    p('{bank_details}'),
    p('{footer_text}'),
  ].join('');
  const zip = new PizZip();
  zip.file(
    '[Content_Types].xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  );
  zip.file(
    '_rels/.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  );
  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`,
  );
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array;
}
