# Agent Instructions — {{PRODUCT_NAME}}

This repository is {{PRODUCT_NAME}}: a general-purpose, modular, multi-tenant ERP for SMEs, Egypt first
(other markets later, as settings). It is built to cover every business track, one module at a time:
the first warehouse, stock and accounting capabilities are built; next come broader inventory workflows
and the connected business tracks. Its rules across all
tracks: approvals that really block the action in the database, an append-only audit log, and a
messaging layer so approvals and tasks can happen over WhatsApp and voice. It is sold to other
companies from day one. Every design choice must survive the question "what happens when a second
customer signs up?"

It is **not** an internal tool for any one company. A new track (for example CRM or HR) is added as its
own module, only once it has an approved plan.

The live path is a Cloudflare Worker API in `apps/api/` and a React frontend in `apps/web/`, sharing
types from `packages/shared/`, backed by Supabase Postgres. Migrations live in `sql/`.

## Documentation and planning

- **Multi-agent collaboration**: humans and AI agents (Claude, Codex, Antigravity, Cursor) co-develop this repo. Follow the folder authorities in [`documentation/README.md`](documentation/README.md) to prevent context drift.
- Keep plans, research, operational notes, architecture and worklogs under `documentation/` (`architecture/`, `plans/`, `planning/`, `research/`, `operations/`, `reference/`, `reviews/`).
- Before editing, identify the relevant files and read them along with the applicable plan, architecture decisions and relevant worklog entries. Batch independent reads. If exploration reveals another relevant file, read it before editing.
- **Competitor research** (studying an existing system to learn what it does) goes in `documentation/research/<system-slug>/`, copied from `documentation/research/_TEMPLATE/`. Record what the system does, never copy its code, assets, branding or copy text. See [`documentation/research/README.md`](documentation/research/README.md). Our written teardowns are committed; screenshots, exports and imported files under `research/` are git-ignored (licensing) and stay local.
- A module is not built until it has an approved plan in `documentation/plans/` (start from [`MODULE_PLAN_TEMPLATE.md`](documentation/plans/MODULE_PLAN_TEMPLATE.md)) and an entry in [`checklist.md`](documentation/plans/checklist.md).
- Significant fixes, schema changes, migrations and architectural work must add a dated section to [`documentation/operations/WORKLOG.md`](documentation/operations/WORKLOG.md) with **Objective**, **Actions Completed**, **Database / System Result**, and **Safety Status**.
- Architectural decisions that are hard to reverse get an ADR in `documentation/architecture/decisions/`.
- Keep active planning documents in sync as implementation decisions are made. Use relative links and check that new links resolve.
- Consult the worklog before assuming state. If it is not in the worklog, it has not been run or deployed.

## Multi-tenancy and sellability rules (non-negotiable)

- Every business table has `org_id uuid not null references organizations(id)` and row level security, **and has isolation tests** (a user in another organization cannot read or change its rows). No exceptions for "internal only" tables.
- Never hardcode a customer's name, logo, currency, time zone, tax rule or workflow. Put them in organization settings or seed data. Default currency is EGP, but it is a setting.
- Every API route resolves the caller's organization and checks a permission (`requirePermission('module.action')`) before touching data. The route check is for early rejection; the database re-checks.
  Three routes are deliberate exceptions (session bootstrap `GET /v1/core/session`, the caller's own `POST /v1/core/me/language`, and
  `GET /v1/core/people`, the names of the caller's own company's members); `apps/api/test/route_permissions.test.ts` fails on any other
  route without a permission check, so a new exception needs Ben's yes and a line there with its reason.
- Modules are switched on per organization (`org_modules`). New features belong to a module; the core stays small.
- Money is stored as integer minor units (`bigint`) plus an ISO 4217 currency code. Timestamps are `timestamptz` in UTC.
- Business records are soft-deleted (`deleted_at`) and changes are written to the append-only `audit_log`.
- Every new business table: `revoke all` from `anon` and `authenticated`, then `grant select` only (writes go through database functions, ADR-0003). Do not rely on `revoke insert, update, delete` alone: TRUNCATE, REFERENCES and TRIGGER must go too (found in sql/001, fixed in sql/004).
- Arabic and English from the first screen: no hard-coded UI strings, logical CSS properties (RTL-safe).

## Stock, approval and audit rules (non-negotiable)

- **Every stock movement and every approval writes to the audit log**, in the same database transaction as the change. A change must not be able to exist without its audit row.
- **Approvals are enforced in the data layer, not only in the UI.** An outgoing stock movement can only be posted by the database function that checks the request is approved and that the approver is not the requester (one exception, decisions D1 and D1b with the owner's explicit yes: a stock request, stock adjustment, transfer, count or credit/debit note may be self-approved only while the company has no other active owner or admin; it is flagged `self_decided` and marked in the audit log; `sql/063`, `sql/065`). Decision D1c (Ben, 10 Nov 2026): a company may also
  switch on "owners may approve their own" (owners only, off by default, audited); each such decision is flagged and marked the same way
  (`sql/077`). Admins and members never approve their own unless they are the only owner or admin. Direct inserts into the stock ledger are revoked for application roles.
- **Stock is a ledger.** Quantities come from append-only movements; balances are changed only by the posting functions.
- **Approval channels are abstracted.** In-app, WhatsApp and voice all submit the same decision to the same function. A channel never changes stock by itself.
- Mutations go through Postgres functions called with the caller's own JWT. The secret-key client is limited to provisioning, webhook ingestion and scheduled jobs, and must not be imported by request routes.
- **Master-key exceptions (Ben, 11 Nov 2026).** The secret-key client bypasses every company boundary, so each file allowed to use it is
  listed here and in `apps/api/test/boundaries.test.ts` (`ADMIN_DB_ALLOWED`); a new one needs Ben's explicit yes and a line below.
  - *No person waiting* (webhooks and jobs): `jobs/outbox.ts`, `jobs/fx.ts`, `lib/channels/*.ts` (delivery), `lib/whatsappInbound.ts`,
    `lib/telegramInbound.ts`, `lib/store/shopify.ts`, and the callback parts of `lib/payments/links.ts` and `lib/shipping/bosta.ts`.
    HR & payroll app (Ben, 20 Nov 2026; sql/102): `lib/hr/hrWebhook.ts` (finds the company only by our own connection id and checks
    the HMAC signature first; it only asks for a read) and `jobs/hrSync.ts` (the scheduled read, each company with its own key, each
    page written to that company only). No route may import either (`boundaries.test.ts`).
    Tax Authority sending (Ben, 2 Dec 2026; sql/128): `jobs/etaSend.ts` (the scheduled send and status check, each company with its
    own ETA login, each answer recorded for that company only) and `lib/etaInbound.ts` (ETA's callback: finds the company only by our
    own connection id and checks its ApiKey first). No route may import either (`boundaries.test.ts`).
    Webhooks act only after their signature or secret is verified, and find the company through our own reference, never the body alone.
  - *A person is waiting* (each confines itself to that person's company):
    - `lib/authAdmin.ts`: Supabase Auth account calls from the member routes, only after a database function has approved the action.
    - `lib/payments/links.ts` `attachProviderAddress`: the link is first created with the person's own sign-in; the key is then read
      only for that link, only while it is under five minutes old and has no address yet (`fin__link_credentials`).
    - `lib/shipping/bosta.ts` `createBostaDelivery`: the shipment is loaded with the person's own sign-in; the key is read only for that shipment.
    - `lib/aiService.ts` (assistant, voice notes) and `lib/integrationChecks.ts` ("Check connection", owners and admins): the company is
      `c.var.tenant.orgId`, from the sign-in; Check connection makes one harmless call and never returns or logs a key.
    - `jobs/outbox.ts` "send now" (messages, tasks): only the signed-in company's queue.
  - Guards: `boundaries.test.ts` fails if any other file imports the client, if a route calls these with any company other than the
    signed-in one, or if a route that reaches master-key code reads a company id from the URL, query or body.

## Competitors and licensing

- **Study competitors' behaviour only. Never copy their code**, including by reading and porting it. Many are GPL, AGPL or LGPL (for example ERPNext, Odoo Community) and copying can force our code under their licence.
- Mark research claims as seen, documented or claimed, and keep unconfirmed items marked until a trial settles them.

## Safety and implementation rules

- State assumptions before coding and make surgical changes only in files relevant to the request.
- Don't add session-specific notes to agent instructions. If a mistake reveals a lasting instruction gap, describe the cause accurately and propose a focused rule; promote it only when the pattern recurs or the failure was high-impact. Put project history in its existing documentation home.
- Do not give estimates of your own accord. When asked, check how fast things were actually coded in this project and estimate based upon that.
- Never run `DROP`, `TRUNCATE`, broad `DELETE`, bucket destruction or production mutations without explicit user consent and a verified target.
- Preserve append-only audit behavior. Prefer reviewed SQL migrations and local verification before any production schema change. Migrations are numbered, rerun-safe, and end with read-only verification queries.
- Do not drive a browser against the live app or a person's session without asking first: give the user the URL and ask them to test manually. The headless CI smoke test of the sample build (`apps/web/e2e`, run by `ci-deploy.yml`) is exempt and must stay.
- **No personal or third-party material in the repo** (audit 11 Nov 2026, P1): never commit people's emails, phone numbers, addresses,
  correspondence, exports or competitor files, not even into `documentation/archive/`. Moving a file does not remove it from git
  history. Private drafts stay outside the repo; binaries in the archive are git-ignored. An "accepted risk" gets a review date.
- Keep secrets out of source, logs, plans and worklogs. Do not modify `.env`, `.dev.vars`, deployed secrets or production data unless explicitly asked.
- Never author a commit. Finish the work, then the user will handle the commit and pushing to main.

## Repository boundaries

- API, auth and tenancy enforcement: `apps/api/`.
- Frontend: `apps/web/`.
- Shared types, permission keys, module manifests and validation schemas: `packages/shared/`.
- Database migrations and schema references: `sql/`.
- One-off and operational scripts: `scripts/`.
- Documentation: `documentation/` only (the repo root keeps `README.md`, `PRODUCT_BRIEF.md`, `agents.md`, `CLAUDE.md`, `PLANS.md`).

Module conventions: `apps/api/src/modules/<key>`, `apps/web/src/modules/<key>`, `packages/shared/src/modules/<key>`, `sql/NNN_<key>_*.sql`, tables prefixed by module (see prefix table in the technical plan).

## Environment and tooling

- Windows 10. Use PowerShell by default; `cmd.exe` and `cmd /c` are also permitted when a tool or executable requires them. Do not request administrator privileges.
- The system PATH may not be configured. Node lives at `C:\Users\ben.arthur\node-v24.14.1-win-x64\` and Git at `C:\Users\ben.arthur\PortableGit\bin\`; use absolute executable paths if a command is not found.
- No administrator privileges are available; never request elevation.
- npm workspaces: run `npm install` at the repo root. Use `npm run <script> -w apps/api` (or `apps/web`, `packages/shared`) for one package.
- **Never run `npm install` (or `npm ci`, `npm uninstall`, or any command that writes `node_modules`) inside a git worktree** (for
  example `.claude/worktrees/<name>`). A worktree inside the repo has no `node_modules` of its own: Node and npm resolve to the main
  checkout's, so an install from the worktree rewrites the main checkout's packages, and a failed one leaves them broken (10 Nov 2026: a
  failed install emptied a package and broke every test and the dev server until `npm install` was rerun in the main checkout). To add a
  dependency, prefer the platform (for example the browser's `DecompressionStream`, `crypto.subtle`) or ask the human to install it in the
  main checkout. Running scripts (`npm run`, `npm test`) from a worktree is fine.

## Verification handoff

- Use `rg` first for code searches.
- Before handing off, run `npm run typecheck` and `npm test` at the root. Do not claim deployment or production verification unless it actually happened.
- Summarize changed files, checks run, database impact, and any manual deployment or browser steps still required.

## Don't forget to update the worklog!
