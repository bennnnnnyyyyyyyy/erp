# Licence for on-premises servers — build plan (on-prem step 2)

**Status:** being built (Ben, 30 Nov 2026: "go license"). **Decisions from:** the on-prem plan
[`../planning/2026-11-19-on-prem-deployment-plan.md`](../planning/2026-11-19-on-prem-deployment-plan.md) sections 2 and 5 (Ben, 19 Nov).
**Migration:** `sql/119_core_licence.sql`, test `sql/tests/116_core_licence.sql`. **Depends on:** core.

> **In short**
> - A licence is a signed file. We sign it; the customer's owner uploads it in Settings → Licence.
> - It only applies on an on-premises server. The installer switches it on. The cloud never uses a licence and is never limited.
> - The licence sets: an expiry date, the most users, the most companies, and the modules.
> - 30 days before the expiry date, owners and admins see a warning. After the expiry date there are 14 days of grace with a
>   stronger warning. Then the server is read-only: people can sign in, look, print and export, but can not save anything new.
>   A new licence file ends this at once.
> - The database keeps the limits. The API checks our signature. A licence changed by even one character stops working.

## 1. The file

```json
{ "format": "erp-licence-1",
  "licence": "{\"licenceId\":\"L-2026-0001\",\"customer\":\"Example Trading\",\"issued\":\"2026-12-01\",\"expires\":\"2027-12-01\",\"maxUsers\":25,\"maxCompanies\":2,\"modules\":[\"inventory\",\"purchasing\",\"sales\",\"finance\",\"accounting\"]}",
  "signature": "<Ed25519 signature of the licence text, base64>" }
```

- `licence` is the licence as text. The signature is over exactly that text, so nothing depends on how JSON is spaced.
- `modules`: module keys. `core` is always on and is never listed.
- `serverId` (tie a licence to one server) is not in this version: there is no stable server identity yet.

## 2. Signing

- `scripts/licence/keygen.mjs` makes a key pair. `scripts/licence/sign.mjs` signs a licence. Both are run by us, never on a customer
  server.
- **The private key is never in the repo or on a customer server.** The scripts read it from a path given on the command line.
- The public key: the API reads `LICENCE_PUBLIC_KEY` (base64, 32 bytes). Before the first real licence, Ben decides who holds the
  private key (on-prem plan, open question 5); its public key then goes into the product build. Without a public key an on-prem
  server can not accept any licence (it stays read-only).

## 3. Database (`sql/119`)

| Object | What it does |
|---|---|
| `core_licence` | One row for the whole server (not per company: the limits count across all companies). `required` (on-prem), the licence text and signature, and the parsed fields (id, customer, expiry, users, companies, modules). No `org_id`: this is the installation's own setting, not business data. RLS on, no policies, no grants: users read it only through `core_licence_status()`. |
| `core_licence_status()` | Any signed-in member: required or not, the state, the limits, how many users and companies are in use, and the text and signature (so the API can check the signature with the person's own sign-in). |
| `core_import_licence(text, signature)` | Owners only. Refused when the server does not use a licence (the cloud). Checks the fields; saves; writes the audit log (`organization.licence_imported`, before and after). The API checks the signature before it calls this. |
| `core__install_licence(text, signature)` | The installer only (no grant to users): switches the licence on for this server and saves the first file. |
| Limits | A new active member past `maxUsers` (people counted once across all companies) is refused (`LICENCE_LIMIT`). A new company past `maxCompanies` is refused. A module not in the licence stays switched off (company set-up switches on every module; the API says why when a person tries). |
| Read-only | When the licence is required and is missing, or 14 days after its expiry date, `audit_log` refuses every new row except a licence import (`LICENCE_READ_ONLY`). Every change writes an audit row in the same transaction (agents.md), so nothing new can be saved anywhere. |

States: `not_required` (cloud), `missing`, `ok`, `warning` (30 days or less before expiry), `grace` (expired, up to 14 days),
`read_only`.

## 4. API

- `GET /v1/core/licence`: the state for the screen (any member; owners and admins see the limits and usage).
- `PUT /v1/core/licence`: owners. Body: the file's text. Checks the format and our signature, then calls `core_import_licence`.
- The API checks the stored licence's signature when it changes (cached). A bad signature makes the server read-only like an expired
  licence. Changes (anything but GET) are refused early with a plain message while read-only; the database refuses again.
- The session carries the licence state, so the screens can show the banners.

## 5. Screens

- **Settings → Licence** (owners and admins): customer, licence number, expiry date, users used of the most, companies used of the
  most, the modules, and "Upload a new licence file". Only on a server that uses a licence.
- **Banners:** from 30 days before the expiry date (owners and admins), in the grace days (everyone), and when read-only (everyone,
  "This server is read-only: the licence has expired. You can still look, print and export. Ask your owner to upload a new licence.").
- Arabic and English.

## 6. Tests

SQL test 116: not required = no limits; import refused in the cloud; installer switch; owner import audited, member refused; users,
companies and module limits; states by date; read-only blocks a posting and lets a licence import through. API tests: signature
good, changed text, wrong key, bad format; read-only refusal. Web: the screen and banners in the sample build.

## 7. Not in this step

Docker Compose, install and update scripts (on-prem steps 1 and 4); `serverId`; pricing; the EULA (lawyer).
