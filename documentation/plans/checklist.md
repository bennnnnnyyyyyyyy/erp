# Current project status

**Updated:** 4 December 2026. Migrations 001–133 and 135–137 are on live (079 and 080 unused; 134 reserved for the demo company fix; see [sql/README.md](../../sql/README.md)). This page is the current summary, not a running task log. For dated implementation history, use the [worklog](../operations/WORKLOG.md) (newest entries first). Older plan-by-plan snapshots are in the [checklist history](../archive/checklist-detail-2026-11-09.md). Migration status, one row per migration, is in [sql/README.md](../../sql/README.md).

## Status

| State | Current summary |
|---|---|
| Built and deployed | Core settings, sign-up and onboarding; inventory, purchasing, sales, finance, accounting and treasury; owner home and alerts; messaging and tasks; language choice and guide; integrations (on means the real provider, with a "Check connection" button). Master data (item groups and codes, party item codes, prices, units on lines). VAT on sales and purchases with the VAT summary and the month close (first used 1 December, on the demo company's November). Financial statements. Invoice printing, Word invoice templates (with the amount in words; each Word download is recorded), sending invoices from the company. Scanning and the phone as a barcode scanner. Reports & Insights (report builder, sales forecast, alerts, scheduled reports). Notes on records, checks while typing, date presets, hold-area warehouses, errors that say which step is missing, pages that refresh by themselves. Licence for on-premises servers. HR app link, phase 1 (no company connected yet). |
| Accounting suite (Grant's review, 2–3 Dec) | Built and live: chart of accounts additions (`sql/127`), price-only credit notes and the invoice discount (`sql/129`), price differences on supplier bills (`sql/130`), withholding tax (`sql/131`, off until a company switches it on), typed Central Bank of Egypt rates with the reference rate as the fallback (`sql/132`). Grant's report list: cash flow, changes in equity, general journal and ledger printouts, supplier and customer ageing, period comparisons (no migration); gross margin by item and by customer (`sql/133`). Sales by salesperson and region: not started. |
| Built; waiting for outside steps | Tax Authority (ETA) e-invoice sending (`sql/128`): built, but no company is connected; it needs our registration on the Tax Authority's test system and the company's e-seal. |
| Built; real-world check still needed | WhatsApp and voice approvals on a real phone; integrations with real provider transactions; Arabic reviewed by a native speaker; a customer pilot. |
| Draft or in progress | The new UI: on its own branch, not live; direction reset to task-first designs (1 Dec). Bank statement import: [plan](BANK_STATEMENT_IMPORT_PLAN.md) waiting for Ben's approval. Manufacturing: [plan](MANUFACTURING_PLAN.md) waiting for Ben's approval (not built). HR app phase 2 (payroll): not built. Roles, permissions and approvals in Settings (new UI): [plan](ROLES_PERMISSIONS_APPROVALS_PLAN.md) partly decided (3 Dec; Q4-Q5 open). 20 Nov meeting items, plans only, waiting for Ben (4 Dec): [customisation](CUSTOMISATION_PLAN.md), [automation and open API](AUTOMATION_AND_OPEN_API_PLAN.md), [demo companies](DEMO_COMPANIES_PLAN.md), [fixed assets](FIXED_ASSETS_PLAN.md), [reorder points and on-prem updates](REORDER_AND_ONPREM_UPDATES_PLAN.md). See the linked plans and the worklog before treating any phase as active. |
| Backlog | Automatic Central Bank of Egypt rates (the CBE website refuses programs; needs CBE's permission or a feed), a monthly report of self-approved entries, year-end closing, a branch tag on entries, cheques, customer credit limits, landed cost, fixed assets, foreign-currency revaluation, cost centres, CSV import. |

## Where to go next

- **What is live or was checked:** [worklog](../operations/WORKLOG.md).
- **What each migration does and whether it is live:** [SQL migration register](../../sql/README.md).
- **What a module is meant to do:** the approved [module plans](README.md).
- **Architecture decisions and current system shape:** [architecture](../architecture/ARCHITECTURE.md) and [ADRs](../architecture/decisions/).
- **Older task snapshots:** [checklist history](../archive/checklist-detail-2026-11-09.md). Treat it as historical; this page and the worklog carry current status.
