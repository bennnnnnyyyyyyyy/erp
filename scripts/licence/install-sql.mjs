// For installing an on-premises server (documentation/plans/LICENCE_PLAN.md): turns a licence file into the one SQL line that switches
// the licence on for that server and stores the first licence (core__install_licence, sql/119), run once by the installer as the
// database owner, before the first company is made. Later licences are uploaded by an owner in Settings, Licence.
// Reads: the licence file. Writes: nothing (prints the SQL).
// Usage: node scripts/licence/install-sql.mjs <customer.licence> | docker compose exec -T db psql -U postgres -d postgres
import fs from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('Usage: node scripts/licence/install-sql.mjs <customer.licence>');
  process.exit(1);
}
const f = JSON.parse(fs.readFileSync(file, 'utf8'));
if (f.format !== 'erp-licence-1' || typeof f.licence !== 'string' || typeof f.signature !== 'string') {
  console.error('This is not a licence file.');
  process.exit(1);
}
const quote = (s) => `'${s.replace(/'/g, "''")}'`;
console.log(`select public.core__install_licence(${quote(f.licence)}, ${quote(f.signature)});`);
