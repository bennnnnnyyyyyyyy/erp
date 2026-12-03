// The lead's VAT months versions of round 2, for the Lab: English and Arabic.
export const LABELS_A2V: Record<string, { value: string; label: string; ar: string }[]> = {
  bxvat: [
    { value: 'G', label: 'G: E fixed: one sortable table, clear words per month (credit carried, nothing due), what needs you first', ar: 'G: نسخة E معدلة: جدول واحد قابل للترتيب، وكلمات واضحة لكل شهر (رصيد مرحّل، لا شيء مستحق)، وما يحتاجك أولًا' },
    { value: 'H', label: 'H: deadline first: what is due and by when, what is still open, the coming dates', ar: 'H: الموعد أولًا: ما المستحق ومتى، وما زال مفتوحًا، والمواعيد القادمة' },
    { value: 'I', label: 'I: the year as a chart that says its point: VAT on sales against purchases, then the table', ar: 'I: العام كرسم يقول فكرته: ضريبة المبيعات مقابل المشتريات، ثم الجدول' },
  ],
};
