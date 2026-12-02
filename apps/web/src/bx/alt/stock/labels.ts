import { LABELS_S2I } from './labelsS2I';
// The stock section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows, e.g. "E: NetSuite-style saved search with a summary row".
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxitems: [
    { value: 'E', label: 'E: NetSuite-style saved search: criteria, chosen columns, grouping and a summary row', ar: 'E: بحث محفوظ على طريقة NetSuite: شروط، أعمدة مختارة، تجميع وصف ملخص' },
    { value: 'F', label: 'F: Odoo-style replenishment: min / max rules and a quantity to order, by supplier', ar: 'F: إعادة التموين على طريقة Odoo: قواعد حد أدنى / أقصى وكمية للطلب، حسب المورد' },
    { value: 'G', label: 'G: SAP Fiori analytical list: key figures and small charts that filter the list', ar: 'G: قائمة تحليلية على طريقة SAP Fiori: أرقام رئيسية ورسوم صغيرة تُصفّي القائمة' },
  ],
  bxitem: [
    { value: 'D', label: 'D: Business Central item availability by event: free stock day by day', ar: 'D: توفر الصنف حسب الحدث على طريقة Business Central: المخزون الحر يومًا بيوم' },
    { value: 'E', label: 'E: NetSuite item record: main facts on top, subtabs, a reorder point per warehouse', ar: 'E: سجل الصنف على طريقة NetSuite: البيانات الرئيسية بالأعلى، تبويبات، نقطة إعادة طلب لكل مخزن' },
    { value: 'F', label: 'F: Odoo product form: smart buttons and a forecast of what covers each order', ar: 'F: نموذج المنتج على طريقة Odoo: أزرار ذكية وتوقع لما يغطي كل طلب' },
  ],
  bxonhand: [
    { value: 'E', label: 'E: Dynamics 365 on-hand list: show-by dimensions, filter pane, drill to movements', ar: 'E: قائمة الأرصدة على طريقة Dynamics 365: العرض حسب الأبعاد، لوحة تصفية، والنزول إلى الحركات' },
    { value: 'F', label: 'F: Shopify-style stock by warehouse: one at a time (a picker when there are many), not for sale / reserved / free, count in place', ar: 'F: المخزون حسب المخزن على طريقة Shopify: مخزن واحد في كل مرة (قائمة اختيار عند كثرة المخازن)، غير متاح / محجوز / حر، والجرد في مكانه' },
    { value: 'G', label: 'G: Odoo-style pivot: choose rows, columns and the number; click a cell for its movements', ar: 'G: جدول محوري على طريقة Odoo: اختر الصفوف والأعمدة والرقم؛ اضغط على خلية لترى حركاتها' },
  ],
};

/** Round 1 plus round 2 (2 Dec 2026: three more per screen; .temp/track-c/critique-stock.md). */
const ROUND2 = [LABELS_S2I];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
