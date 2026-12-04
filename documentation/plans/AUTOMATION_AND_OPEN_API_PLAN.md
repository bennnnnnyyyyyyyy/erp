# Automation and Open API Plan: workflow builder, API keys, MCP connector

**Module key:** `automation` (new) and `core` (API keys)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's decisions (section 11)
**Owner:** Ben · **Reviewers:** erp-master, Grant (AI credits question)
**Source:** [20 Nov meeting](../planning/2026-11-20-bellvox-meeting-discussion.md), "Customisation" item 8 and "AI and chatbots";
Batch 3 of the meeting items (3 Dec). Related: [integrations plan](INTEGRATIONS_PLAN.md) (not yet approved).
**Depends on:** [roles plan](ROLES_PERMISSIONS_APPROVALS_PLAN.md) Phase 1 (a key's permissions are permission keys).

> **In short.**
> - **Workflow builder:** "when this happens, do that". For example: "when an invoice is 7 days overdue, send the customer a
>   WhatsApp and make a task for the salesperson". It **never posts and never approves** (Ben: drafts only).
> - **Open API:** admins make API keys. Each key has its own permissions and can be switched off. Any chatbot or program can then
>   read data and make **drafts**. A person approves.
> - **MCP connector:** Claude or ChatGPT connects to the ERP directly. Each person signs in with their own account. It can read and
>   make drafts only. Built after the API.
> - Three parts, in this order: API keys → MCP → workflow builder.
> - Nothing is built until Ben decides section 11.

---

## 1. Goal

The ERP works with other tools and does routine work by itself, without ever bypassing approvals.

## 2. Scope

**In (this version):**
- A1. **API keys.** Owners and admins make a key, give it a name, an end date and a set of permissions (no more than their own).
  The key is shown once. Keys can be switched off at once. Every call with a key is logged (who, what, when).
- A2. **Public API.** The existing `/v1` routes, called with a key instead of a person's sign-in. Only routes that read or make
  drafts are open to keys. Posting, approving, deleting and settings are never open to keys.
- A3. **MCP connector.** A small MCP server on our API. A person connects Claude or ChatGPT with their own sign-in (OAuth). Tools:
  search and read records, read reports, make a draft order, draft bill, draft invoice, task or note.
- A4. **Workflow builder.** A rule has one trigger, optional conditions and one or more actions.
  - Triggers: a record is created or changes status; a date passes (invoice overdue, batch expiring); a schedule (every Monday).
  - Conditions: field compare (amount over 10,000, customer group is "Wholesale").
  - Actions: send a WhatsApp / email / in-app message (through the existing outbox), make a task, make a draft (order, request),
    set a field (custom fields and notes only).

**Out (later):**
- Actions that call outside web addresses (webhooks out). They need signing and retries; after the first version is used.
- Branching flows (if / else trees). The first version is a straight list of actions.

**Won't:**
- No action posts to the books, issues an invoice, approves, moves stock or deletes. A key or a workflow can only prepare.
- No shared "master" key. Every key belongs to one company.

## 3. Data model

| Table | Main columns | Rules |
|---|---|---|
| `core_api_keys` | `org_id`, `name`, `prefix` (shown), `hash` (never the key), `permissions` text[], `created_by`, `expires_at`, `revoked_at`, `last_used_at` | the key is stored hashed; permissions ⊆ the maker's |
| `core_api_calls` | `org_id`, `key_id`, `method`, `path`, `status`, `at` | append-only; kept 90 days |
| `aut_rules` | `org_id`, `name`, `trigger` jsonb, `conditions` jsonb, `actions` jsonb, `enabled`, `run_as` (the person who made it), `deleted_at` | |
| `aut_runs` | `org_id`, `rule_id`, `record_ref`, `result`, `error`, `at` | append-only; one run per rule, record and day at most |

All tables: `org_id`, row level security, `revoke all` then `grant select`, writes through database functions, audit rows for keys
and rules, isolation tests.

**How a key works safely.** A key request is checked by the API (hash, not revoked, not expired, permission) and then runs the
database function **as the person who made the key**, limited to the key's permissions. If that person leaves the company, the key
stops. So the database re-check (ADR-0003) still applies, and the secret-key client is not used for key calls.

**How a workflow runs.** A scheduled job (like `jobs/outbox.ts`) finds due triggers and runs each action as the rule's `run_as`
person, through the same database functions. The job file is added to the master-key list in `agents.md` only for finding due
rules; Ben's yes is needed for that line.

## 4. Permissions

| Key | Granted to by default | Allows |
|---|---|---|
| `core.apikeys.manage` | Owner, Admin | Make, see and revoke API keys |
| `automation.rules.read` | Admin+ | See rules and their runs |
| `automation.rules.manage` | Owner, Admin | Make, change, switch off rules |
| `core.mcp.use` | every role (Owner can switch off) | Connect Claude or ChatGPT with one's own sign-in |

## 5. API

| Method | Path | Permission |
|---|---|---|
| GET / POST / DELETE | `/v1/core/api-keys` | `core.apikeys.manage` |
| GET | `/v1/core/api-keys/:id/calls` | `core.apikeys.manage` |
| GET / POST / PATCH / DELETE | `/v1/automation/rules` | read / manage |
| GET | `/v1/automation/runs` | `automation.rules.read` |
| (MCP) | `/mcp` | the person's own sign-in and `core.mcp.use` |

A published API reference (OpenAPI) lists only the routes open to keys.

## 6. Screens (new UI)

| Screen | Where |
|---|---|
| Settings → API keys | list, "New key" (name, end date, permission levels per area), "Revoke", recent calls |
| Settings → Connect AI (MCP) | how to connect Claude or ChatGPT; who has connected; "Disconnect" |
| Automation → Rules | list; a rule editor: When … / If … / Then …, in plain sentences; "Test on a past record"; run history |

Lab first: two versions of the rule editor (sentence builder; step cards).

## 7. Business rules

1. A key or a workflow never has more permission than the person behind it.
2. A draft made by a key, MCP or a workflow is marked with its source ("Made by rule: Overdue reminder").
3. Messages from workflows go through the outbox, so the company's sending limits and opt-outs still apply.
4. A rule that fails 5 times in a row is switched off and its maker is told.
5. Loops are blocked: an action made by a rule does not trigger the same rule.

## 8. Org settings this plan adds

API keys, the MCP switch per role, the workflow rules.

## 9. Tests

Isolation for every table; a key cannot reach a posting or approval route; a key stops when its maker leaves or is revoked; a key's
permissions cannot exceed its maker's; workflow actions refuse posting and approval; loop guard; the route permission test covers the
new routes; the master-key boundary test covers the new job.

## 10. Rollout

API keys (A1-A2) → MCP (A3) → workflow builder (A4). Each: plan details, Lab vote for its screens, migration (numbers from
erp-master), dry run, erp-master applies, worklog.

## 11. Open questions (recommended first)

**Q1. Order of work:**
- A (recommended): API keys first, then MCP, then the workflow builder.
- B: workflow builder first (it shows best in a demo).

**Q2. What may an API key do?**
- A (recommended): read, and make drafts only.
- B: also approve and post, if the owner allows it (against the 20 Nov decision "drafts only").

**Q3. First workflow actions:**
- A (recommended): send a message, make a task, make a draft, set a custom field.
- B: messages and tasks only.

**Q4. AI credits or each company's own key** (for MCP and the assistant): Grant decides; until then, each company's own key.
