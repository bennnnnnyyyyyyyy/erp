// Round-2 versions (2 Dec 2026, night) of stock requests, a stock request and transfers, for the Lab: each name says the idea, in
// English and Arabic (plain data, no React). They start from Ben's picks (requests D, request A); transfers had no pick.
export const LABELS_S2R: Record<string, { value: string; label: string; ar: string }[]> = {
  bxrequests: [
    { value: 'H', label: 'H: D fixed, compact rows, decide in the row, every column sorts', ar: 'H: نسخة D بعد الإصلاح، سطور مدمجة، القرار داخل السطر، كل عمود قابل للترتيب' },
    { value: 'I', label: 'I: my queue, what I must decide and what I asked for', ar: 'I: قائمتي، ما عليّ أن أقرره وما طلبته' },
    { value: 'J', label: 'J: by branch and reason, many branches, why stock left', ar: 'J: حسب الفرع والسبب، فروع كثيرة، لماذا خرج المخزون' },
  ],
  bxrequest: [
    { value: 'G', label: 'G: A fixed, one decision place, the rule once, who asked and who decides', ar: 'G: نسخة A بعد الإصلاح، مكان واحد للقرار، القاعدة مرة واحدة، من طلب ومن يقرر' },
    { value: 'H', label: 'H: the paper, the issue slip the warehouse picks from', ar: 'H: الورقة، إذن الصرف الذي يجهّز منه المخزن' },
    { value: 'I', label: 'I: decide with context, stock after, pace, other requests', ar: 'I: القرار مع السياق، المخزون بعد الصرف، معدل الاستهلاك، الطلبات الأخرى' },
  ],
  bxtransfers: [
    { value: 'G', label: 'G: on the road now, days in transit, receive in the row', ar: 'G: في الطريق الآن، أيام النقل، الاستلام داخل السطر' },
    { value: 'H', label: 'H: by branch pair, a from-to grid with totals', ar: 'H: حسب الفرعين، شبكة من-إلى مع الإجماليات' },
    { value: 'I', label: 'I: calm sortable table, rows open in place', ar: 'I: جدول هادئ قابل للترتيب، السطور تُفتح في مكانها' },
  ],
};
