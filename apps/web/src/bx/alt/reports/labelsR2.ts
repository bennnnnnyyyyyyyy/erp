// Reports round R2 (track-c, 3 Dec 2026): the names the Lab shows for lists H, I, J and report pages H, I, J (plain data, no React).
// Same shape as LABELS in labels.ts; the lead wires it in.
export const LABELS_R2: Record<string, { value: string; label: string; ar: string }[]> = {
  bxreports: [
    { value: 'H', label: 'H: E and G merged: questions with figures in one list by Money / Sales / Stock, what needs someone first', ar: 'H: دمج E وG: الأسئلة مع أرقامها في قائمة واحدة حسب المال / المبيعات / المخزون، وما يحتاج شخصًا أولًا' },
    { value: 'I', label: 'I: a calm sortable table: report, area, main figure, change on last year, last opened', ar: 'I: جدول هادئ قابل للترتيب: التقرير، القسم، الرقم الأهم، التغيير عن العام الماضي، آخر فتح' },
    { value: 'J', label: 'J: My reports: pinned reports on top with a small chart in words, all reports below (pins are sample)', ar: 'J: تقاريري: المثبّتة في الأعلى برسم صغير وخلاصته بالكلمات، وكل التقارير في الأسفل (التثبيت للعرض فقط)' },
  ],
  bxreport: [
    { value: 'H', label: 'H: G with a period switch and a fair compare column (same period last year)', ar: 'H: G مع اختيار المدة وعمود مقارنة عادلة (نفس المدة من العام الماضي)' },
    { value: 'I', label: 'I: G with "why it moved": the 3 biggest changes, each linked to its entries', ar: 'I: G مع «لماذا تغيّر»: أكبر 3 تغييرات، ولكل منها رابط لقيوده' },
    { value: 'J', label: 'J: for accountants: the statement table first, words and waterfall folded above', ar: 'J: للمحاسبين: جدول الكشف أولًا، والكلمات والرسم الشلالي مطويّة في الأعلى' },
  ],
};
