# Roles, Permissions and Approvals in Settings Plan

**Module key:** `core` (Settings; no new module)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's decisions (section 11)
**Owner:** Ben · **Reviewers:** erp-master, Grant (approval rules)
**Depends on modules:** core, every module that has permission keys
**Asked for by:** Ben, 3 Dec 2026: "roles should be customizable and editable" and "these need to be done in the new UI, along roles,
approvals and permissions in settings".

> **In short.**
> - Today every company has four fixed roles: owner, admin, member, viewer. Nobody can change what a role may do.
> - This plan lets each company **make its own roles** and **choose what each role may see and do**, in Settings, in the new UI.
> - Each company starts with ready-made roles (Owner, Admin, Accountant, Salesperson, Storekeeper, Member, Viewer). They can copy,
>   rename and change them. Owner cannot be changed or removed.
> - **Approvals** get one place in Settings: what needs approval, from which amount, how many people, and which roles may approve.
> - The rule "nobody approves their own" stays. Its three exceptions (D1, D1b, D1c) stay.
> - New setting: **picking a different salesperson on an order needs a manager's approval** (on by default).
> - The database checks every permission again, not only the screen. This is the largest part of the work (about 320 fixed-role checks in
>   `sql/` today, some are older versions of the same function). It is done one module at a time.
> - **Salesperson (report 7):** I recommend a "salesperson" mark on a member **now**, so report 7 does not wait. The mark becomes a
>   permission of the Salesperson role when roles arrive.
> - Nothing is built until Ben decides the questions in section 11.

---

## 1. Goal

A company owner decides who may do what. For example: "our accountant may post entries but not change prices"; "our salesperson may
make orders and see only sales". The owner does this in Settings, without asking us. Approvals follow the company's own rules.

## 2. Scope

**In (this version):**
- R1. Roles that a company makes, copies, renames, edits and removes. Names in Arabic and English.
- R2. Ready-made roles for each company (section 3.3). The four old roles become ready-made roles, so nothing changes for anyone on day one.
- R3. A permissions grid per role: one row per area (Stock, Sales, Purchasing, Money, Accounting, Reports, Settings …), one level per
  row (None, View, Create, Approve, Full). An "Advanced" view shows each permission key, for the rare case the levels do not fit.
- R4. Each member has one role. Owners and admins change it. Every change is in the audit log.
- R5. Approval rules in one Settings page (section 7).
- R6. "A different salesperson needs a manager's approval", a company setting, on by default.
- R7. The database checks the permission (not only the API). Done module by module (section 10).
- R8. Settings screens in the new UI (`apps/web/src/bx`), with Lab versions for Ben to vote on (section 6).

**Out (later):**
- Permissions per warehouse or per branch ("only warehouse A"). This needs a scope on each role. It comes after R1-R8.
- "Only their own records" (a salesperson sees only their own customers). The same reason: it needs a scope on records.
- More than one role for one person. One role is simpler to understand and to check.
- Approval chains in a fixed order (first the manager, then the finance manager). This version counts approvals: "two different people".

**Won't:**
- No change to the fixed rule that nobody approves their own (except D1, D1b and D1c, unchanged).
- The old UI gets no roles editor. It keeps working with the role names it shows today (Ben: this is new-UI work).

## 3. Data model

### 3.1 Tables

| Table | Column | Type | Null | Rules |
|---|---|---|---|---|
| `core_roles` | `id`, `org_id`, `created_at`, `updated_at`, `deleted_at` | | | standard |
| | `key` | text | no | unique per company; `owner`, `admin`, … for the ready-made ones |
| | `name_en`, `name_ar` | text | no | 1-60 characters |
| | `base` | text | no | `owner` / `admin` / `member` / `viewer`: the old role it stands for (section 10) |
| | `locked` | boolean | no | true only for Owner: it cannot be edited or removed |
| `core_role_permissions` | `org_id`, `role_id`, `permission_key` | | no | one row per granted key; the key must exist in the shared list |
| `memberships` | `role_id` | uuid | no (after backfill) | new column; the old `role` column stays, filled from the role's `base` |
| `core_approval_rules` | `id`, `org_id`, …standard | | | replaces `inv_approval_policies` (sql/011); its rows are copied over |
| | `doc_type` | text | no | `stock_request`, `adjustment`, `transfer`, `count`, `purchase_order`, `credit_note`, `debit_note`, `salesperson_change`, … |
| | `warehouse_id` | uuid | yes | as today in sql/011 |
| | `min_qty` | numeric | yes | from this quantity (today's measure) |
| | `min_amount_minor`, `currency` | bigint, char(3) | yes | from this amount (new) |
| | `required_approvals` | int | no | 1 to 3 different people |
| | `approver_role_ids` | uuid[] | yes | empty: anyone with the Approve level in that area |

All tables: `org_id`, row level security, `revoke all` then `grant select`, writes only through database functions, every change in
`audit_log`, and an isolation test. `memberships.role_id` is a new column on a table that may use column grants: its grant goes in
the same migration (the sql/095 lesson).

### 3.2 Who may change roles

- Only people with `core.roles.manage` (Owner and Admin by default).
- Nobody can give a role more than their own role has.
- Nobody can change their own role.
- A company always has at least one active Owner.

### 3.3 Ready-made roles for each company

| Role | Base | Default levels (short) |
|---|---|---|
| Owner | owner | Full everywhere. Locked. |
| Admin | admin | Full everywhere except "approve their own". |
| Accountant | member | Full in Accounting and Money; View in Sales, Purchasing, Stock. |
| Salesperson | member | Create in Sales (customers, orders); View in Stock levels; counts as a salesperson (report 7). |
| Storekeeper | member | Create in Stock (receive, issue, count); View in Purchasing and Sales orders. |
| Member | member | Same as today's member. |
| Viewer | viewer | Same as today's viewer. |

Existing members move to the ready-made role of the same name. Nobody gains or loses anything on day one.

## 4. Permissions

The permission keys already exist (`packages/shared/src/modules.ts`, about 96 keys, for example `sales.orders.create`). Today
`defaultPermissionsFor(role)` makes the list from the fixed role. After this plan, the list comes from the member's role in
`core_role_permissions`.

New keys:

| Key | Granted to by default | Allows |
|---|---|---|
| `core.roles.read` | Admin+ | See roles and their permissions |
| `core.roles.manage` | Owner, Admin | Make, edit and remove roles; give a member a role |
| `core.approvals.manage` | Owner, Admin | Edit approval rules |
| `sales.salesperson` | Salesperson | Counts as a salesperson on orders and in report 7 |
| `sales.orders.salesperson_change.approve` | Owner, Admin | Approve another salesperson on an order |

A **level** in the grid is a group of keys. For example, Sales "Create" = `sales.*.read` + `sales.orders.create` + `sales.notes.create`.
The groups are in shared code, so the API, the database and the screens use the same list.

## 5. API

| Method | Path | Permission | Body / query | Returns |
|---|---|---|---|---|
| GET | `/v1/core/roles` | `core.roles.read` | | roles with their keys and levels |
| POST | `/v1/core/roles` | `core.roles.manage` | names, copy from, keys | the new role |
| PATCH | `/v1/core/roles/:id` | `core.roles.manage` | names, keys | the role |
| DELETE | `/v1/core/roles/:id` | `core.roles.manage` | move members to: role id | soft delete |
| PATCH | `/v1/core/members/:id/role` | `core.roles.manage` | role id | the member |
| GET / PUT | `/v1/core/approval-rules` | `core.approvals.manage` (read: `core.roles.read`) | rules | rules |

Each one calls a database function with the person's own sign-in. Each change writes an audit row with the old and the new keys.
`requireTenant` reads the role's keys once per request (one more column in the same query, no extra round trip).

## 6. Screens (new UI only)

| Screen | Route | Permission | Notes |
|---|---|---|---|
| People | `/bx/settings/people` | `core.roles.read` | Members, their role, a role picker. Exists today as a sample. |
| Roles | `/bx/settings/roles` | `core.roles.read` | List of roles; "Copy", "Edit", "Remove". |
| Role editor | `/bx/settings/roles/:id` | `core.roles.manage` | The grid (areas × levels), Advanced keys, "who has this role". |
| Approvals | `/bx/settings/approvals` | `core.roles.read` | One row per document type: from which amount or quantity, how many people, which roles. Self-approval switches (D1c) here. |

**Lab first.** The Lab already has a sample roles grid (`bx/alt/settings`, versions D-I). Before any build, the Lab gets three
versions of the Role editor and two of Approvals, for Ben to vote on:
- Roles A: the grid with levels as words (today's sample, made editable).
- Roles B: one card per area, with a short "can / cannot" list in plain words.
- Roles C: "like this person" (pick a role to copy, then switch off what is not wanted).
- Approvals A: a table of rules. Approvals B: one sentence per rule ("Stock requests over 500 units need 2 people").

## 7. Business rules

1. **Nobody approves their own** (database rule, unchanged). Exceptions, unchanged: D1/D1b (the company has only one owner or admin)
   and D1c ("owners may approve their own", owners only, off by default). Each such decision is flagged and audited.
2. **The highest matching rule wins.** With no rule, one approval is enough (as today, sql/011).
3. **Amount limits** use minor units and the document's currency. A rule in EGP does not apply to a USD document (it is shown so).
4. **Approvers:** a person may approve when their role has the Approve level in that area, and, when the rule names roles, their
   role is one of them.
5. **Salesperson on an order.** By default the person who makes the order is the salesperson. Picking someone else is allowed. When
   the setting is on (default), the order waits for an approver with `sales.orders.salesperson_change.approve`. It cannot be
   approved by the person who asked. Until then the order cannot request stock.
6. A role change takes effect on the person's next request (the API reads it each time). No sign-out is needed.

## 8. Org settings this plan adds

- The roles themselves and their permissions.
- Approval rules, per document type.
- `salesperson_change_needs_approval` (on by default).
- `owner_self_approval` (exists, sql/077) moves to the Approvals page.

## 9. Tests

- A member of another company cannot read or change this company's roles, permissions, members or rules.
- A role without `sales.orders.create` is refused by the **database** (not only the API), for every converted module.
- Nobody can give more than they have; nobody can change their own role; the last Owner cannot be removed.
- Day-one check: every existing member has the same keys as before (a test compares the old `defaultPermissionsFor` result).
- Approval rules: amount and quantity limits, number of approvers, named roles, the self-approval exceptions.
- Salesperson change: waits for approval; the requester cannot approve it.

## 10. Rollout (phases)

**Why phases.** `sql/` has about 320 fixed-role checks today (`require_org_role(array['owner','admin'])` and the module guards;
some are older versions of the same function). Each one must be changed to check a permission key instead. Doing them all at once is too risky.

1. **Phase 1, roles and the API.** Tables, ready-made roles, backfill of members, the API reads keys from the role. The database
   still checks each role's `base` (owner/admin/member/viewer). Rule in this phase: the role editor lets you give **less** than the
   base allows, and the API enforces it; the editor greys out anything **more** than the base. So no role can do more than its base,
   and the database still blocks it.
2. **Phase 2, the database checks keys.** A new helper `core_require_permission('sales.orders.create')` replaces the role arrays,
   **one module at a time** (sales, then purchasing, stock, money, accounting, …). Each module is one migration with its own test.
   When a module is converted, the editor shows its full range.
3. **Phase 3, approval rules.** `core_approval_rules`, copy of `inv_approval_policies`, amount limits, named approver roles, the
   Approvals page. Each approval function reads the new table.
4. **Phase 4, the salesperson approval.** The setting and the order approval step (rule 7.5).

Each phase: dry run on live (rolled back), then erp-master applies; worklog entry; new-UI screens behind the Lab vote. Migration
numbers come from erp-master.

## 11. Open questions (for Ben; recommended option first)

**Decided by Ben, 3 Dec 2026:** Q1 = A (salesperson tick now, report 7 is built now); Q2 = A (seven ready-made roles);
Q3 = A (levels per area, Advanced single keys); Q6 = A (Lab designs first, then Phases 1-4). Still open: Q4 and Q5.

**Q1. Report 7 salesperson, before roles exist:**
- A (recommended): a "salesperson" mark on a member now (one small migration). Report 7 ships now. The mark becomes the
  `sales.salesperson` permission in Phase 1.
- B: report 7 waits until Phase 1 is built.

**Q2. Ready-made roles for each company:**
- A (recommended): the seven in section 3.3.
- B: only the four old ones (Owner, Admin, Member, Viewer); companies make the rest.

**Q3. How the role editor shows permissions:**
- A (recommended): levels per area (None, View, Create, Approve, Full), with an Advanced view of single keys.
- B: single keys only (a long list of switches).

**Q4. Approval amount limits:**
- A (recommended): quantity and amount, per document type.
- B: amount only.

**Q5. Who may approve:**
- A (recommended): anyone whose role has Approve in that area; a rule may name roles.
- B: a rule must always name the roles.

**Q6. Order of work:**
- A (recommended): Lab versions first (Ben votes), then Phase 1, 2, 3, 4.
- B: Phase 1 and Phase 2 for sales first, the Lab after.
