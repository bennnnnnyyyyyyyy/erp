import { describe, expect, it } from 'vitest';
import { DEFAULT_HOME_TILES, homeTilesProblem } from './homeTiles';

describe('home tiles', () => {
  it('accepts the built-in layout and the same tile twice', () => {
    expect(homeTilesProblem(DEFAULT_HOME_TILES)).toBeNull();
    expect(
      homeTilesProblem([
        { id: 'a', kind: 'top_products', settings: { by: 'value' } },
        { id: 'b', kind: 'top_products', settings: { by: 'qty' }, hidden: true },
      ]),
    ).toBeNull();
  });
  it('refuses bad layouts', () => {
    expect(homeTilesProblem({})).toMatch(/list/);
    expect(
      homeTilesProblem([
        { id: 'a', kind: 'sales' },
        { id: 'a', kind: 'cash' },
      ]),
    ).toMatch(/same|id a/);
    expect(homeTilesProblem([{ id: 'a', kind: 'weather' }])).toMatch(/unknown/);
    expect(homeTilesProblem([{ id: 'a', kind: 'sales', hidden: 'no' }])).toMatch(/hidden/);
    expect(homeTilesProblem([{ id: 'a', kind: 'sales', settings: [] }])).toMatch(/settings/);
    expect(homeTilesProblem(Array.from({ length: 41 }, (_, i) => ({ id: String(i), kind: 'sales' })))).toMatch(/40/);
  });
});
