// The second round of customer pages (Ben's picks pushed further, 2 Dec 2026, night): the names the Lab shows, in English and
// Arabic (plain data, no React). Same shape as LABELS in labels.ts; the lead adds these to it.
export const LABELS_C2: Record<string, { value: string; label: string; ar: string }[]> = {
  bxcustomers: [
    { value: 'H', label: 'H: D\'s top figures and status, charts in words, every column sorts', ar: 'H: أرقام D العلوية والحالة، رسوم تقول معناها بالكلمات، وكل عمود قابل للترتيب' },
    { value: 'I', label: 'I: Who to call today: late first, tap to call, what to say', ar: 'I: بمن تتصل اليوم: المتأخر أولًا، اضغط للاتصال، وماذا تقول' },
    { value: 'J', label: 'J: By salesperson, city or branch, rows open to show invoices', ar: 'J: حسب المندوب أو المدينة أو الفرع، والصفوف تُفتح لتعرض الفواتير' },
  ],
  bxcustomer: [
    { value: 'G', label: 'G: B with folds, the money verdict on top, main action in the bar', ar: 'G: B مع أقسام قابلة للطي، حكم المال في الأعلى، والإجراء الرئيسي في الشريط' },
    { value: 'H', label: 'H: Statement first, with a running balance', ar: 'H: كشف الحساب أولًا، مع رصيد متراكم' },
    { value: 'I', label: 'I: What they buy, for the salesperson', ar: 'I: ماذا يشترون، للمندوب' },
  ],
};
