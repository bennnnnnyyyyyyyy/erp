// Names the Lab shows for the bill versions of round 2 (no pick on bills; .temp/track-c/critique-purchasing.md).
export const LABELS_P2B: Record<string, { value: string; label: string; ar: string }[]> = {
  bxbills: [
    { value: 'G', label: 'G: pay run: tick the bills to pay, running total', ar: 'G: دفعة الموردين: حدد الفواتير للدفع، مع إجمالي متجدد' },
    { value: 'H', label: 'H: money due by day, the next 14 days', ar: 'H: المستحق حسب اليوم، الأيام الـ14 القادمة' },
    { value: 'I', label: 'I: calm and dense, rows open in place', ar: 'I: هادئة ومكثفة، والصفوف تُفتح في مكانها' },
  ],
  bxbill: [
    { value: 'G', label: 'G: B pushed further: money left first, payments, VAT to claim back', ar: 'G: نسخة B مطوّرة: المتبقي أولًا، والدفعات، والضريبة المستردة' },
    { value: 'H', label: 'H: check before paying: ordered, arrived, billed', ar: 'H: راجع قبل الدفع: المطلوب والمستلم والمفوتر' },
    { value: 'I', label: 'I: the bill as a document, and what it does to the books', ar: 'I: الفاتورة كمستند، وأثرها في الدفاتر' },
  ],
};
