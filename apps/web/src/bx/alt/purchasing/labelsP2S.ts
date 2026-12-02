// The second round of supplier pages (Ben's picks D pushed further, 2 Dec 2026, night): the names the Lab shows, in English and
// Arabic (plain data, no React). Same shape as LABELS in labels.ts; the lead adds these to it.
export const LABELS_P2S: Record<string, { value: string; label: string; ar: string }[]> = {
  bxsuppliers: [
    { value: 'H', label: 'H: D with every column sorting and due dates in words', ar: 'H: D مع ترتيب كل عمود ومواعيد الاستحقاق بالكلمات' },
    { value: 'I', label: 'I: Who to pay this week: tick bills, running total', ar: 'I: لمن ندفع هذا الأسبوع: اختر الفواتير مع إجمالي متغير' },
    { value: 'J', label: 'J: Spend and price change per supplier, said in words', ar: 'J: الإنفاق وتغير الأسعار لكل مورد، مقولة بالكلمات' },
  ],
  bxsupplier: [
    { value: 'H', label: 'H: One money verdict with dates, sortable orders and bills', ar: 'H: حكم مالي واحد بالتواريخ، وأوامر وفواتير قابلة للترتيب' },
    { value: 'I', label: 'I: Statement paper with a running balance and a check against theirs', ar: 'I: كشف حساب ورقي برصيد متراكم ومطابقة مع كشف المورد' },
    { value: 'J', label: 'J: What we buy from them: last price, price change, cheaper elsewhere', ar: 'J: ما نشتريه منهم: آخر سعر، تغير السعر، والأرخص عند غيرهم' },
  ],
};
