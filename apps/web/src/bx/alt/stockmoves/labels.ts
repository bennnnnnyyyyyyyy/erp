import { LABELS_S2C } from './labelsS2C';
import { LABELS_S2R } from './labelsS2R';
// The stockmoves section (stock requests, transfers, counts)'s new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows, e.g. "E: NetSuite-style saved search with a summary row".
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxrequests: [
    { value: 'E', label: 'E: SAP Fiori-style approval inbox with bulk decisions', ar: 'E: صندوق اعتماد على طريقة SAP Fiori مع قرارات جماعية' },
    { value: 'F', label: 'F: NetSuite-style saved search with a summary row', ar: 'F: بحث محفوظ على طريقة NetSuite مع سطر ملخص' },
    { value: 'G', label: 'G: Dynamics 365-style warehouse workspace with a pick list', ar: 'G: مساحة عمل مخزن على طريقة Dynamics 365 مع قائمة تجهيز' },
  ],
  bxrequest: [
    { value: 'D', label: 'D: SAP Fiori-style approval item with a decision card and steps', ar: 'D: بند اعتماد على طريقة SAP Fiori مع بطاقة قرار وخطوات' },
    { value: 'E', label: 'E: Business Central-style document with one workflow bar', ar: 'E: مستند على طريقة Business Central مع شريط اعتماد واحد' },
    { value: 'F', label: 'F: Odoo-style form with a status ribbon and a history log', ar: 'F: نموذج على طريقة Odoo مع شريط حالة وسجل' },
  ],
  bxtransfers: [
    { value: 'D', label: 'D: Dynamics 365-style transfer orders by step (approve, send, on the way, received)', ar: 'D: أوامر تحويل على طريقة Dynamics 365 حسب الخطوة (اعتماد، إرسال، في الطريق، استلام)' },
    { value: 'E', label: 'E: Odoo-style overview, one card per warehouse', ar: 'E: نظرة عامة على طريقة Odoo، بطاقة لكل مخزن' },
    { value: 'F', label: 'F: NetSuite-style in-transit and lead-time report', ar: 'F: تقرير ما في الطريق ومدد التنفيذ على طريقة NetSuite' },
  ],
  bxtransfer: [
    { value: 'D', label: 'D: Dynamics 365-style transfer order with send and receive steps', ar: 'D: أمر تحويل على طريقة Dynamics 365 مع خطوتي الإرسال والاستلام' },
    { value: 'E', label: 'E: Odoo-style two-step transfer, a pick sheet and a receipt sheet', ar: 'E: تحويل على خطوتين على طريقة Odoo، كشف تجهيز وكشف استلام' },
    { value: 'F', label: 'F: Zoho Inventory-style transfer with a printable delivery note', ar: 'F: تحويل على طريقة Zoho Inventory مع إذن تسليم للطباعة' },
  ],
  bxcounts: [
    { value: 'D', label: 'D: Odoo-style count sheet, counted against on hand, then send', ar: 'D: كشف جرد على طريقة Odoo، المعدود مقابل الرصيد، ثم الإرسال' },
    { value: 'E', label: 'E: Dynamics 365-style review of count differences', ar: 'E: مراجعة فروق الجرد على طريقة Dynamics 365' },
    { value: 'F', label: 'F: NetSuite-style count accuracy and items due for a count', ar: 'F: دقة الجرد والأصناف المستحقة للجرد على طريقة NetSuite' },
  ],
  bxcount: [
    { value: 'D', label: 'D: Dynamics 365-style counting line, books against shelf', ar: 'D: سطر جرد على طريقة Dynamics 365، الدفاتر مقابل الرف' },
    { value: 'E', label: 'E: SAP Fiori-style approval showing what approving changes', ar: 'E: اعتماد على طريقة SAP Fiori يوضح ما يغيّره الاعتماد' },
    { value: 'F', label: "F: Odoo-style count in the item's count history", ar: 'F: الجرد ضمن سجل جرد الصنف على طريقة Odoo' },
  ],
};

/** Round 1 plus round 2 (2 Dec 2026: three more per screen; .temp/track-c/critique-stock.md). */
const ROUND2 = [LABELS_S2R, LABELS_S2C];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
