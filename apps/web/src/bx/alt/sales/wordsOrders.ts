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
  customerWh: ['Customer and warehouse', 'العميل والمخزن'],
  statusNeeds: ['Status and who is next', 'الحالة ومن عليه الدور'],
  slowLegend: ['A clock and bold brown words: waiting 3 days or more.', 'ساعة وكلمات بنية عريضة: ينتظر 3 أيام أو أكثر.'],
  doneWord: ['Done', 'منتهٍ'],
  weekTotal: ['{week}: {amount}', '{week}: {amount}'],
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
