import { describe, expect, it } from 'vitest';
import { shortagesFor } from './shortage';

// Not enough stock for a sales order: what is short, and where else it is. A hold area (quarantine, returns, damaged; sql/124) is
// never suggested as a place to move stock from.

const stock = [
  { itemId: 'i1', warehouseId: 'main', available: 2 },
  { itemId: 'i1', warehouseId: 'shop', available: 5 },
  { itemId: 'i1', warehouseId: 'quarantine', available: 50 },
];

describe('stock shortage', () => {
  it('says what is short and where else it is', () => {
    const [s] = shortagesFor([{ itemId: 'i1', qty: 6 }], 'main', stock);
    expect(s).toMatchObject({ need: 6, available: 2, short: 4 });
    expect(s?.elsewhere.map((e) => e.warehouseId)).toEqual(['shop', 'quarantine']);
  });
  it('never suggests a hold area', () => {
    const [s] = shortagesFor([{ itemId: 'i1', qty: 6 }], 'main', stock, ['quarantine']);
    expect(s?.elsewhere.map((e) => e.warehouseId)).toEqual(['shop']);
  });
  it('is quiet when there is enough', () => {
    expect(shortagesFor([{ itemId: 'i1', qty: 2 }], 'main', stock)).toEqual([]);
  });
});
