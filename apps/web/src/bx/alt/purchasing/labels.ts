import { LABELS_P2B } from './labelsP2B';
import { LABELS_P2O } from './labelsP2O';
import { LABELS_P2S } from './labelsP2S';
// The purchasing section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows.
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxpos: [
    { value: 'E', label: 'E: Odoo-style purchase dashboard, with receipt and billing status per order', ar: 'E: لوحة مشتريات على طريقة Odoo، مع حالة الاستلام والفوترة لكل أمر' },
    { value: 'F', label: 'F: Dynamics 365-style procurement lanes, from waiting for goods to paid', ar: 'F: مسارات مشتريات على طريقة Dynamics 365، من انتظار البضاعة حتى الدفع' },
    { value: 'G', label: "G: NetSuite-style grouped search with subtotals and bulk 'receive orders'", ar: 'G: بحث مُجمَّع على طريقة NetSuite بإجماليات فرعية واستلام جماعي للأوامر' },
  ],
  bxpo: [
    { value: 'E', label: 'E: Odoo-style order form with smart buttons, received and billed quantities, and a log', ar: 'E: نموذج أمر على طريقة Odoo بأزرار ذكية وكميات مستلمة ومفوترة وسجل' },
    { value: 'F', label: "F: Business Central-style receiving in place, with 'quantity to receive' and an item box", ar: 'F: استلام داخل الأمر على طريقة Business Central، بعمود "للاستلام الآن" ومربع الصنف' },
    { value: 'G', label: 'G: SAP Fiori-style object page with key figures and a document flow to payment', ar: 'G: صفحة كائن على طريقة SAP Fiori بأرقام رئيسية وتسلسل المستندات حتى الدفع' },
  ],
  bxbills: [
    { value: 'D', label: 'D: Dynamics 365-style payment proposal: pick bills by due date and a cash limit', ar: 'D: اقتراح دفع على طريقة Dynamics 365: اختيار الفواتير حسب الاستحقاق وحد المبلغ' },
    { value: 'E', label: 'E: Xero-style bills to pay, with a due calendar and groups by when they fall due', ar: 'E: فواتير للدفع على طريقة Xero، مع تقويم الاستحقاق وتجميع حسب الموعد' },
    { value: 'F', label: 'F: NetSuite-style payables aging: each supplier by how late, opening to its bills', ar: 'F: أعمار الدائنين على طريقة NetSuite: كل مورد حسب التأخير، وتفتح على فواتيره' },
  ],
  bxbill: [
    { value: 'D', label: 'D: Dynamics 365-style three-way match: order, receipt and bill per line, with checks', ar: 'D: مطابقة ثلاثية على طريقة Dynamics 365: الأمر والاستلام والفاتورة لكل سطر مع الفحوص' },
    { value: 'E', label: "E: Odoo-style bill beside the supplier's paper, each field checked against it", ar: 'E: الفاتورة بجانب ورقة المورد على طريقة Odoo، مع مراجعة كل حقل عليها' },
    { value: 'F', label: 'F: Xero-style bill: amount due first, plan the payment, see the entry it made', ar: 'F: فاتورة على طريقة Xero: المبلغ المستحق أولًا، تخطيط الدفع، والقيد الناتج' },
  ],
  bxsuppliers: [
    { value: 'E', label: 'E: SAP-style supplier evaluation: suppliers side by side, ranked by what matters', ar: 'E: تقييم الموردين على طريقة SAP: الموردون جنبًا إلى جنب، مرتبون حسب الأهم' },
    { value: 'F', label: 'F: Coupa-style spend view: where the buying money goes, by supplier or item', ar: 'F: عرض الإنفاق على طريقة Coupa: أين تذهب أموال المشتريات حسب المورد أو الصنف' },
    { value: 'G', label: 'G: Odoo-style contact cards grouped by city, with call and order buttons', ar: 'G: بطاقات جهات اتصال على طريقة Odoo مجمعة حسب المدينة، بأزرار اتصال وطلب' },
  ],
  bxsupplier: [
    { value: 'E', label: 'E: Business Central-style supplier ledger as a statement with a running balance', ar: 'E: دفتر المورد على طريقة Business Central ككشف حساب برصيد تراكمي' },
    { value: 'F', label: 'F: Odoo-style supplier price list with lead times and a quick draft order', ar: 'F: قائمة أسعار المورد على طريقة Odoo بمدد التوريد ومسودة أمر سريعة' },
    { value: 'G', label: 'G: SAP-style supplier scorecard: on time, full quantity and prices, delivery by delivery', ar: 'G: بطاقة تقييم المورد على طريقة SAP: الموعد والكمية والأسعار، توريدًا بتوريد' },
  ],
};

/** Round 1 plus round 2 (2 Dec 2026, night: three more from each of Ben's picks; .temp/track-c/critique-purchasing.md). */
const ROUND2 = [LABELS_P2O, LABELS_P2B, LABELS_P2S];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
