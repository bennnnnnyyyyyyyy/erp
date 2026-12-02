// Arabic drafts for the accounting suite jobs (accounting plan, 2 Dec 2026): price-only credit notes and a discount on the whole
// invoice (sql/129). Machine draft, native review needed (documentation/reviews/arabic-review-sheet.md). English text is the key.
export const ACCOUNTING_AR: Record<string, string> = {
  // Credit note form (sales invoice page)
  'Credit note (price only)': 'إشعار دائن (سعر فقط)',
  'What does the note credit?': 'على ماذا يكون الإشعار الدائن؟',
  'Goods returned or credited': 'بضاعة مرتجعة أو مخصومة',
  'Price only (a discount on some lines)': 'سعر فقط (خصم على بعض البنود)',
  'A discount on the whole invoice': 'خصم على الفاتورة كلها',
  'A price-only note lowers what the customer owes. It does not move stock and posts to Sales discounts.':
    'إشعار السعر فقط يخفّض المستحق على العميل. لا يحرّك المخزون ويُرحَّل إلى حساب الخصم المسموح به.',
  'An amount': 'مبلغ',
  'A percent': 'نسبة مئوية',
  'Discount amount': 'مبلغ الخصم',
  'Discount percent': 'نسبة الخصم',
  'The discount is spread over the invoice lines by their value; each line keeps its VAT rate. The amount is in the invoice prices.':
    'يُوزَّع الخصم على بنود الفاتورة حسب قيمتها، ويحتفظ كل بند بنسبة ضريبة القيمة المضافة الخاصة به. المبلغ بأسعار الفاتورة.',
  'The discount is more than the invoice.': 'الخصم أكبر من قيمة الفاتورة.',
  'Choose the quantity on each line and the amount taken off each unit.': 'اختر الكمية في كل بند والمبلغ المخصوم من كل وحدة.',
  'Amount off each unit': 'المخصوم من كل وحدة',
  'Type the amount taken off each unit.': 'اكتب المبلغ المخصوم من كل وحدة.',
};
