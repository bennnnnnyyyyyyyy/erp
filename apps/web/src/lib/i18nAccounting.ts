// Arabic drafts for the accounting suite jobs (accounting plan, 2 Dec 2026): price-only credit notes and a discount on the whole
// invoice (sql/129); the supplier bill's own price (sql/130). Machine draft, native review needed (documentation/reviews/arabic-review-sheet.md). English text is the key.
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
  // Supplier bill form: the bill's own price (sql/130)
  'Price on the bill': 'السعر في الفاتورة',
  'Price on the bill for {item}': 'السعر في الفاتورة للصنف {item}',
  'A price is different from the order price. The difference goes into the stock cost for the goods still in stock, and to the cost of goods sold for the rest.':
    'يوجد سعر مختلف عن سعر أمر الشراء. يُضاف الفرق إلى تكلفة المخزون للبضاعة التي ما زالت في المخزن، والباقي إلى تكلفة البضاعة المباعة.',
  // Settings > Integrations > Exchange rates: Central Bank of Egypt rates (sql/132)
  Source: 'المصدر',
  'Central Bank of Egypt rates': 'أسعار البنك المركزي المصري',
  'The Central Bank does not let programs read its website, so its rate is typed here. A typed rate is used for that day and after, until the reference service has a newer day.':
    'لا يسمح البنك المركزي للبرامج بقراءة موقعه، لذلك يُكتب سعره هنا. يُستخدم السعر المكتوب في يومه وما بعده، إلى أن يكون لدى الخدمة المرجعية يوم أحدث.',
  'Rates from': 'مصدر الأسعار',
  'Central Bank rate used': 'سعر البنك المركزي المستخدم',
  'Central Bank of Egypt (typed here)': 'البنك المركزي المصري (يُكتب هنا)',
  'Reference service (daily, automatic)': 'الخدمة المرجعية (يومية وتلقائية)',
  'Middle of buy and sell': 'متوسط سعري الشراء والبيع',
  'Buy rate': 'سعر الشراء',
  'Sell rate': 'سعر البيع',
  'Central Bank of Egypt (typed)': 'البنك المركزي المصري (مكتوب يدويًا)',
  'Reference service (no Central Bank rate)': 'الخدمة المرجعية (لا يوجد سعر من البنك المركزي)',
  'Reference service': 'الخدمة المرجعية',
  'Buy (EGP)': 'الشراء (جنيه)',
  'Sell (EGP)': 'البيع (جنيه)',
  'Save rate': 'حفظ السعر',
  'Rate saved.': 'تم حفظ السعر.',
  'Type numbers with up to 6 decimals; the sell rate cannot be below the buy rate.':
    'اكتب أرقامًا بحد أقصى 6 خانات عشرية؛ ولا يمكن أن يكون سعر البيع أقل من سعر الشراء.',
  'Remove this typed rate?': 'هل تريد حذف هذا السعر المكتوب؟',
  'Rate removed.': 'تم حذف السعر.',
  'No Central Bank rates typed yet.': 'لم تُكتب أسعار من البنك المركزي بعد.',
};
