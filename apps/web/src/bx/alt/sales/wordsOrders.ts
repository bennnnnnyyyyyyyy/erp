import { PEOPLE } from '../../data';

// Extra words for the sales orders list (D-F) and a sales order (D-F) in bx/alt/sales, English and Arabic, used through useW(WO).
// The other sales words stay in words.ts (SW).
export const WO = {
  sortBy: ['Sort cards by', 'ترتيب البطاقات حسب'],
  sNewest: ['Newest first', 'الأحدث أولًا'],
  sOldest: ['Oldest first', 'الأقدم أولًا'],
  sBiggest: ['Biggest total first', 'الأكبر قيمة أولًا'],
  sSmallest: ['Smallest total first', 'الأصغر قيمة أولًا'],
  sCustomer: ['Customer, A to Z', 'العميل، أبجديًا'],
  sWaiting: ['Waiting longest first', 'الأطول انتظارًا أولًا'],
  sortHint: ['Click a column title to sort by it; click again to turn the order round. The list opens newest first.', 'اضغط عنوان أي عمود للترتيب حسبه، واضغط مرة أخرى لعكس الترتيب. تفتح القائمة بالأحدث أولًا.'],
  boldActive: ['Bold rows with a dark label still need someone ({list}).', 'الصفوف العريضة ذات العلامة الداكنة ما زالت تحتاج شخصًا ({list}).'],
  waitCol: ['Waiting', 'الانتظار'],
  slowLegend: ['A clock and bold brown words: waiting 3 days or more.', 'ساعة وكلمات بنية عريضة: ينتظر 3 أيام أو أكثر.'],
  doneWord: ['Done', 'منتهٍ'],
  wkNow: ['Now', 'الآن'],
  wkBack: ['−{n}', '−{n}'],
  weekSplit: ['Each pair of bars is 7 days, oldest first; "Now" is the last 7 days: {a} need someone, {b} done or cancelled. The biggest week holds {max}.', 'كل زوج من الأعمدة يمثل 7 أيام، الأقدم أولًا؛ "الآن" هي آخر 7 أيام: {a} تحتاج شخصًا، و{b} مكتملة أو ملغاة. أكبر أسبوع فيه {max}.'],
  youWord: ['You', 'أنت'],
} as const;

/** A salesperson's name in the page's language: the sample facts keep the English name, PEOPLE has the Arabic one. */
export function personName(name: string | undefined, ar: boolean): string {
  if (!name) return '—';
  if (!ar) return name;
  return Object.values(PEOPLE).find((p) => p.name === name)?.nameAr ?? name;
}

/** Never show a date after today (a sample date worked out from another one can land in the future). */
export const notAfterToday = (iso: string) => (new Date(iso).getTime() > Date.now() ? new Date().toISOString() : iso);
