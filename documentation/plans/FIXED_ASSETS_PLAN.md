# Fixed Assets Plan: register, depreciation, disposal

**Module key:** `assets` (new; table prefix `fa_`)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's and Grant's decisions (section 11)
**Owner:** Ben · **Reviewers:** Grant (accounting rules), erp-master
**Source:** [20 Nov meeting](../planning/2026-11-20-bellvox-meeting-discussion.md) ("fixed-asset depreciation: a separate
module"); [accounting plan](ACCOUNTING_PLAN.md) item 11; [VAT plan](VAT_PLAN.md) (capital purchases); checklist backlog.
**Depends on:** accounting (journal posting, periods), purchasing (supplier bills), VAT.

> **In short.**
> - Companies own vans, machines and laptops. Today a bought machine is booked as an expense. That is wrong for the books and for
>   tax.
> - This module keeps a **list of assets**, works out **depreciation every month**, and posts it to the books after approval.
> - It also handles **selling or scrapping** an asset (the gain or loss is posted).
> - Egypt first: the Egyptian Accounting Standard 10 (straight line by default) for the books. Tax depreciation rates from the
>   income tax law are a later step.
> - Nothing is built until Ben and Grant decide section 11.

---

## 1. Goal

The owner and the accountant see what the company owns, what it is worth now, and the monthly depreciation, posted correctly.

## 2. Scope

**In (this version):**
- F1. Asset groups (Vehicles, Machinery, Computers, Furniture, Buildings), each with its accounts (asset, accumulated depreciation,
  depreciation expense, gain/loss on disposal) and a default useful life and method.
- F2. Assets: name, group, cost, date in use, useful life (months), salvage value, method (straight line; reducing balance),
  location / warehouse, person responsible, serial number, attachments and notes.
- F3. Add an asset from a supplier bill line ("This is a fixed asset"), or by hand with an opening value (for companies starting
  with old assets).
- F4. Monthly depreciation run: works out every asset's amount, shows a draft entry, needs approval (not by its maker), then posts
  one journal entry. A closed period cannot be run.
- F5. Disposal: sell or scrap; posts the gain or loss and stops depreciation.
- F6. Reports: asset register, depreciation schedule, movements for the year (opening, additions, depreciation, disposals, closing).

**Out (later):**
- Tax depreciation (income tax law rates) next to book depreciation.
- Revaluation, impairment, splitting an asset, leases (IFRS 16).

**Won't:**
- No depreciation posted without approval.

## 3. Data model

| Table | Main columns |
|---|---|
| `fa_groups` | `org_id`, names (ar/en), account ids (4), default life, default method |
| `fa_assets` | `org_id`, `number` (`FA-2026-00001`), names, `group_id`, `cost_minor`, `currency`, `in_use_on`, `life_months`, `salvage_minor`, `method`, `status` (`active`, `disposed`), `source_bill_line_id`, `deleted_at` |
| `fa_runs` | `org_id`, `period` (month), `status` (`draft`, `submitted`, `approved`, `posted`, `rejected`), `entry_id`, `requester_id`, `decided_by` |
| `fa_run_lines` | `org_id`, `run_id`, `asset_id`, `amount_minor` |
| `fa_disposals` | `org_id`, `asset_id`, `on`, `kind` (`sale`, `scrap`), `proceeds_minor`, `gain_loss_minor`, `entry_id` |

All tables: `org_id`, row level security, `revoke all` then `grant select`, writes through database functions, audit rows, isolation
tests. Money in minor units with the company currency. Migration: `sql/NNN_fa_assets.sql` (number from erp-master).

## 4. Permissions

| Key | Granted to by default | Allows |
|---|---|---|
| `assets.assets.read` | Viewer+ | See assets and reports |
| `assets.assets.manage` | Accountant, Admin, Owner | Add and change assets, groups |
| `assets.depreciation.run` | Accountant, Admin, Owner | Prepare a run, submit a disposal |
| `assets.depreciation.approve` | Admin, Owner | Approve a run or a disposal (not their own) |

## 5. API

Usual list, read, create and update routes under `/v1/assets/...`; `POST /v1/assets/runs` (prepare), `POST /v1/assets/runs/:id/submit`,
`POST /v1/assets/runs/:id/decide`, `POST /v1/assets/:id/dispose`. Each change is in the audit log.

## 6. Screens (new UI, Accounting area)

Asset register (list + record page), Asset groups (Settings), Monthly depreciation (prepare → approve → posted), Disposal dialog,
Reports. Lab first for the register and the monthly run.

## 7. Business rules and a worked example

- Straight line: (cost − salvage) ÷ life in months, from the month after the date in use (Grant to confirm: that month or the next).
- Example: a van costs EGP 600,000, salvage EGP 60,000, life 60 months → EGP 9,000 a month. After 24 months the book value is
  600,000 − 216,000 = EGP 384,000. Sold for EGP 400,000 → gain EGP 16,000.
- Entry each month: Dr depreciation expense / Cr accumulated depreciation.
- Rounding: whole minor units each month; the last month takes the remainder, so the total equals cost − salvage exactly.
- The VAT on a capital purchase follows the VAT plan's rule for capital goods (Grant to confirm).

## 8. Org settings this plan adds

Asset groups and their accounts; the default method; whether depreciation starts in the month of use or the next month.

## 9. Tests

Isolation; the schedule sums to cost − salvage; no run in a closed period; approval not by the maker; disposal gain/loss; the
statements show the asset at book value.

## 10. Rollout

Plan approval (Ben + Grant) → migration, dry run, erp-master applies → API → new UI → worklog. Chart of accounts: the needed
accounts are added to every company's chart with the same method as sql/127.

## 11. Open questions (recommended first)

**Q1. Methods in the first version:**
- A (recommended): straight line and reducing balance.
- B: straight line only.

**Q2. When depreciation starts:**
- A (recommended): the month after the asset is put in use.
- B: the same month (a full month), or by days.

**Q3. Tax depreciation (income tax law) next to book depreciation:**
- A (recommended): later, after the book side is used.
- B: in the first version.
