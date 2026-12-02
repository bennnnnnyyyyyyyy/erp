// Round-2 versions of "Bank and cash" and "A bank account", for the Lab: English and Arabic (the lead wires this into labels.ts).
export const LABELS_M2B: Record<string, { value: string; label: string; ar: string }[]> = {
  bxbank: [
    { value: 'G', label: 'G: a verdict per account: what needs someone, items to match, last matched', ar: 'G: حكم لكل حساب: ما يحتاج شخصًا، وبنود للمطابقة، وآخر مطابقة' },
    { value: 'H', label: 'H: cash in the next 14 days, in words: today, due in, due out, by week', ar: 'H: النقدية في الأيام الـ 14 القادمة بالكلمات: اليوم والوارد والصادر المستحق، أسبوعًا بأسبوع' },
    { value: 'I', label: 'I: calm table: every column sorts, rows that need someone tinted, rows open', ar: 'I: جدول هادئ: كل عمود قابل للترتيب، والصفوف التي تحتاج شخصًا ملوّنة، والصفوف تنفتح' },
  ],
  bxbankacc: [
    { value: 'G', label: 'G: F with one source per figure, a reconciling line and the to-match list', ar: 'G: نسخة F بمصدر واحد لكل رقم، وسطر يوفّق بين المصادر، وقائمة ما يحتاج مطابقة' },
    { value: 'H', label: 'H: match with the statement: tick lines on both sides (sample, nothing saved)', ar: 'H: المطابقة مع الكشف: اختر سطورًا من الجانبين (تجريبي، لا يُحفظ شيء)' },
    { value: 'I', label: 'I: the statement from the books: running balance, sortable, period switch', ar: 'I: الكشف من الدفاتر: الرصيد المتراكم، قابل للترتيب، مع تبديل الفترة' },
  ],
};
