import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AR } from '../../lib/i18n';

// The page kits and their page configs are in Arabic too: every tr('…') / trf('…') in a kit and every T('…') in a page config has its
// Arabic in the app's tables (Ben, 1 Dec 2026: "Arabic for everything").
const files = readdirSync(__dirname).filter((f) => /\.(ts|tsx)$/.test(f) && !f.endsWith('.test.ts'));
const texts = (src: string) => [...src.matchAll(/\b(?:trf?|T)\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => (m[1] ?? '').replace(/\\(.)/g, '$1'));

describe('page kits in Arabic', () => {
  it('has Arabic for every text', () => {
    const missing = files.flatMap((f) => texts(readFileSync(join(__dirname, f), 'utf8')).filter((en) => !(en in AR)).map((en) => `${f}: ${en}`));
    expect([...new Set(missing)]).toEqual([]);
  });
});
