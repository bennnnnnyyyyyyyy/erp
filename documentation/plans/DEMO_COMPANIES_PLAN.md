# Demo Companies Plan: grocery, chemicals and a "Load demo company" button

**Module key:** `core` (seed data and one setup action; no new module)
**Status:** `[📝 Draft / RFC]`, waiting for Ben's decisions (section 11)
**Owner:** Ben · **Reviewers:** erp-master, Chris (what a buyer should see)
**Source:** [20 Nov meeting](../planning/2026-11-20-bellvox-meeting-discussion.md), "Demo companies"; Batch 3 of the meeting
items (3 Dec).
**Depends on:** stock value brackets and expiry warnings ([low stock and expiry plan](LOW_STOCK_AND_EXPIRY_PLAN.md), parts B and C),
so the grocery demo can show "your tomatoes lost 20% of their value".

> **In short.**
> - Chris wants a buyer to see **a real business**, not empty screens.
> - Two new sample companies, built like Demo Cosmetics Factory: **Fresh grocery** (fruit and vegetables: short expiry, daily sales,
>   stock losing value) and **Chemicals trading** (batches, hazardous storage, big B2B orders, long payment terms).
> - A **"Load demo company"** button: anyone can make their own private copy of a sample company in one click, to try the ERP safely.
> - Lesson from Demo Cosmetics (3 Dec): the seed faked production, so the cost of goods was counted twice. The new seeds post
>   **only through the app's own functions**, so their books are right and have audit rows.
> - Nothing is built until Ben decides section 11.

---

## 1. Goal

A salesperson can show a full year of a believable business in a 10-minute demo, in the industry the buyer knows. A buyer can try it
alone without breaking anything real.

## 2. Scope

**In (this version):**
- D1. A **seed builder** in `scripts/demo/` that makes a sample company by calling the app's database functions as its sample users
  (orders, requests, approvals, receipts, invoices, payments), day by day for 12 months. No direct inserts into ledgers. Dates are
  back-dated by one setting the functions read only during seeding (a session flag that only the seeding role can set).
- D2. **Fresh grocery** (~120 items: fruit, vegetables, dairy; 3 warehouses with one cold room; 40 customers; daily sales; batches
  with 3-10 day expiry; value brackets; some waste).
- D3. **Chemicals trading** (~80 items with batches and safety notes; one hazardous store; 25 business customers on 30-90 day terms;
  imports in USD with CBE rates; withholding tax on).
- D4. **"Load demo company" button** (new UI, setup wizard and Settings → Companies): makes a new private company for the person,
  filled from a stored snapshot of the chosen sample, with the person as owner. It is marked "sample data" everywhere.
- D5. **Refresh**: a sample company can be reset to its snapshot (only sample companies; a real company never).

**Out (later):**
- More industries (pharmacy, restaurant supplies).
- A shared read-only demo login for the public website.

**Won't:**
- No real names, phones, tax numbers or addresses (all invented, marked "(sample)").
- No sample data inside a real company.

## 3. Data model

| Change | Rules |
|---|---|
| `organizations.is_sample boolean` | set only by the seed builder and the Load action; shown as a banner |
| `core_demo_snapshots` (no `org_id`: shared, read-only template data) | `kind` (`grocery`, `chemicals`, `cosmetics`), `version`, `data` (jsonb or a storage file), `created_at`; only the service may read it |

The Load action copies the snapshot into the new company with new ids, as one transaction, and writes one audit row "loaded sample
data". This is a provisioning job (no person's data is touched), so it may use the secret-key client; it needs Ben's yes and a line in
the master-key list in `agents.md`.

## 4. Permissions

| Key | Granted to by default | Allows |
|---|---|---|
| (sign-up) | any signed-in person | Load a demo company as a new company of their own |
| `core.sample.reset` | Owner of a sample company | Reset it to its snapshot |

## 5. API

| Method | Path | Permission |
|---|---|---|
| POST | `/v1/core/demo-companies` | signed in; body: `kind`; at most 3 per person |
| POST | `/v1/core/demo-companies/:id/reset` | `core.sample.reset`, sample companies only |

## 6. Screens (new UI)

- Setup wizard, first step: "Start empty" or "Try a sample company (Grocery / Chemicals / Cosmetics factory)".
- Settings → Companies: "Load demo company".
- A banner on every page of a sample company: "Sample data. Nothing here is real."

## 7. Business rules

1. A sample company's books must balance and its stock must match its ledger (checked by a test after each seed).
2. Sample companies never send real messages, ETA documents or payment links (the senders refuse when `is_sample`).
3. Reset deletes only that sample company's rows; it refuses any company that is not `is_sample`.

## 8. Org settings this plan adds

`is_sample`. Everything else is normal company data.

## 9. Tests

The seeds balance (trial balance zero, stock = ledger); a sample company cannot send outside; reset refuses a real company; two loaded
copies are isolated from each other.

## 10. Rollout

Seed builder → grocery → chemicals → snapshots → Load button → refresh. Demo Cosmetics Factory is rebuilt with the same builder later,
only with Ben's yes (its 3 Dec backup is in `Desktop\ERP-backups`).

## 11. Open questions (recommended first)

**Q1. How the seeds are made:**
- A (recommended): through the app's own functions (right books, audit rows; slower to write).
- B: direct inserts like Demo Cosmetics (faster; risk of wrong books, as found on 3 Dec).

**Q2. Load demo company:**
- A (recommended): makes a new private company for the person (their real company stays clean).
- B: fills the person's current company with sample data.

**Q3. Which industry first:**
- A (recommended): Grocery (shows expiry and stock losing value, Chris's example).
- B: Chemicals.
