// Words for the money and purchasing pages on real data (bx/live/money.ts): English and Arabic side by side; {x} marks a value.
export const LIVE_MONEY_WORDS = {
  loading: ['Loading…', 'جارٍ التحميل…'],
  failed: ['Some figures could not be read. They show as empty, not as sample figures.', 'تعذّرت قراءة بعض الأرقام. تظهر فارغة، وليست أرقامًا تجريبية.'],
  noPayments: ['No payments yet.', 'لا توجد مدفوعات بعد.'],
  noBills: ['No supplier bills yet.', 'لا توجد فواتير موردين بعد.'],
  realBills: ['Supplier bills from your books. What is left to pay comes from the open bills.', 'فواتير الموردين من دفاترك. المتبقي للدفع من الفواتير المفتوحة.'],
  realPayments: ['Payments from your books (the newest 300).', 'المدفوعات من دفاترك (أحدث 300).'],
  oweSource: ['"We owe" counts every open supplier bill and expense in your books: the same figure as Home and Who to pay.', '"المستحق علينا" يشمل كل فواتير الموردين والمصروفات المفتوحة في دفاترك: نفس الرقم في الرئيسية وفي "لمن ندفع".'],
  noLines: ['No payments through this account in the last 12 months.', 'لا مدفوعات عبر هذا الحساب في آخر 12 شهرًا.'],
} as const;
