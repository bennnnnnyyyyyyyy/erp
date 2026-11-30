import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fetchAllByIds, fetchAllPages, readAllByIds } from '../src/lib/paging';

// Reads that PostgREST cuts at 1000 rows without a word (input and speed audit, 25 Nov 2026): every list's lines are read page by page,
// and long id lists in chunks.

/** A stand-in for a table of `rows` per id that serves `range(from, to)` like PostgREST (at most 1000 rows per answer). */
function table(perId: number) {
  const calls: { chunk: string[]; from: number; to: number }[] = [];
  const page = (chunk: string[], from: number, to: number) => {
    calls.push({ chunk, from, to });
    const all = chunk.flatMap((id) => Array.from({ length: perId }, (_, n) => ({ id, n })));
    return Promise.resolve({ data: all.slice(from, Math.min(to + 1, from + 1000)), error: null });
  };
  return { page, calls };
}

describe('reading every row', () => {
  it('reads past 1000 rows page by page', async () => {
    const rows = await fetchAllPages<number>((from, to) =>
      Promise.resolve({ data: Array.from({ length: 2500 }, (_, i) => i).slice(from, to + 1), error: null }),
    );
    expect(rows).toHaveLength(2500);
  });

  it('reads the lines of many records in chunks, each chunk page by page, once per id', async () => {
    const ids = Array.from({ length: 400 }, (_, i) => `o${i}`);
    const t = table(8);
    const rows = await fetchAllByIds<{ id: string }>([...ids, 'o1', 'o2'], t.page);
    expect(rows).toHaveLength(400 * 8);
    expect(new Set(t.calls.map((c) => c.chunk.length))).toEqual(new Set([150, 100]));
    // 150 orders x 8 lines = 1200 lines: a chunk needs a second page.
    expect(t.calls.filter((c) => c.from === 1000).length).toBeGreaterThan(0);
  });

  it('gives { data, error } for routes that retry with fewer columns', async () => {
    const failed = await readAllByIds(['a'], () => Promise.resolve({ data: null, error: { code: '42703' } }));
    expect(failed).toEqual({ data: null, error: { code: '42703' } });
    const empty = await readAllByIds([], () => Promise.resolve({ data: [], error: null }));
    expect(empty).toEqual({ data: [], error: null });
  });
});

describe('the lists that stopped at a fixed number of rows', () => {
  const src = (p: string) => readFileSync(join(__dirname, '../src/modules', p), 'utf8');
  it.each([
    ['messaging/routes.ts', "'msg_outbox'", 100],
    ['sales/routes.ts', "'sal_shipments'", 100],
    ['finance/routes.ts', "'fin_payment_links'", 100],
    ['inventory/batches.ts', "'inv_batches'", 500],
    ['treasury/statements.ts', "'trs_statement_imports'", 200],
  ])('%s pages %s with ?offset= (%i a page)', (file, table, size) => {
    const s = src(file);
    const at = s.indexOf(`.from(${table})`);
    expect(at).toBeGreaterThan(-1);
    const near = s.slice(at, at + 900);
    expect(near).toContain(`pageRange(c, ${size})`);
    expect(near.slice(0, near.indexOf('pageRange'))).not.toMatch(/\.limit\(/);
  });
  it('pages the audit log too', () => {
    expect(src('../modules/core/routes.ts')).toContain(".order('id', { ascending: false }).range(...pageRange(c, limit))");
  });
});

describe('the lists that used one read for many lines', () => {
  const src = (p: string) => readFileSync(join(__dirname, '../src/modules', p), 'utf8');
  it.each([
    ['inventory/transfers.ts', 'inv_transfer_lines'],
    ['inventory/requests.ts', 'inv_request_lines'],
    ['sales/notes.ts', 'sal_note_lines'],
    ['sales/routes.ts', 'sal_order_lines'],
    ['purchasing/routes.ts', 'pur_order_lines'],
    ['accounting/routes.ts', 'acc_manual_journal_lines'],
    ['treasury/statements.ts', 'trs_statement_lines'],
  ])('%s reads %s page by page', (file, tableName) => {
    const s = src(file);
    const at = s.indexOf(`.from('${tableName}')`);
    expect(at).toBeGreaterThan(-1);
    expect(s.slice(Math.max(0, at - 400), at + 400)).toMatch(/AllByIds/);
  });
});
