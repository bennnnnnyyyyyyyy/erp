// The settings section's new versions: the names the Lab shows, in English and Arabic (plain data, no React). Each name says which
// product's idea it follows (behaviour only; notes in .temp/erp-patterns/settings.md).
export const LABELS: Record<string, { value: string; label: string; ar: string }[]> = {
  bxsettings: [
    { value: 'D', label: 'D: Settings home with search and state cards (Shopify / Stripe style)', ar: 'D: رئيسية الإعدادات مع بحث وبطاقات الحالة (بأسلوب Shopify / Stripe)' },
    { value: 'E', label: 'E: Two panes, edit in place with a live preview (Dynamics 365 table of contents)', ar: 'E: لوحتان، التعديل في المكان مع معاينة حية (فهرس Dynamics 365)' },
    { value: 'F', label: 'F: Setup checklist, progress first (Business Central assisted setup)', ar: 'F: قائمة تجهيز، التقدم أولًا (الإعداد الموجَّه في Business Central)' },
    { value: 'G', label: 'G: F fixed: only what is left on the side, a step is done once nothing is missing, no repeats', ar: 'G: نسخة F معدلة: ما تبقى فقط على الجانب، والخطوة تكتمل عندما لا ينقصها شيء، بلا تكرار' },
    { value: 'H', label: 'H: by who sets it: owner, accountant, store keeper; your own list first', ar: 'H: حسب من يضبطها: المالك والمحاسب وأمين المخزن؛ قائمتك أولًا' },
    { value: 'I', label: 'I: one search box: type what you want to change, it opens in place', ar: 'I: مربع بحث واحد: اكتب ما تريد تغييره فيفتح في مكانه' },
  ],
};
