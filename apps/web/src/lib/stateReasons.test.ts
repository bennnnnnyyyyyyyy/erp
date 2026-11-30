import { allStateReasons } from '@erp/shared';
import { describe, expect, it } from 'vitest';
import { ERRORS_AR } from './i18nErrors';

// Every sentence the database can raise about a state (sql/120) reads in Arabic too.
describe('state reasons in Arabic', () => {
  it('has an Arabic sentence for each', () => {
    const missing = allStateReasons().filter((s) => !ERRORS_AR[s]);
    expect(missing).toEqual([]);
  });
});
