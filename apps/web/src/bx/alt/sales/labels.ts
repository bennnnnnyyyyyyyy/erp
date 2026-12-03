import { LABELS_S3 } from './labelsS3';
import { LABELS_C2 } from './labelsC2';
import { LABELS_I2 } from './labelsI2';
import { LABELS_O2 } from './labelsO2';
// The sales section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows, e.g. "E: NetSuite-style saved search with a summary row".
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxorders: [
    { value: 'D', label: 'D: Odoo-style board by stage, with the waiting columns wide', ar: 'D: لوحة حسب المرحلة على طريقة Odoo، والأعمدة المنتظرة عريضة' },
    { value: 'E', label: 'E: NetSuite-style saved search with a summary row and highlighting', ar: 'E: بحث محفوظ على طريقة NetSuite مع صف ملخص وتمييز' },
    { value: 'F', label: 'F: SAP Fiori analytical list with chart filters', ar: 'F: قائمة تحليلية على طريقة SAP Fiori مع تصفية بالرسوم' },
  ],
  bxorder: [
    { value: 'D', label: 'D: Odoo-style form with a status bar, smart buttons and notes', ar: 'D: نموذج على طريقة Odoo مع شريط الحالة وأزرار ذكية وملاحظات' },
    { value: 'E', label: 'E: SAP Fiori object page with a profit section', ar: 'E: صفحة كائن على طريقة SAP Fiori مع قسم للربح' },
    { value: 'F', label: 'F: Shopify-style shipping and payment cards', ar: 'F: بطاقات الشحن والدفع على طريقة Shopify' },
  ],
  bxcustomers: [
    { value: 'E', label: 'E: Odoo-style cards you can group by city or salesperson', ar: 'E: بطاقات على طريقة Odoo يمكن تجميعها حسب المدينة أو المندوب' },
    { value: 'F', label: 'F: Shopify-style customer segments', ar: 'F: شرائح العملاء على طريقة Shopify' },
    { value: 'G', label: 'G: SAP-style ABC ranking by sales', ar: 'G: ترتيب ABC حسب المبيعات على طريقة SAP' },
  ],
  bxcustomer: [
    { value: 'D', label: 'D: Xero-style money first: owed, late, chart and invoices', ar: 'D: المال أولًا على طريقة Xero: المستحق والمتأخر ورسم وفواتير' },
    { value: 'E', label: 'E: Dynamics 365 Sales-style timeline with notes', ar: 'E: مسار زمني على طريقة Dynamics 365 Sales مع ملاحظات' },
    { value: 'F', label: 'F: SAP Business One-style master data you can edit', ar: 'F: بيانات أساسية قابلة للتعديل على طريقة SAP Business One' },
  ],
  bxinvoices: [
    { value: 'E', label: 'E: QuickBooks-style money bar over the list', ar: 'E: شريط المال فوق القائمة على طريقة QuickBooks' },
    { value: 'F', label: 'F: Xero-style calendar of due dates', ar: 'F: تقويم تواريخ الاستحقاق على طريقة Xero' },
    { value: 'G', label: 'G: Odoo-style grouped by customer, with the e-invoice state', ar: 'G: مجمعة حسب العميل على طريقة Odoo مع حالة الفاتورة الإلكترونية' },
  ],
  bxinvoice: [
    { value: 'E', label: 'E: Stripe-style amount first with a timeline', ar: 'E: المبلغ أولًا مع مسار زمني على طريقة Stripe' },
    { value: 'F', label: 'F: Egyptian e-invoice (ETA) tax document', ar: 'F: مستند الفاتورة الإلكترونية المصرية (ETA)' },
    { value: 'G', label: 'G: Zoho Books-style payment beside the invoice, with the books entry', ar: 'G: الدفعة بجانب الفاتورة على طريقة Zoho Books مع القيد المحاسبي' },
  ],
};

/** Round 1 plus round 2 (from Ben's picks). */
const ROUND2 = [LABELS_O2, LABELS_C2, LABELS_I2, LABELS_S3];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
