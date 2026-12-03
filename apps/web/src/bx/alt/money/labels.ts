import { LABELS_M2P } from './labelsM2P';
import { LABELS_M2B } from './labelsM2B';
// The money section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows.
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxpayments: [
    { value: 'D', label: 'D: Business Central-style payment journal, by day with the net so far', ar: 'D: يومية مدفوعات على طريقة Business Central، يومًا بيوم مع الصافي حتى الآن' },
    { value: 'E', label: 'E: Xero-style money in and money out side by side, with the net per week', ar: 'E: الوارد والصادر جنبًا إلى جنب على طريقة Xero، مع الصافي لكل أسبوع' },
    { value: 'F', label: 'F: NetSuite-style saved search, grouped by party, method, account or month', ar: 'F: بحث محفوظ على طريقة NetSuite، مجمّع حسب الطرف أو الطريقة أو الحساب أو الشهر' },
  ],
  bxpayment: [
    { value: 'D', label: 'D: NetSuite-style payment application: which invoices it pays, and what is left', ar: 'D: تخصيص الدفعة على طريقة NetSuite: أي الفواتير تسددها وما المتبقي' },
    { value: 'E', label: 'E: Business Central-style "find entries": every ledger line it made', ar: 'E: "البحث عن القيود" على طريقة Business Central: كل سطر في الدفاتر نتج عنها' },
    { value: 'F', label: 'F: Zoho Books-style receipt, with its timeline', ar: 'F: إيصال على طريقة Zoho Books، مع تسلسله الزمني' },
  ],
  bxbank: [
    { value: 'D', label: 'D: Xero-style account cards: books against the bank, items to match', ar: 'D: بطاقات حسابات على طريقة Xero: الدفاتر مقابل البنك وبنود للمطابقة' },
    { value: 'E', label: 'E: Dynamics 365-style bank workspace: count tiles, accounts grid, months', ar: 'E: مساحة عمل البنك على طريقة Dynamics 365: مربعات أعداد وجدول حسابات وأشهر' },
    { value: 'F', label: 'F: Business Central-style cash flow forecast: cash by day', ar: 'F: توقع التدفق النقدي على طريقة Business Central: النقدية يومًا بيوم' },
  ],
  bxbankacc: [
    { value: 'D', label: 'D: Dynamics 365-style matching worksheet (preview): books against the bank', ar: 'D: ورقة مطابقة على طريقة Dynamics 365 (معاينة): الدفاتر مقابل البنك' },
    { value: 'E', label: 'E: SAP Fiori-style account statement with the net so far', ar: 'E: كشف حساب على طريقة SAP Fiori مع الصافي حتى الآن' },
    { value: 'F', label: 'F: Zoho Books-style account overview: trend, who pays in, who is paid', ar: 'F: نظرة عامة على الحساب على طريقة Zoho Books: الاتجاه ومن يدفع ومن يُدفع له' },
  ],
};

/** Round 1 plus round 2 (2 Dec 2026: three more per screen; .temp/track-c/critique-money.md). */
const ROUND2 = [LABELS_M2P, LABELS_M2B];
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...ROUND2.flatMap((r) => Object.keys(r))])].map((k) => [k, [...(BASE[k] ?? []), ...ROUND2.flatMap((r) => r[k] ?? [])]]),
);
