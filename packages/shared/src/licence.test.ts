import { describe, expect, it } from 'vitest';
import { LICENCE_FORMAT, licenceStateOn, readLicenceFile, verifyLicence } from './licence';

// The licence for on-premises servers (documentation/plans/LICENCE_PLAN.md).
const b64 = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes)));

async function keyPair() {
  const k = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as unknown as {
    publicKey: CryptoKey;
    privateKey: CryptoKey;
  };
  const pub = b64(await crypto.subtle.exportKey('raw', k.publicKey));
  return {
    pub,
    sign: async (text: string) => b64(await crypto.subtle.sign({ name: 'Ed25519' }, k.privateKey, new TextEncoder().encode(text))),
  };
}

const payload = {
  licenceId: 'L-2026-0001',
  customer: 'Example Trading',
  issued: '2026-12-01',
  expires: '2027-12-01',
  maxUsers: 25,
  maxCompanies: 2,
  modules: ['inventory', 'sales'],
};

describe('licence file and signature', () => {
  it('accepts a licence signed with our key and refuses a changed one or another key', async () => {
    const ours = await keyPair();
    const other = await keyPair();
    const text = JSON.stringify(payload);
    const sig = await ours.sign(text);
    expect(await verifyLicence(text, sig, ours.pub)).toBe(true);
    expect(await verifyLicence(text.replace('"maxUsers":25', '"maxUsers":95'), sig, ours.pub)).toBe(false);
    expect(await verifyLicence(text, sig, other.pub)).toBe(false);
    expect(await verifyLicence(text, 'not base64!', ours.pub)).toBe(false);
    expect(await verifyLicence(text, sig, '')).toBe(false);
  });

  it('reads a file and says what is wrong with a bad one', async () => {
    const text = JSON.stringify(payload);
    const good = readLicenceFile(JSON.stringify({ format: LICENCE_FORMAT, licence: text, signature: 'c2ln' }));
    expect(good).toMatchObject({ ok: true, licence: text, signature: 'c2ln', payload: { maxUsers: 25, modules: ['inventory', 'sales'] } });
    expect(readLicenceFile('hello')).toEqual({ ok: false, problem: 'This is not a licence file' });
    expect(readLicenceFile(JSON.stringify({ format: 'other', licence: text, signature: 'x' }))).toEqual({
      ok: false,
      problem: 'This is not a licence file',
    });
    const noUsers = JSON.stringify({ ...payload, maxUsers: 0 });
    expect(readLicenceFile(JSON.stringify({ format: LICENCE_FORMAT, licence: noUsers, signature: 'x' }))).toEqual({
      ok: false,
      problem: 'The licence has no number of users',
    });
    const withCore = JSON.stringify({ ...payload, modules: ['core', 'sales'] });
    expect(readLicenceFile(JSON.stringify({ format: LICENCE_FORMAT, licence: withCore, signature: 'x' }))).toMatchObject({
      payload: { modules: ['sales'] },
    });
  });

  it('works out the state like the database: warning 30 days before, 14 days of grace, then read-only', () => {
    expect(licenceStateOn('2027-12-01', '2027-10-31')).toBe('ok');
    expect(licenceStateOn('2027-12-01', '2027-11-02')).toBe('warning');
    expect(licenceStateOn('2027-12-01', '2027-12-01')).toBe('warning');
    expect(licenceStateOn('2027-12-01', '2027-12-02')).toBe('grace');
    expect(licenceStateOn('2027-12-01', '2027-12-15')).toBe('grace');
    expect(licenceStateOn('2027-12-01', '2027-12-16')).toBe('read_only');
  });
});
