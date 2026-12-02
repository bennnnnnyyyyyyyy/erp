import type { DocLanguage, DocPrintData } from './docPrint';
import { amountInWords } from './amountWords';
import { minorUnitsFor } from './money';

// Word templates for invoices and credit/debit notes (phase 1e; plan .temp/2026-11-30-word-templates-plan.md §2; Ben's answers 1 Dec
// 2026, sql/122). A company's .docx holds {placeholders}; the API fills them from the same print data as the built-in layouts. Names
// are English in every language. Amounts and dates come already formatted (company date format, Western or Arabic-Indic digits).
// {total_in_words}: the total in words in the template's language (amountWords.ts, 2 Dec 2026). Not yet: the company's own fields
// {cf.*} (custom fields are roadmap step 3a).

export type WordTemplate = {
  id: string;
  docType: 'invoice' | 'note';
  name: string;
  language: DocLanguage;
  fileSize: number;
  sha256: string;
  placeholders: string[];
  isDefault: boolean;
  createdAt: string;
};

/** GET /v1/core/templates: the company's templates, and whether this server can turn a filled template into a PDF (on-prem). */
export type WordTemplateList = { templates: WordTemplate[]; pdfAvailable: boolean };

/** The fields a template may use, outside the lines loop. */
export const WORD_FIELDS = [
  'doc_title',
  'invoice_number',
  'invoice_date',
  'due_date',
  'order_number',
  'corrects_invoice',
  'corrects_invoice_date',
  'reason',
  'currency',
  'net',
  'vat',
  'total',
  'total_in_words',
  'status',
  'customer_name',
  'customer_code',
  'customer_contact',
  'customer_phone',
  'customer_city',
  'customer_tax_id',
  'customer_address',
  'customer_street',
  'customer_building',
  'customer_region',
  'customer_governorate',
  'customer_country',
  'company_name',
  'company_legal_name',
  'company_tax_number',
  'company_activity_code',
  'company_address',
  'branch_name',
  'branch_code',
  'header_text',
  'footer_text',
  'bank_details',
  'payment_terms',
] as const;
/** The fields inside the {#lines}…{/lines} loop. */
export const WORD_LINE_FIELDS = [
  'line_no',
  'item_name',
  'item_code',
  'item_eta_code',
  'qty',
  'unit',
  'unit_price',
  'vat_rate',
  'line_net',
  'line_vat',
  'line_total',
] as const;
/** Loops and show/hide parts. */
export const WORD_SECTIONS = ['lines', 'is_draft', 'is_note', 'vat_registered', 'has_due_date'] as const;

const KNOWN = new Set<string>([...WORD_FIELDS, ...WORD_LINE_FIELDS, ...WORD_SECTIONS]);

/** The placeholder names a template uses that we do not fill (spelling mistakes, or the company's own fields that come later). */
export function unknownPlaceholders(names: readonly string[]): string[] {
  return [...new Set(names.filter((n) => !KNOWN.has(n)))].sort();
}

const TITLES: Record<'invoice' | 'credit' | 'debit', { ar: string; en: string }> = {
  invoice: { ar: 'فاتورة ضريبية', en: 'Tax invoice' },
  credit: { ar: 'إشعار دائن', en: 'Credit note' },
  debit: { ar: 'إشعار مدين', en: 'Debit note' },
};
const STATUS: Record<string, { ar: string; en: string }> = {
  draft: { ar: 'مسودة', en: 'Draft' },
  issued: { ar: 'صادرة', en: 'Issued' },
  void: { ar: 'ملغاة', en: 'Void' },
  discarded: { ar: 'مستبعدة', en: 'Discarded' },
  submitted: { ar: 'تم التقديم', en: 'Submitted' },
  approved: { ar: 'معتمد', en: 'Approved' },
  rejected: { ar: 'مرفوض', en: 'Rejected' },
  cancelled: { ar: 'ملغى', en: 'Cancelled' },
};

export type WordFormat = { language: DocLanguage; dateFormat: string; digits: 'latn' | 'arab' };

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const digitsOf = (s: string, f: WordFormat) => (f.digits === 'arab' ? s.replace(/\d/g, (d) => ARABIC_DIGITS[Number(d)] ?? d) : s);
const pick = (t: { ar: string; en: string }, f: WordFormat) =>
  f.language === 'ar' ? t.ar : f.language === 'en' ? t.en : `${t.ar} / ${t.en}`;

/** "2026-12-01" in the company's date format. */
export function wordDate(ymd: string | null | undefined, f: WordFormat): string {
  const m = ymd ? /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd) : null;
  if (!m) return '';
  const [, y, mo, d] = m;
  const s = f.dateFormat === 'MM/DD/YYYY' ? `${mo}/${d}/${y}` : f.dateFormat === 'YYYY-MM-DD' ? `${y}-${mo}-${d}` : `${d}/${mo}/${y}`;
  return digitsOf(s, f);
}

/** An amount in minor units as "1,234.50" (no currency code: the template has {currency}). */
export function wordAmount(minor: number, currency: string, f: WordFormat): string {
  const dp = minorUnitsFor(currency);
  const s = (minor / 10 ** dp).toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return digitsOf(s, f);
}

const wordQty = (n: number, f: WordFormat) => digitsOf(String(Math.round(n * 1000) / 1000), f);
const join = (parts: (string | null | undefined)[]) => parts.filter((p) => p && p.trim()).join(', ');

/** The values a template is filled with. Every value is text (docxtemplater escapes it); sections are booleans or the lines list. */
export function wordTemplateValues(d: DocPrintData, f: WordFormat): Record<string, unknown> {
  const doc = d.document;
  const cur = doc.currency;
  const cu = d.customer;
  const co = d.company;
  const br = co.branch;
  return {
    doc_title: pick(TITLES[doc.kind], f),
    invoice_number: doc.number ?? '',
    invoice_date: wordDate(doc.date, f),
    due_date: wordDate(doc.dueDate, f),
    order_number: doc.orderNumber ?? '',
    corrects_invoice: doc.invoiceNumber ?? '',
    corrects_invoice_date: wordDate(doc.invoiceDate ?? null, f),
    reason: doc.reason ?? '',
    currency: cur,
    net: wordAmount(doc.netMinor, cur, f),
    vat: wordAmount(doc.taxMinor, cur, f),
    total: wordAmount(doc.grossMinor, cur, f),
    total_in_words: amountInWords(doc.grossMinor, cur, f.language),
    status: STATUS[doc.status] ? pick(STATUS[doc.status] as { ar: string; en: string }, f) : doc.status,
    customer_name: cu?.name ?? '',
    customer_code: cu?.code ?? '',
    customer_contact: cu?.contact ?? '',
    customer_phone: cu?.phone ?? '',
    customer_city: cu?.city ?? '',
    customer_tax_id: cu?.taxId ?? '',
    customer_address: join([cu?.street, cu?.buildingNumber, cu?.regionCity, cu?.governate, cu?.country]),
    customer_street: cu?.street ?? '',
    customer_building: cu?.buildingNumber ?? '',
    customer_region: cu?.regionCity ?? '',
    customer_governorate: cu?.governate ?? '',
    customer_country: cu?.country ?? '',
    company_name: co.name,
    company_legal_name: co.legalName ?? '',
    company_tax_number: co.taxNumber ?? '',
    company_activity_code: co.activityCode ?? '',
    company_address: br ? join([br.street, br.buildingNumber, br.regionCity, br.governate, br.country]) : '',
    branch_name: br?.name ?? '',
    branch_code: br?.code ?? '',
    header_text: d.settings.headerText ?? '',
    footer_text: d.settings.footerText ?? '',
    bank_details: d.settings.bankDetails ?? '',
    payment_terms: d.settings.paymentTerms ?? '',
    is_draft: doc.type === 'draft',
    is_note: doc.type === 'note',
    vat_registered: co.vatRegistered,
    has_due_date: !!doc.dueDate,
    lines: d.lines.map((l, i) => ({
      line_no: digitsOf(String(i + 1), f),
      item_name: l.name,
      item_code: l.sku,
      item_eta_code: l.etaItemCode ?? '',
      qty: wordQty(l.qty, f),
      unit: l.unit ?? l.uom ?? '',
      unit_price: wordAmount(l.unitPriceMinor, cur, f),
      vat_rate: digitsOf(`${l.taxRate}%`, f),
      line_net: wordAmount(l.netMinor, cur, f),
      line_vat: wordAmount(l.taxMinor, cur, f),
      line_total: wordAmount(l.netMinor + l.taxMinor, cur, f),
    })),
  };
}
