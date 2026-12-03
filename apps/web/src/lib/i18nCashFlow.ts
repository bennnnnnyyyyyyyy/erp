// Arabic drafts for the cash flow statement and the statement of changes in equity (accounting/CashFlowEquity.tsx, 3 Dec 2026).
// Machine drafts in Egyptian accounting usage (EAS 4 قائمة التدفقات النقدية); Ben or Grant to review. Page names are in i18nNav.ts.
export const CASH_FLOW_AR: Record<string, string> = {
  'Where cash came from and where it went in a period (indirect method): the profit, then the change in each part of the balance sheet. More assets used cash; more liabilities or equity brought cash. Each account opens its entries.':
    'من أين جاءت النقدية وأين ذهبت خلال فترة (الطريقة غير المباشرة): الربح، ثم التغير في كل بند من بنود المركز المالي. زيادة الأصول تستخدم النقدية، وزيادة الالتزامات أو حقوق الملكية تجلب النقدية. كل حساب يفتح قيوده.',
  'Operating activities': 'الأنشطة التشغيلية',
  'Investing activities': 'الأنشطة الاستثمارية',
  'Financing activities': 'الأنشطة التمويلية',
  'Profit for the period': 'ربح الفترة',
  'Change in {line}': 'التغير في {line}',
  'Net cash from operating activities': 'صافي النقدية من الأنشطة التشغيلية',
  'Net cash from investing activities': 'صافي النقدية من الأنشطة الاستثمارية',
  'Net cash from financing activities': 'صافي النقدية من الأنشطة التمويلية',
  'Net change in cash': 'صافي التغير في النقدية',
  'Cash at the start of the period': 'النقدية في بداية الفترة',
  'Cash at the end of the period': 'النقدية في نهاية الفترة',
  'The cash at the end differs from the start plus the change by {amount}. The books do not balance on one of the two dates: check the trial balance.':
    'النقدية في النهاية تختلف عن البداية مضافًا إليها التغير بمقدار {amount}. الدفاتر غير متوازنة في أحد التاريخين: راجع ميزان المراجعة.',
  'Depreciation and other non-cash items show under the part of the balance sheet their account belongs to; there is no separate add-back yet.':
    'يظهر الإهلاك والبنود غير النقدية الأخرى تحت بند المركز المالي الذي ينتمي إليه حسابها؛ ولا توجد إضافة منفصلة لها بعد.',
  'How each part of equity moved in a period: the balance at the start, the profit for the period, other changes (capital paid in, drawings, reserves) and the balance at the end.':
    'كيف تحرك كل بند من بنود حقوق الملكية خلال فترة: الرصيد في البداية، وربح الفترة، والتغيرات الأخرى (رأس المال المدفوع، والمسحوبات، والاحتياطيات)، والرصيد في النهاية.',
  'At {date}': 'في {date}',
  'Other changes': 'تغيرات أخرى',
  'Total equity': 'إجمالي حقوق الملكية',
  '"At" the start means the end of the day before the period. Profit stays under "Profit not yet closed" until year-end closing moves it into an equity account.':
    'تعني "في" البداية نهاية اليوم السابق للفترة. يبقى الربح تحت "أرباح لم تُقفل بعد" حتى ينقله إقفال نهاية السنة إلى حساب من حسابات حقوق الملكية.',
};
