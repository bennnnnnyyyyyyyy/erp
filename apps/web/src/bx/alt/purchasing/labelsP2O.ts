// Round 2 versions of the purchase orders list and a purchase order (Ben's picks D pushed further), for the Lab: English and Arabic.
export const LABELS_P2O: Record<string, { value: string; label: string; ar: string }[]> = {
  bxpos: [
    { value: 'H', label: 'H: D fixed: every column sorts, where each order stands in words, late first, warehouse filter', ar: 'H: D بعد الإصلاح: كل عمود قابل للترتيب، وحالة كل أمر بالكلمات، والمتأخر أولًا، وتصفية بالمخزن' },
    { value: 'I', label: 'I: arrivals calendar: what comes on which day, what is late, receive from the row', ar: 'I: تقويم الوصول: ما يصل في كل يوم، وما تأخر، والاستلام من الصف' },
    { value: 'J', label: 'J: by supplier and warehouse: a purchases grid with totals, said in words', ar: 'J: حسب المورد والمخزن: جدول مشتريات بالإجماليات، مشروح بالكلمات' },
  ],
  bxpo: [
    { value: 'H', label: 'H: D fixed: steps across, received per line, its bill, one money verdict with the date', ar: 'H: D بعد الإصلاح: المراحل بعرض الصفحة، والمستلم لكل بند، وفاتورته، وحكم مالي واحد بالتاريخ' },
    { value: 'I', label: 'I: the order as the supplier gets it: a calm paper to print or send', ar: 'I: الأمر كما يصل إلى المورد: ورقة هادئة للطباعة أو الإرسال' },
    { value: 'J', label: 'J: guided receiving: count each line, short or too many in words, then confirm', ar: 'J: استلام موجَّه: عُدّ كل بند، والناقص أو الزائد بالكلمات، ثم أكّد' },
  ],
};
