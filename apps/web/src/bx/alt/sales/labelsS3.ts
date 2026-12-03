// The S3 versions (3 Dec 2026, from Ben's comments of 2 Dec, 21:14 and 21:15): the names the Lab shows, in English and Arabic (plain
// data, no React). Same shape as LABELS in labels.ts; the lead adds these to it. bxcollect and bxtopay are new screens with one
// version each (their routes: /bx/sales/collect and /bx/buy/topay).
export const LABELS_S3: Record<string, { value: string; label: string; ar: string }[]> = {
  bxcustomers: [
    { value: 'K', label: 'K: D and G merged: money first, with the A/B/C ranking as a column and filter', ar: 'K: دمج D وG: المال أولًا، مع ترتيب A/B/C كعمود وتصفية' },
  ],
  bxinvoices: [
    { value: 'K', label: "K: D with J's bar and F's calendar as a second view", ar: 'K: نسخة D مع شريط J وتقويم F كعرض ثانٍ' },
  ],
  bxcollect: [
    { value: 'A', label: 'A: Who to call today: late first, tap to call, what to say', ar: 'A: بمن تتصل اليوم: المتأخر أولًا، اضغط للاتصال، وماذا تقول' },
  ],
  bxtopay: [
    { value: 'A', label: 'A: Who to pay: late and due bills, what to pay first, cash after', ar: 'A: لمن ندفع: الفواتير المتأخرة والمستحقة، وما يُدفع أولًا، والنقد بعد الدفع' },
  ],
};
