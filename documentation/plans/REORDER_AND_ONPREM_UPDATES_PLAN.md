# Reorder Points and On-prem Updates Plan

**Module keys:** `inventory` (reorder points) and on-prem tooling (`scripts/onprem`)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's decisions (section 11)
**Owner:** Ben · **Reviewers:** erp-master
**Source:** [20 Nov meeting](../planning/2026-11-20-bellvox-meeting-discussion.md) ("Low stock" and "On-prem"); Batch 3 of the
meeting items (3 Dec). Builds on [low stock and expiry plan](LOW_STOCK_AND_EXPIRY_PLAN.md) (the reorder formula is already there,
not built) and [licence plan](LICENCE_PLAN.md) and [on-prem deployment plan](../planning/2026-11-19-on-prem-deployment-plan.md) (steps
4-5 not built).

> **In short.**
> - Two small, separate parts in one file.
> - **Part 1, reorder points:** the ERP suggests when to reorder each item: daily use × supplier lead time + safety stock. A person
>   accepts the suggestion or types their own. The low stock pop-up and "Items to restock" then use it.
> - **Part 2, on-prem updates:** a customer's admin sees "a new version is ready", approves it, the server takes a backup first, then
>   updates, and rolls back by itself if the update fails.
> - Nothing is built until Ben decides section 11.

---

## Part 1: Reorder points

### 1. Goal
Low stock warnings fire at the right time for each item, not at a guessed number.

### 2. Scope
- R1. A suggested reorder point and maximum per item and warehouse, from the last 90 days of use and the supplier lead time (the
  formula in the low stock plan, §2: lead time = average days from order to receipt in the last 12 months, 7 days if never bought;
  safety stock = 7 days of use, a company setting).
- R2. "Accept suggestion" for one item or many; or type a number. The accepted number is stored; the suggestion is only shown.
- R3. A nightly refresh of the suggestions (read-only, no stock change).
- R4. The pop-up and "Items to restock" use the stored reorder point; the suggested order quantity = maximum − (on hand + on order).
- Out: seasonality and the sales forecast in the formula (later, from `rpt_sales_forecast`).

### 3. Data model
`inv_reorder_levels` (`org_id`, `item_id`, `warehouse_id`, `reorder_point`, `max_level`, `source` (`suggested`, `typed`), `set_by`,
`set_at`) and `inv_reorder_suggestions` (same keys, `daily_use`, `lead_days`, `safety_days`, `suggested_point`, `suggested_max`,
`computed_at`). Org setting `safety_stock_days` (default 7). Usual rules: `org_id`, RLS, revoke all + grant select, writes through
functions, audit for accepted levels, isolation test. Check first whether today's low-stock level (sql/106) is per item; if so, the
new table replaces it with a copy of the old values.

### 4. Permissions
Existing inventory settings permission (owners, admins; the low stock plan §4) to accept or type levels; read for everyone who sees stock.

### 5. Screens (new UI)
Stock → Reorder levels: a list with on hand, suggested, current, "Accept", "Accept all shown". Lab first.

### 6. Worked example
Sells 12 a day, lead time 5 days, safety 7 days → reorder point 12 × (5 + 7) = 144. Maximum = reorder point + 30 days of use = 504.

## Part 2: On-prem updates

### 1. Goal
A customer's server is updated safely, only when its admin says yes.

### 2. Scope
- U1. Release images built by CI with a version number and a signed release note (on-prem step 5).
- U2. The server checks for a new version when it checks its licence (already planned) and shows "Version 1.4 is ready" to owners
  and admins, with the release note in Arabic and English.
- U3. "Update now" or "Update tonight at 02:00". Before updating: a full database backup (`scripts/onprem/backup.sh`) and a copy of
  the current images.
- U4. The update applies the new migrations in order, starts the new images, and runs a health check. If anything fails, it restores
  the backup and the old images, and tells the admin.
- U5. A history of updates (who approved, when, result).
- Out: automatic updates without approval (Ben: the admin approves).

### 3. Data model and permissions
An `onprem_updates` table on the customer's server only (`version`, `approved_by`, `approved_at`, `started_at`, `result`, `backup_file`).
Permission: `core.updates.approve` (owners, admins). The update runner is a small service in the Docker setup, outside the API.

### 4. Tests
A test update and a forced failed update on the on-prem test VM (needs the ERP's own VM, still waiting): the failed one must roll back
with no data lost.

## 11. Open questions (recommended first)

**Q1. Reorder points per warehouse or per company?**
- A (recommended): per item and warehouse.
- B: per item for the whole company.

**Q2. Accepting suggestions:**
- A (recommended): a person accepts them (one or many at once).
- B: the ERP applies them by itself every night.

**Q3. On-prem update timing:**
- A (recommended): the admin picks "now" or "tonight"; a backup always runs first.
- B: "now" only.
