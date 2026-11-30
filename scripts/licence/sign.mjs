// Makes a licence file for a customer (documentation/plans/LICENCE_PLAN.md). Run by us, never on a customer server.
// Reads: the private key (PEM) from --key, outside this repository. Writes: the licence file to --out. Prints: the licence and the
// public key it matches (compare with the server's LICENCE_PUBLIC_KEY).
// Usage:
//   node scripts/licence/sign.mjs --key <private.pem> --out <customer.licence> --id L-2026-0001 --customer "Example Trading"
//     --expires 2027-12-01 --users 25 --companies 2 --modules inventory,purchasing,sales,finance,accounting [--issued 2026-12-01]
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const fail = (m) => {
  console.error(m);
  process.exit(1);
};
const need = ['key', 'out', 'id', 'customer', 'expires', 'users', 'companies', 'modules'];
for (const k of need) if (!args[k]) fail(`Missing --${k}. Needed: ${need.map((x) => `--${x}`).join(' ')}`);

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const keyPath = path.resolve(args.key);
if (keyPath.startsWith(repo + path.sep)) fail('Refused: the private key must never be inside the repository.');

const day = /^\d{4}-\d{2}-\d{2}$/;
const issued = args.issued ?? new Date().toISOString().slice(0, 10);
if (!day.test(args.expires) || !day.test(issued)) fail('Dates are YYYY-MM-DD.');
if (args.expires <= issued) fail('The expiry date must be after the issue date.');
const users = Number(args.users);
const companies = Number(args.companies);
if (!Number.isInteger(users) || users < 1 || !Number.isInteger(companies) || companies < 1) fail('--users and --companies are whole numbers of 1 or more.');
const modules = args.modules
  .split(',')
  .map((m) => m.trim())
  .filter((m) => m && m !== 'core');
if (!modules.every((m) => /^[a-z][a-z0-9_]{1,40}$/.test(m))) fail('--modules are module keys, for example inventory,sales.');

const licence = JSON.stringify({ licenceId: args.id, customer: args.customer, issued, expires: args.expires, maxUsers: users, maxCompanies: companies, modules });
const key = createPrivateKey(fs.readFileSync(keyPath));
const signature = sign(null, Buffer.from(licence, 'utf8'), key).toString('base64');
fs.writeFileSync(path.resolve(args.out), `${JSON.stringify({ format: 'erp-licence-1', licence, signature }, null, 2)}\n`);
const pub = createPublicKey(key).export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
console.log(`Licence written to ${path.resolve(args.out)}`);
console.log(licence);
console.log(`It matches LICENCE_PUBLIC_KEY=${pub}`);
