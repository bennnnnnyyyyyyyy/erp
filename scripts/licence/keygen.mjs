// Makes the licence signing key pair (documentation/plans/LICENCE_PLAN.md). Run by us, never on a customer server.
// Writes: the private key (PEM) to the path given, which must be outside this repository. Prints: the public key (base64 of the 32 raw
// bytes) for LICENCE_PUBLIC_KEY. Keep the private key safe (who holds it: on-prem plan, open question 5); anyone with it can make
// licences.
// Usage: node scripts/licence/keygen.mjs <path/outside/the/repo/licence-private.pem>
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = process.argv[2];
if (!out) {
  console.error('Usage: node scripts/licence/keygen.mjs <path outside the repository>/licence-private.pem');
  process.exit(1);
}
const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const target = path.resolve(out);
if (target === repo || target.startsWith(repo + path.sep)) {
  console.error('Refused: the private key must never be inside the repository. Choose a path outside it.');
  process.exit(1);
}
if (fs.existsSync(target)) {
  console.error(`Refused: ${target} exists. Never overwrite a signing key.`);
  process.exit(1);
}
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
fs.writeFileSync(target, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
const raw = publicKey.export({ type: 'spki', format: 'der' }).subarray(-32);
console.log(`Private key written to ${target} (keep it safe, never commit it).`);
console.log(`LICENCE_PUBLIC_KEY=${raw.toString('base64')}`);
