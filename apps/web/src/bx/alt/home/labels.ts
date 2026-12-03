import { LABELS_H3 } from './labelsH3';
import { LABELS_H4 } from './labelsH4';
// The home section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows, e.g. "E: NetSuite-style saved search with a summary row".
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxhome: [
    { value: 'F', label: 'F: NetSuite-style dashboard of parts you arrange: reminders, KPI meters with your targets, scorecard, shortcuts, a chart you pick', ar: 'F: لوحة على طريقة NetSuite من أجزاء ترتبها بنفسك: تذكيرات، مؤشرات بأهدافك، بطاقة أداء، اختصارات، رسم تختاره' },
    { value: 'G', label: 'G: Business Central-style role centre: headlines, start buttons you pick, tiles coloured by your own limits, half reports and half a chart', ar: 'G: مركز دور على طريقة Business Central: عناوين، أزرار بدء تختارها، مربعات ملونة حسب حدودك، نصف تقارير ونصف رسم' },
    { value: 'H', label: 'H: Zoho Books and Odoo-style home: owed to you and by you by age, cash flow, activities to tick off, recent activity', ar: 'H: رئيسية على طريقة Zoho Books وOdoo: المستحق لك وعليك حسب العمر، حركة النقدية، أنشطة تنهيها، النشاط الأخير' },
    { value: 'I', label: 'I: from your pick A: every figure says good, watch or problem in words; needs you grouped by urgency with the money at stake; counts as one slim band; reports and your chart on the first screen', ar: 'I: من اختيارك A: كل رقم يقول جيد أو انتبه أو مشكلة بالكلمات؛ ما يحتاجك مجمّع حسب الإلحاح مع المبلغ؛ الأعداد في شريط واحد؛ التقارير والرسم الذي تختاره في أول الشاشة' },
    { value: 'J', label: 'J: from your pick A, calmer: one sentence for the day, figures in a slim strip, needs you as one table you sort, counts as one line of links', ar: 'J: من اختيارك A بهدوء أكثر: جملة واحدة لليوم، الأرقام في شريط رفيع، ما يحتاجك في جدول واحد ترتبه، الأعداد في سطر روابط واحد' },
    { value: 'K', label: 'K: from your pick A, for many branches: a branch switch, the branches side by side with a total, branch work apart from company money, start buttons you pick', ar: 'K: من اختيارك A للشركات متعددة الفروع: اختيار الفرع، الفروع جنبًا إلى جنب مع الإجمالي، عمل الفرع منفصل عن أموال الشركة، أزرار بدء تختارها' },
  ],
};

export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = { ...BASE, bxhome: [...(BASE.bxhome ?? []), ...(LABELS_H3.bxhome ?? []), ...(LABELS_H4.bxhome ?? [])] };
