import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AR } from './i18n';
import { MORE_UI_AR } from './i18nMoreUi';

// The new-UI versions D, E and F are in Arabic too, keep every placeholder, never redefine a text another table translates, and
// every text they show is translated.
const placeholders = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(',');
const stringsIn = (file: string) =>
  [...readFileSync(join(__dirname, file), 'utf8').matchAll(/\btrf?\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)].map((m) => (m[1] ?? m[2] ?? '').replace(/\\(.)/g, '$1'));
const MORE_UI_FILES = ['../components/SignInMore.tsx', '../components/CreateCompanyMore.tsx', '../components/EmptyStart.tsx', '../components/CreateCompanyNew.tsx', '../components/SignInNew.tsx', '../modules/core/HomeMore.tsx', '../modules/core/HomeNew.tsx', '../modules/core/HomeOwner.tsx', '../components/frame/Frame.tsx', '../modules/sales/SalesListMore.tsx', '../modules/sales/SalesNew.tsx', '../modules/sales/SalesDocMore.tsx', '../modules/sales/SalesRecordMore.tsx', '../modules/trade/OrderFormMore.tsx', '../modules/trade/OrderFormNew.tsx', '../modules/inventory/StockReportMore.tsx', '../modules/inventory/StockReportNew.tsx', '../modules/inventory/ApprovalsMore.tsx', '../modules/inventory/ApprovalsNew.tsx', '../modules/core/SettingsNew.tsx', '../modules/inventory/RequestNew.tsx', '../components/FormToggle.tsx', '../modules/reports/LibraryMore.tsx', '../modules/accounting/JournalMore.tsx', '../modules/accounting/TrialBalanceMore.tsx', '../modules/finance/VatMonthMore.tsx'];

describe('new-UI versions D, E, F translations', () => {
  it('is Arabic and keeps every placeholder', () => {
    for (const [en, ar] of Object.entries(MORE_UI_AR)) {
      expect(/[؀-ۿ]/.test(ar), en).toBe(true);
      expect(placeholders(ar), en).toBe(placeholders(en));
    }
  });
  it('does not redefine a text another table already translates', async () => {
    const mods = await Promise.all([
      import('./i18nNav'), import('./i18nScreens'), import('./i18nAudit'), import('./i18nErrors'), import('./i18nUxAudit'), import('./i18nDecisions'),
      import('./i18nMasterData'), import('./i18nPeople'), import('./i18nPrinting'), import('./i18nScanning'), import('./i18nReports'), import('./i18nSignIn'),
      import('./i18nAccountingUi'), import('./i18nReportsUi'),
    ]);
    const others = mods.flatMap((m) => Object.values(m).filter((t): t is Record<string, string> => !!t && typeof t === 'object'));
    for (const en of Object.keys(MORE_UI_AR)) expect(others.some((t) => en in t), en).toBe(false);
  });
  it('covers every text on the D, E, F versions', () => {
    const missing = MORE_UI_FILES.flatMap((f) => stringsIn(f).filter((en) => !(en in AR)).map((en) => `${f}: ${en}`));
    expect(missing).toEqual([]);
  });
});
