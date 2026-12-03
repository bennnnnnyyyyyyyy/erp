// Arabic drafts for report 7, sales by salesperson (finance/SalesBySalesperson.tsx), the salesperson mark (core/settings/UsersSettings.tsx)
// and the order's salesperson (sales/SalesDemo.tsx), 4 Dec 2026. Machine drafts; Ben or Grant to review.
// The page name (Sales by salesperson) is in i18nNav.ts.
export const SALESPERSON_AR: Record<string, string> = {
  Salesperson: 'مندوب المبيعات',
  Salespeople: 'مندوبو المبيعات',
  'No salesperson': 'بدون مندوب',
  Region: 'المنطقة',
  'No region': 'بدون منطقة',
  Collected: 'المحصل',
  'Only an owner can change this.': 'لا يغيّر هذا إلا المالك.',
  '{email} is a salesperson': '{email} مندوب مبيعات',
  'Only owners and admins may change the salesperson of an order': 'لا يغيّر مندوب المبيعات في أمر البيع إلا المالكون والمديرون',
  'A new order counts for the person who made it, when they are marked as a salesperson. Sales by salesperson are in Finance.':
    'يُحسب أمر البيع الجديد لمن أنشأه، إذا كان معلَّمًا كمندوب مبيعات. تقرير المبيعات حسب المندوب في قسم المالية.',
  "Sales in the period (invoices without VAT, less credit notes, plus debit notes) and the money collected on them, by salesperson or by the customer's region. Mark salespeople in Settings → Users.":
    'مبيعات الفترة (الفواتير بدون ضريبة القيمة المضافة، ناقص إشعارات الدائن، زائد إشعارات المدين) والمبالغ المحصلة منها، حسب المندوب أو حسب منطقة العميل. حدِّد مندوبي المبيعات من الإعدادات ← المستخدمون.',
};
