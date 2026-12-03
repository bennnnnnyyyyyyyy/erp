import { LABELS_R2 } from './labelsR2';
// The reports section's new versions, by screen: the names the Lab shows, in English and Arabic (plain data, no React). Each name says
// which ERP's idea it follows.
const BASE: Record<string, { value: string; label: string; ar: string }[]> = {
  bxreports: [
    { value: 'E', label: 'E: Business Central role centre: cues, then report tiles with small charts by area', ar: 'E: مركز الدور في Business Central: مؤشرات تنبيه، ثم بطاقات التقارير برسوم صغيرة حسب القسم' },
    { value: 'F', label: 'F: NetSuite / Xero report index: a printed contents list with stars and "last run"', ar: 'F: فهرس التقارير في NetSuite / Xero: قائمة محتويات مطبوعة مع نجوم و«آخر تشغيل»' },
    { value: 'G', label: 'G: QuickBooks / Zoho insights: questions you can ask, each with its answer', ar: 'G: رؤى QuickBooks / Zoho: أسئلة يمكنك طرحها، ولكل سؤال إجابته' },
  ],
  bxreport: [
    { value: 'E', label: 'E: Fiori analytical cards: KPI tiles with sparklines; pick one for the big chart', ar: 'E: بطاقات Fiori التحليلية: مؤشرات برسوم صغيرة؛ اختر واحدًا للرسم الكبير' },
    { value: 'F', label: 'F: NetSuite / Xero financial report: printed statement, months side by side, lines that unfold', ar: 'F: التقرير المالي في NetSuite / Xero: كشف مطبوع، الشهور جنبًا إلى جنب، وبنود تتفتح' },
    { value: 'G', label: 'G: QuickBooks / Zoho insights: the story in plain words, a waterfall, what to do next', ar: 'G: رؤى QuickBooks / Zoho: القصة بكلمات بسيطة، ورسم شلالي، وما تفعله بعد ذلك' },
  ],
};

export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = Object.fromEntries(
  [...new Set([...Object.keys(BASE), ...Object.keys(LABELS_R2)])].map((k) => [k, [...(BASE[k] ?? []), ...(LABELS_R2[k] ?? [])]]),
);
