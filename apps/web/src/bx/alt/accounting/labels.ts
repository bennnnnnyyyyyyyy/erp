import { LABELS_A2 } from './labelsA2';
import { LABELS_A2V } from './labelsA2V';
// The accounting section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows.
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxentries: [
    { value: 'D', label: 'D: Business Central-style general ledger entries (one row per line) with Find entries', ar: 'D: حركات دفتر الأستاذ على طريقة Business Central (صف لكل سطر) مع البحث عن الحركات' },
    { value: 'E', label: 'E: NetSuite-style approvals first, then the posted register by month with a memo per line', ar: 'E: على طريقة NetSuite: الموافقات أولاً، ثم سجل القيود المرحلة حسب الشهر مع بيان لكل سطر' },
    { value: 'F', label: 'F: Odoo-style journal cards (sales, purchases, bank...) that filter the list', ar: 'F: على طريقة Odoo: بطاقات اليوميات (مبيعات، مشتريات، بنك...) تصفي القائمة' },
  ],
  bxentry: [
    { value: 'D', label: 'D: Dynamics 365-style voucher with Find entries and Reverse (date and reason)', ar: 'D: سند على طريقة Dynamics 365 مع البحث عن الحركات والعكس (تاريخ وسبب)' },
    { value: 'E', label: 'E: NetSuite-style journal form with tabs: lines, effect on accounts, system notes', ar: 'E: نموذج قيد على طريقة NetSuite بتبويبات: السطور، الأثر على الحسابات، ملاحظات النظام' },
    { value: 'F', label: 'F: SAP Fiori-style display journal entry with key figures and T-accounts', ar: 'F: عرض القيد على طريقة SAP Fiori مع الأرقام الرئيسية وحسابات T' },
  ],
  bxaccounts: [
    { value: 'D', label: 'D: Business Central-style chart of accounts, indented, with heading totals', ar: 'D: دليل الحسابات على طريقة Business Central، متدرج، مع إجماليات العناوين' },
    { value: 'E', label: 'E: SAP Fiori-style trial balance with drill-down level by level', ar: 'E: ميزان المراجعة على طريقة SAP Fiori مع التفصيل مستوى بمستوى' },
    { value: 'F', label: 'F: Zoho Books / Xero-style accounts by type, as cards, with the accounting equation', ar: 'F: الحسابات حسب النوع على طريقة Zoho Books / Xero، كبطاقات، مع المعادلة المحاسبية' },
  ],
  bxaccount: [
    { value: 'D', label: 'D: Business Central-style account card with statistics and ledger entries', ar: 'D: بطاقة حساب على طريقة Business Central مع الإحصائيات وحركات الأستاذ' },
    { value: 'E', label: 'E: Account statement by month, ready to print (as in Miracle and Odoo general ledger)', ar: 'E: كشف حساب حسب الشهر جاهز للطباعة (كما في Miracle ودفتر أستاذ Odoo)' },
    { value: 'F', label: 'F: SAP Fiori-style balances month by month with a chart and lines on demand', ar: 'F: الأرصدة شهراً بشهر على طريقة SAP Fiori مع رسم بياني والسطور عند الطلب' },
  ],
  bxvat: [
    { value: 'D', label: 'D: Dynamics 365-style settlement periods with steps and the next action', ar: 'D: فترات التسوية على طريقة Dynamics 365 مع الخطوات والإجراء التالي' },
    { value: 'E', label: 'E: Zoho Books / QuickBooks-style next deadline first, then the year as a calendar', ar: 'E: على طريقة Zoho Books / QuickBooks: الموعد القادم أولاً، ثم العام كتقويم' },
    { value: 'F', label: 'F: Year register: months across, figures down, credit carried forward', ar: 'F: سجل العام: الشهور عرضاً والبنود طولاً مع ترحيل الرصيد الدائن' },
  ],
  bxvatmonth: [
    { value: 'D', label: 'D: Laid out like the Egyptian monthly VAT return (form 10), as Dynamics 365 Egypt prints it', ar: 'D: بترتيب الإقرار الشهري المصري (نموذج 10)، كما يطبعه Dynamics 365 لمصر' },
    { value: 'E', label: 'E: Dynamics 365 Egypt-style sales and purchase VAT books, checked against the ledger', ar: 'E: دفاتر ضريبة المبيعات والمشتريات على طريقة Dynamics 365 لمصر، مع مطابقتها بدفتر الأستاذ' },
    { value: 'F', label: 'F: Odoo-style tax closing checklist with the closing entry shown', ar: 'F: قائمة إقفال الضريبة على طريقة Odoo مع عرض قيد الإقفال' },
  ],
};

const ROUND2 = [LABELS_A2V, LABELS_A2];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
