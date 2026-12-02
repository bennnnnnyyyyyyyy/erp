// Stock round 2 (Ben's picks pushed further, 2 Dec 2026, night): items H-J (from pick D), item G-I (from pick B), stock on hand H-J
// (from pick D). The names the Lab shows, in English and Arabic (plain data, no React). Same shape as LABELS in labels.ts; the lead
// adds these to it.
export const LABELS_S2I: Record<string, { value: string; label: string; ar: string }[]> = {
  bxitems: [
    { value: 'H', label: 'H: D fixed: one scale per stock bar, how long stock lasts, every column sorts', ar: 'H: D مُصلَح: مقياس واحد لكل شريط مخزون، كم يكفي المخزون، وكل عمود قابل للترتيب' },
    { value: 'I', label: 'I: What to buy now: days left against delivery time, how much, from whom', ar: 'I: ماذا تشتري الآن: الأيام المتبقية مقابل مدة التوريد، والكمية، ومن أي مورد' },
    { value: 'J', label: 'J: Many branches: branch switch, where each item is, open a row for every branch', ar: 'J: فروع كثيرة: اختيار الفرع، أين يوجد كل صنف، وافتح الصف لترى كل الفروع' },
  ],
  bxitem: [
    { value: 'G', label: 'G: B pushed further: verdict on top, warehouse totals, move from here, sales in words', ar: 'G: B بشكل أقوى: الحكم في الأعلى، إجماليات المخازن، النقل من هنا، والمبيعات بالكلمات' },
    { value: 'H', label: 'H: The item\'s story: every in and out with the stock left, and what comes next', ar: 'H: قصة الصنف: كل وارد وصادر مع المتبقي، وما سيأتي' },
    { value: 'I', label: 'I: Price and margin: cost history, profit by 30 days, try a price', ar: 'I: السعر والهامش: تاريخ التكلفة، الربح لكل 30 يومًا، وجرّب سعرًا' },
  ],
  bxonhand: [
    { value: 'H', label: 'H: D for many branches: choose the branch columns, the rest in Other, totals both ways', ar: 'H: D لفروع كثيرة: اختر أعمدة الفروع، والباقي في "أخرى"، وإجماليات في الاتجاهين' },
    { value: 'I', label: 'I: Where is it? Pick an item and a quantity: the nearest branch with enough', ar: 'I: أين يوجد؟ اختر صنفًا وكمية: أقرب فرع لديه ما يكفي' },
    { value: 'J', label: 'J: Money in stock by branch, and the slow stock to sell or move', ar: 'J: المال في المخزون حسب الفرع، والمخزون البطيء للبيع أو النقل' },
  ],
};
