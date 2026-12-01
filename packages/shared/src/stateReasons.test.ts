import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { allStateReasons, SALES_STATE_REASONS, STATE_REASONS, salesStateReason, stateReason } from './stateReasons';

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

// Batch 2: sales and purchase documents (sql/125, public.sal__state_reason).
const sql125 = readFileSync(join(__dirname, '../../../sql/125_sal_state_reasons.sql'), 'utf8');

describe('sales state reasons (sql/125)', () => {
  it('has each sentence in the database, for the same document, action and state', () => {
    for (const [doc, actions] of Object.entries(SALES_STATE_REASONS))
      for (const [action, byStatus] of Object.entries(actions))
        for (const [status, text] of Object.entries(byStatus ?? {}))
          expect(sql125).toContain(`when '${doc}/${action}/${status}' then '${text.replace(/'/g, "''")}'`);
  });

  it('has no sentence in the database that is missing here', () => {
    const inSql = [...sql125.matchAll(/^\s+when '([a-z_]+)\/([a-z_]+)\/([a-z_]+)' then '/gm)].map((m) => `${m[1]}/${m[2]}/${m[3]}`);
    const here = Object.entries(SALES_STATE_REASONS).flatMap(([doc, actions]) =>
      Object.entries(actions).flatMap(([action, byStatus]) => Object.keys(byStatus ?? {}).map((s) => `${doc}/${action}/${s}`)),
    );
    expect(inSql.length).toBeGreaterThan(0);
    expect(inSql.sort()).toEqual(here.sort());
  });

  it('gives a short detail for a state with no sentence, as the database does', () => {
    expect(salesStateReason('order', 'cancel', 'open')).toBe('the order is open');
    expect(salesStateReason('purchase_order', 'decide', 'part_received')).toBe('the purchase order is part received');
    expect(salesStateReason('note', 'cancel', 'approved')).toBe('This note is already approved, so it can no longer be cancelled.');
  });

  it('is part of every sentence that needs Arabic', () => {
    const all = allStateReasons();
    for (const actions of Object.values(SALES_STATE_REASONS))
      for (const byStatus of Object.values(actions)) for (const s of Object.values(byStatus ?? {})) expect(all).toContain(s);
  });
});
