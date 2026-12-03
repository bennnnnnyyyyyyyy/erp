// The A2 versions (3 Dec 2026, from the accounting critique of Ben's picks: entries F, entry E; accounts D and F liked): the names the
// Lab shows, in English and Arabic (plain data, no React). Same shape as LABELS in labels.ts; the lead adds these to it.
// Accounts G and H replace A and B in the Lab list (the lead decides how).
export const LABELS_A2: Record<string, { value: string; label: string; ar: string }[]> = {
  bxentries: [
    { value: 'G', label: 'G: F fixed: one journal strip that says its point in words, approvals first, every column sorts', ar: 'G: نسخة F بعد الإصلاح: شريط يوميات يقول معناه بالكلمات، الموافقات أولاً، وكل عمود قابل للترتيب' },
    { value: 'H', label: 'H: the month view: a month-end checklist of which journals are in, missing or late', ar: 'H: عرض الشهر: قائمة إقفال الشهر توضح أي اليوميات مكتملة أو ناقصة أو متأخرة' },
    { value: 'I', label: 'I: a calm, dense table grouped by journal; rows open in place to show the lines', ar: 'I: جدول هادئ ومضغوط مجمّع حسب اليومية؛ الصفوف تُفتح في مكانها لعرض السطور' },
  ],
  bxentry: [
    { value: 'G', label: 'G: E fixed: source linked, each account before and after this entry, facts beside the lines', ar: 'G: نسخة E بعد الإصلاح: المصدر برابط، ورصيد كل حساب قبل القيد وبعده، والبيانات بجانب السطور' },
    { value: 'H', label: 'H: plain words first, then the lines, then T-accounts', ar: 'H: الكلمات البسيطة أولاً، ثم السطور، ثم حسابات T' },
    { value: 'I', label: 'I: the trail: made, approved, posted, the audit log, and Reverse (sample)', ar: 'I: المسار: الإنشاء والموافقة والترحيل وسجل التدقيق، والعكس (تجربة)' },
  ],
  bxaccounts: [
    { value: 'G', label: "G: D and F merged: D's tree under F's equation strip and type tabs, every column sorts", ar: 'G: دمج D وF: شجرة D تحت شريط المعادلة وتبويبات الأنواع من F، وكل عمود قابل للترتيب' },
    { value: 'H', label: 'H: balance-sheet shape: what the company owns beside what it owes; profit so far makes them equal', ar: 'H: بشكل الميزانية: ما تملكه الشركة بجانب ما عليها؛ والربح حتى الآن يجعلهما متساويين' },
  ],
};
