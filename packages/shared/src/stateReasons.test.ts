import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allStateReasons, STATE_REASONS, stateReason } from './stateReasons';

// The database raises these sentences (sql/120); the demo build and the translations use this copy. Both must say the same.
const sql = readFileSync(join(__dirname, '../../../sql/120_inv_state_reasons.sql'), 'utf8');

describe('state reasons (sql/120)', () => {
  it('has each sentence in the database, for the same document, action and state', () => {
    for (const [doc, actions] of Object.entries(STATE_REASONS))
      for (const [action, byStatus] of Object.entries(actions))
        for (const [status, text] of Object.entries(byStatus ?? {}))
          expect(sql).toContain(`when '${doc}/${action}/${status}' then '${text.replace(/'/g, "''")}'`);
  });

  it('has no sentence in the database that is missing here', () => {
    const inSql = [...sql.matchAll(/^\s+when '([a-z]+)\/([a-z]+)\/([a-z]+)' then '/gm)].map((m) => `${m[1]}/${m[2]}/${m[3]}`);
    const here = Object.entries(STATE_REASONS).flatMap(([doc, actions]) =>
      Object.entries(actions).flatMap(([action, byStatus]) => Object.keys(byStatus ?? {}).map((s) => `${doc}/${action}/${s}`)),
    );
    expect(inSql.sort()).toEqual(here.sort());
  });

  it('writes each as a whole sentence, so the API shows it as the whole message', () => {
    for (const s of allStateReasons()) expect(s).toMatch(/^[A-Z][\s\S]*\.$/);
  });

  it('keeps the old short detail for a state with no sentence', () => {
    expect(stateReason('request', 'decide', 'submitted')).toBe('the request is submitted');
    expect(stateReason('transfer', 'receive', 'received')).toBe('These goods were already received.');
  });
});
