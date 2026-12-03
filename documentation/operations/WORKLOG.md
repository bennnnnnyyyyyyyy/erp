# {{PRODUCT_NAME}} Worklog

Newest first. Every significant fix, schema change, migration run, deployment or data operation
gets an entry with these four headings:

- **Objective.** Why the work was done.
- **Actions Completed.** What changed, with file paths.
- **Database / System Result.** What happened in Supabase / Cloudflare / hosting, or "None".
- **Safety Status.** Tests run, what was not verified, and manual steps still needed.

Entry heading format: `## YYYY-MM-DD — Short title`. If it is not in this file, it has not been
run or deployed.

## 2026-12-03 — Status documents brought up to date (Codex pre-presentation audit; no migration)

**Objective.** Codex's pre-presentation readiness audit (3 Dec 2026) found that the status documents had drifted from the code and
live. erp-master checked the findings and asked for the fixes before the demo on 4 December.

**Actions Completed.**
- `documentation/plans/checklist.md`: status summary rewritten for 3 December: migrations 001–133 on live (133 merged meanwhile, #160); the
  accounting suite from Grant's review and his report list (what is live, in progress, not started); ETA sending built but waiting
  for registration; the new UI on its own branch, not live. Details stay in this worklog and `sql/README.md`.
- `sql/README.md`, row 132: removed the old sentence "Migration 131 (withholding tax) is on `feat/acc-wht`" (131 is live).
- `sql/README.md`, row 126: "Not applied" changed to on live. A read-only check on 3 Dec found the 8-argument
  `sal_record_doc_send` with `p_template_id` on live. The run was not recorded in this worklog (the entry of 2 Dec below still says
  "not applied"; it is left as written, as history).
- Codex's finding that this worklog ends on 12 November is wrong: the newest entries are at the top, up to 3 December. The order is
  unchanged.
- Codex's report copied unchanged to `documentation/reviews/2026-12-03-pre-presentation-readiness-audit.md`, with erp-master's
  correction under its first P1 finding (Ben allowed the copy, 3 Dec).

**Database / System Result.** None changed. Read-only queries on live only (functions and tables of migrations 122–132, chart
accounts per company, settings counts).

**Safety Status.** Documentation only. Typecheck, tests and the documentation link check run before commit. Not verified: when and by
whom sql/126 was applied. erp-master ran test 123 on live on 3 Dec: ALL TESTS PASSED (rolled back).

## 2026-12-03 — Gross margin by item and by customer (sql/133, applied to live)

**Objective.** Grant's report list, report 6 (Ben, 3 Dec 2026). The finance home showed sales by product (revenue only) and the
owner home a monthly cost of goods; nothing showed margin per item or per customer. Item costs are hidden from signed-in users
column by column (sql/023), so the margin must be summed in the database.

**Actions Completed.**
- `sql/133_fin_gross_margin.sql`: `fin_gross_margin(p_from, p_to)`, read-only, owners and admins, own company only. Revenue =
  issued invoice lines (by invoice date) less approved credit note lines plus debit note lines (by approval day, company time zone).
  Cost = each invoice line at the average cost its item was issued at for that sales order (the item's average cost when none), less
  customer returns at their original cost. Per item and per customer and currency; cost is in the company currency, so sales in another
  currency show revenue only (the ledger keeps them in their own currency too; a sales invoice stores no rate).
- `sql/tests/130_fin_gross_margin.sql`: a known answer (G1-G3), an empty period, bad dates, members refused, isolation, no anonymous.
- API `GET /v1/finance/gross-margin?from=&to=` (`format=csv&by=item|customer`), `finance.reports.view`, margin % added.
  `finance_balances.test.ts` counts it among the guarded finance reads (5 → 6).
- Old UI: Finance → Gross margin (`GrossMargin.tsx`): by item or by customer, period picker, totals per currency, CSV and print.
  Arabic drafts in its own file `apps/web/src/lib/i18nMargin.ts` (with its test); page name in `i18nNav.ts`.
- Branch `feat/acc-margin` from `feat/acc-compare` after main was merged in (dd81135).

**Database / System Result.** Rolled-back dry run on live (ggoerp) 3 Dec 2026: migration body + test 130 → "ALL TESTS PASSED
(everything rolled back)". **Applied to live 3 Dec 2026 by erp-master**: end checks all ok; test 130 on live passed. One new
read-only function, nothing changed or removed.

**Safety Status.** Read-only. API and web typecheck and tests pass locally; migration and doc-link checks pass.


## 2026-12-03 — Month vs month and year vs year comparisons (no migration)

**Objective.** Grant's report list, report 5 (Ben, 3 Dec 2026). The income statement could already compare with the same period last
year (a checkbox). Missing: comparison with the period just before (month vs month), the change, and a year laid out month by month.

**Actions Completed.**
- `packages/shared/src/accounting.ts`: `previousPeriod` (whole months give the months just before; other periods the same number of
  days before), `changePercent` (share of the earlier amount, one decimal, null when it is zero), `monthsOfYear`. Tests in
  `packages/shared/src/compare.test.ts`.
- Income statement (`Statements.tsx`): "Compare with" is now a choice (nothing, the period before, the same period last year; default
  last year as before). With a comparison, each line also shows the change and the change in %. The page also reads `?from=&to=` from
  the address (the month links below use it).
- API `GET /v1/accounting/statements/income-months?year=` (`format=csv`), `accounting.ledger.view`: twelve calls to the existing
  `acc_income_statement`, one per month.
- Old UI: Accounting → Income statement by month (`IncomeByMonth.tsx`): revenue, cost of sales, gross profit, other income, operating
  expenses, operating profit, finance costs, income tax and net profit per month and for the year; each month opens its income
  statement; CSV and print. Arabic drafts in its own file `apps/web/src/lib/i18nCompare.ts` (with its test); page name in `i18nNav.ts`.
- Branch `feat/acc-compare` is stacked on `feat/acc-ageing`.

**Database / System Result.** None (no migration; reads `acc_income_statement`).

**Safety Status.** Read-only. Shared, API and web typecheck and tests pass locally. The balance sheet keeps its existing comparison.

## 2026-12-03 — Supplier and customer ageing (no migration)

**Objective.** Grant's report list, report 4 (Ben, 3 Dec 2026): payables by age. What existed: `GET /v1/finance/open-items` (each
open bill or invoice with its days overdue; the finance home lists them most overdue first) and the report library's "Money owed by
age" for customers only. Missing: the classic ageing matrix, one row per supplier with the amounts per age band.

**Actions Completed.**
- `apps/api/src/modules/finance/ageing.ts`: `ageingMatrix` (one row per party and currency; not due, 1-30, 31-60, 61-90, over 90;
  fully paid items left out; expenses with no supplier share one row), `AGE_BUCKETS`. Tests in `apps/api/test/finance_ageing.test.ts`.
- API `GET /v1/finance/ageing` (`direction=out` suppliers, the default, or `in` customers; `format=csv`), `finance.reports.view`:
  the same open items as the payment form (`fin_open_items`, sql/114), with supplier or customer names.
  `apps/api/test/finance_balances.test.ts` counts it among the guarded finance reads (4 → 5).
- Old UI: Finance → Ageing (`apps/web/src/modules/finance/Ageing.tsx`): suppliers or customers, as of today, totals per currency,
  CSV and print. Arabic drafts in its own file `apps/web/src/lib/i18nAgeing.ts` (with its test); page name in `i18nNav.ts`.
- Branch `feat/acc-ageing` is stacked on `feat/acc-books` (shared files: registry, i18n wiring, i18nNav).

**Database / System Result.** None (no migration; reads `fin_open_items`).

**Safety Status.** Read-only. API and web typecheck and tests pass locally. Ageing is as of today (as `fin_open_items`); an ageing
"as at" an earlier date is not built.

## 2026-12-03 — General journal and general ledger printouts (no migration)

**Objective.** Grant's report list, report 3 (Ben, 3 Dec 2026). The books for a period, ready to print, file or download.

**Actions Completed.**
- API `GET /v1/accounting/books` (`from`, `to`, optional `currency`; `format=journal-csv` or `ledger-csv`),
  `accounting.ledger.view`: the period's entries with their lines, oldest first; the accounts; the opening balances of the detail
  accounts (from `acc_trial_balance`, sql/049). More than 3000 entries is refused ("choose a shorter period").
- `packages/shared/src/accounting.ts`: `BooksAnswer`, `buildGeneralLedger` (each account with an opening balance or lines, code
  order, running balance debit minus credit). Tests: `packages/shared/src/books.test.ts`.
- Old UI: Accounting → General journal and General ledger (`apps/web/src/modules/accounting/Books.tsx`, registered in
  `registry.tsx`): period picker (default this month), CSV, print (controls hidden when printing), company name and period on the page,
  entry numbers open the entry. Arabic drafts in its own file `apps/web/src/lib/i18nBooks.ts` (with its test); page names in
  `i18nNav.ts`.
- Branch `feat/acc-books` is stacked on `feat/acc-cashflow-equity` (both change the same part of `accounting.ts`): merge that first.

**Database / System Result.** None (no migration; reads existing tables and functions).

**Safety Status.** Read-only. Shared, API and web typecheck and tests pass locally.

## 2026-12-03 — Cash flow statement and statement of changes in equity (no migration)

**Objective.** Grant's report list, reports 1 and 2 (Ben, 3 Dec 2026: go while ETA registration is pending). Working pages in
the old UI; the new UI decides the look later.

**Actions Completed.**
- `packages/shared/src/accounting.ts`: `buildCashFlow` (indirect method, EAS 4: profit, then the change of each balance sheet
  line; operating = receivables, inventory, other current assets, current liabilities; investing = non-current assets; financing =
  non-current liabilities and equity accounts; opening cash + net change − closing cash shown as a difference, zero when the books
  balance), `buildEquityChanges` (each equity account and the profit not yet closed: opening, profit for the period, other changes,
  closing), `dayBefore`. Tests: `packages/shared/src/cashFlow.test.ts`.
- API `apps/api/src/modules/accounting/routes.ts`: `GET /v1/accounting/statements/cash-flow` and `/statements/equity`
  (`from`, `to`, optional `currency`, `format=csv`), `accounting.ledger.view`. Both read `acc_balance_sheet` (sql/085) for the day
  before `from` and for `to`.
- Old UI: Accounting → Cash flow statement and Changes in equity (`apps/web/src/modules/accounting/CashFlowEquity.tsx`, registered
  in `registry.tsx`): period picker, CSV, print, each account opens its entries. Arabic drafts in its own file
  `apps/web/src/lib/i18nCashFlow.ts` (with its test); page names in `i18nNav.ts`.

**Database / System Result.** None (no migration; reads existing functions).

**Safety Status.** Read-only. Shared, API and web typecheck and tests pass locally. Known limits, for Grant: depreciation and other
non-cash items have no separate add-back yet (they show under their account's statement line); until year-end closing (list item 9)
exists, profit stays in "profit not yet closed".

## 2026-12-03 (late night, 3) — The new UI on real data: bank and cash, solid dialogs, faster reloads, no company picker (track-c; front end only)

**Objective.** The tester's blockers on bellvox-app (Bank and cash empty three times; see-through dialogs) and the slow reload with the
company picker after every reload.

**Actions Completed.**
- Bank and cash: the list kept its own copy of the sample chart's rule (codes starting 11); it now lists the treasury accounts with
  their own kind. Unit test with the API's real answer shape (`bx/live/bank.test.ts`).
- Dialogs: drawn inside the app's root, so they have a surface, a backdrop and field boxes; focus stays inside, Escape closes.
- One short read cache for the new screens (`bx/live/cache.ts`): identical reads share one call, answers are kept 60 s, any saved
  change empties it (`lib/api.ts` gains an empty hook the old UI never fills). Unit test `bx/live/cache.test.ts`.
- On the live new UI, a session call that fails for a passing reason is retried before the company is forgotten (no picker after a
  slow reload). erp-live unchanged. New purchase order rules and transfers "Asked by" names.

**Database / System Result.** No SQL, no API change. bellvox-app and the Lab redeployed (78f1a58).

**Safety Status.** Type check, Lab tests (435) and web tests (151) pass. Nothing pushed. Waiting for the tester's recheck.

## 2026-12-03 (late night, 2) — The new UI: every page on real data, the demo workflows, the tester's findings, Ben's Lab comments (track-c; front end only)

**Objective.** Ben (3 Dec, 9 pm): every page ready on bellvox-app for a walkthrough with Grant; the demo workflows end to end; the
tester's (audit-fix) findings; every Lab comment built or answered; a way in the Lab to see which pages are live.

**Actions Completed.**
- One shared coverage list (`bx/coverage.ts`) drives the live menu and the Lab's Live / Sample only / Not built badges and filter.
  37 of 37 new screens are live on real data; every other app page opens inside the new frame (`bx/OldPage.tsx`, menu "All pages").
- Workflows in the new UI, each with the old UI's call and body, a success message and no reload: sales order (real prices) ->
  approve the stock request -> ship -> create invoice -> record payment; ask for stock -> approve; receive goods -> record the
  supplier's bill -> pay. New purchase order still opens the old form inside the new frame. Dialogs in `bx/live/actions.tsx`.
- Real-data fixes from the tester: VAT months (month format), item price/cost/value (`bx/live/stock.ts`), all invoices counted,
  one "you owe" source, bank and cash from the treasury accounts, cash flow minus signs, names instead of ids, VAT not added twice,
  wording and phone-width fixes.
- More pages live: sales by customer/item and stock value reports, Recent, Pinned, Quotes, Settings (real values and links).
- Ben's Lab comments: 30 of 30 answered in their threads by a reply-only Lab writer "Claude" (Lab site `lib/lab2.js` WRITERS,
  outside the repo); Payments E got six equal tiles and a graph that says its point in words.

**Database / System Result.** No SQL, no API change. bellvox-app and the Lab redeployed. The old UI (erp-live) is unchanged.

**Safety Status.** Type check and Lab tests pass (435); web lib tests pass (147). Writes on the live site are only the calls the old
UI already makes. Not yet confirmed on real data by a signed-in person: the tester rechecks. Nothing pushed.

## 2026-12-03 (late night) — The new UI on real data at bellvox-app.pages.dev for Ben's management demo (track-c; front end only)

**Objective.** Ben's priority change (3 Dec, 8 pm, via erp-master): show the new screens (bx) on his real company tomorrow. Front end
only; no API, SQL or migration change; no new kind of write; the old UI on erp-live unchanged; nothing pushed.

**Actions Completed.**
- Build flag `BX_LIVE=1` (vite.config.ts, App.tsx): after the usual sign-in and company choice, `/bx` is the app. bellvox-app
  (already in the live API's `ALLOWED_ORIGINS`) is rebuilt with `.temp/app-site/release-bx.sh` from a clean snapshot of a commit,
  with erp-live's public values. No secret is used or stored.
- `SAMPLE` (bx/data.ts, true only in the sample/Lab build): sample history and sample facts are added only there. On real data:
  the signed-in person's greeting and initials, Switch company and Sign out, no "Sample company" tag.
- Real API reads (GET only, the calls the old UI already makes), each in its own loader under `bx/live/`: sales invoices, open
  items, payments, supplier invoices, treasury accounts and lines, the income, balance, cash-flow and equity statements, ageing
  and gross margin. Home's money figures, invoices, customers, Who to call, bills, suppliers' owed, payments, a bank account,
  Who to pay, the reports list and report G read them. A figure with no real source (credit limits, salespeople, last-year
  figures the API does not give, sample-cost reports) is hidden on real data; a failed call shows "—" and a plain message.
- Pages still sample only are out of the live menu (`LIVE_HIDDEN` in bx/Shell.tsx): Settings, Quotes, Recent, Pinned.
- Picks updated from the Lab: customers D, customer D.
- Merged origin/main #157, #158, #159, #160 into feat/bellvox-look (both sides kept in registry.tsx, i18n.tsx, WORKLOG.md).

**Database / System Result.** No SQL, no API change. bellvox-app.pages.dev redeployed (real data). The Lab (bellvox-lab) and the
old UI (erp-live) are unchanged.

**Safety Status.** Type check and Lab tests pass (435); web lib tests pass (141 at the #158 merge). Not yet seen on real data by
the team: erp-master checks it in Ben's signed-in browser (read only). Nothing pushed.

## 2026-12-03 (night) — Lab: "Mark as Final" in every screen's panel; Home part versions O, P, Q (track-c; no SQL)

**Objective.** Ben's go (3 Dec, through erp-master): a visible Final mark on every Lab screen, and part versions for Home,
which Ben marked Final.

**Actions Completed.**
- Lab panel header: "Mark as Final" with a confirm ("Final: its parts get their own versions next") and "Undo final" (back to
  Picked, Leaning or Exploring). Only the decider sees the button; others see the word Final. Arabic for every new word.
- Home O, P, Q: Home A with three new designs each for the figures strip, the needs-you list and the chart, under A's part
  names, so any one can be mixed into A from the Parts tab (with L, M, N there are now six options per part).
- Fair compare kept: in P, orders and purchases this month are compared with the same days of last month (an estimate that says
  so). Sample parts (payment days in the cash chart, last year's weeks, who must act, targets) are marked on screen.
- Accounts A and B are hidden from the Lab list (Ben: "replace A and B"); accounts open on D outside the Lab (lab-release-19).

**Database / System Result.** No SQL, no API change. Lab only (lab-release-20). The live ERP is unchanged.

**Safety Status.** Type check and Lab tests pass (435).

## 2026-12-03 (late) — New ERP screens: Reports, 3 new versions per picked screen; the round is complete (track-c; no SQL)

**Objective.** Section 7 of the round (Reports), from Ben's pick D and his note "I like E and G"
(`.temp/track-c/critique-reports-settings.md`).

**Actions Completed.**
- Reports list H (E and G merged: questions answered in words, what needs someone first), I (one sortable table with the
  change on the same period last year), J (my reports: pinned on top with a small chart and its point in words; pins kept in
  this browser only, marked as a sample).
- A report H (G with a period switch and a fair compare table), I (G with "why it moved": the 3 biggest changes, each linked to
  its entries), J (the statement table first, words and waterfall folded).
- Compares are fair (full months, or 30 days against 30 days; ended VAT months only). Last year is a sample (one factor,
  about 12% smaller, small spread per line) and every page says so; costs spread by days are marked "estimate".

**Database / System Result.** No SQL, no API change. Lab only (lab-release-18). The live ERP is unchanged.

**Safety Status.** Type check and Lab tests pass (435).

## 2026-12-03 (evening) — New ERP screens: Accounting and Settings, 3 new versions per picked screen (track-c; no SQL)

**Objective.** Sections 6 and 8 of the round: new versions from Ben's picks, after a critique
(`.temp/track-c/critique-accounting.md`, `.temp/track-c/critique-reports-settings.md`).

**Actions Completed.**
- Journal entries G, H, I (one line per journal in words, drafts waiting for approval first; a month-end checklist; a dense
  table grouped by journal with rows that open). A journal entry G, H, I (each line's balance before and after; plain words
  first with T-accounts; the trail from the audit log, with "Reverse" as a sample that saves nothing).
- Accounts G (D's tree with F's equation strip and type tabs) and H (balance-sheet shape, profit so far as the balancing line).
- A VAT month G, H, I (steps open in place and Pay names the account; the month in words against last month; the documents
  behind the VAT, with totals checked against the closing entry).
- Settings G, H, I (F fixed: only what is left, a step is done once nothing is missing; by who sets it; one search box).
  Settings round 2 is merged in `bx/alt/settings/all.ts`, so imports stay one-way.

**Database / System Result.** No SQL, no API change. Lab only (lab-release-17). The live ERP is unchanged.

**Safety Status.** Type check and Lab tests pass (435). Approve and Reject on entries use the same API calls as before (refused
in the sample build); Reverse and settings changes save nothing and say so.

## 2026-12-03 (afternoon) — Lab: Ben's newest comments built; votes, ranks, Final status, design rules, decision board; VAT G-I (track-c; no SQL)

**Objective.** Build Ben's five newest Lab comments (2 Dec, 21:02-21:16), and pieces 1, 3 and 5 of the Lab plan
(`.temp/2026-12-02-lab-decisions-plan.md`). Start the Accounting round.

**Actions Completed.**
- Home: A polished (same button and tile sizes, red only for bad, quiet zeros, an Insights shortcut). New Home L, M, N give
  each tile (figures, needs you, counts, insights) other designs with A's part names, so Ben can mix any tile into A.
- Sales: customers K (D's tiles with G's A/B/C ranking as a column and filter); invoices K (D with J's bar and F's calendar as a
  second view). Two new pages with one version each: "Who to call today" (`/bx/sales/collect`) and "Who to pay"
  (`/bx/buy/topay`), in the menu and in the Lab (`SINGLE` in `lab2/parts.ts`).
- Lab (`apps/web/src/lab2`): thumbs up/down and a 1st/2nd/3rd rank under each version; a screen status (Exploring, Leaning,
  Picked, Final; only the decider sets it; Final means its parts get their own versions next); "Keep this everywhere" and
  "Never do this again" on a part; a "My design rules" page; a decision board as the Lab index's first view. Store:
  `lab2:taste:<person>` through a new Lab endpoint `/lab2api/taste` (Lab site, outside the repo). Arabic for every new Lab word.
- Accounting: critique of the picks (`.temp/track-c/critique-accounting.md`); VAT months G, H, I (one sortable table with clear
  month states; deadline first; a chart that says its point in words).
- Bank G joins account names with " · " (a name with a comma read as two accounts).

**Database / System Result.** No SQL, no API change. Lab only (lab-release-16). The live ERP is unchanged.

**Safety Status.** Type check and Lab tests pass (435). Votes, ranks and rules are kept in the Lab store; nothing touches ERP data.

## 2026-12-03 — New ERP screens: Money, 3 new versions per picked screen; one stock-verdict rule (track-c; no SQL)

**Objective.** Section 5 of the round (Money): 3 new versions per screen from Ben's picks, after a critique. Also erp-master's
rule for stock status, the same everywhere.

**Actions Completed.**
- Stock verdict (`bx/data.ts`: `LEAD_DAYS`, `usedOut30`, `coverDays`, `stockVerdict`): "Problem" when stock is at or below the
  reorder level or lasts less than the supplier's delivery time; "Watch" when it lasts less than delivery time + 7 days; else
  "Enough". Days of cover come from the stock ledger (last 30 days of issues). Used by Home, the items, item and on-hand pages
  and stock request I.
- Critique: `.temp/track-c/critique-money.md` (outside the repo).
- 12 new pages (`bx/alt/money`, merged through `ROUND2` in `pages.tsx` / `labels.ts`): payments G-I and payment G-I (M2P: one
  sortable table with filters, by customer and supplier, cash book; receipt with the bank step, the books, the chain from order
  to bank); bank G-I and bank account G-I (M2B: a verdict per account, cash in the next 14 days, calm table; one source per figure,
  match with the statement, the statement from the books). Matching is sample only and saves nothing.
- Fixes seen in pictures: the cash book's running figure is the net of the payments alone (it went negative when mixed with the
  book balance); bank figures read from the start edge; the bank table fits at 1360 px (kind under the name, last move under
  the status).

**Database / System Result.** No SQL, no API change. Lab only (lab-release-15). The live ERP is unchanged.

**Safety Status.** Type check and Lab tests pass (429). Sample figures say they are samples; nothing is saved.

## 2026-12-02 (night, Stock) — New ERP screens: Stock, 3 new versions per picked screen; PO-0001 sample costs (track-c; no SQL)

**Objective.** Section 4 of the round (Stock): 3 new versions per screen from Ben's picks, after a critique; transfers and counts
had no pick. Also erp-master's go: realistic sample costs on PO-0001.

**Actions Completed.**
- Sample data: PO-0001 costs Carton 8.40 and Packing tape 23.00 (were 18.50 and 32.00, above the selling price) (`lib/demoTrade.ts`).
- Bugs fixed in the picks: stock request, transfer and count records said "this customer pays on time" when done (now "Done.
  Nothing more to do."); the item pick's "Ask for stock" opened a page with no word key (now `/bx/soon/askStock`).
- Critique: `.temp/track-c/critique-stock.md` (outside the repo).
- 27 new pages (`bx/alt/stock`: S2I; `bx/alt/stockmoves`: S2R, S2C; merged through `ROUND2` in each `pages.tsx` / `labels.ts`):
  items H-J, item G-I, on hand H-J (fixed-scale stock bar, days of cover from the ledger, what to buy now, many branches with a
  9-branch sample switch); requests H-J, request G-I (decide inline, my queue, by branch and reason; one decision place, the issue
  slip, decide with context); transfers G-I, transfer G-I (on the road now, by branch pair, calm table; steps with days, the transfer
  note, guided receiving); counts G-I, count G-I (what to count next with a real count in the row, results in money, calm table; one
  verdict, the count sheet, effect on stock and books).
- Own-approval wording matches decisions D1/D1b (a company with a single owner may approve its own; marked in the audit log).

**Database / System Result.** No SQL, no API change. Lab only. The live ERP is unchanged.

**Safety Status.**
- Web tsc 0 errors; Lab tests 429 pass. All 27 pages pictured at 1360 px; some in Arabic and at 390 px.
- Every action uses the picks' calls (`act.decide`, `act.issue`, `act.transfer`, `act.count`, the adjustments API).
- Open data point: the sample sales orders sell about 1,500 units a month per item, but the sample stock ledger has few issues, so
  "days of cover" (from the ledger) mostly reads "no use in 30 days". Told erp-master.
- Not pushed; Ben pushes. Never to be merged into main.

## 2026-12-02 (very late) — New ERP screens: Ship now from the order; Purchasing, 3 new versions per picked screen (track-c; no SQL)

**Objective.** Ben's decision (via erp-master, 2 Dec): "Ready to ship" ships in one press. Then section 3 of the round (Purchasing):
for each picked screen, 3 new versions from his pick, after a critique; bills had no pick, so 3 new from his patterns.

**Actions Completed.**
- Ship now: for an approved sales order, someone with `inventory.stock.issue` sees "Ship now" on every new order version and on the
  pick B (`bx/SalesOrder.tsx`). A confirm lists items, quantities and warehouse; yes calls `act.issue` on the order's approved stock
  request (the same call as the stock request page). Without the permission, the button still opens the stock request
  (`bx/alt/sales/ship.tsx`, `withShip` in `bx/alt/sales/pages.tsx`). Seen working in the Lab build: approve, ship, delivered.
- Critique of the Purchasing picks: `.temp/track-c/critique-purchasing.md` (outside the repo). Top findings: nothing says what is
  late or at risk; lists sort only by date and lead with EGP 0.00 on paid bills; bills had no pick.
- 18 new pages in `bx/alt/purchasing` (`pagesP2O/P2S/P2B.ts`, `labelsP2O/P2S/P2B.ts`, merged in `pages.tsx` / `labels.ts`; CSS prefixes
  `xp2o-`, `xp2s-`, `xp2b-`):
  - Purchase orders H (where it stands in words, every column sorts, warehouse filter), I (arrivals calendar), J (by supplier and
    warehouse, compared with the days before). Purchase order H (steps, money verdict with date, receive progress), I (the paper),
    J (guided receiving; the real receive only when every line is all here, the same call as the pick).
  - Bills G (pay run: tick bills, running total; paying is not built and the page says so), H (money due by day), I (calm, rows open).
    Bill G (money left first, payments, VAT to claim back), H (check: ordered, arrived, billed), I (the bill and what it does to the
    books, sample entries).
  - Suppliers H (due dates and bills in words), I (who to pay this week), J (spend and price change). Supplier H (one money verdict),
    I (statement with a running balance, check against theirs), J (what we buy from them, cheaper elsewhere).

**Database / System Result.** No SQL, no API change. Lab only (bellvox-lab.pages.dev). The live ERP is unchanged.

**Safety Status.**
- Web tsc 0 errors; Lab tests 429 pass. All 18 pages pictured at 1360 px.
- Money agrees with Home and the other pages: we owe 97,100 (SUPPLIER_FACTS, BILLS_DUE, bills()).
- Open data point for erp-master: the live sample order PO-0001 buys Carton 40x30 at EGP 18.50 and Packing tape at 32.00, while past
  sample orders bought them at 8.00 and 21.00 (and Carton sells at 12.00). The new pages report this, correctly, as "131% dearer".
- Not pushed; Ben pushes. Never to be merged into main.

## 2026-12-02 (late night) — New ERP screens: Sales, 3 new versions per picked screen; main merged (track-c; no SQL)

**Objective.** erp-master's order from Ben, section 2 (Sales): for each picked Sales screen, 3 new versions that start from his pick
and push it further, after a critique of the pick. Merge origin/main (#155 withholding tax, #156 Central Bank rates).

**Actions Completed.**
- Critique of the six Sales picks (orders B, order B, customers A, customer B, invoices D, invoice D):
  `.temp/track-c/critique-sales.md` (outside the repo). Top findings: the stages that need someone do not stand out (Ben's own comment);
  money shown with no verdict and in many copies; not every column sorts, and invoice D's title said "Not paid yet" for a part-paid
  invoice.
- Bug fix in the pick: invoice A-D record status now says "Part paid" (amber) like its side panel (`bx/areas/sales.tsx`).
- 18 new pages in `bx/alt/sales` (wired through `pagesO2/C2/I2.ts` and `labelsO2/C2/I2.ts`; CSS prefixes `xs-o2-`, `xs-c2-`, `xs-i2-`):
  - Sales orders G (stages that pop: counter buttons that filter, next step in each row), H (calm table, every column sorts, rows open
    in place), I (by branch and salesperson: a stage grid with totals). Sales order G (6 steps across the top, one action, credit
    verdict, profit), H (paper first, facts in tabs), I (guided checklist: who does what, what blocks it).
  - Customers H (D's top figures, late in words, every column sorts), I (who to call today: tap to call, what to say, outcomes),
    J (grouped by salesperson, city or branch). Customer G (B with folds, the money said once with a verdict), H (statement with a
    running balance), I (what they buy, for the salesperson).
  - Invoices H (D with every column sorting, figures that filter, left to pay, VAT over 30 days), I (by urgency), J (calm, rows open in
    place). Invoice H (one status, money left first, payments listed), I (the paper, English and Arabic), J (collect the money in
    3 steps; the sample saves nothing and says so).
  - Credit limits are sample figures everywhere and say so; "What is a credit limit?" explains it. No credit-limit feature was built.
- origin/main merged: conflicts in `modules/registry.tsx` (kept the new-UI pages, added `/wht`) and this file (both kept).

**Database / System Result.** No SQL, no API change. Lab only (bellvox-lab.pages.dev). The live ERP is unchanged.

**Safety Status.**
- Web tsc 0 errors; Lab tests 429 pass. All 18 pages pictured at 1360 px; several in Arabic and at 390 px.
- Actions on orders call the same code as the pick (`useOrderAct`, `CancelOrder`). Unbuilt actions go to the "soon" page or say
  "sample, nothing saved".
- Not pushed; Ben pushes. Never to be merged into main.

## 2026-12-02 (night) — New ERP screens: Stock items, the app's date box, main merged, Home I-K (track-c; no SQL)

**Objective.** Finish Stock items. Use the app's date box in the new versions. Merge main. Then start erp-master's new order (from
Ben): for each picked screen, 3 new versions that start from his pick. Home first.

**Actions Completed.**
- Stock items finished: items E-G, item D-F, on hand E-G (many warehouses: search and tick list, a drop-down past 5, a sticky first
  column; Arabic units) (`05baedd`). The app's date box (`components/DateInput`) replaced `<input type="date">` in the new versions
  and on sales orders B (`e324224`, `9a01e1b`). Released as `lab-release-7`.
- `bx/picks.ts` set to Ben's evening votes (payments E, payment F, bank account F, count D, entries F, entry E, VAT E, VAT month F,
  settings F, report G). Version letters go up to L (`964b725`).
- origin/main merged (29 commits, #151-#154). Conflicts in `lib/i18n.tsx` and this file; both sides kept (`fc3691f`).
- Home: a critique of Ben's pick A (`.temp/track-c/critique-home-A.md`, outside the repo). Three new versions in `bx/alt/home`
  (`PageI/J/K.tsx`, shared `ijk.tsx`, words `wordsIJK.ts`, CSS `home-ijk.css`, prefixes `xh2-`, `xh-i-`, `xh-j-`, `xh-k-`):
  I = each figure says good, watch or problem in words, "needs you" grouped by urgency with totals, counts in one band, reports and a
  chosen chart (with a sentence) on the first screen; J = calmer: one summary sentence, a slim figure strip, one sortable table;
  K = many branches: a branch switch, the branches side by side with a total row, branch work apart from company money, start buttons
  you pick. Released as `lab-release-8`.

**Database / System Result.** No SQL, no API change. Lab only (bellvox-lab.pages.dev). The live ERP is unchanged.

**Safety Status.**
- Web tsc 0 errors; Lab tests 429 pass.
- Home I-K take "owed to you" and "you owe" from the customer and supplier facts (263,800 and 97,100), as the Sales and Purchasing
  pages do. Home A still takes them from the trial balance (244,350 and 72,000): open item for erp-master.
- Not pushed; Ben pushes. Never to be merged into main.

## 2026-12-02 (evening) — New ERP screens: Purchasing versions, sample bills agree with supplier balances (track-c; no SQL)

**Objective:** finish the Purchasing new versions (stopped half-way in the WIP commit) and release them without the other unfinished work.

**Actions Completed:**
- Purchase orders E-G, a purchase order E-G, bills D-F, a bill D-F, suppliers E-G, a supplier E-G finished by two helpers, each with
  its own CSS file and class prefix (`orders.css` `xp-o-`, `purchasing.css` `xp-`) and words file (`wordsOrders.ts`, `words.ts`).
- Sample bills (`bills()` in `bx/areas/purchasing.tsx`) get `openMinor` / `paidMinor` / `paidAt` (erp-master's go, 2 Dec): each
  supplier's open bills add up to `SUPPLIER_FACTS` (s1 28,500, s2 68,600, s3 0) and fall due on the `BILLS_DUE` day (2 and 5 days), so
  Home, the suppliers list and the bill pages agree. No overdue bills (the facts have none). Part paid bills show "Part paid".
  Money's payments and cash flows use the paid and open parts.
- Review by pictures: aging counted paid bills (fixed), paid dates came from due dates (fixed), tables wrapped or were cut (fixed).
- Commits 704042e, ce93171, ab606ca and one more; release tag `lab-release-6` = `lab-release-5` + Purchasing (no Stock items WIP).

**Database / System Result:** no database change. Lab (bellvox-lab.pages.dev) released, `live: 200 200`.

**Safety Status:** sample data only; old UI, backend and SQL unchanged; nothing pushed.

## 2026-12-02 (later) — New ERP screens: Ben's comments, Sales versions, sample invoices agree with balances (track-c; no SQL)

**Objective:** build Ben's Lab comments of 2 Dec into the screens, make his new picks the defaults, finish and release the Sales
versions, and make the sample invoices agree with the customer balances (erp-master's go).

**Actions Completed:**
- Picks (`bx/picks.ts`): items, on hand, invoices, invoice, POs, PO, requests, suppliers, supplier on D; customer, bill, transfer on B.
- Shared list (`bx/kit/BxList.tsx`): every column sorts (text of rich cells too), lists open newest first; an optional scope picker.
- Items D stock bar drawn inside its tube with "Reorder at N"; on hand D for many warehouses (picker, warehouse table, at most 4
  columns plus "Other warehouses"); requests D one low row per request; customers D charts in words, not-due grey, credit limits
  marked as sample (no credit-limit feature exists in the system).
- Sales new versions finished (`bx/alt/sales/`): orders D-F, order D-F, customers E-G, customer D-F, invoices E-G, invoice E-G.
- Sample invoices (`bx/areas/sales.tsx` `invoices()`): each customer's balance (`CUSTOMER_FACTS`) is spread over its newest invoices
  (open, paid, part paid); late money on the newest past-due ones; two direct sample invoices where no order could hold the balance.
  Pages that add up invoice money use the open or paid part (kit sales and money pages, new sales and money versions).

**Database / System Result:** No database change. The Lab is built from tags `lab-release-3`, `lab-release-4`, `lab-release-5`, which
hold no unfinished work (Purchasing and Stock items stay in the WIP commit 7c8f2d5). The live app is unchanged.

**Safety Status:** Old UI, backend and SQL unchanged. Nothing pushed. Checks: tsc 0, Lab tests 0 on each release snapshot.

## 2026-12-02 — New ERP screens: three new versions per screen, released section by section (track-c, feat/bellvox-look; no SQL)

**Objective:** Ben (2 Dec): keep his picks; add three new versions to every screen, each based on how a real ERP lays out that page.

**Actions Completed:**
- New versions in `apps/web/src/bx/alt/<section>/` (own words, labels and CSS prefix); `bx/alt/gate.tsx` swaps a page for its new version.
- Released in the Lab: Settings D-F, Reports E-G, Home F-H, Money D-F, Accounting D-F, Stock moves (requests, transfers, counts).
- Review fixes on Money, Accounting and Stock moves: figures that did not agree (still owed, opening balance, VAT after credit,
  approved requests to issue), clipped tables, one competitor name in page text removed.
- Sample data: the VAT closing entry is never dated after today (`lib/demoAccounting.ts`); the sample warehouses have Arabic names
  (`lib/demoInventory.ts`), shown on Arabic pages by `warehouseName` (`bx/data.ts`).
- Sales, Purchasing and Stock items: half-done, in the WIP commit 7c8f2d5; not released.

**Database / System Result:** No database change. The Lab (bellvox-lab.pages.dev) is built from tags `lab-release-money-acc-moves`
and `lab-release-2`, which hold no unfinished work. The live app is unchanged.

**Safety Status:** Old UI and backend unchanged. Nothing pushed. Checks: tsc 0 and 429 Lab tests passed before each release.

## 2026-12-01 — New ERP screens: Ben's picks as defaults, his comments, and page-specific versions D (track-c, feat/bellvox-look; no SQL)

**Objective.** Ben voted in Lab v3 and said the pages all look the same, then: "keep what I chose; introduce new versions". Screens 33
and 34 of the walk (Reports, A report) were "so shit".

**Actions Completed.** `bx/picks.ts`: each screen opens on Ben's pick (others on B). His comment on stock request ("2 approve and twice
the wording"): version B no longer repeats the primary button or the title, the next step no longer repeats the rules, the request
title is its number. A new version D (A's frame with the page's own content), his picked A/B/C untouched: items (stock bar, price,
cost, margin, quick filters, cards, last purchases and sales), stock on hand (warehouse x item matrix, warehouse cards with value and
actions), customers (who owes most, ageing bars, credit used, last order and payment, Call / Remind, statement), suppliers (next
payment, last delivery, price list), stock requests (approval queue with big Approve / Reject), purchase orders (expected deliveries,
Receive in place), invoices (due chips, VAT, payment status), Reports (library with headline figures and trends) and report pages
(months side by side, charts, shares, balance check). Shared list gained a page band, quick filters, cards and data-built columns
(`bx/kit/BxList.tsx`, `bx/kit/viz.tsx`).

Later (evening): main merged in (72038ee; trial balance and VAT summary hooks joined to main's period picker; the new order form
also hides hold areas on sales orders). Ben picked D for Reports and said of A report "nuke options a b and c, D is more like what i
need": `ONLY_D` in `bx/picks.ts` keeps both screens on D alone, in the pages and in the Lab.

**Database / System Result.** None. Lab released (bellvox-lab.pages.dev).

**Safety Status.** Web `tsc` 0 errors; Lab tests 426 passed; D pages checked in a headless browser on the local Lab build (English,
Arabic, 1360 and 390 px). Not done: root `npm test`. Batch expiry chips on stock on hand wait for batch data in the sample.

## 2026-12-01 — New ERP screens (bx): every area clickable, on shared list and record pages (track-c, feat/bellvox-look; no SQL)

**Objective.** Ben's order through erp-master (1 Dec): replace the parked Directions with real ERP screens in the general direction of
Dynamics 365 (behaviour only, nothing copied), and go through the areas in order without waiting: Customers, Invoices, Purchasing,
Stock, Money, Accounting, Reports, Settings. Each area clickable end to end, three versions per new screen, in the Lab v3 walk,
released when done. Colour rule "red = brand only": main actions in ink, yes in green, no in berry.

**Actions Completed.**
- Shared pages in `apps/web/src/bx/kit/`: `BxList.tsx` (A: filter pane, sortable table, totals, side panel; B: list beside the details;
  C: grouped by status with count chips) and `BxRecord.tsx` (A: folding sections and side panel; B: paper and a next-step card;
  C: summary and tabs). Both open on B, the pattern Ben picked. Each area is a config in `apps/web/src/bx/areas/` (`sales.tsx`,
  `purchasing.tsx`, `stock.tsx`, `money.tsx`, `accounting.tsx`, `reports.tsx`, `settings.tsx`); `bx/routes.tsx` maps the addresses.
- Real sample actions where the sample API has them: request stock and cancel (sales orders), receive goods (purchase orders),
  approve or reject then issue (stock requests), approve, reject, send and receive (transfers), approve or reject (counts). The
  sample API's own rules answer (nobody approves their own) and a refusal is shown in plain words.
- Sample-only history where the sample company has none, marked on the page and read only: earlier purchase orders, transfers and
  counts; invoices from delivered orders, bills from received purchase orders, payments from paid invoices and bills.
- Ben's Lab comments: sales orders B, "waiting, open and ready should pop up more" (rows that need someone get a coloured edge and a
  solid badge, finished rows are quieter, on every list); customer B, "B with the expandability of A" (record B's sections fold).
- Every Home tile, menu link and button opens a built page or a plain "coming next" page; unknown bx addresses never show Home.
- Lab: `lab2/parts.ts` 2 helpers (`bxList`, `bxRecord`) and 41 new screens; Arabic names in `lab2/l10nNames.ts`; all words in
  `bx/words.ts` in English and Arabic.
- Commits 465b37a, 78d72eb, dacbcd2, 60edc52, 40be796, 8edaf0e, 078e0f6, a173707, 8e1164c.

**Database / System Result.** None (no SQL, no API change). The Lab (bellvox-lab.pages.dev) was released after each area; the
releases went out without new small pictures because free memory was under 4 GB (the release script's guard). bellvox-app was not
released (parked until Ben picks).

**Safety Status.** Web `tsc` 0 errors after each area; Lab tests 426 passed. Each area was checked in a headless browser against the
local Lab build (English, Arabic, 1360 px and 390 px; no page wider than the screen, no "undefined" text). The old UI, the backend
and main are untouched. Not done: the full `npm run typecheck` and `npm test` at the root (lean order: tsc + Lab tests only); the
screens are on the sample build only, not checked against live data.

## 2026-12-01 — Directions: three whole-app directions in the Lab; old screen versions parked (track-c)

**Objective.** Ben's reset ("the new UI is still a reskin"): three genuinely different directions, designed from the user's tasks for
owners and staff who are not into tech, each a clickable prototype of the same five jobs. The Design Lab now manages these.

**Actions Completed.**
- `apps/web/src/directions/` (new, Lab build and dev server only, at /directions). Nothing from the old pages is used: no registry
  or menu, no page kits, no pk-* styles, no old page names.
  - `words.ts`: plain words in English and Arabic ("money you're owed", "ask for stock").
  - `core.ts`: data and actions through the sample build's API, with its rules (a request is approved by someone else; only
    approved stock goes out). A "who is using it" switch (owner, manager, warehouse). Prototype values, marked on screen, where the
    sample build has no data (invoices, payments, due dates, selling prices).
  - The three directions:
    - A, "Just tell me what to do": a one-sentence morning check, a to-do feed, big steps one question at a time.
    - B, "Ask it": one box, typed or spoken (browser speech), Arabic or English; it opens the right short form, filled in.
    - C, "My work, simply": five calm places, each with one obvious next step; jobs open as one short sheet.
  - The five jobs in each: morning check; sell and send the invoice; ask for stock, approve, send out; receive goods; get paid or
    pay a bill.
- Lab:
  - The front page is /directions, with the three ways, each job's progress, comment counts and Ben's pick.
  - Five job screens (dirjob1-5) whose versions are the directions, shown in the address.
  - The old 98 screens' versions are parked (read-only, comments kept, "Parked" label, archive link). Choose fast is removed.
  - The release no longer writes the undecided checklist or the app build queue.
- bellvox-app: no change, and no more releases until Ben picks a direction.

**Database / System Result.** None. Front end only; no new endpoint.

**Safety Status.**
- tsc: 0 errors. Web tests: 575 pass.
- Every job of every direction checked on the live Lab, English and Arabic, 1360 and 390 px: no page errors, nothing too wide, no
  unfilled text. Job 3 run end to end in C: Mona asks; her own request shows "someone else must approve"; Karim approves; it goes out.
- Lab released without new version pictures (3.7 GB free). Not pushed; Ben pushes.

## 2026-12-01 — bellvox-app switched to live data (track-c)

**Objective.** The live new UI runs on real data with a real sign-in (Ben's yes; erp-master's order).

**Actions Completed.**
- Waited for the API to accept https://bellvox-app.pages.dev (main PR #142, ALLOWED_ORIGINS, erp-live still first). A plain preflight
  request then returned the origin as allowed.
- Built with `.temp/app-site/build.sh`: the real new-UI build with Ben's picks. It uses the same public values as erp-live (read
  from erp-live's deployed files; no secret). Published to bellvox-app.pages.dev. Ben added the site to Supabase Auth's redirect URLs.

**Database / System Result.** No change by this work. The site reads and writes the live database through the same API and rules as
erp-live; the database still checks every permission and approval.

**Safety Status.**
- Checked signed out: sign-in B, no demo banner, no Lab code, no page errors or failed requests, in English and Arabic at 1360 and
  390 px. Not checked signed in (Ben's account; he checks it).
- Kit screens are not in the real build: their pages show the working page until a picked version is built for real (build queue).

## 2026-12-01 — Home H to L (owner first), clearer borders, decisions stand out, a tidy pass; live new UI made ready for real data (track-c)

**Objective.** Ben's orders after showing Home to Grant ("the menu is good, the Home layout is not"), and the switch of the live new UI
(bellvox-app) to real data with a real sign-in (Ben's yes, via erp-master).

**Actions Completed.**
- Home H to L (`modules/core/HomeOwner.tsx`, new). Each answers the owner's questions in order: Am I OK? (cash in bank and in hand,
  and after open invoices and bills); Am I making money? (sales against last month, gross profit and margin, from the books); What
  needs me now? (requests with Approve and Reject right there, late customer money); What is due soon? (bills, the VAT return,
  best sellers running out); then the details. The versions: H answer strip; I cards in question order; J morning briefing; K cash
  panel and decisions column; L phone stack. Late customers and this week's bills are sample rows in the sample build (marked).
- Borders: `--hairline` light #857f74 (3.1:1 on the page, 4.0:1 on a card), dark #6b655d (3.3:1 and 2.9:1); inputs a step darker.
- Decisions stand out: main buttons larger and bolder; in the Lab, larger version letters, the pick marked in green, a larger Save,
  and Choose fast in red.
- Tidy pass (`new-ui.css`): one spacing scale, one heading style, two button kinds, no card in a card, a document's parts on one width.
- Live new UI: `APP_SPECS` now works in a real build. Page-kit screens are in the sample build only (their next steps are links or
  hints), so the real build shows the working pages for them. `ShellNew` takes `topbarExtra` (main's demo pill).
- Lab checklist grouped by section, from each screen's address.

**Database / System Result.** None. bellvox-app still runs the sample build. The switch to real data waits for bellvox-app in the
API's ALLOWED_ORIGINS (main, next-jobs), and for Ben to add bellvox-app to Supabase Auth's redirect URLs (he does it; not done here).

**Safety Status.**
- tsc: 0 errors. Web tests: 557 pass. Home H to L checked in light and dark, English and Arabic, 1360 and 390 px: no page errors,
  nothing too wide.
- The live build uses only public values, read from erp-live's deployed files; no secret is used or stored. Not deployed yet.
- Lab released without new pictures (3.0 GB free). Not pushed; Ben pushes.

## 2026-12-01 — Live new UI from Ben's picks, and "Choose fast" in the Lab (track-c, feat/bellvox-look)

**Objective.** erp-master's points 3 to 5 (Ben's orders of 1 Dec): a live new UI built from Ben's decisions that picks up new
decisions by itself, and a fast way to decide the screens without a pick.

**Actions Completed.**
- `lab2/applySpecs.ts` (new) and the `APP_SPECS=1` build switch (`vite.config.ts`, `main.tsx`): the new-UI sample build with no
  Lab panel. At every load it reads Ben's picks from the site's `/specs` (fallback: the copy in the build), sets each screen's
  version, and applies mixes and tweaks with the Lab's own code. A screen without a pick shows his archived 30 Nov pick (sample
  "offer", empty page B), or else version A.
- Site `bellvox-app.pages.dev` (Ben's yes, 1 Dec), files outside the repo in `.temp/app-site`. Its only function, `GET /specs`,
  reads the keys `lab2:spec:*` and returns only version, parts and tweaks per screen. No comments, notes, names or archive keys.
  Menu G's version label no longer holds a first name (version labels are in the site's code).
- Lab: "Choose fast", the panel's first tab. It lists every screen without a pick in walk order, with its version pictures side by
  side; one click saves and moves on, with Skip, "Look at it" and "n of 98 decided". The Lab release writes
  `.temp/lab2-undecided-checklist.md` each time.
- Lab release script: pictures are kept in a cache outside the build, taken one page at a time, and only the missing ones by
  default. Below 4 GB free memory a release goes out without new pictures and says so. The Lab panel is folded for the pictures (it
  narrowed the page by 400 px before).

**Database / System Result.** No database change. New Cloudflare Pages project bellvox-app (read-only use of the Lab's store).

**Safety Status.**
- tsc: 0 errors. Web tests: 557 pass.
- Live site checked headless: Ben's picks on Home, Menu, List, Doc and Record; no Lab code; no page errors. A search of the built
  site for the team's first names finds none.
- Old UI and the live ERP untouched. Not pushed; Ben pushes.

## 2026-12-01 — Ben's Lab comments of 1 Dec, and darker colours with hairlines (track-c, feat/bellvox-look)

**Objective.** Act on every comment Ben left in Design Lab 2 since the reset, and his colour request (new UI only).

**Actions Completed.**
- Menu C (his pick): the icon rail now opens into the full B menu on hover (folds back when the pointer leaves) or click (stays until
  a click outside, Escape or the fold button). Phones keep their own menu. G stays as an option.
- Home B (his pick): Reports and insights is half report tiles, half a chart he chooses (sales, profit or costs by month; bars in
  ink). Every Home B card can be hidden or moved ("Arrange my home page", kept per person on the computer).
- Sign-up: "Write a strong password" (was "Choose a password"); Arabic too. Sign-in switch: no change (Ben: the marketing team
  decides the account-creation flow).
- Document B (his pick): D's steps run across the top, with the next step and its buttons under them; the paper is full width.
- List D (his pick): an order card can be moved to another status, by dragging or with "Move to…". Only the moves the order page
  makes are done (New → stock requested; New → cancelled, after asking). Other moves are refused with who acts next. D can switch
  to B ("Board / List and detail").
- Record F (his pick): cleaned up. The name once, one line of contact facts, three figures, the everyday details, the rest folded,
  the orders under a clear heading. Avatars are neutral (no red).
- Colours: the page is a step darker (#e9e4da light, #121110 dark). New `--hairline` token on cards, panels, table rows and the menu
  edge. Cards and tables are white on the page. Input edges 3.7:1 (WCAG 1.4.11). Steps in ink, not red. Status text darker to keep AA
  on the darker page: amber and green 800, 5.6 and 6.1:1; ink 15.5:1; grey 5.0:1.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 557 pass.
- Checked in the local Lab build: Home B, Menu C (hover and click, Arabic), List A and D, Doc B (English, Arabic), Record F
  (English, Arabic), light and dark. Before and after pictures are in `.temp/lab2-colour-shots` (outside the repo).
- Old UI untouched (new-ui.css loads only in the new UI). Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 7: the form kit, settings pages and forms (track-c, feat/bellvox-look)

**Objective.** Continue Ben's order (every page in A–E): settings pages, the forms not yet in the Lab, the tutorial, the guide and
"Print or send".

**Actions Completed.**
- `modules/kit/FormKit.tsx` (new): the form kit, versions A–E (grouped list; two panes; search first; tabs; one question at a time).
  **Lab only**: sample values, and "Save" says what would be saved and sends nothing. In the real app the new versions say to use
  the old screen.
- `modules/kit/pagesForms.ts` (new): General, My settings, Licence, Integrations, Invoices and documents, E-invoicing, Inventory
  settings, Approval policies, Accounting setup, Connect WhatsApp and Telegram, Receive goods, Move between warehouses, Count stock,
  Import from a file, Set up your company.
- `modules/kit/pagesGuides.ts` (new): Tutorial and Guide in the list kit (sample rows). `pagesSales.ts`: "Print or send" is the
  invoice document with sending as the next step.
- `registry.tsx`: pages hidden in the old sample build show in the Lab build only (demoLab, labApp); Licence shows in the Lab build.
  `lab2/kitScreens.ts`: 18 more Lab screens. Arabic for every new text and name.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 557 pass.
- Not yet checked in a browser or released (the machine was low on memory); see the next entry.
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 6: the report kit and 9 report pages (track-c, feat/bellvox-look)

**Objective.** Continue Ben's order (every page in A–E): the report pages.

**Actions Completed.**
- `modules/kit/ReportKit.tsx` (new): the report kit, versions A–E (Dynamics report with period presets, a figures strip and folding
  groups; read first, in plain sentences; chart first, ink bars with full names; shares of the total with a running share; paper).
- `modules/kit/pagesReports.ts` (new): income statement and balance sheet (from the trial balance), profit and loss (from the
  finance figures), stock overview (from stock, items and requests); money owed, statement of account, sales by product, stock value
  and stock forecast are **Lab only for now**: sample rows in the sample build, a plain message in the real app (their old pages keep
  the real figures until they are wired).
- `registry.tsx`, `lab2/kitScreens.ts`: 9 more Lab screens (walk now 80). Arabic for every new text and name; the plain sentences
  are translated where they are shown (they were built from untranslated marks at first; found in the check).

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 503 pass.
- Headless check on the local Lab, each screen A–E in English and Arabic at 1360 and 390 px: the kit with rows, nothing too wide,
  no page errors. The balance sheet adds up on the sample books.
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 5: reports, settings and people lists (track-c, feat/bellvox-look)

**Objective.** Continue Ben's order (every page in A–E): the remaining list pages.

**Actions Completed.**
- `modules/kit/pagesCore.ts` (new): scheduled reports, alert rules, users, branches, apps, audit log, people, tasks, notifications,
  message outbox (list kit); a task (document kit). Users and audit read the real API's fields (found when the sample's audit
  rows broke the first try).
- `registry.tsx`: their `newComponent`; a `labApp` helper puts tasks, messaging, people and alerts in the Lab build with only their
  kit screens (new UI only). `lib/demo.ts`: those modules switched on in the new UI's sample. `parts.test.ts`: scheduled reports
  now opens its own Lab screen.
- `lab2/kitScreens.ts`: 11 more Lab screens (walk now 71). Arabic for every new text and name.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 476 pass.
- Headless check on the local Lab, each screen A–E in English and Arabic at 1360 and 390 px: the kit with rows, nothing too wide,
  no page errors.
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 4: Money and Accounting lists and documents (track-c, feat/bellvox-look)

**Objective.** Continue Ben's order (every page in A–E): Money (finance, treasury) and Accounting.

**Actions Completed.**
- `modules/kit/pagesMoney.ts` (new): expenses, payments, cash and banks, transfers between accounts, bank statements (lists); an
  expense, a payment, a treasury account, a bank statement (documents).
- `modules/kit/pagesAccounting.ts` (new): the journal, manual journals, the chart of accounts (lists); a posted entry, a manual
  journal, an account (documents).
- `registry.tsx`: their `newComponent`; finance and accounting show pages with a kit screen in the Lab build; treasury joins the
  new UI's sample build with only its kit screens. `lib/demo.ts`: treasury switched on in the new UI's sample (old UI unchanged).
- `lab2/kitScreens.ts`: 15 more Lab screens (walk now 60). Arabic for all new texts and names.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 443 pass.
- Headless check on the local Lab, each screen A–E in English and Arabic at 1360 and 390 px: the kit with rows, nothing too wide,
  no page errors. (Treasury first failed with "Page not found": the module was off in the sample; fixed.)
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 3: Inventory lists and documents (track-c, feat/bellvox-look)

**Objective.** Continue Ben's order (every page in A–E): Inventory.

**Actions Completed.**
- `modules/kit/pagesInventory.ts` (new): stock on hand, items to restock, reorder levels, requests, transfers, counts, adjustments,
  item groups, batches and expiry, stock ledger (list kit); a stock request, a transfer, a stock count and an item (document kit).
- `registry.tsx`: their `newComponent`; counts, item groups and batches shown in the Lab build through `demoLab` (new UI only).
- `lab2/kitScreens.ts`: 14 more Lab screens (walk now 45). Arabic for every new text and name.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 398 pass.
- Headless check on the local Lab, each screen A–E in English and Arabic at 1360 and 390 px: the kit with rows, nothing too wide,
  no page errors.
- Still to do in Inventory: overview, receive goods, move between warehouses, count stock (forms), inventory settings, approval
  policies, stock forecast.
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 2: the document kit, the sales invoice and Purchasing (track-c, feat/bellvox-look)

**Objective.** Continue Ben's overnight order (every page in A–E).

**Actions Completed.**
- `modules/kit/DocKit.tsx` (new): the document kit, versions A–E (Dynamics document with a details pane; paper; next step first;
  timeline; tabs under a fixed header), for every page that shows one document or record.
- `modules/kit/pagesSales.ts`: the sales invoice. `modules/kit/pagesPurchasing.ts` (new): purchase orders, suppliers, purchase
  invoices (lists), purchase order and purchase invoice (documents).
- `registry.tsx`: their `newComponent`; a `demoLab` helper shows pages the old sample build hides in the Lab build only (new UI).
- `lab2/kitScreens.ts`: 6 more Lab screens (walk now 31). Arabic for all new texts and names.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 356 pass.
- Headless check on the local Lab, each screen A–E in English and Arabic at 1360 and 390 px: the kit with rows, nothing too wide
  (paper B fixed for phones), no page errors.
- Not pushed; Ben pushes.

## 2026-12-01 — Every page in 5+ versions, part 1: the list kit and the Sales lists (track-c, feat/bellvox-look)

**Objective.** Ben via erp-master (30 Nov, night): management only cares about the new UI; every page of the app gets at least 5
versions (A–E) in Design Lab 2, built once per page type. List of pages: `.temp/2026-11-30-all-pages-versions.md` (102 addresses,
77 pages to do).

**Actions Completed.**
- `modules/kit/ListKit.tsx` + `kit.css` (new): the list kit, versions A–E (Dynamics list with a details pane; list and details side by
  side; grouped; cards; dense grid with column filters, sorting and a totals line). Each page gives its config (title, data, columns,
  states); `listScreen(cfg)` makes its new-UI component. In the sample build, a page whose data the sample server lacks shows its own
  sample rows, marked "Sample rows (demo)".
- `modules/kit/pagesSales.ts`: Customers, Sales invoices, Prices, Online orders (same API as the old pages). `registry.tsx`: their
  `newComponent`; the sample build's sales app gets the three missing pages as new-UI-only, so the Lab can show them.
- `lab2/kitScreens.ts` (new): a Lab 2 screen per kit page (its own pick, comments, mixes and tweaks), added to the walk after the 21.
- Arabic: kit texts in `i18nMoreUi.ts`, Lab names in `l10nNames.ts`; `modules/kit/kit.test.ts` checks every kit and page text.
- Lab panel: the counters read "4 of 21" / "4 من 21" (no slash that RTL reverses); the folded tab sits at the bottom edge on phones.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 338 pass.
- Headless check on the local Lab, each page A–E in English and Arabic at 1360 and 390 px: the kit is on the page with rows, nothing
  too wide, no page errors.
- The old UI is unchanged (new components only; new-UI-only pages in the sample build).
- Not pushed; Ben pushes.

## 2026-12-01 — Create company A asks where the company works; Lab panel as a phone bottom sheet; Lab names in Arabic (track-c, feat/bellvox-look)

**Objective.** Queue item from the main merge (inputs-fix #133: "Where does your company work?"), and erp-master's two follow-ups on
the panel-first Lab: a bottom sheet on phones, and Arabic for screen, version and part names.

**Actions Completed.**
- `components/CreateCompanyNew.tsx`: the shared form logic (`useCompanyForm`) keeps the company's country (phone region) and, after
  creating the company, saves it the same way as the old screen (`PUT /v1/core/org/phone-region` when it is not Egypt). Version A
  (Ben's pick) asks "Where does your company work?" (`CountrySelect`) in its renamed step "Country, money and time"; choosing a
  country fills its usual currency and time zone, and the time zone line says where it came from (this computer, the country, or
  you). The review shows the country by name. New Lab part `createco.country`. Arabic for the new texts.
- Lab panel on phone widths (`lab2/Lab2.tsx`, `lab2Css.ts`): a bottom sheet with three heights. Peek (the default) is one row:
  Back, "4 / 21", Next, Save, "More ▴"; half and full show the whole panel with a handle (▾ ▴). The page gets room under it. The
  folded tab sits at the bottom edge on phones.
- `lab2/l10nNames.ts` (new): Arabic for all 349 screen, version and part names in `parts.ts`, shown through `N()` in the panel
  (screen list, versions, parts, comments); `l10n.test.ts` checks that every name has Arabic.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 326 pass.
- Headless check on the local Lab: peek (41 px), half and full at 390 px in English and Arabic; nothing too wide; no page errors.
  Create company A in English and Arabic at 1360 px: the UAE fills AED and Asia/Dubai; the review shows "United Arab Emirates".
- Not checked: creating a real company with another country (the sample build has no server); the save call is the old screen's.
- Not pushed; Ben pushes.

## 2026-12-01 — Design Lab 2: the side panel is the way in; Ben starts fresh (track-c, feat/bellvox-look)

**Objective.** Ben (via erp-master): "the ui menu is stupid; for tomorrow consider I didn't choose anything and it's my first time;
redo the side panel to be the main access for Design Lab, from sign in to all the pages; and keep the comments I mentioned".

**Actions Completed.**
- `lab2/Lab2.tsx`: the bottom Lab bar is gone. Everything is in the side panel:
  - a header with the person, language, phone widths and "All questions";
  - the walk: Back, a list of every Lab screen in walk order (Sign in first, ✓ when picked), Next, a progress line and
    "4 of 21 · 0 picked";
  - the screen's version letters, "Comment on a part" and "Note on this screen";
  - then the draft line with the one save, and the tabs Versions, Parts (mix and tweaks), Notes, History.
  The panel folds to a thin dark tab on the page's edge ("Design Lab · 4/21"), never a floating bar. The first visit to the Lab's
  front page opens Sign in with a three-line intro and "Start" (Start forgets that computer's old drafts and versions).
- `lab2/Walk.tsx`: `WALK_SCREENS` (the Lab screens in walk order) and `screenUrl`. The "Your view" box keeps only likes and
  dislikes: its own version tabs and save button are gone (that save sent only the version and would have dropped parts and tweaks).
- `lab2/l10n.ts` (new) and `l10n.test.ts`: the panel's own words in Arabic, with a test that every panel text has its Arabic.
  Part and version names (from `parts.ts`) are still English.
- Lab store (KV `DECISIONS`, outside the repo), Ben's fresh start:
  - archived, each copy checked against the original: `archive:p:Ben:2026-12-01`, `archive:lab2:notes:Ben:2026-12-01`,
    `archive:lab2:spec:{createco,emptypage,sample,signin}:Ben:2026-12-01`;
  - then `p:Ben` emptied, `lab2:notes:Ben` emptied, the four `lab2:spec:*` keys deleted;
  - kept: all comments (`lab2:c:Ben`): 3 on Home "Figures", 2 whole-screen notes on the Menu, all still open.

**Database / System Result.** No ERP database change. Lab store as above. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 323 pass (2 new).
- Headless check on the local Lab, English and Arabic at 1360 and 390 px: the front page opens Sign in with the intro; Start, then
  Next three times reaches Home ("4 of 21"); the panel tabs are in Arabic in Arabic mode; folding leaves the edge tab; no bottom bar;
  nothing too wide; no page errors.
- The live feed after the reset: 0 picks, 5 comments kept.
- Not pushed; Ben pushes.

## 2026-11-30 — Lab 2 panel fixes after erp-master's check of the Home A pictures (track-c, feat/bellvox-look)

**Objective.** Four points from erp-master on the first pictures of the panel's editing.

**Actions Completed.**
- Order: checked, it did apply. On screen, before the swap: Sales this month > Customers owe you; after: Customers owe you > Sales
  this month (English and Arabic). A "before" picture was added next to the "after" one.
- Padding of a part taken from another version: it is now wrapped (display: contents) in the classes that only the other version's
  page has (for example `hm-b`), so styles scoped to that version still reach it. B's figures box has no padding of its own (the
  seamless rule), so the text touched the outline: the outlines are now drawn 8 px outside the part.
- The Order list shows only each item's name, one line each, with the arrows on the same line.
- One save: the bar's save button hides while the panel is open; both have the same label ("Save as my pick (3 edits)").

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 318 pass. Home A test in English and Arabic at 1360 px: order, padding wrapper, one save button, label,
  Undo/Redo; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2 steps 2 and 3: mixing parts and the five tweaks, in the side panel (track-c, feat/bellvox-look)

**Objective.** Ben (via erp-master): "you still didn't give me edits in the tab". His go for Lab steps 2 and 3 inside the panel: select
a part and edit it right there, live: take it from another version, and the tweaks; all in the draft with undo; "Save as my pick"
saves the assembled screen.

**Actions Completed.**
- `lab2/assemble.ts` (new):
  - mixing: the other version is opened once in a hidden frame of the same width and language (`?lab2probe=1&lab2v=X`, which
    mounts no Lab bar); the part's finished HTML is copied next to this version's part, and the original is hidden, so React keeps
    working; the copy shows the look, its buttons work only once the screen is built (step 4);
  - tweaks: show/hide, spacing (tight, normal, roomy), look (as built, card, plain, highlight), order of the part's items (CSS
    `order`), label in English and Arabic (drawn by CSS from an attribute; no React text is changed);
  - a part's heading, items and label clean-up skip parts nested inside it (Home A: "Start something" sits inside "Things that
    need you"; found in the check).
- `lab2/Edit.tsx`: `useDraft` (version, mixes, tweaks; Undo/Redo with a History line per change; kept on this computer; seeded from
  the saved pick); the Parts tab edits the selected part (mix letters greyed with the reason "Version X has no …"; menu screens say
  their parts belong to each version's layout); "Save as my pick" in the panel.
- `lab2/Lab2.tsx`: the draft drives the version shown and is put on the page every half second; the bar's save button says
  "Save B + 1 edit as my pick". `lab2/api.ts`: `saveSpec` sends parts and tweaks. `lab2/parts.ts`: `noMix` on Menu and Phone menu.
- Outside the repo: `.temp/lab-site/functions/lab2api/spec.js` stores parts and tweaks (checked: known shapes, short texts, at most
  80 parts), for Ben's pick and for others' advice.

**Database / System Result.** None. Released to the Lab (new Lab API code for saving picks).

**Safety Status.**
- tsc: 0 errors. Web tests: 318 pass.
- Headless check on the local Lab and its local store:
  - Home A, English and Arabic at 1360 px: Figures taken from B, spacing roomy, first two items swapped, "Start something" renamed
    "Start here" / "ابدأ من هنا"; Undo and Redo; nothing too wide; no page errors;
  - Menu B: the mix reason shows; spacing tight and look highlight on Sections; saved as the pick; a fresh browser shows the saved
    edits from the store;
  - every Lab screen: a part mixed from another version and a tweak applied, no errors, nothing too wide; the phone menu works in
    the phone frame (the panel opens from the bottom and covers much of the small screen).
- The first mix check of a part takes about 10 seconds (one hidden page per version); after that it is instant.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2 side panel (track-c, feat/bellvox-look)

**Objective.** Ben's go (30 Nov, in the track-c chat): "go with all the advised options on the panel" (plan
`.temp/2026-11-30-lab2-side-panel-plan.md`, Q1a–Q6a). A panel beside the screen, like the old Design Lab's, so editing feels good and
parts are not misclicked.

**Actions Completed.**
- `lab2/Edit.tsx` (new): the panel with four tabs.
  - Versions: a small picture of every version (Q3a), the like/dislike and pick box.
  - Parts: the screen's named parts as a list; resting on a row outlines the part on the page; a click selects it (solid outline,
    "Comment on this part"); parts not in the version shown are grey (Q2a). "Take this part from" and "Tweak" are shown greyed:
    they come with mixing and the knobs (Q5a).
  - Notes: the comments panel, moved in.
  - History: version changes with Undo/Redo (also Ctrl+Z, Ctrl+Shift+Z), "Back to the saved pick", "Back to the start", "Save as my
    pick". Changes are a draft until saved (Q4a); a "Draft" line shows when the version shown is not the pick.
- `lab2/Lab2.tsx`: one "Edit" button (and Ctrl+Shift+D) replaces "Your view" and "Comments"; the page gets 400 px narrower while the
  panel is open (Q1a); ⇄ moves it to the other side; on phone widths it opens from the bottom. Grant and Chris get the same panel;
  their saves are advice (Q6a, unchanged rule).
- `lab2/lab2Css.ts`: the panel's styles. `mountLab2` lists the screens for the picture script.
- Outside the repo: `.temp/lab-site/shots.mjs` takes the pictures (127 for 21 screens, about 4 minutes, 2.7 MB) and `release.sh`
  runs it after the build.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 318 pass.
- Headless check on the local Lab: open (body margin 400 px, nothing too wide), 6 pictures load, Ctrl+Z and Ctrl+Shift+Z, outline on
  hover, select, "Comment on this part" opens Notes on that part, 3 history rows, ⇄, Ctrl+Shift+D closes and clears the margins; no
  page errors.
- Not done: the panel in the phone-width frame (it closes while the frame is open).
- Not pushed; Ben pushes.

## 2026-11-30 — Menu version G from Ben's notes (track-c, feat/bellvox-look)

**Objective.** Ben's two notes on the menu (Lab 2, "Note on this screen", version B): "C, and expands to B on demand (hover or click)"
and "after taking the B and C recommendation make a new page with more life, it's a bit bland".

**Actions Completed.**
- `components/frame/Frame.tsx`: version G (`RailToMenu`). C's big search and an icon rail that opens into B's full menu (Home,
  Pinned, Recent, sections with their pages) after a short rest of the mouse, or on a click on a section (that section opens). It
  folds again when the mouse leaves or on a click outside. "Keep the menu open" pins it (kept on this computer); the page then gets
  narrower instead of being covered. On a phone it is B's drawer.
- `frame.css`: more life without red text: a warm dark rail, a colour per section (icon tile and a marker on the active section), a
  smooth slide (none with reduced motion).
- G added to `ShellNew.tsx`, `lab2/parts.ts`; Arabic for the two new labels.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 318 pass.
- Headless check on the local Lab: hover opens, leaving folds, a click on Stock opens Stock, the pin widens the menu column (264 px);
  English and Arabic at 1360 px and the phone drawer at 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — VAT month versions D, E, F; the VAT month is now a Lab 2 screen (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the VAT month (Grant's accounting screen; Ben decides, Grant advises).

**Actions Completed.**
- `modules/finance/VatMonthMore.tsx`, three new layouts:
  - D: a checklist of four steps (documents in, books match the documents, close, pay by the due date), each ticked or flagged,
    with the close or pay buttons under the step you are on;
  - E: where the VAT comes from (output VAT − input VAT = the result, as bars; a bar per section; a click shows that section's
    documents);
  - F: documents first (the month's documents open, a chip per section, the totals and the buttons in a bar below).
  They use the same data, rules and buttons as A–C (`useVatSummary`, `useVatMonth`, `Actions`).
- Part names on A–C in `VatMonthNew.tsx`; the Lab screen `vatmonth` in `lab2/parts.ts` (question `vatpage`; it was a card before).
  The documents block can start open (`Documents open`).
- Fixed in B: on a phone the return and its side panel were wider than the screen (`.ac-return` now `minmax(0, 1fr)`).
- Arabic in `lib/i18nMoreUi.ts`; the file is in `MORE_UI_FILES`.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 318 pass.
- Headless check of the sample build: A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not checked: closing and paying from D–F against a month that has ended (the sample month is still open); the buttons are the same
  `Actions` block as A–C.
- Not pushed; Ben pushes.

## 2026-11-30 — Trial balance versions D, E, F; the trial balance is now a Lab 2 screen (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the trial balance (Grant's accounting screen; Ben decides, Grant advises).

**Actions Completed.**
- `modules/accounting/TrialBalanceMore.tsx`, three new layouts:
  - D: two statements (balance sheet accounts and profit and loss side by side) with the check "assets = liabilities + equity +
    profit so far";
  - E: find an account (search by code or name, kind chips, "only accounts with entries", sortable columns, balances marked Dr or Cr);
  - F: where the balances are (horizontal bars per kind, full account names, ink bars; the chart rules from main).
  They use the same data as A–C (`useTrialBalance`); a click opens the account's lines.
- Part names on A–C in `TrialBalanceNew.tsx`; the Lab screen `tb` in `lab2/parts.ts` (question `tbpage`; it was a card before).
- Fixed in B: on a phone the "in, out" amounts in "What moved most" went past the screen edge; they now wrap (`acc.css`).
- Arabic in `lib/i18nMoreUi.ts` (also "Assets", "Liabilities", "Kind", which had none); the file is in `MORE_UI_FILES`.

**Database / System Result.** None. Released to the Lab.

**Safety Status.**
- tsc: 0 errors. Web tests: 315 pass.
- Headless check of the sample build: A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors. D's check adds up
  on the sample data (1,122,550 = 118,700 + 750,000 + 253,850).
- Not pushed; Ben pushes.

## 2026-11-30 — Main merged into feat/bellvox-look (PRs #133-#137) and two follow-ups in the new UI (track-c)

**Objective.** erp-master: the new UI gets the inputs-fix work from main (company basics, phones abroad, item groups, Items to restock,
QR pictures, calmer chart, licence, brand kit).

**Actions Completed.**
- Merge `94bf997` (18 commits). Conflicts: `registry.tsx` (kept both: `newComponent`/`newOnly` and main's `visible`; the Stock report
  and Items to restock pages; the page filter checks both `newOnly` and `visible`) and this file (both sets of entries kept).
- `ShellNew.tsx`: the licence banners (`LicenceBanner`), as in the old shell.
- `HomeNew.tsx`: the low stock to-do and the "Items low" count open Items to restock (`/inventory/restock`), like main's other low stock
  links.

**Database / System Result.** None (sql/117-119 are already live from main). Released to the Lab.

**Safety Status.**
- tsc: 0 errors in web, api and shared. Tests: web 312, api 851 (7 skipped), shared 131 (1 skipped); all pass.
- Sample build: Home A, C and Items to restock checked in English and Arabic at 1360 and 390 px.
- Not pushed; Ben pushes. Never merged into main.

## 2026-11-30 — Ben's Lab 2 comments: red only for bad things, Home figures and actions, general notes (track-c, feat/bellvox-look)

**Objective.** Ben's comments in Design Lab 2 (Home A, part "Figures") and his checklist #14 via erp-master: red text only for bad things;
figures that show good or bad; general notes; fewer misclicks when commenting.

**Actions Completed.**
- Colour rule (new UI only, `new-ui.css`): `--primary-text` (links, active menu item, steps, chips) is now ink (paper in dark mode), not
  red. `--primary-soft` is a warm grey wash. The focus ring `--ring` is ink, so a focused field no longer looks like an error. Text links
  carry an underline. Red stays for the main button fill and the brand panels. Rules that mean "bad" now use `--destructive-foreground`:
  unbalanced totals, `.ac-bad`, late VAT month, sales trend down, the bad marker on Home. The document kind label is grey.
- Home (`HomeNew.tsx`, `HomeMore.tsx`, `home.css`):
  - figures: sales against last month with a green ▲ or red ▼; "late" money in red, "Nothing late" in green; values in ink;
  - in A and C, the figures are stacked cards;
  - "Start something": equal-size buttons in a grid; "Choose" picks which ones show (kept on this computer per user);
  - a "Reports and insights" block of shortcuts in A, B and C (new Lab part `home.reports`).
- "/" shortcut (`Frame.tsx`): typing "/" in the Lab comment box no longer jumps to the search (the box is in a shadow root; the check now
  reads `composedPath()[0]`).
- Lab 2 (`Lab2.tsx`, `parts.ts`, `lab2Css.ts`):
  - "Note on this screen": a note on the whole screen (part `<screen>.whole`), kept with the screen's comments; the comments panel
    always offers one;
  - "Comment on a part": the first click only selects the part (solid outline and "Comment on …? Comment here / Cancel"); a second
    click or "Comment here" opens the comments; Esc cancels. The hover outline is now thin and dashed.
- Arabic for the new texts in `lib/i18nMoreUi.ts`.

**Database / System Result.** None. Released to the Lab (bellvox-lab.pages.dev). The Lab API needed no change (`home.whole` is a valid part).

**Safety Status.**
- tsc: 0 errors. Web tests: 306 pass.
- Headless check of the sample build: Home A–F and journal A, D–F in English and Arabic at 1360 and 390 px; nothing too wide; no page
  errors. List, trial balance, report library and VAT checked by eye for red text.
- Lab behaviour checked on the local Lab (local store only): select then confirm, Esc, the whole-screen note, "/" typed in the box.
- The old UI is unchanged: every edited stylesheet loads only on new-UI screens.
- Not pushed; Ben pushes.

## 2026-11-30 — Journal entry versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the journal entry (Grant's accounting screen), now a real Lab 2 screen.

**Actions Completed.**
- `modules/accounting/JournalMore.tsx`, three new layouts:
  - D: T-accounts (the lines, with each account drawn as a "T" under them that fills in as you type);
  - E: start from a common entry (rent, owner's money, depreciation, a correction, opening balances), then the lines;
  - F: paste lines ("account code, debit, credit, note") with a live check of what was understood.
  They use the same checks and the same "Save for approval" / "Post now" as A–C (`useJournalEditor`).
- Part names on A–C in `JournalFormNew.tsx`; the Lab screen `journal` in `lab2/parts.ts`; Arabic in `lib/i18nMoreUi.ts`; styles in
  `accounting/acc.css`.
- Fixed during the check:
  - In D the T-accounts sat beside the lines, so the Note column was cut off at 1360 px. The Ts are now under the lines.
  - In D a credit to Capital said "goes down". Each T now follows the account kind: assets and expenses go up with a debit;
    liabilities, equity and revenue go up with a credit.
  - In F the "Add lines" button looked like plain text and then stretched across the page. It is now a red button sized to its text.

**Database / System Result.** None. Released to the Lab (bellvox-lab.pages.dev).

**Safety Status.**
- tsc: 0 errors. Web tests: 306 pass.
- Headless check of the sample build: A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors. Lines filled
  through F's paste box and shown in D: two Ts drawn, Capital "goes up".
- Not pushed; Ben pushes.

## 2026-11-30 — Sales forecast versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the sales forecast.

**Actions Completed.**
- `ForecastNew.tsx`, three new layouts:
  - D: up and down (two columns with each line's change in percent);
  - E: small lines per row (the last three months, then the forecast dashed, per 30 days);
  - F: ranked by forecast value, with each line's share and the running share (the few that make most of the sales).
  They use the same numbers from `useSalesForecast`.
- Arabic for the new texts.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 303 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Report builder versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the report builder.

**Actions Completed.**
- `BuilderNew.tsx`, three new layouts:
  - D: the printed page (the report laid out as paper, with the sentence still editable at the top);
  - E: chart first (the chart large, the sentence as its caption, the table folded);
  - F: step by step (which data, what to see, narrow down, your report).
  They use the same `useReportBuilder` and the same pieces as A–C.
- Arabic for the new texts.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 303 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- The chart is still the shared blue ReportChart.
- Not pushed; Ben pushes.

## 2026-11-30 — Report library versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the report library.

**Actions Completed.**
- `LibraryMore.tsx`, three new layouts:
  - D: mine first (pinned with ☆ and recently opened, kept on this computer), then every area;
  - E: browse in columns (area, then report, then what it answers with Open and run);
  - F: A to Z with a letter bar.
  They use the same reports and the same "only what you can open" rule as A–C.
- Arabic for the new texts.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 303 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Confirm (risky actions) in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next question: how a risky action is confirmed (shown on Cancel order). It was a card in Lab 2.

**Actions Completed.**
- `components/FormToggle.tsx` (`ConfirmButton`, new UI only; the old UI still asks in place): named parts on A–C, and three new ways:
  - D: press and hold (mouse, touch, Enter or Space) until the button fills; letting go early does nothing;
  - E: type "yes" to confirm;
  - F: slide to confirm (works with the arrow keys too).
  The action itself is unchanged.
- Lab 2 screen `confirm` (on `/sales/orders/o2`, beside the document page).
- Arabic for the new texts and for 3 texts that had none ("Keep it", the undo count, "Order taken").

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 303 pass.
- Headless check:
  - D: a short press did nothing; a full hold cancelled the sample order;
  - E: the button stays off until the word is typed;
  - F: reaching the end confirms;
  - English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- One run hit a headless-browser screenshot crash (not a page error); rerun clean.
- Not pushed; Ben pushes.

## 2026-11-30 — Send goods out in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: send goods out (the warehouse clerk's phone form). It was a card in Lab 2.

**Actions Completed.**
- `RequestNew.tsx`: named parts on A–C, and three new layouts:
  - D: send the same again (the person's recent requests; one tap copies the warehouse, items and reason);
  - E: big item tiles;
  - F: type or scan item codes (code or barcode; Enter adds one, again adds one more).
  They use the same `useNewRequest`; a manager still approves before the goods leave.
- Lab 2 screen `clerk` (`/inventory/requests/new`).
- Arabic for the new texts and for 11 A–C texts that had none (the one-tap reasons, the step questions).

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 300 pass.
- Headless check: A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Settings in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: settings (the "All settings" page). It was a card in Lab 2.

**Actions Completed.**
- `SettingsNew.tsx`: named parts on A–C, and three new layouts:
  - D: tabs by group;
  - E: "I want to…", every setting written as a task;
  - F: most used first (counted per person on this computer), then everything A to Z under letters.
- Lab 2 screen `settings` (`/settings/all`).
- Arabic for the new texts and for 13 settings texts that had none (the descriptions, the search).
- Phone-width fixes, new UI only:
  - B's panes now shrink;
  - long option labels wrap (`new-ui.css`), which also fixes the company settings page at 390 px. The old UI is unchanged.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 297 pass.
- Headless check: A–F in English and Arabic at 1360 and 390 px; nothing too wide after the fixes; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Approvals versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": approvals.

**Actions Completed.**
- `ApprovalsMore.tsx`, three new layouts:
  - D: by person, with ticks to approve several at once (each one decided by the same call, rule and audit as before, one by one);
  - E: a board (waiting / approved, not sent out / decided);
  - F: oldest first, with a waiting bar that turns red after a day.
- Arabic for the new texts and for 19 approvals A–C texts that had none.
- Approvals C's table gets a scroll wrapper; it was wider than a phone.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 294 pass.
- Headless check: A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Report page in Lab 2, with versions D, E, F; red link buttons readable (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: the report page (Stock report). It was a card in Lab 2.

**Actions Completed.**
- `StockReportNew.tsx`: named parts on A–C.
- `StockReportMore.tsx`, three new layouts:
  - D: a matrix of items by warehouse, with low and empty cells tinted;
  - E: what to do, i.e. only the lines below their reorder level, each with "Order more" and, when another warehouse has enough,
    "Move from …";
  - F: a paper report (heading, the filters used, totals, the table, Print).
- Lab 2 screen `report` (`/inventory/report`). Arabic for the new texts and for 9 report A–C texts that had none.
- Fixes found by the checks:
  - the report table had no scroll wrapper, so A and B were wider than a phone;
  - a link styled as the main red button showed red text on red (the new UI's link colour won). `new-ui.css` now keeps it white,
    everywhere.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 294 pass.
- Headless check: A–F in English and Arabic at 1360 and 390 px; nothing too wide after the fix; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Form page in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: the form page (a new sales order). It was a card in Lab 2.

**Actions Completed.**
- `OrderFormNew.tsx`: named parts on form A–C.
- `OrderFormMore.tsx`, three new layouts:
  - D: a catalogue of item tiles with a cart beside it (tap to add, − / + for quantity);
  - E: fill in the paper, with a new empty line appearing when the last one is used;
  - F: paste lines ("code quantity price") with a live check of what was understood.
  Prices, units, VAT, checks and saving stay in `useOrderForm`, unchanged.
- Lab 2 screen `form` (`/sales/orders/new`). Arabic for the new texts and for 3 form C texts that had none.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 291 pass.
- Headless check:
  - A–F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors;
  - D adds tiles to the cart; F understood 2 of 3 lines (the bad one flagged) and added them.
- Not pushed; Ben pushes.

## 2026-11-30 — Record page in Lab 2, with versions D, E, F; two phone-width fixes (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: the record page (shown on a customer). It was a card in Lab 2.

**Actions Completed.**
- `SalesNew.tsx`: named parts on record A–C.
- `SalesRecordMore.tsx`, three new layouts:
  - D: a contact card with Call, WhatsApp and Email buttons, then the orders as a feed;
  - E: the customer at a glance (figures, orders per month as bars, orders by status);
  - F: every customer listed beside the open record.
- Lab 2 screen `record` (`/sales/customers/c1`). Arabic for the new texts.
- Fixes found by the phone-width check (they also affected the existing A and C):
  - the customer's orders table had no scroll wrapper, so it made the page wider than a phone;
  - the C sheet's single column could not shrink below its content.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 288 pass.
- Headless check: A–F in English and Arabic at 1360 and 390 px; nothing too wide after the fixes; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Document page in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: the document page (shown on a sales order). It was a card in Lab 2.

**Actions Completed.**
- `SalesNew.tsx`: named parts on document A–C.
- `SalesDocMore.tsx`, three new layouts:
  - D: a timeline, with the next step and its buttons at the current point;
  - E: tabs under a fixed header that holds the main action;
  - F: stacked sections with the buttons in a bar at the bottom.
  They use the same order, actions, lines, shipments and history as A–C.
- Lab 2 screen `doc` (`/sales/orders/o1` in the sample build). Arabic for the new texts.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 285 pass.
- Headless check: A, D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- One load-order error, from the two files importing each other, was found and fixed before release.
- Not pushed; Ben pushes.

## 2026-11-30 — List page in Lab 2, with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** The walk's next screen: the list page (shown on Sales orders). It was a card in Lab 2; now it is the real screen with
3 more versions.

**Actions Completed.**
- `SalesNew.tsx`: named parts on list A–C (`fpart('list' | 'doc' | 'record', id)`, one file holds three Lab screens).
- `SalesListMore.tsx`, three new layouts:
  - D: a board by status;
  - E: a dense grid with a filter box on every column, sorting and a totals line;
  - F: a feed by day, each order one sentence.
  They use the same orders, search and view as A–C.
- Lab 2 screen `list` (`/sales/orders`).
- 31 texts on the list, document and record pages had no Arabic; they are translated now (`i18nMoreUi.ts`, the test covers both files).

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 282 pass.
- Headless check: A, D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Phone menu versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the phone menu.

**Actions Completed.**
- `components/frame/Frame.tsx`, three new phone-only layouts:
  - D: a round button at the bottom corner opens a sheet with the page search and the sections;
  - E: the current section's name under the bar opens the sections and their pages;
  - F: the ☰ button opens every page as an icon grid, like a phone's home screen.
- They replace the drawer only at phone width; the computer menu is its own question.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 279 pass.
- Headless check at 390 px in English and Arabic: each opens; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Menu versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the menu (app frame).

**Actions Completed.**
- `components/frame/Frame.tsx`, three new layouts:
  - D: C's big search plus a Dynamics Finance navigation pane (Favorites, Recent, Workspaces, Modules), from Ben's earlier note
    "I like C search first but the Dynamics Finance style menu";
  - E: a site map ("All pages" opens every section's pages at once) and a breadcrumb;
  - F: a dock of the sections at the bottom of the screen.
- On a phone, D, E and F use the drawer (the phone menu is its own question). `ShellNew.tsx` offers A–F.
- Arabic for the new texts, and for 4 menu texts that had none (`i18nMoreUi.ts`, test covers `Frame.tsx`).

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 279 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Home page versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything": the home page, in walk order after the setup intro.

**Actions Completed.**
- `modules/core/HomeMore.tsx`, three new layouts:
  - D: briefing in plain sentences, every number a link;
  - E: board by urgency (needs you now / keep an eye on / start something);
  - F: my blocks. The person turns blocks on and off and orders them, kept per person on this computer (Ben's note: "each role should
    have different things to see, all customizable per company"). Saving it for the company needs the server: later.
- They use the same data as A–C (`useHomeData`).
- Home A–C had 26 texts with no Arabic (figures, to-dos, labels); they are translated now in `i18nMoreUi.ts`, and its test covers
  `HomeNew.tsx`.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 279 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Ben's notes from Lab 2: sign-in B with A's brand half; create company A picks up the time zone (track-c, feat/bellvox-look)

**Objective.** Ben's likes and dislikes in Lab 2 are change requests:
- sign-in B: "simplicity of entry, add the gradient and half page from A and keep this style in the other half";
- create company A: "how you arrange timezone, it should be picked up immediately".

**Actions Completed.**
- `SignInNew.tsx`: version B now has A's dark half page with the red glow on the start side and B's one question at a time on the other.
  The brand half is one piece shared by A and B. On a phone it becomes a band at the top.
- `CreateCompanyNew.tsx`: version A no longer asks for the time zone. It shows "Time zone: …, taken from this computer" with "Change"
  (the zone was already read from the browser).
- Create company A–C had 13 texts with no Arabic; they are translated now (`i18nMoreUi.ts`). The table's test also covers `SignInNew.tsx`
  and `CreateCompanyNew.tsx`.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 279 pass.
- Headless check: sign-in B and create company A in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2 walk fix (step 5); empty start in Lab 2 with versions D, E, F (track-c, feat/bellvox-look)

**Objective.** Ben: "https://bellvox-lab.pages.dev/?lab2walk=5 is broken: I can't vote nor access the live webpage".

**Actions Completed.**
- Cause:
  - step 5 (the empty start, the setup intro) was not a Lab screen yet, so the walk showed only its card over the home page, with no real
    screen to use;
  - a walk address on the wrong page (an old link) was not moved to the step's page.
- Fix:
  - the empty start is now a Lab screen (`/sales/empty-preview`, also in the LAB2=1 build) with named parts;
  - any walk address moves to its step's own page (`Lab2.tsx`);
  - a pick saved while a question was still a card (under its question id) still counts once the screen is in Lab 2 (`pickOf`), so
    Ben's "emptypage B" is kept without changing the store.
- Empty start D (a picture of the result), E (choose how to start: tiles), F (say it: a box with suggestions), in `EmptyStart.tsx`.
  - Arabic for them and for the preview's sample texts in `i18nMoreUi.ts`.
  - The translation test now lists every missing text at once.

**Database / System Result.** None (no store change; Ben's picks and notes kept).

**Safety Status.**
- tsc: 0 errors. Web tests: 279 pass. Biome: `src/lab2` clean.
- Headless sweep of all 25 walk steps as Ben at 1440 px on a local copy:
  - every screen step loads the page with "Your view" and the pick;
  - every card step shows its options;
  - a comment posts and pins on step 5;
  - no page errors; no failed API calls.
- Not pushed; Ben pushes.

## 2026-11-30 — Create company versions D, E, F (track-c, feat/bellvox-look)

**Objective.** "3 more options on everything", second screen of the walk.

**Actions Completed.**
- `components/CreateCompanyMore.tsx`, three new layouts:
  - D: one sentence with the boxes inside it;
  - E: name and language first, Egypt's defaults folded under "Change", what Create does beside it;
  - F: a set-up checklist that opens in place.
  They share the form of A–C (`useCompanyForm`, passed in).
- Arabic for D–F in a new table, `lib/i18nMoreUi.ts`, with its own test (`i18nMoreUi.test.ts`): Arabic, placeholders, no duplicates,
  every text covered. It also covers sign-in D–F.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 276 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Official Bellvox colours in the new UI; sign-in versions D, E, F (track-c, feat/bellvox-look)

**Objective.** Ben's official colours (brand kit, `docs/brand-kit` f25ee86), and "3 more options on everything", starting with sign-in.

**Actions Completed.**
- `new-ui.css`, light theme:
  - background #F2EFE9; red #C9222E; hover #C51827; pressed #C01727;
  - new tokens `--primary-active` and `--bg`;
  - errors: oxblood #8F1D14, clearly apart from the brand red.
- `new-ui.css`, dark theme (not in the kit; derived):
  - warm near-black #1A1816 and matching cards;
  - error text #FFB4A8 and error buttons #B3261E.
- Contrast checked:
  - white on the three reds: 5.6–6.2:1;
  - light: ink on the page 17.2:1, red links 4.9:1, errors 7.8:1;
  - dark: text 15.4:1, red links 5.7:1, errors 9.6:1.
- The main red buttons use the pressed colour when pressed.
- Sign-in D (chat), E (account card), F (bottom sheet) in `components/SignInMore.tsx`. They use the same state and Supabase calls as A–C
  (`SignInNew.tsx` passes them in). Arabic for 3 new texts. Part names as on A–C. Lab versions A–F.

**Database / System Result.** None.

**Safety Status.**
- tsc: 0 errors. Web tests: 273 pass.
- Headless check: D, E, F in English and Arabic at 1360 and 390 px; nothing too wide; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2 walk, with likes and dislikes per version (track-c, feat/bellvox-look)

**Objective.** Ben: the Lab should introduce him from the sign-up page, then walk screen by screen like the team page did, and ask what he
likes and dislikes in each version.

**Actions Completed.**
- `src/lab2/Walk.tsx`:
  - An intro (choose your name, Start; `?lab2walk=0`, shown on a first visit).
  - Then the 25 questions in the order a new user meets them: sign-in, restyle, create company, sample, empty start (the setup intro),
    home, menu, phone menu, then the rest.
  - "n of 25", Back, Next and a progress line sit in the bar. A screen step opens the real screen; any other step shows its card.
- "Your view" panel on every Lab screen:
  - version tabs; "What do you like in this version?" and "What do you dislike?", saved per version as you type;
  - Save as my pick (Ben) or Advise (others);
  - a summary of your notes on the screen.
- `Index.tsx` shows Ben's likes and dislikes per version under each question (to read back when the final screen is built), and links to
  the walk.
- The side panel and the page's bottom space follow the bar's real height (the bar can wrap).

**Database / System Result.** No database change. The Lab API (outside the repo) gained `POST /lab2api/notes`, stored under
`lab2:notes:<person>` and returned in the feed.

**Safety Status.**
- tsc: 0 errors. Web tests: 273 pass. Biome: `src/lab2` clean.
- Headless check on a local copy:
  - intro on a first visit, not on a second;
  - step 1 → 2 (card) → 3 and Back;
  - notes saved per version; the pick;
  - notes in the index and the feed;
  - the panel does not cover the bar at 1360 and 1100 px;
  - no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2 index: every question in one place (track-c, feat/bellvox-look)

**Objective.** Ben (through erp-master): Lab 2 is the one place for every decision. The team page becomes only a link.

**Actions Completed.**
- `src/lab2/Index.tsx`: "All questions", opened from the bar or with `?lab2=index`.
  - Every question, by screen group, shows "Needs Ben's pick" or "Ben picked X", plus others' advice and the comment count.
  - Filters: all, waiting, picked.
  - A question that is a Lab screen has "Open in Lab 2".
  - Any other question opens a card: its pictures, its options with "Save as my pick" (Ben) or "Advise this" (others), and its comments.
  - This covers the direction questions (restyle, sample, where Insights lives, first tab) and the screens that are not in Lab 2 yet.
- The question list comes from the hosted Lab (`/lab2/questions.json`, made from the team page's list), never from the repo.

**Database / System Result.** No database change. Outside the repo:
- The team page (`bellvox-decisions`) is now one link, "Decisions moved to Design Lab 2". The old page is kept as `archive.html`, not linked,
  and its data stays in the store as the archive.
- `.temp/lab-site/gen-questions.mjs` exports the list and the screenshots into the Lab build.

**Safety Status.**
- tsc: 0 errors. Web tests: 273 pass. Biome: `src/lab2` clean.
- Headless check on a local copy:
  - 25 questions in 9 groups; 9 open in Lab 2;
  - Ben's pick and Grant's advice on a card; a comment;
  - the filters; opening a screen from the index;
  - phone width; no page errors.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2: Ben's votes reset; the six screens he had voted on move into Lab 2 (track-c, feat/bellvox-look)

**Objective.** Ben (through erp-master): "act as if I haven't voted on anything and make the pages I already voted in, with their options,
openable in Lab."

**Actions Completed.**
- Lab 2 screens (`src/lab2/parts.ts`), in the order: home, menu, phone menu, sign-in, create company, approvals.
  - Named parts on every version: `HomeNew.tsx`, `frame/Frame.tsx`, `SignInNew.tsx`, `CreateCompanyNew.tsx`, `ApprovalsNew.tsx`. The frame
    holds two Lab screens, so it names its parts with the screen: `fpart('frame' | 'phone', id)`.
  - `parts.test.ts` covers this, and which screens each address offers.
- Sign-in versions A (split) and C (red stage): deleted when B was picked on 23 Nov, now rebuilt as layouts around the same sign-in logic
  (`SignInNew.tsx`, Design Lab key `signin`, default B as before). Arabic for 5 new texts in `i18nSignIn.ts`.
  - The sample build no longer shows the "Supabase isn't configured" message.
- `main.tsx`: `?preview=sign-in` beside `?preview=create-company`, also in the Lab 2 build. Both screens need a sign-in in the app, so this
  is how the Lab opens them.
- Lab 2 bar:
  - a page offers each of its Lab screens (the page, the menu, the phone menu);
  - clicking a menu part in Comment mode switches the bar to the menu;
  - `?lab2screen=` chooses a screen; the phone menu opens in the 390 px frame;
  - in the frame the bar folds into a side tab, so it does not cover a bottom tab bar.

**Database / System Result.** No database change. Team page store (Cloudflare KV, outside the repo):
- Ben's answers archived to `archive:p:Ben:2026-11-30` (checked byte for byte), then `p:Ben` reset to no answers.
- Lab 2 had no picks to reset.
- The team page links the six screens to Lab 2.

**Safety Status.**
- tsc: 0 errors. Web tests: 273 pass.
- Headless check on a local copy:
  - the 5 desktop screens × 3 versions, English and Arabic; the phone menu × 3 at 390 px;
  - nothing wider than the screen; no page errors;
  - comment on a menu part from the home page;
  - typing in sign-in A.
- Not pushed; Ben pushes.

## 2026-11-30 — Design Lab 2, first slice: comments pinned on parts of the real report screens (track-c, feat/bellvox-look)

**Objective.** Ben's go on the Design Lab 2 plan (`.temp/2026-11-30-design-lab-2-plan.md`, outside the repo). Ben decides every UI question
alone; Grant and Chris comment and give advice. First slice: the three report screens (library, builder, forecast).

**Actions Completed.**
- `src/lab2/` (new UI sample build only):
  - `Lab2.tsx`: a bar on the real screens with:
    - version A/B/C and **Use** / **Comment** modes. In Comment, hovering outlines a named part; a click opens that part's comments and
      pins the spot (stored relative to the part, from the start side, so it mirrors in Arabic);
    - comments with replies, Done and Delete;
    - "Save as my pick" (the decider) or "Advise" (others);
    - phone widths 390/360 (the same page in a frame) and an Arabic/English switch.
  - The Lab lives in a shadow root, so its styles never mix with the app's.
- `src/lab2/parts.ts` lists every part of each screen. `parts.test.ts` checks the names on the screens match the list.
- Fixed part names (`data-part="rbuild.sentence"` and so on) on every version of `reports/BuilderNew.tsx`, `LibraryNew.tsx` and
  `ForecastNew.tsx`. Table columns are named per column (`rbuild.table.col.<key>`). No change to what the screens do.
- `main.tsx` + `vite.config.ts`: Lab 2 loads only in a build made with `LAB2=1 --mode demo`, or in the dev server with `?lab2`.
  - Every other build leaves `VITE_LAB2` empty, so the code is dropped.
  - Checked: a normal build has no Lab 2 code; the screens' part names are in their chunks, which the live app never loads.
- People's names and the Lab's API (`/lab2api/feed|comment|spec`) are outside the repo (`.temp/lab-site`, Cloudflare Pages project
  `bellvox-lab`). It uses the team page's store; Ben's pick is also written to his team page answer.

**Database / System Result.** No database change. New Cloudflare Pages project `bellvox-lab` (https://bellvox-lab.pages.dev, sample data
only) deployed from this branch's sample build. The team page (`bellvox-decisions`) now marks every question "Needs Ben's pick" and shows
the Lab 2 comments on the three report questions.

**Safety Status.**
- tsc: 0 errors. Web tests: 255 pass, including the new parts test. Biome: `src/lab2` clean.
- Headless check on a local copy:
  - pins and comments on parts, including a table column;
  - Ben's pick saved, and others' advice;
  - Use mode still navigates;
  - all 3 versions of the 3 screens;
  - the phone frame at 390 px is not too wide;
  - Arabic: pins mirror;
  - no page errors.
- Live: read-only load of the 3 screens; nothing written.
- Not done yet (next slices): mixing parts across versions, the five tweaks, the other 17 screens. Not pushed; Ben pushes.

## 2026-11-30 — Merge main into feat/bellvox-look (35 commits, PRs #124-#132) (track-c)

**Objective.** Ben's go for Design Lab 2: merge main first, so the Lab 2 work starts from today's screens.

**Actions Completed.**
- 11 files clashed; resolved by hand:
  - The journal editor (`accounting/Ledger.tsx`) and the VAT month (`finance/VatReturnPanel.tsx`) were split into shared hooks
    (`useJournalEditor`, `useVatMonth`) on this branch, while main added the date guard (`useDateGuard`) and `AmountField` to them.
    The hooks now hold `dates` (and `badAmount`); the old pages use them as main does.
  - The new-UI versions get the same checks: `JournalFormNew.tsx` blocks Save on a bad date or amount, with no future dates;
    `VatMonthNew.tsx` blocks the payment on a bad date or amount.
  - Reports: main's calmer library list and new builder are kept. This branch keeps its `export`s (`Meta`, `NEW_META`, `RUN_DELAY_MS`,
    `money`, `nameOf`, `forecastQty`…) for the shared hooks.
  - `registry.tsx`: main's `/schedules` and `/scan/:code` routes plus this branch's `newComponent`s. The forecast route is now in
    every sample build (main added a sample forecast).
  - `lib/demoReports.ts`: main's sample forecast serves the old UI; the new UI keeps its richer one (`forecastNew`). `lib/demo.ts`
    takes main's way of passing the query.
  - `RequestPages.tsx` keeps this branch's switch between the two UIs, plus main's Try again on failed loads. `trade/common.tsx` keeps
    `export` on `QuickAddParty`, plus main's phone region.
- Translations: "More", "Also show" and "Order and rows" are now in main's `i18nReports.ts`, so this branch's copies are removed
  (the no-duplicate test).

**Database / System Result.** None (no SQL on this branch).

**Safety Status.**
- tsc: 0 errors in web, api and shared.
- Tests: web 243, api 840 (7 skipped), shared 128 (1 skipped); all pass.
- Not pushed; Ben pushes. Never to be merged into main.
## 2026-12-02 — Central Bank of Egypt rates, typed by the company (sql/132 + test 129, applied to live)

**Objective.** Accounting plan job 6 (Ben, Q9 = A). Companies in Egypt book foreign currency at the Central Bank of Egypt (CBE)
rate. Before, the app only had a free reference service (Frankfurter). erp-master: buy, sell or mid is a company setting, default
mid, so Grant's answer only changes a setting.

**Actions Completed.**
- Checked the CBE website first: robots.txt and the rates page both answer "Request Rejected ... support ID" (their web firewall)
  to a program, so its terms could not be read. We do not get around this. The automatic CBE reader in `jobs/fx.ts` is not built;
  the company types the day's rate instead. Asking CBE for permission or a feed is a question for Ben.
- `sql/132_core_cbe_rates.sql`: tables `core_fx_cbe_rates` and `core_fx_settings` (org_id, RLS, `revoke all`, `grant select`);
  `core_save_cbe_rate`, `core_remove_cbe_rate` (soft), `core_save_fx_settings` (owner or head accountant, each audited in the
  same transaction), `core_get_fx_settings`. `core_fx_rate` (same signature) now prefers the company's typed CBE rate for pairs with
  EGP when it is at least as recent as the reference rate; otherwise the reference rate, source marked `:fallback`.
- `sql/tests/129_core_cbe_rates.sql` C1-C11.
- API `apps/api/src/modules/core/integrationRoutes.ts`: `GET/PUT /v1/core/fx/settings`, `GET/POST /v1/core/fx/cbe`,
  `DELETE /v1/core/fx/cbe/:id` (reads `core.org.read`, changes `core.org.manage`; the database narrows to the owner or head
  accountant). Types in `packages/shared/src/integrations.ts`. Tests in `apps/api/test/integrations.test.ts`.
- Old UI: Settings → Integrations → Exchange rates shows each rate's source and a new "Central Bank of Egypt rates" part
  (`apps/web/src/modules/core/settings/CbeRates.tsx`): the two settings, a form to type a rate, the typed rates with Remove.
  Arabic drafts in `apps/web/src/lib/i18nAccounting.ts`.
- No document stores a rate yet. The first one (ETA foreign-currency invoices, job 1b-3) copies the rate and its source from
  `core_fx_rate`.

**Database / System Result.** Applied to live 2 Dec 2026 by erp-master: the end checks all true; test 129 on live: ALL TESTS
PASSED (everything rolled back). Before that, a rolled-back dry run on live: the end checks all true, test 129 passed, older test
048 (exchange rates) passed with 132 in place.

**Safety Status.** Not destructive: two new tables, new functions, `core_fx_rate` replaced with the same signature and answer
shape; nothing dropped, no rows changed. Shared, API and web typecheck and tests pass locally (GitHub Actions is down).
Later (Ben, 2 Dec 2026: not now): automatic CBE rates via AllRatesToday. Needs its paid plan (EUR 4.99 a month) and its written
permission to show rates to our customers (the free key forbids commercial use). Design: a shared table for automatic rates
(migration), `runCbePass` in `jobs/fx.ts`, a 10% sanity check against the last good rate, label "Central Bank of Egypt (via
AllRatesToday)"; typed rates stay the backup.
## 2026-12-02 — Withholding tax (sql/131 + test 128, applied to live)

**Objective.** Accounting plan job 2. Ben's answers of 2 Dec 2026: Q5 each payment keeps back its share of the tax (pro rata);
Q6 the tax category is on the supplier and a bill can change it. Grant's numbers are seed data and settings: 1% contracting and
supplies, 3% services, 5% commissions; tax only when the bill before VAT is over EGP 300; the base is the bill before VAT.

**Actions Completed.**
- `sql/131_fin_withholding_tax.sql`:
  - Settings in `organizations.settings` (`wht_on`, `wht_threshold_minor`, default 30000). Rates are `tax_rates` of type T4 (ETA
    W001-W016). `fin_set_wht` adds the four rates the first time it is switched on, if the company has none.
    `fin_save_wht_rate`, `fin_remove_wht_rate` (refused while a supplier uses the rate), `fin_wht_settings`.
  - `pur_suppliers.wht_rate_id` (null = not subject) with `pur_set_supplier_wht`. `pur_supplier_invoices.wht_override` and
    `wht_rate_id` with `pur_set_bill_wht` (only before the bill's first payment). `pur__bill_wht` / `pur_bill_wht`: base = net
    with approved supplier notes; tax when WHT is on and the base is over the threshold.
  - `fin_payments`: `wht_minor`, `wht_base_minor`, `wht_rate`, `wht_rate_id`, `wht_certificate`. `amount_minor` stays what the
    payment settles (cash + tax), so every "paid / still owed" sum is unchanged; the cash is `amount_minor - wht_minor`.
  - `fin_record_payment` keeps its signature and calls the new internal `fin__record_payment` (sql/094's body). On a supplier
    bill it keeps back the payment's share; the payment that clears the bill takes the rest. `fin_record_receipt_wht`: a
    customer receipt with the tax the customer withheld and its certificate number (the cash may be 0).
  - `acc__post_payment` (from 051): Cr 2873 WHT payable on a supplier payment; Dr 1813 WHT deducted by customers on a receipt.
    The money line is the cash only, so bank statement matching (ledger lines) needs no change.
  - New table `fin_wht_remittances` (org_id, RLS owner/admin, select only, append-only, lock date, the same cash box / bank
    rules as a payment); `fin_pay_wht` (never more than is still owed for the quarter), posted Dr 2873 / Cr money.
  - `fin_wht_report(quarter start)`: per payment and per rate, what customers withheld with certificates, paid, still owed.
- `sql/tests/128_fin_withholding_tax.sql` W1-W12 (rates seeded once; bill tax; pro-rata share; last payment; overpayment;
  posting; fixed after payment; threshold and "none"; customer certificate; paying the Tax Authority; report; isolation,
  append-only, internal function closed).
- API: finance `GET/PUT /wht`, `POST /wht/rates`, `PUT/DELETE /wht/rates/:id`, `POST /wht/payments`, `GET /wht/report`
  (`?format=csv`); `POST /payments` takes `whtMinor` + `whtCertificate` on a customer receipt; payments show `whtMinor`,
  `cashMinor`, `whtCertificate` (read on their own, so lists still work before the update). Purchasing `GET /wht`,
  `PUT /suppliers/:id/wht`, `GET/PUT /supplier-invoices/:id/wht`. Test `apps/api/test/wht.test.ts`.
- Old UI: Finance → Withholding tax (`apps/web/src/modules/finance/Wht.tsx`: settings, rates, quarterly report with CSV, pay the
  Tax Authority); the payment form shows the tax kept back and asks for the cash, and a receipt takes the customer's tax and
  certificate (`Finance.tsx`); the supplier dialog has a WHT rate (`trade/common.tsx`); the bill page shows its WHT and can
  change it (`purchasing/BillWht.tsx`). Arabic drafts in `apps/web/src/lib/i18nAccounting.ts` and `i18nNav.ts`.

**Database / System Result.** Applied to live 2 Dec 2026 by erp-master (`fin_wht_remittances` exists); test 128 on live: ALL
TESTS PASSED (everything rolled back). Before that, a rolled-back dry run on live: the end checks all true (5 payment
columns, supplier column, RLS on, insert not granted, inner function closed, payment function callable, 0 payments with WHT);
test 128 passed; 30 older tests passed with 131 in place (020 023 024 030 034 035 041 042 045 046 052 053 054 057 061 064 066
072 078 082 083 084 085 086 087 088 089 113 126 127).

**Safety Status.** Not destructive: new columns with defaults, one new table, functions replaced from their latest versions,
nothing dropped, no existing rows changed, nothing switched on (WHT stays off until an owner or admin switches it on). Existing
payments keep `wht_minor = 0`, so their entries and totals are the same. Not done here: sending WHT to the ETA (form 41) and
a printed certificate for suppliers; the new-UI version of these screens (line sent to erp-master for the plan, §2.4).

## 2026-12-02 — Price differences: goods in stock and goods sold (sql/130 + test 127, applied to live)

**Objective.** Accounting plan job 4 (Ben's answers of 2 Dec 2026, Q7: one in-stock / sold rule everywhere). When the supplier bills
a price different from the received cost, the share for goods still in stock changes the average cost and only the share for goods
already sold goes to cost of goods sold. Before, the whole difference went to 334 Purchase price differences, and a bill could only
be saved at the order price.

**Actions Completed.**
- `sql/130_pur_price_differences.sql`: `inv__price_difference` (one rule: in-stock share = on hand now, at most the quantity
  concerned; never below an average of 0; history in `inv_cost_log`). `pur_record_supplier_invoice` (from 088): `unitCostMinor` per
  line, default the order price; the difference and its in-stock share are kept on the line. Non-deductible VAT now uses the same
  split (it was all-or-nothing). `acc__post_pur_invoice` (from 088) posts Inventory and Cost of goods sold per item; 334 keeps only
  rounding. Supplier credit and debit notes: split on approval into `pur_notes.cost_split` (a before-update trigger, set once) and
  posted by `acc__post_pur_note` (from 094). Bills and notes from before keep their entries.
- `sql/tests/127_pur_price_differences.sql` D1-D9. `sql/tests/089_pur_supplier_notes.sql` N5: the credit note now credits Inventory
  (all its goods are in stock) instead of 334.
- API `apps/api/src/modules/purchasing/routes.ts`: `POST /supplier-invoices` passes each line's optional `unitCostMinor`.
- Old UI `apps/web/src/modules/purchasing/SupplierInvoices.tsx`: a "Price on the bill" column (default the order price) and a
  warning when a price differs; the bill can still be saved. Arabic drafts in `apps/web/src/lib/i18nAccounting.ts`.
- This branch includes `feat/acc-price-notes` (sql/129, applied) so both share `i18nAccounting.ts`.

**Database / System Result.** Applied to live 2 Dec 2026 by erp-master; tests 127 and 089 (updated) on live: ALL TESTS PASSED
(everything rolled back). Before that, a rolled-back dry run on live: the end checks all true, test 127 passed, and
16 older tests passed with 130 in place (014 019 020 038 041 042 059 061 079 083 084 085 089 093 105 122; 089 with N5 updated).

**Safety Status.** Not destructive: new columns with defaults (or null for older rows), functions replaced from their latest
versions, nothing dropped, no existing rows changed. The average cost is company-wide with no layers, so "on hand now" is an estimate
of "this receipt still in stock" (the plan's stated method). Scanning a bill (erp-master: no scanning chat any more): the draft
now carries the bill's own price when it differs (`billMatch.ts`, `packages/shared/src/billScan.ts`), the scan screen has a "Price on
the bill" box (`ScanBill.tsx`), and the price warning says the bill is saved at its own price (Arabic in `i18nScanning.ts`).

## 2026-12-02 — Price-only credit notes and a discount on the whole invoice (sql/129 + test 126, applied to live)

**Objective.** Accounting plan job 5 (Ben's answers of 2 Dec 2026, Q8: a new account 413 Sales discounts). A company can give a
customer a discount or allowance after the invoice, without pretending goods came back, and can take an amount or a percent off
the whole invoice. ETA needs a credit note to use the lines of its invoice, so a whole-invoice discount is spread over the lines.

**Actions Completed.**
- `sql/129_sal_price_notes.sql`: `sal_notes.adjusts` ('goods' or 'price'; a check keeps 'price' to credit notes).
  `sal__submit_note` (sql/125's function with the type; closed to users), `sal_submit_note` keeps its 4 arguments and makes goods
  notes, new `sal_submit_price_note` and `sal_submit_invoice_discount`. Goods notes count against the invoiced quantity; every
  credit note on a line together never takes more than the line's value. The whole-invoice discount gives each line the whole
  part of its share and the largest remainders the last piasters. `acc__post_note` posts a price-only note to 413 (role
  `sales_discounts`, sql/127), or to 412 if a company's chart has no such role. `rpt_sales_forecast` takes value, not quantity,
  for a price-only note. Approval is unchanged (same function, same self-decided rules).
- `sql/tests/126_sal_price_notes.sql`: P1-P12 (VAT per line, goods and value limits, the spread to the piaster, too much refused,
  posting to 413 and to 412, amount or percent rules, another company, the inner function closed, the forecast).
- API `apps/api/src/modules/sales/notes.ts`: `POST /v1/sales/invoices/:id/price-notes` and `POST /v1/sales/invoices/:id/discount`
  (`sales.notes.create`); each note returns `adjusts`. `apps/api/test/einvoicing.test.ts`: note routes 6 -> 8.
- Old UI `apps/web/src/modules/sales/InvoiceNotes.tsx`: the credit note form asks what the note credits (goods, price only, a
  discount on the whole invoice); the list shows "Credit note (price only)". `noteMath.ts`: `spreadDiscount` (the same spread as
  the database) and price-only notes do not count as goods credited. Arabic drafts in `apps/web/src/lib/i18nAccounting.ts`.

**Database / System Result.** Applied to live 2 Dec 2026 by erp-master; test 126 on live: ALL TESTS PASSED (everything rolled
back). Before that, a rolled-back dry run on live: the migration's end checks all true, test 126
passed, and 14 older tests passed with 129 in place (031 038 041 042 060 061 082 085 088 100 107 111 122 125).

**Safety Status.** Not destructive: one new column with a default, functions replaced from their latest versions, nothing dropped.
Typecheck, tests and biome as in the hand-over. Arabic texts need native review.

## 2026-12-02 — Tax Authority sending, part 1a: queue, send job, callback, one tax number (sql/128 + test 125, applied to live)

**Objective.** Accounting plan job 1a (Ben's answers of 2 Dec 2026, through erp-master): everything for sending invoices and notes
to the Egyptian Tax Authority (ETA) that needs no outside access. PreProd registration (Ben) and the e-seal signer are job 1b.

**Actions Completed.**
- `sql/128_eta_sending.sql` (see sql/README.md) and `sql/tests/125_eta_sending.sql` (E1-E12: provider, callback key, queueing, the
  job's view, answers, callback, failures, voiding, send again, one tax number, isolation and no direct writes, audit rows).
- Shared: `eta` provider in `integrations.ts` (group `tax`); `fromInvoice.ts` takes each line's own tax rate and net amount (sql/086,
  sql/093: a price including VAT is worked back to the price before tax, 5 decimals); tests.
- API: `jobs/etaSend.ts` (every 5 minutes: build, check, sign, send, record; then status checks; version 0.9 until a real signer
  exists) and `lib/etaInbound.ts` (`PUT /webhooks/eta/<connection id>/notifications/documents` and `/ping`, ApiKey checked against the
  stored hash first). Master-key exception, Ben's yes 2 Dec 2026: both files added to agents.md and `ADMIN_DB_ALLOWED`
  (`boundaries.test.ts`). "Check connection" for `eta` signs in once (`integrationChecks.ts`). Routes `/v1/einvoicing/connection`,
  `callback-key`, `documents`, `documents/:id/send-again`, `items`, `customers`. `ETA_SENT` error message. Tests `eta_send.test.ts`.
- Web (old UI): Settings, E-invoicing has the connection card (callback address, key shown once), what was sent with "Send again",
  and forms for item ETA codes and customer tax identity (`EtaSending.tsx`); the Tax Authority card in Settings, Integrations.
  Arabic drafts in `i18nEta.ts`.

**Database / System Result.** Rolled-back dry run on live: the migration's checks all true; test 125 passed; 29 older tests that touch
the same functions passed with 128 in place. Applied to live 2 Dec 2026 by erp-master with Ben's yes (it copies existing
ETA tax ids into empty customer tax numbers); test 125 on live: ALL TESTS PASSED (everything rolled back).

**Safety Status.** typecheck, vitest and biome results are in the hand-over to erp-master. Not verified against ETA: nothing has been
sent (no PreProd login yet). Next: with PreProd credentials, job 1b sends a first invoice.

## 2026-12-02 — Chart of accounts: Grant's additions (sql/127 + test 124, applied to live)

**Objective.** Grant's answers to part 6 of the accounting review: the chart lacks accounts that Egyptian companies need (cheques,
advances, sales discounts, goods in transit, letters of credit, factory accounts, withholding tax on both sides, provisions, payroll
payables). Job 3 of the accounting chat's plan; Ben, 2 Dec (via erp-master): "yes, take Grant's word", build with the proposed codes
now and send Grant the full list.

**Actions Completed.**
- `sql/127_acc_chart_additions.sql`: 18 accounts and group 35 (codes and names in `documentation/plans/ACCOUNTING_PLAN.md` §3.1,
  "Later additions"), added to every company that has a chart and to new charts; roles `sales_discounts` (413), `wht_payable` (2873),
  `wht_receivable` (1813) for jobs 5 and 2. A code a company already used is skipped and named in its audit row, with its
  sub-accounts, and no role is set on it; a parent with entries, in use or of another kind gets no sub-account (sql/048's rules).
  The two provisions (169, 179) are reducing asset accounts so the balance sheet nets them (Grant to confirm against group 26).
- `sql/tests/124_acc_chart_additions.sql` (C1-C6); `sql/tests/040_accounting_core.sql` now expects 60 accounts and 25 roles.
- `packages/shared/src/accounting.ts` (`ACCOUNT_ROLES`), `apps/web/src/modules/accounting/SetupAdvanced.tsx` (role labels) and
  `apps/web/src/lib/i18nScreens.ts` (Arabic): the three roles show in Accounting setup → Advanced.
- `sql/README.md`, `sql/tests/README.md`, `ACCOUNTING_PLAN.md` §3.1.
- For Grant (outside git, erp-master forwards): `.temp/2026-12-02-chart-of-accounts-for-grant.md` and `.xlsx` in the accounting
  worktree: all 60 accounts, the 19 new ones marked, with what posts to each and three questions.

**Database / System Result.** **Applied to live (ggoerp) 2 Dec by erp-master via CLI**; tests 124 and 040 on live: ALL TESTS
PASSED (rolled back); a read-only query then found 2873 on all 3 charts, `acc__ensure_more_accounts` present and 3 audit rows
`accounting.chart.accounts_added`. Before that, a rolled-back dry run on live (ggoerp) 2 Dec: migration + test 124, and migration + test 040,
both ALL TESTS PASSED; read-only checks inside the dry run: 3 charts, 0 without 413, 3 with all three roles, users cannot run the
add; each of the 3 charts got 19 accounts, none skipped. A read-only query afterwards: no 2873 and no new function on live.

**Safety Status.** Non-destructive (adds rows, replaces one wrapper function, re-adds the role check with more values). Typecheck
(shared, api, web), vitest (shared 158, api 1291, web 255) and `check-migrations`/`check-doc-links` pass; biome clean on the changed
files (one earlier warning in SetupAdvanced.tsx imports, not touched). To apply: `npx supabase db query --linked -f
sql/127_acc_chart_additions.sql`, then tests 124 and 040 on live.

## 2026-12-02 — Word templates: total in words, and a send record for a Word download (sql/126 + test 123, not applied)

**Objective.** Ben's queue (2 Dec, via erp-master): the two Word template follow-ups.

**Actions Completed.**
- `packages/shared/src/amountWords.ts` (+ test): numbers and amounts in English and Arabic words, with the currency's names (EGP,
  USD, EUR, GBP, SAR, AED, KWD; others use the code). Arabic: "فقط ... لا غير" in the plain form of Egyptian invoices (draft for
  Ben's Arabic review). `{total_in_words}` added to the template fields (`wordTemplates.ts`) in the template's language, and to the
  sample template (`apps/api/src/lib/wordDocs.ts`).
- `sql/126_sal_word_send_record.sql`: `sal_record_doc_send` with `p_template_id` (see sql/README.md). Test
  `sql/tests/123_sal_word_send_record.sql` (W1-W9: record, wrong-type, removed and other-company templates, print, "word" alone,
  old call, viewer, other company).
- API `POST /v1/sales/documents/:type/:id/sends` takes `templateId` (download only; calls the new form only then, so a send without
  a template works before sql/126); `GET .../sends` returns `templateId`.
- Web: after "Download Word" or "Download PDF (Word)" on an issued invoice or approved note, the page records the download with the
  template (`WordDownload.tsx`, `InvoicePrintPage.tsx`). A failed record never stops the download.

**Database / System Result.** Rolled-back dry run of sql/126 on live passed (2 forms inside, 1 after: live unchanged). Not applied.

**Safety Status.** typecheck (shared, api, web), vitest (shared 154, api 1291, web 255), biome; PGlite tests 123 (and an assertion
broken on purpose fails), 104, 119, 092, 100 pass. After sql/126 is applied: run test 123 on live, then download a Word file on an
issued invoice and check its history.

## 2026-12-02 — Live updates on invoices, supplier bills, payments, purchase orders and expenses

**Objective.** Ben's queue (2 Dec, via erp-master): more screens update by themselves when someone else changes a record (live
updates, sql/123, about 10 s).

**Actions Completed.** Only the `live` option on existing loads (the audit entity types seen on live, read-only):
- Sales invoices (`CustomerInvoices.tsx`, list and page): `sales_invoice`, `sales_invoice_draft`, `sales_note`, `finance_payment`,
  `finance_payment_link`; invoice notes, drafts and payment links too.
- Supplier bills (`SupplierInvoices.tsx`, list, lines to bill and page; `SupplierNotes.tsx`, `UnpaidBills.tsx`): `supplier_invoice`,
  `supplier_note`, `finance_payment`, `purchase_order`.
- Payments and expenses (`Finance.tsx` lists and open items, `FinanceRecords.tsx` pages): `finance_payment`, `finance_expense`.
- Purchase orders (`PurchasingDemo.tsx`, list and page): `purchase_order`, `supplier_invoice`. While the receive form is open, a
  change shows "This changed: reload" (`ChangedNotice`) instead of reloading.

**Database / System Result.** None.

**Safety Status.** web typecheck, vitest (255) and biome pass. Not yet seen in two browsers on the real app. The new UI uses the same
`useLoad`, so its screens get this when they pass `live`.

## 2026-12-02 — Phone scanner: a barcode read with its check digit now finds the item

**Objective.** Ben on live: the phone scanner did not add the item "although the barcode matches". A read-only check on live showed
the phone side worked: session a3fe30bb (1 Dec, purchase order) received `123444555544`. The item P-B500 has the barcode
`12344455554` (11 digits). A UPC-A label adds a check digit (here 4), and the camera reads it. The order form needed the exact text,
so it said "No item has the barcode". Some cameras also read a UPC-A as a 13-digit EAN with a leading 0.

**Actions Completed.**
- `packages/shared/src/barcodes.ts` (+ test): `barcodeForms` lists the forms a scanned code can stand for (exact text first; for a
  valid EAN-8/UPC-A/EAN-13/GTIN-14 also without the check digit and with other leading zeros); `matchBarcode` picks the exact match
  first, then the first other form.
- `apps/api/src/modules/inventory/items.ts`: `GET /items/by-barcode/:code` looks for all the forms (`.in`) and returns the best match.
- `apps/web/src/modules/trade/common.tsx`: the order form's scan (camera and phone) uses `matchBarcode` on the item list.
- `apps/api/test/barcodes.test.ts`: checks the route uses the forms.

**Database / System Result.** None (read-only queries on live only). No migration.

**Safety Status.** typecheck (shared, api, web), vitest (shared 154, api 1291, web 255) and biome pass. Not yet seen on a phone:
after the deploy, scan P-B500 on a purchase order with "Scan with my phone".

## 2026-12-01 — Errors that say which state is needed, orders and invoices (sql/125 + test 122, applied to live)

**Objective.** Ben's option a (25 Nov 2026), batch 2. Batch 1 (sql/120) did the stock flows. Now the same for sales orders, sales
invoices, invoice drafts and credit/debit notes: "That is not possible in the current state" (or "…: note is approved") becomes one
sentence that says the state the document is in and what can happen next. Purchase orders and supplier notes had the same short
refusals and the change was small and of the same kind, so they are in this batch too.

**Actions Completed.**
- `sql/125_sal_state_reasons.sql`: `sal__state_reason(doc, action, status)` (48 sentences; no app role may call it; a state with no
  sentence gives a short detail such as "the order is open"). 19 functions copied with only their refusal details changed (each change
  marked "sql/125"): sales orders `sal_request_stock`, `sal_cancel_order`, `sal_set_order_line_units`, `sal_create_shipment` (order
  cancelled only); invoices `sal_void_invoice`, `sal_submit_note`; notes `sal_decide_note`, `sal_cancel_note`; drafts
  `sal_save_invoice_draft`, `sal_issue_invoice_draft`, `sal_discard_invoice_draft`; purchase orders `pur_decide_order`,
  `pur_cancel_order`, `pur_confirm_order`, `pur_receive_lines`, `pur_receive_order`, `pur_set_order_line_units`; supplier notes
  `pur_decide_note`, `pur_cancel_note`. Before copying, each live body was compared with its latest migration (read-only, md5 with
  line endings removed): 18 identical; `sal_request_stock` differs (live has the sql/124 hold-area check), so it is copied from live.
  So sql/125 needs sql/124 first. Some states are worked out for the sentence only: an order whose stock request is issued is
  "delivered"; a purchase order with something received is "part received"; an open purchase order uses its approval. Error codes
  stay `INVALID_STATE`; the API already shows a whole-sentence detail as the whole message (`apps/api/src/lib/rpc.ts`, sql/120).
- `packages/shared/src/stateReasons.ts`: `SALES_STATE_REASONS`, `salesStateReason`, and `allStateReasons` includes them.
  `stateReasons.test.ts`: the sql/125 sentences and the TypeScript copy are the same, both ways.
- `apps/web/src/lib/i18nErrors.ts`: Arabic for every new sentence (machine draft for Ben's review sheet; approval = اعتماد).
- `sql/tests/122_sal_state_reasons.sql`: drives each flow into a wrong state (34 checks in all) and checks the code is unchanged and the
  detail is the new sentence; the helper is refused to app roles; a state with no sentence gives the short detail.
- Not changed, on purpose: refusals that are not about a document's state (Bosta or email not switched on, an open shipment, the
  send limit, "only an issued invoice or an approved note can be sent/linked"), the table triggers that keep issued invoices, notes
  and receipts unchanged, and `NOT_DELIVERED` / `NOT_APPROVED` (they already have plain messages).
- `apps/web/src/lib/demoTrade.ts`: the sample build's order and purchase order refusals use the same sentences
  (`salesStateReason`), as `demoInventory.ts` does since sql/120.

**Database / System Result.** **Applied to live 1 Dec by erp-master:** `sal__state_reason` present; test 122 passed on live. Not applied. Rolled-back dry run on live 1 Dec 2026 (migration 125 + test 122 in one transaction):
"ALL TESTS PASSED (everything rolled back)"; afterwards live has no `sal__state_reason` (0) and no function uses it (read-only check).
Needs Ben's "apply 125", after sql/124.

**Safety Status.** PGlite (this branch plus sql/122-124 and tests 119-121 from their commits, since 125 needs 124): all migrations,
125 rerun-safe, 120 SQL tests pass; one assertion broken on purpose made test 122 fail, then restored. On this branch alone (no
sql/124) the tests that request stock fail on `hold_area`: merge after sql/124. Typecheck clean (shared, API, web); tests: shared
150, API 1263, web 251; biome 0 errors. Until 125 is applied, live keeps the old messages.

## 2026-12-01 — Word templates, API and screens (function only; sql/122 applied to live)

**Objective.** Phase 1e, built to Ben's answers (plan `.temp/2026-11-30-word-templates-plan.md` §8): companies upload their own Word file for invoices and notes, and the ERP fills it. Q1 = C: Word download everywhere; PDF only where an on-prem converter (Gotenberg) is set up. Old UI: function only (Ben's rule, 1 Dec).

**Actions Completed.**
- Shared `packages/shared/src/wordTemplates.ts`: the placeholder list from the plan, and the values built from the print data (company date format, Western or Arabic-Indic digits, Arabic or English titles). Not yet: `{total_in_words}` (no words helper exists) and the company's own `{cf.*}` fields (custom fields are roadmap 3a).
- API `lib/wordDocs.ts` (docxtemplater + pizzip):
  - The check refuses a file that is not a .docx, is over 2 MB, or unpacks to over 40 MB. It also refuses macros or embedded programs, links to outside files or addresses (hyperlinks allowed), and broken placeholders. It lists the placeholders and the fonts that will be replaced.
  - Filling escapes every value. The sample .docx uses every placeholder.
- Routes: `/v1/core/templates` (list with `pdfAvailable`; sample; upload, which refuses unknown placeholders and returns font notes; make default or rename; remove; changes for owners and admins through the audited functions) and `GET /v1/sales/print/:type/:id/word?template=&as=docx|pdf`. The upload size limit is 3 MB. Env `GOTENBERG_URL` / `GOTENBERG_SECRET` are on-prem only.
- Web: a plain "Word templates" card in Settings → Invoices and documents, and "Word template" with "Download Word" (and "Download PDF (Word)" where available) on the print page. Arabic. Tests: `word_docs.test.ts` (check, fill, escape, Arabic digits, refusals), `word_routes.test.ts`.

**Database / System Result.** sql/122 applied to live 1 Dec by erp-master, after a rolled-back dry run re-run that day (after 121, 123 and 124). After: 5 checks ok; tests 119 and 092 pass on live.

**Safety Status.**
- Typecheck clean. Tests: shared 135, API 889, web 246; SQL tests on PGlite. Biome 0 errors.
- Not seen in a browser: the sample build has no templates API. Not tried: a real company Word file (Ben's check, plan §6). The PDF route needs the on-prem `pdf` container, which is not in `scripts/onprem/docker-compose.yml` yet (next on-prem step).

**Follow-ups (not started; erp-master 1 Dec).** `{total_in_words}` (needs an Arabic and English number-to-words helper); a send record for a Word download (`core_doc_sends.template_id` and layout `word` are ready, but `sal_record_doc_send` does not take a template yet); the on-prem `pdf` (Gotenberg) container with the free fonts in `scripts/onprem/docker-compose.yml`; the company's own `{cf.*}` fields when custom fields arrive (roadmap 3a); a check with a real company Word file (Ben).

## 2026-12-01 — Word templates, the database part (sql/122 + test 119; applied 1 Dec, see the API entry)

**Objective.** Phase 1e, Word templates for invoices and credit/debit notes, built to Ben's answers of 1 Dec (plan `.temp/2026-11-30-word-templates-plan.md` §8). erp-master: build the SQL part while the packages wait to be installed.

**Actions Completed.** `sql/122_core_doc_templates.sql`: table `core_doc_templates` (file as base64, at most 2 MB; size and SHA-256 worked out by the database; placeholders; one default per type and language; soft delete), `core_doc_template_file()` (any member, own company), `core_add_doc_template` / `core_update_doc_template` / `core_remove_doc_template` (owners and admins, audited, at most 50), `core_doc_sends.template_id` and layout "word". `sql/tests/119_core_doc_templates.sql`; `sql/tests/092_column_grants.sql` lists `core_doc_templates.file` as hidden on purpose. `sql/README.md` row.

**Database / System Result.** None applied. Rolled-back dry run on live 1 Dec: migration + tests 092 and 119 "ALL TESTS PASSED (everything rolled back)"; afterwards live has no `core_doc_templates` and no `template_id` column.

**Safety Status.** All 116 SQL tests pass on PGlite; 122 reruns cleanly. No API or screen yet: they need `docxtemplater` (MIT) and `pizzip` (MIT or GPL-3.0, used under MIT) installed in the main checkout by Ben. 122 will be applied with the rest of the job, after Ben's "apply 122".

## 2026-12-01 — Hold-area warehouses (sql/124 + test 121, applied to live)

**Objective.** Ben, 1 Dec: a warehouse can be a "hold area" (quarantine, returns, damaged). Its stock is never offered for sales and does not count as available for orders or low stock. Demo Cosmetics Factory's "Quarantine" warehouse is the first. Old UI: the rule plus one plain switch (Ben's rule).

**Actions Completed.**
- `sql/124_inv_hold_warehouses.sql`: `inv_warehouses.hold_area` and `inv_set_warehouse_hold` (owners and admins, audited).
- Seven functions are copied from their latest migrations. Each matched live by md5 on 1 Dec, and only the hold-area rule was added:
  - `sal_create_order` (019) and `sal_request_stock` (020) refuse a hold area.
  - `sal__ingest_shopify_order` (059): the warehouse pick skips hold areas.
  - The following leave hold areas out of available stock: `inv__forecast_for` (064), `inv_low_stock_popup` (106), `alr__run_core` (086 body, the stock-below rule) and `insights_home` (112, the low count; stock value still counts every warehouse).
- Not changed, on purpose: transfers out of or into a hold area, ordinary stock requests (write-offs), counts, adjustments, reports, valuation, and reservations already open. Possible follow-up: the forecast still counts write-offs from a hold area as usage.
- Test `sql/tests/121_inv_hold_warehouses.sql`: the rules, the audit, roles, company isolation, and the Shopify pick.
- API: the warehouse list returns `holdArea` (read without it before sql/124); `PUT /v1/inventory/warehouses/:id/hold`.
- Web: a checkbox on Edit warehouse; sales orders never offer a hold area (purchases still may); the "move from" hint skips hold areas. Arabic; tests.

**Database / System Result.** None applied. Rolled-back dry run on live 1 Dec: migration + test 121 "ALL TESTS PASSED (everything rolled back)"; afterwards live has no `hold_area` column and no `inv_set_warehouse_hold`. Non-destructive (one added column with a default, functions replaced): erp-master applies it. **Applied to live 1 Dec by erp-master:** 5 checks ok, test 121 passed on live.

**Safety Status.**
- All 118 SQL tests pass on PGlite, and 124 reruns cleanly. A deliberately broken copy of test 121 failed, so the test really runs.
- API 1273 and web 255 tests pass; typecheck is clean.
- To mark the factory's "Quarantine" warehouse after the apply: Stock, then Edit warehouse, then tick "Hold area".

## 2026-12-01 — Live updates in the old UI (sql/123 + test 120, applied to live)

**Objective.** Ben: "the app doesn't live update, a page refresh is required". Plan `.temp/2026-12-01-live-updates-plan.md`; Ben's answers: about 10 s is fine, and while editing show "This changed: reload". Old UI: function only (Ben's rule, 1 Dec).

**Actions Completed.**
- `sql/123_core_changes_since.sql`: `core_changes_since(p_since)`, read-only. It gives the newest audit number of the caller's company and the kinds of record (entity_type) changed since then (`all` above 500). No table or index. `sql/tests/120_core_changes_since.sql` covers isolation and the 500 limit.
- API: `GET /v1/core/changes?since=N` (any member; answers seq null before sql/123). Test `apps/api/test/live_changes.test.ts`.
- Web: `lib/liveChanges.ts`, one watcher per tab. It checks every 10 s while visible, at once on focus or reconnect, and when another tab of the browser saves (BroadcastChannel from `api()`). It stays off in the sample build and before sql/123.
- `useLoad(load, { live, editing })` and `usePaged(..., live)` reload quietly, with no loading flash. While editing they set `changed`, which `components/ChangedNotice.tsx` shows as "This changed." with a Reload button. A list with more pages loaded is not reloaded.
- Wired in: stock requests (list and detail, comment = editing), transfers (list, in transit, detail), stock counts (list and detail, entered quantities or a comment = editing), the stock page, sales orders (list and detail), and the bell (reloads on any change, besides its 15 s timer).
- Arabic for the two texts; test `lib/liveChanges.test.ts`. New-UI plan §2.4 lines added.

**Database / System Result.** sql/123 applied to live 1 Dec by erp-master after a rolled-back dry run. Its checks were ok, the function is present, and test 120 passed on live. sql/README.md row marked applied.

**Safety Status.**
- Typecheck clean (shared, API, web). Tests: shared 146, API 1268, web 252; SQL test 120 on PGlite (also checked that a broken copy fails). Biome 0 errors.
- Not seen in a browser: the watcher needs the real API, and the sample build has it off. After the deploy, open a stock request in two browsers, approve it in one, and the other updates within about 10 s.
- Polling load is one small query per open tab every 10 s, far under the 600 a minute per person limit.

## 2026-12-01 — sql/121 applied to live (date presets)

**Objective.** Apply sql/121 (week start setter, fiscal year dates for every member, saved reports keep their period choice), merged in #143.

**Actions Completed.** erp-master applied `sql/121_core_periods.sql` to live with `supabase db query --linked -f` (project ggoerp), under Ben's standing yes of 1 Dec for safe migrations (dry run passed, nothing destructive). Then it ran test 118 on live. `sql/README.md` row marked applied (next-jobs).

**Database / System Result.** Before: the md5 of `rpt__check` on live matched the body copied into 121. After: the migration's 3 verification checks were ok, and test 118 ended "ALL TESTS PASSED (everything rolled back)". The week start can now be saved, every member gets the fiscal years, and saved reports keep their period choice.

**Safety Status.** Rolled-back dry runs on live passed before (1 Dec, twice). Ben checks the finance and accounting period pickers on the real app after the deploy.

## 2026-12-01 — Date presets in every period picker (Job 3; sql/121 + test 118 NOT applied)

**Objective.** Roadmap §3.1 and the next-jobs brief: every period picker offers the same presets (Today, This week, This month, Last
month, Last 30 days, This year, All time, and under "More periods" Last 7 / 90 / 180 days, This quarter, Last 12 months, Last year),
plus From–to. erp-master's decisions (1 Dec): common presets first, the rest under "More periods"; each person's last choice remembered
per screen; the week start is a company setting (default from the country, Egypt Saturday); "This year", "Last year" and "This
quarter" follow the fiscal year where accounting has one; a saved report keeps its choice, not its dates. The home tiles part of Job 3
was split off by erp-master the same day (see Safety Status).

**Actions Completed.**
- `packages/shared/src/periods.ts` (+ test): the presets, `periodRange` (whole periods for VAT), `presetOfRange`, `yearAround` (fiscal
  year, or the calendar year), "as at" dates, `defaultWeekStart` / `readWeekStart`. `reports.ts`: a period may carry `preset`;
  `withCurrentPeriod`, `withoutPreset`. `ReportPeriodPreset` is now every preset except All time. Session: `org.weekStart`,
  `org.fiscalYears` (`api.ts`).
- API: `lib/periodContext.ts` (today in the company zone, fiscal years through `core_fiscal_year_dates`, falling back to the table
  before sql/121); session sends week start and fiscal years; `PUT /v1/core/org/week-start` (owners and admins, 503 before sql/121);
  reports: a run drops the choice, a saved report run works its choice out for today, a save before sql/121 retries without the choice
  only on "not valid". Test `apps/api/test/periods.test.ts`.
- Web: `components/PeriodPicker.tsx` (`PeriodPicker`, `AsAtPicker`, `usePeriod`, choice remembered in localStorage
  `erp.period.<userId>.<screen>`). Used on the journal (default All time), trial balance, account lines, income statement, statement of
  account and treasury account lines (no All time on screens that need both dates), balance sheet (as at: today, end of last month,
  quarter or year) and VAT summary (months, quarter, year, whole periods). Report builder: the same lists, "More periods", saved reports
  open on today's dates. Settings > General: `WeekStartCard`. Arabic in `lib/i18nPeriods.ts` (+ test).
- `sql/121_core_periods.sql`: `core_set_week_start` (audited), `core_fiscal_year_dates()` (dates only, every member), `rpt__check` copied
  from 109 (identical to live, md5 of the body) accepting `period.preset` from a fixed list. `sql/tests/118_core_periods.sql`.
- Also on this branch: "submitted" in Arabic is now تم التقديم (Ben, 1 Dec; `i18nAudit.ts`, `i18nDecisions.ts`).

**Database / System Result.** None applied. Rolled-back dry run on live 1 Dec: migration 121 + test 118 "ALL TESTS PASSED (everything
rolled back)"; afterwards live has neither new function and `rpt__check` is unchanged. Waits for Ben's "apply 121".

**Safety Status.** Typecheck (shared, API, web) clean; tests: shared 146, API 882, web 251 pass; all 116 SQL tests pass on PGlite and
121 reruns cleanly; biome 0 errors. Screenshots (sample build) of the report builder: `.temp/2026-12-01-date-presets-shots/`. The
accounting and finance screens are not in the sample build ("real API only"), so their pickers were not seen in a browser: check them on
the real app after deploy. Until 121 is applied: the week start can not be saved (503), fiscal years reach only accounting readers, and a
saved report is saved with its dates only. The home tiles and the shared home layout store (first planned as part of 121) are parked on
branch `feat/home-tiles-parked` (commit 2abc016, not for merging) until Ben picks a new-UI direction.

## 2026-12-01 — sql/120 applied to live (errors that say which state is needed, stock flows)

**Objective.** Apply the merged sql/120 (PR #141) after Ben's go-ahead.

**Actions Completed.** Ben typed "apply 120" in the next-jobs chat. Applied with `supabase db query --linked -f
sql/120_inv_state_reasons.sql` (project ggoerp), then ran test 117 on live.

**Database / System Result.** Live: the migration's verification lists all 14 stock-flow functions using the sentences;
`inv__state_reason` exists (count 1); test 117 ends "ALL TESTS PASSED (everything rolled back)". `sql/README.md` row marked applied.

**Safety Status.** Rolled-back dry run first (30 Nov). Error codes unchanged, so older API versions keep working; the API shows the new
sentence only when the detail is a whole sentence.

## 2026-12-01 — The new-UI site may call the API (bellvox-app)

**Objective.** Ben chose to see his real company on the new-UI site (Cloudflare Pages project bellvox-app) with a real sign-in, so the
API must accept that site, as it accepts the live app.

**Actions Completed.** `apps/api/wrangler.toml`: `https://bellvox-app.pages.dev` added to `ALLOWED_ORIGINS` (third; the live app
stays first, the default for links). Every origin check reads this one list: the browser check (CORS, `src/index.ts`), and the app
address in invite and reset links (`core/memberRoutes.ts`) and in invoice links sent from the company (`sales/printing.ts`), which
follow the calling app when it is on the list. No Referer checks exist. Test `apps/api/test/allowed_origins.test.ts` reads the
deployed list: the live app first, bellvox-app present, the browser check lets it in and still refuses an unknown site.

**Database / System Result.** None. Takes effect when the API is deployed (Ben ships).

**Safety Status.** API tests and typecheck pass; biome 0 errors. bellvox-app reads and writes the live database, like the live app.

## 2026-11-30 — Errors that say which state is needed, stock flows (sql/120, not applied)

**Objective.** Ben's option a (25 Nov 2026): "That is not possible in the current state" becomes a sentence that says the state the
document is in, the state the action needs, and who acts next. Stock flows first (next-jobs brief, job 2): stock requests, transfers,
counts, and also adjustments (the same kind of document). Orders and invoices come in a later batch.

**Actions Completed.**
- `packages/shared/src/stateReasons.ts`: one sentence for each document, action and state (55), plus "You have already approved this
  …" for a second approver. Each is a whole sentence, for example "This request must be approved first. It is waiting for a manager
  to approve it." or "This transfer is already on its way, so it can no longer be cancelled. Receive it at the receiving warehouse."
- `sql/120_inv_state_reasons.sql`: `inv__state_reason(doc, action, status)` (the same sentences; no app role may call it) and 14
  stock-flow functions copied from their latest migrations with only their refusal details changed (requests: decide, cancel, issue,
  reason; transfers: decide, dispatch, receive, cancel; counts: line, submit, decide, cancel; adjustments: decide, cancel). Before
  copying, the live bodies were compared with the migrations (read-only): identical apart from line endings. Error codes stay
  `INVALID_STATE` and `APPROVAL_REQUIRED`. A state with no sentence keeps the old short detail. Test `sql/tests/117_inv_state_reasons.sql`.
- `apps/api/src/lib/rpc.ts`: a state refusal whose detail is a whole sentence (capital first, full stop last) is the whole message.
- `apps/web/src/lib/i18nErrors.ts`: Arabic for every sentence (machine draft for Ben's review sheet). `lib/api.ts`: the sample
  build's refusals now go through the same translation and next step as live ones (before, they always showed in English).
  `lib/demoInventory.ts` uses the shared sentences.
- Tests: `stateReasons.test.ts` (shared: the SQL and the TypeScript copy say the same; web: each has Arabic), `rpc_messages.test.ts`.
- Screenshots (sample build, a manager approving a request someone else approved first): `.temp/2026-11-30-state-error-en.png`,
  `.temp/2026-11-30-state-error-ar.png`.

**Database / System Result.** Not applied. Rolled-back dry run on live (migration 120 + test 117 in one transaction): "ALL TESTS
PASSED (everything rolled back)"; afterwards live has no `inv__state_reason` (unchanged). Needs Ben's "yes 120".

**Safety Status.** PGlite: all 118 migrations, 120 rerun-safe, 115 SQL tests pass. Typecheck clean (shared, API, web); tests:
shared 135, API 875, web 246; biome 0 errors. Until 120 is applied, live keeps the old messages (the API change only acts on the
new sentences). New UI: no screen changes; its screens use the same `lib/api.ts`, so they get the messages too.

## 2026-11-30 — Arabic localization corrections and print label checks

**Objective.** Apply the Arabic review brief's high-priority corrections to printed sales documents and finance/inventory terminology, and
measure translation coverage without treating already-localized domain dictionaries as missing.

**Actions Completed.** Corrected the Arabic print labels to the brief's terminology baseline and added stable-key assertions for every print
label, including the two separate `Total` contexts and row heading `No.`. Replaced conflicting markup/margin, batch, warehouse, approval,
company/organization, status, expense-category and cash-box wording in the affected dictionaries and onboarding/tour copy. Added Arabic for
the lowercase `date` and `amount` validation keys and the VAT fallback label; routed the tour loading message through `tr()`. Updated
`scripts/i18n-extract.mjs` to count every merged dictionary and fixed its bilingual-file path matching. The print screenshot baselines for the
Arabic detailed, ETA, bilingual ETA and draft ETA documents were refreshed after visual inspection.

**Database / System Result.** None. No API or SQL changes.

**Safety Status.** Root typecheck passes; root tests pass (shared 128 passed / 1 skipped, API 840 / 7 skipped, web 242 passed); web
production build passes. `npm run lint` exits successfully with 238 warnings and 3 infos. Print e2e: 8/8 passed after updating the four changed
screenshots.
The extraction check finds 0 missing keys among 2,242 distinct `tr()`/`trf()` keys. It reports 56 raw English strings: 51 are in the
development-only Design Lab, 3 are phone-number format examples, one is a URL placeholder, and one is a generated stock reference. A
broader visual pass of dashboard, form validation and approval screens was not completed. The supplied audit's 3,417 pairs were not all
semantically reviewed; the changes address verified high-priority problems and glossary conflicts. In this checkout, the reported print
cross-assignments were not present in `printLabels.ts`: it already used stable key/value entries. The labels now have full key coverage tests,
and the Arabic print layouts were verified in Chromium. No deployment or production data was touched.

**Follow-up (Claude review, same day).** Three regressions fixed: (1) `tr('Loading this screen…')` in `TourHost.tsx` had no dictionary
entry, so Arabic users saw English (the extractor skips `TourHost.tsx` as bilingual, so the 0-missing count could not catch it); entry added.
(2) `Imported` is a row status in `ImportFromFile.tsx` but a date column heading in `treasury/Statements.tsx`; the heading now uses its own
key `Imported on` (`تاريخ الاستيراد`). (3) "2/3/{n} approvals" still said موافقة while "1 approval" said اعتماد; now all say اعتماد.
Open for Ben: audit-log verbs `submitted` and `dispatched` both read `تم الإرسال`.

## 2026-11-30 — A size limit on every request to the API (no migration)

**Objective.** Ben's answer 3a (30 Nov, via erp-master): yes to a size limit per request ("no size limit on the app's API" in the
input and speed audit). Per-column list filters: not now (later, new UI only); not built.

**Actions Completed.** `apps/api/src/middleware/bodyLimit.ts`: `requestBodyLimit` runs on every `/v1` request right after the per-IP
rate limit and before sign-in, so nothing large is read or held first. Default 256 KB for every change request (POST, PUT, PATCH,
DELETE); reads have no body. Bigger, each with its reason in `BIGGER_BODIES`: attachments and bill scans 10 MB, voice notes 5 MB,
document settings (logo and letterhead pictures) 3 MB, bank statement import (up to 5,000 lines of up to about 1 KB) 5 MB, manual
and opening journals (up to 500 lines with 500-character memos, about 400 KB at most) 1 MB. The routes' own limits stay as a second
line. Checked to fit the default, largest real body each (erp-master's check): orders, invoices, bills, notes, transfers and requests
(about 2,000 lines fit), a count's item list (about 6,500 items), report definitions (20,000 characters), recipients (50), price list
item ids (200), the licence file; file import, price list entries, party codes, counted quantities and batches send one row a request. Too large: 413 `too_large`, "This is too large to send. Make it smaller, or send it in parts" (Arabic added). Webhooks
keep their own limits. Test `apps/api/test/body_limit_routes.test.ts` (over the default, streamed without a length, normal bodies,
the bigger routes and their ceilings).

**Database / System Result.** None.

**Safety Status.** typecheck clean; API tests 873 (47 files), web 242; biome ci 0 errors.

## 2026-11-30 — Every remaining free-text box counts while typing (no migration)

**Objective.** The last open input item (Ben, 25 Nov: "checking only when Save is pressed is not enough"): the free-text boxes not yet
on the shared `TextField` showed no limit while typing.

**Actions Completed.** About 50 boxes in 33 files (journals, fiscal year, alert rules and teams, expense categories, payment notes,
adjustments, batches, counts, requests, transfers, item groups, items and warehouses, purchase orders, bills, scanned bills, supplier
notes, report builder and alerts, credit/debit notes, customer groups and price lists, tasks, bank statements, AI try-out, my name,
report links, VAT rates, company name, notes on records) now use `TextField` with the limit the API or the database enforces (the
default from `FIELD_MAX` where the server has none). One box allowed more than the database: "The text contains" in bank statement
rules (100 on screen, 80 in sql/068); now 80. `TextField` takes `minLength` and `autoComplete`. Codes, amounts, dates, searches and
read-only boxes are left as they were.

**Database / System Result.** None.

**Safety Status.** typecheck clean; web tests 242; biome ci 0 errors.

## 2026-11-30 — Input and speed audit, the items left over (no migration)

**Objective.** Ben: "start working" on what was still open from the input and speed audit (`.temp/2026-11-25-input-speed-audit.md`).
The two decision items (a size limit per request, filters per column) wait for Ben.

**Actions Completed.**
- No list loses lines past 1,000 rows: `apps/api/src/lib/paging.ts` `fetchAllByIds` reads the lines of a page of records in chunks of
  ids, each chunk page by page. Used for transfers (lines, batches, approvals), stock requests, sales notes (lines, approvals), sales
  and purchase order lines, the purchase billing summary, manual journal lines (150 journals could hold more than 1,000 lines), bank
  statement line counts (a statement over 1,000 lines gave wrong open / matched counts) and their payment, invoice and transfer
  numbers. Test `apps/api/test/paging.test.ts`.
- Paging on the lists that stopped at a fixed number: message outbox (100), batches (500; the item page now asks for its own item's
  batches with `?itemId=`), bank statements (200) and the audit log (200) get "Load more" (`components/LoadMore.tsx` for plain tables);
  shipments and payment links page by `?offset=` too (their screens show one order or invoice).
- Lock date on stock moves: **not needed.** Stock adjustments, counts, transfers, receipts and credit / debit notes have no date a
  person types: they are dated when posted, and the lock date can not be in the future (sql/040), so they can not fall into a closed
  period. Every record with a typed date (invoices, bills, expenses, payments, entries, manual journals, treasury transfers,
  revaluation, reconciliations) is already checked.
- A promised delivery date before today shows "This date is already past: the order will show as late at once." (allowed: it records
  a late supplier).
- Report results: a search box over the rows on screen (more than 10 rows); the totals and the PDF keep every row.
- Arabic for the new lines.

**Database / System Result.** None.

**Safety Status.** typecheck clean; API tests 867 (paging 16), web 242; biome ci 0 errors. The free-text box sweep is in a separate
commit with its own entry.

## 2026-11-30 — sql/119 applied to live (licence for on-premises servers)

**Objective.** Ben's "yes 119", after the rolled-back dry run in the entry below.

**Actions Completed.** Applied `sql/119_core_licence.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran tests 116
and 092 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Verification as expected: the licence is not required (live is the cloud), state not_required, the
write, people, company and module guards are in place, users can not read `core_licence` or call the installer. Both tests pass on
live. Checked afterwards: live still has no licence and is not marked as on-prem, so nothing changed for any company.

**Safety Status.** The code (feat/licence, 5229b0f and 3abcdc6) reaches live when Ben ships; until then the old API simply never asks
for the licence. Open: who holds the private signing key. Next free numbers: migration 120, test 117.

## 2026-11-30 — Licence for on-premises servers (on-prem step 2; sql/119 + test 116 NOT applied)

**Objective.** Ben: "go license" (the next coding job after the input fixes). Decisions from the on-prem plan (19 Nov): a signed file
checked without calling home; expiry, users, companies, modules; warnings 30 days before, 14 days' grace, then read-only.

**Actions Completed.**
- Plan: [`documentation/plans/LICENCE_PLAN.md`](../plans/LICENCE_PLAN.md), checklist line.
- Database `sql/119_core_licence.sql`: `core_licence` (one row for the server), `core_licence_status()`, `core_import_licence` (owners,
  audited), `core__install_licence` (installer only), limits on people, companies and modules, and read-only through a guard on
  `audit_log` (every change writes its audit row in the same transaction). In force only on a server the installer marked; the cloud
  is never limited. Test `sql/tests/116_core_licence.sql`.
- Shared `packages/shared/src/licence.ts`: file format `erp-licence-1`, reading and checking, Ed25519 check (WebCrypto), states; test.
- API: `lib/licence.ts` (signature checked whenever the stored licence changes; a changed or unsigned licence is "invalid", so
  read-only), guard after the tenant check (changes refused while read-only; reads, the licence upload and report runs pass; when the
  state can not be read the request goes on and the database still guards), `GET/PUT /v1/core/licence`, licence state in the session,
  plain message when switching on a module the licence does not list, reasons `LICENCE_LIMIT` and `LICENCE_READ_ONLY`,
  `LICENCE_PUBLIC_KEY` setting; test `apps/api/test/licence.test.ts`.
- Web: Settings > Licence (only on a server that uses a licence; page-level `visible` in the registry), banners (warning for owners
  and admins, grace and read-only for everyone), Arabic.
- Scripts: `scripts/licence/keygen.mjs`, `sign.mjs`, `install-sql.mjs` (the private key is read from a path outside the repository and
  is refused inside it); on-prem `settings.example` and README.

**Database / System Result.** sql/119 NOT applied. Rolled-back dry run on live: the licence is not required (cloud), so nothing changes;
8 companies, 11 active people; live unchanged afterwards.

**Safety Status.** typecheck clean; tests: shared licence 3, API 851 (licence 9), web 242, PGlite SQL 114 (116 fails when an
expectation is flipped); biome ci 0 errors; a Node-signed licence verifies with the WebCrypto check and a changed one does not.
Open for Ben: who holds the private signing key (on-prem plan question 5); the public key then goes into the build. The Docker
package has still not been run on a real server (step 1). Next free numbers after 119: migration 120, test 117.
## 2026-11-30 — Item group on Add item and import; Items to restock; QR codes as pictures (no migration)

**Objective.** Ben's checklist notes (via erp-master): (3) Add item with a new code and cost 10 failed with "That value is not valid:
an item group is required under the group code rule"; (4) the low stock card opened the reorder SETTINGS page, not what to restock;
(6) the phone scanner's QR: "invert qr code in dark mode please" and "qr code should be an image I can copy or open in a new tab".

**Actions Completed.**
- Item group: under the group code rule, Add item (`inventory/ItemModals.tsx`) marks the group box required, keeps Add item off until a
  group without sub-groups is chosen, says "Choose an item group: this company gives item codes by group." under the box, and, when
  the company has no such group, says so with a link to Item groups. The API turns the database's detail into that plain sentence
  (`lib/rpc.ts` PLAIN_DETAILS). File import (`lib/importRows.ts`, `core/settings/ImportFromFile.tsx`) reads an optional "Item group"
  column (the group's code, e.g. 10-03, or its name) and names the problem per row before sending. The onboarding item step is left
  as it is: a new company starts with typed codes; if the group rule is switched on first, it now gets the plain message. Tests:
  `importRows.test.ts`, `rpc_messages.test.ts`. Arabic.
- Items to restock: new page `/inventory/restock` (`inventory/RestockPage.tsx`): every item at or below its reorder level, shortest
  first, with on hand, reorder level, suggested quantity and supplier (from the low stock pop-up's list, sql/106; else reorder level
  x 2 - on hand), and Create purchase order (or Ask for it). The Inventory overview "Low on stock" tile, the Stock page tile, the pop-up's
  "Show all" and the bell's low stock notice open it (all went to Reorder levels). The owner home's stock card stays a link to the stock
  value report (its line about low items cannot be a second link inside it).
- QR: `sales/print/DocQr.tsx` draws the QR as a PNG (ZXing's SVG with a white background, through a canvas) shown as an `<img>` with a
  blob: URL: black modules on white with the 4-module quiet zone whatever the page colours; Copy image and Open image in new tab work.
  The phone scanner adds "Open QR in a new tab" and gets its own sizes (`styles.css`); printed documents use the same picture. The
  print e2e waits for the `img`.

**Database / System Result.** None.

**Safety Status.** typecheck clean; web unit tests 242, API 840 (+1 new message test) pass; biome ci 0 errors; e2e input-boxes 8 of 8,
smoke 4 of 4, print 8 of 8 (snapshots unchanged). Screenshots in `.temp/input-boxes/`: `item-group-needed-*`, `item-group-chosen-*`,
`item-group-none-yet-*` (sample build with temporary, uncommitted groups and group rule), `restock-list-*`, `qr-light-*`, `qr-dark-*`
(the scanner panel's QR on a temporary page, since the sample build has no scanner session).

## 2026-11-30 — sql/118 applied to live (9-digit local numbers abroad)

**Objective.** Ben's "yes 118" (via erp-master), after the rolled-back dry run in the entry below.

**Actions Completed.** Applied `sql/118_core_phone_region_nine.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`,
before the code ships (the rule only gets wider, so the live screens, which still say 10 to 15, stay inside it). Ran tests 115 and
114 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Verification as expected: a UAE 9-digit landline accepted, 8 digits refused, Alexandria accepted, a
9-digit Cairo number refused, + numbers unchanged, a local number without a region refused. Both tests pass on live.

**Safety Status.** The screen and API part (49d9157) reaches live when Ben ships. Next free numbers: migration 119, test 116.

## 2026-11-30 — 9-digit local numbers in a company of another country (sql/118 + test 115, NOT applied)

**Objective.** Ben's answer (via erp-master) to the open phone question: 9-digit local landlines are allowed "if the company is
there". "This is an Egypt-first ERP but allow regionals."

**Actions Completed.** `packages/shared/src/phone.ts`: in a company of another country, a number starting with 0 may be 9 to 15
digits (was 10 to 15); Egypt and + / 00 unchanged. The phone box's help for another country says "In {country}: 0 and the number, 9
to 15 digits. Abroad: + or 00 and the country code, 10 to 15 digits." (Arabic added). `sql/118_core_phone_region_nine.sql` (only
`core__phone_ok(text, text)`), `sql/tests/115_phone_region_nine.sql`; test 114 changed with it (its refused local numbers abroad now
have 8 digits). e2e `input-boxes`: a UAE company saves "04 555 0102" and gets a red line for "04 555 010".

**Database / System Result.** sql/118 NOT applied. Rolled-back dry run on live: 0 customers and 0 suppliers break (the rule only gets
wider); no company has a phone region yet; inside the transaction a UAE 9-digit landline is accepted, 8 digits refused, Alexandria
accepted, a 9-digit Cairo number refused.

**Safety Status.** Shared tests 128, API phone tests 9, PGlite SQL tests 113 (all) pass; e2e `input-boxes` 8 of 8. Screenshot
`.temp/input-boxes/phone-uae-nine-digits-*.png`. Waiting for "yes 118"; then run tests 115 and 114 on live. Until 118 is applied,
the screen and API accept a 9-digit number abroad that the database still refuses (only for a company with a non-Egypt region; none
has one yet). Next free numbers after 118: migration 119, test 116.

## 2026-11-30 — Company basics in one place (where the company works); calmer report chart (no migration)

**Objective.** Ben's checklist (via erp-master): the separate "Phone numbers" box was "stupid in the essence that this rule should be
under a more general customization for the company in the intro of the signup"; and the scheduled report's chart "looks like shit".

**Actions Completed.**
- `components/PhoneRegion.tsx` is now `CountrySelect`: "Where does your company work?" (only in one country, or several). Choosing a
  country fills in its usual currency and time zone (still editable). It is asked on the sign-up page ("Set up your company",
  `components/CreateCompany.tsx`; saved right after the company is made), in the setup intro's company step (now one editable form "How
  your company works": where, language, currency, time zone, date format, one Save; `help/OnboardingStepsEarly.tsx`), and in Settings
  > General inside the company form, now "Company profile, region and formats" (saved with it). The separate box is gone. Arabic added;
  the e2e `input-boxes` test uses the new form.
- `modules/reports/ReportChart.tsx` rewritten (old UI, shared by the report builder and the report a schedule opens): a ranked list is
  horizontal bars in plain HTML (full names, value at the bar end, mirrors in Arabic, stacks on a phone); a date axis gets a line or
  columns drawn at the real width with four round gridlines, K/M numbers, thinned dates without a repeated year; a pie is a ring with
  its total and a legend. Calm palette. Helpers `shortNumber`, `niceTicks`, `shortDates` with a unit test. CSS in `styles.css`.

**Database / System Result.** None (the phone region data and sql/117 are unchanged).

**Safety Status.** typecheck clean; web unit tests 239 pass; biome ci 0 errors; e2e `input-boxes` 6 of 6, smoke 4 of 4. Screenshots:
`.temp/input-boxes/company-*.png` (Settings, intro step, sign-up; the sign-up and intro were opened in the sample build through a
temporary, uncommitted route) and `.temp/report-chart/before-*.png` / `after-*.png` (bar, line, pie; English and right to left;
desktop and phone). The sample data has only 4 items, so a 20-row ranked chart was not seen with real names.

## 2026-11-30 — sql/117 applied to live (phone numbers by company region)

**Objective.** Ben's "yes 117" (via erp-master), after the rolled-back dry run in the entry below. The screens (PR #131) were already
merged and deployed.

**Actions Completed.** Applied `sql/117_core_phone_region.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran
tests 114, 111 and 092 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** All 14 verification values were as expected: an Egyptian mobile, an Alexandria landline (9 digits), a +971
number and a UAE 0-number under region AE are accepted; Ben's "+2015556487744", a 0-number without a region, a number without +/00/0
and a too-short number are refused; both triggers are in place; the two old phone CHECKs are gone; users can call
`core_set_phone_region` but not the region helper. All three tests pass on live. No company has a region set yet, so all are Egypt.

**Safety Status.** Live now matches the code on main. Two questions to Ben are still open; nothing was changed for them: the exact
cost-error screen, and whether to allow 9-digit landlines in other countries (erp-master recommends allowing them). Next free numbers:
migration 118, test 115.

## 2026-11-25 — Item cost "10" error and one parser for every number box; phone numbers by company region (sql/117 NOT applied)

**Objective.** Ben's live checklist, item 11: "Item cost typed as 1,500: it saves as 1500 (but gives me the same error message for
10)", and item 1: "10-15 with either + or 00 or 0 if the company set a region (if company is local only ask them in the intro as
well)". Order from erp-master; Ben allowed Alexandria landlines (03 + 7 = 9 digits) as the one exception.

**Actions Completed.**
- Cost error, found: live has no new item and no cost change since 24 Nov (audit log, `inv_items`, `inv_cost_log`, read-only), so both
  of Ben's tries were refused before saving. The parser reads "10" and "1,500" correctly (sample build: both save). The one refusal
  that does not depend on the cost is a typed item code that already exists: `inv_create_item` reports it only as "That value is not
  valid: SKU already exists or a value is not valid", which reads as a cost problem. The API now checks the code first and says
  "This item code is already used; choose another code: CODE (item name)" (`apps/api/src/modules/inventory/items.ts`; sample build
  the same, `lib/demoInventory.ts`; Arabic in `i18nErrors.ts`). Not proven that this was Ben's case: asked erp-master for the exact
  screen.
- One parser for every money and quantity box: `lib/numbers.ts` `amountProblem`, `amountCharsOnly`; `components/Fields.tsx`
  `AmountField` (text box, letters can not be typed, red line at once: not a number, below the minimum, too many decimals) and
  `fieldOk.amount`. About 60 boxes in 33 files moved from `type="number"` or `Number()` to it (add item, receive batch, order lines,
  invoices, notes, bills, scan bill, expenses, payments, treasury, VAT, prices, units, counts, transfers, adjustments, reorder levels,
  approval policies, alerts, report filters, onboarding tables). Save stays off while a box is wrong.
- Phone rule: `packages/shared/src/phone.ts` `checkPhone(v, region)`, `limitPhoneDigits`, `readPhoneRegion`, `PHONE_REGIONS`;
  `fieldRules.ts` `phoneState(v, region)`; the phone box stops at 15 digits (spaces and dashes do not count). API reads the region
  from `settings.phone_region` (`middleware/tenant.ts`, `lib/body.ts`, customer and supplier routes), sends it in the session, and
  `PUT /v1/core/org/phone-region` (503 before 117). Screens: `components/PhoneRegion.tsx` ("Does your company work only in one
  country?"), in Settings > General and in the setup intro (company step); every phone box reads the region. Arabic added.
- `sql/117_core_phone_region.sql` and `sql/tests/114_phone_region.sql` (rule, default Egypt, member refused, owner audited, another
  region, unchanged phone not blocked, "none", isolation between companies, helpers closed).

**Database / System Result.** sql/117 NOT applied. Rolled-back dry run on live: 0 of 2 customer phones and 0 of 1 supplier phone break
the new rule; afterwards live still has the old CHECK, no trigger and no setter. Read-only queries on live for the cost error.

**Safety Status.** typecheck clean (shared, API, web); unit tests: shared 128, API 840, web 236 pass; biome ci 0 errors; PGlite SQL
tests 112 of 112 with 117 (and 114 fails when an expectation is flipped); e2e `input-boxes` 6 of 6 (desktop and phone), smoke 4 of 4.
Screenshots in `.temp/input-boxes/`. Changed rule: a phone must start with +, 00 or 0 ("1001234567" is refused now). Open: UAE-style
9-digit local landlines are refused under a non-Egyptian region (Ben's 10 minimum); decide with Ben. Next free numbers after 117:
migration 118, test 115.

## 2026-11-25 — sql/116 applied to live (customer and supplier detail rules)

**Objective.** Ben's "yes 116" (via erp-master), after the rolled-back dry run in the entry below. Ben: names stay at 200 characters.

**Actions Completed.** Applied `sql/116_party_detail_rules.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran
tests 113, 092, 072 and 075 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Verification after the apply: "lskalmsalsasm.,ma" refused and a normal email accepted; "123-456-789"
accepted and "12a4" refused as a registry number; an Egyptian IBAN of 29 accepted and a short one refused; both rules in place (NOT
VALID; 0 existing rows break them). The four tests pass on live.

**Safety Status.** The screen part (747bc2e) reaches live when Ben merges and CI deploys. Next free numbers: migration 117, test 114.

## 2026-11-25 — Boxes that guide while typing, on every form; database rules for customer and supplier details (sql/116 NOT applied)

**Objective.** Ben on live (via erp-master, urgent): the "Edit customer" dialog still let him type a 50-digit phone and a very long
name; checking only when Save is pressed is not enough. The box itself must guide the person while they type, on every form.

**Actions Completed.**
- Shared rules, `packages/shared/src/fieldRules.ts`: `FIELD_MAX` (name 200, contact 120, city 80, phone 20, email 200, address 500,
  notes 500, tax and registry numbers 40, bank account 60), `phoneState` (empty / ok / incomplete / invalid while typing: invalid as
  soon as the number can no longer be valid), `phoneCharsOnly`, `emailOk` (the tester's "lskalmsalsasm.,ma" refused), `registryOk`,
  `bankAccountOk` (an Egyptian IBAN is 29), `egMobileOk`. Tests in `fieldRules.test.ts`.
- One set of boxes, `apps/web/src/components/Fields.tsx`: `TextField` (limit, counter near it, e.g. "180/200"), `PhoneField` (only
  phone characters, at most 20, a red line at once when the number cannot be valid), `EmailField`, `RegistryField` (digits; exact
  length for ETA numbers), `BankAccountField`; `fieldOk` keeps Save off while a box is not valid. Styles in `styles.css`.
- Used on: customers and suppliers (add and edit, and the quick add in the order form), company settings, branches, members (invite),
  E-invoicing (registration 9 digits, activity 4, branch address parts 100), invoice printing settings, shipments (Egyptian mobile),
  treasury accounts, onboarding (team invite; the supplier and customer rows get limits by column), connect WhatsApp, invoice sending
  (WhatsApp, email), expense VAT fields and note, party item codes, accounting set-up.
- API: customer and supplier details use `emailOk`, `registryOk`, `bankAccountOk`; member invitations `emailOk`. Arabic for every new
  message.
- The sample build edits customers and suppliers in memory with the same dialog and checks; new browser test
  `apps/web/e2e/input-boxes.e2e.ts` (Ben's case: 50-digit phone, long name, Save off).
- `sql/116_party_detail_rules.sql` + `sql/tests/113_party_detail_rules.sql`: email, registry numbers and bank account on customers
  and suppliers, NOT VALID; tests 072 and 075 use a digits-only registry number ("5544" instead of "CR-5544").

**Database / System Result.** sql/116 not applied. Rolled-back dry run on live, 25 Nov: 0 existing customers or suppliers break the
new rules; the tester's email is refused. Tests 113, 092, 072 and 075 pass on live inside rolled-back transactions.

**Safety Status.** `tsc` 0 errors; tests shared 124, api 838, web 236; SQL (PGlite) 111 passed; `biome ci` 0 errors; browser (sample
build, desktop and phone): the input-boxes test and the smoke test pass; screenshots in `.temp/input-boxes/`. The real (non-sample)
edit dialog was not opened in a browser here; it is the same component.

## 2026-11-25 — sql/115 applied to live (phone as a barcode scanner)

**Objective.** Ben's "yes 115" (via erp-master), after the rolled-back dry run in the entry below.

**Actions Completed.** Applied `sql/115_core_phone_scanner.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran
tests 112 and 092 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Verification after the apply: row level security on `core_scan_sessions` and `core_scan_events`; users
may scan through `core_scan_add` but not insert rows; anonymous can neither read nor start a session. Tests 112 and 092 pass on live.

**Safety Status.** The button, the phone page and the routes reach live when Ben merges and CI deploys. Ben's phone test is in his
checklist (part I, via erp-master). Not yet tried with a real phone.

## 2026-11-25 — The phone as a barcode scanner for the computer (sql/115, test 112; NOT applied)

**Objective.** Ben's request ("a QR on the computer that a phone scans to connect and scan barcodes into the order"), planned in
`.temp/2026-11-25-phone-scanner-plan.md`; Ben's answers (via erp-master): polling every 1.5 s, sales and purchase orders first, the same
person only.

**Actions Completed.**
- `sql/115_core_phone_scanner.sql`: `core_scan_sessions` and `core_scan_events` (RLS: a person reads only their own; select only);
  `core_scan_start` (owners, admins, members; the form's module on; ends the person's other open sessions; returns a random code
  once, keeps only its SHA-256; removes the company's sessions older than 7 days; audited), `core_scan_join` and `core_scan_add` (the
  same person in the same company, an open session; barcode text 1-64 printable characters; at most 5 a second; each scan extends the
  session to 10 minutes after it, at most 2 hours), `core_scan_poll` (new scans after an id, and whether the session is open),
  `core_scan_end` (audited). A scan never changes a record; no master key.
- Shared: key `core.scanner.use` (members too). API: `/v1/core/scan-sessions` (start, join, scans, poll, end;
  `apps/api/src/modules/core/scanRoutes.ts`); 503 not_set_up before sql/115.
- Web: `components/PhoneScanner.tsx`: "Scan with my phone" on the sales and purchase order form (QR of the link, polls every 1.5 s,
  each barcode goes through the form's own scan handling, stops when the form closes); the phone page `/sales/scan/<code>` and
  `/purchasing/scan/<code>` (camera, the same barcode once within 2.5 s, list of what was sent). Hidden in the sample build. Arabic.
- Test: `sql/tests/112_core_phone_scanner.sql`.

**Database / System Result.** Nothing applied. Rolled-back dry run on live (erp-live / ggoerp), 25 Nov: RLS on both tables, users may
scan through the function but not insert, anonymous can neither read nor start. Tests 112 and 092 pass on live inside rolled-back
transactions.

**Safety Status.** SQL tests (PGlite) 110 passed, 0 failed; `tsc` 0 errors; tests shared 116, api 838, web 236; `biome ci` 0 errors.
Not checked with a real phone. After "yes 115": apply, tests 112 and 092 on live; Ben's phone test (in the reply to erp-master).

## 2026-11-25 — sql/114 applied to live (input and speed rules)

**Objective.** Ben's "yes 114" (via erp-master), after the rolled-back dry run in the entry below.

**Actions Completed.** Applied `sql/114_input_speed_rules.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran
tests 111, 092, 003, 045 and 057 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Verification after the apply: Ben's "+2015556487744" refused and Egyptian and UAE numbers accepted by
`core__phone_ok`; the customer phone rule is in place NOT VALID; 7 posting-date checks; the task due check; the invoice-date index;
users may call `fin_open_items` and `inv_item_costs_json`. All five tests pass on live. One existing customer phone does not fit the
new rule (from the dry run); it is left as it is until that customer is next changed.

**Decisions (Ben, 25 Nov 2026, via erp-master).**
- Posting dates: the screen stops at today; the database allows up to **tomorrow** in the company's time zone (one day of margin for
  time-zone settings).
- Accepted as not done: the lock date on adjustments, counts, transfers, receipts and notes (the database dates them now and a lock
  date cannot be in the future, so they cannot land in a locked period); a time limit set on the report functions (it would not stop
  the statement already running; Supabase's limit for signed-in users applies and the API shows a plain message).

**Safety Status.** The API's use of the new SQL functions reaches live when Ben merges and CI deploys (until then the old API code runs,
unchanged). Ben's browser checks are in the reply to erp-master (25 Nov): see the 114 checklist there.

## 2026-11-25 — The database side of the input and speed audit (sql/114, test 111; NOT applied)

**Objective.** The audit's "for the database" list (`.temp/2026-11-25-input-speed-audit.md`) and Ben's answers: the database refuses
what the API and screens already refuse, posting dates are not in the future, and the slow or cut-off reads are fixed.

**Actions Completed.**
- `sql/114_input_speed_rules.sql`:
  - Rules: 26 CHECK rules added NOT VALID (new and changed rows are checked; existing rows are left alone until changed): phone by
    country on customers and suppliers (`core__phone_ok`, same rule as the shared `checkPhone`), Egyptian mobile on shipments,
    ETA numbers, customer tax ID, lengths, and caps (amounts 1e12 minor units, quantities 1e9).
  - Dates: `core__posting_date_guard` on 7 tables (a real day 1900-2100, not after tomorrow in the company's time zone, checked when
    the date is set or changed); `tsk__due_guard` (a new task is not due in the past, 5 minutes' grace). Not added: the lock date on
    adjustments, counts, transfers, receipts and notes (they are dated now by the database and the lock date cannot be in the future).
  - 11 indexes. `fin_open_items` and `fin_product_sales` (security definer, owners and admins, the caller's company).
  - `rpt__execute` (sql/109) with "order by ... limit" instead of `row_number()`; `rpt_sales_forecast` (sql/110) at most 500
    subjects with `limited`. No function-level time limit (it would not stop the running statement; Supabase's limit applies).
  - `inv_item_costs_json`, `inv_forecast_json`, `inv_expiry_report_json`: the same rows as one JSON value.
- API: `/v1/finance/open-items` and `/v1/finance/product-sales` call the SQL functions; the item costs, stock forecast and expiry
  routes call the JSON forms (`lib/rpc.ts` `callRpcRows`). Each falls back to the old code while sql/114 is not applied.
- Web: the forecast says when only the top 500 are listed; Arabic for the new messages.
- Tests: new `sql/tests/111`; `sql/tests/003` (a task made due in an hour, then moved back to test overdue reminders), `045` and `057`
  (test phones "phone" and "0123" replaced by real-shaped numbers); API test for the fallback.

**Database / System Result.** Nothing applied. Rolled-back dry run on live (erp-live / ggoerp), 25 Nov: 26 rules, 7 date checks, the
task check and 11 indexes added; **1 existing row breaks a new rule** (a customer phone; it stays until that customer is next
changed); 0 posting dates after tomorrow; users may call `fin_open_items`, anonymous may not. Tests 111, 092, 003, 045 and 057 pass
on live inside rolled-back transactions.

**Safety Status.** SQL tests (PGlite) 109 passed, 0 failed; `tsc` 0 errors; tests shared 116, api 834, web 236; `biome ci` 0 errors.
Not checked in a browser. After "yes 114": apply, the same tests on live; Ben: fix the one customer phone (Customers → that customer).

## 2026-11-25 — Ben's live test of the audit fixes: phone rule by country; long names in the form and the sample build (no migration)

**Objective.** Ben's live test of PR #126 (via erp-master): item 25, "+2015556487744" (+20 and 11 digits) saved as a phone; item 26, a
customer with a pasted paragraph as its name saved.

**Actions Completed.**
- Item 26, cause: on live nothing longer than 40 characters is stored as a customer or supplier name (read-only check, 25 Nov), and both
  the API (`partyBasics`, 200) and the database (`check length between 1 and 200`, sql/019, sql/017) refuse longer names. The sample
  build (`apps/web/src/lib/demoTrade.ts`) checked only that the name is not empty, and the form had no length limit, so a long name
  "saved" there. Fixed: the form's inputs stop at 200 / 120 / 80 characters (name, contact, city); the sample build refuses the same as
  the API. A name of 200 characters or fewer that looks like a paragraph is still a valid name.
- Item 25: one shared rule, `packages/shared/src/phone.ts` `checkPhone`: spaces, dashes, dots, brackets and Arabic digits are fine;
  +20 / 0020 / a leading 0 must be an Egyptian mobile (1 + 0/1/2/5 + 8 digits) or landline (2 + 8, 3 + 7, or another area code + 7
  digits); other countries + (or 00) and the country code, 8 to 15 digits. Used by the API (`lib/body.ts` `phoneOrNull`, customers
  and suppliers), the form (checked before sending) and the sample build. Arabic for the message. A customer saved before with a
  phone that does not fit must have its phone corrected the next time it is changed.
- Tests: `packages/shared/src/phone.test.ts`; `apps/api/test/input_checks.test.ts` updated.

**Database / System Result.** None. The database checks (phone, lengths) come with sql/114.

**Safety Status.** `tsc` 0 errors (shared, api, web); tests: shared 116, api 832, web 236; biome 0 errors. Not checked in a browser.

## 2026-11-25 — sql/113 applied to live (notes on records)

**Objective.** Ben's "yes 113" (via erp-master), after the rolled-back dry run in the entry "Notes on records" below. Ben confirmed
that viewers read notes but do not add them.

**Actions Completed.** Applied `sql/113_core_notes.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran tests
110 and 092 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Before: no `core_notes`. After: `core_notes` with RLS; users add through `core_add_note`; anonymous
neither reads nor adds; direct inserts refused (test 110). Tests 110 and 092 pass on live.

**Safety Status.** The Notes panel and `/v1/core/notes` reach live when Ben merges and CI deploys (until then the old app shows no
panel). Browser check after the deploy: as a member, add a note on a sales invoice; another member sees it; an admin deletes it.

## 2026-11-25 — sql/112 applied to live (scheduled reports and fixes)

**Objective.** Ben's "yes 112" (via erp-master), after the rolled-back dry run in the entry "Reports step 6" below.

**Actions Completed.** Applied `sql/112_rpt_schedules.sql` to live (erp-live / ggoerp) with `supabase db query --linked -f`. Ran tests
109, 092, 108, 009 and 024 on live (each rolls back). `sql/README.md` row marked applied.

**Database / System Result.** Before: no `rpt_schedules`; 2 report-alert messages and 2 notifications with target
`alert:report_value`. Verification after: `rpt_schedules` with RLS; users may save schedules but not insert rows or run the job;
anonymous cannot list; the service role runs `rpt_run_schedules`; 0 report-alert targets left (the 2 now target the report). Tests
109, 092, 108, 009 and 024 pass on live.

**Safety Status.** The API and web parts (schedule routes, `/reports/schedules`, the job call in `jobs/outbox.ts`) reach live when Ben
merges and CI deploys; until then the old API does not call `rpt_run_schedules`, so no schedule is sent. Ben's browser check after
the deploy: Reports & Insights → Scheduled reports → add a daily schedule at the next hour to yourself; the message comes into the
bell within about 5 minutes after that hour and opens the report. Open, separate slice (Ben chose option a, 25 Nov): "which state is
needed" in state errors, in the database, one flow at a time, starting with stock requests, transfers, counts, orders and invoices.

## 2026-11-25 — Notes on records (sql/113, test 110; NOT applied)

**Objective.** Ben's decisions of 25 Nov (via erp-master): short notes on records, one shared table, soft delete, audited; a Notes panel
beside Attachments.

**Actions Completed.**
- `sql/113_core_notes.sql`: `core_notes` (RLS, select only); `core_add_note`, `core_delete_note` (audited with the text). Who reads a
  note copies the record table's own read rule (checked 25 Nov): expenses, payments, manual journals owners and admins; the rest every
  member. Viewers read but do not add (viewers change nothing in the app). The writer deletes their own; owners and admins any.
- Shared: `packages/shared/src/notes.ts` (14 record types), keys `core.notes.read` and `core.notes.add` (member grant).
- API: `GET/POST /v1/core/notes`, `DELETE /v1/core/notes/:id` (`apps/api/src/modules/core/noteRoutes.ts`); 503 `not_set_up` before 113.
- Web: `components/Notes.tsx` (hidden before 113 and in the sample build); shown beside Attachments on sales and purchase orders,
  sales invoices, purchase bills, items (Files tab), customers, suppliers, expenses, and on payments, stock requests, transfers,
  counts, tasks and manual journals. Arabic.
- Test: `sql/tests/110_core_notes.sql`; API tests in `apps/api/test/reports.test.ts`.

**Database / System Result.** Nothing applied. Rolled-back dry run on live, 25 Nov: RLS on, users select but cannot insert, users may
add through the function, anonymous cannot; nothing left after the rollback. Tests 110 and 092 pass on live inside rolled-back
transactions.

**Safety Status.** SQL tests (PGlite) 108 passed, 0 failed; `tsc` 0 errors (api, web); tests api 832, web 236; `biome ci` 0 errors. Not
checked in a browser. After "yes 113": apply, tests 110 and 092 on live; Ben adds and deletes a note on an invoice as a member.

## 2026-11-25 — Reports step 6: scheduled reports, plus small audit fixes (sql/112, test 109; NOT applied)

**Objective.** Step 6 of the Reports & Insights plan (sections 3.3 and 7.6): send a saved company report on a schedule. With it, the
small fixes the 25 Nov audits put into 112: report-alert links for members, the duplicate "Low stock" message, the item name in stock
shortage errors, a credit note's way back to its invoice, whole-unit forecast numbers, and the home card "Top products" not matching
the ready-made report. Also the PR #126 lint fix.

**Actions Completed.**
- Lint (PR #126): `apps/api/test/input_checks.test.ts` formatted (LF lines inside a CRLF file, one long line); `biome ci` 0 errors.
- `sql/112_rpt_schedules.sql`: `rpt_schedules` and `rpt_schedule_recipients` (RLS: owners and admins read; select only; writes through
  `rpt_save_schedule`, `rpt_set_schedule_enabled`, `rpt_delete_schedule`, each audited); `rpt_schedule_list`; `rpt_run_schedules`
  (service role): runs each due report with the maker's role, one outbox message per recipient who may see the data (name, period,
  totals, first 5 rows; target `report:<id>`, so the bell opens it), audited; a deleted report or a maker who left switches the
  schedule off (audited); a failure is audited and retried at the next send time. Next send time in the company's time zone.
- Same migration, copies of the latest functions with one change each: `rpt__alert_run` (sql/111: report alerts target the report;
  old messages and notifications moved over), `msg_run_chasing` (sql/013: its own low stock message removed, `low_stock` stays 0),
  `inv_submit_request` (sql/006) and `inv_submit_transfer` (sql/034): shortage detail "<code> <name>: x available, y requested",
  `sal__doc_print_data` (sql/103): `invoiceId` on notes, `insights_home` (sql/094): top products from today − 89 days, company time.
- Why the top products differed: on 24 Nov the home card counted from 26 Aug (91 days, server date) and the report from 27 Aug; one
  invoice of 26 Aug (EGP 81,259.20 of sunscreen) was the whole gap (712,192 against 630,933). Read-only queries on live, 25 Nov.
- API: `GET/POST /v1/reports/schedules`, `PATCH/DELETE /v1/reports/schedules/:id` (`reports.schedules.manage`, new key, owners and
  admins); `jobs/outbox.ts` calls `rpt_run_schedules` after the alerts (a missing function is ignored); `lib/rpc.ts` names the item in
  the shortage sentence; `/v1/finance/product-sales` counts 90 days with today (was 91).
- Web: `/reports/schedules` (list, add, pause, resume, delete; "Send on a schedule" in the report's More menu); the bell opens
  `report` targets; the note print page goes back to its invoice; the forecast shows whole numbers for whole-unit items; Arabic.
- Tests: new `sql/tests/109_rpt_schedules.sql`; `sql/tests/009` (the chasing job sends no low stock message) and `sql/tests/108` (report
  alerts found by their rule key, target the report) changed with the behaviour; API tests for the routes and the shortage sentence.
- Not done (proposed to erp-master as its own slice): "which state is needed" in INVALID_STATE / APPROVAL_REQUIRED errors. It is raised
  at about 200 places in some 30 posting functions; copying them into a reports migration was judged too risky.

**Database / System Result.** Nothing applied. Rolled-back dry run of sql/112 on live (erp-live / ggoerp), 25 Nov: tables with RLS,
users may save but not run the job or insert, anonymous cannot list, the 2 old report-alert messages and notifications move to the
report, the job runs with no schedules, the chasing job reports `low_stock` 0; after the rollback nothing is left. Tests 109 and 092
also pass on live inside rolled-back transactions.

**Safety Status.** SQL tests (PGlite): 107 passed, 0 failed; 112 reruns cleanly. `tsc` 0 errors (shared, api, web); tests: api 820+,
web 236, shared 109; `biome ci` 0 errors. Not checked: a real scheduled send through WhatsApp/email delivery and the new screen in a
browser. After Ben's "yes 112": apply, run tests 109 and 092 on live, then Ben checks `/reports/schedules` (add a daily schedule at the
next hour, wait for the message in the bell).

## 2026-11-25 — Audit answers: server search on invoices, bills, expenses, payments; Save blocked on a bad date (no migration)

**Objective.** Ben's answers to the input and speed audit (via erp-master): move invoices, bills, expenses and payments to the shared
paged list with server search now; block Save while a date box shows a bad date; refuse future posting dates on screen now (server
rule and notes on records come with sql/112).

**Actions Completed.**
- API (`apps/api/src/lib/search.ts`): `?q=` on `GET /v1/sales/invoices` (number or customer name), `GET /v1/purchasing/supplier-invoices`
  (the supplier's number or supplier name; now paged with `?offset=`, it stopped at 250), `GET /v1/finance/expenses` (number, note,
  supplier or category name) and `GET /v1/finance/payments` (number or note). "Contains", case ignored, through PostgREST with the
  caller's own sign-in; the text is limited to 60 characters and stripped of filter characters. The invoice and bill line reads are
  paged past the 1000-row cut-off. A stable order (`id`) under every paged list.
- Web: `ListView` takes `onServerSearch` (the box sends its text 0.4 s after typing stops; an empty result says "No rows match"). Sales
  invoices, purchase bills, expenses and payments use `ListView` + `usePaged` (search, sort, CSV, Load more). The expenses total says
  it covers the rows shown.
- Dates: `DateInput` reports a bad or out-of-range date through `onBad`; `lib/dateGuard.ts` `useDateGuard()`; Save is disabled while
  any date box of the form is bad in 15 forms (sales invoice, bill, expense, payment, manual journal and reversal, accounting set-up,
  lock date, VAT registration, VAT payment, onboarding VAT, batch receipt, promised date, scanned bill, price list, statement close,
  treasury transfer). Posting dates already stop at today on screen, and a typed later date now blocks Save.
- Arabic for the new text. Test: `apps/api/test/input_checks.test.ts` (search).

**Database / System Result.** None. Into sql/112 with step 6: notes on records (shared table, soft delete, audited; writer or owners
and admins delete), server rule on future posting dates.

**Safety Status.** `tsc` 0 errors (api, web); tests: api 819, web 236; smoke and print browser tests 10 passed; biome 0 errors. Server
search not checked against a real database (PostgREST `or()` with `ilike` and `in`; check on live: search an invoice by customer).

## 2026-11-25 — Input, dates, search, notes and speed audit: server-side checks, 1000-row cut-off, timeouts (no migration)

**Objective.** Ben forwarded a tester's notes on another product (month 14 and 6-digit years accepted, 40-digit phones, any text as
email, lists on "Loading…" for a minute, "canceling statement due to statement timeout"). Check the ERP for the same kinds of problem;
fix the small ones, list the rest. Table and questions: `.temp/2026-11-25-input-speed-audit.md`.

**Actions Completed.**
- API checks (`apps/api/src/lib/body.ts`): `isIsoDay`/`ISO_DAY` (a real calendar day, years 1900-2100) replaces the shape-only date
  check in every module and the inline ones in sales and purchasing; `phoneOrNull` (7-15 digits, spaces, dashes, brackets, +, Arabic
  digits); `textUpTo` (too long is refused, never cut); `partyBasics` (customer/supplier name 200, contact 120, city 80, phone);
  `MAX_MINOR` (10 billion in a two-decimal currency) and `isGoodQty` (above 0, at most 3 decimals, at most 1 billion).
- Sales and purchase orders: a bad line refuses the order and names the line (bad lines were dropped silently). Payments and expenses:
  amounts capped; notes at most 500. Treasury notes and journal memos/comments: too long is refused (was cut at 500). Tasks: title 200,
  description 4000. Supplier invoice number 60. Invite email at most 254. E-invoicing: registration number 9 digits, activity code
  4 digits; customer tax ID by type (business 9 digits, person 14-digit national ID, foreign 30), address parts at most 100.
- Database errors (`lib/rpc.ts` `plainDbError`, used in `index.ts` onError): statement timeout, deadlock and busy server (503),
  permission (403), duplicate and still-linked (409), check/length/date/number/format (400) get plain messages; the raw text is only
  logged (they all showed "Something went wrong on our side").
- 1000-row cut-off (`lib/paging.ts` `fetchAllPages`/`readAllPages`): items, stock on hand, customers, suppliers and item units are
  read page by page (PostgREST stopped each read at 1000 rows without saying so).
- Web (`lib/api.ts`): a 30-second limit with "The server is taking too long. Try again in a moment"; a non-JSON 5xx says the server
  is busy; the API's line and length messages translate in both parts. `Loading` has "Try again" and 11 pages now pass their error
  (a failed load showed the skeleton forever). `ListView`: "No rows match "…"" with Clear search, and "No match in the newest N
  rows. Load more…" when older rows are not loaded; load-more errors shown. `DateInput`: a visible message for a bad or out-of-range
  date; `readDay` removes right-to-left marks and refuses years outside 1900-2100. Posting dates (sales invoice, purchase bill,
  expense, payment, manual journal and reversal, treasury transfer) cannot be picked after today. New item: cost and opening
  quantity read like other amounts (a bad value blocks saving; "1,500" saved the item without a cost). Task due time: not in the past,
  sent with its time zone (it was read as UTC).
- Arabic for every new text (`i18nErrors.ts`, `i18nScreens.ts`). Tests: `apps/api/test/input_checks.test.ts` (7), `lib/dates.test.ts`.

**Database / System Result.** None. For sql/112 (with step 6): the same checks in the database, server checks on future posting
dates and past due dates, lock date on non-posting documents, list indexes, money and forecast reports summed in SQL, a time limit on
the report builder and forecast, set-returning functions as JSON (listed in the audit file).

**Safety Status.** `tsc` 0 errors (api, web); tests: api 818 (7 new), web 236; biome 0 errors. Not checked in a browser on real data.
Not done (listed): server search and column filters, notes on records, invoices/bills/expenses/payments as paged lists, a body-size
limit per route.

## 2026-11-25 — Reports: the report title above the chart shows only in print and PDF (no migration)

**Objective.** Ben's answer on the tidy-up: the title above the chart repeats the page title on screen; keep it in print and PDF.

**Actions Completed.** `styles.css`: `.report-sheet .report-title` hidden on screen, shown in print and while the PDF is drawn (`Builder.tsx` adds `.capturing` to the sheet during `sheetToPdf`). The chart type stays inside Options (Ben).

**Database / System Result.** None.

**Safety Status.** `tsc` 0 errors; web tests passed. Not checked on live.

## 2026-11-25 — Reports tidy-up (old UI) and document file names (no migration)

**Objective.** Ben: "ui very bad and everything feels like you made a canvas and spit all options on it, please fix before i test";
"the name of the printed pdf is stupid".

**Actions Completed.**
- Library (`modules/reports/Library.tsx`): a calm list by area (name and one line, small "Ready-made" label), no tiles or icons; "New
  report" a real button beside the title (the old link-button showed as a dark bar without text).
- Builder, saved and ready-made reports (`Builder.tsx`): title with Save and a "More" menu (Excel, PDF, Print, Alert me when, Delete;
  new `components/MoreMenu.tsx`); one sentence "From [data] show [what] by [split] for [period]"; one "Options" control (count, and a
  one-line summary when closed) holding filters, also show, split again, order and rows, chart type. Delete confirms in a line.
- Sales forecast (`SalesForecast.tsx`): title with More (Excel, Print); "Forecast sales by [..] for [..]".
- Sample-data build: a made-up sales forecast (`lib/demoReports.ts`, query passed through in `lib/demo.ts`), so the page can be seen.
- File names (`sales/print/docFileName.ts`, tests): "INV-2026-00001 - <customer>.pdf"; "Credit note …" / "إشعار دائن …" and "Debit
  note …" / "إشعار مدين …" by document language; "Draft - <customer>"; Windows-safe (no <>:"/\|?*, control characters, trailing dot
  or space, reserved names; Arabic kept). The print page's title is the same name (the browser's "Save as PDF" uses it); the public
  invoice page too. Report exports use the same safe name.
- Arabic for every new text (`i18nReports.ts`).

**Database / System Result.** None.

**Safety Status.** `tsc` 0 errors; web tests 235 passed (4 new); print and smoke browser tests 10 passed; biome 0 errors. Before/after
pictures (sample build, English and Arabic, desktop and phone): `.temp/reports-declutter/`. PDF download checked in the sample build:
"INV-2026-00001 - شركة النيل للتوزيع.pdf". Not checked on live.

## 2026-11-25 — Printed documents: the logo sits above the company name (no migration)

**Objective.** Ben (screenshot, 25 Nov): a wide logo beside the company name squeezed the name and address into a strip one or two
words wide.

**Actions Completed.** `apps/web/src/modules/sales/print/print.css`: `.print-company` stacks the logo above the name and address
(column, 2.5 mm gap); `.print-logo` is at most 20 mm high and 70 mm wide, keeping its shape. Same change another chat had made by
mistake, uncommitted, in the main checkout (Ben discards that copy).

**Database / System Result.** None.

**Safety Status.** Checked with a temporary picture test (not kept): Simple, Detailed and ETA, English and Arabic, plus ETA in both
languages, each with a wide (600×120) and a square logo: the name and address keep the full column, the header fits, every sheet stays
one A4 page (pictures `.temp/print-logo/`). The 8 kept print pictures pass unchanged (the sample data has no logo).

## 2026-11-25 — New UI: report builder in versions; dead-end rules on the report screens (track-c, feat/bellvox-look; no SQL)

**Objective.** Ben's order via erp-master: the Reports & Insights screens in versions (library, builder, forecast), with the new "Dead
ends" rules from the new-UI plan section 2.4. Reports are Ben's pick, not Grant's.

**Actions Completed.**
- Report builder in three versions, Design Lab key `rbuild` (`reports/BuilderNew.tsx`). All start from Ben's pick A, the one sentence
  "Show [what] by [split] for [period]": A sentence and command bar (Dynamics); B sentence with an always-open Refine pane; C answer
  first (the sentence is the title, totals in large figures, actions in a footer). Saved and ready-made reports open in it too.
- Logic in `reports/useReportBuilder.ts`, same API and rules as the old page. The old `Builder.tsx` only gained `export` on its helpers;
  it keeps its own copy of the logic until a version is picked (to avoid clashes with the reports chat), then both use the hook.
- Dead ends: "← Report library" is a `BackLink` (returns where you came from) on the builder and the forecast; an empty result says why
  and offers "Remove them" (filters) or "Look at the last 12 months"; "Alert me when" says what it needs instead of hiding; a name
  already used opens the name box with a plain message; the library says why it is empty, offers "Clear the search" and explains
  "My reports"; an empty forecast links to Sales invoices (with the permission). Errors with a fix page show the shell's next-step bar.
- Arabic for every new text (`lib/i18nReportsUi.ts`); `BuilderNew.tsx` added to the translation coverage test.
- Sample build: the saved "Sales by customer" report has a bar chart, so the builder shows one.

**Database / System Result.** None.

**Safety Status.** tsc 0 errors (web); vitest web 238 pass; biome: warnings only (index keys, as in the old builder; two role
suggestions). Sample build, headless: builder, library and forecast, versions A-C, English and Arabic, 1360/390/360 px: nothing wider
than the screen, no page errors. Screenshots in `.temp/track-c-shots/reports-25nov/` (outside the repo). Not checked: the duplicate-name
path (the sample build does not refuse duplicates). Not pushed.

## 2026-11-25 — Main (PR #123, dead ends) merged into the new UI again (track-c, feat/bellvox-look; no SQL)

**Objective.** erp-master's order for Ben: merge main again before the Reports versions.

**Actions Completed.** Only this file clashed (both entries kept). The new shell (`ShellNew.tsx`) gets the same two lines as the old
one: the bell's `canOpen` (a page the person cannot open goes to messages) and `NextStepBar` (an error offers the page that fixes it).

**Database / System Result.** None.

**Safety Status.** tsc 0 errors (shared, api, web); vitest shared 109, api 811 (`boundaries.test.ts` failed once in the full run under
load and passed alone), web 238. Not pushed.

## 2026-11-25 — Main merged into the new UI (track-c, feat/bellvox-look; no SQL)

**Objective.** Ben: merge main (PRs #121 and #122: report builder as one sentence, shortcuts, phone width, print and QR code, bell on
the phone, deep links after sign-in) into `feat/bellvox-look`, by the plan in the track-c hand-over.

**Actions Completed.**
- Conflicts in `App.tsx`, `lib/demo.ts`, `lib/demoReports.ts`, `modules/registry.tsx` and this file. Both sides kept.
- `App.tsx`: main's return-path imports and the new UI's lazy screens. The return path works for both UIs (it is in `App`).
- `demoReports.ts`: main's file (two sources, the in-memory run, saved reports you can add and change) is the base. The new UI adds, only
  when it is on: two saved reports with real definitions on those sources, and the sample sales forecast. Our old seven column-less
  sources are gone, so the new UI's library shows the same ready-made reports as main's sample build.
- `demo.ts`: main's reports call (now also passes the query) and the new UI's accounting sample books. `reports` is on for both UIs.
- `registry.tsx`: main's `/sales/orders` list route (with the new list screen too) and main's report routes (builder in the sample
  build); the forecast route is in the sample build only when the new UI is on.
- `VatSummary.tsx` merged by itself; the exports the new UI uses are still there. No Arabic text is in two tables.

**Database / System Result.** None.

**Safety Status.** tsc 0 errors (shared, api, web); vitest shared 109, api 808, web 230 pass; biome: 4 warnings in `App.tsx`, the same
lines as on main. Sample build (port 5180): 16 pages × 360 and 390 px × English and Arabic, none wider than the screen, no page errors;
report library, forecast, builder, sales orders and trial balance checked to show data. Not pushed (Ben pushes).

## 2026-11-24 — New UI: report library and sales forecast in versions (track-c, feat/bellvox-look; no SQL)

**Objective.** Ben (24 Nov): start the next new-UI pages. The Reports & Insights screens were only old screens inside the new frame;
the library is the way into every report (today a grid of tiles, which Ben does not want).

**Actions Completed.**
- Shared logic first, old pages keep their markup: `useReportLibrary` (reports/Library.tsx), `useSalesForecast` (reports/SalesForecast.tsx).
- `reports/LibraryNew.tsx` (A Dynamics explorer: areas with counts, report rows, side panel; B one searchable list; C every area in
  columns) and `reports/ForecastNew.tsx` (A report with a figures strip; B read first; C chart first, last 30 days against the forecast).
  Design Lab keys `rlib`, `rfc`; styles `reports/reports-new.css`; Arabic `lib/i18nReportsUi.ts` (20 texts) in the new-UI translation test.
- New UI demo only: `lib/demoReports.ts` (two saved reports, report sources so the ready-made reports show, a sales forecast); reports
  switched on and the forecast and builder addresses listed in the new UI demo. Old UI and its demo unchanged.
- Team page: two questions in "Screen 7 · Reports & Insights" (Report library, Sales forecast) with screenshots in English and Arabic.

**Database / System Result.** None.

**Safety Status.** tsc 0 errors; vitest 109 + 808 + 219 pass; biome 0 errors on the changed files. Not deployed; never on main.

## 2026-11-24 — Grant's accounting screens in versions: journal entry, trial balance, VAT month (track-c, feat/bellvox-look; no SQL)

**Objective.** erp-master (Ben's answer, 24 Nov): no scanning screens yet; mark every accounting screen "Needs Grant's sign-off" on the
team page; make 2 or 3 versions of journal entry, trial balance and VAT month for Grant; then stop until Ben or Grant pick.

**Actions Completed.**
- Shared logic first (old pages keep their markup): `useJournalEditor` and `useTrialBalance` (accounting/Ledger.tsx), `useVatSummary`
  (finance/VatSummary.tsx), `useVatMonth` (finance/VatReturnPanel.tsx).
- New screens, new UI only (`newComponent`): `accounting/JournalFormNew.tsx` (A Dynamics journal with live totals, problems bar and
  "Preview posting"; B two sides with a balance bar; C one sentence "from → to", split into the grid), `accounting/TrialBalanceNew.tsx`
  (A period presets, figures strip, folding class groups; B read first; C debit/credit-balance tree), `finance/VatMonthNew.tsx` (A month
  with Open → Closed → Paid; B numbered boxes like the return; C twelve months). Design Lab keys `journal`, `tb`, `vatmonth`.
  Styles `accounting/acc.css` (hairlines; amounts keep their own direction inside Arabic, so a minus never jumps to the end).
- Arabic: `lib/i18nAccountingUi.ts` (72 texts) and its test (Arabic, placeholders, no duplicate of another table, every text on the
  three screens covered). `AR` in i18n.tsx is now exported for that test.
- Sample books for the new UI's demo only (`lib/demoAccounting.ts`: a small Egyptian-style chart, a year of entries, VAT months closed
  and paid, manual journals); `demo.ts` and `registry.tsx` show accounting and the VAT page in the demo only when the new UI is on. The
  old UI and its demo are unchanged.
- Merged origin/main (PR #117, Reports): the new menu's "Money" translation was dropped for the one Reports owns.
- Team page (outside the repo): group "Screen 8 · Accounting (Grant signs off)" with the three questions, screenshots (English and
  Arabic), a "Needs Grant's sign-off" mark, a "What Dynamics does" line each, and the sign-off state in Team results.

**Database / System Result.** None. No SQL, no API change.

**Safety Status.** tsc 0 errors (shared, api, web); vitest 87 + 793 + 210 pass; biome 0 errors on the changed files. Screens checked in
the demo dev server (headless) in English and Arabic. Not deployed; never on main.

## 2026-11-24 — Dynamics 365 research round 2; main merged into the new UI (track-c, branch feat/bellvox-look; no SQL)

**Objective.** Ben (24 Nov): study the full Dynamics 365 (Finance and Supply Chain, not Business Central) beyond the guided tours,
and show Grant what we learned. Keep `feat/bellvox-look` up to date with main.

**Actions Completed.**
- Microsoft's public docs repo (`MicrosoftDocs/dynamics-365-unified-operations-public`, CC BY 4.0) downloaded, text only, to
  `.temp/d365-docs` (5,151 pages; local, not in git). Five readers, one topic each; behaviour only, in our own words, a source page
  for every claim: `documentation/research/dynamics-365-scm/DOCS_ROUND_2.md` (summary, which screen version the docs support, ideas
  worth taking, where we are ahead) and `docs-round-2/1..5-*.md`. Pointers in `UX_WORKFLOWS.md` and `documentation/research/README.md`.
- Merged origin/main twice (PR #109, then #110 to #115). `trade/common.tsx`: `useOrderForm` now returns the barcode scan state and
  `addScanned`; the new-UI order form (versions A, B, C) gets the same "Scan a barcode" button (both UIs rule).
- The team decision page (outside the repo) gained a "What we learned from Dynamics" page, a "What Dynamics does / Closest" line per
  question, comments (replies, tone, version, a pin on a screenshot) and notifications (bell, unread marks, optional pop-ups).

**Database / System Result.** None. No SQL, no API change in the ERP.

**Safety Status.** tsc 0 errors (shared, api, web); vitest 87 + 793 + 199 pass; biome 0 errors on the changed files. Checks were run
with the installed tools directly, because `node_modules/.bin` in the main checkout is empty after an `npm install` that reported
"up to date" (`npm rebuild` in the main checkout should restore `npm run typecheck` and `npm test`). Not deployed.

## 2026-11-25 — Settings → E-invoicing: the company's ETA tax registration and branch address (no migration)

**Objective.** Found in the dead-ends audit: no screen set the company's tax registration number, legal name and ETA activity code,
though the API existed and the ETA print layout asks for them. Ben's yes (via erp-master): build a small settings page in the old UI.

**Actions Completed.**
- New `apps/web/src/modules/core/settings/EInvoicingSettings.tsx`, Settings → E-invoicing (after "Invoices and documents";
  permission `einvoicing.settings.read`, changes only with `einvoicing.settings.manage`; real app only): tax registration number,
  legal name, ETA activity code and mode (test / live; the server refuses live until credentials and a signer exist) through the
  existing `PUT /v1/einvoicing/profile`; the branch address that prints on ETA invoices through the existing
  `POST/PUT /v1/einvoicing/branches`; readiness counts (items without ETA codes, customers without a tax identity) with links. With
  the E-invoicing app off, the page says so and links to Settings → Apps.
- Correction: the ETA print layout's "branch address" reads the ETA branch (tax_branches), not the company branch on Settings →
  Branches; the "Fix it" link from this morning pointed there. Company tax number, activity code and branch address now link to the
  new page through `lib/nextStep.ts` (`eta_company_missing`).
- Arabic for every new text (`i18nScreens.ts`, page label in `i18nNav.ts`).

**Database / System Result.** None (existing API and tables).

**Safety Status.** `tsc` 0 errors; web tests 231 passed; biome 0 errors. Not checked in a browser (the sample build has no e-invoicing
API); check on live: Settings → E-invoicing, save, then print an invoice with the ETA layout.

## 2026-11-25 — Dead ends, Ben's answers: next-step helper for every error, filled-in transfer, the 19 open findings (no migration)

**Objective.** Ben answered the audit's 4 questions (via erp-master): build one next-step helper for every error; "which state is
needed" goes into sql/112 with step 6; fill in the transfer from a sales order shortage; do the 19 open findings now.

**Actions Completed.**
- Next-step helper (commit d6ed392): `lib/nextStep.ts` maps error codes to what unblocks them (period locked, app off, account role,
  receipt costs, cash box, not enough stock, batches, storage, VAT rate, not delivered, not received, own approval, count). `lib/api.ts`
  adds the sentence to every error message; `components/NextStepBar.tsx` (in the Shell) offers the page that fixes it, only when the
  person can open it, and closes on the next page. Test: every step has Arabic and a link is an app page.
- Transfer (d6ed392): "Move from <warehouse>" opens the new transfer with item, quantity, from and to filled in (`lib/orderLink.ts`
  `transferLink`, tests); with one warehouse the form says a second one is needed (link to Stock on hand).
- The 19 findings (this commit; table `.temp/2026-11-25-dead-ends-audit.md`, all ticked): tour and Guide links only to pages the person
  can open; Getting started steps link only to open pages; home summary needs Finance on and cards link only into apps that are on;
  "Pending approvals" opens the requests waiting for approval; filtered request and transfer lists say what the filter found; approved
  request shows "waiting for the warehouse"; sales order says who does the next step; payments box and credit-note list show their
  error instead of "Loading…"; credit note asks for the return warehouse; purchase bill lines start at what is left to bill and the
  button says what is missing; "Paid now" with no cash box points to Treasury; new orders say when there are no customers, suppliers,
  items or warehouse; Receive goods with no warehouse no longer says "no permission"; ETA print checklist links each missing field
  to its page; credit-note print Back returns where you came from; server details no longer show raw ids or role keys, and bank
  statement refusals have their own messages (`apps/api/src/lib/rpc.ts`, 3 tests).
- Arabic for every new text (`i18nScreens.ts`, `i18nErrors.ts`).

**Database / System Result.** None. Into sql/112 with step 6: state errors that say which state is needed, the credit note's invoice
id in its print data, the item name in stock shortage errors.

**Safety Status.** `tsc` 0 errors (api, web); tests: api 811, web 231 passed; biome 0 errors. Not checked in a browser on real data.
Found: no screen sets the company tax number and ETA activity code (API `PUT /v1/einvoicing/profile` exists): question for Ben.

## 2026-11-25 — Dead-ends audit of the old UI: 10 small fixes (no migration)

**Objective.** erp-master (Ben's request): look across the old UI for Back links to dead pages, empty pickers with no reason, and blocked
actions that do not point to the step that unblocks them; fix the small, clear ones, list the rest. Table:
`.temp/2026-11-25-dead-ends-audit.md` (32 findings, 13 fixed with the entry below, 19 open, 4 questions for Ben).

**Actions Completed.**
- Purchase invoices (`purchasing/SupplierInvoices.tsx`): with no received goods to bill, the form says so and links to Purchase orders;
  the page takes `?order=` like sales. Received purchase order (`PurchasingDemo.tsx`): "Record the supplier's invoice".
- Payments (`finance/Finance.tsx`): an empty "For" list says which documents show there; an empty "Paid into / from" says there is
  no active cash box or bank account for that method and currency, with a link to Treasury.
- Back: journal entry, ledger account, statement lines, treasury account use `BackLink`; a sales order, purchase order, stock request
  or transfer that fails to load now has a way back.
- Sales order: once its stock request is approved, it no longer says "needs a manager to approve it".
- Bell (`NotificationBell.tsx`, `Shell.tsx`): a link to a page the person cannot open goes to Messages instead of "Page not found".
- Errors (`lib/api.ts` `withNextStep`): "locked period" adds who moves the lock date and where; "app not enabled" adds Settings → Apps.
- Arabic for every new text (`i18nScreens.ts`).

**Database / System Result.** None.

**Safety Status.** `tsc` 0 errors; web tests 227 passed; biome 0 errors. Not checked in a browser on real data.

## 2026-11-25 — Dead ends found by Ben: empty invoice picker, Back from a sales order, not enough stock (no migration)

**Objective.** Ben, testing invoices on live: "choose an order doesn't show anything", "going back from a sales order takes me to a dead
page", "when there isn't enough stock suggest the step that gets us stock".

**Actions Completed.**
- Empty picker (`sales/CustomerInvoices.tsx`): cause confirmed, not a bug in the data: the picker lists only delivered orders with
  something left to invoice (an order is delivered when its stock request is issued, `packages/shared/src/billing.ts`); Ben had none,
  as his orders could not be delivered for lack of stock. With none, the form now says so in plain words and links to the orders
  waiting for delivery (with their number), or to a new sales order.
- Back (`lib/router.tsx` `BackLink`, 23 back links on detail pages: sales and purchase orders, invoices, bills, payments, expenses,
  stock requests, transfers, counts, items, tasks, bank statements): "← Back" returns to the page the person came from in this tab
  (an invoice, the bell, a report), like the browser's back button. Opened from outside (QR code, email or WhatsApp link, reload),
  it opens the list and names it ("← Sales orders"). The router counts in-app pages in the browser history (`erpDepth`). The dead
  page itself: "← Sales orders" pointed to /sales/orders, which the real app lacked; fixed 24 Nov (PR #121, on live since 21:43 UTC).
  `navigate()` no longer ignores a link to the same page with a different query.
- Not enough stock (`sales/StockShortage.tsx`, `sales/shortage.ts`): an order that has not asked the warehouse yet shows, per item
  short in its warehouse, needed / available / short, with "Create purchase order" for the missing quantity (filled in, as the low
  stock pop-up does; only with `purchasing.orders.create` and Purchasing on) and "Move from <warehouse> (n available)" when another
  warehouse has it (only with `inventory.transfers.create`; the transfer form is not filled in). Without either right: "Ask a manager".
  (Stock is reserved when the request is made, so a shortage made "Request stock from warehouse" fail; it now shows before.)
- Arabic for every new text (`i18nScreens.ts`). Tests: `StockShortage.test.ts` (shortage arithmetic, history depth).

**Database / System Result.** None.

**Safety Status.** `tsc` 0 errors; web tests 227 passed. Not checked in a browser on real data (the sample build has no stock check).

## 2026-11-24 — Phone: bell panel fixed; deep links survive sign-in (no migration)

**Objective.** Ben's phone test on live (iPhone, Safari, dark mode): (1) a link into the app (the invoice QR code, bell, WhatsApp or
email) must open that page after signing in; (2) the bell panel ran off the left edge and its rows were drawn over each other.

**Actions Completed.**
- Bell (`apps/web/src/styles.css`): each row keeps its full height (`flex: none`; Safari shrank the buttons in the scrolling list below
  their text, so the text of one row was drawn over the next) and long words wrap. On a phone (720 px or less) the panel is fixed under
  the top bar, 8 px from each screen edge, above the account button (it was at least 340 px wide and pinned to the bell).
- Deep links (`apps/web/src/lib/returnTo.ts`, `App.tsx`): code check: signed out, the sign-in screen shows at the same address, so a
  password sign-in already returned to the page. Google sign-in and the emailed links come back to the home address and lost it. Now
  the page asked for (path and query) is kept for an hour while signed out and opened after sign-in when the app came back to home.
  Only a page of this app is accepted (no "//host", no other site). `returnTo.test.ts`: 5 tests.
- Seen in Ben's picture: "Low stock: R-FR2" three times (the old sql/013 message and the alert engine); stopping the old one is Ben's
  answer 5, in migration 112 with step 6.

**Database / System Result.** None.

**Safety Status.** `tsc` 0 errors; web tests 223 passed. The bell panel was checked in the sample-data build at 360 and 390 px, English
and Arabic, light and dark, with rows like Ben's (the sample build has no bell, so its markup was added to the page for the check);
pictures `.temp/reports-builder/bell-phone-after-*.jpg`. Not checked: Safari on a real iPhone, and Google sign-in on live (needs the
live Supabase sign-in).

## 2026-11-24 — Printed documents: bigger QR code, clean totals box (no migration)

**Objective.** Ben: the QR code on printed invoices, drafts and notes was too small, and on the Simple layout the line under "Total"
stopped halfway across the totals box.

**Actions Completed.** `apps/web/src/modules/sales/print/print.css` only: the QR code is 30 mm square (was 20 mm), its caption beside
it may be up to 45 mm wide (one line in one language; English and Arabic together take three short lines). Cause of the half line: the
app's own table styles reached the totals box (a line under the label cell only, a grey stripe on one cell, and 100% width that
squeezed the QR caption). The totals box now draws its own lines across both cells (a dark line above the total, a light one under
it) and has its own width (at least 80 mm). Applies to every layout and language, the downloaded PDF (same page, `pdf.ts` unchanged)
and the public link. Print layout pictures refreshed (`apps/web/e2e/print.e2e.ts-snapshots/`, 8 pictures), checked by eye: everything
stays on one A4 page.

**Database / System Result.** None.

**Safety Status.** Print picture tests: 8 passed (desktop). Note: the picture tests allow 1% difference, so a size change of the QR code
alone does not fail them; refresh them with `--update-snapshots=all` after a print change. Not checked: printing on paper, scanning the
bigger code with a phone.

## 2026-11-24 — Phone width: pages of an app with a long name were wider than the screen (old UI; no migration)

**Objective.** At 360-390 px, the Reports & Insights pages were about 60 px wider than the screen (the account button was cut off and the
page scrolled sideways). Ben's yes to fix it in the old UI.

**Actions Completed.** Cause: the top bar's app link (`Shell.tsx`, `.topbar-app-link`) never shrinks (no wrap, fixed size in a flex
row), and the shell's grid columns were plain `1fr`, which grow to their widest content. A long app name ("Reports & Insights") plus the
top bar's buttons needed 431 px, so the column and every page under it became 431 px wide. Apps with short names fitted, so it showed
only there; a long Arabic name would hit it too. `apps/web/src/styles.css`: shell columns are `minmax(0, 1fr)` (desktop and phone); on a
phone the app link may shrink and its name ends in "…". Print styles unchanged. Track-c's new frame not touched.

**Database / System Result.** None (CSS only).

**Safety Status.** Measured in the sample-data build on 127.0.0.1 at 360 and 390 px, English and Arabic (right to left): home, Reports
library, Sales orders list, New sales order form, report builder all fit (page width = screen width; before: 431 px). Pictures:
`.temp/reports-builder/phone-width-*.jpg`. Web tests passed. Not checked on a real phone or on the live app.

## 2026-11-24 — Shortcuts, Ben's answers: report periods match the home cards; overdue alert and sent documents link (no migration)

**Objective.** Ben answered the 8 open items of the shortcut check (via erp-master, `.temp/2026-11-24-shortcuts-check.md`).

**Actions Completed.**
- Item 3: ready-made "Top 20 products" now covers the last 90 days and "Purchases by supplier" the last 12 months, like their home cards
  (`packages/shared/src/reportTemplates.ts`; new period choices `last_90` and `last_12_months`, also offered in the builder's "for";
  `definition.ts`, with tests; Arabic).
- Item 4: the bell's "Money overdue" alert opens the ready-made "Money owed by age" when the person can open Reports & Insights, else
  /finance/owed (`NotificationBell.tsx`, also the Messages page).
- Item 6: the Messages page links a sent invoice to its page and a sent credit or debit note to its print page. `GET
  /v1/messaging/outbox` now sends `entityType` and `entityId` (columns already readable, sql/008).
- Items 2, 7, 8: kept as they are (Ben). Items 1 (members' report alert link) and 5 (stop the old "Low stock: <code>" notification
  from sql/013's job) need SQL: they go into migration 112 with step 6, as Ben asked.

**Database / System Result.** None (no SQL).

**Safety Status.** `tsc` 0 errors (shared, api, web); tests: shared 109, api 808, web 218 passed; biome 0 errors. Not checked on real data.

## 2026-11-24 — Report builder as one sentence (Ben's option A; no migration)

**Objective.** Ben found the report builder's controls confusing (six boxes of settings before the report, technical words, a Run button
that looked switched off). Two options were shown to him with pictures (`.temp/reports-builder/2026-11-24-builder-options.md`, taken
from the sample-data build on 127.0.0.1); he picked A: one sentence on top, the report right under it.

**Actions Completed.**
- `apps/web/src/modules/reports/Builder.tsx`: the settings are "Show [what] by [split] for [period]" (`.rb-sentence`). "What" is a total
  in plain words (a column added up, "Number of lines") or "Each line (a list)"; "by" is a text or date column or "Nothing (every
  line)"; "for" is a period choice or "Pick dates…". Under it, chips: filters as short sentences (click to change, ✕ to remove),
  "+ Only include…", "+ Also show…" (another total, or the list's columns), "+ Split again by…", "Order and rows…". Above the report:
  Bars / Line / Pie / Table only. No Run button: the report runs 0.35 s after the last change, and a slower earlier answer is dropped.
  Save is the main button.
- New `modules/reports/sentence.ts` (the sentence's choices to and from the same definition; sql/109 and saved reports unchanged) and
  `sentence.test.ts` (6 tests, each sentence gives a definition the shared check accepts).
- `cells.ts`: headings in plain words ("Total", not "Sum of Total"; "Number of lines" for a count). Excel and alerts use the same names.
- `styles.css` (`.rb-*`, logical properties; under 640 px each choice takes a full line). Arabic for every new text (`i18nReports.ts`).
- Plan (`REPORTS_INSIGHTS_PLAN.md`, the Builder screen row) updated.

**Database / System Result.** None (no SQL, no API change).

**Safety Status.** `tsc` 0 errors (web); web tests 218 passed (Arabic coverage included); biome 0 errors (warnings are array-index keys,
as before). Looked at in the sample-data build on 127.0.0.1 (desktop, 390 px, right-to-left; pictures `.temp/reports-builder/built-A-*`).
Found there, not ours: at 390 px every page of the app is about 60 px wider than the screen (the app shell, also on the library page).
Not checked on real data or the live app.

## 2026-11-24 — Shortcuts: home cards open Reports & Insights; broken and empty links fixed (no migration)

**Objective.** Ben's feedback on Reports steps 1-5 (via erp-master): tiles and cards about a report must open it in Reports & Insights, and
every shortcut in the app that should point to a newer page must do so. A read-only sweep of `apps/web/src` listed every shortcut.

**Actions Completed.**
- Home (owner summary, `modules/core/OwnerHome.tsx`): "Receivables and payables" opens the ready-made report "Money owed by customer",
  "Inventory value and expiry" opens "Stock by warehouse", "Top products" opens "Top 20 products", "Your main suppliers" opens "Purchases by
  supplier", but only when the company has Reports & Insights switched on and the person has `reports.custom.read`; otherwise the old page
  (new `modules/reports/reportLinks.ts`). "Profit and loss" (no ready-made report) and "Pending approvals" are unchanged.
- Notifications (`components/NotificationBell.tsx`, also the Messages page): transfers, counts and adjustments now open their page (they
  opened nothing). A report alert opens its saved report: `GET /v1/messaging/notifications` adds `reportId`, read with the person's own
  sign-in from `alr_rules` (owners and admins only, sql/028); others still get the library.
- Alerts page: a report alert links to its report (`GET /v1/alerts/rules` sends `reportId`, sql/111's column).
- Broken link: "← Sales orders" (sales order page, new order form) went to `/sales/orders`, which the real app does not have ("Page not
  found"); `registry.tsx` adds a hidden `/sales/orders` page with the same list.
- Credit and debit notes: the VAT summary and the ledger (also statements and treasury, through `sourcePath`) link a note to its print page.
- Guide (`help/helpContent.ts`, English and Arabic): removed "No printing or PDF of invoices yet"; importing from a file now exists
  (Settings → Import from a file).
- Sample-data build: the report builder now opens there on two made-up sources (`lib/demoReports.ts`), to look at the builder on
  127.0.0.1 without a database (used for the builder options for Ben, `.temp/reports-builder/`).

**Database / System Result.** None (no SQL). The two API changes read existing columns with the caller's own sign-in.

**Safety Status.** `tsc` 0 errors (shared, api, web); tests: shared 109, api 808, web 212 passed; biome 0 errors on changed files (7 old web
warnings). Not checked in a browser on real data. Open for Ben (unclear): members' report alerts need the report id stored on the
notification (a migration, suggested with step 6); "Inventory value" card also shows expiry, which the stock report does not; card periods
(90 days, 12 months) differ from the reports' (30 days, this month).

## 2026-11-24 — Reports & Insights: `sql/109`, `110`, `111` applied to live

**Objective.** Ben's "yes 109", "yes 110", "yes 111": put the report builder, the sales forecast and report alerts on the live database.

**Actions Completed.** Read-only check first (live had 108, none of 109-111). For each migration in order: a rolled-back dry run on live
(the file up to its `commit`, ending in `rollback`), then the real apply with `npx supabase db query --linked -f <file>` from the
main checkout (project ggoerp), then its SQL tests on live (each rolls back). `sql/README.md` rows updated.

**Database / System Result.** Applied to live: `sql/109` (check: 9 sources), `sql/110` (signed-in users run the forecast, anonymous
not), `sql/111` (new alert columns present; users create report alerts but cannot run the job; only the service role runs `alr_run`;
anonymous cannot create). Tests on live: 106, 107, 108, 092, and the alert tests 024, 026 and 101: all passed (rolled back).

**Safety Status.** No data changed apart from the schema (tests rolled back). The Reports & Insights app is still off for existing
companies: an owner switches it on in Settings → Apps (new companies get it with "all apps on"). The code for steps 2-5 is not pushed
yet (Ben pushes `feat/reports`); until it is deployed, live has the database functions but no screens for them. Browser check by Ben
still needed (list in the step 5 report).

## 2026-11-24 — Reports & Insights step 5: "alert me when" on a saved report (`sql/111`, not applied)

**Objective.** Step 5 of the [Reports & Insights plan](../plans/REPORTS_INSIGHTS_PLAN.md) (section 7.5): tell people when a number on a
saved company report goes above or below a limit, through the existing alert engine.

**Actions Completed.**
- `sql/111_rpt_report_alerts.sql`: alert kind `report_value` (report, total, above/below, limit in minor units for money, currency,
  rolling period). `alr_create_report_rule` (owners and admins; audited) checks the report, the total and the period, and refuses any
  recipient who may not see the report's data; `alr_set_rule_recipients` does the same for these rules. `rpt__alert_run` runs each
  rule's report for its company with the maker's role, compares the total (money in the rule's currency only), and tells only recipients
  who may still see the data; same repeat rules as the other kinds (`alr_firings`); one broken rule does not stop the others.
  `alr_run` (the job's entry point) is now a small wrapper: the previous evaluator is unchanged, renamed `alr__run_core`.
- `sql/tests/108_rpt_report_alerts.sql`: making a rule and its audit; 8 refusals; a member refused as recipient of a money report (on
  making and on changing recipients); the job tells the right people once, linked to the rule (sql/104); a limit not passed says
  nothing; currency kept apart; a recipient who lost the right is skipped; a deleted report stops its rule; the existing alert kinds
  still run; another company cannot make a rule on this company's report; users cannot run the job.
- API `POST /v1/reports/saved/:id/alert` (key `alerts.rules.manage`). Web: "Alert me when" in the builder (saved company reports with a
  total, no unsaved changes; `ReportAlert.tsx`); the Alerts page lists these rules as "Report alert" (switch off, retire; not made
  there); the bell opens Reports & Insights. Arabic for every new text.

**Database / System Result.** None on live. `sql/111` waits for Ben's "yes 111" (after 109 and 110). The Alerts page does not read the
new columns, so it keeps working before 111 is applied.

**Safety Status.** `npm run typecheck` and `npm test` pass (109 + 808 + 212); SQL tests 106 of 106 on pglite (109, 110, 111 rerun);
biome clean on the changed files; production web build OK. Not checked in a browser or on live. After "yes 111": dry run, apply, tests
108 and 092 and the alert tests on live; then make an alert from a saved report and wait for the five-minute job.

## 2026-11-24 — Reports & Insights step 4: sales forecast (`sql/110`, not applied)

**Objective.** Step 4 of the [Reports & Insights plan](../plans/REPORTS_INSIGHTS_PLAN.md) (section 7.4; Ben: sales first, company-wide):
what the company is likely to sell next, by product and by customer.

**Actions Completed.**
- `sql/110_rpt_sales_forecast.sql`: `rpt_sales_forecast(by, horizon)`, the stock forecast's method (sql/029) on sales: issued invoice
  lines of the last 90 days minus approved credit notes (net of VAT), weighted 50/30/20 per 30-day block, times 30, 60 or 90 days;
  quantity for products only; value per currency; trend and confidence as in the plan. Read-only; everyone who may read sales
  invoices; sales module on; only the caller's company.
- `sql/tests/107_rpt_sales_forecast.sql`: the plan's worked example (1.5 a day, 45 in 30 days, up, thin), an approved credit note taken
  off (1.4) and a waiting one not, good and flat with 10 invoices, nothing listed after 90 days, a void invoice not counted, two
  currencies kept apart, by customer without quantity, 60 days, refusals, members and viewers, another company, sales off, anonymous.
- Shared types `packages/shared/src/salesForecast.ts`; key `reports.forecast.read`; API `GET /v1/reports/forecast/sales`.
- Web: `/reports/forecast` (`SalesForecast.tsx`): by product or customer, 30/60/90 days, the last 30 days, the forecast, trend,
  confidence, the method in plain words, Excel and print; a card in the library's Sales area. Arabic for every new text.

**Database / System Result.** None on live. `sql/110` waits for Ben's "yes 110" (it needs 109 first). Before that the forecast page
shows the "not set up yet" message.

**Safety Status.** `npm run typecheck` and `npm test` pass (109 + 807 + 212); SQL tests 105 of 105 on pglite (109 and 110 rerun);
biome clean on the changed files. Not checked in a browser or on live. After "yes 110": rolled-back dry run, apply, test 107 on live;
then open Reports & Insights → Sales forecast with real invoices.

## 2026-11-24 — Reports & Insights step 3: ready-made reports (no migration)

**Objective.** Step 3 of the [Reports & Insights plan](../plans/REPORTS_INSIGHTS_PLAN.md): useful reports ready to open, made with the
builder, that people can copy and change.

**Actions Completed.**
- `packages/shared/src/reportTemplates.ts`: 14 ready-made reports, each an ordinary builder definition with a period choice (this
  month, last month, last 30 days, or none): sales by customer, top 20 products, sales by item group, sales day by day; purchases by
  supplier; stock by warehouse, out of stock, stock movements by kind; money owed by age and by customer, expenses by category, money
  in and out; VAT on sales day by day, VAT on purchases by supplier. Test `reportTemplates.test.ts` reads the source list from
  `sql/109` itself and checks every template against it.
- Library: each ready-made report shows in its area (marked "Ready-made"), only when the person may use its data (`rpt_sources`).
  It opens at `/reports/template/:key` in the builder and runs at once; "Save" keeps the person's own copy with the template's key.
- Period choices moved to `apps/web/src/modules/reports/definition.ts`, with tests. Arabic for the 27 new texts.

**Database / System Result.** None. Ready-made reports run through `sql/109` (still waiting for Ben's "yes 109"); before it, the
library does not show them.

**Safety Status.** `npm run typecheck` and `npm test` pass (109 + 806 + 212); biome clean on the changed files. Not checked in a browser.
After "yes 109": open each area's ready-made reports as owner and as a member (members see no money ones).

## 2026-11-24 — Reports & Insights step 2: report builder and saved reports (`sql/109`, not applied)

**Objective.** Step 2 of the [Reports & Insights plan](../plans/REPORTS_INSIGHTS_PLAN.md): people build their own reports from a fixed,
safe list of data, save them for themselves or the company, and export them, without SQL ever leaving our code.

**Actions Completed.**
- `sql/109_rpt_reports.sql`: the fixed list of 9 sources inside the database (`rpt__catalog`), each one fixed query with the company
  filter, its columns, its module and the roles that may use it (copying today's table rules: money sources and the ledger for owners
  and admins; item average cost and stock-move cost in no source). `rpt__check` refuses anything not on the list; `rpt_run` runs a
  checked definition for the caller's company (names from the list, operators and functions from fixed lists, every value as a
  parameter; at most 5,000 rows; money totals one line per currency). `rpt_sources()`. `rpt_reports` (saved reports, company or
  private; RLS; select only) with `rpt_save_report` / `rpt_delete_report` (soft delete), audited before and after. "All apps on" for new
  companies now includes `reports`.
- `sql/tests/106_rpt_reports.sql`: sources per role; 18 refusals (unknown source, column, setting, operator, function; SQL in a column
  name; bad date; no period; over 3 years; limit; grouping without a total; hidden sort column; bad chart); a quoted value is only a
  value; group by; currency split; truncation; who saves and sees which report; names used once; audit rows; another company sees,
  runs and changes nothing; no direct writes; no anonymous use; every source and column compiled at least once.
- Shared: `packages/shared/src/reports.ts` (types and the plain check `reportDefinitionProblem`, with tests); permission keys
  `reports.custom.read`, `reports.custom.create` (members), `reports.custom.manage` (owners and admins).
- API: `apps/api/src/modules/reports/routes.ts` (`/v1/reports/sources`, `/run`, `/saved` list, get, run, create, change, delete), each
  with its permission; `DUPLICATE_NAME` → 409. Test `apps/api/test/reports.test.ts`.
- Web: the builder `apps/web/src/modules/reports/Builder.tsx` at `/reports/new` and `/reports/:id` (source, period with quick choices,
  columns, group by, totals, filters, sort, row limit, chart; Run, Save, Save as new, Delete, Excel, PDF, Print); the library shows
  "My reports" and "Company reports" and a "New report" button. Excel is our own small writer (`xlsx.ts`, no package; a test reads
  it back with our .xlsx reader); PDF reuses the invoice PDF helper (Arabic correct); the chart is our own SVG (bars and lines right to
  left in Arabic). Arabic for every new text (machine draft) in `i18nReports.ts`, `i18nNav.ts`, `i18nErrors.ts`.
- Worktrees: `@erp/shared` now points at this checkout's own `packages/shared` (`tsconfig.base.json` paths, `apps/web/vite.config.ts`
  alias, new `apps/api/vitest.config.ts`). In the main checkout it is the same folder as before; in a git worktree the package name
  used to load the main checkout's copy, so a new module or type failed there.
- Plan corrected: plain shared check (the repo has no Zod); time limit is Supabase's statement timeout for signed-in users.

**Database / System Result.** None on live. `sql/109` is written, not applied: it waits for Ben's "yes 109". Until then every
`/v1/reports` builder route answers 503 `not_set_up`, and the library simply hides the saved-report sections.

**Safety Status.** `npm run typecheck` and `npm test` pass (92 + 806 + 210); SQL tests on pglite pass, including 106 and 092; biome clean
on the changed files (warnings only, as elsewhere); a production web build succeeds. Not checked in a browser or on live. After "yes 109":
rolled-back dry run on live, apply with the CLI, run tests 106 and 092 on live, then switch on Reports & Insights (Settings → Apps) for
the test company and try: a grouped sales report with a chart, save it, export Excel and PDF, as owner and as a member.

## 2026-11-24 — Reports & Insights step 1: report library (no migration)

**Objective.** Ben approved the [Reports & Insights plan](../plans/REPORTS_INSIGHTS_PLAN.md) and all five suggested answers (24 Nov,
through erp-master). Step 1: one place that lists every report we already have.

**Actions Completed.**
- New module `reports` in `packages/shared/src/modules.ts` (key `reports.library.read`; everyone gets it, as it ends in `.read`).
- New app "Reports & Insights" at `/reports` (`apps/web/src/modules/registry.tsx`), in the Core group after People and before the
  tutorial, Guide and Settings (Q1). Page `apps/web/src/modules/reports/Library.tsx`; the list and grouping in `reportLibrary.ts`
  (19 reports in Sales, Buying, Stock, Money, Tax). A card shows only when the menu would let the person open that exact page
  (module on, page permission held), so the library never shows more than the menu. Search by title or description.
- Arabic: `apps/web/src/lib/i18nReports.ts` (machine draft) and three nav texts in `i18nNav.ts`. App icon in `components/icons.tsx`.
- Tests: `reportLibrary.test.ts` (links point at real registry pages, permission filtering, search, Arabic search) and
  `i18nReports.test.ts` (every text has Arabic; no other feature's Arabic is redefined).
- Plan section 11 now records the decisions. The line for the new UI plan (`.temp`, section 2.4) was sent to erp-master: this
  worktree session cannot edit files in the main checkout.

**Database / System Result.** None. `reports` is an optional module, so it is off for every company until an owner or admin switches
it on in Settings → Apps. Step 2's migration (`sql/109`) adds it to the default apps.

**Safety Status.** `npm run typecheck` and `npm test` pass (87 + 793 + 203); SQL tests 103 of 103 (pglite); biome clean on the changed
files. Not checked in a browser. Note for worktrees: `@erp/shared` resolves to the main checkout's copy, so `i18nReports.test.ts`
imports the manifest by path. Manual check after merge: Settings → Apps → switch on "Reports & Insights", open it from the home page,
and check each card opens its report (as owner, then as a member).

## 2026-11-24 — Reports & Insights: module plan written (no migration)

**Objective.** Plan the Reports & Insights module (brief from erp-master; Ben's decisions of 23 Nov) before any build.

**Actions Completed.** Wrote [`documentation/plans/REPORTS_INSIGHTS_PLAN.md`](../plans/REPORTS_INSIGHTS_PLAN.md): six steps that merge
on their own (report library; builder with saved reports and Excel/PDF export; templates; sales forecast with the `sql/029` method;
"alert me when" as a new alert kind; scheduled reports through the outbox). Cash flow forecast and AI are written as later sections
only. Added the plan to `checklist.md` and the plans index. Worktree `.claude/worktrees/reports`, branch `feat/reports`.

**Database / System Result.** None. Step 2 will take the next free migration (now `109`) and SQL test (now `106`).

**Safety Status.** Documents only. Nothing built or applied. Waiting for Ben's yes and his answers to the open questions (plan section 11).

## 2026-11-24 — AI busy: try again (scanning fix)

**Objective.** After the model fix, Ben's scan failed with "Gemini refused the request (answer 503)": Google's model was overloaded
(common on the free tier).

**Actions Completed.** Branch `fix/ai-busy-retry`. `lib/aiProviders.ts` `readDocument`: when the provider answers busy (500, 502, 503,
504, 529) it tries again after 1.5 s and 4 s, at most three tries in all; a refused request is not charged. Not on 429 (the account's
limit) or a refused key. After the last try the message says "it is busy right now; wait a minute and try again". Tests in
`apps/api/test/ai_reader.test.ts`.

**Database / System Result.** None (no migration).

**Safety Status.** API 793 tests, typecheck, biome 0 errors. No real AI was called from here.

## 2026-11-24 — Gemini model not found (scanning fix)

**Objective.** Ben's first bill scan with a free Gemini key failed: "Gemini refused the request (the model was not found)". Our default
model, `gemini-2.5-flash`, is no longer offered to that key, and Check connection had passed because it only tested a saved model.

**Actions Completed.** Branch `fix/gemini-model`. `lib/aiProviders.ts`: the Gemini default is Google's `gemini-flash-latest` (always the
current Flash model); the "model not found" message says to type another model on the card and check again. `lib/integrationChecks.ts`:
Check connection tests the model reading will really use (the saved one, else the default); for Gemini it also asks Google for that
one model when the list leaves it out; on failure it names up to five models the key does offer (Flash, Haiku or mini first). The
Gemini card's placeholder shows `gemini-flash-latest`. Tests: `apps/api/test/reader_check.test.ts`.

**Database / System Result.** None (no migration). Until this deploys, type `gemini-flash-latest` (or a model from Google AI Studio) in
the Gemini card's Model box.

**Safety Status.** API 790 tests, typecheck, biome 0 errors. No real Gemini call was made from here.

## 2026-11-24 — `sql/108` applied to live (scanning)

**Objective.** Scanning steps 0-4 are merged (PR #109-#112); their database part, `sql/108_scanning.sql`, was not on live.

**Actions Completed.** Ben said "yes 108". Checked live first: `sql/107` present; `core_attachments`, `inv_items.barcode` and the
`doc-files` bucket absent; AI notice v2. A rolled-back dry run of `sql/108` on live (the file up to its `commit`, then `rollback`; no
error; checked afterwards that nothing stayed). Then applied with `npx supabase db query --linked -f sql/108_scanning.sql`. Checked:
AI notice v3; Claude needs `api_key` and `model`; users cannot read the AI state (keys), cannot write `core_attachments` or
`core_ai_extractions` directly, can choose the reader (owners and admins, in the function); bucket `doc-files` private, 10 MB, JPEG,
PNG, WebP and PDF only; storage rules `doc_files_read` and `doc_files_upload` present; users read `inv_items.barcode` but cannot write
it; anonymous cannot set barcodes. Then `sql/tests/105_scanning.sql` and `sql/tests/092_column_grants.sql` on live: both "ALL TESTS
PASSED (everything rolled back)"; afterwards no test company, attachment row or file remained. `sql/README.md` row updated.

**Database / System Result.** Live project ggoerp: `sql/108` applied. No data changed (live holds only test data). Each owner must
accept the AI notice again (v3) before any AI is used. Bill scanning needs the company's own AI key (Settings → Integrations).

**Safety Status.** Not done: the phone check (report section 4.5): a real bill read by a real AI, a real upload, a barcode and a QR
code scanned with a camera.

## 2026-11-23 — New UI built beside the old UI (track-c, branch feat/bellvox-look; no SQL)

**Objective.** Ben (23 Nov): build a new UI from zero (Bellvox look, Dynamics 365 way of working, every screen in 2 or 3 versions that
Ben and Grant pick on https://team.bellvox-decisions.pages.dev). The old UI stays live and unchanged; the new UI gets every new feature
too, through the same page list and shared logic.

**Actions Completed.**
- `apps/web/src/lib/uiMode.ts`: `newUi` is on in the dev server (`?oldui` shows the old UI) and in builds made with `NEW_UI=1`
  (`vite.config.ts`); off in every other build, including live. The new UI loads as lazy chunks; `new-ui.css` (Bellvox tokens and
  fonts, scoped to `html.nu`) is imported only when it is on.
- Old-UI files are as on main (Shell, Home, SignIn, CreateCompany, theme.css, styles.css, ui/button.tsx, index.html,
  e2e-workflows/helpers.ts). New screens: ShellNew (6-section menu, page search), HomeNew, SignInNew (Ben's pick: one step at a time),
  CreateCompanyNew; App, DemoApp, OrgPicker and main.tsx choose by `newUi`.
- `modules/registry.tsx`: optional `newComponent` per page and `newOnly` pages (customer, stock report, approvals, all settings, a
  dev-only empty preview). `visibleApps` leaves `newOnly` pages out when the new UI is off. Without `newComponent` the new UI shows the
  old screen inside the new frame.
- Shared logic: `useOrderForm` (trade/common.tsx) and `useNewRequest` (inventory/RequestPages.tsx) serve the old forms (markup unchanged)
  and the new layouts (trade/OrderFormNew.tsx, inventory/RequestNew.tsx).
- `lib/newUiCoverage.test.ts` reports pages without a new-UI screen per module and never fails: 6 of 84 new, 78 old (23 Nov).
- Research: `documentation/research/dynamics-365-scm/UX_WORKFLOWS.md` (Microsoft's public guided tours, own words).
- Merged origin/main into the branch (merge, no rebase); one registry conflict (both sides added sales pages), both kept.

**Database / System Result.** None. No SQL, no API change. A small Cloudflare Pages site `bellvox-decisions` (with one KV store) holds
the decision page for Ben and Grant; it is separate from erp-live and erp-demo and is not in this repo (it holds people's names).

**Safety Status.** Web typecheck 0 errors; all tests pass (8 + 38 + 38 files); biome 0 errors. Checked in the browser: the new UI in
the dev server; with `?oldui` the old shell, old font, old colours and title, and `new-ui.css` not loaded. Not checked: a `NEW_UI=1`
preview build and the live build were not built or deployed. The API typecheck shows one error in `integrationRoutes.ts` because this
worktree reads `@erp/shared` from the main checkout, where another chat has an unfinished change (`AiStatus.reader`); not from this branch.

## 2026-11-23 — Scanning (phase 1d), `sql/108` (applied 24 Nov)

**Objective.** Phase 1d of the Bellvox readiness roadmap: `documentation/plans/SCANNING_PLAN.md`. Build plan approved by Ben 23 Nov
(owners and admins scan; a bill price that differs from the order is a warning only; the photo is kept until removed; one migration, 108,
and one SQL test, 105).

**Actions Completed.** Branch `feat/scanning` from `origin/main`.
- Step 0, AI providers with the company's own key. `sql/108_scanning.sql`: kinds `gemini`, `anthropic` (Claude), `grok`, `openrouter`
  in `core_integrations` (key required, model), AI notice v3 (it names them; owners accept again), `core_set_ai_reader` (which AI reads
  bills; owners and admins; audited), `ai__provider_state` and `core_ai_status` show the reader. `lib/aiProviders.ts` `readDocument`
  (six providers, picture or PDF in, JSON of a fixed shape out; Grok and Ollama take pictures only); `lib/aiService.ts` `readWithAi`
  (own key only, never ours; no usable provider → 503 `not_set_up`); Check connection for the four new kinds
  (`lib/integrationChecks.ts`); `PUT /v1/core/integrations/ai/reader`. Settings → Integrations: four new AI cards, "Use this AI to read
  supplier bills". No new master-key file: `readWithAi` added to the entry points guarded in `boundaries.test.ts`. Tests:
  `apps/api/test/ai_reader.test.ts` (recorded fake answers), `sql/tests/105_scanning.sql`.
- Step 1, read supplier bills. `sql/108`: `core_attachments` (files on records; members add, viewers read; only in the company's own
  folder `org/<company id>/…`; soft delete; audited), private Storage bucket `doc-files` and its rules (only where Storage exists),
  `core_ai_extractions` (what the AI read; owners and admins; `pur_record_bill_scan`, audited), `pur_bill_scan_candidates` (suppliers
  by tax number or name word; received orders still to bill with item codes and the supplier's own codes; orders still waiting for
  goods). API: `POST /v1/purchasing/bills/scan` (owners and admins, `purchasing.bills.scan`; asks the database first, then the
  company's AI; our matching in `modules/purchasing/billMatch.ts`), `POST /v1/purchasing/bills/match` (match again, no AI),
  `GET/POST/DELETE /v1/core/attachments` (uploads with the person's own sign-in, no master key). Web: "Scan a bill" on Purchase
  invoices (photo and draft side by side, differences in colour, Save through the normal bill function, then the photo is attached).
  A bill with no received goods: blocking warning and "Receive the goods" (master accepted this instead of a 409, on the condition
  that the database still refuses it: proved by test 105 B4). Tests: `apps/api/test/bill_scan.test.ts`, test 105 B1-B5.
- Step 3, attachments panel (`apps/web/src/components/Attachments.tsx`) on the purchase invoice, purchase order, sales invoice, sales
  order, expense and item pages (item: an "Attachments" tab) and in the customer and supplier Edit window. Camera or file; open (five-
  minute link); remove (the person who added it, or an owner or admin; soft delete). Hidden while `sql/108` is missing and in the
  sample build. Receipts have no page of their own: their papers go on the purchase order.
- 24 Nov, CI fix: on CI's real Supabase, test 105 failed with `NOT_FOUND` (where Storage exists, `core_add_attachment` checks that the
  file was really uploaded, and the test had uploaded none). The test now puts its two files in `storage.objects` there (rolled back),
  and a new check B1m proves that a file never uploaded is refused. Locally checked with a stub `storage` schema as well.
- Step 2, barcodes (24 Nov; Ben installed `@zxing/browser` 0.2.1, MIT, with `@zxing/library` 0.23, Apache-2.0, and
  `@zxing/text-encoding` 0.9, Unlicense or Apache-2.0; the plan said Apache-2.0 for all, and both licences allow our use). `sql/108`:
  `inv_items.barcode` (printable, no spaces, up to 64; unique among a company's live items) with its column grant in the same
  migration; `inv_set_item_barcode` (owners, admins, members; blank clears; `DUPLICATE` names the item that has it; audited). API:
  `GET /v1/inventory/items/by-barcode/:code`, `PUT /v1/inventory/items/:id/barcode`, an optional `barcode` on `POST /v1/inventory/items`
  (checked before the item is made); the item list returns `barcode` (falls back before sql/108). Web:
  `components/BarcodeScanner.tsx` (the browser's own `BarcodeDetector` first, ZXing loaded only when there is none; typing works too),
  "Scan a barcode" on the purchase and sales order forms (adds the item, or 1 more), a Barcode field with Scan on Add item and Edit
  item. `Modal.tsx`: only the top dialog answers Escape and Tab (the scanner opens over a form). Tests: test 105 C1-C10,
  `apps/api/test/barcodes.test.ts`, `apps/web/src/components/BarcodeScanner.test.ts`.
- Step 4, QR codes (24 Nov, branch `feat/scanning-qr`; no database change). Every printed invoice, draft and note (all three layouts;
  print, PDF, public link) carries a QR code with a link into the app (`lib/docLink.ts`: an invoice or an issued draft → its invoice
  page; a draft not yet issued or a note → its print page). Drawn as SVG by ZXing's QR writer (`print/DocQr.tsx`), loaded only when a
  document is shown; the PDF waits for it (`pdf.ts`). The ETA layout keeps its empty box for ETA's own QR code. "Scan an invoice QR
  code" on Sales invoices (`sales/ScanDocQr.tsx`) opens a scanned link only when it is one of those pages on this same site; the page
  loads through row level security, so another company's code opens nothing. Print pictures (`apps/web/e2e`, Windows set) refreshed
  and checked by eye; the QR codes in them were decoded with ZXing and give the expected links. Tests: `lib/docLink.test.ts`.

**Database / System Result.** None yet: `sql/108` is not applied. Until it is, the new AI cards, bill scanning, attachments and
barcodes answer 503 `not_set_up`, and accepting the AI notice answers 503 (this build shows notice v3).

**Safety Status.** `npm run typecheck`, `npm test`, `npx biome check` (0 errors), PGlite SQL tests pass. No real AI was called.

## 2026-11-23 — `sql/107` applied to live (send an invoice from the company)

**Objective.** PR #106 (send an invoice from the company) is merged; its database part, `sql/107_sal_doc_send_queue.sql`, was not on live.

**Actions Completed.** Ben said "yes 107". Checked live first: 103 and 106 present, `msg_outbox.to_address` absent. A rolled-back dry run of
`sql/107` on live (the file up to its `commit`, then `rollback`; no error; checked afterwards that nothing stayed). Then applied with
`npx supabase db query --linked -f sql/107_sal_doc_send_queue.sql`. Its verification: kind `document` allowed, shape rule present,
users cannot read `doc_params`, users can read `to_address`, anonymous cannot queue, signed-in users can, `core_doc_sends.outbox_id`
exists (all as expected). Then `sql/tests/104_doc_send_queue.sql` and `sql/tests/092_column_grants.sql` on live: both
"ALL TESTS PASSED (everything rolled back)". `sql/README.md` row updated.

**Database / System Result.** Live project ggoerp: `sql/107` applied. No data changed (live holds only test data). WhatsApp sending from the
company stays off until `WHATSAPP_DOC_TEMPLATE` is set (needs the approved Meta template); email works for a company with the email
integration on and "How Send works" set to "From the company".

**Safety Status.** Not done: a real send from the company in the browser (Ben's step, report section 9). The Linux invoice pictures commit
(`e855c45`) is not on main; Ben closed that, so CI keeps skipping the picture comparison on Linux.

## 2026-11-23 — CI makes the Linux invoice pictures

**Objective.** The invoice layout picture tests (`apps/web/e2e/print.e2e.ts`) had Windows pictures only, so CI (Linux) skipped them.

**Actions Completed.** Branch `ci/linux-print-pictures`. `.github/workflows/ci-deploy.yml`: after the smoke test, when no `*-linux.png`
pictures are in the repo, the job makes them and uploads them as the artifact `print-pictures-linux` (14 days); it never fails the job.
Once someone looks at them and commits them, the smoke test compares against them on every run.

**Database / System Result.** None.

**Safety Status.** Workflow YAML parses. Not yet run on GitHub (it runs on the PR).

## 2026-11-23 — Send an invoice from the company (`sql/107`, not applied)

**Objective.** Item 5 of the track-b2 brief: the "send from the company" mode of invoice printing. Plan
`documentation/plans/INVOICE_SEND_QUEUE_PLAN.md`, approved by Ben 23 Nov (one Meta template in Arabic and English; one email per customer).

**Actions Completed.** Branch `feat/invoice-send-queue` from `origin/main`.
- `sql/107_sal_doc_send_queue.sql`: `msg_outbox` kind `document` with `to_address` and `doc_params` and a shape rule;
  `sal_queue_doc_send` (all checks, link, message, send record with `outbox_id`, audit, once a minute, 200 an hour);
  `sal_doc_queue_status`; `sal_record_doc_send` refuses `queue`. Test `sql/tests/104_doc_send_queue.sql`.
- API: `GET/POST /v1/sales/documents/:type/:id/queue` (`sales.invoices.read` / `.send`); the link address comes from the allowed origins,
  never the body; WhatsApp answers 409 `not_connected` until `WHATSAPP_DOC_TEMPLATE` is set. Email channel sends a document to
  `to_address`; WhatsApp channel sends a document as the approved template (company, document, amount, link). `waPhone` and
  `looksLikeEmail` moved to `@erp/shared`. No master-key change: delivery stays in `jobs/outbox.ts` (every five minutes).
- Web: print page in "send from the company" mode fills in the customer's email and phone, queues, says when a channel is not ready
  (then the device send), and lists the sends with their status. Settings wording and Arabic strings.
- Found: WhatsApp and email are not per company (our one number, our Resend sender). Recorded in the plan as question 4 for Ben.

**Database / System Result.** None on live. All 102 SQL tests pass locally on PGlite (107 run twice). CI first failed on test 092:
`msg_outbox.doc_params` is unreadable on purpose and is now listed there with its reason.

**Safety Status.** `npm run typecheck` clean; `npm test` shared 88, API 742 (7 skipped), web 188; `biome ci` 0 errors; Playwright
13 passed, 9 skipped (Windows pictures only where present; the picture tests skip on phone). Not done: apply `sql/107` to live (needs Ben's yes);
the Meta template; a real send.

## 2026-11-23 — PDF letterhead; cloud PDF choice and cloud deployment plan (track-b2, part 2)

**Objective.** Item 4 of the track-b2 brief (a company uploads its letterhead as a PDF), after Ben installed `pdfjs-dist`; and Ben's
decisions of 23 Nov on PDFs for on-prem and cloud.

**Actions Completed.** Branch `feat/invoice-printing-2`.
- Decisions recorded (Ben, 23 Nov): on-prem makes PDFs with **Gotenberg** on the same server (`pdf` container in
  `documentation/planning/2026-11-19-on-prem-deployment-plan.md`); the cloud uses **Cloudflare Browser Run** (option A in
  `documentation/plans/INVOICE_SEND_QUEUE_PLAN.md` section 6). New `documentation/planning/2026-11-23-cloud-deployment-plan.md` with
  the Cloudflare Workers Paid plan step (Ben: a deployment plan that includes cloud must include the Cloudflare plan).
- PDF letterhead: `apps/web/src/modules/core/settings/letterheadPdf.ts` draws page 1 of a one-page PDF with pdf.js in the browser and
  saves it as a JPEG of the A4 page within the existing letterhead limit (tries 1240/992/827 px wide at falling quality). Refuses: more
  than one page, more than 10 MB, a password, an unreadable file. No XFA forms. `DocumentSettings.tsx` accepts PDF for the letterhead.
  pdf.js and its worker load only when a PDF is picked (own chunks in the build). `apps/web/package.json` and `package-lock.json`:
  `pdfjs-dist` 6.5.438 (installed by Ben). New Arabic strings in `lib/i18nPrinting.ts`.
- Tests: `letterheadPdf.test.ts` (size choice); `e2e/letterhead.e2e.ts` (real Chrome: a one-page PDF becomes a 1240 x 1754 JPEG with the
  right colours, a two-page PDF is refused).

**Database / System Result.** None. Nothing bought or changed on Cloudflare.

**Safety Status.** `npm run typecheck` clean; `npm test` shared 88, API 737 (7 skipped), web 188; `biome ci` 0 errors;
`letterhead.e2e.ts` passed; production build makes the pdf.js chunks. Not checked: a real company letterhead PDF (with Arabic fonts) in
the live app; that the live host serves the `.mjs` worker file as JavaScript (Ben's browser step).

## 2026-11-23 — Invoice printing leftovers (track-b2): invoice page fixes, layout picture tests, three print fixes

**Objective.** Finish the invoice printing leftovers from the master chat's brief (`.temp/2026-11-23-track-b2-brief.md`), in its order.

**Actions Completed.** Branch `feat/invoice-printing-2` from `origin/main`; not pushed.
- Item 1 (commit `18d47df`): `CustomerInvoices.tsx` invoice date box is now `components/DateInput` (company date format). The old
  subtitle "A wrong invoice is voided, not edited." was already replaced by Track B; its orphan Arabic entry is removed from
  `lib/i18nScreens.ts`, and the Guide text (`help/helpContent.ts`, English and Arabic) now says drafts, then credit or debit notes.
  The Void button stays (Ben's decision).
- Item 2 (commit `dc46439`): layout picture tests `apps/web/e2e/print.e2e.ts` (8 pictures: simple, detailed, ETA in Arabic and
  English; ETA in both; a draft with its DRAFT mark) on fixed sample print data (`lib/demoPrint.ts`, served by `demo.ts` /
  `demoTrade.ts`; the sample build's Sales app has the print page, not in its menu). Pictures are kept per system; only Windows pictures
  exist, so CI (Linux) skips these tests until a Linux set is added.
- Print fixes found by the pictures: (1) the ETA sheet was laid out in one row (the sheet's class `print-eta` also styled the QR box as
  flex; the box is now `print-eta-box`); (2) the ETA line table was wider than A4 and its last columns were cut off on paper (smaller
  type, codes may break); (3) English-only paper used the Arabic comma in addresses.
- Item 5 plan written: `documentation/plans/INVOICE_SEND_QUEUE_PLAN.md` (draft, waiting for Ben). Item 4 (PDF letterhead) waits for
  Ben to install `pdfjs-dist`.

**Database / System Result.** None. No migration; numbers 107 and test 104 are still free.

**Safety Status.** `npm run typecheck` clean; `npm test`: shared 88, API 737 (7 skipped), web 185, all pass; `biome ci` 0 errors;
doc links OK; `print.e2e.ts` 8 passed on Windows (desktop Chrome). Not checked: the printing in a real browser against live
(steps for Ben in `.temp/2026-11-23-track-b2-report.md`). Smoke test 4 of 4 pass with one worker (with two, two inventory pages
timed out from dev-server load).

## 2026-11-23 — `sql/103` applied to live (invoice printing)

**Objective.** Ben's yes (23 Nov) to apply the invoice printing migration, merged in PR #100. The invoice pages on live need it.

**Actions Completed.**
- A rolled-back dry run of `sql/103_sales_invoice_printing.sql` on live (the file up to its `commit`, then `rollback`; no error).
- Applied with `npx supabase db query --linked -f` from the main checkout (master chat).
- Ran `sql/tests/100` and `sql/tests/092` on live.
- `sql/README.md` updated.
- Same day, before this: merged main into `fix/track-a-audit-bugs` (PR #101). Kept Track A's own-request rule (`lib/approvals.ts`
  `mayDecide()`, Ben's decision) and removed Track B's second copy (`noteMath.ts` `mayDecideOwn` and its tests). Fixed the workflow
  test that still looked for the old page title "Stock requests" (now "Requests").

**Database / System Result.** Live (erp-live):
- 5 new tables with RLS on (`sal_invoice_drafts`, `sal_invoice_draft_lines`, `core_doc_settings`, `sal_doc_links`, `core_doc_sends`).
- Signed-in users cannot read `sal_doc_links` or write `core_doc_sends`.
- Anonymous users can only read print data through a link (`sal_doc_link_print`); they cannot make links.
- 3 triggers: issued invoices and their lines are locked, and the send log is append-only.
- No existing data changed.

**Safety Status.** Tests 100 and 092 pass on live (both roll back). Merged code: typecheck clean; tests shared 87, API 737, web 185;
PGlite 104 migrations, 101 of 101 SQL tests. Not checked in a browser on live; Ben's steps are in the Track B report, section 6.

## 2026-11-23 — `sql/106` applied to live (low stock pop-up)

**Objective.** Ben's yes (23 Nov) to apply the phase 1a migration.

**Actions Completed.** A rolled-back dry run of `sql/106_inv_low_stock_popup.sql` on live (no error). Then applied with
`npx supabase db query --linked -f` from the main checkout. Ran `sql/tests/103` and `sql/tests/092` on live. `sql/README.md` updated.

**Database / System Result.** Live (erp-live):
- `inv_stock_alert_states` has RLS on, and signed-in users can only read it.
- `inv_items.max_level` is readable.
- Anonymous users cannot call the pop-up functions.
- `core__next_work_start` is internal.
- No data changed. Companies without a saved work week use Sunday to Thursday, 09:00 to 17:00.

**Safety Status.** Tests 103 and 092 pass on live (both roll back). The screens use it only after Ben merges and deploys the branch.

## 2026-11-23 — Phase 1a: the low stock pop-up built

**Objective.** Build part A of the low stock plan, following the
[build plan](../plans/LOW_STOCK_POPUP_BUILD_PLAN.md) that Ben approved on 23 Nov. Ben's answers: "Remind me" and "Don't show again"
are not audited; an item with no supplier opens the order and asks for one; only people who can reorder see the pop-up; the company
sets its workdays and hours at the start ("tomorrow" = the next workday); people without purchase orders get "Ask for it".

**Actions Completed.**
- `sql/106_inv_low_stock_popup.sql`:
  - the company work week (`core_set_work_week`, owners and admins, audited; `core__next_work_start`)
  - `inv_items.max_level` with its read grant (`inv_set_max_level`, audited)
  - `inv_stock_alert_states` (RLS, own rows only, select-only grant)
  - `inv_snooze_low_stock`, `inv_mute_low_stock`, `inv_low_stock_popup` (the suggested quantity fills up to the maximum level, else
    the forecast, minus what is on order)
  - test `sql/tests/103_low_stock_popup.sql`
- API (`apps/api/src/modules/inventory/lowStock.ts`):
  - pop-up list, snooze, mute (`inventory.request.create`)
  - maximum level (`inventory.reorder.manage`)
  - `PUT /v1/core/org/work-week` (`core.org.manage`)
  - the session sends the work week; the item list sends `maxLevel` (with a fallback)
  - every new route answers 503 `not_set_up` before 106
- Web:
  - `components/LowStockPopup.tsx`: once each sign-in, and again on a new low stock alert in the bell
  - "Create purchase order" opens a filled draft (`lib/orderLink.ts`); with no supplier it asks for one. "Ask for it" opens a stock
    request.
  - Remind me (1 hour, next workday, next week); Don't show again
  - the work week card in Settings > General and in the company step of the setup wizard
  - a Maximum column on Reorder levels
  - Arabic for every new text

**Database / System Result.** `sql/106` applied to live (see the entry above).

**Safety Status.**
- Local PGlite, all 103 migrations: 100 of 100 SQL tests pass (103 is new; 106 reruns cleanly).
- typecheck is clean. Tests: shared 82, API 715 (7 skipped), web 181. biome ci shows 0 errors.
- Not checked in a browser.
- Not done yet:
  - the "Suggested" reorder point column (plan: a second step)
  - the end-to-end test pop-up → draft → save → approval (the pop-up is off in the demo build that CI uses; it needs a test on a
    real build)

## 2026-11-23 — `sql/105` applied to live (Arabic warehouse names)

**Objective.** Ben's yes (23 Nov) to apply the Track A migration for Arabic warehouse names.

**Actions Completed.** A rolled-back dry run of `sql/105_inv_warehouse_name_ar.sql` on live (no error). Then applied with
`npx supabase db query --linked -f` from the main checkout. Ran `sql/tests/102` and `sql/tests/070` on live. `sql/README.md` updated.

**Database / System Result.** Live (erp-live): function `inv_set_warehouse_name_ar` added. Anonymous users cannot call it. No
data changed.

**Safety Status.** Tests 102 and 070 pass on live (both roll back). The screens use it only after Ben merges and deploys the
branch; until then nothing calls it.

## 2026-11-23 — Track A, batch 2: more audit fixes (`sql/105`)

**Objective.** The master chat's standing order (Ben, 23 Nov): finish the audit's P1/P2 fixes that are not invoice printing (Track B)
or the Bellvox look (Track C), smallest first. The demo data clean-up is dropped (new demo companies come in phase 2d).

**Actions Completed.**
- Wording: plain subtitles (no FEFO, cycle counts, goods receipt posts...); the alert columns say "Send again after" and "Times
  sent"; the page titles match the menu (Requests, Transfers, Counts, Adjustments).
- Reorder levels: one "Save changes (n)" button; an empty level reads "Not watched".
- Prices: tabs (Price lists, Customer groups, Markup) and one short subtitle.
- Arabic (top-15 #10): in Arabic mode, the Arabic names of items and units show (`lib/names.ts`). Warehouses get an Arabic name
  that can be changed: `sql/105_inv_warehouse_name_ar.sql` (`inv_set_warehouse_name_ar`, owners and admins, audited) and test 102.
  The API sends `nameAr`; PUT returns 503 `not_set_up` before 105. The Add and Edit warehouse forms ask for the Arabic name.
- Stock on hand: the Reorder level and Batch tracked columns are hidden (still searched and exported).
- Home: the profit figure names its month.
- Decisions taken with the recommended default (no plan gave another): titles follow the menu labels; on Prices the first tab is
  Price lists; the profit card keeps one figure per month (merging the two profit screens, top-15 #15, waits for the menu work).

**Database / System Result.** `sql/105` applied to live (see the entry above).

**Safety Status.** Local PGlite, all 102 migrations: 99 of 99 SQL tests pass (102 is new; 105 reruns cleanly). typecheck is clean.
Tests: shared 82, API 704 (7 skipped), web 178. biome ci shows 0 errors. The migration and doc-link checks are OK. Not checked in a
browser. Before 105 goes to live: Ben's yes, a rolled-back dry run, then test 102 on live.

## 2026-11-23 — `sql/104` applied to live (alert notifications open their page)

**Objective.** Ben's yes (23 Nov) to apply the Track A migration so alert notifications (low stock, expiry, overdue invoices,
running out, losing money) open their page.

**Actions Completed.** Rolled-back dry run of `sql/104_alert_notification_target.sql` on live (no error), then applied with
`npx supabase db query --linked -f` from the main checkout. Ran `sql/tests/101` and `sql/tests/092` on live. `sql/README.md` updated.

**Database / System Result.** Live (erp-live): trigger `msg_outbox_alert_target` on; existing alert messages and notifications
backfilled (0 alert messages left without a target); `authenticated` cannot call `msg__alert_target()`.

**Safety Status.** Tests 101 and 092 pass on live (both roll back). The web change that uses the target (the bell, commit dc1e560)
is on the branch only until Ben merges and deploys; until then the bell ignores the new target (no harm).

## 2026-11-23 — Track A: audit bugs and quick fixes (branch `fix/track-a-audit-bugs`)

**Objective.** Bellvox roadmap phase 0 and the Track A bug list (Ben, 23 Nov): fix the real bugs of the
[UX audit of 20 Nov](../planning/2026-11-20-ux-audit.md) and the quick P1 items of its top 15, except invoice printing (Track B)
and the new look (Track C, on hold).

**Actions Completed.**
- Phase 0 (earlier commits on the branch): home tiles open Money owed (`/finance/owed`) and Sales by product
  (`/finance/product-sales`, new `GET /v1/finance/product-sales`); alert notifications open their page (`sql/104`, test 101);
  an expired batch shows "Expired" in All batches.
- History and audit log: money shows as money, not minor units; quantities without ".000"; one row per reminder sent to several
  managers ("to 2 people"; the OUT-0376 "double" reminder was one per manager, checked read-only on live). Display side only
  (`apps/web/src/lib/auditText.ts`), so old rows read right; the CSV keeps the raw text.
- Approve and Reject hidden on one's own note, request, transfer, count, adjustment or purchase order unless the person may approve
  their own. The session sends `mayApproveOwn` (rule of `core__sole_approver`, sql/063, 077); the database still decides.
- Paging: list routes take `?offset=` (`apps/api/src/lib/paging.ts`); "Load more" on stock requests, stock ledger, sales and purchase
  orders, journal and notifications.
- Date boxes follow the company date format (`components/DateInput.tsx`), on every screen except the sales invoice form
  (`CustomerInvoices.tsx`, Track B's file).
- Prices page: each task in its own card (no overlap). Suppliers and customers lists: 5 columns, the rest under Edit.
- Notifications: first line, "+ N more", money, quantities and dates formatted. Home: only the most urgent card says
  "Action required". Arabic for every new text (`lib/i18nUxAudit.ts`, machine drafts).

**Database / System Result.** `sql/104` applied to live (see the entry above). No other migration in this batch.
One read-only query on live (reminders of OUT-0376).

**Safety Status.** typecheck clean (against this worktree's own shared package: `node_modules/@erp` junctions inside the worktree
point to its own `apps/` and `packages/`; remove them before deleting the worktree); tests: shared 82, API 704 (7 skipped), web 178;
biome ci 0 errors; doc link and migration checks OK. Not checked in a browser. Still open: the sales invoice page (void button and
text, its date box) waits for Track B; demo data clean-up needs Ben's yes (live data); Arabic for units and warehouse names needs a
migration.
## 2026-11-23 — Invoice printing, step 1c built (`sql/103`, not applied)

**Objective.** Track B of the Bellvox roadmap (Ben, 23 Nov): print, PDF and send invoices in Arabic on the company's own look.
Ben's decisions: PDF made in the browser for now; digits a company choice (Western by default); links work until the invoice is
voided and can be switched off; the company chooses how "Send" works; Arabic by default; DRAFT mark until issued; issued is locked
forever; numbers per type and year. Also, from the master chat (UX audit): no Approve or Reject on your own note unless the database
allows it, clearer Void wording, and the invoice date shown in the company's date format.

**Actions Completed.** `sql/103_sales_invoice_printing.sql` and `sql/tests/100_sales_invoice_printing.sql` (details in
`sql/README.md`); `sql/tests/018`, `024`, `031`, `036` updated (new numbers; 024 and 036 move an issued invoice's date inside their
rolled-back fixture with `erp.allow_issued_fix`, which only a database-owner session can use, proved by test 100 P3h). Shared:
`docPrint.ts` (types, digits, amounts, the ETA layout through the existing ETA builder), two permission keys. API:
`modules/sales/printing.ts`, `modules/core/docSettingsRoutes.ts`, `lib/invoiceLinks.ts`, public `GET /i/:token` in `index.ts`
(anon client, same pattern as `/r/:token`; no master key, no `/v1` exception). Web: `modules/sales/print/*` (A4 print view with
three layouts, PDF with html-to-image and jspdf, both MIT, loaded only on demand; print and send page; draft list; public page),
`modules/core/settings/DocumentSettings.tsx`, own stylesheet `print.css`, Arabic in `lib/i18nPrinting.ts`; small edits in
`CustomerInvoices.tsx` (create saves a draft), `InvoiceNotes.tsx` (Print link; own-note buttons), `noteMath.ts`, `registry.tsx`,
`i18nNav.ts`, `main.tsx`, `e2e-workflows/credit-note.e2e.ts` (number pattern). Plan section 13 records the decisions.

**Database / System Result.** None on live. Nothing deployed.

**Safety Status.** Local PGlite (`.temp/pglite-sql-tests.mjs`, not in git): all 101 migrations, 103 run a second time, 98 of 98 SQL
tests. Typecheck clean (shared, API, web, against this worktree's packages); tests: shared 87 (1 skipped), API 721 (7 skipped), web
165; `biome ci` 0 errors; web build OK; migration check OK. Not checked: in a browser (print, PDF, the WhatsApp and email hand-off,
Arabic layout on paper), the public link on the deployed site, and the e2e workflow tests (they run in CI). Before live: Ben's yes,
merge, a rolled-back dry run of 103 on live, then apply via the Supabase CLI and run test 100 there. Not built yet: sending from the
company's own WhatsApp or email (needs an approved Meta template), PDF letterheads, the PDF fingerprint. The worktree has
`node_modules/@erp/*` junctions to its own packages: remove the junctions (not their targets) before deleting the worktree.

## 2026-11-23 — HR & payroll app link: live state checked (`sql/102`)

**Objective.** Close the HR app link, phase 1: record what is live, since the worklog still said `sql/102` was not applied.

**Actions Completed.** Read-only checks only. `sql/README.md`, the checklist and the plan now say live.

**Database / System Result.** Live (ggoerp), read-only query: 4 HR tables with RLS, `hr_app` allowed in `core_integrations`,
signed-in users cannot read `hr_employees.work_email` or call `hr__sync_due`; 0 `hr_app` connections, People switched on for 0
companies, 0 `hr.*` audit rows. Deployed API: `POST /webhooks/hr-app` with no headers answers `{"handled":"ignored"}`;
`GET /v1/hr/employees` without sign-in answers 401. The migration was merged in PR #93; the main chat's notes say it was applied
23 Nov, but no worklog entry names that run or its dry run.

**Safety Status.** Nothing changed on live. Still open: the first real connection (needs the HR app team's staging address and an
ERP key), switching People on for a test company, a browser check of the People screen and the HR app card, Ben's review of the
Arabic (`apps/web/src/lib/i18nPeople.ts`), phase 2 (payroll) plan.

## 2026-11-20 — HR & payroll app link, phase 1 built (`sql/102`, not applied)

**Objective.** Ben approved the HR app plan (20 Nov): master-key files `lib/hr/hrWebhook.ts` and `jobs/hrSync.ts`, the webhook route
without a permission check, v1 connecting with a per-company ERP key (OAuth later), People visible to every member, sync every 15
minutes. Build the ERP side so the HR app team can test against it.

**Actions Completed.** `sql/102_hr_app_link.sql` (provider `hr_app`; `hr_units`, `hr_employees`, `hr_sync_state`,
`hr_webhook_events` with RLS, revoke all, select-only grants, column grants hiding work email, link and dates from members;
`hr_directory`, `hr_request_sync`, `hr_link_employee`, `hr_unlink_employee`, `hr_map_branch`, all audited; service-role sync and
webhook functions; `core_save_provider_fields` from 056 and `core_save_integration`, `core__provider_fields` from 082 recreated with
only the hr_app additions). Test `sql/tests/099_hr_app_link.sql`; `sql/tests/092` lists the hidden columns. API: HR client and
signature check, signed webhook `POST /webhooks/hr-app` (company found by our connection id only, HMAC-SHA256 over timestamp and body,
five-minute window, replays refused), 15-minute sync job (pages, cursors, daily full read, webhook self-registration), Check
connection for the HR app, People routes; `API_PUBLIC_URL` added to wrangler vars. agents.md and `boundaries.test.ts` list the two
new master-key files, and a new guard stops any route importing them. Web: People screen, HR app card (Settings → Integrations →
HR and payroll), Arabic (machine draft). Contract moved to `documentation/plans/hr-app/` (master chat review).

**Database / System Result.** None on live. `sql/102` is written and tested locally only; nothing deployed.

**Safety Status.** Local PGlite, all 100 migrations: 97 of 97 SQL tests (099 new; 102 applied twice to prove rerun-safety); typecheck
clean (api, web, shared, against this worktree's shared package); tests: API 699 passed (7 skipped), web 159, shared 82; biome ci 0
errors; migration and link checks OK. Not checked in a browser. Before live: Ben's yes, a rolled-back dry run of 102 on live, then
apply via the Supabase CLI; switch on the People app per company; the HR app team's staging address to test the read API.

## 2026-11-20 — HR app integration: OAuth connect, flow diagrams, payroll (no migration)

**Objective.** Ben (20 Nov): setup should be one click (OAuth), the contract should explain the ERP and show with diagrams how the
two apps talk and what each exposes; the app is an HR and payroll app and is not built yet.

**Actions Completed.** Contract rewritten as draft 2 ([contract](../plans/hr-app/CONTRACT.md)): About the ERP; overview
diagram; table of what each side exposes and what is never exchanged; Connect with OAuth 2.0 + PKCE (authorize, token with rotating
refresh tokens, revoke) and a webhook-subscription API that returns the signing secret; everyday sync diagram; payroll phase 2 with
an accounting-status call back to the HR app. OpenAPI copy rewritten to match (checked that it parses). Plan updated (connect
routes and functions, `hr_oauth_states`, decision D3 now a new Worker secret `HR_APP_CLIENT_SECRET`, D6 OAuth). Earlier Ben
answers recorded: D2 yes, staff directory for members, sync every 15 minutes. The contract and OpenAPI files are force-added
(`documentation/reference/` is git-ignored for third-party material; these are our own writing).

**Database / System Result.** None. Nothing built, applied or deployed. Shareable page for the HR app team published (private to Ben).

**Safety Status.** Documentation only; link check passes. Waiting for Ben: D1 (master-key files), D3 (new Worker secret).

## 2026-11-19 — HR app integration: plan and contract v1 (no migration)

**Objective.** Ben (19 Nov): connect the ERP to a separate HR app built by a colleague's team, treated like Shopify / Bosta / Paymob;
we write the contract they build from.

**Actions Completed.** Plan [HR_APP_INTEGRATION_PLAN.md](../plans/HR_APP_INTEGRATION_PLAN.md) (scope, tables `hr_units`,
`hr_employees`, `hr_sync_state`, `hr_webhook_events`, functions, permissions, sync job, webhook security, tests, rollout,
decisions D1-D5 for Ben, phase 2 sketch). Contract [hr-app-integration-contract.md](../plans/hr-app/CONTRACT.md)
(read-only API under `/erp/v1`, cursor pagination with `updated_since` and tombstones, error shape, HMAC-SHA256 webhooks over
timestamp + raw body with a worked example, retries, versioning, test checklist). Checklist and reference index updated.
Numbers reserved if approved: `sql/102`, SQL test 099.

**Database / System Result.** None. Nothing built, applied or deployed.

**Safety Status.** Documentation only; link check by hand. Waiting for Ben's approval of the plan and decisions D1-D3 (new
master-key files, one webhook route without a permission check, two new per-company Vault secrets) before any build.

## 2026-11-20 — Bellvox meeting: decisions and plans (documents only)

**Objective:** Chris (Bellvox) said the ERP is not ready to sell. The look is messy, and some features that buyers ask for are
missing. Ben answered 11 rounds of questions. We wrote the answers down and made plans.

**Actions Completed:**
- `documentation/planning/2026-11-20-bellvox-meeting-discussion.md`: what Chris said and every decision.
- `documentation/plans/BELLVOX_READINESS_ROADMAP.md`: the order of work. First: low stock, new look, invoice printing, scanning.
- Four plans: `UX_BRAND_PLAN.md`, `INVOICE_PRINTING_PLAN.md`, `SCANNING_PLAN.md`, `LOW_STOCK_AND_EXPIRY_PLAN.md`.
  The invoice plan explains how to test ETA without its portal.
- `documentation/planning/2026-11-20-grant-business-questions.md`: 10 business questions for Grant.
- Licences checked on the code hosting site: n8n, Windmill and Automatisch cannot be used. React Flow, Gotenberg and ZXing can.
  docxtemplater: check its licence before use.
- Bug found: two home tiles open the wrong page (see the UX plan, quick fixes).
- Ben asked for plain writing, so all these documents use short sentences (ASD-STE100 style, about half the time).
- `plans/README.md` and `checklist.md` link to the new plans.

**Database / System Result:** none. No code and no migration changed.

**Safety Status:** documents only. All plans are drafts. Ben must approve them. Migration numbers are "the next free number when we
build" (the HR app work uses 102 and test 099).

## 2026-11-19 — Presentation check on live, small Arabic fixes (no migration)

**Objective:** Ben presents today: test the slices on erp-live (Claude in Chrome, owner Chris, Demo Cosmetics Factory, Arabic).

**Actions Completed:**
- Tested on live: hand cream given "box = 12" (buying and selling) and "selling in: box"; a new sales order line started in boxes,
  3 boxes at 120.00 showed "= 36 piece at 10.00" and VAT 360.00 + 50.40 = 410.40; saved as SO-0331 ("3 box (36 piece)", "120.00 per
  box", "Total before VAT"); a purchase line in boxes took the supplier's last cost × 12, warned that 100.00 a box is saved as 99.96,
  and refused 1.3 boxes; home, item groups, prices, VAT summary, balance sheet and reorder levels ("139.029 l") all load.
- Fixed: the new audit actions read "أمر units طقم" (no phrase, so "set" became "طقم"): phrases added for the unit actions; the
  balance sheet date was labelled with the on/off word ("مفعّلة"): now "As at" / "في تاريخ"; unit names show in the reader's language
  on orders, invoices, the order form and the item's Units tab ("box" reads "علبة").

**Database / System Result:** none. Typecheck and web tests (157) pass.

**Safety Status:** labels only. Test data left: SO-0331, unit "box" and the selling default on hand cream (Demo Cosmetics Factory).

## 2026-11-19 — On-prem step 1: the API on Node and a first Docker Compose package (no migration)

**Objective:** start the [on-prem plan](../planning/2026-11-19-on-prem-deployment-plan.md) without waiting for Joe's remaining
answers (Ben, 19 Nov). Joe confirmed customers' servers will have the internet.

**Actions Completed:**
- `apps/api/src/node.ts`: the same Hono app served by Node's own HTTP server (no new package); settings from environment variables;
  in-memory rate limiters with the Worker's limits; the 5-minute job on a timer (`CRON_DISABLED=1` turns it off); the client address
  is always taken from the proxy, never from a client-sent header. Test `apps/api/test/node_entry.test.ts` (real HTTP).
- Bundled with esbuild into one file and run with plain Node on this Windows machine: `/health` answers `env: onprem`, a signed-out
  `/v1/core/session` gets 401.
- `scripts/onprem/`: Docker Compose (Supabase Postgres, GoTrue, PostgREST, the API, the web app behind Caddy, nightly backup),
  Caddyfile routes, Dockerfiles, backup script, settings template, README.

**Database / System Result:** none. The Docker package has **not been run**: no Docker on this machine; a Linux test server was
requested from Joe. Lint, typecheck and API tests (664) pass.

**Safety Status:** new files only; the Worker and the cloud deployment are unchanged.

## 2026-11-19 — Units on order lines, master data slice D (`sql/101`)

**Objective:** buy and sell in other units (a box of 12) while stock stays in the base unit (Ben's 18 Nov email promise). Ben's
decisions, 19 Nov: buying and selling documents only; prices from the piece price; a default buying and selling unit per item; whole
pieces only; lines stored in base units plus the typed unit ([ADR-0006](../architecture/decisions/ADR-0006-line-units-stored-in-base.md)).

**Actions Completed:**
- `sql/101_doc_line_units.sql`: `unit` and `unit_factor` on `sal_order_lines` and `pur_order_lines`; default buying and selling units on
  `inv_items` (with their column read grant); `inv_set_item_default_units`, `sal_set_order_line_units`, `pur_set_order_line_units`
  (audited; only while the order has not moved; whole base units unless the base unit is a measure). Test `sql/tests/098`.
- API: `GET /v1/inventory/item-units` (every item's units and defaults), `PUT /v1/inventory/items/:id/default-units`; sales and
  purchase order create accept `lines[].unit` and record it (`lib/lineUnits.ts`; a failure keeps the order in base units and is returned
  as `unitsError`); order reads return `unit` and `unitFactor` (and still work before `sql/101`).
- Web: unit picker on new order lines (starts in the item's default unit; a suggested price follows the unit; shows "= 36 piece at
  10.00 each" and any rounding before saving); orders and sales invoices show "3 box (36 piece)" and the price per box; the item's
  Units tab can now add and remove units and set the default units (until now units could only be added through the API); reorder
  levels show quantities with their unit and the "reserved" text is translated (Ben's walkthrough comment). Arabic for all new text.

**Database / System Result:** `sql/101` applied to live 19 Nov via CLI (by Claude): new_columns 6, users_read_defaults true,
anon_sets_units false, users_call_internal false. Tests 098 and 092 on live: ALL TESTS PASSED (rolled back). Local: 96 of 96 SQL tests;
typecheck, tests (shared 82, API 660, web 157) and lint pass.

**Safety Status:** additive columns and new functions only; existing lines unchanged (no unit = base unit). Not done in this slice:
supplier bills and goods receipts still show quantities in base units only.

## 2026-11-19 — Owner walkthrough display fixes (no migration)

**Objective:** fix four display problems found in the owner walkthrough on live (Claude in Chrome, Demo Cosmetics Factory, 19 Nov).

**Actions Completed:**
- VAT mismatch on a supplier bill showed both amounts in minor units ("(250) … (168)"). `apps/api/src/lib/rpc.ts` now answers a plain
  sentence (`VAT_MISMATCH_MESSAGE`) with its Arabic in `i18nErrors.ts`; test in `rpc_messages.test.ts`. On the bill form the error now
  shows next to the "Record purchase invoice" button, not at the top of the page (`SupplierInvoices.tsx`).
- Tick boxes and radio buttons took the full width of their row (the "Deduct this VAT" box showed as a long bar): `styles.css` gives
  them their own width.
- Drop-downs inside tables were forced to capitals ("Test Rate (14%)", "Goods And Services"): the `text-transform` is removed from
  `td select` (no table drop-down shows raw lowercase values).
- The sales order said "Total" without saying whether VAT is in it: it now says "Total before VAT" or "Total including VAT", from the
  company's VAT setting (`SalesDemo.tsx`), with Arabic.

**Database / System Result:** no database change. Typecheck, tests (shared 82, API 659, web 151) and lint pass.

**Safety Status:** display and message changes only.

## 2026-11-18 — Codex audit fixes 1, 2, 4, 5, 6, 11, 12 (`sql/100`)

**Objective.** Ben decided (18 Nov) to fix these findings of documentation/planning/2026-11-18-codex-audit-findings.md, after slice B. Findings 8-10 (Design Lab) are with the UI chat; 7 (pinning GitHub Actions) waits for the deployment chat; 3 was already closed (097 live).

**Actions Completed.**
- 1+2: `sql/100` redefines `pur__record_supplier_price`: a transaction lock on the supplier + item + currency key before reading; the conflict update refuses an order replacing a bill; a history row whenever cost, source kind, number or id changes. Test `sql/tests/097`; `093` P9a now expects the order-to-bill change at the same cost to be audited.
- 4: `OrgPicker.tsx`: a failed invitations lookup shows "try again" and never sends a new person to create a company (no auto-open either).
- 5: `lib/authErrors.ts` maps the sign-in service error codes to our own Arabic/English messages (general message otherwise); used in SignIn, SetPassword and OrgPicker; three plain English messages translated. Tested.
- 6: `requirePermission` marks itself; `apps/api/test/route_permissions.test.ts` proves every /v1 route checks a permission or is one of three documented exceptions (also in agents.md).
- 11: `ci-deploy.yml` skips the screen smoke test on documentation-only pull requests (pushes to main run everything).
- 12: README and checklist status (001-099 live, 100 pending); duplicate root `AUDIT_FINDINGS.md` removed (the linked copy stays in documentation/planning).

**Database / System Result.** `sql/100` applied to live 18 Nov by Claude (CLI) after the merge: takes_key_lock true, users_can_call false; tests 097 and 093 passed on live (rolled back).

**Safety Status.** Local PGlite, 98 migrations: 95 of 95 SQL tests. Typecheck clean; API 658, web 151 tests pass; biome ci 0 errors; migration and link checks OK.

## 2026-11-18 — Supplier and customer item codes, master data slice B (`sql/099`)

**Objective.** Slice B of the [master data plan](../plans/MASTER_DATA_PLAN.md), assigned by Ben through the master chat (18 Nov). Decisions:
only owners and admins add, change or remove a code; one code per item per supplier or customer; "Their code" on purchase orders, bills
and invoices when a line has one.

**Actions Completed.** `sql/099_inv_party_item_codes.sql`: `inv_party_item_codes` and the set / remove / find functions (audited, owners
and admins write, members read). `sql/tests/096_inv_party_item_codes.sql` (new). Permission `inventory.party_codes.manage` (owners and
admins). API (`apps/api/src/modules/inventory/partyCodes.ts`): `GET /v1/inventory/party-item-codes` (by item or by party),
`GET /party-item-codes/find`, `PUT /items/:id/party-codes`, `DELETE /items/:id/party-codes/:partyType/:partyId`. Web: "Supplier and
customer codes" on the item page; new purchase and sales orders search items by the chosen party's codes and show them beside ours; a
"Their code" column on the purchase order, bill and invoice pages (also when they are printed from the browser), only when a line has a
code. Arabic machine drafts in `i18nMasterData.ts`. Not done: there are no separate supplier or customer pages yet, so the codes are not
listed from the party's side; the bill and invoice forms pick order lines, not items, so they only show the codes.

**Database / System Result.** None. Not applied to live; the master chat applies it after the merge.

**Safety Status.** Local SQL run (PGlite, all 97 migrations, 099 applied a second time): 94 of 94, including 096 (one code per item and
party, unique per party case-insensitively, same code at another party allowed, lookup, remove frees the code, wrong or foreign party
refused, members read but cannot write, audit count, isolation, no direct writes) and guard 092. Typecheck clean; tests: shared 82, API
655 (new `party_item_codes.test.ts`), web 148 (new `PartyCodes.test.ts`). `biome ci .`: 0 errors. Not viewed in a browser.

## 2026-11-18 — Walkthrough fixes A1-E1 (Ben decided the plan; `sql/098`)

**Objective.** Ben's walkthrough notes of 18 Nov, fixed as he decided them in .temp/fix-plan-18nov.md (B1, B2 chosen; A, C, D, E from his notes; A1 after confirming that Egypt's standard is prices before VAT).

**Actions Completed.**
- A1: sales order price label says before or including VAT; each line shows before-VAT, VAT and total as typed (shared `vatLine` maths); "Sales prices include VAT" explained with a worked example and confirmed before it is switched on.
- B1: "Default rate for new items and invoice lines" label, explanation and a Default badge. B2: a VAT step in the setup wizard (owners): creates 14% (default), 0% export and Exempt, switches VAT on from a date, through the existing routes.
- C1: item group form opens under its row; main groups bold, indented tree; "Add main group". C2: Inventory settings page for the item code rule, linked from Item groups. C3/C4: the item group picker offers only groups without sub-groups, under their main group; `sql/098` enforces it (items only in leaf groups; no sub-groups under a group holding items), tests 094 and 090 (SQL reused from the dropped slice branch after review).
- D1: statement section headings, subtotals and totals styled; aligned digits. E1: inventory action cards get a symbol and colour per kind.

**Database / System Result.** `sql/098` applied to live 18 Nov by Claude (CLI) after PR #76 merged: anon_creates_groups false, create_item_versions 1, items_in_heading_groups 0, users_set_group true; tests 094 and 090 passed on live (rolled back).

**Safety Status.** Local: typecheck clean; tests shared 82, API 647, web 146; PGlite 96 migrations with tests 090-094 passing; biome ci 0 errors; migration check OK. Not checked in a browser.

## 2026-11-18 — Prices, master data slice C (`sql/097`)

**Objective.** Slice C of the [master data plan](../plans/MASTER_DATA_PLAN.md), started after Ben approved slice A on live (18 Nov). Decisions:
a new purchase price only suggests; price lists per customer group, with a customer groups table.

**Actions Completed.** `sql/097_sal_prices.sql`: `pur_supplier_prices` (last cost per supplier, item and currency; written by triggers on new
bill lines, and on purchase order lines while that supplier and item have no bill price yet; audited when the cost changes; a purchase never
changes a sales price); `sal_customer_groups` and `sal_customers.customer_group_id`; `sal_item_prices` (one sales price per item and currency;
"includes VAT" copied from the company setting when saved); `sal_price_lists` per customer group and currency with from/to dates (never two
overlapping lists for a group) and `sal_price_list_items`; functions for groups, assigning a customer, item and list prices and the optional
markup (owners and admins), `sal_prices_for` (list price for the group on the date, else the item price) and `sal_item_price_info` (sales
price, list prices, supplier costs, suggestion = latest cost plus markup). `sql/tests/093_sal_prices.sql` (new). Permissions
`sales.prices.read` (everyone), `sales.prices.manage` and `purchasing.prices.view` (owners and admins). Review fix (master chat, 18 Nov):
supplier costs reveal margins, so `pur_supplier_prices` is readable by owners and admins only (its own policy) and `sal_item_price_info`
returns costs and the cost-based suggestion only to them; members and viewers still see sales and list prices. API: `apps/api/src/modules/sales/prices.ts`
(customer groups, `PUT /customers/:id/group`, item price and price info, price lists and their items, `PUT /price-settings`,
`GET /prices`), `GET /v1/purchasing/supplier-prices`; the customer list carries `customerGroupId` and falls back before 097. Web: Sales →
Prices (groups, customer group, price lists and their items, markup); a Prices box on the item page (sales price, supplier costs, "Use
suggestion"); new sales and purchase orders fill empty prices with the customer's price or the supplier's last cost, still editable. Arabic
machine drafts in `i18nMasterData.ts`. Not done (plan items left for later): prices per unit (slice D), no change to `sal_create_order`
(the typed price is saved as before), and a price saved before the company switched "prices include VAT" keeps its old meaning (shown as
"includes VAT" or not) instead of being converted.

**Database / System Result.** None. Not applied to live. The master chat applies it (dry run first).

**Safety Status.** Local SQL run (PGlite, all 95 migrations, 097 applied a second time): 91 of 91, including 093 (order then bill price,
order never replaces a bill price, suggest only with markup 20% on 105.00 = 126.00, list choice by group and date, fallback to the item
price, no overlapping lists, in-use group delete refused, roles, members and viewers see no costs, audit counts, isolation, no direct writes, includes-VAT copied). The guard
test `092_column_grants.sql` from `ci/guards` also passes with 097 (run locally, not committed here). Typecheck clean; tests: shared 82,
API 647 (new `sales_prices.test.ts`), web 146. `biome ci .`: 0 errors. Not viewed in a browser.

## 2026-11-17 — Item groups and item codes, master data slice A (`sql/095`)

**Objective.** Slice A of the [master data plan](../plans/MASTER_DATA_PLAN.md), approved by Ben on 17 Nov (order A → C → B → D; groups
optional, required only under the "group codes" rule; codes never change once used; a moved item keeps its code).

**Actions Completed.** `sql/095_inv_item_groups.sql`: `inv_item_groups` (tree, code unique among live siblings, no cycles, soft delete
refused while in use, RLS member read, writes revoked); `inv_items.group_id`; the company rule `item_code_rule` in organization settings
(typed / prefix / group, separator `-` `.` `/`, digits; with no rule saved a company with a sql/075 format keeps "prefix", others "typed",
so nothing changes for existing companies); functions to create, change, move and delete groups and to set the rule (owners and admins),
put an item in a group (members too, code kept), read the rule and the next code; `inv_next_sku()` keeps its signature;
`inv_create_item` gains `p_group_id` (last, optional) and fills a blank code under the prefix or group rule. Every change is audited in
the same transaction. `sql/tests/090_inv_item_groups.sql` (new). Permission `inventory.groups.manage` (owners and admins). API
(`apps/api/src/modules/inventory/groups.ts`): `GET/POST /v1/inventory/item-groups`, `PUT/DELETE /item-groups/:id`,
`PUT /item-groups/:id/parent`, `PUT /items/:id/group`, `GET/PUT /item-code-rule`; items carry `groupId`. The item list falls back to its
old columns and item creation sends `p_group_id` only with a group, so both keep working before 095 is applied; the new routes answer 503
`not_set_up` until then. Web: Inventory → Item groups (tree, add, sub-group, edit, move, remove, the code rule); group picker on Add item
(fills the next group code) and Edit item. Arabic machine drafts in `apps/web/src/lib/i18nMasterData.ts` (for Ben's review). Assumption:
the SKU stays not editable (sql/062), which is what keeps codes fixed; no separate "used on documents" check was needed.

**Database / System Result.** Dry run on live by Claude via CLI (rolled back): `groups_rls_on` true, `create_item_versions` 1,
`items_with_group` 0. **Applied to live 17 Nov by Ben via CLI:** `groups_rls_on` true, `users_can_insert_groups` false,
`users_can_truncate_groups` false, `users_create_items` true, `anon_creates_groups` false, `create_item_versions` 1. Test 090 on live:
ALL TESTS PASSED (everything rolled back). Slice C waits for Ben's approval of A on live.

**Safety Status.** Local SQL run (PGlite, all 93 migrations, 095 applied a second time to prove rerun-safety): 89 of 89 pass, including
090 (tree, `10-03-007`, group required, code kept on move and re-code, no cycles, in-use delete refused, roles, audit counts, isolation,
no direct writes, prefix rule unchanged). Typecheck clean; tests: shared 82, API 617 (new `inventory_groups.test.ts`), web 146 (new
`i18nMasterData.test.ts`). `biome ci .`: 0 errors. Not viewed in a browser.

## 2026-11-17 — Supplier credit and debit notes (`sql/094`)

**Objective.** VAT plan section 16 (Ben: "go"; long term: data model ready for returned goods, money first). Removes the VAT summary's
"excludes supplier credit notes" gap.

**Actions Completed.** `sql/094_pur_supplier_notes.sql` (tables, request / decide / cancel functions with the D1/D1c self-approval rule,
posting on approval, `pur__bill_due`; payment check, owner insights and VAT summary recreated from their latest versions, checked identical
by script). `sql/tests/089_pur_supplier_notes.sql` (new); `085` updated. Permissions `purchasing.notes.read|create|approve` (members create).
API: `GET/POST /v1/purchasing/supplier-invoices/:id/notes`, `POST /v1/purchasing/notes/:id/approve|reject|cancel`; bill detail returns
`creditedMinor`, `debitedMinor` and each line's `billLineId`; open items net bills of approved supplier notes. Web: notes section on the bill
page; payments against a bill use the amount after notes. Arabic drafts.

**Database / System Result.** Dry run on live (rolled back): `tables_with_rls` 3. Applied to live by Ben via CLI; the output was cut off, so
a read-only check by Claude afterwards: 3 tables with RLS, `users_submit` true, `anon_submit` false, the VAT summary includes supplier
notes. Tests 089 and 085 on live: ALL TESTS PASSED (everything rolled back). PR #67.

**Safety Status.** Local SQL run (PGlite, all 92 migrations): 88 of 88. Typecheck clean; tests: shared 82, API 599, web 144. `biome ci .`:
exit 0. Not verified: dry run on live, browser. Returned goods (stock out to the supplier) are not switched on.
## 2026-11-17 — Browser test of the VAT screens on live (write-through, Test 2)

**Objective.** Ben: "you do testing". Check the VAT screens on live with real saves, then put the company back as it was.

**Actions Completed.** In company "Test 2" (Ben's session; the organization switcher offered no other company): added a VAT rate
(14%, V009, default); switched VAT on (start defaulted to 1 Nov); recorded expense EXP-0003 (114.00 with 14.00 VAT, e-invoice number
and a 9-digit tax number: deductible); checked the expense page (VAT deducted, reference, audit line), the VAT summary (credit 14.00)
and the close panel (books 14.00 = documents: the posting to 1811 works on live). Then voided EXP-0003, switched VAT off and removed the
rate. Found and fixed: the summary said "VAT registered from" after VAT was switched off (the start date is kept for the next switch-on).
Confirmed live: no "−EGP 0.00", no close panel when VAT is off; part 5's switch is deployed.

**Database / System Result.** Test 2 is back to VAT off with no rates; left behind by design: EXP-0003 (void, with its reversing entry),
the audit rows, and `settings.vat_from` = 2026-11-01 (used if VAT is switched on again).

**Safety Status.** Not tested in the browser: invoices and bills with VAT (Test 2 has no delivered order or received purchase order left
to bill), notes, closing a month (November has not ended). These are covered by SQL tests 082-088 on live.
## 2026-11-17 — VAT part 5: sales prices that include VAT (`sql/093`)

**Objective.** Part 5 of [VAT_PLAN.md](../plans/VAT_PLAN.md) (Ben: "do 5"): prices with VAT included, which also lifts the block on
Shopify with VAT (Shopify prices include VAT).

**Actions Completed.** `sql/093_vat_prices_include.sql`: owner setting `prices_include_vat` (`core_set_prices_include_vat`, audited);
invoice and note lines record `price_includes_vat`; the line trigger splits such prices per line; `sal_create_invoice`,
`sal_submit_note`, `core_set_vat` recreated from their latest versions with only these changes (copied and checked identical by script).
`sql/tests/088_vat_prices_include.sql` (new). Shared `vatLineInclusive` (+ known-answer test). API: lines return `priceIncludesVat`;
`PUT /v1/core/org/vat/prices-include`; `GET /core/org/vat` returns the setting. Web: the switch in Settings → VAT (owner), the note
preview and invoice price labels follow it. Arabic drafts.

**Database / System Result.** Dry run on live (rolled back): `invoice_lines` true, `users_can_set` true. Applied to live by Ben via CLI:
`invoice_lines` true, `note_lines` true, `users_can_set` true, `anon_can_set` false. Test 088 on live: ALL TESTS PASSED (everything rolled back).

**Safety Status.** Local SQL run (PGlite, all 91 migrations): 87 of 87. Typecheck clean; tests: shared 82, API 589, web 144.
`biome ci .`: exit 0. Not verified: dry run on live, browser; the rounding rule for inclusive prices is ours (to confirm).
## 2026-11-17 — An item's VAT rate without e-invoicing (`sql/092`)

**Objective.** First item of the VAT next steps (Ben: "start"): an item's own VAT rate (5%, exempt, export…) could only be set through
the e-invoicing item codes, so without that module every line took the company default.

**Actions Completed.** `sql/092_inv_item_vat_rate.sql`: `inv_set_item_vat_rate` (owner/admin, the company's live VAT rates only, null =
company default, audited once per change). `sql/tests/087_item_vat_rate.sql` (new). API: items return `vatRateId`;
`PUT /v1/inventory/items/:id/vat-rate`. Web: "VAT rate" in Edit item (shown when the company has VAT rates). Arabic draft.

**Database / System Result.** Dry run on live (rolled back): `users_can_set` true. Applied to live by Ben via CLI (its output was cut off;
a read-only check by Claude afterwards: the function exists, `anon_can_set` false). Test 087 on live: ALL TESTS PASSED (everything rolled back).

**Safety Status.** Local SQL run (PGlite, all 90 migrations): 86 of 86. Typecheck clean; tests: shared 81, API 587, web 144.
`biome ci .`: exit 0. Not verified: dry run on live, browser.
## 2026-11-17 — VAT part 4: settlement and carry-forward (`sql/091`)

**Objective.** Part 4 of [VAT_PLAN.md](../plans/VAT_PLAN.md) (section 15). Ben, 17 Nov: "build it now": every assumption (account code,
deadline, refund rule) can be changed later; the closing entries are ordinary journals.

**Actions Completed.**
- `sql/091_vat_settlement.sql`: role `vat_settlement` and account 2872 added to every chart and new charts (audited);
  `acc_vat_periods` and `acc_vat_payments` (RLS, member read, append-only, no direct writes); `acc_vat_month`; `acc_vat_close_month`,
  `acc_vat_record_payment`, `acc_vat_opening`, each creating a manual journal through `acc_save_journal` (approval by someone else, or
  posted directly by the owner / head accountant); `core_set_vat_return` (owner).
- `sql/tests/086_vat_settlement.sql` (new, 12 groups); `sql/tests/040` expects 41 accounts and 22 roles.
- API: `GET /v1/accounting/vat-months/:month`, `POST .../close`, `POST /v1/accounting/vat-periods/:id/payments`,
  `POST /v1/accounting/vat-opening`, `PUT /v1/core/org/vat/return`; `GET /core/org/vat` returns the return settings.
- Web: "Close the VAT month" panel on Finance → VAT summary (whole months, accounting on); return settings and opening balance in
  Settings → General → VAT (owner); role label; Arabic machine drafts.

**Database / System Result.** Dry run on live (rolled back): `tables_with_rls` 2, `charts_missing_settlement` 0. Applied to live by
Ben via CLI: 2, 0, `users_close` true, `anon_close` false. Test 086 on live: ALL TESTS PASSED (everything rolled back). Test 040 on
live (new chart counts): ALL TESTS PASSED (everything rolled back).

**Safety Status.** Local SQL run (PGlite, all 89 migrations): 85 of 85 SQL tests pass. Typecheck clean (shared, API, web); tests:
shared 81, API 585, web 144. `biome ci .`: exit 0. Not verified: dry run on live, the screens in a browser, the Arabic, the
accountant's answers (section 15).
## 2026-11-16 — New companies default to EGP again (`sql/090`)

**Objective.** Live's `organizations.default_currency` defaulted to `USD` (found while running test 085 on live), against `sql/001`
and agents.md (EGP). Ben: "existing companies keep everything", "yes write 090".

**Actions Completed.** `sql/090_core_default_currency_egp.sql`: sets the column default back to `EGP`. No existing company is changed.
Its final check shows the default and the companies per currency (information only).

**Database / System Result.** Dry run on live (rolled back): default `'EGP'::bpchar`. Applied to live by Ben via CLI: default now
`'EGP'::bpchar`; companies by currency EGP 12, USD 1. The USD one (read-only check) is the early "Test Organization" (27 Oct) with no
invoices, bills, expenses or stock moves; left as is (its owner can switch it in Settings).

**Safety Status.** Local run (PGlite, all 88 migrations): 84 of 84 SQL tests pass. A dry-run file (rolled back) is ready. Companies that
already use USD by mistake, if any, are a separate per-company decision (changing the currency of a company with documents is not safe).
## 2026-11-16 — VAT part 3: the VAT summary (`sql/089`)

**Objective.** Part 3 of [VAT_PLAN.md](../plans/VAT_PLAN.md) (Ben: "do it now"), with the review's must-haves (partial-deduction warning,
"excludes supplier credit notes").

**Actions Completed.**
- `sql/089_vat_summary.sql`: `fin_vat_summary(from, to)`, read only, owners and admins. Sales by rate, zero-rated (V001/V002) and
  exempt, invoices plus approved credit/debit notes by approval day; purchases by kind with deductible and non-deductible VAT (bill
  lines get their share of the printed VAT); output, input, due or credit; warnings; the documents behind each figure (up to 5000).
  Company currency only (others counted and warned).
- `sql/tests/085_vat_summary.sql` (new): known answer for one month (sections, totals 1360 / 1441 / credit 81, warnings, 9 documents,
  left-out documents, roles, isolation).
- API: `GET /v1/finance/vat-summary?from=&to=` (+ `format=csv`). Shared type `VatSummary`.
- Web: Finance → VAT summary (period, warnings, sales and purchase sections, totals, documents filtered by section with links, CSV,
  print); Arabic machine drafts.

**Database / System Result.** Dry run of `sql/089` on live (rolled back): `users_can_read` true, `anon_can_read` false. Applied to live by
Ben via CLI (same result). Test 085 on live first failed at S1a: the summary counted only the test's USD invoice. Cause, checked
read-only on live: **`organizations.default_currency` defaults to `USD` on live, but `EGP` in `sql/001`** (changed outside the
migrations; `bootstrap_organization` sets no currency). Not a fault in the summary (it counts the company currency only, by design). The
test now sets its companies to EGP; re-run on live: ALL TESTS PASSED (everything rolled back). PR #61. **Open for Ben:** decide whether live's default goes back to EGP
(agents.md: default currency is EGP) with a migration, or the repo records USD.

**Safety Status.** Local SQL run (PGlite, all 87 migrations): 84 of 84 SQL tests pass. Typecheck clean; tests: shared 81, API 576, web
144. `biome ci .`: exit 0. Not verified: dry run on live, the page in a browser, the Arabic, the Form 10 section names (accountant).

## 2026-11-16 — VAT rate screen, owner-only switch, Shopify block and the part 2 review fixes (`sql/088`)

**Objective.** Ben's decisions of 16 Nov (drop the automatic 14%, rate screen then VAT summary, keep the bill tolerance, owners only,
block Shopify with VAT) and the accountant's review of part 2 (non-deductible VAT into the cost of goods, "VAT from" at a month start,
kind of purchase per bill line, 9-digit tax numbers, exact tolerance wording, part 3 warnings). Ben: "go ahead, all in 088".

**Actions Completed.**
- `sql/088_vat_rates_and_owner.sql`: `core_save_vat_rate` / `core_remove_vat_rate`; `core_set_vat` owners only with `p_vat_from`, no
  automatic rate, refused while Shopify is on; existing "VAT from" dates moved to the 1st of their month (audited); `sal_create_invoice`
  (copied from 086 by script, one check added) refuses Shopify orders while VAT is on; bill lines carry their kind and their share of
  non-deductible VAT, which raises the items' average cost and posts to stock (or COGS when none is on hand); `fin__purchase_vat`
  requires a 9-digit supplier tax number for a deduction; `pur_record_supplier_invoice` and `acc__post_pur_invoice` recreated.
- Tests: `sql/tests/084_vat_rates_and_owner.sql` (new); 082 (no automatic rate) and 083 (stock instead of 334, 9-digit numbers) updated.
- API: `GET /core/org/vat` lists ETA VAT codes; `PUT /core/org/vat` takes `vatFrom`; `POST/PUT/DELETE /core/org/vat/rates`; bill lines
  take and return `vatClass` (and `costVatMinor`); `VAT_SHOPIFY_NOT_SUPPORTED` answers 409.
- Web: Settings → General → VAT lists, adds, edits and removes rates; the switch, default rate and start date for owners only, with a
  mid-month warning; the bill form has a kind per line; Arabic machine drafts (two strings for the dropped automatic rate removed).
- Plan: section 14.

**Database / System Result.** Dry run of `sql/088` on live inside a rolled-back transaction: `bills_off` 0, `vat_from_not_first` 0,
`users_save_rate` true, `users_set_vat` true. Then applied to live by Ben via CLI: `users_save_rate` true, `users_remove_rate` true,
`anon_save_rate` false, `vat_with_shopify` 0. `sql/087` had already been applied and test 083 passed on live earlier the same day (entry
below; the reviewer's question about it was answered from these records). Tests 082, 083 and 084 on live: ALL TESTS PASSED (everything rolled back). PR #59.

**Safety Status.** Local SQL run (PGlite, all 86 migrations): 83 of 83 SQL tests pass. Typecheck clean (shared, API, web against this
branch's shared package; temporary configs removed); tests: shared 81, API 575, web 144. `biome ci .`: exit 0 (152 warnings, as before).
Not verified: dry run on live, browser, Arabic. Before applying: dry run on live in a rolled-back transaction, then apply, tests 082-084
on live, CI green, then merge.

## 2026-11-16 — VAT part 2: input VAT on supplier bills and expenses (`sql/087`)

**Objective.** Build part 2 of [VAT_PLAN.md](../plans/VAT_PLAN.md) as revised after the accountant review (Ben: "A"), with the second
review's points: a bill's VAT as printed, capital assets identified, a way to record import VAT.

**Actions Completed.**
- `sql/087_vat_on_purchases.sql`: bill lines store a copied rate, net and VAT (trigger); bills store net, computed VAT, VAT as printed
  (tolerance 1 minor unit per line, at least 5) and gross; expenses store net and VAT as printed (amount stays the gross). Both store
  deductible, kind of purchase (local, capital, import), document reference and supplier tax number, guarded against edits. New
  `fin__purchase_vat` checks them (deductible needs registration, VAT and a reference). `pur_record_supplier_invoice` and
  `fin_record_expense` take `p_vat` (old signatures dropped; sql/068's positional call still resolves). `core_set_vat` records
  `vat_from`; companies already registered get the date of their switch-on audit row. Posting: deductible VAT to 1811, otherwise
  into cost. Owed on a bill = gross in `fin_record_payment` and `insights_home` (copied from sql/086, checked identical by script).
- `sql/tests/083_vat_on_purchases.sql` (new, 9 groups).
- API: bills and expenses return net, VAT, computed VAT, gross and the VAT details (read with `*`, so they answer before the migration);
  create accepts per-line `taxRateId` and a `vat` object (sent only when given); open items use the bill's gross; `GET /core/org/vat`
  returns `vatFrom`; `VAT_MISMATCH`, `VAT_NOT_DEDUCTIBLE` answer 409. `vatRows.ts` moved to `apps/api/src/lib/` (shared by sales,
  purchasing, finance). Tests in `apps/api/test/vat.test.ts`.
- Web: a shared "VAT on this purchase" block (`finance/PurchaseVatFields.tsx`) in the bill and expense forms; VAT per line on bills;
  the bill and expense pages show the VAT, whether it is deducted, the reference and the kind; Arabic machine drafts.
- Plan: "Part 2 as built". The second review message arrived cut off (3 of 5 points); the other two are not known.

**Database / System Result.** `sql/087` applied to live 16 Nov by Ben via CLI. Last verification row: `users_bill` true, `users_expense`
true, `anon_expense` false, `users_helper` false (the first query's output was not shown). Test 083 on live: ALL TESTS PASSED (everything rolled back).

**Safety Status.** Local SQL run (PGlite, all 85 migrations): 82 of 82 SQL tests pass. Typecheck clean (shared, API, web against this
branch's shared package, temporary configs removed); tests: shared 81, API 569, web 144. `biome ci .`: exit 0, no errors (152 warnings
as before). Not verified: a dry run on live, the screens in a browser, the Arabic.

## 2026-11-16 — `sql/086` applied to live; accountant review of the VAT plan received

**Objective.** Put VAT part 1 live after PR #55 was merged, and take in the accountant review
([claudetheaccountantreplytoVATPLAN_MD.md](../plans/claudetheaccountantreplytoVATPLAN_MD.md)).

**Actions Completed.** Ben ran `supabase db query --linked -f sql/086_tax_on_documents.sql`, then `sql/tests/082_vat_on_documents.sql`
on live. Checked two review points in the code: no document has a discount (VAT is always on the full net); account 1811 lands on
"other current assets" through the `sql/085` defaults (codes starting 18), not on investments. `sql/README.md` updated.

**Database / System Result.** `sql/086` live. Last verification row: `users_can_set_vat` true, `anon_can_set_vat` false,
`users_can_call_owed_helper` false (the CLI showed only the last query; the other two checks were not seen). Test 082 on live:
ALL TESTS PASSED (everything rolled back). Test 040 on live (default chart now 40 accounts, 21 roles): ALL TESTS PASSED.

**Safety Status.** No dry run on live was recorded before applying. Still to run on live: the first two verification queries of `sql/086`
(invoices and notes match their lines; every chart has both VAT roles) Not yet verified in a
browser. The review's eight changes are not in the plan yet: waiting for Ben.

## 2026-11-16 — VAT part 1: VAT on sales invoices and notes, posting, amount owed (`sql/086`)

**Objective.** Build part 1 of [VAT_PLAN.md](../plans/VAT_PLAN.md), approved by Ben on 16 Nov: prices are typed before VAT; invoices
issued before VAT keep zero tax. A VAT-registered company issues sales invoices and credit/debit notes with VAT on each line, the tax
posts to its own account, and every "amount owed" uses the gross net of approved notes.

**Actions Completed.**
- `sql/086_tax_on_documents.sql`: line columns (`tax_rate_id`, copied `tax_rate`, `net_minor`, `tax_minor`) on invoice and note lines
  and document totals (`net_minor`, `tax_minor`, `gross_minor`) on invoices and notes; one BEFORE INSERT trigger applies the line rule
  (net = round(qty × price), tax = round(net × rate / 100), half away from zero); invoice totals are rolled up from their lines and
  guarded against edits; note `total_minor` = gross (checked). Backfill: existing lines and documents net = gross, tax 0 (note lines'
  append-only trigger switched off only for that update, inside the transaction). `core_set_vat` (owner/admin, audited). New
  `sal_create_invoice` (rate per line: given id, else the item's VAT default, else the company default, or `"exempt"`; refused when not
  registered) and `sal_submit_note` (the invoice line's rate; tax recomputed on the note's quantity and price). Roles `output_vat` and
  `input_vat`, accounts 2871 Output VAT payable and 1811 Input VAT recoverable added to every existing chart (audited per company) and
  to new charts. Posting: invoice Dr customers gross / Cr sales net / Cr output VAT; credit note Dr returns net / Dr output VAT /
  Cr customers gross; debit note the reverse. `sal__invoice_owed` used by the overpayment check, payment links, owner insights, the
  overdue alert and the open-invoices report link: these four functions are copied from their latest files with only the invoice total
  swapped (checked identical by script).
- `sql/tests/082_vat_on_documents.sql` (new, 13 groups) and `sql/tests/040` (the default chart now has 40 accounts and 21 roles).
- `packages/shared/src/vat.ts` (+ test against the ETA calculator), `ACCOUNT_ROLES` and `OrgSettings` extended.
- API: invoices and notes return `netMinor`, `taxMinor`, `grossMinor` and per-line `taxRate`, `taxMinor` (`totalMinor` kept as the
  gross); they read with `*` so the code also answers before the migration is applied (old figures, no VAT). Create invoice accepts a
  per-line `taxRateId`. Finance open items use the stored gross and approved notes. `GET`/`PUT /v1/core/org/vat`; `VAT_RATE_MISSING`
  answers 409. Tests: `apps/api/test/vat.test.ts`, `einvoicing.test.ts` updated.
- Web: invoice page shows before VAT, VAT and total with VAT, and a VAT column (only when the invoice carries VAT); the create form has a
  VAT choice per line when registered; the note form previews VAT; Settings → General → VAT card; role labels; Arabic machine drafts.
- [ADR-0005](../architecture/decisions/ADR-0005-vat-on-documents.md) written from the plan's section 12 (accepted with the plan).

**Decisions taken while building (in the plan, "Part 1 as built").** There is no tax rate screen in the app, so switching VAT on with no
rate uses the company's default VAT rate or adds the standard 14% (V009) as a company rate, in the same audited step. Group 18 in our
unified chart reference is "Current financial investments": the plan's 1811 is kept, flagged for the accountant.

**Database / System Result.** None on live. `sql/086` is not applied.

**Safety Status.** Local SQL run (PGlite, all 84 migrations): 81 of 81 SQL tests pass, including the new 082. Typecheck clean for shared,
API and web, and tests pass: shared 81, API 566, web 144. These ran in a git worktree against this branch's `packages/shared`
(temporary tsconfig paths and vitest alias, removed afterwards; nothing installed). Biome: no errors, no new warnings. Not verified: a dry
run on live inside a rolled-back transaction (do it before applying), the screens in a browser, and the Arabic (add to the review
sheet). To apply: dry run, then `supabase db query --linked -f sql/086_tax_on_documents.sql`, then `sql/tests/082` and `040` on live.

## 2026-11-18 — CI guards: column grants, migration numbers, docs-only PRs

**Objective.** After the 17-18 Nov item-list outage (a column added without its read grant, merged with a red check): catch that class of
mistake on the pull request, stop number clashes between parallel chats, and keep documentation PRs fast now that branch protection (set
up 18 Nov: 3 required checks, no bypass, auto-merge on) requires every check.

**Actions Completed.**
- `sql/tests/092_column_grants.sql`: on tables read column by column, every column must be readable by signed-in users unless listed
  with its reason. Lists today's 14: 7 hidden on purpose (costs, codes, secrets) and 7 not granted yet because no screen reads them
  (`inv_stock_moves.transfer_id/count_id/note_id/purchase_order_id`, `msg_identities.updated_at`,
  `core_integrations.last_check_started_at`, `msg_outbox.delivered_via`): grant them in the migration that first reads them.
- `scripts/check-migrations.mjs` (run in `ci-deploy.yml`): no two migrations or SQL tests share a number; every migration has its row
  in `sql/README.md`.
- `workflow-tests.yml`: a pull request that changes only `documentation/` or `*.md` skips the browser tests and passes at once.

**Database / System Result.** None.

**Safety Status.** Local PGlite (94 migrations): test 092 passes, and it would have failed on sql/095 without sql/096. Migration check:
94 migrations, 91 SQL tests, OK. The workflow change runs on GitHub only.

## 2026-11-18 — Fix: item screens stuck on "Loading…" after slice A (`sql/096`)

**Objective.** The daily check found the workflow tests red on `main` since the first slice A commit (`2f33366`); PR #70 was merged with
that check failing and deployed. `inv_items` is read through column-level grants (sql/036), and `sql/095` added `group_id` without one,
so every item list asking for it was refused (`42501`, not a missing-column error, so the API fallback did not catch it). On live, the
screens that load items (new purchase order, stock requests, invoices, items) stayed on "Loading…".

**Actions Completed.** `sql/096_inv_item_group_read_grant.sql` grants select on the one column. `apps/api/src/modules/inventory/items.ts`:
both item reads also fall back on `42501`, so a missing column grant can never again block every item screen. Regression test
`sql/tests/091_inv_item_group_read.sql` (a signed-in member reads `group_id`; another company still sees nothing); the slice A source
test updated for the new fallback line.

**Database / System Result.** `sql/096` applied to live 18 Nov by Claude via the CLI at Ben's request (linked project `plhuuhcpvlytozyedamt`): `users_read_group_id` true, `anon_read_group_id` false.

**Safety Status.** Local PGlite (94 migrations): tests 090 and 091 pass. API typecheck clean, API tests 617 pass, `biome ci .` 0 errors.
Process: a red workflow check must block a merge; branch protection would have stopped this one.

## 2026-11-16 — Audit findings 9 and 13 closed: architecture records match the code

**Objective.** The 11 Nov audit found ADR-0002 described the old access model (service-role client) and two ADR-0004 links were broken
and hidden by the link allowlist. Ben lifted the agent block on the ADR folder (`.claude/settings.json`) and asked Claude to make the edits.

**Actions Completed.** ADR-0002: status Accepted as amended by ADR-0003, deciders Ben, the isolation bullet now says the database enforces
isolation with the person's own JWT and names the master-key exceptions and their guard test. ADR-0003: Accepted and implemented. Draft
ADR-0004: links fixed to `../../plans/`, note updated. `scripts/check-doc-links.known.txt`: the two ADR-0004 lines removed (list empty).

**Database / System Result.** None.

**Safety Status.** `node scripts/check-doc-links.mjs`: OK (108 files) with nothing skipped. Documentation only.

## 2026-11-12 — Financial statements: income statement and balance sheet (`sql/085`)

**Objective.** Roadmap phase 6, first item ([FINANCIAL_STATEMENTS_PLAN.md](../plans/FINANCIAL_STATEMENTS_PLAN.md)), approved by Ben on
12 Nov ("do them asap"). Plan answers taken as recommended: the comparison defaults to the same period last year; the statements follow
the trial balance's permission (`accounting.ledger.view`).

**Actions Completed.**
- `sql/085_acc_statement_lines.sql`: `acc_accounts.statement_line` (nullable, checked list of 14 EAS lines); `acc__default_statement_line`
  (Egyptian chart code and kind: 11-15 non-current assets, 16 inventory, 17 receivables, 19 cash, 25-26 non-current liabilities, 34 cost
  of sales, 37 finance costs, 38 income tax, 42 other income; 25, 26, 37 and 38 to confirm with the accountant); `acc__effective_lines`
  (own line, else nearest ancestor's, else the default); `acc_set_statement_line` (owner or head accountant, audit row in the same
  transaction, refuses a line from the other statement); `acc_income_statement(from, to)` and `acc_balance_sheet(at)` (owner and admin,
  posted entries, one currency, natural signs; the balance sheet adds the year's profit to date and earlier unclosed years as equity).
- `sql/tests/081_financial_statements.sql`: figures, net profit, the balance sheet balances, overrides and their audit, wrong-statement
  line refused, members refused, the other company sees nothing.
- `packages/shared/src/accounting.ts`: the EAS layout maths (`buildIncomeStatement`, `buildBalanceSheet`, `sameDateLastYear`), tested in
  `statements.test.ts`.
- API (`modules/accounting/routes.ts`): `GET /statements/income`, `GET /statements/balance` (both with comparison and CSV),
  `GET /statement-lines`, `PUT /accounts/:id/statement-line`. Missing schema answers 503 `not_set_up` (global handler).
- Web (`modules/accounting/Statements.tsx`): Accounting → Income statement (gross, operating, before-tax and net profit), Balance sheet
  (with the balance check shown, never hidden), Statement lines (owner or head accountant can change; others see them). Each account opens
  its entries. Print and CSV. Arabic machine draft for every new string (`i18nNav.ts`, `i18nScreens.ts`).
- `sql/README.md`: 085 added; 084 recorded as applied to live 11 Nov (Ben's verification output).

**Database / System Result.** `sql/085` applied to live 12 Nov by Ben: `has_column` true, `anon_can_read` false, `users_can_read` true,
`users_can_set` true (the function itself admits only owners and head accountants).

**Safety Status.** Local SQL run (PGlite, all 83 migrations): 80 of 80 SQL tests pass, including the new one. `npm run typecheck` clean;
`npm test` passes (shared 78, API 555, web 142; the every-write-route test now also covers the new PUT). Biome: no errors. Doc links OK.
Not verified: a dry run on live, the pages in a browser against real data, and the Arabic (machine draft, to add to the review sheet).

## 2026-11-12 — Audit of 11 Nov: Batch 3 finished (purchase order and credit note workflows)

**Objective.** Finish finding 17: the workflow suite named in the audit response (stock approval, purchase order receipt, credit
note, company isolation). The stock workflow passed on PR #46 (merged 12 Nov, all three checks green).

**Actions Completed.**
- `apps/web/e2e-workflows/purchase-receive.e2e.ts`: the owner places an order for 10 boxes; it waits for approval (on by default,
  `sql/069`) and cannot be received; the owner, the only owner or manager, approves it (shown as self-approved, D1b); the goods are
  received; a fresh stock page shows 10 where there were none.
- `apps/web/e2e-workflows/credit-note.e2e.ts`: on a seeded issued invoice, the owner raises a credit note for 2; it waits for approval
  and changes nothing; once approved, a fresh load shows 251.00 credited and the amount owed after notes.
- `apps/web/e2e-workflows/helpers.ts`: sign-in (with the first-sign-in language question) and the search picker, shared by all tests.
- `scripts/e2e-seed.mjs`: adds a supplier, an item with no stock, a customer and one issued invoice (inserted directly, as
  `sql/tests/031` does: the order and delivery flow before an invoice is covered by the SQL tests).

**Database / System Result.** None on live.

**Safety Status.** The seed SQL was run on a local copy with all 82 migrations (PGlite, rolled back): it passes. The test files
typecheck and Playwright lists 5 tests in 3 files. Each selector was checked against the screen code (labels, dialog titles, the
real-API receive button). The browser tests themselves only run on GitHub (no Docker here). The ADR edits (findings 9 and 13) were
attempted at Ben's request and refused by the permission settings; they remain Ben's (text in the audit response).

## 2026-11-11 — Audit of 11 Nov: Batch 3 starts (workflow tests on a real local stack); permission test on every write route

**Objective.** Finding 17 (browser tests only open pages) and finding 14 (the permission test covered one route per group). Also
records that `sql/084` was applied to live by Ben (verification: `users_settle` false, `anon_set` false, `service_settle` true,
`old_overload` 0) and PR #45 merged with both checks green.

**Actions Completed.**
- `apps/api/test/auth_and_gates.test.ts`: every POST/PUT/PATCH/DELETE route in every module (179, found from the app itself) is called
  as a viewer and must answer 403 `forbidden`. Eight personal actions are allowed on purpose and listed with their reason in
  `VIEWER_MAY` (own language, own notifications, own Telegram/WhatsApp, the read-only assistant and voice-note transcription). A new
  write route without a permission check now fails the test.
- `.github/workflows/workflow-tests.yml` (new, separate from the deploy): local Supabase in the runner, every migration, a fresh ES256
  signing key so the API verifies tokens through JWKS as in production, `scripts/e2e-seed.mjs` (refuses non-local addresses), then the
  real API (Wrangler local) and web app, and `apps/web/playwright.workflows.config.ts` runs `apps/web/e2e-workflows/`.
- First workflow, `stock-approval.e2e.ts`: staff signs in with a password and requests 5 of an item; staff has no Approve button; the
  owner approves and issues; a fresh stock page shows 95 of 100; the other company's owner sees neither the request nor the item,
  even with the direct link.
- `.gitignore`: `supabase/signing_keys.json`.

**Database / System Result.** None on live. The workflow job creates and destroys its own local database.

**Safety Status.** Typecheck clean; API tests pass (including 187 in the gate file); shared 74, web 142; lint unchanged (warnings only).
The workflow job could NOT be run here (no Docker on this machine): its first real run is on GitHub after Ben pushes. If it fails,
the trace is uploaded as `workflow-test-traces`. Locally verified: the API starts with the same Wrangler command and answers `/health`;
Playwright lists the 3 tests; the test files typecheck. Next workflows: purchase order receive, customer invoice and credit note.
Ben: once it is green, add "Sign in and click through real workflows" to the required checks.

## 2026-11-11 — Audit of 11 Nov: Batch 1 and 2 (`sql/084`)

**Objective.** Ben: "go batch 1 and 2" of `documentation/planning/2026-11-11-audit-response.md` (the response to the static audit of
11 Nov: 1 P1, 13 P2, 3 P3).

**Actions Completed.** Branch `docs/audit-response-11nov`; three Sonnet agents (merged after review) and Claude.
- P1: `Trial_capture_workbook_v13.xlsx` and `email updates for grant.zip` removed from the repo; archive binaries git-ignored;
  `agents.md` rule: no personal or third-party material in the repo, accepted risks get a review date. Git history still holds them:
  Ben to make the repository private.
- Paymob (finding 2): `sql/084_fin_paymob_order_binding.sql` + test 078; `lib/payments/links.ts` saves and checks Paymob's order id.
- Rate limit (3): `rateLimit('ip')` before sign-in, separate `IP_LIMITER` binding in `wrangler.toml` (takes effect after deploy).
- Accessibility (5–7, 11): `Modal` focus trap, return and inert page; disclosure menus; "Actions" headers and a test that fails on an
  empty `<th>`; demo labels translated.
- Web lint (8): `biome.json` now lints `apps/web` (no formatting yet: a 14,000-line reformat would collide with work in progress, above
  all the Design Lab); the 112 existing web findings are warnings to fix gradually; any other rule fails CI.
- Records (9, 12): architecture page, README and status page updated. ADR-0002/0003 and the ADR-0004 links (13) need Ben (agents may not
  edit `architecture/decisions/`); text in the response.
- Windows build (10): `scripts/run-steps.mjs`; `npm run build -w apps/web` checked in PowerShell.
- CI (4): no workflow change by design (the SQL workflow is separate so a test-database outage cannot block a fix); the gap closes with
  branch protection requiring both checks (Ben).
- Tests (14–16): ES256 token tests (malformed, expired, wrong issuer, audience, key, no subject), 403 and module-off per route group,
  guard for `attachProviderAddress`/`createBostaDelivery`; `sql/tests/079_child_table_isolation.sql` (all 16 tables isolated, plus a
  check over every `org_id` table: RLS on, no direct writes) and `080_audit_atomicity.sql` (a failed audit insert rolls back request
  approval, stock issue, purchase receipt and a journal posting).

**Database / System Result.** 084 dry run on live inside a rolled-back transaction passed (`users_settle` false, `anon_set` false,
`service_settle` true, old overload gone). Not applied.

**Safety Status.** Lint, typecheck clean; shared 74, API 395, web 142; all 82 migrations and 79 SQL tests pass locally; doc links OK.
Not viewed in a browser. **Apply 084 before merging.** Paymob field names to confirm with a real test transaction before any company
goes live with payments. Batch 3 (browser workflow tests) needs a test-environment decision.

## 2026-11-11 — Master-key exceptions written down; security review of the integrations code; fixes (`sql/083`)

**Objective.** Ben: "I want it to be a secure ERP". After PR #42 put real provider keys through the integrations code, approve the
"Check connection" use of the secret-key (master-key) client and make the written rule match the code.

**Actions Completed.** Branch `sec/master-key-review`.
- Ben approved "Check connection" (11 Nov). `agents.md` now lists every file allowed to use the master key, why, and its limits
  ("Master-key exceptions"); a new one needs his yes. Every use that runs while a person waits was checked: the company always comes
  from the sign-in (`c.var.tenant.orgId`) or from a record loaded with the person's own sign-in.
- Guards in `apps/api/test/boundaries.test.ts`: routes may call the master-key entry points only with the signed-in company, and a
  route that reaches master-key code may never read a company id from the URL, query or body. Proven by breaking a route on purpose
  (both failed) and restoring it.
- Security review (Opus agent, read-only) of PR #42 / sql/082: no critical or high finding; no route, job or webhook can reach another
  company's data or keys. Fixed: (medium) two companies could save the same Shopify shop and disturb each other's order webhooks →
  unique index; (low) Teams webhook URLs could point anywhere and "Check connection" echoed the reply → Microsoft hosts only, status
  only; (low) error text could carry a webhook URL into `last_error` and the audit log → addresses stripped (`withoutUrls`, outbox);
  (low) outbox webhook posts followed redirects → `redirect: 'manual'`; (low) "Check connection" read keys before the database
  checked the role, and could be pressed endlessly → `core_begin_integration_check` (owner/admin, one per 30 seconds) before any key
  is read. **Not fixed yet** (low, needs a race): a Paymob callback's reference (`merchant_order_id`) is not covered by Paymob's
  signature; saving Paymob's order id when the link is made and requiring it on the callback closes it (planned separately).
- `sql/083_integration_hardening.sql` + `sql/tests/077_integration_hardening.sql`; `apps/api/test/integration_hardening.test.ts`.

**Database / System Result.** 083 dry run on live inside a rolled-back transaction passed (`shopify_shop_once`, `teams_hosts_pinned`
true; anonymous refused). No Shopify shop domain was saved on live, so the unique index cannot clash. **Applied 2026-11-11 via
CLI (by Ben)** before the merge of PR #44: `shopify_shop_once` true, `teams_hosts_pinned` true, `anon_sets_secret` false,
`anon_begins_check` false. Also: the merge of `main` into this branch resolved the worklog and `sql/README.md` conflicts with #43
(both entries kept; 082's row is the applied one), and 078 is recorded as applied (Ben, 10 Nov).

**Safety Status.** Lint and typecheck clean; API 366 + 7 skipped, web 135, shared 74; all 81 migrations and 76 SQL tests pass locally.
**Apply 083 before merging** (if merged first, the route falls back to the permission check only).

## 2026-11-11 — `sql/082` applied to live (by Ben); PR #42 merged

**Objective.** Record the merge of PR #42 (no test mode on integrations, entry below) and Ben's run of `sql/082` on live.

**Actions Completed.** Ben merged PR #42 into `main` (321dedb) while its checks were still running, then ran
`supabase db query --linked -f sql/082_core_integrations_live.sql`.

**Database / System Result.** On live (ggoerp), 082's own verification: `simulated_rows` 0, `on_without_details` 0, `mode_default`
`'live'`, `sim_functions` 0, `eta_simulated` 0, `eta_default` `'preprod'`. Read-only check afterwards: the 3 integration rows (OpenAI,
Paymob, Shopify) are `live` and off (Shopify in "Test 2" switched off: no details), the mode check allows only `live`, 3 audit rows,
`core_record_integration_check` open to users and not to anonymous callers, Shopify requires `shop_domain`, `client_id`,
`webhook_secret`. No key is saved anywhere, so no integration is on.

**Safety Status.** CI on `main` after the merge: SQL tests (local Supabase) passed; "CI and Cloudflare deploy" passed lint, typecheck,
tests and doc links, then failed twice (run 43046401760, and its rerun) at "Install the smoke-test browser": Ubuntu's mirror did not
resolve on GitHub's runners, the same cause that stopped #41's deploy, so **nothing from #41 or #42 was deployed**. Fix in
`.github/workflows/ci-deploy.yml` (this branch): if `--with-deps` cannot fetch the system packages, install the browser alone; the
smoke test still runs and still blocks the deploy. Still waiting on Ben: the yes for
`lib/integrationChecks.ts` as a secret-key exception (entry below), the keys, and the Arabic review.

## 2026-11-11 — No test mode on any integration; "Check connection"; Shopify 2026 fields (`sql/082` applied later the same day, above)

**Objective.** Ben: "all integrations currently are in some stupid test mode, i want to actually check that integrations are working, i
dont want this stupid test mode on anything", then "work in tandem with them [the other chats] to make sure nothing gets made wrong".
Plan: <https://claude.ai/artifact/Bhoasn4YNGrEb4jsWQJtZi>. Decisions 1-4 taken as recommended there (Ben gave no separate answers):
remove the simulated CBE table; ETA keeps PreProd and production only; drop the three "try it" database functions (in 082, applied by
Ben); build on a new branch.

**Coordination.** All four other sessions were told the scope, files and the migration number before any edit, and all answered: no
clash. `erp-repo-audit-fixes` confirmed 082 and test 076 free (079, 080 unused on purpose) and listed rules to keep (webhook body caps
and signatures, secret-key allowlist, Vault-only secrets, AI notice v2, outbox retry, CBE never saved, adapters registered, 503 before a
migration); all kept. `worktree-ui-work-setup` (theme retint) touches none of these files; `step-by-step-app-walkthrough-video` keeps
Integrations and payment links out of its video; the accounting session had nothing running.

**Found on live first (read-only).** No keys anywhere: the Worker has only `SUPABASE_SECRET_KEY` (no Resend, Telegram, OpenAI,
ElevenLabs, WhatsApp); 13 companies, 3 integration rows (Paymob Demo off, OpenAI Test Organization off, Shopify "Test 2" on), all
simulated, none with saved details; no payment links or shipments. So removing test mode alone makes nothing work: each integration
works once its key exists, and "Check connection" now shows it. No route sends to ETA yet (only tests use the client).

**Actions Completed.** Branch `feat/integrations-live` (worktree `.claude/worktrees/integrations-live`, from `origin/main` 7008ade):
- `sql/082_core_integrations_live.sql` + `sql/tests/076_integrations_live.sql`; tests 030, 048, 049, 051-056, 067 rewritten for "on means
  real" (signed callbacks instead of "simulate payment", Bosta tracking instead of simulated steps, Shopify client ID).
- API: `lib/integrationChecks.ts` (new; one real, harmless call per kind: test email to the caller, test post to Slack/Teams/Google
  Chat, Telegram `getMe`, a 1 EGP unpaid Paymob request with its checkout page, a Fawry status query for an unknown reference, Bosta
  pickup locations, Shopify token + shop + webhooks, OpenAI/ElevenLabs/Ollama model or account lists; keys never returned, anything
  key-like masked; 10-second timeout; added to the secret-key allowlist in `test/boundaries.test.ts`). **Needs Ben's explicit
  yes:** it is a further exception to the agents.md rule that request routes never reach the secret-key client (like
  `lib/payments/links.ts` and `lib/aiService.ts`); limits: owner/admin route only, reads the caller's own company's keys, one
  harmless call, never returns a key, result recorded and audited through `core_record_integration_check`. Once approved, add a line
  naming it in agents.md (Stock, approval and audit rules: the mutations bullet). Raised by `erp-repo-audit-fixes`. `POST
  /v1/core/integrations/check/:kind`. No `mode` anywhere; email/Telegram cannot be switched on without our server account; provider
  list returns `ready` and the full `callbackUrl`. Simulate routes and the Shopify test order removed; a test-mode link or shipment
  (only possible before 082) answers 503 `not_set_up`. Channels and AI have no simulated branches. `lib/rates/cbe.ts` and
  `GET /v1/core/fx/cbe` removed. ETA: `ETA_MODES` = preprod, production (default preprod); `transportFor` refuses `simulated`;
  `SimulatedTransport` stays for tests only.
- Shared: `IntegrationSettings`/`ProviderSettings` without `mode` (`ready`, `callbackUrl`), `IntegrationCheck`; Shopify fields: shop
  domain, client ID, client secret (signs webhooks), optional pre-2026 token.
- Web: "Go live", "Back to test mode", "Simulate payment", "Next status (test)", "Send a test order" and the SIMULATED CBE table removed;
  statuses Off / On, not checked / Working / Problem; `CheckConnection.tsx` on every integration; switching on asks for confirmation;
  24 new strings with Arabic machine drafts (`i18nScreens.ts`) for Ben's review. Old records keep their "Simulated" tag as history.
- Docs: `INTEGRATIONS_PLAN.md` (test mode superseded), `checklist.md`, `sql/README.md` (082 row, run order).

**Database / System Result.** Two dry runs of 082 on live (ggoerp) inside rolled-back transactions passed: all 3 rows `live`, Shopify in
"Test 2" switched off (no details), default `live`, the 3 simulate functions gone, the check function open to users and not to anon,
Shopify needs `client_id`, ETA default `preprod`, 3 audit rows. Read-only checks afterwards: nothing kept (3 rows still simulated, 3
functions present, 0 audit rows). **082 was not applied at the time of writing; Ben applied it after the merge (entry above).**

**Safety Status.** In the worktree, against its own `packages/shared` (temporary tsconfig/vitest configs, since `node_modules/@erp/shared`
links to the main checkout; deleted afterwards): typecheck clean (api, web, shared); Biome 0 errors; tests shared 74 + 1 skipped, API 361
+ 7 skipped, web 135; all 80 migrations and 75 SQL tests pass locally (PGlite). Not run: the web production build and the browser smoke
test (they resolve the main checkout's shared package); nothing viewed in a browser. **Unconfirmed until a real key is tried:** the
Fawry "unknown reference" answer, Bosta's v2 `pickup-locations` path, Shopify's client-credentials exchange for the shop. **Apply 082
before merging.** After deploy, nothing works for real until keys exist: our Resend account and `EMAIL_FROM`, `TELEGRAM_BOT_TOKEN`
(+ webhook secret, username), `OPENAI_API_KEY`/`ELEVENLABS_API_KEY` (set spending limits first), and each company's own Paymob, Fawry,
Bosta, Shopify and webhook URLs. Not committed (agents.md: Ben commits).

## 2026-11-11 — After the walkthrough: credit notes screen, task-first Inventory, guided Accounting setup, tour, customer details (sql/081)

**Objective.** Ben: "do what you can without me" after the walkthrough and the reply to Ian. Keep the promises made in that reply
(credit notes on the invoice screen, names in the stock history, the tour) and build the approved R1 A and R2 A.

**Actions Completed.** Branch `fix/after-walkthrough` (from `main` after #39); four Sonnet agents in their own worktrees, each merged
after review:
- Claude: an error detail that only repeats the message is left out (`apps/api/src/lib/rpc.ts`; "needs approval…: needs approval…").
- `feat/credit-notes-ui`: credit and debit notes on the sales invoice page (create from lines, optional return to stock, approve,
  reject, cancel; "amount owed after notes"); `GET /v1/sales/invoices/:id` returns line ids and credited/debited totals; no migration.
- `fix/walkthrough-round2`: the stock ledger already showed names; the email part appears only for accounts with no name (the live
  app could not set one until #39). The audit log no longer falls back to email for former members. Tasks already notify the
  assignee (sql/010); new tasks now deliver at once instead of waiting for the 5-minute pass. Error pop-ups on payment and expense
  screens. `sql/081_sal_customer_details.sql` + test 075 and the customer screen.
- `ux/inventory-task-first` (decision R1 A): Overview "What do you want to do?" (Receive goods, Send goods out, Move between
  warehouses, Count stock, Correct a quantity); menu groups Do / Stock / History / Settings and planning; next-step wording on each
  form; batch tracking on Add item and the item page; empty columns hidden and Actions visible on Stock on hand; empty-state help;
  phone bar wording. Screens only.
- `ux/accounting-setup-tour` (decision R2 A): three-step accounting setup with an "Advanced (for your accountant)" section; Apps page
  in plain words; no skip on the first setup screen; Getting started reordered with a "Turn on accounting" step; the guided tour starts
  by itself once per person when the company switch is on.

**Database / System Result.** 081 dry run on live inside a rolled-back transaction passed (`users_edit` true, `anon_creates` false,
`new_columns` 8). Not applied.

**Safety Status.** Lint and typecheck clean; shared 74 + 1 skipped, API 359 + 7 skipped, web 134; all 79 migrations and 74 SQL tests
pass locally (Supabase-like setup); doc links OK. Nothing viewed in a browser. Open: help and tour prose still say "New request";
customer `tax_number` vs e-invoicing `tax_id` needs Ben's decision; Arabic drafts need review.

**Applied and merged (11 Nov).** Ben applied 081 via CLI (`users_edit` true, `anon_creates` false, `new_columns` 8), then merged PR #40
after both CI checks passed; the deploy from `main` succeeded. Follow-ups on branch `fix/followups`: help text uses the new Inventory
names (Send goods out, Requests) in English and Arabic.

## 2026-11-10 — 069–077 applied to live (by Ben); PR #39

**Objective.** Put tonight's database changes live before merging PR #39 (`feat/po-approval`).

**Actions Completed.** Ben applied 069–073 (before the code was deployed) and then 074–077 via CLI; their own verification queries
showed anon refused and users allowed as designed (074 `anon_edits_warehouses` false; 075 `anon_can_ask` false; 076 `new_columns` 8;
077 `companies_with_it_on` 0). PR #39 opened. Ben removed private drafts from git tracking in the main checkout (`git rm --cached`).

**Database / System Result.** All of 069–077 live; read-only check afterwards: every object present. Between applying 069 and deploying
the code, a purchase order made in the old app (PO-0003, test company) waits for approval and its receipt is refused; the old app shows
that as "Cannot reach the server". It becomes approvable once PR #39 is deployed.

**Safety Status.** Code not yet deployed: merge PR #39 next. Then approve PO-0003 and check the new screens.

**CI on PR #39 found a bug in 070** (SQL test 066 failed: `gen_random_bytes(integer) does not exist`). Supabase keeps pgcrypto in the
`extensions` schema; `core_create_report_link`'s search_path was `public` only, so creating a report link fails on live too (070 is
applied). Fix: `sql/078_fix_report_link_token.sql` (adds `extensions` to that function's search_path, like 054). Claude's local test
runner had pgcrypto in `public`, which hid it; the runner now installs it in `extensions` like Supabase, and reproduces the failure
without 078. With 078: all 78 migrations and 73 SQL tests pass locally.

## 2026-11-10 — Walkthrough fixes merged (sql/074, 075, 076); pop-ups; self-approval switch

**Objective.** Fix Ben's walkthrough notes (see `documentation/planning/2026-11-10-walkthrough-review.md`).

**Actions Completed.** Merged into `feat/po-approval` after review:
- `fix/walkthrough-setup` (Sonnet agent): currency and time zone dropdowns (`components/ZoneCurrencyFields.tsx`); sign-up owns name,
  currency and time zone, onboarding shows them read-only; no Arabic warehouse name in forms; `sql/074_inv_update_warehouse.sql` +
  test 070 and `PUT /v1/inventory/warehouses/:id`, "Edit warehouse" on Stock on hand and in setup; own display name in My settings;
  Settings menu grouped; General → "Company options" card; error pop-ups (`components/Toast.tsx`) on sign-up, stock request and orders.
- `fix/walkthrough-items` (Sonnet agent): `sql/075_inv_sku_format.sql` + test 071 (SKU format, next code prefilled); unit dropdown;
  more columns on Stock on hand and setup's items step; `sql/076_pur_supplier_details.sql` + test 072 and the supplier form; supplier
  payments pick from unpaid bills and an "Unpaid bills" list on Purchase invoices; quantities without trailing zeros and a plain
  "not enough stock" message (`rpc.ts`, Arabic via `translateServerError`).
- Claude: pop-ups drawn over the whole window (`components/Modal.tsx`, portal; the cause of "anything with a box is broken"); the
  "Owners may approve their own" switch in Company options (owners only).
- Not done: customer details (needs its own migration), branch column in setup's warehouse step, error pop-ups on the payment screens.

**Database / System Result.** None applied.

**Safety Status.** Lint and typecheck clean; shared 74 + 1 skipped, API 353 + 7 skipped, web 113; all 77 migrations and 73 SQL tests
pass locally; doc links OK. Not viewed in a browser. Apply 069–077 in number order before merging (073 needs 069).

## 2026-11-10 — Ben's walkthrough; owners may approve their own (sql/077, decision D1c)

**Objective.** Ben clicked through the app (old version, before tonight's branch) and left notes (`notes.md`, outside the repo) and
ticks in `documentation/operations/2026-11-11-click-through-checklist.md` (main checkout). Decision on approvals: "all of them, and the
single owner can do everything as is". Claude may use Chrome on the test company.

**Actions Completed.**
- `sql/077_core_owner_self_approval.sql` + `sql/tests/073_owner_self_approval.sql`; `POST /v1/core/org/owner-self-approval`; the
  session carries `ownerSelfApproval`. `agents.md` records decision D1c next to D1/D1b. The on/off switch on General settings follows
  once the settings screen rework (below) is merged.
- Two Sonnet agents started on the walkthrough notes, on branches built from `feat/po-approval`: `fix/walkthrough-setup` (time zone
  and currency dropdowns, one setup page per question, no Arabic warehouse name, editable warehouses, own name, Settings menu grouped,
  errors as popups) and `fix/walkthrough-items` (items columns, SKU format and auto-numbering, unit dropdown, supplier details, unpaid
  bills on supplier payments, quantities without trailing zeros and a plain "not enough stock" message).

**Database / System Result.** None.

**Safety Status.** All 74 migrations and 70 SQL tests pass locally; lint and typecheck clean; API 350 + 7 skipped.

## 2026-11-10 — Google Chat alerts (sql/071), channel adapters registered, large files split, alert recipients; dry run of 069-073

**Objective.** Ben: finish everything doable today, using Sonnet agents orchestrated by Claude.

**Actions Completed.** Branch `feat/po-approval` (one branch, one pull request for tonight's work).
- **Google Chat alerts** (Sonnet agent, reviewed and merged): `sql/071_google_chat_channel.sql` + `sql/tests/067_google_chat_channel.sql`;
  adapter in `apps/api/src/lib/channels/integrations.ts` (`{"text": ...}`; simulated mode makes no call); Settings → Integrations shows it
  like Slack and Teams. No Google logo added (trademark): the screen shows a "G".
- **Bug fixed (found by the agent, checked by Claude):** `apps/api/src/lib/channels/index.ts` imported the email, Slack, Teams and
  Telegram adapters but never registered them, so those messages failed with "Channel ... is not configured". Now registered. Live
  integrations are all in simulated mode, so after deploy they record simulated deliveries instead of failing.
- **Large files split** (Sonnet agent, pure move, reviewed): `apps/api/src/modules/inventory/routes.ts` (1,114 lines → 10 files),
  `apps/web/src/modules/inventory/Inventory.tsx`, `apps/web/src/modules/help/Onboarding.tsx`, `apps/web/src/modules/treasury/Statements.tsx`;
  largest new file 294 lines; same 114 API routes and identical test counts before and after.
- **Alert rules: change recipients** (MVP M4, last of the two): "Change" next to each rule's recipients (the API existed).
- Gap 5 (minimum order and pack size) **not done**: the forecast has no supplier per item, so it needs the forecast function reworked;
  left for a planned change rather than a rushed one.

**Database / System Result.** One dry run on live of 069, 070, 071, 072 and 073 together inside a rolled-back transaction passed (279
orders stay `not_needed`; integrations kept; `google_chat` allowed; anon can only read a report through a link); a read-only check
afterwards confirmed nothing was kept. None applied.

**Safety Status.** Combined branch: lint and typecheck clean; shared 74 + 1 skipped, API 349 + 7 skipped, web 109; all 73 migrations
and 69 SQL tests pass locally; doc links OK. Nothing viewed in a browser. **Apply 069, 070, 071, 072, 073 in that order before merging.**

## 2026-11-10 — Supplier confirmation and promised date, late orders (sql/073)

**Objective.** Dynamics review gap 4, as part of "finish everything doable today".

**Actions Completed.** Branch `feat/po-approval`. `sql/073_pur_order_confirmation.sql` + `sql/tests/069_order_confirmation.sql` (see
`sql/README.md`). API `POST /purchasing/orders/:id/confirm` (`purchasing.orders.receive`); orders carry `promisedDate`, `supplierRef`,
`confirmedAt` (the list falls back while 073 or 069 is not applied). Web: "Late" (red) in the list and on the order, computed in the
company's time zone; on the order "The supplier confirmed…" / "Change the promised date"; Arabic drafts.

**Database / System Result.** None yet. Not wired to alert rules yet (`pur_late_orders()` is ready for it).

**Safety Status.** Lint and typecheck clean; API 340 + 7 skipped, web 109; SQL test 069 passes locally. Not viewed in a browser.

## 2026-11-10 — Supplier delivery note number on receipts (sql/072); guided tour switch (MVP M4)

**Objective.** Ben: finish everything doable today. Dynamics review gap 1, and the second of the two MVP M4 small gaps.

**Actions Completed.** Branch `feat/po-approval`.
- `sql/072_pur_delivery_notes.sql` + `sql/tests/068_delivery_notes.sql`: `pur_receipts` and `pur_receive_with_note` (see `sql/README.md`).
- API: `POST /purchasing/orders/:id/receive` takes an optional `deliveryNote` (≤ 60); one order carries its `deliveryNotes`
  (empty while 072 is not applied). Web: the field on "What arrived?", and the notes on the order page.
- Settings → General: "Guided tour for new staff" on/off (the API `POST /v1/core/org/tour` already existed; no screen had it).
- Arabic drafts for both.

**Database / System Result.** None yet.

**Safety Status.** Lint and typecheck clean; API 339 + 7 skipped, web 109; SQL test 068 passes locally. Not viewed in a browser.

## 2026-11-10 — Imports from a file (Sheets A) and private report links for Google Sheets (sql/070)

**Objective.** Ben: Google Sheets options A and C "do it now". Built by two Sonnet agents in their own worktrees (orchestrated by
Claude Opus), reviewed and merged into `feat/po-approval` so there is one branch and one pull request.

**Actions Completed.**
- **Imports (option A), web only, no migration:** Settings → Import from a file (`apps/web/src/modules/core/settings/ImportFromFile.tsx`,
  logic in `apps/web/src/lib/importRows.ts` with 12 tests). Items with opening stock, customers, suppliers from CSV or .xlsx; column
  guessing from English and Arabic headers; checks before sending (missing name or SKU, bad numbers, duplicate codes in the file); rows
  sent one by one through the existing routes, so every database rule applies; failed rows listed with the server's message and retried
  alone; templates to download; 2,000 rows per file; one warehouse per file. `registry.tsx` gained an optional `anyPermission` for pages.
- **Report links (option C):** `sql/070_core_report_links.sql` + `sql/tests/066_report_links.sql`; API `/v1/core/report-links` (list,
  create, revoke; `core.integrations.manage`) and the public `GET /r/:token` (format checked first, rate limited, publishable-key client,
  CSV with formula cells defused, `no-store`, bare 404 on any refusal); Settings → Integrations → "Links for Google Sheets".
- Reviewed by Claude: the public function, grants and token handling.

**Database / System Result.** 070 dry run on live inside a rolled-back transaction passed (RLS on; anon can call only the read
function, not the table, the create function or the helper). Not applied.

**Safety Status.** Combined branch: lint and typecheck clean; shared 74 + 1 skipped, API 339 + 7 skipped, web 109; all 70 migrations
and 66 SQL tests pass locally; doc links OK. Not viewed in a browser. Limits: open invoices do not net credit notes; stock lists only
quantities above zero; Arabic is machine drafts. **Apply 069 and 070 before merging.**

## 2026-11-10 — Purchase order approval (sql/069)

**Objective.** Ben, on the Dynamics gaps: purchase orders have no approval; "fix that asap".

**Actions Completed.** Branch `feat/po-approval`.
- `sql/069_pur_order_approval.sql` + `sql/tests/065_po_approval.sql`: approval state on each order, a company setting (default: every
  new order), decision by an owner or admin who did not create the order (a sole owner may, flagged and audited), reject with a reason
  cancels, and a table rule that refuses receiving goods on a waiting or rejected order. Existing orders are unaffected.
- Older SQL tests that create orders switch approval off (they test receiving, bills, costs and postings); the business-day test 061
  now has the admin approve the owner's order.
- API (`apps/api/src/modules/purchasing/routes.ts`): `POST /orders/:id/decide`, `GET/PUT /order-approval`; orders carry their approval;
  the order list falls back to the old columns while 069 is not applied, so it never breaks. Permission `purchasing.orders.approve`.
  Error `NOT_APPROVED` (409) with Arabic.
- Web: "Waiting for approval" / "Rejected" in the list and on the order; Approve / Reject (with a reason) on the order; "Receive goods"
  hidden while waiting; the setting on the purchase orders page (`apps/web/src/modules/purchasing/OrderApproval.tsx`). 13 Arabic drafts.

**Database / System Result.** 069 dry run on live inside a rolled-back transaction passed (278 existing orders stay `not_needed`,
anonymous callers cannot decide, the receive guard is in place). Not applied.

**Safety Status.** All 69 migrations and 65 SQL tests pass locally; lint, typecheck clean; API 330 + 7 skipped, web 97. Not viewed in a
browser. **Apply 069 before merging.**

## 2026-11-10 — Manufacturing plan (draft); click-through checklist; full automated suite re-run

**Objective.** Ian's questions to Ben; Ben's notes on the reply: "plan for this immediately" (manufacturing), "full workflow tests
now", "give me a checklist".

**Actions Completed.**
- `documentation/plans/MANUFACTURING_PLAN.md` (draft, waiting for Ben): recipes, production orders with approval in the database,
  issue and output with batches and expiry, cost per unit with a worked example, accounting postings, what to make and buy, phone; three
  migrations in four slices; open questions. Listed in `documentation/plans/checklist.md`.
- `documentation/operations/2026-11-11-click-through-checklist.md`: the whole app as owner and staff, a second company, Arabic, phone.
- Re-ran every automated test.
- Exchange rates checked for Ben ("how can I make it real"): the daily rates are real (Frankfurter, central-bank reference rates); the
  Central Bank of Egypt view is simulated; the CBE publishes rates on its website with no official feed. Options given to Ben in his
  reply file (not in the repo).

**Database / System Result.** None.

**Safety Status.** All 68 migrations and 64 SQL tests pass locally (including the business-day test 061); shared 74, API 327, web 97
earlier today; documentation links OK. Manufacturing is not built (agents.md: not before an approved plan).

## 2026-11-10 — MT940 reader tested on 54 public bank samples; 7 real-world variations handled

**Objective.** Ben: "find any statements to train on". No Egyptian samples exist publicly; test the MT940 reader on what does.

**Actions Completed.** Branch `feat/mt940-real-world`.
- Searched for public statements from NBE, Banque Misr, CIB and QNB Egypt: none found. Downloaded the 54 MT940 test files of the
  BSD-licensed parser WoLpH/mt940 into the git-ignored `documentation/research/bank-samples/mt940-public/` (data only; no code read or
  copied). Ran our reader over all of them (script outside the repo).
- `packages/shared/src/mt940.ts`: entry date as spaces; long references with spaces or "/"; type codes with spaces; day 29-31 past a
  month's end read as its last day; zero lines left out; `{5:}` trailer stripped; closing balance without currency; a `:61:` after the
  closing balance refused (it was added to the closed statement), and its `:86:` no longer attached to the line before.
- 8 tests with made-up values (`packages/shared/src/mt940.test.ts`). Findings in `BANK_STATEMENT_IMPORT_PLAN.md` §11.

**Database / System Result.** None.

**Safety Status.** Lint and typecheck clean; tests pass (shared 74 + 1 skipped, web 97). Clean reads 8 → 16 of 54; every other sample
explained (fragments, statements that do not add up, MT942 without balances). Still unproven on an Egyptian bank's file.

## 2026-11-10 — Bank statement import part 2 (sql/068: record what a line was, rules, bank charges, who may reconcile); 067 applied

**Objective.** Ben: "start bank import part 2". Let a bank line with nothing to match be recorded from the statement itself, add
rules for recurring lines (bank fees), and the Bank charges account (Ben's Q5). Stop the API answering 500 when code is merged before
its migration (it happened with PRs #27 and #35).

**Actions Completed.** Branch `feat/bank-import-2`.
- `sql/068_trs_bank_statements_2.sql` + `sql/tests/064_bank_statements_2.sql`: `trs_match_rules`, `trs_save_rule`, `trs_delete_rule`,
  `trs_prepare_bank_charges` (account "Bank charges / مصروفات وعمولات بنكية" under 33 and its category, created once),
  `trs_explain_line` (expense, supplier payment, customer payment or transfer, posted through the existing functions and matched in the
  same transaction), `trs_reconcile_roles`.
- API (`apps/api/src/modules/treasury/statements.ts`): reconcile roles (read), bank charges, rules (list, add, change, delete), explain a
  line; each statement line now carries the rule it matches. `apps/api/src/lib/errors.ts` `isMissingSchema` + `index.ts`: a missing
  table, column or function answers **503 `not_set_up`** ("This feature is not set up yet…") instead of 500. Auth tests for all routes.
- Web (`apps/web/src/modules/treasury/Statements.tsx`): "Record what it was…" on each open line (kind by direction; expense category with
  Bank charges as default, the open invoice or bill closest in amount first, or the other account); "Record as the rule says" for lines
  a rule matches; Rules section; "Who may reconcile" (owner edits, others see it). 36 Arabic machine drafts in `lib/i18nDecisions.ts`,
  including the 503 message.
- `sql/README.md`: 067 marked applied, 068 row added.

**Database / System Result.** 067 applied to live by Ben on 10 Nov (after the merge of #35), checked read-only afterwards: 5 RLS tables,
8 functions, no write grants. 068 not applied; a dry run on live inside a rolled-back transaction passed on 10 Nov (RLS on
`trs_match_rules`, 6 functions, anonymous callers cannot explain a line, the internal Bank charges helper and inserts are not open to
users), and a read-only check afterwards confirmed nothing was kept. **068 then applied to live by Ben via CLI** (its verification:
`anon_explains` false, `users_call_internal` false); read-only check afterwards: `trs_match_rules` with RLS, 6 functions, no user inserts.

**Safety Status.** `npm run lint` and `npm run typecheck` clean; tests pass (shared 66 + 1 skipped, API 327 + 7 skipped, web 97); all 68
migrations and 64 SQL tests pass locally (PGlite); documentation links OK. Not viewed in a browser. **068 must be applied before this
branch is merged**; until then the new routes answer 503 not_set_up. PDF reading (OCR) not started: waiting for Egyptian samples.

## 2026-11-10 — Bank statement import part 1 (sql/067, API, screens); 066 applied; Google decided; npm incident

**Objective.** Ben approved the bank import plan with answers to Q1–Q5 and the Google recommendations; build the import (part 1).
Record a mistake and its rule.

**Actions Completed.** Branch `docs/bank-answers-google`.
- Plan and decisions: Q1–Q5 answers and how each is built; PDF reading options (OCR prices, Arabic tables untested); a QNB Qatar PDF
  sample's layout (structure only; the file is git-ignored in `documentation/research/bank-samples/qnb/`). Google: Sheets A then C;
  Sign in with Google, then Google Chat; the rest when a customer asks.
- `sql/067_trs_bank_statements.sql` + `sql/tests/063_bank_statements.sql`: tables, import, match, unmatch, ignore, close and reopen,
  who may reconcile (company setting, default owner and head accountant).
- API `apps/api/src/modules/treasury/statements.ts` under `/v1/treasury/statements` (14 routes; suggestions from the shared engine;
  "confirm all exact matches"); permission keys `treasury.statements.view/import/reconcile`.
- Web: `apps/web/src/lib/statementFiles.ts` reads CSV, Excel (.xlsx), Word (.docx) and MT940 in the browser with no new library (zip via
  `DecompressionStream`), fingerprints the file (SHA-256) and guesses columns from English/Arabic headers; Treasury → Bank statements
  (import with column mapping and preview, imports list, reconcile and reopen periods) and one statement (suggestions, confirm, ignore,
  undo, confirm all exact). Arabic as machine drafts.
- 066 applied by Ben via CLI (verified from its output: users_can_set true, anon_can_set false).
- **Incident:** an `npm install` run inside the worktree resolved to the main checkout's `node_modules` and failed half-way, breaking
  tests and the dev server; Ben's `npm install` in the main checkout repaired it. Rule added to `agents.md`: never install packages
  from a worktree.

**Database / System Result.** 066 live. 067 not applied.

**Safety Status.** Lint, typecheck, tests (shared 66 + 1 skipped, API 319 + 7 skipped, web 97) pass; all 67 migrations and 63 SQL tests
pass locally. 067 must be applied before this branch is merged. Not viewed in a browser. Part 2 (explain a line, rules, bank charges
category, PDF reading) not built.

## 2026-11-10 — 065 applied; MT940 reader; inventory slice 3 (stock list, phone actions, blind counts sql/066)

**Objective.** Record Ben's apply of 065; start the bank import groundwork that needs no decision (MT940, after finding which formats
Egyptian banks offer); finish the inventory redesign (Q4, Q5, M3).

**Actions Completed.** Branch `feat/mt940-and-inventory-slice3`.
- 065: Ben applied it via CLI; verified read-only (all four `*_decider_not_requester` rules include `self_decided`).
- Bank formats searched online (no public sample statements exist): Banque Misr e-statement is PDF; CIB's corporate portal offers MT940;
  NBE and QNB claimed, unconfirmed. Recorded in `BANK_STATEMENT_IMPORT_PLAN.md` §11. `documentation/research/bank-samples/` git-ignored.
- `packages/shared/src/mt940.ts` (+ 6 tests): reads MT940 statements (several per file, reversals, entry dates across New Year,
  three-decimal currencies, :86: text), refuses a statement whose lines do not add up to its closing balance.
- Stock on hand: one row per item and warehouse; status Out / Low / OK per item. Phone bar of big buttons (Request, Receive, Count).
- `sql/066_blind_counts.sql` + `sql/tests/062_blind_counts.sql`: the company setting; the counts API leaves the expected quantity out
  for non-managers while counting; count screen hides those columns; switch in Settings → General.

**Database / System Result.** 065 live (applied by Ben). 066 not applied.

**Safety Status.** Lint, typecheck, tests (shared 66 + 1 skipped, API 305 + 7 skipped, web 88) pass; all 66 migrations and 62 SQL
tests pass locally. 066 must be applied before this branch is merged (the settings screen calls its function). Not viewed in a browser.

## 2026-11-10 — Inventory redesign: Ben's choices, and slice 1 (the item page)

**Objective.** Ben chose the inventory redesign options (Q1 A item page with tabs, Q2 A "what needs you today", Q3 A grouped menu,
Q4 B one row per item and warehouse, Q5 A phone cards) and MVP M3 (blind counts as a company setting). Build slice 1.

**Actions Completed.** Branch `ux/inventory-redesign`.
- Answers recorded in `documentation/planning/2026-11-10-inventory-redesign-options.md` and `2026-11-10-mvp-readiness.md`.
- `apps/web/src/modules/inventory/ItemPage.tsx` at `/inventory/items/:id`: totals, runs-out date, average cost (managers), tabs for
  stock by warehouse, movements, batches, units, cost and history; Edit reuses the item edit dialog. Linked from every Stock on hand
  row and every item in the Stock ledger. Tab styles added (logical properties, RTL-safe). Arabic as machine drafts.
- API: `GET /v1/inventory/ledger?itemId=` (checked id); `GET /v1/inventory/item-costs` (the owner-and-admin function inv_item_costs).
- `apps/api/test/new_routes_auth.test.ts`: the 12 routes added on 9–10 Nov need a signed-in user; item costs come from the function.

- **Slice 2:** `apps/web/src/modules/inventory/Overview.tsx` opens Inventory: four numbers, "Needs you today" (by role), shortcuts.
  Stock on hand moved to `/inventory/stock`; links updated (item page, setup wizard, Getting started, purchase order page). Menu
  grouped as Ben chose (MENU_GROUPS: Counting, Planning, Records and rules); icons for Stock on hand and Stock counts.

**Database / System Result.** None.

**Safety Status.** Lint, typecheck, tests (API 304 + 7 skipped, web 88) pass. Not viewed in a browser.

## 2026-11-10 — Setup wizard asks "What do you sell?" (UX decision D9)

**Objective.** Ben's D9: the wizard starts with "What do you sell?" and shows only the steps that fit; no language step.

**Actions Completed.** Branch `ux/d9-wizard`.
- `apps/web/src/modules/help/onboardingContent.ts`: step `business` replaces `language`; six choices (shop, food or drinks, medicine,
  cosmetics, building materials, something else); `stepsFor` shows the storage conditions step only for food, medicine and cosmetics;
  a unit hint per business on the items step; progress keeps the answer. Arabic as machine drafts (review sheet rows 35–45).
- `Onboarding.tsx`: the business step (one click chooses and moves on); the language step removed (language is chosen at sign-up and
  in the language chooser); "Fill everything" (demo) chooses cosmetics, the sample company.
- Tests: three new (storage step only for the three businesses; question right after the welcome, no language step; both languages
  complete); two updated.

**Database / System Result.** None.

**Safety Status.** Lint, typecheck, web tests (88) pass. Not viewed in a browser.

## 2026-11-10 — Overnight MVP readiness check; Stock counts screens; full business-day test (061)

**Objective.** Ben (9 Nov): check the whole ERP is a ready MVP overnight; decisions in the morning.

**Actions Completed.** Merged in PR #30 (via #31). Report: `documentation/planning/2026-11-10-mvp-readiness.md`.
- Wiring checks by script: 234 web API calls all reach a route with the right method; 193 database calls match a function and its
  parameter names; 112 table reads name existing tables and columns. No breakage.
- `sql/tests/061_mvp_business_cycle.sql`: a full business day with accounting and treasury on; the ledger agrees with the records
  (debits = credits, inventory, receivables, payables, goods received not invoiced, bank, cash, revenue, returns, cost of sales, count
  loss, stock, audit chain, isolation).
- Inventory → Stock counts screens (the database and API of sql/042 had no screen).
- All 65 migrations and 61 SQL tests also run locally now (Postgres in Node with stand-ins for Supabase's auth and vault), so database
  changes can be tested before a push.
- Morning: one lint error in the statement reader fixed (CI lint step).

**Database / System Result.** None (no migration). Deployed with PR #30 on 10 Nov.

**Safety Status.** CI green on #30 (lint, typecheck, tests, web build, SQL tests). Stock counts screens not yet viewed in a browser.
Decisions M1–M4 open in the report.

## 2026-11-09 — Bank import plan, simulated Central Bank of Egypt rates, Google Sheets options, Arabic review sheet

**Objective.** Ben's next priorities: the bank statement import plan (plan first, code after his approval), the Central Bank of Egypt
exchange rate as a simulated source, and a short Google Sheets options note. Build the parts that need no decision straight away.

**Actions Completed.** Branch `plans/bank-import-cbe-sheets`.
- `documentation/plans/BANK_STATEMENT_IMPORT_PLAN.md`: formats, matching tiers, unmatched lines, who approves, data model, five
  questions for Ben and the sample files we need.
- `packages/shared/src/bankStatements.ts` (+ 28 tests): CSV reading, statement amounts and dates (Arabic digits, brackets, Excel
  serials), rows to lines with an error list, line fingerprints against double imports, match suggestions (exact, strong, possible)
  and groups. Pure functions; no screen or database uses them yet.
- Central Bank of Egypt, simulated: `apps/api/src/lib/rates/cbe.ts` (buy and sell from the stored daily mid rate ± 0.25%, labelled
  simulated; live mode refuses), `GET /v1/core/fx/cbe`, a table under Settings → Integrations → Exchange rates with a SIMULATED badge.
  The simulated rates are never saved, so `core_fx_rate` can never convert with them (a test checks the route and the rates job).
  Found: `core_fx_rate` picks between sources on the same day alphabetically; must be fixed (explicit preference) before any second
  stored source, i.e. before live CBE rates.
- `documentation/planning/2026-11-09-google-sheets-options.md`: uses, options A (files), B (live Google connection), C (read-only
  link), recommendation A then C.
- Arabic: the CBE texts are machine drafts; `documentation/plans/2026-11-09-arabic-review-sheet.md` lists them with batch 3's (34).

**Database / System Result.** None. No migration.

**Safety Status.** Lint, typecheck, tests (shared 60 + 1 skipped, API 290 + 7 skipped, web 85) pass; doc links OK. CBE screen not
viewed in a browser. Bank import screens and migration wait for Ben's approval of the plan.

## 2026-11-09 — 063 applied to live; sole-approver exception for the other approvals (065); stray root files removed

**Objective.** Record Ben's apply of 063; build decision D1b ("A, all of them"); remove three scratch files committed to `main` by a
`git add .` (commit `5c5e556`).

**Actions Completed.** Branch `db/d1b-self-approval`.
- `sql/065_sole_approver_more.sql`, generated from the latest definitions of `inv_decide_adjustment` (sql/025), `inv_decide_transfer`
  (033), `sal_decide_note` (037) and `inv_decide_count` (042) with only the sole-approver change; `self_decided` columns and the four
  `*_decider_not_requester` rules. Manual journals unchanged (owner can post directly). Test `sql/tests/060_sole_approver_more.sql`.
- No web change: those screens already offer Approve by permission; the database refuses when someone else must decide.
- `agents.md` exception text, decisions file D1b answer, `sql/README.md` rows 063 and 065.
- Removed `Untitled-1.ps1`, `test.py` (API network checks, no secrets) and `sasas.md` (a pasted note) from the repo root; `.gitignore`
  lists them and the other root scratch notes.

**Database / System Result.** 063 applied to live by Ben via CLI after CI passed test 058 on PR #28. Verified read-only: rule
`decided_by IS NULL OR decided_by <> requester_id OR self_decided`, `self_decided` column present, `users_call_helper` and
`anon_decides` false, 0 self-decided rows. 065 not applied.

**Safety Status.** 065 to be applied only after test 060 passes in CI. After this is merged, `git pull` deletes the three removed files
from the local checkout too (Ben agreed).

## 2026-11-09 — Migrations 062 and 064 applied to live; 063 fixed

**Objective.** PR #27 was merged while its SQL tests were still running. The tests then failed on 058 (sole-owner approval), and the
deployed API reads `pur_order_lines.received_qty`, which only exists after 064.

**Actions Completed.**
- Rolled-back dry runs of 062 and 064 on live (each file with `commit` replaced by `rollback`): both ran without error.
- **063 fix** (branch `db/fix-063-self-approval`): the table rule `inv_requests_decider_not_requester` from sql/006 still refused a
  decision by the requester. 063 now adds `inv_requests.self_decided` and changes the rule to
  `decided_by is null or decided_by <> requester_id or self_decided`; only `inv_decide_request` sets the flag, for a sole approver.
  Test 058 also checks that an unflagged self-decision is refused by the table.

**Database / System Result.** 062 and 064 applied to live by Ben via `supabase db query --linked -f`, from the main checkout. Read-only
verification: `anon_edits_customers` false, `users_edit_items` true, `anon_receives` false, 4 new functions, received-quantity check
present, 0 received orders not marked full, 0 open orders with receipts. 063 not applied.

**Safety Status.** 063 to be applied only after test 058 passes in CI on the fix PR, then verified (`decider_rule` shows `self_decided`).
Between the merge of #27 (20:15) and the applies, purchase order pages could fail on the live app.

## 2026-11-09 — UX decisions, batch 3 (migrations 062-064): editing records, sole-owner approval, partial receipts

**Objective.** Ben's decisions D4, D1 and D3 (`documentation/planning/2026-11-09-ux-decisions.md`), which need database changes.

**Actions Completed.** Branch `db/batch3-decisions`.
- **D4, `sql/062_edit_records.sql`:** edit customers, suppliers (name, contact, city, phone) and items (English and Arabic name); codes,
  SKUs and units stay fixed; old and new values audited. API `PUT /v1/sales/customers/:id`, `/v1/purchasing/suppliers/:id`,
  `/v1/inventory/items/:id`. Web: **Edit** on the customer and supplier lists and on Stock on hand.
- **D1, `sql/063_sole_approver.sql`:** an owner or admin may approve their own stock request only while the company has no other active
  owner or admin; marked `inventory.request.self_approved`. The request page offers Approve with a note; the refusal message now says
  another owner or manager must approve. Stock requests only: follow-up question D1b added to the decisions file. `agents.md` notes the
  exception.
- **D3, `sql/064_partial_receipts.sql`:** per-line `received_qty`; `pur_receive_lines` with "Is the rest still coming?" (yes keeps the
  order open, shown as "Partly received"; no closes it short); bills capped by what arrived; a partly received order cannot be cancelled;
  the forecast's "on order" no longer counts goods already in. API `POST /v1/purchasing/orders/:id/receive` takes `{ lines, restComing }`
  (no body = receive everything left, as before). Web: receive form on the purchase order page and a Received column. The sample-data
  demo keeps the one-step receipt.
- SQL tests `sql/tests/057`-`059`; Arabic for every new text; `sql/README.md` rows.

**Database / System Result.** None yet. To apply after CI passes, in order 062, 063, 064, with a rolled-back dry run first. 064 must be
live before this branch is merged (the API reads `received_qty`).

**Safety Status.** Lint, typecheck, `npm test` (shared 32 + 1 skipped, API 285 + 7 skipped, web 85) pass. The SQL tests run only in CI
(no local database). Not viewed in a browser.

## 2026-11-09 — UX decisions, batch 2 (no database change): complete record history, Stock value page, "Paid now" on expenses

**Objective.** Ben's decisions D7, D8 and the record-history follow-up (`documentation/planning/2026-11-09-ux-decisions.md`). D4 (editing
customers, suppliers and items) needs new database functions, so it moves to the migrations batch with D1 and D3.

**Actions Completed.** Branch `ux/batch2-decisions`.
- **History:** stock requests, transfers, purchase orders, sales orders and tasks use `RecordHistory`, which asks the server for that
  record only (`/v1/core/audit?entity=`), so older records no longer show "No history yet"; it reloads when the record's status changes.
- **D8:** Accounting → Stock value is its own page (Accounting setup links to it); it states the effect on this month's profit before
  posting, and says how many items are not shown when more than 50 differ. Posting stays owner or head accountant.
- **D7:** "Paid now" on the expense form records the payment at once, from the cash box or bank account last used (or cash/bank without
  treasury). If the payment is refused, the expense stays recorded and the message says to pay it from Payments. Unpaid expenses in the
  payment list now show category, note and supplier (`/v1/finance/open-items` returns `detail`).

**Database / System Result.** None.

**Safety Status.** Lint, typecheck, `npm test` (shared 32 + 1 skipped, API 285 + 7 skipped, web 85) pass. Not viewed in a browser.
"Paid now" is two server calls, not one transaction: a refused payment leaves an unpaid expense, which the message reports.

## 2026-11-09 — UX decisions, batch 1 (no database change): time zone dates, no draft note, quick-add, My settings, searchable lists

**Objective.** Build the decisions Ben answered in `documentation/planning/2026-11-09-ux-decisions.md` that need no database change.

**Actions Completed.** Branch `ux/batch1-decisions`.
- **D11:** default dates follow the company time zone (`lib/dates.ts`, tested with 23:30 UTC on 31 Dec = 1 Jan in Cairo), set when
  the session loads; used by accounting, finance, invoices, the lock date and stock revaluation.
- **D2:** the "Arabic is a draft / still being reviewed" and "most screens are English" notes are gone (help, tour, language
  chooser, General); tests now expect no note.
- **D5:** "+ New" beside the customer or supplier in a new order opens a name-and-phone pop-up; the new one is chosen straight away.
- **D10:** Settings → My settings (language, account and password, notifications, connect phone) for everyone; General, Users,
  Branches, Apps and Audit log now need the matching manage permission, so staff see only their own page.
- **Search:** `components/SearchSelect.tsx` (tested; Arabic matching ignores hamza, diacritics and taa marbuta) replaces the
  customer, supplier, item and account dropdowns in orders, journals and statements.
- Arabic machine drafts in `lib/i18nDecisions.ts`.

**Database / System Result.** None.

**Safety Status.** Lint, typecheck, `npm test` (shared 32 + 1 skipped, API 285 + 7 skipped, web 85) and doc links pass. Not viewed in
a browser. "My notifications" explains where messages arrive; choosing them per person needs server work (batch 2 or later).

## 2026-11-09 — Reconcile active product and documentation status

**Objective.** Reconcile active product wording and status dates after the audit of the repository audit fixes. Keep dated audit and planning material as historical evidence.

**Actions Completed.** Updated `agents.md`, `README.md` and `PRODUCT_BRIEF.md` to distinguish the first built warehouse/stock capabilities from broader inventory workflows and future business tracks. Updated the README status date and described the recorded `sql/061` live status and AI notice v2 prerequisite. Replaced the checklist's mixed current/history content with a concise status page and moved its dated detail blocks to `documentation/archive/checklist-detail-2026-11-09.md`. Rewrote PRODUCT_BRIEF around the current product and moved the 29 Oct phase-one thesis to `documentation/archive/product-brief-phase-0-2026-10.md`. Added the historical-only `archive/` authority and `PRODUCT_BRIEF.md` to the root allowlist in `documentation/README.md`. Updated `documentation/reviews/2026-11-09-audit-fix-audit.md` to record PRs #17 and #18 and this follow-up.

**Database / System Result.** None. The worklog's existing 9 Nov entry records that migration 061 was applied by Ben; this documentation change did not access or change the database.

**Safety Status.** Documentation-only. Relative links in the changed documents were checked; no typecheck, tests, SQL checks, browser checks or deployment were run. Historical task and product notes remain in the archive with clear non-current labels.

## 2026-11-09 — UX audit of every screen; fixes that needed no decision

**Objective.** Ben: "there are a lot of UX choices that are just stupid, check for all", then "do all the fixes, then write an MD where
I answer and we work together". Three reviewers read every screen's code (about 80 findings); the most serious claims were checked in
the code before acting.

**Actions Completed.** Branch `fix/ux-audit`, in four commits: broken things (order warehouse placeholder, amounts with commas and Arabic
digits, Finance loading forever with Sales or Purchasing off, journal crash on a half-typed currency, six unmapped server error codes,
server errors in Arabic, the wizard's false "Invitation sent", wizard dismissal per tab); buttons that follow the server's permissions
and confirmations on permanent actions; dead ends (rejected stock request, "Create invoice" on a delivered order, real request numbers,
ledger labels, wrong phone code shown as success); plain wording in Integrations, owner home, profit, tour, help and the outbox. New
`lib/numbers.ts` (tested), `lib/i18nErrors.ts` (tested against every server message), `lib/i18nUxAudit.ts`. API: `rpc.ts` messages,
`requestNumber` on sales orders. Shared: `formatMoney` cannot throw (tested). Decisions and the larger remaining items are in
`documentation/planning/2026-11-09-ux-decisions.md` for Ben to answer.

**Database / System Result.** None. No SQL change.

**Safety Status.** Lint, typecheck, `npm test` (shared 32 + 1 skipped, API 285 + 7 skipped, web 80) and doc links pass. Not viewed in a
browser; the smoke test runs in CI. New Arabic is machine drafted. Not deployed until Ben merges.

## 2026-11-09 — Whole-app redesign, step 1: a left menu in every app

**Objective.** Ben liked the Integrations redesign and asked to revise every menu the same way. His choices: a left list in every app;
record lists stay full-width tables that open a full page; an overview for the big apps (Inventory, Sales, Purchasing, Finance,
Accounting, Treasury); Inventory first. This is the shared first step; each app then gets its own pull request.

**Actions Completed.** The dropdown menu in the top bar is gone. `components/AppMenu.tsx` is now one `AppSideMenu`: the left list on a
desktop (stays in view, scrolls on its own) and the same list as the drawer on a phone. `Shell.tsx` uses it, `styles.css` drops the old
top-bar menu styles and hides the list when printing, and the smoke test finds pages through it. Integrations' own list sits below the
top bar and is a little narrower beside the new menu.

**Database / System Result.** None.

**Safety Status.** See the pull request for checks. The look needs Ben's check in a browser: every app changes at once.

## 2026-11-09 — Settings > Integrations redesigned (Ben's choices); Online orders moved to Sales

**Objective.** Ben found the page ugly and chose a new design through interactive options: a list on the left and one integration on
the right, an overview first with a summary and a "needs attention" list, one clear status badge, a simple form, the app's existing
theme, and real logos. He also set the rule: Settings connects an integration, the apps use it.

**Actions Completed.** `IntegrationsSettings.tsx` rewritten around that layout; `ProvidersSettings.tsx` now exports the provider form and
AI notice; new `IntegrationHeader.tsx` (logo, badge, "Used in" link to the app it feeds) and `integrationStatus.ts` (off, test, live,
problem; tested). Online orders moved from Settings to Sales (`sales/OnlineOrders.tsx`, `/sales/online-orders`), with the same permission
as its API route (`core.integrations.view`), so only owners and admins see it for now. AI notice and exchange rates are their own items
in the list. Eight logos in `apps/web/public/integrations/`: Simple Icons files (CC0; the marks stay their owners' trademarks) and
Paymob's from paymob.com. Fawry and Bosta keep a letter mark until files are supplied. New strings have Arabic machine drafts for Ben's
review. Styles use existing tokens and logical properties.

**Database / System Result.** None. No API or SQL change.

**Safety Status.** Lint, typecheck, `npm test` (shared 30 + 1 skipped, API 285 + 7 skipped, web 72) and the web build pass. **Not viewed in
a browser by the agent:** Ben checks the look, Arabic layout and a phone width. A real AI screen in the apps and using exchange rates in
documents remain later plans.

## 2026-11-09 — Demo company stock value corrected on live (Ben)

**Objective.** Bring the demo company's inventory books into line with quantity × average cost. The gap came from the demo seed, which
set average costs directly with no cost history (see the 6 Nov entries); it was a sample-data artefact, not a posting error.

**Actions Completed.** Read-only preview first: 45 items, books EGP 3,723,858.67, target EGP 3,141,758.08, net −EGP 582,100.59 (same as
6 Nov). Ben then ran the correction as owner in Accounting setup.

**Database / System Result.** On live (ggoerp), Demo Cosmetics Factory only: one entry, `JE-002677` dated 2026-11-09, debits and credits
EGP 582,100.59 each; 45 item lines, net −EGP 582,100.59 on inventory; 45 `inv_cost_log` revaluation rows; 1 audit row. The check now
shows books = target = EGP 3,141,758.08 and 0 items different. Permanent, append-only entry.

**Safety Status.** Verified read-only after posting. The trial balance screen and the item statements were not opened in a browser.

## 2026-11-09 — Second review of the audit fixes: findings checked and small fixes

**Objective.** A reviewer's report (`documentation/reviews/2026-11-09-audit-fix-audit.md`) audited the fixes. Each finding was checked
before acting on it.

**Actions Completed.**
- **"061's regex rejects hosts starting with s": not a defect.** The file holds one backslash (`[^\s/]`; byte dump of `main`). Tested on
  live's Postgres read-only: `https://server.example` is accepted by that pattern and rejected only by a doubled backslash, which is not
  what the file or live has. `sql/061` needs no change. `sql/tests/056` gains a host starting with `s` and an address with no host.
- **Under-declared `Content-Length`: tested, not a bypass locally.** Raw socket to `wrangler dev`, `/webhooks/fawry`: declares 200 KB and
  sends 200 KB gives 413; declares 10 and sends 200 KB gives 400, so the handler saw only the declared bytes. Local Workers runtime
  only, not checked on Cloudflare's edge.
- **Inventory wording fixed** in README, PRODUCT_BRIEF and agents.md: core stock and inventory are built; a deeper inventory track is
  next.
- **AI cap comment fixed** (`aiService.ts`): overrun grows with requests in flight; speech cost is an estimate; provider spending
  limits are not set, and must be before our keys are added. Comment only.
- **No action, by Ben's decision:** personal files in the public repository (accepted 6 Nov), branch protection and provider limits
  (skipped 9 Nov). **Still open:** the two ADR-0004 links (folder blocked for agents).

**Database / System Result.** None changed. One read-only query on live.

**Safety Status.** Lint, typecheck, `npm test` and doc links: see the pull request. The updated SQL test runs in CI on the pull request.

## 2026-11-09 — Positioning: general-purpose ERP; root files archived

**Objective.** Ben set the positioning (9 Nov): the ERP is general-purpose and will cover every track; warehouse and accounting are
built, inventory and the work around it come next. He also asked for the unneeded root files to be moved out (repo audit finding 7).

**Actions Completed.** `agents.md`, `README.md` and `PRODUCT_BRIEF.md` now describe a general-purpose ERP, Egypt first; CRM, HR and
similar tracks are "not planned yet, each its own module with an approved plan" instead of out of scope. Fourteen root files (scratch
notes, old AI handoffs, the integrations PDF, the trial workbook, the email zip) moved to `documentation/archive/root-files-2026-11/`
with a README saying what each was; one link inside `QUESTIONS_FOR_BEN.md` fixed. Branch `docs/positioning-cleanup`.

**Database / System Result.** None.

**Safety Status.** Doc link check passes (90 files). Not done: the two ADR-0004 links (the ADR folder is blocked for agents by Ben's
permission settings, so Ben edits them), the `{{PRODUCT_NAME}}` placeholder (no name chosen yet).

## 2026-11-09 — `sql/061` applied to live; record of the 6 Nov UI merge and revert and the audit deploy

**Objective.** Record what reached live on 6 Nov night and on 9 Nov, which the entries below do not (they were written before it
happened).

**Actions Completed.**
- **UI redesign merged, then reverted (6 Nov).** PR #11 (`integrations-all` → `main`, merged 20:52, deploy run green) carried the
  other session's UI redesign (`7ccf4c8`, `3930e0d`: shell, side menu, icons, Home, integration settings, `styles.css`, `theme.css`,
  `scripts/dev.mjs`) with three docs commits. The new look did not meet our standard, so Ben reverted the two UI commits in PR #12
  (`0f70d20`, `a439c4b`, merged 20:56, deploy green); the docs commits stayed. The redesign is dropped: it will be redone from `main` in
  small separate changes. `integrations-all` now holds only one more UI commit (`2e4aaf8`) not on `main` and is abandoned.
- **Repo audit fixes deployed (6 Nov).** PR #13 merged 21:06 (deploy green 21:07); PR #14 (SQL test start fix) merged 21:17 (deploy and
  SQL tests green; all 56 SQL tests, including 061 and test 056, passed). `DEMO_AUTOFILL_EMAILS` set by Ben at 21:07, so the 21:17
  deploy shows "Fill with sample data" again.
- **`sql/061` applied to live (9 Nov) by Ben**: `npx supabase db query --linked -f sql/061_ai_notice_version.sql` (from the worktree
  copy, identical to `main`). Updated `sql/README.md` and the checklist to say so.

**Database / System Result.** `sql/061` on live (ggoerp): `core__ai_notice_version()`, `core__ai_consent_current(uuid)` and the trigger
`core_integrations_ollama_url` exist (read-only check); its verification printed `users_check_consent = false`,
`users_read_state = false`, `anon_consents = false`. The one active AI consent is for notice `v1`, which no longer counts: **AI is off
on live until the owner accepts notice v2** in Settings → Integrations.

**Safety Status.** No data changed by 061. Not done: the owner's acceptance of notice v2; a browser check of the AI settings screen.
Docs-only change in this entry's pull request.

## 2026-11-06 (night) — SQL tests in CI could not start since 20:26; fixed in the workflow

**Objective.** The SQL workflow on PR #13 and on `main` failed with "the local database could not start".

**Actions Completed.** Cause: `supabase start` applies `supabase/migrations/`, which since commits `11c34fe` (20:26) and `a32463c`
(20:32) holds copies of 056 and 057 written by `supabase db push`. On the empty CI database they run before 001-055 exist
(`relation "public.core_integrations" does not exist`), so every SQL-test run after 19:13 failed to start and tested nothing; the
repo audit change (N12) made that visible instead of green. `.github/workflows/sql-tests.yml` now removes `supabase/migrations/`
inside the throwaway runner before starting; `scripts/ci-sql-tests.sh` applies `sql/` in full as before. Branch `fix/sql-ci-start`.

**Database / System Result.** None. The files in the repository and live's migration history are unchanged.

**Safety Status.** The fix is proven only when the SQL job on its pull request is green; that run is also the first real test of
`sql/061` and test 056. Do not apply `sql/061` to live before it.

## 2026-11-06 (night) — Repo audit fixes: webhook body caps, outbox retry, AI notice v2 (`sql/061` written, NOT applied), CI and docs

> **Superseded (marked 9 Nov):** committed (`b925d51`, at Ben's request) and deployed through PR #13 on 6 Nov; `sql/061` applied to
> live on 9 Nov. See the 2026-11-09 entry above. Kept as it was written.

**Objective.** Ben asked to check `REPO_AUDIT_REPORT.md`, find more, review the fixes critically, then "do all fixes needed" without
touching the UI work another session is doing. The audit, its addendum (N1–N12) and the reverse review are now in
`documentation/reviews/2026-11-06-repo-audit.md` and `documentation/reviews/2026-11-06-repo-audit-fixes-reverse-review.md`; a second
reviewer's reply (`REPLY_TO_CLAUDE_CHAT.md`) was checked point by point and accepted.

**Actions Completed.** On branch `fix/repo-audit` (worktree `.claude/worktrees/repo-audit`, from `integrations-all` at `ad4fde2`):
- API: body caps before reading (`middleware/bodyLimit.ts`; 100 KB webhooks, 1 MB Shopify, 5 MB audio); outbox records each result with
  retries and an ambiguous-`INVALID_STATE` check, and stops cleanly instead of throwing (`jobs/outbox.ts`); Ollama never follows
  redirects; AI usage write retried; soft-cap comment. New tests `body_limit.test.ts`, `outbox_record.test.ts`, one in `ai.test.ts`.
- `sql/061_ai_notice_version.sql` (new): notice version `v2` in the database, consent replaced and audited, Ollama under the notice,
  withdrawal switches Ollama off, https-only Ollama address when saved or changed. New `sql/tests/056_ai_notice_version.sql`;
  tests 051 and 055 updated for Ollama needing the notice. `AI_NOTICE_VERSION` = `v2`; settings screen and Arabic strings updated
  (5 changed, 1 new: machine drafts for Ben's review).
- CI: `sql-tests.yml` runs on every pull request and fails when the database cannot start; `ci-deploy.yml` checks doc links
  (`scripts/check-doc-links.mjs`) and no longer builds in an autofill account.
- Docs: 7 broken links fixed (2 in the ADR left to Ben, listed in `scripts/check-doc-links.known.txt`); README, `sql/README.md`,
  checklist (overview rewritten; 28 Oct task list moved to `documentation/archive/checklist-2026-10-task-list.md`), ARCHITECTURE.md
  written, plans index rebuilt, PRODUCT_BRIEF facts, agents.md (browser rule, research), `.gitignore` (research media only), this
  worklog (11-05 review entry moved into date order, superseded notes on six stale entries), integrations report (Ollama claim,
  merge step).

**Database / System Result.** None. `sql/061` is written, not dry-run (no local database on this machine) and not applied. Nothing
deployed. Read-only checks only: `gh repo view` (public, 0 forks; Ben accepted this), `gh run list` (five green SQL-test runs on 6 Nov).

**Safety Status.** `npm run lint`, `npm run typecheck` and `npm test` pass in the worktree against its own `packages/shared` (shared 30
+ 1 skipped, API 285 + 7 skipped, web 67). Not run: SQL tests (CI runs them on the pull request), the browser smoke test (CI), any
browser check. **Before merging:** set the `DEMO_AUTOFILL_EMAILS` repository variable; let the SQL workflow pass. **After merging:**
apply `sql/061` right after the deploy: until then the screen asks for notice `v2` and accepting changes nothing (the old database keeps
the `v1` row); with `061` but the old Worker, accepting would fail. Once both are live, every company's owner must accept the AI notice
again before AI works. Left for Ben: the two ADR-0004 links, the
positioning sentence (agents.md, PRODUCT_BRIEF), branch protection, OpenAI and ElevenLabs spending limits. Not done to avoid clashing
with the other session's UI work: ConnectPhone header, screen preload. No commit made by me.

## 2026-11-06 (night) — Applied `sql/059` (Shopify orders) and `sql/060` (AI state) to live (ggoerp) by Ben via CLI

**Objective.** Make the Shopify "Orders from the store" list and the AI "Try it" box work on live; with this, 056 to 060 are all applied.

**Actions Completed.** Ben ran `npx supabase db query --linked -f` for 059 (verification `users_ingest = false`, `anon_tests = false`) and 060 (`users_read_state = false`). He also ran 058 a second time (rerun-safe; same result) after a mistyped file name. I checked read-only and re-ran tests 051, 053, 054 and 055 inside rolled-back transactions.

**Database / System Result.** `sal_shopify_orders` has row level security on; `ai__provider_state` exists; users cannot read the Shopify keys or the AI state; Shopify now has four fields (the optional warehouse code added by 059). Tests 051 (rechecked because 059 replaced the provider field list), 053, 054 and 055 pass on live. No data changed (no shipments, no imports).

**Safety Status.** Every new provider is off and simulated for every company; no keys exist. Stage E code (AI and voice) is still uncommitted, so the "Try it" box appears only after it is committed, merged and deployed. No commit made by me.

## 2026-11-06 (night) — Applied `sql/058` (Bosta shipments) to live (ggoerp) by Ben via CLI

**Objective.** Make the Bosta shipments section on the sales order page work on live.

**Actions Completed.** Ben ran `npx supabase db query --linked -f sql/058_bosta_shipments.sql`; its verification printed `users_apply = false`, `anon_creates = false`. I then checked read-only and re-ran test 053 inside a rolled-back transaction.

**Database / System Result.** `sal_shipments` and `sal_shipment_events` exist with row level security on; users cannot read the Bosta keys function; no shipments yet. Test 053 passes on live.

**Safety Status.** Bosta stays off and simulated for every company until switched on; no keys exist. 059 and 060 are still not applied. No commit made by me.

## 2026-11-06 (night) — Status check: integrations A to E (pause requested by Ben)

> **Superseded (marked 6 Nov night, repo audit N2):** 058, 059 and 060 were applied later that night, and stage E was committed and merged to `main`; see the entries above. Kept as it was written.

**Objective.** Ben paused the work to check everything done so far and bring this log up to date.

**Actions Completed.**
- Live database checked read-only: `sql/056` and `sql/057` are applied; `sql/058` (Bosta), `sql/059` (Shopify) and `sql/060` (AI state) are **not** on live. Each passed its dry run with its test in a rolled-back transaction, with a deliberate-break check caught.
- Git: stages A to D are committed and pushed by Ben (last commit `20e5471`, Shopify; PR #9 merged before it). Stage E (AI and voice) is in the working tree, not committed.
- The entry "Payment link migration dependency staged locally" (another agent) was marked superseded, since 056 and 057 were applied afterwards.
- Re-ran every check on the current tree: `npx biome ci` (no errors), `npm run typecheck` (no errors), `npm test` (shared 31, API 271 + 7 skipped, web 67). Smoke test passed (4) after the last screen change.

| Stage | What | Database | Code |
| --- | --- | --- | --- |
| A | Provider settings, AI consent and caps | 056 on live | committed |
| B | Paymob and Fawry pay links, signed callbacks | 057 on live | committed |
| C | Bosta shipments, status webhook | 058 not applied | committed |
| D | Shopify orders in | 059 not applied | committed |
| E | AI assistant, test, speech to text | 060 not applied | not committed |
| F | Bank statement import, CBE rate entry | not started | not started |
| G | Setup guide for every key | not started | not started |

**Database / System Result.** None changed by this check (read-only queries only). Screens for C, D and E fail to load their data on live until 058, 059 and 060 are applied; no keys exist, so nothing reaches any provider.

**Safety Status.** Open items: apply 058, 059, 060 (Ben runs them, or says "apply"); commit stage E; unconfirmed provider details listed in each stage's entry (Paymob reference field and hmac location, Fawry V2 recipe, Bosta body fields, Shopify payload fields) are settled by one test transaction each once keys exist; the Arabic strings are machine drafts awaiting Ben's review; Google Sheets/Drive (PDF row 6) is still undecided. No commit made by me.

## 2026-11-06 (night) — Payment link migration dependency staged locally

**Objective.** Resolve the failed Supabase CLI attempt to apply payment-link migration 057.

**Actions Completed.** The CLI migration folder contained 057 but not its declared prerequisite 056. Added a timestamped copy of sql/056_provider_connections.sql ahead of 20261106182028_057_payment_links.sql, and refreshed the 057 copy from its canonical SQL source. Migration 056 defines core__provider_credentials(uuid, text), which 057 calls when creating provider payment links and handling callbacks.

**Database / System Result.** The CLI attempt stopped while defining fin__link_credentials because core__provider_credentials was absent. No migration was applied to live; 056 and 057 remain pending.

**Safety Status.** No live retry, production schema change, commit or push was made. Apply 056 before 057 only after Ben's explicit approval.

**Later the same night:** superseded. Ben applied 056 and 057 with `supabase db push`; see "Applied `sql/056` and `sql/057` to live" below (checked read-only, tests 051 and 052 pass on live).

## 2026-11-06 (night) — AI assistant and voice transcription built; `sql/060` NOT applied

> **Superseded (marked 6 Nov night, repo audit N2):** `sql/060` was applied later that night; see the entries above. Kept as it was written.

**Objective.** Ben's AI rules in working code: owner consent before data goes to OpenAI or ElevenLabs, USD 100 a month on our keys, Ollama (the company's own AI) as the alternative; built in simulated mode until keys arrive.

**Actions Completed.**
- `sql/060_ai_state.sql`, `sql/tests/055_ai_state.sql`: `ai__provider_state` (service role).
- `apps/api/src/lib/aiProviders.ts`: OpenAI chat and speech to text, Ollama chat, ElevenLabs speech to text (injected fetch); cost estimates rounded up; the Ollama address must be a public https host name (no localhost or IP numbers), so our server cannot be pointed at internal addresses.
- `apps/api/src/lib/aiService.ts` (secret-key allowlist: reads the saved AI keys and writes the usage log): chooses Ollama, else OpenAI, for chat; ElevenLabs, else OpenAI, for speech; refuses without consent; our key is capped at `AI_MONTHLY_CAP_USD` (default 100) in all and `AI_COMPANY_CAP_USD` (default 25) per company, and always uses our model; a company's own key is not capped; every call is logged with its estimated cost.
- `apps/api/src/modules/core/aiRoutes.ts`: `POST /v1/core/ai/assistant` (reads items and stock with the caller's own sign-in, sends only those rows as data, returns text; cannot change anything), `/test`, `/transcribe` (audio up to 5 MB, text back). New env names `AI_COMPANY_CAP_USD` (plus `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`, `AI_MONTHLY_CAP_USD` from earlier).
- `apps/web`: "Try it" under the AI notice in Settings → Integrations (ask, test the connection, transcribe a recording); `lib/api.ts` lets a file upload set its own type; Arabic strings.
- Tests: `apps/api/test/ai.test.ts`.
- **Not built:** voice approvals by phone or WhatsApp voice note (needs the WhatsApp number and a decision path through the same approval functions); the assistant searching anything other than items and stock.

**Database / System Result.** Dry run of 060 on live (ggoerp) inside a rolled-back transaction: passed; deliberate break (OpenAI shown on without consent) caught. **Nothing applied to live.**

**Safety Status.** `npm run typecheck`, `npx biome ci`, `npm test` (shared 31, API 271 + 7 skipped, web 67) and the smoke test pass. Prices used for the cap are estimates from the vendors' list prices and are rounded up. No keys exist. Apply 058, 059, 060 only through Ben. No commit made.

## 2026-11-06 (night) — Shopify orders in built; `sql/058` and `sql/059` NOT applied

> **Superseded (marked 6 Nov night, repo audit N2):** `sql/058` and `sql/059` were applied later that night; see the entries above. Kept as it was written.

**Objective.** Shopify orders arrive as open sales orders (matched by SKU), built in simulated mode until Shopify keys arrive. Ben also asked for any SQL to be applied; the apply of 058 was blocked by the safety classifier and Ben interrupted, so nothing was applied.

**Actions Completed.**
- `sql/059_shopify_orders.sql`, `sql/tests/054_shopify_orders.sql`: `sal_shopify_orders`; `sal__ingest_shopify_order` creates one open sales order per Shopify order (customer by phone, warehouse by the optional `warehouse_code` setting else the oldest), or keeps the whole order as `review` with the reason (unknown SKU, other currency, one SKU at two prices, no lines); `sal_shopify_test_order` for simulated mode.
- `apps/api/src/lib/store/shopify.ts` and `POST /webhooks/shopify`: the company is found by `X-Shopify-Shop-Domain`, the base64 HMAC-SHA256 of the raw body is checked against the company's API secret, only `orders/create` and `orders/paid` are used. Sales routes: list online orders, send a test order. The file is on the secret-key allowlist (webhook ingestion).
- `apps/web`: "Orders from the store" under the Shopify card in Settings → Integrations (hidden in demo mode); Arabic strings; the optional warehouse code field.
- Tests: `apps/api/test/shopify.test.ts`.
- Stock and money are never touched: the order starts open and stock still needs the normal approved request. Pushing our stock levels to the store and publishing products are not built.
- **Unconfirmed until a Shopify test order:** the exact payload fields (we read `id`, `name`, `currency`, `customer`, `shipping_address`, `line_items[].sku/quantity/price`).

**Database / System Result.** Dry run of 059 on live (ggoerp) inside a rolled-back transaction: passed; deliberate break (two prices accepted) caught. **Nothing applied to live.**

**Safety Status.** `npm run typecheck`, `npx biome ci`, `npm test` (shared 31, API 247 + 7 skipped, web 67) and the smoke test pass. No keys exist. Apply 058, then 059, only through Ben (a command Ben runs himself, or an explicit "apply"). No commit made.

## 2026-11-06 (night) — Bosta shipments built; `sql/058` NOT applied

> **Superseded (marked 6 Nov night, repo audit N2):** `sql/058` was applied later that night; see the entries above. Kept as it was written.

**Objective.** Create a Bosta delivery from a sales order and follow its status, built in simulated mode until Bosta keys arrive.

**Actions Completed.**
- `sql/058_bosta_shipments.sql`, `sql/tests/053_bosta_shipments.sql`: shipments and event tables; create, cancel, simulate-step functions; `sal__apply_shipment_status` (service role) applies a Bosta state once, never reopens a finished shipment and never touches stock or money.
- `apps/api/src/lib/shipping/bosta.ts`: create-delivery request and the webhook check. Bosta's webhook is unsigned, so `POST /webhooks/bosta` requires the secret header we ask Bosta to send, compared with the company's saved webhook secret (found through our own reference). Sales routes: list, create, cancel, simulate-step for shipments.
- `apps/web`: `Shipments.tsx` on the sales order page (hidden in demo mode); Arabic strings.
- Tests: `apps/api/test/bosta.test.ts`. The file is on the secret-key allowlist for the same reason and with the same limits as `lib/payments/links.ts`.
- A "returned" status only tells a person to start a customer return; nothing is created automatically.
- **Unconfirmed until a Bosta test delivery:** the request body field names (city, receiver, the per-delivery webhook header setting) and Bosta's state numbers beyond those in their documentation.

**Database / System Result.** Dry run of 058 on live (ggoerp) inside a rolled-back transaction: passed; deliberate break (finished shipments reopen) caught. **Nothing applied to live.**

**Safety Status.** `npm run typecheck`, `npx biome ci`, `npm test` (shared 31, API 242 + 7 skipped, web 67) and the smoke test pass. No keys exist; a simulated shipment contacts nobody. Apply 058 only on Ben's explicit yes. No commit made.

## 2026-11-06 (night) — Applied `sql/056` and `sql/057` to live (ggoerp) by Ben via `supabase db push`

**Objective.** Put provider connections, the AI consent and cap tables, and payment links on the live database so the new Settings and invoice screens work.

**Actions Completed.** Ben ran `supabase db push`, which applied `20261106180000_056_provider_connections.sql` and `20261106182028_057_payment_links.sql`. I then verified read-only and re-ran tests 051 and 052 inside rolled-back transactions.

**Database / System Result.** All four new tables (`core_ai_consent`, `ai_usage`, `fin_payment_links`, `fin_payment_link_events`) have row level security on. Users cannot execute the credential, settle or link-credential functions; anonymous cannot create links. Tests 051 and 052 pass on live. Existing data untouched (887 payment rows before and after not changed by these migrations).

**Safety Status.** No keys exist yet; every provider is simulated and off. The web and API changes are not deployed until the branch is merged and CI deploys it, so the new screens appear only after that. No commit made by me.

## 2026-11-06 (night) — Payment links (Paymob, Fawry) built; `sql/057` NOT applied

> **Superseded (marked 6 Nov night, repo audit N2):** `sql/057` was applied later that night; see the entries above. Kept as it was written.

**Objective.** "Pay now" on sales invoices through Paymob and Fawry, from Ben's provider choices, built in simulated mode until keys arrive.

**Actions Completed.**
- `sql/057_payment_links.sql`, `sql/tests/052_payment_links.sql`: link table, per-transaction event table, create/cancel/simulate functions, and `fin__settle_payment_link` (service role) which records one card payment through the same rules as a manual one (card clearing account, audit in the same transaction) or holds the case for a person (`review`).
- `apps/api/src/lib/payments/links.ts`: Paymob intention request and HMAC-SHA512 check; Fawry charge request and V2 SHA-256 check; callback handlers. `POST /webhooks/paymob`, `POST /webhooks/fawry` (public, rate limited, verified with the company's own key found through our reference). Finance routes: list, create, cancel, simulate-pay for links.
- `apps/web`: `PaymentLinks.tsx` on the sales invoice (hidden in demo mode); Arabic strings.
- Tests: `apps/api/test/payments.test.ts` (signatures against node crypto, callback reading, route guards).
- **Exception to flag:** `lib/payments/links.ts` is on the secret-key allowlist. Creating a link needs the company's provider key while a signed-in user waits, so the server reads it through `fin__link_credentials`, which answers only for a live link under five minutes old with no address yet. The user's own JWT does everything else.
- **Unconfirmed until a provider test transaction:** where Paymob puts our reference (read from `order.merchant_order_id`), how the `hmac` arrives (read from the query), and Fawry's V2 recipe (from a third-party SDK that cites Fawry's page; Fawry's site could not be reached).

**Database / System Result.** Dry run on live (ggoerp) with 056 included inside a rolled-back transaction: passed; deliberate break (amount check removed) caught. **Nothing applied to live.**

**Safety Status.** `npm run typecheck`, `npx biome ci`, `npm test` (shared 31, API 235 + 7 skipped, web 67) pass. No keys exist anywhere; a simulated link never contacts a provider. A simulated test payment records a real payment row noted "SIMULATED"; only an owner or admin can press it (the same people who can record a card payment by hand). Apply 056 then 057 only on Ben's explicit yes. No commit made.

## 2026-11-06 (night) — Integrations all-in-simulated: provider connections built (`sql/056` NOT applied); save point

> **Superseded (marked 6 Nov night, repo audit N2):** `sql/056` was applied later that night; see the entries above. Kept as it was written.

**Objective.** Ben's instruction: AI budget USD 100 a month for now, with customer consent, Ollama offered as the company's own local alternative, and "setup all apis and integrations pending my keys". Save point, checked against `ERP_integrations_table.pdf` (the 16-row status table) so the work stays on that list.

**Actions Completed.**
- `sql/056_provider_connections.sql` and `sql/tests/051_provider_connections.sql`: provider fields (Paymob, Fawry, Bosta, Shopify, OpenAI, ElevenLabs, Ollama), secrets in Vault as one bundle, AI consent (owner only, versioned `v1`), AI usage log and monthly spend for the cap.
- `packages/shared/src/integrations.ts`: provider definitions, `ProviderSettings`, `AiStatus`, `AI_NOTICE_VERSION`.
- `apps/api`: routes `GET /integrations/providers`, `PUT /integrations/providers/:kind/fields` (write-only secrets), `PUT /integrations/providers/:kind`, `GET /integrations/ai`, `PUT /integrations/ai/consent`; `lib/ai.ts` (cap, default USD 100, env `AI_MONTHLY_CAP_USD`); env names `OPENAI_API_KEY`, `ELEVENLABS_API_KEY`; route tests updated (10 routes, all need sign-in).
- Not yet built: Settings screen for providers and the AI notice (and Arabic), payment links (Paymob, Fawry), Bosta, Shopify, AI and voice adapters, bank statement import, Google Sheets/Drive export, setup guide.

**Database / System Result.** Dry run of 056 on live (ggoerp) inside a rolled-back transaction: passed; deliberate break caught; tests 048, 049, 001 pass with 056. **Nothing applied to live.**

**Safety Status.** `npm run typecheck`, `npm test` (shared 31, API 221 + 7 skipped, web 67) pass. No keys stored anywhere; nothing leaves the system until a key is supplied and a company switches an integration to live. Apply 056 only on Ben's explicit yes. No commit made.

## 2026-11-06 (19:31) — Applied `sql/055` (stock revaluation) to live (ggoerp) via CLI

**Objective.** Ben: "apply 055 to live".

**Database / System Result.**
- Committed. Anonymous callers cannot revalue; users cannot call the internal function.
- No revaluation has been posted yet: 0 revaluation entries and 0 cost-log rows.

**Safety Status.**
- On live, all rolled back: tests 050, 047, 042, 041, 019 and 038 pass.
- The demo company's correction (preview −EGP 582,100.59 on 45 items) waits for Ben's click in Accounting setup, after the
  `integrations-wave1` code is deployed.

## 2026-11-06 (evening) — Demo stock costs: seed fixed; stock revaluation built (`sql/055` not applied); provider checklist

**Objective.** Ben: "fix the demo sample stock costs"; and "give me a checkbox for providers with options, with a pro and con".

**Actions Completed.**
- **Cause:** `sql/seed/004` set item average costs directly. Issues took the flat starting cost all year while receipts rose 10%, and
  a final flat +10% bump did not match the ledger.
  - On the demo company: books EGP 3,723,858.67 vs quantity × average cost EGP 3,141,758.08 (45 items, −EGP 582,100.59).
- **Seed fixed:** the items' cost follows each month's price, so issues match receipts. At the end, average cost = ledger value ÷
  quantity, so a new demo company starts consistent.
- **Live demo:** entries are permanent, so the fix is a correcting entry. `sql/055` and test 050 add a stock value check and
  "Revalue stock to average cost":
  - one entry, item by item, against the stock-adjustment account (owner or head accountant);
  - the item statement shows a Revaluation line;
  - API `GET /v1/accounting/stock-value` and `POST /v1/accounting/stock-value/revalue`;
  - a "Stock value check" card in Accounting setup, with Arabic.
- `documentation/planning/INTEGRATION_PROVIDER_CHOICES.md`: 15 sections of checkboxes with pros and cons, for Ben to fill in.

**Database / System Result.** None: 055 was dry-run on live and rolled back. The rolled-back preview for the demo company gave
45 items and a net −EGP 582,100.59.

**Safety Status.**
- Test 050 passes; regressions 047, 042, 041, 019 and 038 pass; a deliberate break (write-downs only) was caught.
- Typecheck and `biome ci` pass; tests pass (shared 31, API 216, web 67).
- Next steps for Ben:
  1. say yes to apply 055;
  2. deploy;
  3. press "Revalue stock to average cost" in Accounting setup on the demo company (it posts to the books, so it is his click).

## 2026-11-06 (evening) — Live browser check of accounting and treasury on the demo company

**Objective.** Ben switched accounting on for Demo Cosmetics Factory, then asked: "do your browser tests" (another chat is doing a UI
audit, so this check covers behaviour and text only).

**Actions Completed.** The checks on https://erp-live.pages.dev, as owner:
- **Trial balance:**
  - It balances: debits = credits = EGP 94,758,271.67 all time; EGP 75,425,562.62 this year.
  - Customers in the books are EGP 3,469,556.51. That equals invoices (EGP 17,329,614.36) minus customer payments
    (EGP 13,860,057.85), checked against the documents by a read-only query.
  - It differs from the rolled-back trial by exactly one payment recorded since then (PAY-0448, EGP 53,363.58).
  - 2,674 entries, all marked history.
- **Entries:**
  - The journal list, an entry, and its "Open the document" link (to PAY-0448) work.
  - An account's lines run correctly to the trial-balance closing (191 Cash on hand, EGP 3,669,943.25).
- **Treasury:**
  - Switched on in Settings → Apps; "Add the default treasury accounts" added 6.
  - The main cash box and bank account balances equal the books.
  - Transfer TR-000001 (EGP 1,000 cash → bank) was recorded, then voided; both balances returned exactly.
- **Payment form:** the "Paid into" picker filters by method (bank → only the bank account). No payment was recorded.
- **Statements:**
  - Port Said Trading closes at EGP 105,614.38, the sum of its five open invoices.
  - The item statement for Shampoo runs quantity and value.
- **Settings → Branches:** MAIN holds all 5 warehouses. No console errors.

**Findings and fixes (branch `integrations-wave1`):**
1. The journal showed raw event codes (`paid_in`, `issued_internal`, `expensed`, `received_other`). The labels for all events are now
   in plain words, with Arabic; unknown codes show without underscores.
2. Entry lines did not say which customer or supplier they belong to. They now show the code and name.
3. The item statement showed `receipt` and `issue`. They are now Receipt and Issue (with Arabic), and the other kinds too.
4. Treasury transfers now have a source name and a link from the entry.

**Not code (reported to Ben):**
- **Sample data:** stock leaves at EGP 24.00 a unit but arrives at EGP 24.65–26.40, so the demo's stock value drifts upward. This is the
  known sample-data cost issue.
- **Sample data:** the main bank account is below zero (all customer receipts in cash, all supplier payments by bank).
- **Older code:** the payment history shows "5336358 minor units" instead of pounds.

**Database / System Result.** Demo company (sample data):
- the treasury module is on;
- 6 treasury accounts added;
- transfer TR-000001 recorded and voided (net zero).

**Safety Status.** Typecheck, `biome ci` and tests pass (shared 31, API 216, web 63).

## 2026-11-06 (18:22) — Applied `sql/054` (Telegram) to live (ggoerp) via CLI

**Objective.** Ben: "apply 054 to live".

**Database / System Result.**
- Committed.
- Checks: users cannot read link codes or complete links; anonymous callers cannot start them.
- Live has 0 Telegram links, 0 link codes and 0 integrations.

**Safety Status.**
- On live, all rolled back: tests 049, 048, 004, 005, 006, 003, 001 and 024 pass.
- Nothing sends until branch `integrations-wave1` is deployed and a company switches an integration on.

## 2026-11-06 (evening) — Telegram channel: the last item of integrations wave 1 (`sql/054` not applied)

**Objective.** Ben: "finish integration lists"; he chose "Finish wave 1 (Telegram)".

**Actions Completed.**
- `sql/054_telegram.sql` and test 049:
  - single-use hashed link codes;
  - a link is completed only by our webhook (service role);
  - Telegram chats become verified identities;
  - `telegram` is a per-company integration;
  - copies go only to people who linked.
- API:
  - `lib/telegram.ts` (send, with an "Open in the app" button; parse "/start <code>"; deep link);
  - `lib/telegramInbound.ts`;
  - `POST /webhooks/telegram`, checked with Telegram's secret header;
  - `POST /v1/messaging/telegram/link`;
  - the Telegram adapter (simulated or live);
  - reason code `RATE_LIMITED`;
  - tests in `integrations.test.ts`.
- Web:
  - Messages → "Connect WhatsApp and Telegram" gets a Telegram section (connect, unlink);
  - Settings → Integrations gets a Telegram card;
  - Arabic for both.
- Telegram never decides anything; bot replies point to the app.

**Database / System Result.** None: 054 was dry-run on live and rolled back.

**Safety Status.**
- 054: test 049 passes; regressions 048, 001, 003-006 and 024 pass; a deliberate break (copies to people who never linked) was
  caught.
- `biome ci` clean, typecheck passes, tests pass (shared 31, API 216, web 63).
- Live use needs:
  - a bot made with @BotFather;
  - Worker secrets `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET` and `TELEGRAM_BOT_USERNAME`;
  - one `setWebhook` call pointing at `/webhooks/telegram` with the same secret.
- Until then Telegram works in simulated mode only, and "Connect Telegram" says it is not set up.

## 2026-11-06 (18:04) — Applied `sql/053` to live (ggoerp) via CLI

**Objective.** Ben: "apply 053 to live".

**Actions Completed.** Ran `supabase db query --linked -f sql/053_integrations_wave1.sql`. Marked it applied in `sql/README.md`.

**Database / System Result.**
- Committed. The outbox now accepts the `slack` and `teams` channels.
- Live has 0 integrations (none live), 0 exchange rates and 0 copied messages.
- Users can neither read a secret id nor call the secret function.

**Safety Status.**
- On live, all rolled back: tests 048, 001, 003, 005, 011, 024, 041 and 046 pass.
- Nothing is sent anywhere: no company has an integration, and the code that delivers them (branch `integrations-wave1`) is not
  deployed yet.

## 2026-11-06 (18:00) — CI false results fixed; integrations wave 1 built (branch `integrations-wave1`, `sql/053` not applied)

**Objective.** Ben: "fix the ci giving me false negatives, start on plan after".

**Actions Completed.**
- **CI.**
  - `sql-tests.yml`: the job was `continue-on-error`. Two runs looked like passes: one where the database never started (16:28 on
    main: registry "Rate exceeded", a port in use) and one where a test had actually failed. Now the start is retried 3 times; if it
    still fails, a warning says the tests did not run; and a failing SQL test fails the job.
  - `ci-deploy.yml`: PR runs queue per branch and cancel stale runs (they shared the production deploy queue); deploys unchanged.
  - Both workflows are pinned to `ubuntu-24.04`, ahead of GitHub's move to Ubuntu 26.
  - `biome.json`: the deprecated `recommended` setting is migrated to `preset`.
- **Wave 1** (INTEGRATIONS_PLAN.md):
  - `sql/053` and test 048: per-company email, Slack and Teams; Vault secrets; routing; delivery results; exchange rates.
  - API:
    - `lib/channels/integrations.ts` (simulated or live; Resend with an idempotency key; Slack, and Teams Adaptive Cards);
    - `jobs/fx.ts` (Frankfurter, at most every 6 hours, from the cron);
    - `core/integrationRoutes.ts` (settings, write-only URL, test, rates);
    - keys `core.integrations.view` and `.manage`;
    - the outbox shows "Company channel" and how each message was delivered;
    - test `integrations.test.ts`.
  - Web: Settings → Integrations, with Arabic.

**Database / System Result.** None: 053 was dry-run on live and rolled back.

**Safety Status.**
- 053: test 048 passes; regressions 001, 003-007, 010, 011, 021, 024 and 026 pass; a deliberate break (routing ignoring the chosen
  kinds) was caught.
- `biome ci` clean, typecheck passes, tests pass (shared 31, API 212, web 63), build passes, smoke test 4/4.
- Live email needs Worker secrets `RESEND_API_KEY` and `EMAIL_FROM`, and a domain verified with Resend. Until then email is simulated
  only.
- PR #4 merged at 17:29 before the CI-fix commit `eb437a3`, so that fix rides on this branch.

## 2026-11-06 (evening) — Integrations research saved; integrations plan drafted

**Objective.** Ben (`s.md`): collect official documentation for 16 integrations into `documentation/reference/`, ignored by git;
write an index; draft an integrations plan.

**Actions Completed.**
- `.gitignore`: `documentation/reference/` is now ignored. It replaces the narrower `eta-sdk/` line. Proven with
  `git check-ignore -v`: `test.txt` and `eta-sdk/` are both matched by line 59. The three files already tracked there stay tracked:
  README, arabic-glossary and UNIFIED_CHART_OF_ACCOUNTS.
- 16 folders `documentation/reference/01-email` … `16-open-banking`, each with a README:
  - official sources and the date;
  - a 5-line summary;
  - notes on authentication, endpoints, webhooks, limits, pricing, sandbox and verification.

  The notes are written in our own words, not copied pages: the third-party docs are under copyright.
- `documentation/reference/INDEX.md`: one row per integration, plus a "could not fetch" table.
- `documentation/plans/INTEGRATIONS_PLAN.md`: draft, awaiting Ben. Not added to `checklist.md` as approved.

**Database / System Result.** None.

**Safety Status.**
- No sign-ups, no keys, no integration code. No secrets in any file.
- The reference folder is not committed; only the plan and `.gitignore` are.

## 2026-11-06 (17:02) — Phase 2 API and screens (branch `treasury-phase2`, not deployed)

**Objective.** Finish phase 2 above the database (TREASURY_PLAN.md §4–6).

**Actions Completed.**
- **`packages/shared`:**
  - a `treasury` module (depends on accounting and finance; keys `treasury.accounts.view`, `.manage`, `treasury.transfers.create`);
  - new keys `core.branches.manage` and `finance.statements.view`;
  - shared types in `treasury.ts`.
- **`apps/api`:**
  - `modules/treasury/routes.ts`: 8 routes for accounts, balances, lines with CSV, set-up, and transfers with void;
  - `core/branchRoutes.ts`;
  - `PUT /inventory/warehouses/:id/branch`;
  - `GET /finance/statements/party` and `/item`, each with CSV;
  - `POST /finance/payments` takes `treasuryAccountId`;
  - customer and supplier lists return `code`, and create takes `code`; `PUT .../code` changes it;
  - new reason codes;
  - shared CSV helpers in `lib/csv.ts`, which the trial balance now uses too;
  - new test `test/treasury.test.ts`.
- **`apps/web`:**
  - Treasury: accounts grouped by branch with ledger balances, set-up, adding a box or bank account;
  - the account page: lines, CSV, print;
  - Transfers;
  - Settings → Branches, with warehouses per branch;
  - Finance → Statement of account (customer, supplier, item; CSV; print);
  - the payment form has a "Paid into / from" picker, filtered by method and currency, that remembers the last choice;
  - customers and suppliers get a code column (searchable), a code field, and code-first labels in pickers;
  - a print stylesheet;
  - Arabic for every new string (machine draft).

**Database / System Result.** None in this step.

**Safety Status.**
- `npm run typecheck` passes.
- `npx biome ci` is clean, after formatting the 6 new files.
- `npm test` passes: shared 31, API 197 (7 skipped), web 63.
- `vite build` is clean.
- Not browser-checked: treasury needs accounting switched on in a company first, and Ben has not clicked that yet. After deploy, the check is:
  1. Settings → Apps → Treasury → Switch on;
  2. Treasury → Add the default treasury accounts;
  3. record a payment by cash;
  4. make a transfer;
  5. open a customer statement.

## 2026-11-06 (16:51) — Applied `sql/050`, `051`, `052` to live (ggoerp) via CLI

**Objective.** Ben: "yes" (apply 050-052).

**Actions Completed.** Ran `supabase db query --linked -f` on 050, 051 and 052, in that order. Marked them applied in
`sql/README.md`.

**Database / System Result.**
- All three committed.
- Checks on live:
  - 0 companies without a MAIN branch (11 branches in all);
  - 0 warehouses without a branch;
  - 0 customers or suppliers without a code (50 customers coded);
  - 0 treasury accounts, and treasury is on for no company;
  - statements and branch functions are closed to anonymous callers.
- Nothing changes for users until the API and screens ship and an owner prepares treasury.

**Safety Status.** On live, all rolled back: tests 045, 046, 047, 001, 013, 015, 020, 028, 034 and 040-044 pass.

## 2026-11-06 (late) — Phase 2 started: treasury plan, `sql/050`-`052` written and dry-run (not applied); phase 1 browser check

**Objective.** Ben: "write the treasury plan, branches inside one company … finished phase 1 and start on 2, do your own browser
tests".

**Actions Completed.**
- **Plan:** [`TREASURY_PLAN.md`](../plans/TREASURY_PLAN.md), added to `checklist.md`.
- **`sql/050_core_branches_party_codes.sql`** (test 045):
  - branches, with MAIN for every company, and a trigger that gives new companies MAIN too;
  - warehouses in branches;
  - customer and supplier codes, typed or automatic.
- **`sql/051_treasury.sql`** (test 046):
  - treasury accounts;
  - payments through a treasury account (P13′);
  - transfers (P18);
  - balances read from the ledger.
- **`sql/052_statements.sql`** (test 047): customer, supplier and item statements.
- **Fixes found while testing:**
  - The branch seed wrote an extra audit row. That broke test 001 T1d, which expects exactly one row for a new company. The seed is
    now part of the audited company creation.
  - Test 046 assumed the company currency was EGP. It now sets it, as test 044 does.
- **Browser check of phase 1** on https://erp-live.pages.dev, as the owner of Demo Cosmetics Factory:
  - Accounting setup → "Add the default chart" added 37 accounts and set all 19 roles.
  - The preview counts 2,672 past documents and 0 uncosted receipts.
  - The menu shows only Setup and Chart before switch-on. Settings → Apps shows "Set up and switch on". No console errors.
  - Switch-on itself was **not** run: the safety classifier refused the irreversible click. Ben clicks it.
  - The Apps description had no Arabic; added.

**Database / System Result.**
- Live: the demo company now has its default chart and roles. These are data rows; nothing else changed.
- 050, 051 and 052 are **not applied**. Each was dry-run on live inside one transaction with its test, then rolled back.

**Safety Status.**
- Tests 045, 046 and 047 pass.
- Regressions pass with 050 and 051 applied in the same rolled-back transaction: 001, 013-015, 017, 018, 020, 021, 023, 028, 030,
  034-036, and 040-045.
- Deliberate breaks were caught:
  - automatic codes stopped skipping typed codes (the unique index stopped it);
  - payments ignoring the treasury account (T3e);
  - the customer statement including sales lines (P1a).
- Applying 050-052 needs Ben's yes. The API and screens for phase 2 are next.

## 2026-11-06 — Accounting API routes, permission keys and screens (branch `accounting-phase1`, not deployed)

**Objective.** Ben: "apply 048 and 049 and continue". Finish phase 1 of the accounting plan above the database: §4 permissions,
§5 API, §6 screens.

**Actions Completed.**
- `packages/shared`: an `accounting` module manifest (`modules.ts`) with six keys. The read key is `accounting.ledger.view`, not
  `.read`, because every `.read` key is granted to members automatically. New manifest fields: `switchOnOnly`, which keeps it off the
  Apps toggle, and `openBeforeEnabled`, which lists the set-up routes that work before switch-on. Shared types and `journalProblem`
  are in `accounting.ts`; `ModuleStatus.switchOnOnly` was added.
- `apps/api`:
  - `modules/accounting/routes.ts`: 29 routes, each behind an `accounting.*` permission and each calling one `acc_*` function;
  - `requireModule` takes open set-up paths;
  - the module toggle refuses accounting;
  - new reason codes in `lib/rpc.ts`;
  - `POST /inventory/items` now passes the opening stock's cost into the receipt. Before this, opening stock with accounting on would
    fail `RECEIPT_COST_REQUIRED`.
  - `POST /inventory/batches` takes `unitCostMinor`;
  - new test `test/accounting.test.ts`.
- `apps/web`:
  - `modules/accounting/` (`common.tsx`, `Setup.tsx`, `Ledger.tsx`): Accounting setup (chart, roles, expense categories, uncosted
    receipts, head accountant, fiscal years, switch-on with a preview), Chart of accounts, Journal and entry, Manual journals (editor
    with running totals, approve, reject, withdraw, reverse), Trial balance with CSV, and account lines;
  - the registry shows set-up pages before switch-on (`beforeEnabled`);
  - Settings → Apps links accounting to its set-up screen;
  - unit-cost fields on the batch receipt and new-item forms;
  - `apiDownload` for the CSV;
  - Arabic for every new string (`i18nNav.ts`, `i18nScreens.ts`; machine draft, Egyptian accounting terms).
- Plan §5 is rewritten to the routes as built. The plan's build status and `checklist.md` are updated.

**Database / System Result.** None. No migration, live data or deployment changed.

**Safety Status.**
- `npm run typecheck` passes.
- `npm test` passes: shared 31, API 176 (7 skipped), web 63.
- The `vite build` output is clean. `npm run build -w apps/web` itself fails only because the npm script shell is Windows
  PowerShell 5, which rejects `&&`. That is a pre-existing environment issue, not a code problem.
- No browser check yet: Ben checks it after deploying. Deploy order: the API before the web.
- Follow-up the same day: CI failed on `biome ci`, the formatting check, which I had not run locally. Six new or changed files are
  now formatted with Biome, and one test was adjusted for the reformatted line. `biome ci`, typecheck and tests now pass locally.
  Run `npx biome ci` before handing off.
- To try it: open Accounting → Accounting setup as owner, add the default chart, then switch on in a test company first.

## 2026-11-06 — Applied `sql/048` and `sql/049` to live (ggoerp) via CLI

**Objective.** Ben: "yes apply 048 and 049 and continue, using cli". Ben committed and pushed the branch (`6ee9748`).

**Actions Completed.** Ran `supabase db query --linked -f` on `sql/048_accounting_manual_journals.sql` and then
`sql/049_accounting_reports.sql`. Updated the `sql/README.md` rows to applied.

**Database / System Result.** Both committed. 048's verification: `anon_can_save false`,
`users_can_post_internal false`. 049's verification: `anon_can_read_tb false`, `users_can_read_tb true`. After the apply,
live holds 0 accounts, 0 entries, 0 journals and no company with accounting on, so nothing changes for users until an
owner switches accounting on.

**Safety Status.** On live (all rolled back): tests 043, 044, 040, 041, 042, 001, 020, 021, 035 pass. Still to do in phase
1: API routes, permission keys, screens. Merge PR `accounting-phase1` only now that 045–049 are on live.

## 2026-11-06 (evening) — Accounting slices 4 and 5 written (`sql/048`, `sql/049`, tests 043 and 044) and an audit of 045–047 (branch `accounting-phase1`, 048 and 049 not applied)

**Objective.** Ben: "continue to 048" and "keep auditing, checking for mistakes".

**Actions Completed.**
- **Audit of 045–047:**
  - (a) **Bug found:** an account used by an expense category or an internal-use reason could be made inactive or given sub-accounts. That would make every later expense or issue using it fail to post, and the document with it. Fixed in 048 (`acc__account_in_use`; `acc_create_account` and `acc_update_account` replaced).
  - (b) **Demo switch-on cross-checks** (rolled back), each against the documents:
    - GRNI 0 = documents 0;
    - suppliers −2,034,992.37 = documents;
    - customers 3,522,920.09 = documents.

    Bank −3,855,213.63 (more paid out by bank than received in the demo data) and opening balances −10,222,581.68 (demo opening stock) are data, not errors.
  - (c) **REST schema refresh:** Supabase's `pgrst_ddl_watch` event trigger is on, and each re-created receive function exists once, so the API sees 046's versions.
  - (d) **Function privileges on live:** every internal accounting function is closed to anonymous and signed-in users except `acc__append_only()` (a trigger function, harmless). Closed in 048.
- `sql/048_accounting_manual_journals.sql` (new):
  - `acc_manual_journals` and its lines;
  - `acc_save_journal` (draft, or post directly), `acc_decide_journal`, `acc_cancel_journal`, `acc_reverse_journal`;
  - a second person approves, enforced in the function **and** by check constraints; the owner and a head accountant post and reverse directly (Q5);
  - opening balances only on a fiscal year's first day; lock date checked; accounting must be on.
- `sql/049_accounting_reports.sql` (new, read-only):
  - `acc_trial_balance(from, to, currency)`: opening, period and closing per account; parents roll up;
  - `acc_account_lines(account, from, to, currency)`: running balance; a group includes its sub-accounts.
- Tests 043 (J0–J7) and 044 (R1–R3); READMEs updated.

**Database / System Result.** All rolled back on ggoerp:
- 048 + 043, 048 + 040, 048 + 042 passed.
- 048 + 049 with 044, 040, 041, 042 and 043 passed.
- Deliberate breaks, each caught:
  - self-approval check removed → "FAIL J2c" (the check constraint still blocked it);
  - in-use check removed → "FAIL J6a";
  - roll-up removed → "FAIL R1f".
- Trial balance on a rolled-back demo switch-on: 12 accounts with entries, debits = credits = 94,704,908.09 EGP, closing balances sum to 0, 11 ms.
- My own mistakes along the way, all found by the tests before anything was applied:
  - 049's first version lacked `WITH RECURSIVE`, used a temporary table in a read-only function, and had a `UNION ... ORDER BY` on unnamed columns;
  - test 044 first assumed the test company's currency was EGP.
- A read-only check afterwards found nothing from 048 or 049 on live. **Neither is applied.**

**Safety Status.**
- 048 and 049 need Ben's yes. Neither changes any company's data; 048 replaces two 045 functions with stricter versions.
- Phase 1 SQL is then complete. Still to do: the accounting API routes, the screens (chart, setup and switch-on, journal, manual entry, approvals, trial balance, uncosted receipts), permission keys in `packages/shared`, and the cost field on the receive screens.

## 2026-11-06 — `sql/047_accounting_switch_on.sql` applied to live (Ben's yes)

**Objective.** Ben: "yes apply 047 and continue to 048".

**Actions Completed.** Applied `sql/047_accounting_switch_on.sql` to ggoerp with `npx supabase db query --linked -f`. No error.

**Database / System Result.**
- Verification: `accounting_on` = 0, so no company is switched on.
- Tests on live, all "ALL TESTS PASSED (everything rolled back)": 042, 041, 040, 019, 038.

**Safety Status.** Nothing posts until an owner calls `acc_switch_on`, and no screen calls it yet. Not deployed: no code change.

## 2026-11-06 — Accounting slice 3 written: `sql/047_accounting_switch_on.sql` and test 042 (branch `accounting-phase1`, not applied)

**Objective.** Ben: "continue to 047". Switching accounting on for a company with history.

**Actions Completed.**
- `sql/047_accounting_switch_on.sql` (new):
  - `acc_uncosted_receipts` and `acc_set_receipt_cost`: the owner or head accountant enters a documented cost for an old receipt that has none. Append-only; a zero cost needs a reason; never taken from the current average.
  - `acc_switch_on_preview`.
  - `acc_switch_on`, owner only, in one transaction:
    1. seeds the chart;
    2. refuses with `ACCOUNT_ROLE_MISSING` or `UNCOSTED_RECEIPTS` if anything is missing;
    3. turns the module on;
    4. backfills every document oldest first, with the 046 rules, marked as backfill;
    5. checks the books balance, and audits the counts, totals and time taken.
  - It cannot run twice.
  - **New rule P17:** a cost changed by hand (`inv_set_item_cost`) revalues the stock on hand (on hand × the change) between inventory and stock differences. Found while timing the demo switch-on. Old hand changes are not backfilled, because the quantity on hand at that moment isn't recorded.
- `sql/tests/042_accounting_switch_on.sql` (new): S0–S6.
- READMEs updated.

**Database / System Result.** All rolled back on ggoerp:
- 047 + test 042: "ALL TESTS PASSED".
- 047 with tests 019, 038, 040, 041: all passed.
- Deliberate break (stock backfill skipped) → "FAIL S4c".
- **Rolled-back switch-on of Demo Cosmetics Factory, as its owner:**
  - 2,673 documents → 2,673 entries in 3.3 s;
  - debits = credits = 94,704,908.09 EGP;
  - the customers account (3,522,920.09) equals invoices − payments − credit notes from the documents, exactly;
  - the inventory account (3,723,858.67) is 582,100.59 above today's stock at average cost (3,141,758.08). Cause: the demo seed recorded receipt costs but set item average costs directly (0 cost-log rows), so sales were valued at averages that don't follow from those receipts. This is a demo-data artefact, not a posting error.
- Read-only check afterwards: nothing from 047 on live. **Not applied.**

**Safety Status.**
- Applying 047 needs Ben's yes. Applying it switches no company on.
- Other companies have uncosted receipts (read-only count): Gulf Global Outsourcing (`gulf-global-outsourcing-22ae`, **active**, which the 4 Nov entries don't cover) 19; Demo Trading 9; Concurrency Check 3. They would need costs entered before switching on.
- Next: 048 (manual journals with approval, opening balances), 049 (trial balance), then the API and screens.

## 2026-11-06 — `sql/046_accounting_posting.sql` applied to live (Ben's yes)

**Objective.** Ben: "yes apply 046 and continue to 047".

**Actions Completed.** Applied `sql/046_accounting_posting.sql` to ggoerp with `npx supabase db query --linked -f`. No error.

**Database / System Result.**
- 7 `acc_post_*` triggers exist.
- 0 companies have accounting on and there are 0 entries, so nothing has posted.
- Tests on live, all "ALL TESTS PASSED (everything rolled back)": 041, 040, 002, 013, 014, 019, 020, 022, 031, 038.

**Safety Status.**
- The receive functions accept an optional cost. The live API still calls them without one, which is fine while no company has accounting on.
- Not deployed: no code change.

## 2026-11-06 — Accounting slice 2 written: `sql/046_accounting_posting.sql` and test 041 (branch `accounting-phase1`, not applied)

**Objective.** Ben: "cont". Build automatic posting (plan §7, rules P1–P16).

**Actions Completed.**
- `sql/046_accounting_posting.sql` (new):
  - **Posting functions**, one per document type, each with a `p_backfill` flag so 047 can reuse them:
    - `acc__post_move` (receipts, issues, adjustments and counts, customer returns; transfers post nothing);
    - `acc__post_sal_invoice` and its void;
    - `acc__post_pur_invoice`;
    - `acc__post_expense` and its void;
    - `acc__post_payment` and its void;
    - `acc__post_note`.
  - **Triggers** call them only for companies with accounting on. Invoice triggers are deferred to commit, because lines are inserted after the header.
  - **Stock moves gain `purchase_order_id`**, and receipts carry their unit cost. With accounting on, a receipt without a cost is refused (`RECEIPT_COST_REQUIRED`). A cost given on a manual, opening or batch receipt also updates the average cost (cost-log source `manual_receipt`).
  - **New tables:** `acc_receipt_costs` (append-only; no foreign key to stock moves, so `sql/tests/002` S14c's truncate message is unchanged) and `acc_issue_reasons`.
  - **New columns:** `inv_requests.issue_reason_id`, `fin_categories.account_id`.
  - **New functions:** `acc_set_category_account`, `acc_save_issue_reason`, `inv_set_request_reason`.
  - **Payment methods:** cash, bank, card clearing, cheques by direction, other clearing; "other" needs a note.
  - **Changed** (one optional parameter added, behaviour otherwise the same): `inv__receipt`, `inv__apply_cost`, `inv_create_item`, `inv_receive_stock`, `inv_receive_batch`, `pur_receive_order`.
- `sql/tests/041_accounting_posting.sql` (new). It drives the real functions (create item, purchase, receive, sell, issue, invoice, bill, pay, void, credit note, count, internal issue with reason) and checks each entry. The books balance; customers (599.97), GRNI (0) and the inventory account tie out against the stock moves.
- READMEs and the plan updated (`acc_receipt_costs` moved from 047 to 046; the price-difference line is zero in practice because supplier bills use the order's cost).

**Database / System Result.** Dry runs on ggoerp, all rolled back:
- 046 + test 041: "ALL TESTS PASSED".
  - The first run failed in the **test**: `SET CONSTRAINTS ALL IMMEDIATE` forced a new entry's balance check before its lines existed. It now fires the invoice postings first, as a real commit does.
  - Then the "other" payment check hit the overpayment rule first; it was moved earlier.
- 046 with each older test that touches the changed functions: 002, 013, 014, 019, 020, 022, 031, 038 and 040 all passed. 002 first failed on S14c, caused by the foreign key on `acc_receipt_costs`; the key was removed.
- Deliberate break (stock posting trigger made a no-op) → "FAIL P2a".
- A read-only check afterwards found nothing from 046 on live. **Not applied.**

**Safety Status.**
- Applying 046 needs Ben's yes. With no company switched on, it posts nothing.
- The API does not pass a cost to the receive functions yet, so receipts would be refused only for a company with accounting on. That cannot happen until 047 and the screens exist.
- Next: 047 (cost old receipts, switch-on, backfill, timed on the demo company in a rolled-back run).

## 2026-11-05 (review) — Accounting phase 1 design review: changes incorporated, pending pilot chart confirmation

**Objective.** Review the unbuilt accounting phase-1 plan and ADR before acceptance, concentrating
on irreversible posting, correction, migration, currency and permission decisions.

**Actions Completed.** Updated `ACCOUNTING_PLAN.md` and the ADR draft to: permit only
non-financial drafts without entries; require defined reversing events for every postable source;
make uncosted receipts require an explicit value; send internal use to reason-based expense
accounts; use clearing accounts rather than treating cards, cheques and `other` as bank cash; and
record O3–O6. The ADR now defaults to history replay but permits an audited, accountant-approved
opening-balance cutover for incomplete legacy history, with a no-double-count guard. It also
requires per-currency reporting and refuses cross-currency settlement until conversion accounting
exists. The ledger tables are explicitly exempt from soft deletion, because they are immutable
evidence. The accountant handoff now requests an anonymised Miracle chart export and the still
unconfirmed codes and placements.

**Database / System Result.** None. Documentation only; no migration, application, production data
or deployment changed.

**Safety Status.** The plan remains a draft until the pilot accountant confirms the open chart
questions. The ADR has not moved to `documentation/architecture/decisions/` and must not be treated
as accepted yet. Manual browser review of PR #1 remains a human task under the repository rule.

## 2026-11-05 (late night, later) — `sql/045_accounting_core.sql` applied to live (Ben's yes)

**Objective.** Ben: "yea" to applying 045 after its dry run.

**Actions Completed.** Applied `sql/045_accounting_core.sql` to ggoerp with `npx supabase db query --linked -f`. No error.

**Database / System Result.**
- Read-only checks:
  - 5 `acc_` tables, all with RLS on;
  - 0 write grants for `anon` or `authenticated`;
  - `memberships.is_head_accountant` exists;
  - the `org_modules_accounting_guard` trigger exists;
  - signed-in users cannot call `acc__post`, and anonymous users cannot call `acc_prepare`;
  - 0 accounts and 0 companies with accounting on: nothing was seeded and no company is affected.
- Tests on live, all "ALL TESTS PASSED (everything rolled back)": 040 (new), and 001, 017, 021, 035 (which touch memberships, module switches and the lock date).

**Safety Status.**
- No code uses 045 yet; nothing posts until a company switches accounting on (slice 047).
- Not deployed: there is no API or screen for it yet.
- The branch `accounting-phase1` is still uncommitted.

## 2026-11-05 (late night) — Accounting slice 1 written: `sql/045_accounting_core.sql` and test 040; plan finalised without the pilot accountant (branch `accounting-phase1`, not applied)

**Objective.** Ben: "work without his input" (the pilot accountant is unavailable). Settle the plan's open points with editable Egyptian defaults, then build the first slice.

**Actions Completed.**
- `ACCOUNTING_PLAN.md`:
  - **Coding rule (Ben):** official codes come from official Egyptian sources (ETA item codes; customs tariff codes from customs.gov.eg, phase 4). Internal codes (accounts, SKUs, groups) are set by each company, with seeded defaults.
  - **Default chart completed:** COGS 341, sales 411, sales returns 412, other income 42, capital 211, partners' current accounts 284, notes payable 285, cheques under collection 172, issued cheques not cashed 286, card and other clearing 193 and 194. Every role has an account, so a company can switch on without editing first.
  - **Additions:**
    - `acc_receipt_costs` for old receipts with no cost (they block switch-on until costed);
    - `acc_issue_reasons`, mapping internal-use reasons to accounts;
    - a cost on manual receipts when accounting is on;
    - cheques split by direction;
    - tests for all of these.
  - O1 and O2 settled (GRNI kept).
- `sql/045_accounting_core.sql` (new). Posts nothing and changes no existing company's data. It adds:
  - `acc_accounts`, `acc_account_roles`, `acc_fiscal_years`;
  - `acc_entries` and `acc_entry_lines`, append-only (update, delete and truncate refused even for the database owner);
  - a balance check at commit (at least 2 lines, debits = credits), active leaf accounts only, the lock date unless backfill;
  - `memberships.is_head_accountant`;
  - the default chart seed (37 accounts, 19 roles);
  - user functions `acc_prepare`, `acc_create_account`, `acc_update_account`, `acc_set_account_role`, `acc_set_head_accountant`, `acc_create_fiscal_year`, each audited;
  - internal functions `acc__post` (idempotent per source event) and `acc__reverse`;
  - a trigger so the `accounting` module can only be switched on by the coming switch-on function, and never off.
- `sql/tests/040_accounting_core.sql` (new): T1–T12. It forces the deferred balance checks with `SET CONSTRAINTS ... IMMEDIATE`, because tests never commit.
- `sql/README.md` and `sql/tests/README.md` updated.

**Database / System Result.** Dry run on ggoerp, in one transaction (045 then test 040), rolled back: "ALL TESTS PASSED (everything rolled back)". Two deliberate breaks were each caught:
- balance check removed → "FAIL T6c";
- append-only trigger made a no-op → "FAIL T7a".

A read-only check afterwards: no `acc_` tables, no `is_head_accountant` column and no module guard on live. **Not applied.**

**Safety Status.**
- Applying 045 needs Ben's yes. It adds tables, a column on `memberships` and a trigger on `org_modules`. It is safe to apply before the code, because nothing uses it until switch-on (slice 047).
- Next slices: 046 (posting triggers P1–P16, issue reasons, cost on manual receipts) and 047 (uncosted receipts, switch-on and backfill), each with a dry run including the demo company.
- The 040–044 rows in `sql/README.md` still say "not run anywhere yet"; they were applied on 5 Nov (see the entries below).

## 2026-11-05 (night) — Accounting phase 1: Egyptian chart research, ADR-0004 draft and module plan (branch `accounting-phase1`, docs only)

**Objective.** Ben: "start upgrading". Start roadmap phase 1, the general ledger. Ben's decisions:
- Egypt first, Egyptian sources only (Q3);
- manual journals need a second approver, except the head accountant and the owner (Q5).

**Actions Completed.**
- New branch `accounting-phase1` from `main` (`e8f0758`).
- `documentation/reference/egypt-accounting/UNIFIED_CHART_OF_ACCOUNTS.md`: the Egyptian unified chart (Presidential Decree 4723 of 1966).
  - Groups 1 and 2 are documented from one Egyptian source.
  - Groups 3 and 4 are incomplete; the official text was not found online.
  - Non-Egyptian sources were removed at Ben's request.
- `documentation/planning/DRAFT_ADR-0004-general-ledger.md`. Agents cannot write to `documentation/architecture/`; Ben moves it. The ADR decides:
  - posting by database triggers in the same transaction (deferred for invoices and notes);
  - append-only entries, corrected only by reversal;
  - a balance check at commit;
  - rounding per line;
  - one currency per entry;
  - account roles as settings;
  - a backfill of existing documents when a company switches accounting on;
  - a head-accountant flag on the membership.
- `documentation/plans/ACCOUNTING_PLAN.md`:
  - data model and seeded chart (third level is our proposal; group 3 and 4 codes marked unconfirmed);
  - posting rules P1–P16 with a worked example that balances;
  - permissions, API, screens, tests;
  - rollout as migrations 045–049;
  - open questions O1–O6.
- Checklist and roadmap now point to the plan. Ben's decision on Q5 and the Egypt-only source rule are recorded in the roadmap.

**Database / System Result.** None. No code, no SQL, nothing run or deployed.

**Safety Status.**
- Nothing is built until Ben approves the plan and the ADR (`agents.md`).
- The chart's group 3 and 4 codes need the pilot accountant.
- Uncommitted on the branch: these docs, plus the Miracle teardown Ben moved earlier (staged as a rename).

## 2026-11-05 (evening) — PR #1 merged and deployed; branches tidied

**Objective.** Ben: organise the branches and land PR #1.

**Actions Completed.**
- Ben merged PR #1 (`e8f0758`) into `main`. This brings in slices S1–S4 and S5a, the demo fixes and the roadmap.
- Removed locally:
  - worktrees `next-slices` and `onboarding-wizard`;
  - local branches `superfix-workflow`, `thursday-ui-topbar`, `worktree-next-slices`, `worktree-onboarding-wizard` and `pr/next-slices`.
- Checked first that every file in those worktrees was already in git, ignoring line endings.
- Ben deleted `origin/superfix-workflow`.

**Database / System Result.** GitHub Actions on `main`, both successful:
- "CI and Cloudflare deploy" (run 42091780625);
- "SQL tests (local Supabase)" (run 42091780661).

The live app and the live database now match: both are at migration 044.

**Safety Status.**
- Browser check of the new screens by Ben is still needed.
- `origin/pr/next-slices` still exists and can be deleted.
- Next: phase 1 (accounting ledger). It waits on Ben's answers to roadmap Q3 (chart of accounts template) and Q5 (approval of manual journals).

## 2026-11-05 (later) — Migrations 040–044 applied to live by CLI (Ben's yes)

**Objective.** Ben: "yes apply 040-044 via cli". Land PR #1's database half before its code is merged (migrations first, then code).

**Actions Completed.**
- Applied `sql/040_lock_date.sql`, `041_payment_terms_due_dates.sql`, `042_stock_counts.sql`, `043_customer_returns.sql`, `044_item_units.sql` to project ggoerp, one file at a time and in order, with `npx supabase db query --linked -f`. Each file is its own transaction. None returned an error.
- Checked where the code lives. The edits from worktree `worktree-next-slices` are all in commit `8d85390` on `pr/next-slices`, compared file by file. The only differences are newer text that came from `main` (top-bar translations, worklog). **`main` does not have them yet**: `pr/next-slices` is 2 commits ahead of `main`, plus today's uncommitted demo fixes.

**Database / System Result.**
- Read-only checks: `inv_counts`, `inv_count_lines`, `inv_item_units` and `sal_note_returns` exist. Each has RLS on, `select` only for `authenticated`, and no grants for `anon`.
- Tests 035–039 run on live: all five ended "ALL TESTS PASSED (everything rolled back)".

**Safety Status.**
- **The database is now ahead of the deployed code.** The live API and web app are still `main`, which does not use the new tables or columns. Next: Ben commits today's changes on `pr/next-slices` and merges PR #1 into `main`, which deploys through CI.
- Tests 001–034 were not re-run on live after the apply. CI ran them on a fresh database with 040–044.
- Do not remove the `worktree-next-slices` worktree until PR #1 is merged. Its `node_modules` may be junctions; remove those first.

## 2026-11-05 — Phase 0: dry run of 040–044 on live (rolled back); demo fixes for narrow inputs and optional fields; Miracle teardown draft (branch `pr/next-slices`, not merged)

**Objective.** Continue phase 0 of [`ROADMAP_ACCOUNTING_SUITE.md`](../plans/ROADMAP_ACCOUNTING_SUITE.md): land PR #1, and make the quick fixes from the demo notes.

**Actions Completed.**
- **Dry run on ggoerp.** A read-only check first showed none of 040–044's tables on live (`inv_counts`, `inv_count_lines`, `inv_item_units`, `sal_note_returns` all absent). Then five runs, one per new test (035–039). Each run was one transaction: `begin`, migrations 040–044 (their own `begin`/`commit` lines removed), then the test, then `rollback`. No `commit` was sent. The files were made in the session scratchpad and are not in the repo.
- **Demo fix: inputs too narrow.**
  - `apps/web/src/styles.css`: inputs and selects inside list tables (`.table-wrap td`) get a minimum width (9rem, 8rem for numbers and dates). Pages are 1280px wide (was 1120px). Form fields wrap at 240px (was 210px). The list search box is 340px (was 280px).
  - Setup wizard (`Onboarding.tsx`): wider card (`max-w-5xl`) and wider columns; the row tables keep a 40rem minimum and scroll sideways on a phone.
- **Demo fix: optional fields and storage conditions.**
  - Wizard tables: a column can be marked optional, and its header then says "(optional)" / "(اختياري)". Marked: lowest and highest °C, warehouse Arabic name, storage condition (warehouses and items), opening stock, cost, supplier and customer contact and city.
  - Wizard storage step: a line saying the step is optional. Warehouse step: the column is now "Storage condition" (was the step title, "Storage conditions"), with a line under the table saying most warehouses need none and it can be left empty.
  - Normal forms: Add item ("Name in Arabic (optional)", "Opening stock (optional)") and Add supplier or customer ("Contact person", "City", "Phone", each "(optional)"). New Arabic in `lib/i18nScreens.ts` and `onboardingContent.ts`.
- **Research:** `documentation/planning/DRAFT_miracle-egypt_TEARDOWN.md`, the meeting notes written up from the research template, every claim marked *(told)* or *(inferred)*. Ben copies it to `documentation/research/miracle-egypt/`.

**Database / System Result.** All five dry runs ended with "ALL TESTS PASSED (everything rolled back)": 035 lock date, 036 due dates, 037 stock counts, 038 customer returns, 039 item units. **Nothing applied; 040–044 are still not on live.** A second pass (the older tests 001–034, each with 040–044 in a rolled-back transaction) was blocked by the session's permission check and **did not run**. CI ran the full suite on a fresh database (39 passed).

**Safety Status.**
- `npm run typecheck` clean. `npm test`: shared 31 passed; API 135 passed, 7 skipped; web 63 passed.
- Not checked in a browser. Ben: open the wizard (Getting started → setup) and Inventory → Add item, Purchasing → Suppliers → Add, and a list with inputs in its rows (for example a customer invoice from an order), in English and Arabic.
- **Next:** with Ben's yes, apply 040–044 by CLI (`supabase db query --linked -f`, one file per migration, in order), run tests 035–039 on live, then Ben merges PR #1. Optionally run the older tests against live first.
- The Arabic is a first draft for Ben's review.

## 2026-11-04 (night) — Fourth "Gulf Global Outsourcing" test company soft-deleted (live data change, Ben's request)

**Objective.** Ben: "delete gulf global company pls".

**Actions Completed.**
- Read-only listing on ggoerp found four companies with that name. Three were already soft-deleted: the two in the entry below, and `8e2692a8-…` (Chris, deleted 17:00:27 UTC; that one had no worklog entry until now).
- Exactly one was active: `c9e42af1-…` (owner chris.johnson.wiz@gmail.com, made 17:00:42 UTC, 105 audit rows).
- Soft-deleted it by id **and** name in one transaction (`deleted_at = now()`), with an `organization.deleted` audit row. A guard aborted the transaction unless exactly one row changed.

**Database / System Result.**
- `deleted_at` 2026-11-04 20:58:06 UTC. The audit row is seq 106. No active company named like "Gulf" is left (verified by query).
- Nothing erased. Chris gets a sign-up slot back.

**Safety Status.**
- No other company touched. No code changed.
- Undo: `update public.organizations set deleted_at = null where id = 'c9e42af1-51b5-47a7-9a9d-703d0c6c3b34';`

## 2026-11-04 (late) — "Next" items started: overnight slices re-applied on a fresh branch, the two failing SQL tests fixed, first screens (branch `worktree-next-slices`, not merged)

**Objective.** Ben: "start on the next things now" (the NEXT list in his update to Grant).

**Actions Completed.**
- **New worktree** `.claude/worktrees/next-slices` (branch `worktree-next-slices`) from current `main` (`cc91e71`, which already has the wizard and the efficiency fixes).
  - The overnight work was re-applied with `git revert --no-commit 790b21f` (it undoes the revert of "s"), uncommitted. **Not** merging `superfix-workflow`: `main`'s revert would have deleted the work.
  - Doc conflicts in `WORKLOG.md` and `checklist.md` were resolved by keeping both sides.
  - `.claude/settings.json` was restored to `main`'s version, so the `bgIsolation` line does not come back.
- **SQL fixes (both were failing in CI on 4 Nov):**
  - Test 024: `sql/041`'s due-date trigger now also runs when an invoice's date changes, and the due date moves by the same days, so the terms are kept. New case T4b in test 036.
  - Test 037: `sql/042`'s count approval updated a balance with "insert … on conflict". A *decrease* failed the not-negative check on the proposed insert row before the conflict clause, as `sql/026` already notes. It now updates the existing row and inserts only for an increase.
- **Screens:**
  - Settings → General: new "Closed periods and payment terms" card (`PeriodSettings.tsx`). Lock date for owners; default payment terms for owners and admins.
  - Customers and Suppliers: a "Payment terms" column, editable in place for owners and admins (empty = company default).
  - Due date shown on customer and supplier invoice pages.
  - All new text has Arabic in `lib/i18nScreens.ts`.

**Database / System Result.** None. Nothing applied; not deployed. Migrations 040–044 are still not on live.

**Safety Status.**
- SQL tests 035–039 and 024 need a run. Open a PR from this branch: the "SQL tests (local Supabase)" workflow runs on pull requests and never deploys.
- **Order for live:** migrations first (dry-run, then apply on ggoerp, with Ben's go-ahead), **then** merge the code. Never the code first: that was today's breakage.

## 2026-11-04 (evening) — Efficiency audit and fixes F1–F4; "Explore more" on every wizard step (branch `worktree-onboarding-wizard`, not merged)

**Objective.** Ben: "saving takes so long, do an efficiency audit". Then: "each step of the tutorial should have an explore more as well … work on fixing tutorial/demo".

**Actions Completed.**
- **Audit:** [`2026-11-04-efficiency-audit.md`](../plans/2026-11-04-efficiency-audit.md). Read-only measurements on live as Chris:
  - a write takes about 260 ms, of which about 68 ms is the network;
  - the rest is three sequential database calls of about 60 ms each, because the database is in **eu-west-1** and the Worker runs near the user;
  - the wizard saved about 87 requests one after another (about 20–25 s).
- **Fixes:**
  - F1: Smart Placement in `apps/api/wrangler.toml`.
  - F2: the tenant middleware's two reads now run in parallel (`apps/api/src/middleware/tenant.ts`).
  - F3: the wizard saves 4 rows at a time (`sampleFill.ts`; the audit chain stays serialised by the per-company advisory lock in `sql/003`).
  - F4: `POST /v1/inventory/items` takes `unitCostMinor` (calls the existing `inv_set_item_cost`).
- **Explore more** on all 11 steps (English and Arabic), opening the related screen in a new tab.

**Database / System Result.** None. No migration; nothing deployed.

**Safety Status.**
- typecheck, `biome ci` and `npm test` (web 63) pass; `wrangler deploy --dry-run` passes.
- The web build could not run at the end (the machine was out of memory); it passed earlier today, and CI builds before deploying.
- Not measured live yet: re-measure after merge with the audit's method.

## 2026-11-04 — Two "Gulf Global Outsourcing" test companies soft-deleted (live data change, Ben's request)

**Objective.** Ben: "delete the test company I made Gulf Global Outsourcing".

**Actions Completed.**
- A first script refused because it found **two** active companies with that name; nothing changed.
- A read-only listing on ggoerp showed both were made today with no items:
  - `fa4fbf01-…` (owner ben@prime-ad.com, 1 warehouse, 10 audit rows);
  - `874a8b52-…` (owner chris.johnson.wiz@gmail.com, 5 warehouses, 21 audit rows).
- Ben then said "run it yourself". Both were soft-deleted by id in one transaction (`organizations.deleted_at = now()`), each with an audit row `organization.deleted`.

**Database / System Result.**
- Both rows now have `deleted_at` 2026-11-04 16:26:24 UTC (verified by query). Nothing erased: their data and audit logs stay.
- They no longer appear in the company picker, and the API refuses them (`is_org_member` and the tenant check ignore deleted companies).
- Each owner gets a sign-up slot back, because the 3-company limit counts only active companies.

**Safety Status.**
- Targeted by id and name only; no other company touched.
- Undo: `update public.organizations set deleted_at = null where id = '<id>';`

## 2026-11-04 — First-run setup wizard, on branch `worktree-onboarding-wizard` (not merged, not deployed)

**Objective.** Ben: the tutorial "needs to welcome me into the app, ask me the language, name of company, and stuff". Keep the sample companies as they are; Ben will create a new company to use it. Built on a branch because of tonight's demo freeze on `main` (Ben chose the worktree).

**Actions Completed.**
- Plan: [`ONBOARDING_WIZARD_PLAN.md`](../plans/ONBOARDING_WIZARD_PLAN.md).
- New files in `apps/web/src/modules/help/`:
  - `Onboarding.tsx`: 8 steps (welcome, language, company, warehouse, items, team, approvals, done → tour).
  - `onboardingContent.ts`: English and Arabic text, progress kept per company in the browser, and the auto-start rule.
  - `onboarding.test.ts`.
- Wired in:
  - `/start/setup` added in `modules/registry.tsx`.
  - "Start setup" card on Getting started.
  - Automatic first-run start in `modules/core/Home.tsx`, only when the tutorial flag is on, the person can manage the company and it has no warehouse. So never in Demo Cosmetics Factory or Demo Trading Co.
  - Arabic nav label in `lib/i18nNav.ts`.

**Database / System Result.** None. Uses existing API routes only; no migration, no API change.

**Safety Status.**
- Pass: `npm run typecheck`, `biome ci`, `npm test` (shared 30 + 1 skipped, API 132 + 7 skipped, web 54) and `vite build`. `npm run build` itself fails only in this machine's PowerShell 5 shell (`&&`).
- Not seen in a browser: it needs the real API, so the check comes after merge, in a new company.
- Not merged. Merge after the demo, with `thursday-ui-topbar`.

**Addendum, same day: demo autofill (plan Part B).**
- **What Ben asked for:** one-click "Fill with sample data" with Demo Cosmetics Factory's master data, for the Chris account only, in any new company Chris creates.
- **What was built:**
  - A visible "Fill everything" button on the welcome step, plus a fill button on every step.
  - New steps: Storage conditions, Suppliers, Customers.
  - The team step is manual only.
  - The fill sets currency, time zone and date format, never the company name.
  - Data copied from `sql/seed/004`: 5 warehouses with conditions, 19 items with opening stock, cost and the cold condition where needed, 12 suppliers, 10 customers, and one approval rule.
  - Fills skip anything that already exists, so running one twice duplicates nothing.
  - **One API addition:** `PUT /v1/inventory/items/:id/cost`, which calls the existing audited `inv_set_item_cost` (owner or admin). No migration.
- **Who sees the buttons:** `DEMO_AUTOFILL_EMAILS` on the production build in `ci-deploy.yml` (default Chris, overridable by a repository variable). Not set on the PR or test build, so tests and other people never see the buttons.
- **D4 note:** names keep "(sample)" to match the cosmetics company. Ben can ask to drop the suffix in both.
- **Checks:** typecheck, `biome ci` and `npm test` (web 61) pass; `vite build` passes with the setting, and the email is present only in the wizard chunk. Not run in a browser.
- **Then (Ben: "auto fill live in the website, no animations"):** each step's fill now puts the sample into the form on screen. List steps became editable tables, and Save stores the rows shown (sample or typed) through `saveConditions`, `saveWarehouses`, `saveItems`, `saveParties` and `saveApproval` in `sampleFill.ts`. Tests updated (web 62); typecheck, lint, tests and build pass.
## 2026-11-03 (night) — Superfix workflow slices S1–S5a written; ERPNext and Dolibarr teardowns; live "Supabase not working" checked (not run, not deployed)

**Objective.** Ben: study ERPNext and Dolibarr properly (behaviour only, both GPL), including their UI. Then "do a superfix plan (workflow for now) and apply" ([`SUPERFIX_WORKFLOW_PLAN.md`](../plans/SUPERFIX_WORKFLOW_PLAN.md), approved with all defaults D1–D7). Also: "live app says supabase not working".

**Actions Completed.**
- **Teardowns:** `research/erpnext/TEARDOWN.md` and `research/dolibarr/TEARDOWN.md`, from the local source copies (17.0.0-dev and a 2026-10-28 commit), including a UI teardown read from source.
  - `documentation/research/` is in `.gitignore` and denied to agent edits, so the files are **not in this checkout**. They sit in the worktree `.claude/worktrees/research-erpnext-dolibarr` (branch `worktree-research-erpnext-dolibarr`) and in the job folder. Ben copies them in himself.
  - The research index row and the new **source** evidence tag are also left for Ben to paste.
- **Migrations** (each rerun-safe, ending with read-only checks):
  - `sql/040_lock_date.sql`: owner-only lock date, enforced by triggers on customer and supplier invoices, expenses and payments, for both create and void.
  - `sql/041_payment_terms_due_dates.sql`: terms on customers, suppliers and the company. `due_date` added to both invoice tables, with a trigger and a backfill. `alr_run` is carried over from `sql/030` with three lines changed, so "overdue" counts from the due date; behaviour is unchanged while terms are 0 days.
  - `sql/042_stock_counts.sql`: count sessions with an expected-quantity snapshot. Approval by someone other than the starter or submitter. Stock moves of counted − snapshot. The ledger guard and check now accept `count_id`.
  - `sql/043_customer_returns.sql`: `sal_note_returns` and `sal_submit_return_note`. Approving the credit note posts `return_in` moves at the original issue cost, updates the average cost (logged as `customer_return`) and limits returns to delivered minus returned.
  - `sql/044_item_units.sql`: extra units per item with factors, and the `inv_to_base_qty` conversion.
- **SQL tests:** `sql/tests/035`–`039`, one per slice, each covering isolation and no anonymous use.
- **API:**
  - Settings: `PUT /v1/core/org/lock-date`, `PUT /v1/core/org/payment-terms`; `OrgSettings` gains `lockDate` and `defaultPaymentTermsDays`.
  - Terms: `PUT /v1/sales/customers/:id/terms`, `PUT /v1/purchasing/suppliers/:id/terms`. Customer and supplier lists return `paymentTermsDays`; invoice reads return `dueDate`.
  - `GET /v1/finance/open-items` adds `dueDate`, `daysOverdue` and `ageBucket` (new `finance/ageing.ts`, with tests).
  - Counts: `/v1/inventory/counts…`. Units: `/v1/inventory/items/:id/units…`. Returns: `POST /v1/sales/invoices/:id/returns`.
  - New reason codes in `lib/rpc.ts`.
- **Tests and docs:** `einvoicing.test.ts` now expects 6 note routes (the returns route was added deliberately). `sql/README.md`, `sql/tests/README.md`, the checklist and the plan (§8, deviations) are updated.
- **Settings:** `.claude/settings.json` gains `"worktree": {"bgIsolation": "none"}`, which Ben approved.

**Database / System Result.**
- **Nothing was run on any database.** Docker is not installed here, and live applies need Ben's go-ahead. Migrations 040–044 and tests 035–039 are unproven until run.
- **"Supabase not working" on the live app was checked read-only from outside:**
  - The live bundle contains the Supabase URL, so it is not a missing build setting.
  - The project is up: auth and REST answer in about 0.3 s, and the live publishable key is accepted by auth settings.
  - Anonymous table reads are refused (by design, `sql/004`).
  - The API `/health` returns ok (production); CORS allows erp-live.pages.dev.
  - `vite.config.ts` in the checkout matches the commit.
  - **Not reproduced.** Needs the exact message, the URL and the browser console from Ben.

**Safety Status.**
- `npm run typecheck`, `npm run lint` (`biome ci`) and `npm test` pass at the root: shared 31, API 135 with 7 skipped, web 47. `biome format --write` touched only files changed in this entry.
- No commit, no deploy, no live data or schema change.
- **Next:**
  1. Run 040–044 then tests 035–039 on a throwaway database (CI's SQL workflow on push), or dry-run on ggoerp with Ben's approval, then apply.
  2. S5b and S6 (storage decision, ADR-0007).
  3. Screens.
- Known limits are listed in plan §8: per-item counts, one batch per return line, no WhatsApp approval for counts yet, and returns not reflected in forecast or monthly COGS.

## 2026-11-03 (night) — No more refresh every few seconds; Odoo-style top bar with icons; tour waits for data (not deployed)

**Objective.** Ben: "app has a stupid refresh every 5 seconds, stuff lag before they load inside tutorial, make sure all data loads before going into anything, the apps have menus, i want icons, icons for apps and change the sidebar to a topbar, same as odoo".

**Actions Completed.**
- The refresh: `App.tsx` reloaded the session (and blanked the whole app, so every list reloaded) on every Supabase auth event: each token renewal and each time the tab regained focus produced a new `auth` object for the same person. Now it reloads only when the signed-in user or the company changes (or a screen asks), and a same-person reload keeps the screen.
- Odoo-style top bar (`components/AppMenu.tsx`, `components/Shell.tsx`, `styles.css`): apps grid, the current app's icon and name, its menu across the bar; Inventory's pages grouped into Operations / Reporting / Configuration dropdowns (`MENU_GROUPS` in `modules/registry.tsx`); the active page underlined; company and account at the end. No sidebar on a desktop; on a phone the menu button opens a drawer with the same entries and group headings.
- Icons: `components/icons.tsx` (drawn here, line style) for every app and every menu page (chosen by the page path, so new pages get one); Home uses the same app icons.
- Loading: every screen's code is fetched in the background once the browser is idle after sign-in (`preloadScreens`, production builds only); the tour waits until a step's screen has finished loading (no skeleton) before highlighting, shows "Loading this screen…" meanwhile, and waits up to 15 s (was 4).
- Smoke test: finds pages through the new menu; 2 workers locally, 1 in CI (the dev server timed out with four browsers at once). Arabic for Operations, Reporting, Configuration, Menu, All apps.

**Database / System Result.** None.

**Safety Status.** `npm run lint`, `npm run typecheck`, `npm test`, `vite build` and the smoke test (every page on desktop and phone, plus RTL) pass. A production build of the sample was checked: all 29 screen files are fetched while idle on Home. Seen locally: Inventory and Settings menus, the Operations dropdown, the phone bar. Needs the Pages deploy (push) to show live.

## 2026-11-03 (after final) — Top-bar menu shows the person's name (not deployed)

**Objective.** The previous entry said a signed-in person would see their new name in the top-bar menu only after signing in again. Checked: the menu never showed a name at all (email only, initials from the email). Ben: "clean off the small catch".

**Actions Completed.** `GET /v1/core/session` returns `name`, read on every session load from `core_org_people` (same database source as every screen, so no new sign-in is needed); `packages/shared` `SessionInfo.name`; `components/Shell.tsx` menu shows the name above the email and the avatar initials come from the name (CJ for Chris Johnson), with the email as fallback.

**Database / System Result.** None.

**Safety Status.** `npm run lint`, `npm run typecheck`, `npm test` and the smoke test pass. Needs the Worker and Pages deploy (push) to show live.

## 2026-11-03 (final) — Full names set on the four demo accounts (live data change, Ben's request)

**Objective.** Audit finding 8: people showed as email prefixes (`grant.holden.wiz`). Ben gave the names: "chris johnson, joseph brown, grant holden, ben arthur".

**Actions Completed.** Read-only check first on ggoerp (`supabase db query --linked`): exactly four accounts matched (`chris.johnson.wiz@`, `joseph.brown.wiz@`, `grant.holden.wiz@`, `ben.arthur.wiz@gmail.com`), none had a `full_name`. Then one transaction updated those four rows of `auth.users`, matched by id **and** email, adding `full_name` to `raw_user_meta_data` (other keys kept): Chris Johnson, Joseph Brown, Grant Holden, Ben Arthur.

**Database / System Result.** 4 rows changed in `auth.users` (user metadata only; no business table, no membership, no role). `core_org_people` (sql/016, sql/025) now returns the names. Seen on the live site: Stock requests "Requested by" shows Grant Holden.

**Safety Status.** No schema change, no deploy needed. Not an `audit_log` event: account metadata is not a business record and there is no database function for it (the invite path stores the name on new accounts since the audit fixes). Anyone already signed in may see their own name in the top-bar menu only after their next sign-in.

## 2026-11-03 (last) — Audit findings 3, 5, 6, 7: e-invoicing state read, Biome, browser smoke test in CI, Arabic review sheet (not deployed)

**Objective.** Ben unblocked the remaining findings: Supabase CLI for the live project, the formatter allowed, the smoke test allowed (agents.md's browser rule is for Antigravity and Codex only), he reviews the Arabic. Status per finding: end of [`documentation/plans/2026-11-03-system-audit.md`](../plans/2026-11-03-system-audit.md).

**Actions Completed.**
- Finding 3: read-only `supabase db query --linked` on ggoerp. **Correction to the "Migrations 036 and 037 applied" entry above:** the `einvoicing` module is now ON for 2 organizations, Demo Cosmetics Factory (since 3 Nov 14:30 UTC) and Demo Trading Co. (since 16:43 UTC), switched on in the app after that entry was written. Nothing changed.
- Finding 5: `@biomejs/biome` 2.6.4 (root dev dependency), `biome.json` (apps/api, packages/shared; recommended rules, `noNonNullAssertion` off, `lineEnding` auto), 70 files formatted, 2 lint errors fixed in `apps/api/test/eta_transport.contract.ts`; root scripts `lint` and `format`; CI step "Lint and format check".
- Finding 6: `@playwright/test` 1.64.1 (apps/web dev dependency), `apps/web/playwright.config.ts`, `apps/web/e2e/smoke.e2e.ts` (every page discovered from the sample build, desktop and phone, console errors, missing headings, sideways scroll, RTL pass), `test:e2e` script, CI steps before the deploy; `.gitignore` for its output. Bugs it found and fixed: `purchasing/SupplierInvoices.tsx` hid load errors behind "Loading…" (now shown) and the sample build listed a page it has no data for (`modules/registry.tsx`: Purchase invoices real API only); `lib/demo.ts` listed Purchasing and Sales twice in Settings > Apps.
- Finding 7: `documentation/plans/2026-11-03-arabic-review-sheet.md` (216 strings new or changed since `c282b86`) for Ben.

**Database / System Result.** None changed. One read-only query on ggoerp. Chromium for Playwright downloaded to the user profile (`%LOCALAPPDATA%\ms-playwright`).

**Safety Status.** `npm run lint`, `npm run typecheck`, `npm test` (shared 30, api 132, web 42), `vite build` and the smoke test (4 passed: every page on desktop and phone, plus RTL) pass locally. The new CI steps run on the next push (they add about two minutes; the browser download happens in CI). Open for Ben: e-invoicing on/off in the two demo companies, names of the existing users, demo data, repo-root files.

## 2026-11-03 (late) — System audit fixes: server-side balances, isolation tests for 7 tables, rate limit, lazy screens, name on invite (not deployed)

**Objective.** Ben: "fix the findings" of [`documentation/plans/2026-11-03-system-audit.md`](../plans/2026-11-03-system-audit.md). Status per finding is at the end of that report.

**Actions Completed.**
- Finding 1 (P1): `apps/api/src/modules/finance/routes.ts` new reads computed over all rows (`fetchAll`, pages of 1000): `/open-items`, `/payments?for=`, `/payments/:id`, `/expenses/:id`; payment rows carry `targetNumber`. `sales/routes.ts` `GET /invoices/:id`; `purchasing/routes.ts` `GET /supplier-invoices/:id` (lines with item, order number). Web: Payments form (`finance/Finance.tsx`), payment and expense pages and the payments block (`finance/FinanceRecords.tsx`), sales and purchase invoice pages use them. Tests `apps/api/test/finance_balances.test.ts` (12).
- Finding 2 (P1): `sql/tests/034_isolation_gaps.sql` (+ README row) for `inv_warehouses`, `inv_counters`, `inv_request_lines`, `pur_suppliers`, `inv_storage_conditions`, `alr_team_members`, `alr_rule_recipients`.
- Finding 4: `apps/api/wrangler.toml` `[[ratelimits]] API_LIMITER` (600/60 s); `apps/api/src/middleware/rateLimit.ts` on `/v1/*` (per user) and `/webhooks/*` (per IP); `env.ts` binding type. Tests `apps/api/test/rate_limit.test.ts` (3).
- Finding 8 (code half): invite form asks for the full name; `memberRoutes.ts` requires it; `lib/authAdmin.ts` stores it as `full_name` on the new account.
- Finding 11: `modules/registry.tsx` loads every screen lazily (42 components, one chunk per file); `components/Shell.tsx` wraps the page in `Suspense` with the skeleton.

**Database / System Result.** None changed. No migration. `wrangler deploy --dry-run` only (shows `env.API_LIMITER (600 requests/60s)`). The Supabase tool available here points at another account's project (`saleooperations`), so finding 3 was not checked and nothing was run there.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 132, web 42) and `vite build` pass. Not run: the new SQL test (runs in the SQL-tests workflow on push); the new endpoints against live data (need the Worker deploy). Refused by the permission system: installing Biome (finding 5). Still Ben's: findings 3, 8 (names of existing users), 9, 12; 7 needs a native speaker.

## 2026-11-03 (after round 5) — System-wide audit; last browser pop-up and untranslated strings fixed (not deployed)

**Objective.** Ben: after the polish rounds, "a system wide audit of everything". Report: [`documentation/plans/2026-11-03-system-audit.md`](../plans/2026-11-03-system-audit.md) (13 findings: 3 P1, 7 P2, 3 P3).

**Actions Completed.**
- Read-only audit of the API (128 routes, guards, secret-key client), the database (54 tables in 39 migrations against the table rules, 33 SQL tests), secrets in git, dependencies (`npm audit`), CI runs, live `/health`, error handling, CORS, the web app (translations, pop-ups, bundle).
- Fixed on the way: `core/settings/AppsSettings.tsx` (in-place confirm instead of `window.confirm`; shared `Button`; module names, suites and descriptions through `tr()`); Arabic for "Sign out", "{n} items", "Yes, switch off".

**Database / System Result.** None changed. Read-only: `gh run list`, `npm audit`, `GET /health` on the live Worker.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. Main P1s for Ben: list caps make the money screens' balances wrong for older records (finding 1); 7 business tables lack named isolation tests (finding 2); the e-invoicing module state conflicts between this WORKLOG and the audit log (finding 3).

## 2026-11-03 (round 5) — ERP terminology across the app; every table a card on phones; skip link and header scopes (not deployed)

**Objective.** Ben: "fix all plain language across the app, this is an ERP", then finish the polish rounds ([plan](../plans/2026-11-03-ui-polish-plan.md)).

**Actions Completed.**
- Terminology: 145 texts renamed to standard ERP wording by a script that changes the screens (`tr`/`trf`/`t` calls, lookup-table literals, nav labels in `modules/registry.tsx`) and the Arabic dictionaries together (`lib/i18nScreens.ts`, `lib/i18nNav.ts`), stopping if a text is not found. Examples: Customer/Supplier invoices → Sales/Purchase invoices; Profit overview → Profit and loss; Made/Lost → Net profit/Net loss; running costs → operating expenses; cost of what you sold → COGS; who owes you → accounts receivable; still owed → outstanding; Money received from a customer → Customer receipt; Used per day / Runs out / How sure / Supplier takes / Already ordered → Avg. daily usage / Stock-out date / Confidence / Lead time / On order; Waiting for goods → Awaiting receipt; Tell me when / Who is told / Fired → Trigger / Recipients / Times triggered; All good / Keep an eye on this / Needs action → On track / Watch / Action required; 41 page intros and hints rewritten (for example "Goods are issued only against an approved request", "issued first-expiry, first-out (FEFO)", "Not statutory financial statements"). App descriptions in the launcher rewritten.
- `modules/help/helpContent.ts` (Guide) and `modules/help/tourContent.ts` (tour): the same terms in English and Arabic; tour steps retitled (Management dashboard, Stock request, Segregation of duties, Stock ledger, Audit trail, Alert rules, User guide).
- Phones: `components/TableLabels.tsx` labels the cells of every hand-built table from its header, so all tables (not only `ListView`) become cards under 720 px; cell content stays on one line with the label floated to the start.
- Keyboard and screen readers: "Skip to content" link in the shell (`main#main`); `scope="col"` added to 163 table headers.

**Database / System Result.** None. Frontend and docs only. Local sample build (port 5199, stopped): Purchase orders (desktop), Approval policies, Stock requests and a purchase order at 390 px.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. The Arabic for the new terms is a machine draft (accounting terms especially need a native reviewer). The demo script and walkthrough were not rewritten for the new screen names beyond the Home cards (round 4): Ben to rehearse with Sales invoices / Purchase invoices / Profit and loss.

## 2026-11-03 (round 4) — Home cards get real names; lists become cards on phones; record pages on one facts layout (not deployed)

**Objective.** Ben: the Home tiles have no clear titles ("wtf is money coming in and out, that has a name"), then the next polish round ([plan](../plans/2026-11-03-ui-polish-plan.md)). Built on rounds 2 and 3 (uncommitted in main).

**Actions Completed.**
- `core/OwnerHome.tsx`: card titles renamed to their business names (the plain subtitle under each stays): Profit and loss, Receivables and payables, Pending approvals, Inventory value and expiry, Top products, Supplier concentration; titles one size larger. Arabic replaced on the same dictionary lines. `DEMO_SCRIPT_2026-11-02.md` and `COSMETICS_WALKTHROUGH.md` use the new names.
- Phones (≤720 px): every `ListView` list turns into cards: each row a card, each value labelled with its column (`data-label`), the first cell as the title; summary figures two per row. Hand-built tables still scroll sideways.
- Record pages on the same labelled facts block as the invoice and payment pages (was one long sentence): stock request, stock transfer, purchase order (with total), sales order (with total).

**Database / System Result.** None. Frontend and docs only. Local sample build (port 5199, stopped): request page, purchase order page, and the requests and stock lists framed at 390 px.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. Not seen: Home cards with live data (not in the sample build), the transfer page. Ben to check after deploy, and to rehearse the demo with the new card names.

## 2026-11-03 (round 3) — UI polish: forms behind buttons everywhere, empty Profit overview, Settings sections, Users actions, one date format (not deployed)

**Objective.** The visible items of rounds 2 and 3 in [`documentation/plans/2026-11-03-ui-polish-plan.md`](../plans/2026-11-03-ui-polish-plan.md). Built on top of round 2 (uncommitted in main at the time).

**Actions Completed.**
- Always-open create forms moved behind a button (`FormToggle`) at the top of their section: Batches ("Receive a batch"), Alerts ("Add a rule", now above the rules), Stock adjustments ("New cycle count"), Approval policies. Real `<form>`s kept inside, so Enter still submits.
- Profit overview: with nothing invoiced or spent, an empty state with links to Customer invoices and Expenses instead of zero cards and an axis of zeros; "Made / Lost" and "{n} of {total}" now translated (were English pieces glued in code); load errors shown as errors.
- Settings > General: two titled sections ("Your language", "Company"); the long hints cut to one line each; customer-facing text no longer mentions "machine draft covering N strings".
- Users: Disable asks in place (`ConfirmButton`, no browser `window.confirm`); Enable and "New invite link" are real buttons; role and status shown as translated words (were raw lower-case codes); the confirm question wraps inside the row.
- `components/ui/button.tsx`: ghost variant gets `bg-transparent` (found on screen: with no background of its own, the base `button` fill showed through, white on white).
- `lib/format.ts` `formatDay`: calendar dates (payment day, expense date, invoice date, batch made/expiry) in the company's date format, without time-zone shifting; used on the money screens, record pages and Batches (they printed raw `2026-11-01`).
- Arabic for the new strings (machine draft).

**Database / System Result.** None. Frontend only. Local sample build (port 5199, stopped): Stock adjustments, Settings > General, Users (disable confirm opened and cancelled; nothing saved, sample data only).

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. Not seen: Batches, Alerts, Profit overview (not in the sample build); Ben to check after deploy.

## 2026-11-03 (round 2) — UI polish round 2: button variants finally render, 72 buttons on the kit, empty states, aligned widths (not deployed)

**Objective.** Round 2 of [`documentation/plans/2026-11-03-ui-polish-plan.md`](../plans/2026-11-03-ui-polish-plan.md): one component kit. Found the root cause of "every button looks the same": `styles.css` styled the `button` element outside any CSS layer, and unlayered CSS beats Tailwind's layered utilities, so every `Button` was drawn as a filled primary button whatever its variant (outline, ghost, destructive).

**Actions Completed.**
- `theme.css`: layer order declared (`theme, base, components, utilities`). `styles.css`: the plain element styles (button, input, select, textarea, label, fieldset) moved into `@layer base`; component variants now win. Verified in the built CSS (base before utilities) and on screen.
- 72 plain raw `<button>`s converted to `Button` across 16 files by a script: no class → default; `className="secondary"` → `variant="outline"`; a missing `type` became `type="submit"` so forms behave exactly as before. 15 specialised buttons (menu items, sort headers, icon and link buttons) left as they were.
- Empty lists: a quiet tray icon and more room above the sentence (`.empty`).
- Forms and notices use the page's full width, so their edges line up with the tables under them.

**Database / System Result.** None. Frontend only. Checked in the local sample build (`vite --mode demo`, port 5199, stopped afterwards): Stock on hand, Stock transfers, a request page, Stock adjustments, in dark and light mode.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. Not seen: sign-in, create-company and the org picker (converted, not in the sample build), Finance, Alerts and Settings with live data. Ben to check after deploy, especially that every form still submits.

## 2026-11-03 (latest) — UI polish round 1: plain intros, page rhythm, loading skeletons, honest Home cards, stock status (not deployed)

**Objective.** Ben: "the ERP feels vibecoded, I need to polish everything". Looked at the live screens (read-only) and measured the web code; plan with the causes and four rounds: [`documentation/plans/2026-11-03-ui-polish-plan.md`](../plans/2026-11-03-ui-polish-plan.md). This entry is round 1.

**Actions Completed.**
- Copy: 18 page intros rewritten to one plain line each (English and Arabic, in the screens and `lib/i18nScreens.ts`; the old keys were replaced on the same lines). Profit overview's "management view, no VAT, not an accounts report" moved into its footnote.
- `components/Loading.tsx` (new): skeleton while loading, error notice on failure; replaces the plain "Loading…" on 38 screens (script; two table-cell placeholders left).
- `styles.css`: page header rhythm (title, one line, gap), form cards up to 880 px with a wrapping field grid, notices aligned, skeleton styles.
- `core/OwnerHome.tsx`: no colour or "All good" status on cards with no data behind them; the profit card explains itself when nothing is recorded; real singular/plural wording instead of "batch(es)" and "item(s)".
- `inventory/Inventory.tsx` Stock on hand: a status column against the reorder level (Low / OK / —) replaces the always-full stock bar; the "Units on hand" total (kilograms + litres + pieces) replaced by "Low on stock" (links to Reorder levels) and the count of items held for requests; quantities formatted (thousands, at most three decimals); "in {n} warehouses" translated.

**Database / System Result.** None. Frontend only. Browser: live pages opened read-only; the local sample build (`vite --mode demo`, port 5199) for the after-look, stopped afterwards.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. Seen after the change in the sample build: Stock on hand (LTR and RTL), New request. Not seen: Home cards with live data, Profit overview, the money screens; Ben to check after deploy. Arabic for the new lines is a machine draft.

## 2026-11-03 (late night) — Usability pass from a live look: tour language once, lists before forms, confirm before void (not deployed)

**Objective.** Ben: the UI is hard to use, and the tour "asks for the language at every step". Looked at the live site in Chrome (read-only, owner, Demo Cosmetics Factory): every tour card carried the English/Arabic buttons; Payments, Expenses and both invoice screens opened with a large form and the list half a screen down; Customer invoices listed every order ("Fully invoiced" hundreds of times) above the invoices; one-click Void sat on every list row next to the now-clickable row; request numbers wrapped ("OUT-" / "0372"); one request row could list 20+ items; record titles (PAY-0443) were body-text size; New request defaulted to the Packaging store.

**Actions Completed.**
- `modules/help/TourHost.tsx`: the language switch shows on the first tour step only.
- `components/FormToggle.tsx` (new): `FormToggle` keeps a create form closed behind a button; `ConfirmButton` asks in place ("Void this payment? It can not be undone." / "Yes, void it" / Cancel), no browser dialog.
- `finance/Finance.tsx`: Expenses and Payments open with the list; the form opens from "Record an expense" / "Record a payment". Payments accepts `?for=c:<id>|s:<id>|e:<id>`: the form opens on that invoice or expense with what is still owed filled in ("Record a payment →" on a record's page links there). The per-row Void buttons are gone; voiding is on the record's page, behind the confirm.
- `sales/CustomerInvoices.tsx`, `purchasing/SupplierInvoices.tsx`: form behind a button; invoices first; the billing table shows only orders still to invoice / bill, with "Show all N orders". Customer invoice page: Void behind the confirm. `finance/FinanceRecords.tsx`: same for payments and expenses.
- `inventory/Inventory.tsx`: requests list shows the first three items and "+ N more" (full list in search, CSV and the hover title). New request defaults to the last warehouse used here, else the one most requests come from, else the one holding the most stock (units counted the packaging store first).
- `styles.css`: `h1.mono` full heading size; record numbers in tables do not wrap; styles for the form toggle, confirm row and section heads.
- Arabic for the new strings in `lib/i18nScreens.ts` (machine draft).

**Database / System Result.** None. Frontend only; no SQL, data or settings. In the browser only the tour was started and closed and pages were opened; the RTL check set `dir` on the page in memory, not the saved language. Nothing deployed.

**Safety Status.** `npm run typecheck`, `npm test` (shared 30, api 117, web 42) and `vite build` pass. The changed screens were not seen after the change: Ben to check after deploy. Not addressed yet: list caps without pagination (audit #10), "(sample)" names and user full names (data).

## 2026-11-03 (night) — Every invoice, payment and expense opens; clickable rows; tour always offered; audit fixes #3, #11, #12 (not deployed)

**Objective.** Ben: clicking an invoice or a payment did nothing, and the tour could not be found. Customer invoices, supplier invoices, payments and expenses had no page of their own, and every table row turned grey on hover, so a row looked clickable and was not. The tour button only appeared where an owner had switched it on (off in the demo companies).

**Actions Completed.**
- New pages (frontend only, built from the list endpoints the screens already call): `/sales/invoices/:id` (`modules/sales/CustomerInvoices.tsx`), `/purchasing/invoices/:id` (`modules/purchasing/SupplierInvoices.tsx`), `/finance/payments/:id` and `/finance/expenses/:id` (`modules/finance/FinanceRecords.tsx`). Each shows the key facts, the lines (invoices), links to the order / invoice / expense it belongs to, the payments against it with paid and still owed (finance permission only), a Void button where the list already had one (same database function), and the record's History from the audit log. Routes in `modules/registry.tsx`.
- `components/ClickRow.tsx`: a table row that opens its record when clicked anywhere, except on a link, button or input inside it, or while selecting text; Ctrl/Cmd-click opens a new tab. The number in the row stays a real link (keyboard, screen reader, middle-click). Used on invoices, payments, expenses, billing tables; `ListView` gained `rowHref`, used on sales orders, purchase orders, stock requests, transfers and tasks.
- `styles.css`: only rows that open something get the hover and pointer (`tr.row-link`); new `.facts` block for record pages; on phones (≤720 px) controls and in-table links are at least 44 px tall (audit #11).
- `components/RecordHistory.tsx` + `apps/api/src/modules/core/routes.ts`: `GET /v1/core/audit` accepts an optional `entity=<uuid>` filter (read-only, same permission and RLS). The page also filters on its side, so it works with the old API, limited to the latest 200 entries.
- Tour: `modules/help/TourHost.tsx` no longer reads `org.showTour`; "Take the tour" shows on Home, Guide and Getting started in every company. The switch was removed from Settings > General (`GeneralSettings.tsx`); the API route and column stay, unused.
- Audit #3: New request defaults to the warehouse last requested from (this browser, this company), else the one holding the most available stock (`inventory/Inventory.tsx`).
- Audit #12: icons for the Purchasing, Sales, Finance, Alerts, Guide and Getting-started tiles (`core/Home.tsx`). Audit #11: `scope="col"` on `ListView` headers.
- Arabic: page labels in `lib/i18nNav.ts`, new strings in `lib/i18nScreens.ts` (machine draft, needs a native read). Back arrows in Arabic now point right ("→ أوامر البيع") and "go on" arrows left: the English "←" at the start of a right-to-left line pointed into the text.

**Database / System Result.** None. No SQL, no data, no settings. Nothing deployed. The `entity` filter needs a Worker deploy to take effect; the pages work without it.

**Safety Status.** `npm run typecheck` and `npm test` pass at the root (shared 30, api 117, web 42); `vite build` succeeds. Not seen in a browser: Ben to check the URLs in the hand-off on desktop, a phone and in Arabic. Detail pages find the record in the list endpoint (newest 200 invoices, 250 supplier invoices, 300 payments and expenses); an older record shows "not found" until a by-id endpoint is added. Still Ben's decisions: OUT-0372, e-invoicing on in the demo company, "(sample)" names, full names for users (audit #7), empty transfers.

## 2026-11-03 (evening) — UI audit of the live demo path, and four low-risk fixes (not deployed)

**Objective.** Audit the demo path in a browser (read-only, signed in as the owner) before a management demo, and fix the low-risk findings. Report: [`documentation/plans/2026-11-04-ui-audit.md`](../plans/2026-11-04-ui-audit.md). Merged by hand, uncommitted, with the Arabic work below.

**Actions Completed.**
- `apps/api/src/modules/inventory/routes.ts`: the ledger response now includes `requestNumber` (the request's own number, via the existing foreign key to `inv_requests`). The web page showed a chopped UUID.
- `apps/web/src/modules/inventory/Inventory.tsx`, `lib/demoInventory.ts`: ledger "Request" column shows `requestNumber`; falls back to the demo format or "Request" if an older API does not send it.
- `apps/web/src/modules/trade/common.tsx`: `Pill` no longer forces Title Case on finished labels ("34 days", "Solid history", "Expired 14 days ago").
- `apps/web/src/modules/core/settings/AuditLog.tsx`: "Who" shows the person's name (email only for people who are no longer listed); "Action" shows a readable form, the raw key stays in the tooltip and the CSV.
- Audit finding #9 (the two contradictory Arabic-coverage texts) was fixed by the Arabic work instead.

**Database / System Result.** None. No SQL, no data, no settings changed. Nothing deployed.

**Safety Status.** See the checks run after the merge in the hand-off message. Needs a deploy of both the Worker and Pages before the live ledger shows the number. **Not changed, Ben's decisions:** the leftover cancelled request OUT-0372 ("Browser check by Claude"), e-invoicing switched on in the demo company, "(sample)" in customer and supplier names, no transfers in the demo company, and people showing as email prefixes (set a full name on each user: `core_org_people` already prefers `full_name`). `components/LanguageChooser.tsx` still says "other screens stay in English for now", which is out of date now that most screens are translated.

## 2026-11-04 (early) — Arabic for every screen (machine draft), re-runnable translation tooling, not deployed

**Objective.** Make the whole app readable in Arabic before the demo review, with a way to rerun the work when other chats change screens.

**Actions Completed.**
- `scripts/i18n-extract.mjs` (measures untranslated text; `--missing` checks every `tr()`/`trf()` key has Arabic) and `scripts/i18n-wrap.mjs` (wraps English text in `tr()`; `--check` exits 1 if anything is unwrapped). Both use `rolldown/parseAst` and are safe to rerun.
- 34 screens wrapped (inventory, finance, tasks, alerts, owner home, settings, sales, purchasing, messaging, shared components). Sentences with values rewritten as whole-sentence templates (`trf('… {name} …')`) so Arabic word order works; singular/plural split into separate templates.
- `apps/web/src/lib/i18nScreens.ts`: 657 Arabic drafts, merged into the dictionary. Global `tr()`/`trf()` helpers; the page remounts when the language changes.
- Review material: `documentation/reviews/arabic-review-sheet.md`, `documentation/reference/arabic-glossary.md`. Test `i18nScreens.test.ts` checks placeholders and bold markers survive.
- Stale "menus only so far" wording in Settings and the create-company form updated.

**Database / System Result.** None. Web code only.

**Safety Status.** Machine draft: a native speaker must review it. Not browser-checked in Arabic (needs Ben's go-ahead to use Chrome). `npm run typecheck` and `npm test` pass. Uncommitted in the worktree; not deployed. The UI-audit chat may edit the same screens: afterwards run `node scripts/i18n-wrap.mjs --write` then `node scripts/i18n-extract.mjs --missing` and translate whatever new text appears.

## 2026-11-03 (final night) — Language selection finalized, per-company tour switch, Arabic navigation, sign-in checks

**Objective.** Ben: language selection and finishing it is crucial before the demo; the tour must be switchable in any company and stay in the old empty one for now; the demo passwords are in `.temp/demo-credentials.txt` (explicitly authorized).

**Actions Completed.**
- **Sign-in checks (live API, real logins, passwords loaded into the process environment only and never printed):** `scripts/real-login-check.mjs` as chris (owner) 15/15, joseph (manager/admin) 15/15, grant (requester/member) 17/17, all PASS, same as the recorded baseline. The concurrency check was **not** run: it needs separate `CONC_*` logins that are not in that file, and it writes data.
- **Language, finished:** first-run prompt shown once to a signed-in person never asked (English, Arabic, or *use my company's default*); any answer ends the question for good, even the default (a saved account row with no language means *asked*; session field `userLanguageAsked`); the account wins over the browser (five explicit cases in `planAccountSync`, unit tested); the prompt waits until the account has been checked so it cannot flash; the tutorial and the tour use the same rule. Chooser copy corrected to say what is translated.
- **Arabic navigation:** home greeting and date (Arabic names, Western digits), suite headings, app names and descriptions, sidebar and top-bar labels, browser-tab title, role names, Guide app list (`lib/i18nNav.ts`, machine draft). A test reads the registry source and fails if any app, description, page label or suite has no Arabic text. Company names are isolated with `bdi` so a trailing period does not flip in right-to-left lines.
- **Tour per company:** `sql/039_org_tour.sql` (`core_set_tour`, owner/admin, audited, off by default), `POST /v1/core/org/tour`, `showTour` in the session, a Settings > General switch; the Take the tour button shows only where it is on. **Applied to the live project; test 033 passed live; switched ON for Test Organization only** (audited, 'Guided tour switched on'). Cosmetics and Demo Trading are off.
- **UI review against ui-ux-pro-max (from .github/prompts):** dialogs now take and hold keyboard focus (verified: focus lands on the first control and seven Tabs never leave the dialog), have an accessible label, decorative arrows and check marks are hidden from screen readers, tour buttons and the close control are 40px tall.

**Database / System Result.** Production: `core_set_tour` added; one company setting changed (tour on for Test Organization), audited. Typecheck clean; tests: shared 31, API 117 + 7 skipped, web 39.

**Safety Status.** Not committed, not deployed. The first-run prompt, account saving and the tour switch are verified in the local demo build (with temporary patches that were reverted and diff-checked) and by SQL and unit tests, **not yet end to end on the live site**: the live Worker and Pages do not have these changes until Ben pushes. After the push, the first sign-in of chris, joseph and grant in any company will show the language prompt once. Arabic still needs a native reviewer. A GitKraken hook crashed once (out of memory) during the browser work; it was not caused by this repo.

## 2026-11-03 (late night) — Guided tour version 1 (English and Arabic), not deployed

**Objective.** Ben: the tutorial and Arabic were not good enough; build the real walk-through.

**Actions Completed.** `apps/web/src/modules/help/TourHost.tsx` (overlay mounted once in the Shell), `tourSteps.ts` (7 steps on real screens, who sees which, tooltip placement), `tourContent.ts` (English and Arabic words, Arabic is a machine draft and says so on the first step). Buttons on Getting started and the Guide. Rules: language is asked first if none is chosen; steps the role or modules do not allow are skipped; a missing element is skipped after 4 s; Escape and leaving by hand end it; language switch keeps the step; a hardened locator keeps re-resolving the highlighted element every 250 ms.

**Checked in Chrome (local demo build, no temporary patch needed).** Chooser first; Arabic tour end to end across 5 steps (the demo owner has no finance module so the home step is skipped); English tour left-to-right; mid-tour language switch keeps step 2 and flips direction; Escape closes; clicking a link ends it; a 390px frame has every tooltip inside the overlay with 8px margin and no sideways overflow. Bugs found and fixed in the process: the highlight measured the old page during a screen change (now re-resolved continuously); the tour closed itself by comparing the browser URL with React's lagging path (now both use React's); the tooltip covered the highlighted form (side placement added); the tooltip spilled 6 px off the edge on a phone because a right-to-left page puts the scrollbar on the left (now positioned relative to the overlay's own box).

**Database / System Result.** None. Typecheck clean; web tests 32 (new: step visibility per role, tooltip placement incl. both edges and phone width, language parity).

**Safety Status.** Uncommitted, not deployed. Checked only in the local demo build, not in a signed-in real company; the home step (needs the finance module) and the audit and alerts steps were not seen on real data. Arabic needs a native reviewer. Progress is per browser, not on the account.

## 2026-11-03 (late) — Tutorial moved from the cosmetics company to the empty company; live verification findings

**Objective.** Ben: the demo runs on the live (cosmetics) company, so the tutorial belongs in the empty company, not there.

**Actions Completed.** Tutorial switched OFF for Demo Cosmetics Factory and ON for Test Organization (0 warehouses, 0 items, Ben is owner), each through the audited function `core_set_tutorial` as ben@prime-ad.com, 14:31 UTC; both audit rows verified. The company name was NOT touched: Ben confirmed he renamed it himself (`organization.updated` by chris's login, 14:23 UTC, removed "(sample data)").

**Verification findings recorded the same evening (read-only).** Ten SQL tests (001, 002, 013, 016, 018, 022, 029, 030, 031, 032) passed rolled back on the live project. The sign-in scripts (real-login-check, concurrency-check) were not run: no credentials in the environment, and the concurrency check writes data. Ben's pushes today deployed Worker `e1cb6fc6-ee48-41a4-bf14-8add5bc29b5d` and Pages `36072048` (commit c5dc432, 14:21 UTC); yesterday's last deploy was Worker `d529d2d7-9df7-4bb1-ae7e-bfd3cf35a1d5` / Pages `118a85a7` (7b9fff5). The ETA module is on for 0 companies.

**Safety Status.** Two `settings` flags changed, both audited; nothing else.

## 2026-11-03 (night) — Migrations 036 and 037 applied to the live project

**Objective.** Ben: "run them" (the e-invoicing tax data and credit/debit notes migrations, held until after the demo until he said otherwise).

**Actions Completed.** `sql/036_einvoicing_tax_data.sql` then `sql/037_credit_debit_notes.sql` applied by CLI to project ggoerp; tests 030 and 031 run on the live project afterwards.

**Database / System Result.** Both tests ended "ALL TESTS PASSED (everything rolled back)". Verified: 8 new business tables all with row level security, 56 ETA tax subtypes, 143 unit codes, 0 tax profiles, 0 notes, helper function not callable by users. The `einvoicing` module is switched on for **0** organizations, so nothing changes for any user, and the app code that uses these tables is not deployed. Earlier entries that say "not applied" for 036/037 are superseded by this one.

**Safety Status.** Schema only; no data changed. Production mode of ETA is still refused in the database (`PRODUCTION_NOT_READY`).

## 2026-11-03 (evening) — Language saved on the account, tutorial on for the cosmetics company, browser check

**Objective.** Ben: save the language on the account, make the tutorial active for the cosmetics company too, and check it in Chrome.

**Actions Completed.**
- `sql/038_user_language.sql` + `sql/tests/032_user_language.sql`: table `user_preferences` (one row per person, no org_id on purpose because a person's language is the same in every company they belong to; own-row read only; no direct writes) and function `core_set_my_language(text)` (null clears). Dry run: ALL TESTS PASSED; weakening the read policy made the test fail. **Then applied by CLI the same evening on Ben's instruction ("run sql via cli"):** verification rls_on true, users_can_set true, anon_can_set false; test 032 passed on the live project; table empty, one policy.
- API: `/v1/core/session` returns `userLanguage` (tolerates the table not existing yet, so deploying before the migration cannot break sign-in); `POST /v1/core/me/language`. Web: the i18n provider saves every change to the account, applies the account language on sign-in (the account wins), and saves a browser-only choice once (`planAccountSync`, unit tested). Demo build unaffected.
- **Production data change, Ben's explicit request:** the tutorial was switched ON for "Demo Cosmetics Factory (sample data)" (id d16359e1-c8f1-408d-9ae2-1db8244ab9d4) by calling the audited function `core_set_tutorial(true)` as ben@prime-ad.com (admin there). Verified: `show_tutorial` is true and the audit log has "Getting-started tutorial shown" by that user. Nothing else changed. Until the new web build is deployed, that company shows the old English tutorial.
- Chrome check (local demo build with a temporary patch to show the tutorial, reverted and diff-checked): the chooser appears first in both languages; choosing Arabic gives right-to-left layout, Arabic text, left-pointing arrows, a right-to-left progress bar; the Guide follows; the choice survives a reload; English switches back to left-to-right; a 390px-wide frame in Arabic has no sideways overflow. Two defects found and fixed: the active language in the switch was not distinguishable in dark mode (now a check mark, bold and a ring); a Latin company name scrambled the Arabic intro (now isolated). The window-resize tool did not narrow the viewport, so the phone check used a 390px frame.

**Database / System Result.** Production: one setting changed (tutorial on for the cosmetics company), audited. No migration applied. Typecheck clean; tests: shared 31, API 114 + 7 skipped, web 16.

**Safety Status.** Not committed, not deployed. The account-saving path is covered by SQL, API-source and pure-logic tests but has **not been exercised end to end** (needs 038 applied and the new web build deployed). The signed-in tutorial page itself was checked only in the local demo build, not on erp-live.pages.dev. Arabic remains a machine draft.
## 2026-11-03 — Language selection first, then a tutorial in the chosen language (tour planned, not built)

**Objective.** Ben: "arabic is still not implemented, so implement language selection first then allow that selection to influence the tutorial after the person chooses", and plan the in-app tour.

**Actions Completed.**
- `apps/web/src/components/LanguageChooser.tsx`: a bilingual first-choice card (English / العربية, each with its own `lang` and `dir`) and a small `LanguageSwitch`. The Getting-started tutorial now shows only the chooser until the person picks (`personalLang` null), then shows the tutorial in that language and direction; the switch on the tutorial and the Guide changes it without leaving the page.
- `apps/web/src/modules/help/helpContent.ts`: all words of the tutorial (9 steps, 7-item checklist, not-ready list) and the Guide (5 steps, 6-item not-ready list) in English and Arabic; `components/Rich.tsx` renders `**bold**` safely (no HTML injected). `GettingStarted.tsx` and `Guide.tsx` read from it; the step arrow flips in Arabic. The "Arabic covers menus only" statements were corrected (menus, tutorial and Guide). The Arabic is a **machine draft** and says so on screen.
- `documentation/plans/IN_APP_TOUR_PLAN.md`: the tour plan (language-first, 7 steps on real screens, permission-based skipping, open questions). **The tour itself is not built.**
- `apps/web` gained a `test` script and 13 content-parity tests (same structure in both languages, no empty text, Arabic really Arabic, same bold and numbers per step).

**Database / System Result.** None. No API or SQL change. Web typecheck clean, production build succeeds, tests: shared 31, API 110 (+7 skipped), web 13.

**Safety Status.** Not deployed, not committed, **not checked in a browser** (needs Ben's OK to use Chrome). The tutorial exists only in companies that signed up through the app, and the sample and demo companies are unchanged unless a person picks Arabic on the Guide, so the Wednesday demo is not affected. The language choice is per browser (not on the account). Arabic needs a native reviewer before customers rely on it.
## 2026-11-03 (later) — One EtaTransport, simulated by default, production refused (Ben's instruction)

**Objective.** Put every ETA call behind one `EtaTransport` interface with a Simulated and a Real implementation; per-company mode
(simulated | preprod | production, default simulated); one contract suite for both; simulated sends carry a visible badge and store no
real ETA reference; production refused without credentials and a real signer.

**Actions Completed.** `apps/api/src/lib/eta/transport.ts` (interface, `EtaError`, `transportFor()` with refusals), `simulated.ts` (scenarios
accepted, rejected, pending; duplicate window; cancel and reject rules; no network), `client.ts` now implements the interface (`simulated: false`).
Shared `mode.ts` (modes, `SIMULATED_BADGE`, `toSendRecord`, `recordIsConsistent`), `Signer.kind` (`real` | `stub`). `sql/036` changed before it was
ever applied: `tax_profiles.eta_environment` became `eta_mode` (default `simulated`), `eta_save_profile(..., p_mode)` refuses `production`
(`PRODUCTION_NOT_READY`) and audits mode changes; test 030 rewritten for it. API: profile route takes `mode`; reason code mapped.
Tests: `eta_transport.contract.ts` + `eta_transport.test.ts` (31 tests: 24 run, 7 PreProd skipped without credentials).

**Database / System Result.** 036 + 037 + tests 030 and 031 dry-run again (rolled back): ALL TESTS PASSED; live project unchanged (0 new
tables or functions). Typecheck clean; shared 31, API 110 passed + 7 skipped. A deliberate break of the simulator failed the contract.

**Safety Status.** Still nothing deployed, committed or applied. The real client and the PreProd contract have never run against ETA. No screen
shows the badge yet. Production cannot be selected in the database or built by the factory without credentials and a real signer.

## 2026-11-03 — E-invoicing slice A, document builder, ETA client (overnight; not deployed, SQL not applied)

**Objective.** Ben asked to "work on ETA through the night". Do everything that needs neither ETA access nor a business decision:
the tax master data, credit and debit notes with approval, the document builder and canonical serializer tested against ETA's own sample
files, and an ETA HTTP client with a fake network. Not deployed before the Wednesday demo (4 Nov).

**Actions Completed.**
- `packages/shared/src/modules/einvoicing/`: exact decimal arithmetic (bigint, 5 places, half away from zero, default 2 places), JSON that
  keeps number text, ETA canonical serializer and SHA-256 digest, line and document calculation, document builder (invoice, credit,
  debit; v1.0 and v0.9), mapping from our invoice (EGP only), pre-flight validation and credit-note rules, signer interface with a test stub.
  **Verified against the SDK's own files:** the serializer output equals `one-doc-serialized.json.txt` byte for byte, and the arithmetic
  reproduces both lines and all totals of `one-doc.json`.
- `apps/api/src/lib/eta/client.ts`: login with an hour-long token cache and one shared login for concurrent callers, submit (exact body
  text), get submission, cancel, reject, document type; typed errors with correlation id, `Retry-After`, retryable flag; one retry after a
  401, never a loop. `callback.ts`: ApiKey check (constant time) and notification parsing (`deliveryId`, batch cap). Tests use a fake
  network; **nothing was sent to ETA**.
- `sql/036_einvoicing_tax_data.sql` (tax profile, branches, per-company tax rates, ETA subtype and unit code tables, customer tax identity,
  item ETA codes and default rate; module `einvoicing` off by default; audit rows; select-only grants; column grant on `inv_items`) and
  `sql/037_credit_debit_notes.sql` (notes, lines, append-only approvals; a credit note can never credit more than was invoiced; a
  requester cannot approve their own note in the function and in a check constraint; an invoice with open or approved notes cannot be
  voided). Tests `sql/tests/030` and `031`.
- API: `/v1/einvoicing/*` and `/v1/sales/notes*` routes (all behind a permission), reason codes `IN_USE`, `NOTE_EXCEEDS_INVOICE`,
  `ACTIVE_NOTES` and a 409 for unique-index duplicates in `apps/api/src/lib/rpc.ts`; module `einvoicing` and permissions
  `einvoicing.settings.{read,manage}`, `sales.notes.{read,create,approve}` in `packages/shared/src/modules.ts`.
- Found by comparing with ETA's working examples and recorded in the plan (section 14): working-example field casing (`internalID`,
  `branchID`, `"I"`, `signatureType`), 2-decimal rounding in the sample, the confirmed VAT/total equations, the duplicate `ST` unit code.

**Database / System Result.** Dry runs against the live project (project `ggoerp`) in one rolled-back transaction per migration:
036 plus test 030, and 037 plus test 031, each ended with "ALL TESTS PASSED (everything rolled back)". The first 036 run failed (the
new item columns were not readable by signed-in users because `inv_items` uses column grants, sql/023); fixed with an explicit column
grant and a test, then passed. Two deliberate breakages of 037 (remove the cumulative credit cap; remove the self-approval check) were
each caught by the test. After the dry runs a read-only query confirmed none of the new tables or columns exists on the live project.
**The migrations are NOT applied.** Local checks: `npm run typecheck` clean; shared tests 31 passed (including the SDK vector, which
needs `ETA_SDK_DIR` pointing at the offline SDK `files/files` folder, otherwise that one test is skipped); API tests 86 passed.

**Safety Status.** Nothing deployed, nothing committed, no secret written anywhere (the ETA client takes credentials in memory only;
no storage exists yet). No ETA call was made. Approved credit notes do **not** yet reduce owed, receivables or revenue figures. No screens
exist. The client, the callback parser and the builder are checked against the documentation and SDK samples, not against ETA. Applying
036 and 037 needs Ben's yes (dry run first, then `supabase db query --linked -f`, then tests 030 and 031 on the live project).
The worktree's `node_modules` is a set of junctions into the main checkout's `node_modules` (with `@erp/*` pointing at the worktree);
remove it before deleting the worktree (it is not tracked).

## 2026-11-02 — Colleague audit: findings verified, migration 034 applied, docs reconciled, CI job written

**Objective.** Ben asked me to act on a colleague's repository audit (`colluege audit.md`). Every finding was checked against the repository and the live Supabase project before any change; the result is in `documentation/reviews/2026-11-02-colleague-audit-response.md`.

**Actions Completed.**
- Finding 01 (a cold-storage item could be transferred to a warehouse with no storage condition): **confirmed** by extending `sql/tests/029` (new cases S6c to S6e) and running it against the live project, where it failed at S6c. Fixed in `sql/034_inventory_hardening.sql`: an item that needs a condition may only go to a warehouse with exactly that condition; an item with no condition may go anywhere. Dry run first (migration plus full test in one rolled-back transaction): ALL TESTS PASSED. Ben approved; applied.
- Same migration revokes the default execute grant on the trigger function `inv_stock_moves_cost()` (from `sql/023`), which the anonymous role could execute (found by a read-only grants query).
- Finding 02 (stale documentation): confirmed and reconciled: root `README.md` status, `sql/README.md` migration register 001 to 034 plus a seed section, `sql/tests/README.md` (013 to 015, 024 to 029 added), `documentation/plans/checklist.md` status overview and the stale inventory and transfers blocks, the transfers plan status.
- Finding 03 (no SQL tests in CI): confirmed. Ben approved a job; written as a **separate** non-blocking workflow `.github/workflows/sql-tests.yml` and `scripts/ci-sql-tests.sh` (throwaway local Supabase in the runner; the script refuses any database that is not localhost; no secrets). **Untested**: no Docker here and no YAML parser; bash syntax checked only. The deploy workflow was not touched.
- Finding 04 (transfers not deployed): **outdated**; they were deployed and checked on the live app earlier the same day. Docs updated.
- Read-only security check on the live project: 126 security-definer functions; no internal helper callable by signed-in users; every public table has row-level security; no write grants to the app roles; after 034 no security-definer function is callable by the anonymous role. `/v1/core/people` is organization-scoped (it shows an email's local part when a member has no name set).

**Database / System Result.** `sql/034_inventory_hardening.sql` applied to project ggoerp by CLI (Ben's yes). Verified by query: users can still run `inv_submit_transfer` (true); anon cannot execute `inv_stock_moves_cost()` (false). Tests run on the live project afterwards, all ending in "ALL TESTS PASSED (everything rolled back)": 029 (transfers, with the new cases), 002 (inventory approval), 019 (item cost), 022 (batches and storage). No data changed.

**Safety Status.** `npm run typecheck` and `npm test` were not re-run (no TypeScript changed). The CI workflow has not run on GitHub; expect small fixes on its first run. Batch receipts (`sql/026`) kept their older storage rule at that point; Ben then approved all the fixes in the response document and the same rule was applied to batch receipts the same day (next bullet block). Nothing committed.

**Later the same day (Ben: "i approve all fixes, apply sql via cli").** `sql/035_batch_receipt_storage_rule.sql`: `inv_receive_batch` now refuses a conditioned item received into a warehouse with no condition (replaces 026's deliberate "no check when either side is unset"); only the manual Receive-a-batch function is affected (purchase-order receiving and the seed do not use the check). Test 022 gained case S2a2, which **failed on the live database before 035** and passed after. Dry run first (035 plus tests 022, 029 and 002, each in one rolled-back transaction: all passed; live function unchanged afterwards), then applied by CLI to project ggoerp and verified by query (new rule present; users can still execute the function). Tests run on the live project after applying, all ending in "ALL TESTS PASSED (everything rolled back)": 022, 029, 002, 013 (purchasing receiving), 019 (item cost). Not changed on purpose: `/v1/core/people` still falls back to the part of an email before the `@` when a member has no name (changing it would make the sample users appear as generic names in the demo; set display names first, then change it); a second Supabase project for staging cannot be created without Ben.

## 2026-11-02 — Cosmetics-org browser check (Ben's account added to the sample organization)

**Objective.** Ben: give his account access to the cosmetics organization, redo the browser check there, and recheck the "what I need" checklist. The Chrome session is signed in as `ben@prime-ad.com`, who was owner of Test Organization only.

**Actions Completed.**
- Added `ben@prime-ad.com` to `demo-cosmetics` as **admin**, directly in the database (insert into `memberships`, inviter Chris), with a `member.added` audit entry stating it was done by Claude Code at Ben's request. Reversible by disabling that membership.
- Browser check (Claude, with Ben's approval, in his signed-in Chrome, cosmetics org, as admin): owner home, Profit overview, Stock forecast, Stock ledger, Stock requests, Customer invoices, Supplier invoices, Purchase orders, Expenses, Audit log, Alerts, Batches and expiry, Stock transfers and the Guide all loaded with real data, no error messages, every API call 200 in under a second. Then one action cycle: created request OUT-0372 (1 x Lip balm, Finished goods), tried to approve it as its creator (refused: "You cannot approve your own request"), cancelled it (reserved stock released; history shows submitted and cancelled). That request stays in the sample data as a cancelled record; no stock moved.
- Worker log: the tail captured the whole session (1,264 events): 1,263 ok, 1 canceled (a `GET /v1/core/session` aborted at 193 ms by a page navigation), 0 exceptions, no server errors (the only 4xx were my own unauthenticated tests, the expected 403 self-approval refusal, and root 404s). The tail was then stopped.
- `documentation/operations/WHAT_I_NEED_FROM_YOU.md` rechecked and updated (owner-home check done; failed-to-fetch still not reproduced with the new evidence; October loss and 70 percent overdue noted; two UI notes; membership and test request noted; tail stopped).

**Database / System Result.** One membership row and one audit row added; one cancelled request (OUT-0372) and its two audit rows. The `inv_counters` request counter moved to 372. The "month is losing money" alert had fired at 21:10 from the October data (in-app message to owners).

**Safety Status.** No code changed. Nothing committed or deployed. Not reproduced: "failed to fetch". Seen but not changed: on New request the warehouse dropdown defaults to "Cold room"; the ledger and request lists are capped at 500 and 200 rows and the ledger says "500 of 500".

## 2026-11-02 — Audit fixes, sample-data top-up (seed 006), ETA e-invoicing plan (draft)

**Objective.** Ben: fix what the endpoint and button audit found; the sample company had no data for October or November; and, from the 2 Nov meeting notes, start the Egyptian Tax Authority (ETA) e-invoicing work stream with step 1, plan only.

**Actions Completed.**
- `documentation/reviews/2026-11-02-endpoint-and-button-audit.md`: all 140 web calls match one of 109 API routes (0 would 404); 54 of 57 awaited API actions catch and show errors; 2 had no catch; the Worker log (385 requests) showed no errors.
- Code fixes (made in a worktree, verified, copied to main, worktree removed): `GeneralSettings.tsx` (tutorial show/hide now catches and shows errors), `Messaging.tsx` ("Mark all read" now catches and shows errors), `Guide.tsx` (the "New stock request" link is shown only to people who may create requests).
- `sql/seed/006_cosmetics_topup.sql` (new, insert-only, sample organization `demo-cosmetics` only): `sql/seed/004` writes the 12 months before the month it was run in (30 Oct), so Oct 2026 onward had nothing and the owner home read "Made 0". 006 adds every missing month up to today with the same patterns as 004, nothing dated in the future, rerun-safe through `demo.topup` audit records; the near-expiry lots are set aside while older sales are issued (the ledger issues soonest-expiry first) and restored. A dry run (rolled back) first found two defects (the stored sales-order counter was behind the real highest number; a type error in my summary line), both fixed, then Ben approved and it was applied through the CLI to project ggoerp.
- `documentation/plans/ETA_EINVOICING_PLAN.md` (draft, plan only, nothing built): official SDK facts (login, submission, status, callbacks, cancel and reject, invoice/credit/debit v1.0 rules, tax and unit codes, EGS codes, signing and canonical serialization) labelled official, not found or unverified; what already fits our design and what is new; data model; signing options for a cloud app; slice order with sizes calibrated on this project's pace; what Ben must provide; the SDK pages not read.
- Offline snapshot of the ETA SDK at `documentation/reference/eta-sdk/2026-11-02/` (Ben asked for it): 202 pages as markdown and exact HTML, 25 linked files (code tables as JSON, two Postman collections and environments, sample documents with serialized and signed forms, the PreProd root CA certificate), `MANIFEST.json` with sizes and SHA-256, 5.4 MB in total, taken politely (about 3 requests a second or fewer, `robots.txt` allows it). Two e-receipt toolkit programs (`.zip`) were deliberately not downloaded. Nothing was installed or run; the certificate is untrusted data and is not to be installed. Licence terms were not found, so the folder should not be committed to a shared repository without a decision. First downloader hung on one file (no timeout) and was stopped; the finishing script used a timeout.
- The plan was re-checked against the offline copy: the invoice calculation equations (`document-validation-rules`), the standard headers (`correlationId`, rate-limit headers) and error format, signatures (one, or two with an intermediary), optional vs required fields (fields marked `Optional:` are optional, the rest required; my first reading wrongly said "not stated"), and the serialization sample (document property order, exact number text, casing differences such as `I` / `internalID` / version 0.9 to test on PreProd).
- `documentation/operations/COSMETICS_WALKTHROUGH.md`: a 15-minute chapter-by-chapter walkthrough for the sample cosmetics factory (cast Chris, Joseph, Grant; home cards, approval and self-approval refusal, expiry lots, forecast, alerts, transfers, audit log), using facts read from the sample data on 2 Nov (open requests OUT-0340 to 0343, the near-expiry, expired and quarantined lots, the most overdue customers, top sellers, supplier concentration, the October loss). Numbers are marked as of 2 Nov; the screen is the truth. An in-app guided tour is not built yet.

**Database / System Result.** Seed 006 applied (insert-only, demo data). Result by query: Oct 2026 now has 25 invoices (revenue 1,126,202 EGP, cost of goods 592,231, expenses 586,052, so about -52,000 net, a small loss after Jul to Sep profits), Nov 2026 so far has the rent expense only (nothing else is due by 2 Nov); stock balances equal the ledger; 0 rows below zero or under their reservation; special lots restored (NEAR-A, B, C available, HOLD-Q quarantined); 2 `demo.topup` audit records. No schema change.

**Safety Status.** Typecheck clean; `npm test` 5 shared + 39 API passed; web build succeeds. The three fixes are not browser-checked and not deployed. "Failed to fetch" on the cosmetics org is still undiagnosed (API health and CORS fine; a Worker log tail was left running). Nothing committed. No secrets were used or written; the ETA plan contains no credentials.

## 2026-11-02 — Tile subtitles and the Guide page (from the 2 Nov management meeting notes)

**Objective.** Ben relayed the meeting notes: every tile needs a title, and people need a guide to navigate. No new features, no commits.

**Actions Completed.**
- Audit of tiles. Owner home cards: all 6 had titles; 5 lacked a one-line subtitle and/or the period their figure covers (money, decisions, stock and expiry, best sellers, suppliers). Profit overview: 3 of 4 figure tiles and the chart lacked the period. Alerts: the Rules section had no subtitle. The apps grid on the home page already has a name and description on every tile.
- `apps/web/src/modules/core/OwnerHome.tsx`: the Card now takes a subtitle and a period; all 6 cards show a bold title, a plain-words subtitle and the period (for example "last 12 months", "last 90 days", "as of <date>, looking 90 days ahead"). Periods match what `sql/027` computes. `finance/ProfitOverview.tsx`: periods added to the Sales, Costs and Months in the red tiles and the chart heading. `alerts/Alerts.tsx`: subtitle under Rules.
- New "Guide" app (`apps/web/src/modules/help/Guide.tsx`, registered in `registry.tsx`, module `core`, shown in every organization including the sample company and demo mode): where each app is (live list of the apps the person can open), the five-step path (home, request, approve, audit log, forecast), and what is not ready yet. Reuses the tutorial's `Step` component (now exported). Added the missing `.plain-list` style to `styles.css` (also used by the transfers in-transit panel).

**Database / System Result.** None. No API or database change.

**Safety Status.** `npm run typecheck` clean; `npm test` 5 shared + 39 API passed; web production build succeeds (checked in a worktree, then copied into main; worktree removed). Not browser-checked and not deployed. Ben to check in a browser: owner home (cosmetics org, as the owner) for card text wrapping on narrow screens, Profit overview tile labels, Alerts, and the new Guide page (home grid tile and /guide) in the sample company and as a non-owner. Nothing committed.

## 2026-11-02 — Inventory transfers built (not yet run): migration 033, test 029, API, screens

**Objective.** Ben approved [`INVENTORY_TRANSFERS_PLAN.md`](../plans/INVENTORY_TRANSFERS_PLAN.md) with the recommended answers and asked for it to be built: stock transfers between warehouses with approval, in-transit state, batches and expiry carried across.

**Actions Completed.**
- `sql/033_inventory_transfers.sql`: tables `inv_transfers`, `inv_transfer_lines`, `inv_transfer_approvals`, `inv_transfer_batches` (RLS, select-only grants, append-only approvals and batch records, status-order guard); new ledger kinds `transfer_out` and `transfer_in` with `inv_stock_moves.transfer_id`; the ledger guard now refuses a `transfer_out` unless the transfer is approved and a `transfer_in` unless it is dispatched; functions `inv_submit_transfer`, `inv_decide_transfer` (approval policy, no self-approval, trusted-channel rule as in sql/025), `inv_dispatch_transfer`, `inv_receive_transfer`, `inv_cancel_transfer`, `inv_in_transit`; audit rows written in the same transaction; manager and requester notifications through the outbox. Numbering `TR-000001`.
- `sql/tests/029_inventory_transfers.sql` (always rolls back): approval gate on the ledger, self-approval, member/viewer rights, in-transit, reserve and release, batches and expiry across, quarantined batch not moved, storage-condition refusal, another organization sees nothing, append-only records, two-approval policy, audit chain.
- API: `/v1/inventory/transfers` (list, detail, create, approve, reject, dispatch, receive, cancel) and `/in-transit`, each behind its own permission and calling one database function; error codes for `STORAGE_MISMATCH` and `BATCH_STOCK_SHORT`. Shared: permission keys `inventory.transfers.read|create|approve|dispatch|receive` (members get create, dispatch and receive, never approve). Tests added: shared permissions (1) and API (12).
- Web: Stock transfers list with an "in transit now" panel, New transfer, Transfer detail (progress steps, batches moved, approvals, history, buttons by permission); demo data and rules for the demo build.
- Differences from the plan are listed in section 12 of the plan (org settings not built yet; separate approve/reject routes; hand-written validation).

**Database / System Result.** Ben ran `sql/033_inventory_transfers.sql` in Supabase (project `ggoerp`): the verification query returned true for submit, decide, dispatch, receive, cancel and in_transit, and false for both helpers, as expected. The first run of `sql/tests/029_inventory_transfers.sql` failed at S3b because the test was wrong (it expected 0 reserved, but the admin's own open transfer T2 correctly holds 1); the test was corrected and Claude re-ran it with `supabase db query --linked -f` (Ben asked for this; the test always rolls back): **ALL TESTS PASSED (everything rolled back)**. A read-only check afterwards found no leftover test organizations, users or transfers.

**Safety Status.** Root `npm run typecheck` clean; `npm test` 5 shared + 39 API passed (was 4 + 27); web production build succeeds. Not browser-tested yet (demo build available: `npm run dev:demo -w apps/web`). Nothing committed or deployed. The database part is live in Supabase (migration 033 applied); the API and web are not deployed, so the new screens are not available to users yet. Next: deploy the API and web, then a manual browser check.

## 2026-11-02 — Language choice in Settings; inventory transfers plan (draft)

**Objective.** Ben: add a language change in Settings without forcing a language, and start working on the plan from the Odoo review.

**Actions Completed.**
- `apps/web/src/lib/i18n.tsx`, `components/Shell.tsx`, `modules/core/settings/GeneralSettings.tsx`, `components/CreateCompany.tsx`: new "My language" setting in Settings > General (Company default / English / Arabic), stored in the browser. The company language is now only a default: the Shell no longer overrides a person's own choice. The company setting is relabelled "Default language for the company". Four Arabic strings added for the new labels; the Arabic remains a machine draft covering the menus only. No API or database change.
- `documentation/plans/INVENTORY_TRANSFERS_PLAN.md` (draft, needs Ben's approval): approval-gated transfers between warehouses with an in-transit state, batch and expiry carried across, storage-condition check, proposed `sql/033`, SQL test 029, routes and permission keys. Entry added to `documentation/plans/checklist.md`. No code or migration written for it.
- Edits were made in a temporary worktree (Ben approved it for this task) and copied into the main checkout; the worktree was then removed.
- `documentation/research/odoo/ODOO_REVIEW.md` rewritten as a short plain-language summary for management (bottom line, tests we ran, gaps, build order, decisions needed); the previous detailed version is kept as `ODOO_REVIEW_DETAIL.md`. Workbook renamed by Ben to `Trial_capture_workbook_v13.xlsx`; references in the review files and `P1_GAP.md` updated.

**Database / System Result.** None.

**Safety Status.** `npm run typecheck` clean; `npm test` 4 shared + 27 API passed. Browser-tested by Claude with Ben's approval on the local demo build (`vite --mode demo`, port 5199, sample data, no sign-in; server stopped afterwards): Settings > General showed the new "My language" card; choosing Arabic flipped the layout to right-to-left with Arabic menu labels and the rest in English; the choice survived a reload; choosing Company default restored English left-to-right and cleared the stored value. Not covered: the real company-language-from-API path (demo mode skips it), so check once against the real app that a company set to Arabic still lets a person pick English. Nothing committed or deployed.

## 2026-11-02 — UI audit (code-level), Odoo P1 gap, cleanup

**Objective.** Ben: start the UI audit without his list; make Odoo the main benchmark and report which Odoo features are missing from our P1 set; tidy the repo without deleting anything.

**Actions Completed.**
- `documentation/reviews/2026-11-02-ui-audit.md`: 8 findings ranked by severity, what was checked clean, what could not be checked without a browser. No code changed.
- `documentation/research/odoo/` created from the template; `P1_GAP.md` compares the 64-row Odoo list in `Trial_capture_workbook_v12.xlsx` (tab 9) with the code. 7 of 23 P1 rows are Partial, plus 2 P1 rows the workbook marks Built that are only partial (locations, credit notes) and 1 P2 row (CSV) that is partly built; research index updated.
- Cleanup: moved `security-audit-fixes.patch`, `gpreport.html`, `test.ps1`, `test dump.md` into `_to_delete/` (nothing deleted). The old v10 workbook was already gone; v12 untouched. `reply.md`, `migration.md`, `skills-lock.json`, `temp\` left alone as asked. Branch `worktree-security-audit-fixes` was already merged into `main` (no commits ahead, working tree clean): worktree unregistered and the local branch deleted with `git branch -d`. The folder `.claude/worktrees/security-audit-fixes` still exists on disk (git: "Directory not empty", probably `node_modules`); the remote branch `origin/worktree-security-audit-fixes` is untouched.

- Odoo trial (`wazowski.odoo.com`, Odoo 20.0 Enterprise; Chrome use approved by Ben): read the app list, Inventory/Purchase/Sales/Accounting/general settings, Approvals categories, Apps catalog, user roles. Filled `Trial_capture_workbook_v12.xlsx` tab 9 (63 of 66 rows, 2 new rows added: import with test step, physical-inventory apply step) and tab 8 (14 of 16). Still blank: putaway rules, vendor portal, mobile responsive (tab 9). Pricing recorded as *claimed* with a source conflict.
- Tests run in the trial (fake data only): delivery `WH/OUT/00001` (10 x Shampoo) validated in one click by the same user who created it, no approval step; RFQ confirmed to purchase order `P00001` (100 x Glycerin, 6,270.00 LE incl. 14% VAT); receipt `WH/IN/00001` validated on the phone by Ben. Ben's barcode count cut Aloe vera extract from 435 to 1 (a -434 adjustment) with no approval shown. Approvals app works once approvers are set (request admin to Benny accepted) but is a standalone request form, not linked to stock.
- Import files built from `sql/seed/004_cosmetics_factory_demo.sql`, column headings taken from the exported samples in `documentation/research/odoo/templates/`: `documentation/research/odoo/import/` (products, product categories, vendors, customers, opening stock + README). Imported by Ben; categories had to be imported first (no "All" parent in this Odoo).
- Lagged chat's final message recovered from the session transcript to `documentation/reviews/2026-11-02-odoo-chat-output.md`. Worktrees removed at Ben's request (`.claude/worktrees/` deleted; git shows it as a tracked deletion).
- `documentation/research/odoo/ODOO_REVIEW.md`: Odoo strengths seen in the trial, where we are ahead, what we already have, recommended build order.
- Workbook backup (before edits) was kept only in the temporary job folder, not in the repo.

**Database / System Result.** None.

**Safety Status.** `npm run typecheck` clean; `npm test` 4 shared + 27 API passed; web production build succeeds (one 642 kB chunk). Not browser-tested. Nothing committed. Odoo behaviour in `P1_GAP.md` is claimed (general knowledge), not yet seen in the trial. `npm run build -w apps/web` fails in this environment because npm runs scripts in Windows PowerShell 5.1, which has no `&&`; Vite was run directly instead.

## 2026-10-30 — Sign-up flow, getting-started tutorial, Add warehouse: migration 032, test 028; end-of-day checks

**Objective.** Ben: "build the sign-up flow next, tutorial page as well"; the tutorial only in new empty companies, never the sample company; then (leaving for the weekend) check, clean up and write the day report.

**Actions Completed.**
- `sql/032_signup.sql`: `core_create_organization(name, language, currency, time zone)` callable by a signed-in user whose email is CONFIRMED; at most 3 companies owned per person; validated inputs; unique slug from the name; the caller becomes owner (through `bootstrap_organization`), every shipped app is switched on, language is stored, the company gets `settings.show_tutorial = true`, audited ("organization.created" and "organization.setup"). `core_set_tutorial(bool)` (owner/admin, audited, no-op silent). Test `028_signup` PASSES (rolled back): company, owner, 7 apps on, language/currency/time zone, flag, 2 audit entries, slug `nile-cosmetics`; same name gets a different slug; a 4th company refused; unconfirmed email, anonymous, 1-letter name, language `fr`, 2-letter currency and unknown time zone refused; symbol-only name gets a usable slug; no other company touched; owner can turn the flag off, a member cannot, another company keeps its flag.
- Web: sign-in card has "Create an account" (email + password twice, confirmation link, same message whether or not the address exists); a signed-in person with no company and no invitations lands on "Set up your company" (name, language, currency, time zone); the picker also has "Create a new company". New app "Getting started" (`modules/help/GettingStarted.tsx`) with a live checklist and 9 steps matching screens that exist, and an honest "what is not ready yet" list; it is visible only when the session carries `showTutorial` (never in the sample companies or the demo build); owners can hide it and bring it back in Settings > General. `GET /v1/core/session` now carries `showTutorial`; `POST /v1/core/org/tutorial`.
- Gap fixed: there was no way to create a warehouse in the UI. Inventory > Stock on hand has "Add warehouse" (permission `inventory.warehouses.manage`) and a first-warehouse prompt; "Add item" shows only once a warehouse exists.

**Database / System Result.** 032 applied via CLI. Final checks: typecheck clean; `npm test` 4 + 27; web build passed; SQL tests 28 of 28; live login checks owner 15 / manager 15 / requester 17; concurrency 12 of 12; live spot checks listed in `DAY_REPORT_2026-10-30.md`. CI for commit `db4d4bf` succeeded; live Worker `5bc38345-127c-4d3e-a8ef-edd9296a6e4f` (previous `3ad4c027-99c1-4b79-ba7d-e26b6f936e70`).

**Safety Status.** The sign-up screens and the tutorial are deployed but were NOT exercised in a browser or end to end; whether the Supabase project requires email confirmation and delivers the email is not verified; no real accounts or companies were created in the live project. UI audit with the `.agents` skills not started. Nothing deleted; leftover clutter listed in the day report for Ben to decide.
## 2026-10-30 — Company-wide language setting (sql/031, test 027) and an overflow fix on the money cards

**Objective.** Ben: "build the language setting next and do a UI check for overflow" (screenshot of the Profit overview: the Sales and Costs figures ran past their boxes).

**Actions Completed.**
- Language: ONE setting for the whole organization (`organizations.settings.language`, `en` or `ar`, missing = English), replacing the per-browser switch. `sql/031_org_language.sql`: `core_set_language(text)` (owner/admin, audited with before and after, a no-op change writes nothing, other settings kept). Session (`/v1/core/session`) and `/v1/core/org` now carry `language`; `POST /v1/core/org/language`; Settings > General has the selector; the app shell applies the organization's language and text direction (`lang`, `dir=rtl`) whenever the session loads; the user-menu language toggle was removed. The sample-data demo build stays English with its own RTL preview button. Not built: the choice at SIGN-UP (no sign-up flow exists; organizations are created by `bootstrap_organization`, which defaults to English), a translation of the screens beyond the 11 menu strings in `lib/i18n.tsx` (machine draft, needs a native speaker), and right-to-left visual checks.
- Overflow: the four boxes on the Profit overview sat in a fixed 4-column grid and showed money with decimals at a fixed 30px. Now: the grid is `auto-fit` (as many columns as fit, each at least 17rem), cards have `min-w-0` and `break-words`, headline figures use a size that scales with the window (`clamp`) and show whole currency units (new `lib/money.ts` `formatWhole`, e.g. "EGP 14,974,593"); exact amounts stay in the tables. The same treatment was applied to the owner home cards (21rem minimum, scaled figures, whole units) and the button group in the Alerts table now wraps.

**Database / System Result.** 031 applied via CLI. Test `027_org_language` PASSES (rolled back): default English, owner sets Arabic and the date format setting survives, audit entry with before `en` and after `ar`, same-language change writes no second entry, `fr` and null refused, a member refused and the language unchanged, another organization unaffected and its owner cannot reach ours, anonymous refused, audit chain intact. Typecheck clean; `npm test` 4 + 27.

**Safety Status.** NOT deployed and NOT seen in a browser: I cannot measure layout without one, so the overflow fixes are defensive and unverified at Ben's window width. Other screens were swept by search only (no fixed pixel widths found; tables already scroll inside `.table-wrap`).
## 2026-10-30 — Forecast alert rule (alerts app): migration 030, test 026

**Objective.** Ben: "build the forecast alert rule next".

**Actions Completed.** `sql/030_forecast_alert_rule.sql`: new rule kind `forecast_stockout` ("tell these people when an item has N days of stock left or fewer", for every item or one item). The forecast (sql/029) is split into an internal `inv__forecast_for(org)` (no caller check, not callable by users) so the evaluator, which runs without a signed-in user, can use it; `inv_forecast()` is now a wrapper with the same guard and ordering. The rule table constraints were replaced to accept the new kind; `alr_run` was replaced (same digest, repeat and recipient logic). The message states days left, run-out date, available stock, daily use, whether the history is solid or THIN (a guess), and the suggested order. Items with no use in 90 days are ignored. API `KINDS` and the Alerts page know the new kind. Demo: seed 005 gained a starter rule "Will run out within 45 days (forecast)" for Purchasing.

**Database / System Result.** 030 applied via CLI. Test `026_forecast_alert_rule` PASSES (rolled back): nearly-out F-2 (about 4 days) fires once to the Purchasing team member, F-1 (84 days) and F-3 (no use) do not; text carries "day(s) left", "using 1.5", "suggested order" and "THIN history"; no repeat inside the interval; an item-specific rule (100 days) fires for F-1 only and does not report F-2; a rule without a number of days is refused; a member cannot create it; the public forecast still returns the soonest item first; the older low-stock rule kind still works after the evaluator was replaced; audit chain intact. Tests 024 and 025 re-run PASS. Live demo: the first run queued 1 alert (Joseph: "Running out soon: F-SUN", 35 days).

**Safety Status.** NOT deployed (the job and screen change are not live), not seen in a browser. Not built: a rule that reacts to confidence only, quiet hours, WhatsApp delivery of alerts.
## 2026-10-30 — Stock forecast (slice P): migration 029, test 025, API, page

**Objective.** "Keep working": next unblocked item of the plan order (the WhatsApp slice needs Ben's Meta account first).

**Actions Completed.** `sql/029_stock_forecast.sql`: `inv_forecast()` (any member may read; no costs): usage per day = recency-weighted average of issues in the last 90 days (latest 30 days 50%, previous 30 days 30%, the 30 before 20%); days of cover = (on hand - reserved) / usage; run-out date; lead time = average order-to-receipt days of the item's purchases in the last 12 months (7 if never bought); on order = open purchase orders; suggested order = usage x (lead + 7 safety days) - available - on order, never below zero; confidence `good` (8+ issues over 60+ days), `thin` (a guess) or `none` (no use in 90 days, no forecast shown). API `GET /v1/inventory/forecast` (permission `inventory.forecast.read`, granted to members like other read keys). Web: Inventory > Stock forecast with three headline counts, a table sorted by days left, a "Solid history / Thin: a guess" label per item, and the method written under the table. Not built: seasonality, a forecast-based alert rule kind, per-warehouse forecast.

**Database / System Result.** 029 applied via CLI. Test `025_stock_forecast` is a known-answer test and PASSES (rolled back): 200 received, 60 issued in the latest 30 days and 30 in the 30 before = 1.3 per day, 110 available, 84 days of cover, run-out date today + 84, thin confidence with 3 issues, lead 7; a nearly-out item gets a reorder suggestion; an unused item gets no forecast; a long-history item is good; purchases set lead time 10 and subtract 4 already on order; ordering soonest first with unused items last; isolation; anonymous refused. Run on the cosmetics demo: sunscreen soonest (35 days, 96/day), most finished goods 60-140 days, packaging items thin. Because the demo history ends last month, the latest 30 days are empty and daily rates are underestimated (the demo overstates cover). Typecheck clean; web build passed.

**Safety Status.** NOT deployed, not seen in a browser. Full test run after this entry: see the summary given to Ben.
## 2026-10-30 — Profit overview page (the big version of the "making or losing money" card)

**Objective.** Ben: clicking the card on the owner home page should open a bigger dashboard.

**Actions Completed.** New page Finance > Profit overview (`apps/web/src/modules/finance/ProfitOverview.tsx`, route `/finance/overview`, permission `finance.reports.view`): four headline boxes (result for 12 months with margin, sales, costs split into cost of goods and running costs, months in the red with best and weakest month), a large 12-month chart of sales against total costs with money axis and a green/red result dot per month, and a month-by-month table with margin and a 12-month total row. The home card now links there (it linked to Payments). Uses the existing `GET /v1/finance/insights` numbers: no new database or API change.

**Database / System Result.** None. Typecheck clean; web build passed.

**Safety Status.** NOT deployed and NOT seen in a browser (layout, chart scaling and dark-mode colours are unverified). The current month shows "nothing recorded" until it has activity.
## 2026-10-30 — Alerts and triggers app (slice T): migration 028, test 024, API, screen, starter rules for the demo

**Objective.** Ben: "start working on the alert and triggers app" (`OWNER_INSIGHTS_PLAN.md` section 6).

**Actions Completed.**
- `sql/028_alert_rules.sql`: module `alerts`; teams (`alr_teams`, `alr_team_members`; Purchasing / Warehouse / Management on demand), rules (`alr_rules`), recipients (a team, everyone with a role, or a person), firing memory (`alr_firings`); owner/admin-only read, no direct writes. Rule kinds: `stock_below` (a number, or each item's reorder level), `expiry_within` (days; also already-expired), `receivable_overdue` (days after the invoice date), `profit_negative` (this month so far). Functions (owner/admin, audited): create/retire/enable rule, set recipients, create team, set team members, "send me a test". `alr_run` (service role, called by the five-minute job): a subject is told again only after the repeat interval, or sooner if clearly worse and an hour has passed (stock fell further, unpaid amount grew, loss deepened). Design change made during testing: everything due in one run goes to each person as ONE digest message (up to 10 lines plus "and N more"), never one per item or invoice. Message keys include the recipient (a test caught a bug where the second recipient was silently dropped). Rules only make messages; they cannot change stock or approve. `core_enable_all_modules` now includes `alerts`.
- API `apps/api/src/modules/alerts/routes.ts` (`/v1/alerts/...`); the job `apps/api/src/jobs/outbox.ts` calls `alr_run` (a failure is logged and does not stop delivery); the Messages screen shows "Alert rules fired". Web: Alerts > Rules and teams (`apps/web/src/modules/alerts/Alerts.tsx`): rule table with turn on/off, send me a test, remove; add-a-rule form; team members as tick boxes.
- `sql/seed/005_cosmetics_alert_rules.sql`: teams (Joseph in Purchasing, Grant in Warehouse, Chris in Management) and 4 starter rules for the cosmetics demo organization. Alerts switched on for the cosmetics demo organization and Test Organization (no rules in Test).

**Database / System Result.** 028 applied via CLI. Test `024_alert_rules` ALL TESTS PASSED (rolled back): fires only for the right people (team, role, person), no repeat inside the interval, repeats after it, new items fire on their own and two items make one digest, worse after an hour re-fires but not within it, expiry window, overdue invoice then paid clears it, losing month, disabled and retired rules silent, test message only to the caller, members cannot manage or read rules, bad input refused, isolation, module off = nothing runs, audit chain. All 24 SQL test files pass; typecheck clean; `npm test` 4 + 27; web build passed. First live evaluation on the cosmetics demo (run by hand as the database role): 78 subjects due, 4 digest messages queued: Chris "Overdue invoices: 72", Joseph and Chris "Expiring stock: 3 batches", Joseph "Low stock: 3 items".

**Safety Status.** NOT deployed: the screen, routes and job hook are not live (the job still runs the old code), so the 4 queued messages stay pending until a deploy runs the delivery. Not seen in a browser. Not built: WhatsApp/voice delivery of alerts (in-app only), supplier-dependency and forecast-stock-out rule kinds (need the forecast slice), quiet hours, per-user channel preference. "Overdue" uses the invoice date plus the rule's days, not payment terms.
## 2026-10-30 — Login checks re-run after the merge; "Try to issue without approval" button removed

**Objective.** Ben: re-run the login checks and keep `email to grant.md` current; "the try to issue without approval is a stupid button for demo purposes".

**Actions Completed.** `scripts/real-login-check.mjs` against the live deployment: owner 15, manager 15, requester 17 checks passed. `scripts/concurrency-check.mjs` first failed only because the throwaway users now also belong to Test Organization and the script took their first membership (FORBIDDEN); it now looks up the `concurrency-check` organization by slug and passes 12 of 12. `email to grant.md` (Ben's own text) updated with the check results, light/dark, and honest not-verified lines; its "23 test files pass" claim verified: 23 of 23. Removed the "Try to issue without approval" button on the stock request screen: "Issue stock" now shows only when the request is approved (the database still refuses an issue without approval, test 002 and the live-login checks cover that). The two demo-only hints on that screen (yellow bar) now show only in the demo build.

**Database / System Result.** No database change. Typecheck clean; web build passed.

**Safety Status.** The button removal is NOT deployed and not seen in a browser. `scripts/concurrency-check.mjs` edit is uncommitted.
## 2026-10-30 — Memberships moved to the cosmetics demo organization (Ben's instruction)

**Objective.** Ben could not see the dummy data: his accounts were only in the (empty) Test Organization. Instruction: `ben.arthur.wiz` at the same level as grant, `ben@prime-ad.com` stays owner of the empty org, the four gmail accounts move to the filled demo organization.

**Actions Completed.** Added `ben.arthur.wiz@gmail.com` to "Demo Cosmetics Factory (sample data)" as member. Disabled (not deleted, reversible by clearing `disabled_at`) the Test Organization memberships of chris, joseph, grant and ben.arthur.wiz. `ben@prime-ad.com` unchanged: owner of Test Organization only. chris, joseph and grant also still belong to "Demo Trading Co." (the older demo), which I left alone because it was not mentioned.

**Database / System Result.** Verified by query, one line per membership: ben.arthur.wiz: cosmetics member ENABLED, Test disabled; ben@prime-ad.com: Test owner ENABLED; chris: cosmetics owner + Demo Trading owner ENABLED, Test disabled; grant: cosmetics member + Demo Trading member ENABLED, Test disabled; joseph: cosmetics admin + Demo Trading admin ENABLED, Test disabled. Audit chain of the cosmetics organization: 0 broken.

**Safety Status.** No rows deleted. Nothing deployed (data only). Not checked in a browser.
## 2026-10-30 — Audit branch merged into main, deployed with wrangler

**Objective.** Ben: "merge branches and deploy, I need to sync up branches".

**Actions Completed.** Staged `git merge --no-commit` of `worktree-security-audit-fixes` into main (3 documentation conflicts resolved by keeping both sides); Ben committed it (`914f3a4`). Typecheck clean, `npm test` 4 + 27, SQL tests 001-023 pass. Deployed from the merged tree: Worker `erp-api` f541974e-848e-4083-b549-5ca29e48a845 (previous 1bea1ab5-d707-40b3-86ad-cdb6ff2e435c, before that 4df4569e-37b3-4d06-a137-9ae80eaeeb64); Pages `erp-live` deployment db57c526.

**Database / System Result.** No database change. Live API as owner in the cosmetics demo organization: insights, expiry, identities, people, sales invoices all 200; the same insights route as a member: 403. Live site sends the CSP header.

**Safety Status.** Screens not opened in a browser (not verified); real-login, concurrency and invite-path checks not re-run after the merge; WhatsApp not tested end to end. Report for the chat: `REPLY_TO_CLAUDE_CHAT.md`.
## 2026-10-30 — Security audit 025 applied; cosmetics demo data; owner home page (027); phone binding page; seed flooded the outbox (fixed)

**Objective.** Ben: "run 025, then do the order you proposed, add demo data for the factory, add home page, apply sql".

**Actions Completed.**
- `sql/025_security_audit_fixes.sql` (from the audit worktree) applied with the CLI; `sql/tests/021_security_audit_fixes.sql` PASS; tests 001-021 re-run PASS right after. The API/web side of the audit (member functions, `_headers`, CSP) is still on that branch and NOT deployed; the old API keeps working against the new database. Not done: real-login and invite-path checks.
- `sql/seed/004_cosmetics_factory_demo.sql`: invented cosmetics factory "Demo Cosmetics Factory (sample data)" (45 items: 21 raw materials, 12 packaging, 12 finished goods; 12 suppliers and 10 customers all marked "(sample)"; storage conditions Ambient / Cold room; ~300 sales orders over 12 months with approvals, issues, invoices and payments; monthly purchase orders with batches, supplier invoices and payments; monthly expenses; today: near-expiry, expired and quarantined lots, 4 open requests, 3 items under reorder level). Written by direct inserts with back-dated times, so history rows have NO individual audit entries (one summary row). No WhatsApp delivery is faked (all approvals channel `app`). Manufacturing does not exist, so raw/packaging are issued to production in monthly lump sums: profit is approximate. First load was too small (revenue 2.7M vs expenses 7.3M EGP a year), so volumes were scaled 6x; the first org was renamed `demo-cosmetics-v1-superseded`, soft-deleted with memberships disabled (cannot be deleted: append-only audit).
- `sql/027_owner_insights.sql`: `insights_home()` (owner/admin only): 12-month revenue, cost of goods, expenses, net; owed to me and overdue; I owe; stock value; items low; expiry buckets; decisions waiting; best sellers; supplier dependence. Test `023_owner_insights` is a known-answer test (net 1200 from revenue 2500, cost 1000, expenses 300) and PASSES. API `GET /v1/finance/insights`; web `OwnerHome.tsx` shown above the app tiles for people with `finance.reports.view`.
- Phone binding: `/v1/messaging/identities` routes and the Messaging > Connect WhatsApp page over `sql/008`. Not testable end to end until WhatsApp is set up.

**Incident (my bug).** The seed's direct inserts fired the `inv_requests_notify` trigger for ~600 historical requests: 1,337 "needs your approval" messages queued in the outbox, 46 sent / 27 in flight into the hidden v1 organization (invisible: org hidden, memberships disabled), and SQL tests 003 and 004 failed because their message was no longer within the claim batch. Fix: all pending messages in the two demo organizations were set to `cancelled` (status change only; 6 legitimate ones for still-open requests kept); the seed now disables that trigger while loading and re-enables it before the 4 open requests. Nothing was deleted.

**Database / System Result.** After the fix all 22 SQL tests in the main tree pass (001-023 incl. 023 owner insights); audit test 021 passed earlier the same day. Seed re-run on the existing organization does nothing (verified).

**Safety Status.** Nothing deployed. Not exercised in a browser or against the live API: Owner home, Finance, Batches, Customer invoices, Connect WhatsApp. The demo numbers (11 of 12 months profitable, November a loss, about 6% net) come from the seed's own rules, not real data.
## 2026-10-30 — Batches, expiry and storage conditions: migration 026, test 022, API, page; .env from the linked project

**Objective.** Slice B of `OWNER_INSIGHTS_PLAN.md` (expiry triggers need batches with expiry dates; boss asked for storage options). Also: Ben asked to pull `.env` values from the cloud.

**Actions Completed.**
- `.env` (git-ignored): added the PUBLIC `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` from the linked project plus `APP_ENV` and `ALLOWED_ORIGINS` (local). The secret key was NOT pulled; Ben adds `SUPABASE_SECRET_KEY` himself if needed locally.
- `sql/026_batches_expiry_storage.sql` (26, because 025 belongs to the security-audit branch): `inv_storage_conditions` (organization data: name and temperature range), warehouse and item storage condition, `inv_items.tracks_batches`, `inv_batches`, `inv_batch_balances`, append-only `inv_batch_moves`. A trigger on the stock ledger mirrors every move of a tracked item into batches: receipts go to the named batch (else UNBATCHED), issues and negative adjustments are taken first-expiry-first-out from available, non-expired batches (UNBATCHED last) and the whole issue is refused with `BATCH_STOCK_SHORT` if they do not cover it. Functions: `inv_create_storage_condition`, `inv_set_warehouse_storage`, `inv_set_item_batching` (backfills existing stock into UNBATCHED; off refused while batch stock exists), `inv_receive_batch` (storage mismatch, expired and same-batch-different-expiry refused), `inv_set_batch_status` (quarantine / release), `inv_expiry_report(days)`. Untracked items behave exactly as before.
- Bug found by the test and fixed before it counted: a negative balance update was written as an insert-then-conflict, which trips the check constraint first.
- API (`inventory/routes.ts`): storage conditions, warehouse storage, item batching, batches list/receive/status, expiry report; items now return `tracksBatches` and `storageConditionId`. Permissions `inventory.batches.read/receive/manage` (members get receive). Web: Inventory > Batches and expiry (real app only): 90-day expiry list with 30/60/90 colouring, receive a batch, quarantine / release, storage conditions, per-item tracking switch.

**Database / System Result.** 026 applied via CLI. Test `022_batches_expiry_storage` ALL TESTS PASSED (rolled back): backfill, storage mismatch / expired / untracked / changed-expiry refused, FEFO order (SOON before LATE, UNBATCHED last), quarantine blocks and leaves no ledger row behind, expired stock not issued, expiry report windows, untracked item unaffected, ledger total equals batch total, tracking-off refused with stock, no direct writes, append-only moves, isolation, audit chain. All SQL tests 001-022 pass; typecheck clean; `npm test` 4 + 30; web build passed.

**Safety Status.** NOT deployed; screens and routes not exercised live or in a browser. Known limits: approver cannot pick the batch (FEFO is automatic); no transfers between warehouses exist yet; request availability checks still use the item total, so an issue can be refused at the last step if the remaining stock is quarantined or expired; no temperature sensor logs. Expiry NOTIFICATIONS need the trigger slice (T). Audit-branch note: its `sql/025` rewrites decision/adjustment functions; the batch mirror is a ledger trigger so it should still apply (re-run test 022 after 025).
## 2026-10-30 — Security audit hand-off picked up: report written, local env added

**Objective.** Opus handed over the security-audit branch (`worktree-security-audit-fixes`). Ben said yes to writing the missing report and to adding the local env settings.

**Actions Completed.** Wrote `documentation/reviews/2026-10-30-security-audit.md` (reconstructed from the hand-off note and the `sql/025` header; says so; severities not independently verified). There was NO `.env` anywhere in the repo, so I created a git-ignored root `.env` containing only `APP_ENV=development` and `ALLOWED_ORIGINS=http://localhost:5173` (no secrets) and documented both keys in `.env.example`. Compared `sql/025` with my 023/024: no function or table clash (025 rewrites decision/adjustment/member functions; the cost snapshot in 023 is a trigger so it still applies).

**Database / System Result.** None. `sql/025` and `sql/tests/021` are NOT run; waiting for Ben to commit the branch and say "run 025".

**Safety Status.** The local `.env` has no Supabase values, so local sign-in still needs `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` added by Ben. Nothing deployed.
## 2026-10-30 — Security audit fixes (branch worktree-security-audit-fixes), synced with main

**Objective.** Fix the findings of the 2026-10-30 security audit ([report](../reviews/2026-10-30-security-audit.md)), then bring the branch up to date with main (now `b8aabec`).

**Actions Completed.**
- Synced: audit changes stashed, branch fast-forwarded to main `68c6c31`, changes reapplied; conflicts only in `sql/README.md` and `sql/tests/README.md` (kept main's text plus the 025 / 021 rows). Then fast-forwarded to `b8aabec` (no conflicts). The audit also covered main's new finance module (`sql/024`, `modules/finance/routes.ts`, `Finance.tsx`): no findings.
- Found: `68c6c31` and `b8aabec` committed this worktree folder into main as a gitlink (`.claude/worktrees/security-audit-fixes`). `.gitignore` now ignores `.claude/worktrees/`; the gitlink still has to be untracked on main (`git rm --cached .claude/worktrees/security-audit-fixes`).
- Review report written: `documentation/reviews/2026-10-30-security-audit.md` (findings and what was done about each).
- `sql/025_security_audit_fixes.sql` + `sql/tests/021_security_audit_fixes.sql`: M-1 member list / invite / role / disable / enable as database functions run with the caller's login, rules and audit in the same transaction (API no longer writes these rows with the secret key; `apps/api/src/lib/audit.ts` and `modules/core/members.ts` removed); M-2 an existing account gets a `core_invitations` row it must accept (`OrgPicker.tsx` shows and accepts invitations; `UsersSettings.tsx` lists pending ones); L-2 decision channel other than `app` only when vouched by the webhook function; L-3 a WhatsApp number verified in several orgs works in all; L-4 `msg_claim_due_for_org` so "process now" delivers only the caller's org; L-5 a new sign-in link only for an account that belongs to no other org.
- API: `lib/authAdmin.ts` holds the only Auth admin calls (create invited account, recovery link); on-demand outbox pass is per org and skips the all-org audit check (`jobs/outbox.ts`); timing-safe compare of the WhatsApp verify token (`lib/whatsapp.ts`, `index.ts`); `wrangler.toml` now production values (`APP_ENV=production`, only `https://erp-live.pages.dev` allowed), local values documented in `.dev.vars.example`.
- Web: security headers in `public/_headers` (HSTS, frame denial, permissions policy, content security policy).

**Database / System Result.** None. `sql/025` and test 021 not run; nothing deployed.

**Safety Status.** `npm run typecheck` clean; `npm test` 31/31 (shared 4, api 27, including a new `safeEqual` test and a boundary test that only member routes use the Auth admin helpers); web build passes and the built page has no inline script (CSP-compatible). Not run: `sql/025`, `sql/tests/021`, real-login check, browser. Not done: I-2 (stale comment in `sql/001`; the file is write-protected for agents) and I-3 (Cloudflare rate-limiting rule; dashboard setting). Local API needs `APP_ENV=development` and `ALLOWED_ORIGINS=http://localhost:5173` in the root `.env` now that `wrangler.toml` holds production values. The CSP allows `https://*.supabase.co`; if Supabase moves to a custom domain, add it to `connect-src` in `apps/web/public/_headers`. Deploy order: run `sql/025` before deploying the Worker, or member pages fail until it is run.

## 2026-10-30 — Finance foundation: item cost (023), expenses and payments (024), Finance screens; Ben's answers recorded

**Objective.** Slice F of `OWNER_INSIGHTS_PLAN.md`: cost per item, expenses, payments, so profit and "who owes whom" can be computed. Ben answered `QUESTIONS_FOR_BEN.md` (average cost; manufacturing later; language is an organization-wide setting chosen at sign-up; teams are named groups; EGP changeable; profit without VAT; deny rules yes; no password rotation). Decisions are written into that file and the plan.

**Actions Completed.**
- `sql/023_item_cost.sql`: weighted average cost per item (`inv_items.avg_cost_minor`), append-only `inv_cost_log`, issue/adjust ledger moves remember the average at that moment (`inv_stock_moves.unit_cost_minor`), `pur_receive_order` now updates the average on every purchase receipt, `inv_set_item_cost` (owner/admin, audited) for opening stock and corrections, `inv_item_costs()` (owner/admin) with stock value. Cost columns are hidden from members and viewers with COLUMN grants on `inv_items` and `inv_stock_moves` (future columns on those tables must be granted explicitly).
- `sql/024_finance_expenses_payments.sql`: module `finance`; `fin_categories`, `fin_expenses`, `fin_payments` (RLS: owner/admin read only; no direct writes); functions `fin_create_category`, `fin_record_expense`, `fin_void_expense`, `fin_record_payment` (in = customer invoice; out = supplier invoice or expense; never above what is owed; void documents cannot be paid), `fin_void_payment`; all audited; `core_enable_all_modules` now includes finance.
- Shared: module `finance` with permissions `finance.reports.view` and `finance.entries.manage` (named so members do not get them by default). API: `apps/api/src/modules/finance/routes.ts`. Web: Finance app with Expenses and Payments pages (`apps/web/src/modules/finance/Finance.tsx`), real app only.
- `.claude/settings.json` deny rules (edits to applied migrations 001-024, node_modules, dist, env files, ADRs, research, reviews, .agents, lockfile; reads of .env files). `.claudeignore` extended to 024. Finance switched on for Test Organization (one module, audited).

**Database / System Result.** 023 and 024 applied with the CLI. Tests: `019_item_cost` (average 100 then 150 after a receipt of 10 at 200; issue remembers 150 and a later change does not rewrite it; stock value 2400; members cannot read cost columns or call cost functions; cost log append-only; isolation) and `020_finance_expenses_payments` (expense numbering, member refused and sees nothing, payments 1000 + 1500 fit an invoice of 2500 and 1 more is refused, void frees the amount, supplier invoice and expense payments, expense with a payment cannot be voided, bad combinations refused, isolation, audit chain) both ALL TESTS PASSED. SQL tests 001-020 all pass. Typecheck clean, `npm test` 4 + 30 passed, web build passed.

**Safety Status.** NOT deployed; the Finance API and screens are not live (database is). Not tried in a browser or against the live API. Customer-facing totals use lines rounded per line. Not built yet: balances (owed to me / I owe) as database functions, profit, the owner home page, batches and expiry, triggers, forecast, demo data, organization-wide language setting, manufacturing.
## 2026-10-30 — Owner insights plan written; .claudeignore added

**Objective.** Ben relayed the boss's notes: the owner must see at a glance whether the company is making or losing money; triggers and notification settings; forecast from the org's own history; expiry and storage conditions; demo data for an Egyptian cosmetics factory. "Do not take it lightly."

**Actions Completed.** Wrote `documentation/plans/OWNER_INSIGHTS_PLAN.md` (goal, boss notes mapped, gaps found in the current system, finance formula, owner home page rules, trigger rules and notification settings, forecast method, batches/expiry/storage, manufacturing question, demo data design, data model, permissions, build order, tests, risks, 7 open questions). Added it to `checklist.md`. Added `.claudeignore` at the repo root (build output, secrets/local state, applied migrations 001-022, decided ADRs, research, reviews, other agents' scratch).

**Database / System Result.** None. No code or migration written for this plan; waiting for approval per `agents.md`.

**Safety Status.** Nothing deployed. Key gaps recorded: no item cost (so no profit), no payments, no expenses, no batches/expiry, no rules engine, no manufacturing. `.claudeignore` is a convention file; Claude Code's hard guarantee is permission deny rules in `.claude/settings.json`, not yet set.
## 2026-10-30 — UI components started; coss licence finding; theme tokens replaced

**Objective.** Start porting screens to a component layer in the coss style.

**Finding (licence).** The coss repo (`cosscom/coss`, cloned to `Desktop\coss`, outside this repo) is AGPL-3.0-only; only `sdk`, `mcp`, `cli`, `kloq`, the generated SDKs and the framework drivers are MIT. The component source in `packages/ui` is therefore AGPL. This product is to be sold, so NO coss component code is copied. My earlier `apps/web/src/theme.css` had taken token values from coss's `packages/ui/src/styles/theme.css`; I replaced them with the public shadcn/ui neutral theme (MIT) values. Do not copy from `Desktop\coss` into this repo; if exact coss components are wanted, get written permission or a commercial licence from its authors first.

**Actions Completed.** Added MIT dependencies `@base-ui/react`, `class-variance-authority`, `clsx`, `tailwind-merge` (Base UI is installed but not used yet). New own-written `apps/web/src/lib/cn.ts`, `components/ui/button.tsx`, `components/ui/badge.tsx`. `Pill` (status chips in Purchasing, Sales and Supplier/Customer invoices) now renders the new Badge; Customer invoices uses the new Button. All other screens still use the old class-based CSS.

**Database / System Result.** None. Typecheck clean, `npm test` 4 + 30 passed, web build passed, Tailwind utilities (rounded-lg, bg-primary, bg-success/10, dark) confirmed in the built CSS. Not looked at in a browser.

**Safety Status.** Not deployed. Remaining port (tables, forms, dialogs, tabs, Base UI parts) is not done.
## 2026-10-30 — Customer invoices (Sales): migration 022, test 018, API, screen

**Objective.** Bill delivered sales orders and show ordered / delivered / invoiced per line with a mismatch flag (`CUSTOMER_INVOICES_PLAN.md`).

**Actions Completed.** `sql/022_customer_invoices.sql`: `sal_invoices`, `sal_invoice_lines` (RLS select-only), `sal_create_invoice` (owner/admin; order must be delivered; invoiced qty never above ordered qty; price copied from the order line; numbers INV-0001...), `sal_void_invoice` (never edit or delete; void frees the quantity); audited. Shared: permissions `sales.invoices.read` and `.manage`, `billingFor` in `packages/shared/src/billing.ts`. API (`apps/api/src/modules/sales/routes.ts`): `GET /v1/sales/invoices`, `GET /v1/sales/orders/:id/billing`, `POST /v1/sales/orders/:id/invoices`, `POST /v1/sales/invoices/:id/void`; order lines now carry their id. Web: Sales > Customer invoices (`CustomerInvoices.tsx`). The plan's two questions were assumed (price from the order line, no PDF); Ben said he answered but the plan file shows no answers.

**Database / System Result.** 022 applied via CLI. Test 018 ALL TESTS PASSED (rolled back): undelivered refused, member refused, price from order line, partial then final invoicing, over-invoicing refused with no stray invoice, void frees quantity, no direct writes, isolation, audit chain. Unit test `apps/api/test/billing.test.ts` (4 cases). Typecheck clean; `npm test` 4 + 30 passed; web build passed; SQL tests 001-018 all pass.

**Safety Status.** Not deployed, so the new routes and screen are not live (the database part is). The screen and API routes were not exercised against the live API or in a browser. The sample-data demo build has no invoices page. Not done: porting screens to real coss components (only the coss tokens and light/dark are in); credit notes, tax, payments, PDF.
## 2026-10-30 — Apps on by default for new organizations: sql/021, test 017

**Objective.** Make "all apps on" repeatable for any organization, not just Test Organization.

**Actions Completed.** `sql/021_enable_all_modules.sql`: `core_enable_all_modules(org)` (service role only) switches on inventory, tasks, messaging, purchasing and sales, audited, repeat is a no-op. Not a trigger (the SQL tests add their own module rows after `bootstrap_organization`). Whatever creates an organization (onboarding, seed script) must call it; no API route creates organizations today. `sql/tests/017_enable_all_modules.sql` added; README rows added.

**Database / System Result.** Applied with the CLI (signed-in users cannot call it). Test 017 ALL TESTS PASSED (rolled back); tests 001-017 all pass.

**Safety Status.** Additive function, no data changed. Not deployed. The module list in the function must be extended when a new app ships.
## 2026-10-30 — All apps on for Test Organization; coss look on Tailwind v4; light/dark toggle

**Objective.** Ben asked to turn apps on by default, make the UI look less improvised using coss ui, and add a light/dark toggle.

**Actions Completed.**
- Cloned `cosscom/coss` to `C:\Users\ben.arthur\Desktop\coss` (outside this repo, reference only; its `packages/ui/src/styles/theme.css` supplied the tokens).
- Added `tailwindcss` and `@tailwindcss/vite` to `apps/web`. `apps/web/src/theme.css` holds the coss colour tokens (light and `.dark`), 0.625rem radius, and loads Tailwind's theme and utilities WITHOUT its reset, so existing screens are not broken. `apps/web/src/styles.css` old colour names now map onto these tokens (the warm paper/green/amber look, dark bar and hazard stripe are gone; light topbar with a hairline border; neutral primary).
- `apps/web/src/lib/theme.tsx`: light, dark or follow the system, remembered in the browser, `dark` class on `<html>`; sun/moon button in the top bar (Shell, so the sample-data build has it too). Two Arabic strings added (machine draft).
- Data: switched on inventory, tasks, messaging, purchasing and sales for Test Organization (CLI, additive, one audit entry per module that was off). Demo and concurrency organizations untouched.

**Database / System Result.** Test Organization modules now: inventory, messaging, purchasing, sales, tasks; audit chain verifies (0 broken). Typecheck clean, `npm test` 4 + 26 passed, web build passed.

**Safety Status.** NOT deployed. Not looked at in a browser by me, so how it looks is not verified. A default-on rule for NEW organizations is not built: SQL tests insert their own module rows after `bootstrap_organization`, so a trigger would break them; needs a decision. Existing screens still use the old class-based CSS, not coss components; porting screens to coss components (Base UI) is the next step.
## 2026-10-30 — Sales gap closed: migration 020 (retry after rejection, no cancel after delivery); Customer Invoices plan

**Objective.** SALES_PLAN said a rejected or cancelled request lets the order retry and an issued one means delivered. `sql/019` allowed neither retry nor protected delivered orders.

**Actions Completed.** `sql/020_sales_retry.sql` replaces `sal_request_stock` (allowed again when the linked request is rejected or cancelled; blocked while live or issued; audit says "retry after ...") and `sal_cancel_order` (refuses a delivered order; only cancels a still-live request). `apps/api/src/modules/sales/routes.ts` shows such an order as `open` again. `sql/tests/016_sales_retry.sql` added. `documentation/plans/CUSTOMER_INVOICES_PLAN.md` proposed (not built). Deleted `codex last turn.md` at Ben's request.

**Database / System Result.** 020 applied to the linked project with the CLI. Test 016 ALL TESTS PASSED (rolled back). Typecheck clean; `npm test` 4 + 26 passed; SQL tests 001-016 all passed.

**Safety Status.** Additive function replacement, no data changed. The API tweak in `routes.ts` is NOT deployed (the Worker `6ed077a4-c091-4ae4-b243-b287cdb0c54d` was deployed before it). Sales stays switched off for Test Organization.
## 2026-10-30 — Manual deploy of Worker and Pages (sales, names, language switch)

**Objective.** Get the latest code live while CI run `41099967978` sat queued.

**Actions Completed.** Typecheck clean, `npm test` (4 shared + 26 API) passed, web build passed. Deployed with wrangler from this machine (same commands and variables as `.github/workflows/ci-deploy.yml`): Worker `erp-api` and Pages `erp-live`.

**Database / System Result.** Worker version `6ed077a4-c091-4ae4-b243-b287cdb0c54d` (previous version: see Cloudflare dashboard, versions list of `erp-api`; the one before the sales code was deployed by CI run `41096417103`). Pages deployment `c06cc1d4` (https://c06cc1d4.erp-live.pages.dev, promoted to https://erp-live.pages.dev). Live check as grant (member): `/v1/core/people` 200, `/v1/purchasing/orders` 200, `/v1/sales/orders` 403 because the Sales module is not switched on for Test Organization (enabled modules there: inventory, messaging, purchasing, tasks). Not opened in a browser.

**Safety Status.** No database change. The queued CI run may later deploy the same code over this; harmless. Sales gap found: SALES_PLAN says an order becomes delivered once its request is issued and can retry after rejection, but `sql/019` only has statuses open, stock_requested, cancelled. Not built yet.
## 2026-10-30 — Sales orders: migration 019 applied (after a syntax fix)

**Objective.** Apply the staged `sql/019_sales_orders.sql` and prove it with test 015.

**Actions Completed.** The first run failed: `sal_create_order` closed an `if` with `end;` instead of `end if;` (Postgres syntax error, nothing was created). Fixed that one token in `sql/019_sales_orders.sql` and re-ran it through the Supabase CLI.

**Database / System Result.** Applied to the linked project: `sal_customers`, `sal_orders`, `sal_order_lines` exist with RLS. `sql/tests/015_sales_orders.sql` reached ALL TESTS PASSED (everything rolled back). Tests 001-014 re-run at the same time, all passed. Note: the Sales code was already pushed (commit b512fdf) and its CI deploy started before this migration existed, so Sales screens would have errored until now.

**Safety Status.** Additive only; no data changed or deleted. The one-token fix to 019 is an uncommitted working-tree change that Ben must commit; the migration file in git still has the bug until then.
## 2026-10-30 — Purchasing & Receiving module: migration 017

**Objective.** Turn the sample purchasing screen into the first real purchasing workflow: suppliers, purchase orders and controlled receipt of goods into warehouse stock.

**Actions Completed.** Added the approved [Purchasing plan](../plans/PURCHASING_PLAN.md), shared module permissions, user-scoped API routes, and registered Purchasing in the real web application. `sql/017_purchasing_core.sql` adds organization-isolated suppliers, orders and lines; all signed-in writes remain closed except audited database functions. `pur_receive_order` locks an ordered purchase order, posts each line with the inventory receipt helper, marks the order received, and appends the purchasing audit event in the same transaction. Added `sql/tests/013_purchasing_receiving.sql` and enabled Purchasing for Test Organization with the audited `core_set_module` function.

**Database / System Result.** Migration 017 was applied to the linked Supabase project. Its verification returned all three purchasing tables with RLS; the direct-write privilege query returned no rows. Test 013 reached its deliberate `ALL TESTS PASSED (everything rolled back)` result, so its setup rows were not retained. Test Organization now has the `purchasing` module enabled; enabling it adds the normal audited module-change event only.

**Safety Status.** The schema change is additive: no existing table or business record was deleted or modified. The proof checks direct writes are refused, receipts happen once, stock changes once, the audit chain verifies, and another organization cannot read or cancel the order. Root typecheck and tests passed; the web production build also passed. No commit, push, Worker deployment or Pages deployment was made.

## 2026-10-30 — Supplier invoices against received purchase orders

**Objective.** Add the next purchasing app so the test organization can record supplier bills and compare billed quantities and value with what was received.

**Actions Completed.** Added `SUPPLIER_INVOICES_PLAN.md`, migration `sql/018_supplier_invoices.sql`, API routes for invoice recording and billing summaries, and `Purchasing → Supplier invoices`. The first slice supports partial bills, stores invoice number/date, derives prices/currency from the received order, prevents duplicate supplier invoice numbers, and refuses cumulative billed quantities above received quantities. Added rollback-safe `sql/tests/014_supplier_invoices.sql`.

**Database / System Result.** Migration 018 applied to the linked Supabase test project; two invoice tables have RLS. Test 014 reached the intentional `ALL TESTS PASSED (everything rolled back)` marker, verifying partial then final bill, over-billing and duplicate refusal, audit-chain integrity, and cross-organization isolation. No test data remains.

**Safety Status.** Root typecheck passed, shared/API tests passed (4 + 26), web production build passed, and `git diff --check` passed. No commit, push or Cloudflare deployment occurred. Tax, payments, credit notes and accounting export are outside this slice.

## 2026-10-30 — Added all Auth users to Test Organization

**Objective.** During testing, make every existing Supabase Auth account available in the single Test Organization.

**Actions Completed.** Read the live Auth users and memberships, preserved the existing `ben@prime-ad.com` owner and `ben.arthur.wiz@gmail.com` member, and added the other six Auth accounts to Test Organization as regular members. Added matching `member.added` audit entries in the same transaction. No roles in the other organizations were changed.

**Database / System Result.** Test Organization now has 8 active memberships: 1 owner and 7 members. The added accounts are the three demo users and three concurrency-test users.

**Safety Status.** This was an explicitly authorized additive data operation against the named Test Organization. No users were deleted, disabled or moved from another organization. The app should be refreshed before checking Settings → Users.

## 2026-10-30 — Deploy stock adjustments app via GitHub Actions

**Objective.** Publish the Inventory stock-adjustment app after the automatic deployment workflow was enabled.

**Actions Completed.** GitHub Actions run `41084167662` passed the typecheck, shared/API tests and web build, then deployed both the `erp-api` Worker and `erp-live` Pages site from `main`.

**Database / System Result.** None; the existing stock-adjustment migration was reused and no database mutation was run by the deployment.

**Safety Status.** CI and both Cloudflare deployment jobs completed successfully. The Node.js 20 messages are third-party action deprecation warnings, not deployment errors. Manual browser refresh and click-through remain needed.

## 2026-10-30 — Inventory stock adjustments and cycle counts app

**Objective.** Add the next warehouse workflow after approval policies: physical counts that become ledger adjustments only after manager approval.

**Actions Completed.** Added `Inventory → Stock adjustments`. Staff can select an item and warehouse, enter a counted quantity and reason, submit a count, and cancel their pending count. Owners/admins can approve or reject it. The API uses `inv_submit_adjustment`, `inv_decide_adjustment` and `inv_cancel_adjustment`; the database remains responsible for reserved-stock checks, stale-count refusal, approval enforcement, ledger posting and audit. Added adjustment permissions and demo-mode behavior.

**Database / System Result.** None; `sql/012_stock_adjustments.sql` was already applied and tested, so no migration or production data change was run.

**Safety Status.** Root typecheck passed; shared tests (4) and API tests (26) passed; web Vite production build passed; diff check passed. Browser testing and deployment remain pending Ben's commit/push.

## 2026-10-30 — Inventory approval policies app

**Objective.** Add the next small Inventory app after reorder levels, while keeping the existing database-enforced approval path.

**Actions Completed.** Added `Inventory → Approval policies`. Owners and admins can add or update quantity thresholds, choose all warehouses or one warehouse, choose 1–3 required approvals, and remove policies. Inventory users can view the rules. Added API routes backed by `inv_set_approval_policy` and `inv_remove_approval_policy`, the `inventory.approval_policies.manage` permission, and equivalent demo-mode behavior. The highest matching policy continues to be enforced by `inv_decide_request`.

**Database / System Result.** None; `sql/011_approval_policies.sql` was already applied and tested, so no migration or production data change was run.

**Safety Status.** Root typecheck passed; shared tests (4) and API tests (26) passed; web typecheck and production Vite build passed; diff check passed. Browser testing and deployment remain pending Ben's commit/push.

## 2026-10-30 — Inventory reorder levels app

**Objective.** Build a smaller useful Inventory feature while deferring real WhatsApp integration.

**Actions Completed.** Added the Reorder levels page to the real Inventory app. It shows available stock across warehouses, configured reorder levels, and low-stock status. Owners and admins can save or clear a non-negative reorder level. Added the API route `POST /v1/inventory/items/:id/reorder-level`, exposed the existing `reorder_level` field on item reads, added the `inventory.reorder.manage` permission, and added equivalent demo-mode behavior. The database function `inv_set_reorder_level` remains the mutation and audit boundary; no new migration was needed because `sql/013_reorder_levels.sql` is already live and tested.

**Database / System Result.** None; no database migration or production data change was run in this turn.

**Safety Status.** Typecheck passed; API tests passed (26); shared tests passed (4); web production build passed when run as separate TypeScript and Vite steps. The normal Windows `npm run build -w apps/web` wrapper still fails on PowerShell's unsupported `&&`, while the GitHub Ubuntu workflow is unaffected. Browser testing and deployment remain pending Ben's commit/push.

## 2026-10-30 — GitHub Actions deployment automation prepared

**Objective.** Make the API Worker and real web app deploy automatically after a successful push to `main`.

**Actions Completed.** Added `.github/workflows/ci-deploy.yml`. Pull requests and pushes run dependency installation, typecheck, tests and the production web build. A successful push to `main` deploys `erp-api` with Wrangler and publishes `apps/web/dist` to the `erp-live` Cloudflare Pages project. Database migrations remain manual and are not part of the push deployment.

**Database / System Result.** None. No Supabase or Cloudflare production state was changed.

**Safety Status.** The workflow is not active yet because the GitHub repository currently has no secrets. Before the first push deployment, configure the `production` environment with `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `SUPABASE_URL`, and `SUPABASE_PUBLISHABLE_KEY`. The existing Worker secret `SUPABASE_SECRET_KEY` remains stored remotely in Cloudflare and is not copied to GitHub. The workflow file needs to be committed and pushed by Ben; no commit was created by Codex.

## 2026-10-30 — Live database verification resumed

**Objective.** Complete the three read-only Supabase checks left open after the SQL test suite.

**Actions Completed.** Using the linked Supabase project, ran `audit_verify` for every active organization, ran `msg_cleanup(90, true)` as a dry run, and ran `supabase db advisors --linked`.

**Database / System Result.** There are 3 active organizations; all 3 audit chains returned `first_bad_seq = null` and `reason = null`. The 90-day cleanup dry run reported 0 outbox, 0 notifications, and 0 tokens. Advisors returned the existing intentional warnings for authenticated callers of SECURITY DEFINER application functions, plus the existing Auth warning that leaked-password protection is disabled; no new database mutation was made.

**Safety Status.** All checks were read-only. No cleanup was executed, no rows changed, no deployment occurred, and no secrets were printed. The advisor warnings should remain until the application-function exposure policy and Auth setting are deliberately reviewed.

---

## 2026-10-30 (overnight 1/n) — S2 identity binding, S3 decision tokens, S4 task replies: sql/008, 009, 010 and tests 004, 005, 006

**Objective.** Overnight queue from Ben, in order. S2, S3 and S4 are the database side of the real WhatsApp approvals and task replies in `documentation/plans/FEATURE_SET_AND_TECH_STACK.md`. No message provider is involved yet: the webhook functions take a number and a text, so they are testable on a real database and will be called by the WhatsApp webhook (S1 adapter, next).

**Actions Completed.**
- `sql/008_identity_binding.sql`: `msg_identities`; `msg_identity_start/confirm/revoke`; codes are a 6-digit random value stored only as a hash, expire in 10 minutes, 5 tries, 5 starts per hour; outbox gets `secret_body` (no SELECT for signed-in users, wiped on sent, failed or expired) so a code or token is never readable in the outbox; audit rows mask numbers (last 3 digits). New message kinds `verification` and `alert`.
- `sql/009_decision_tokens.sql`: `msg_tokens` (hash only, one per request, approver and channel, expiring, single use, no access for signed-in users); a manager with a verified WhatsApp number gets a WhatsApp message with a token; `msg_decide_by_token` (service role) turns "APPROVE/YES/REJECT/NO <token>" into a call to `inv_decide_request` as the approver with channel `whatsapp`, so role check, self-approval refusal, state check and audit are the app's own. Tokens issued before a number was (re-)verified stop working. Refusals return a code and are audited (a refusal never raises, so its audit row is kept).
- `sql/010_task_replies.sql`: `msg_task_reply` (service role): "ACK/START/DONE [ref]" from the assignee's verified number calls `tsk_set_status` as that person; ambiguity (several open tasks) returns the list instead of guessing; assignees with a verified number get a WhatsApp message with their task reference.
- Tests (each rolls back): `004_identity_binding.sql` (code only through the outbox and hashed, unreadable to signed-in users and owners, wrong and expired codes, 5-try lockout, duplicate number refused, rebind replaces old, viewer and module-off refused, rate limit, direct writes refused, secret wiped after sending, masked audit); `005_decision_tokens.sql` (tokens only for verified managers, hashed, unreadable; wrong number, unknown number, free text, replay, expired, already decided in the app, rebound number, forged token for own request all refused and audited; valid reply approves through the same function and leaves the same records as the app except the channel; reject by reply releases the reservation); `006_task_replies.sql` (ack and complete by reply, same audit as the app, unknown number, wrong person, no open task, ambiguity, reference, closed to signed-in users).

**Database / System Result.** Project now holds `sql/001`-`010`. Test runs through the CLI: 004, 005 and 006 each failed once on a mistake in the test itself (a column my own privilege rules hide; a wrong expected reservation; a regex that matched hex digits) and then **ALL TESTS PASSED**; regression run of tests 001 to 006 after the migrations: all pass (see the line printed by that run in the final summary).

**Safety Status.** Nothing here sends a real message: a channel adapter is still needed (next item). Webhook functions are callable only by the service role. Rollback: re-running the earlier version of a function's file (`sql/007_tasks_and_outbox.sql` for `inv_requests_notify`-era behaviour is superseded by `009`; the 007 definitions of `msg_complete`, `msg_claim_due` and `tsk_tasks_notify` are restored by re-running `sql/007` then `sql/008` without the new parts); no table was dropped, so data is not at risk.

## 2026-10-30 (overnight 2/n): O10 concurrency check

**Objective:** prove the rules hold when several people act at the same time, through the real login path (SQL tests run in one transaction and cannot do this).

**Actions Completed:**
- `sql/seed/003_concurrency_org.sql`: throwaway organization "Concurrency Check (test)" (owner, admin, member; inventory, messaging, tasks). Three test users created with the CLI; passwords only in `.temp/concurrency-credentials.txt` (git-ignored). Not the demo organization.
- `scripts/concurrency-check.mjs`: signs in as the three users and races: six reservations of 4 against 10 units; owner and manager approving the same request; three people issuing the same approved request; two delivery job runs. Creates its own `CONC-` warehouse and item each run.

**Database / System Result:** run against the live project, ALL 12 CHECKS PASSED: exactly 2 of 6 reservations succeeded and 4 were refused INSUFFICIENT_AVAILABLE (reserved 8 of 10); exactly one of two approvals accepted and one approval record; exactly one of three issues accepted, one -4 ledger movement, on hand 6 and reserved 4; both job runs answered 200 and 6 claimed = 6 sent, no message tried twice. The check leaves `CONC-` test rows in the throwaway organization only; nothing was deleted.

**Safety Status:** no existing data changed, no destructive SQL, no secrets in the repo, nothing deployed, nothing committed.
## 2026-10-30 (overnight 3/n): X7 names for every member: sql/016, test 012

**Objective:** a requester saw "Someone" instead of names because the members list is admin-only.

**Actions Completed:** `sql/016_org_people.sql` adds `core_org_people()` (id and display name only, active members of the caller's own organization; no email, role or sign-in data). `GET /v1/core/people` in `apps/api/src/modules/core/routes.ts`; `usePeople` in `apps/web/src/lib/people.ts` now uses it (demo mode unchanged). `sql/tests/012_org_people.sql` added.

**Database / System Result:** applied to the live project with the CLI (authenticated can run it, anonymous cannot). Test 012 ALL TESTS PASSED (everything rolled back): member sees 2 active people by name, full name and email-prefix fallback, disabled member and other organization not listed, wrong organization refused (NOT_A_MEMBER), missing header refused (ORG_REQUIRED), anonymous refused. `npm run typecheck` clean; `npm test` 26 API tests + 4 shared tests passed. The new API route is NOT deployed yet, so the live app still shows the old behaviour until the Worker and Pages are deployed.

**Safety Status:** read-only function, no table changed, nothing deleted, nothing deployed, nothing committed.
## 2026-10-30 (overnight 4/n): X1 language framework; I5, I3, I6, O3, O9 records; full regression

**Objective:** finish the overnight queue and record what was done after "overnight 1/n".

**Actions Completed:**
- I5 `sql/011_approval_policies.sql` (N approvals above a quantity), I3 `sql/012_stock_adjustments.sql` (counted vs system, approval, stale count refused), I6 `sql/013_reorder_levels.sql` (reorder level, low-stock message in `msg_run_chasing`), O3 `sql/014_audit_check.sql` (`audit_check_all`, hourly, alerts owners; also called by the 5-minute job in `apps/api/src/jobs/outbox.ts`), O9 `sql/015_outbox_retention.sql` (`msg_cleanup`, dry run by default, NOT scheduled). Each applied with the CLI and tested with `sql/tests/007` to `011` (all passed when run). Test 004 and 005 had flawed hash assertions (a 6-digit run can occur inside a 64-hex hash); fixed to exact checks and repeated 5 times.
- X1: `apps/web/src/lib/i18n.tsx` (English/Arabic, English text is the key so a missing translation shows English, sets `lang` and `dir=rtl`, choice kept in the browser), language switch in the user menu, applied to the top bar, user menu and page-not-found. Coverage is 9 strings only. The Arabic is a machine draft and needs review by a native speaker. The rest of the app is English only. Right-to-left layout is not checked in a browser (styles.css has no hard-coded left/right rules, which is all I verified).
- `Messaging.tsx` shows low-stock and audit-check results of a delivery pass.

**Database / System Result (regression, 2026-10-30, live project via CLI):** SQL tests 001 to 012 all ALL TESTS PASSED. `scripts/real-login-check.mjs`: owner 15, manager 15, requester 17 checks passed. `scripts/concurrency-check.mjs`: 12 of 12 passed. `npm run typecheck` clean, `npm test` 26 API + 4 shared passed, `vite build` succeeded.

**Safety Status:** nothing deployed overnight (Worker and Pages are unchanged: Worker `9d7095fc-f77d-4c6e-b2cb-32b3a9f854b2`, previous `3d6ff8ce-fb30-412e-8970-0e1dd74b837b`; Pages erp-live `232a6013-eeed-4dac-bef9-9f7efc47d399`, previous `91bdab5d-54c9-4b61-a48e-579d829e5ccd`). Database changes are additive; no table, row or audit entry was dropped or deleted; `msg_cleanup` is not scheduled. No secrets in files; nothing committed.
## 2026-10-29 — Feature set and tech stack written; task detail screen with acknowledge and complete

**Objective.** Ben asked for "no fake shit": a real feature set and the tech stack needed, written down. Two pasted notes arrived at the same time: "Activating Stock Requests" and "the employee receives an in-app notification; clicking it takes them to the Task Details screen where they can acknowledge or complete the task."

**Actions Completed.**
- `documentation/plans/FEATURE_SET_AND_TECH_STACK.md`: what is real today with evidence; every feature with status, phase, how and dependencies (star feature S1-S10, inventory I1-I11, purchasing and sales, platform, reporting, compliance, security and operations O1-O10); current stack; needed stack per capability with labelled outside claims; the real path for the star feature step by step (Meta Cloud API free test number, up to 5 verified recipients, no customer messages, then business verification); decisions table with owners. Outside facts were checked by web search and are labelled; unconfirmed items say **Unverified** (Egyptian-Arabic speech accuracy, ETA signing details, Supabase email limits, Egypt WhatsApp rates, availability of WhatsApp calling for Egypt and the GCC). The `fake` channel is documented as a test seam only. No costs or dates.
- Intake loop (`neworder.md` section 6) for the pasted notes: **"Activating Stock Requests"** is ambiguous (module switch, a draft step, or re-opening); recorded as B12 with one question for Ben, nothing built. **Task details** (B11): `GET /v1/tasks/:id`; web route `/tasks/:id` with the task, status, who and when, **Acknowledge** (sets `in_progress`; labelled "Acknowledged" in lists), **Complete**, **Cancel task**, and its audit history; task notifications now open it (the bell and the Notifications page); the task list links to it and the "Start" button is now "Acknowledge". No database change: acknowledge reuses the existing `in_progress` transition and every button calls `tsk_set_status` with the person's rights (opening the page changes nothing). Rule check: a notification only navigates; it never changes a task by itself.
- Deployed: Worker version `9d7095fc`, web deployment `232a6013`; bundle scanned clean.

**Database / System Result.** None.

**Safety Status.** Typecheck clean; 17 tests pass. Live API check as grant: `GET /v1/tasks/:id` 200 for "Count aisle 4" (still open, untouched), the task notification's entity id equals the task id, a malformed id gives 404. The page itself has not been opened in a browser by me. "Acknowledge" is not a separate stored fact (no timestamp of when it was acknowledged beyond the audit entry); if the reminder logic should stop on acknowledgement, that is a design change to ask Ben about.

## 2026-10-29 — Slice 2 built end to end: job, routes, screens, demo seed, deploy; demo path verified over the live API

**Objective.** Finish slice 2 for the demo path in `neworder.md` task 8: manager gets a notification for the pending request, staff gets a task, a reminder fires if nobody answers.

**Actions Completed.**
- API: channel adapter interface with in-app and fake adapters (`lib/channels/index.ts`; WhatsApp, voice and email fail visibly as "not configured"); the delivery and chasing job (`jobs/outbox.ts`, admin client, only calls the service-role functions); routes `tasks` (`GET/POST /v1/tasks`, `POST /v1/tasks/:id/status`) and `messaging` (`GET /notifications`, `POST /notifications/read`, `GET /outbox`, `POST /process`); Cloudflare cron trigger `*/5 * * * *` plus the Worker `scheduled` handler; boundary test allow-list extended by exactly the job and the adapter file. New modules `tasks` and `messaging` with permission keys in `packages/shared/src/modules.ts` (`messaging.outbox.manage`, not `.read`, so members do not receive it).
- Web: notification bell in the top bar (unread count, latest messages, mark read, opens the request or task), Tasks page (my/all, new task, start/done/cancel), Messages app (notifications; message outbox with "Run delivery and reminders now"). Real API only; the sample-data demo is unchanged.
- Demo data: `sql/seed/002_demo_slice2.sql` (run via CLI): messaging and tasks on for the demo organization, chasing times 1 minute (reminder) and 3 minutes (escalation), joseph assigns grant the task "Count aisle 4" due in 3 minutes, grant submits a request for 20 gloves (OUT-0003). 3 messages queued.
- Deploys: Worker `erp-api` version `3d6ff8ce` (cron schedule confirmed in the deploy output; secret still set); web `erp-live` deployment `91bdab5d`, bundle scanned clean (no passwords, no secret keys) and confirmed to contain the new screens.

**Database / System Result.** Seed 002 only (rows in `tsk_tasks`, `msg_outbox`, `org_modules`, organization settings, plus the new request and audit rows). Live API run with real logins for chris, joseph and grant: grant gets 403 on running the job, reading the outbox and creating a task; chris runs delivery: 2 reminders and 1 escalation queued (for the older waiting request OUT-0002), 6 messages claimed, 6 sent, 0 failed; joseph has 2 unread ("OUT-0003 needs your approval", "Reminder: OUT-0002 is still waiting for approval"); chris has 3 (adds "Escalation: OUT-0002 has had no decision"); grant has 1 ("New task: Count aisle 4"); the outbox shows all 6 as sent; an immediate second run queued and sent nothing; mark-all-read changed 2 rows.

**Safety Status.** Typecheck clean; 17 tests pass; SQL tests 001, 002, 003 pass (CLI). The screens have **not** been opened in a browser by me. The cron trigger is deployed but its first scheduled run has not been observed. Not done: slice 3 (WhatsApp adapter, identity binding, decision tokens), slice 4 (voice), a concurrency test for two job runs at once, outbox retention. The demo's first delivery pass already happened during my test, so Ben will see reminders for OUT-0003 and the overdue task only after the reminder and due times pass (1 and 3 minutes after the seed) and a pass runs (cron or the "Run now" button).

## 2026-10-29 — Slice 2 database layer: plan, sql/007 applied, sql/tests/003 passes

**Objective.** Start slice 2 of `neworder.md` (tasks and the notification outbox with a fake channel adapter) database-first, and review it against ADR-0003 before building screens.

**Actions Completed.**
- Plan: `documentation/plans/TASKS_AND_OUTBOX_PLAN.md` (modules `tasks` and `messaging`, tables `tsk_`/`msg_`, behaviour, permissions, tests, rollout).
- Migration `sql/007_tasks_and_outbox.sql` applied via CLI (twice more after edits; rerun-safe). Tables `tsk_tasks`, `msg_outbox`, `msg_notifications` (RLS on, select-only for signed-in users). Functions: `tsk_create_task`, `tsk_set_status`, `msg_mark_read` (signed-in users, role and module checked, audit in the same transaction); `msg_claim_due`, `msg_complete`, `msg_deliver_in_app`, `msg_run_chasing` (service role only, for the scheduled job); internal `mod__guard`, `msg__managers`, `msg__enqueue`; triggers that write outbox rows in the same transaction as the event (`inv_requests_notify`, `tsk_tasks_notify`) and transition guards. Verification: 3 tables RLS on; no non-SELECT privilege for anon/authenticated; signed-in users can execute exactly `tsk_create_task`, `tsk_set_status`, `msg_mark_read` of these.
- **Review of 007 against ADR-0003.** Conforms: changes only through security-definer functions with pinned `search_path`, called with the user's identity; organization from the validated header; direct writes revoked; audit written in the same transaction as the change; the admin client is needed only by the scheduled job (service-role functions), not by request routes. Gaps found and fixed: (1) delivery outcomes were not audited, so sent, failed and expired messages are now written to the append-only, hash-chained audit log (`messaging.message.sent/failed/expired`, metadata: channel, kind, recipient, attempts); (2) a task could be "changed" to the status it already had, which rewrote the completion time: now `INVALID_STATE`. Accepted: outbox rows are operational state and mutable by the service role (retries need that); the audit entries are the permanent record of outcomes. Not covered by this slice: retention and cleanup of old outbox rows.
- `sql/tests/003_tasks_and_outbox.sql`: covers outbox row in the same transaction as its event (S1, S2), idempotent enqueue and idempotent delivery (S1c-d, S3), retry with backoff and giving up (S4), expiry (S5), stuck-message recovery (S6), reminders and escalation fire once and only when due, and stop after a decision or completion (S7-S9), task rules (S9), notifications and outbox visibility (S10-S11), service functions and direct writes closed to signed-in users (S12), channel cannot change stock or approve (S14: requests stay submitted, no approvals, ledger and balances unchanged, messaging functions contain no inventory writes), organization isolation (S11, S2), audit chain clean (S13).

**Database / System Result.** Project `plhuuhcpvlytozyedamt` now holds `sql/001`-`007`. Test runs through the CLI, all rolled back: `003` first run **ALL TESTS PASSED** (before the audit additions); after the audit-of-outcomes edit and re-applying 007: `003`, `002` and `001` **all ALL TESTS PASSED**.

**Safety Status.** Not yet built: API routes, the scheduled job (cron), screens, demo seed for this slice, deploy. The demo organization does not have the `tasks` and `messaging` modules enabled yet, so nothing is queued there.

## 2026-10-29 — Worker secret set; audit log ordering fix; Worker redeployed

**Objective.** Close the open item from task 1 (Settings → Users error, "Someone" names) and check it works.

**Actions Completed.** Ben ran `npx wrangler secret put SUPABASE_SECRET_KEY --name erp-api` himself (pasted at the prompt; I did not see the value). `wrangler secret list --name erp-api` now shows the name `SUPABASE_SECRET_KEY` (type `secret_text`), the only secret. Through the deployed Worker as chris (owner): `GET /v1/core/members` returns 200 with all three users and their roles (so Settings → Users and names on request pages work); `GET /v1/core/audit` returns 200. The check also showed the audit log shuffling entries that share one timestamp (one database function writes several rows in one transaction): `apps/api/src/modules/core/routes.ts` now orders by `id` (insertion order) instead of `occurred_at`. Worker redeployed (version `0ec3eb58`), secret confirmed still set after the redeploy.

**Database / System Result.** None.

**Safety Status.** Typecheck clean; 17 tests pass. The Settings → Users page and the audit screen were checked at API level only, not in a browser. B1 remains open until Ben's browser click-through.

## 2026-10-29 — neworder.md tasks 1-7: branding, demo banner, hygiene, tests re-run, redeploy

**Objective.** Work through `neworder.md` ("Next tasks"), tasks 1 to 7. Task 8 (slice 2) not started.

**Actions Completed.**
- Task 1 (verify deploy): the Worker holds the Supabase URL, publishable key and allowed origins (checked through behaviour: sign-in token accepted, CORS correct). **`SUPABASE_SECRET_KEY` is not set**: `wrangler secret list --name erp-api` returns `[]`. Ben's first attempt failed because he ran `wrangler secret put` from the repo root (no Worker name there); the command needs `cd apps\api` or `--name erp-api`. So the "Supabase isn't configured on this server" error on Settings → Users is **still present**, and user names fall back to "Someone" on request pages because the members list also needs the admin client. Sign-in in a real browser as the three users has **not** been done by me (no browser testing); the same sign-in was proven over the API.
- Task 2 (GGO branding): no "GGO" in any code, UI string, style, seed or script. The header showed "GGO" because the old organization was literally named GGO in the database: renamed it to "Test Organization" (slug `test-organization`) through SQL with an `organization.updated` audit row (written with `audit_append_admin`), chain still clean. Doc mentions neutralised in `TECHNICAL_PLAN.md` and `WORKLOG.md`. `migration.md` and `neworder.md` are Ben's own files and still mention GGO as history. The Supabase project's dashboard name is "ggoerp" (not user-facing; rename in the dashboard if wanted).
- Task 3 (banner): new `components/EnvBanner.tsx`, "Demo environment: sample data only. Changes are saved to a test database; do not enter real customer data." on the live build (flag `DEMO_ENVIRONMENT=true` at build time via `vite.config.ts`); the sample-data build's own bar now starts with "Demo environment: sample data only. Nothing is saved; reload resets it." Both redeployed (erp-live deployment `2cf38fa4`, erp-demo deployment `55f75635`); both bundles confirmed to contain the text.
- Task 4 (hygiene): `.temp/demo-credentials.txt`, `.env`, `.env.local`, `apps/api/.dev.vars`, `test.ps1`, `supabase/.temp/linked-project.json` are git-ignored; added `dist-*/` to `.gitignore`. Scanned all 124 non-ignored files, both web bundles, the worklog and update.md for the three demo passwords, `sb_secret_` keys and JWTs: none found. Worker secrets by name: none set yet (plain variables: `APP_ENV`, `ALLOWED_ORIGINS`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`). Recommendations: rotate the three demo passwords after the demo; set Supabase Authentication → URL Configuration → Site URL to `https://erp-live.pages.dev` and add it to the redirect URLs so invite and reset links return to the app; the Supabase secret key will become visible in your shell history if typed instead of pasted at the prompt (paste at the prompt).
- Task 5 (tests): `sql/tests/` already covers every listed item. `002_inventory_approval.sql`: direct ledger insert refused (S6b signed-in user, S6c privileged role), issue without approval refused (S6a, S10c), self-approval refused (S5b function, S7a table constraint), reservation (S3, S4, S10, S11), audit entry per step (S1c, S15a-e), hash chain verifies (S15f, S15g), other-organization isolation (S12a-f). `001_core_isolation_and_audit.sql` covers core isolation and the chain. Both re-run via CLI after the rename: **ALL TESTS PASSED**, nothing left behind (2 organizations, 5 users, 2 requests, audit rows unchanged apart from the rename entry).
- Task 6 (commit grouping) and task 7 (status block and backlog in `neworder.md`; the brief names it `CLAUDE_CODE_LIVING_BRIEF.md`, the actual file is `neworder.md`) done; see `update.md`.

**Database / System Result.** One organization renamed (name and slug) with an audit row. No migration run. Cloudflare: both Pages projects redeployed; Worker unchanged.

**Safety Status.** Typecheck clean; 17 tests pass; SQL tests pass. Not browser-tested by me. Open: Worker secret key, browser sign-in check by Ben, Supabase Site URL, names without the admin client (idea: a user-scoped database function that returns the organization's people; not built), slice 2.

## 2026-10-29 — Deploy: API Worker `erp-api` and real web app `erp-live` on Cloudflare

**Objective.** Put the real inventory slice (real sign-in, real database) behind a URL Ben and management can click through.

**Actions Completed.**
- Cloudflare account `meetings.dmedeskai@gmail.com` (login still active). Created Pages project `erp-live` (`wrangler pages project create ... --force`) and deployed the real web build: `https://erp-live.pages.dev` (deployment `3f93bfc5`). Built with `npx vite build` in `apps/web` (the `build` script's `&&` fails in this shell) with `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (public by design) and `VITE_API_BASE_URL` set for the build only. Demo mode is off in this build; the demo code is still bundled (checklist item open).
- Deployed Worker `erp-api` from `apps/api`: `https://erp-api.meetings-dmedeskai.workers.dev` (version `31028900`). `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` passed at deploy time with `--var` (not stored in the repo); `ALLOWED_ORIGINS` set in `apps/api/wrangler.toml` to `https://erp-live.pages.dev,http://localhost:5173` after a first deploy with the value passed via `--var` produced no CORS header at all (cause not investigated; the toml value works).
- **`SUPABASE_SECRET_KEY` is not set on the Worker yet** (Ben sets it with `wrangler secret put`; I must not see it). Without it, only the routes that use the admin client fail with 503: Settings → Users (invite, role changes) and member audit events. The inventory flow does not need it.

**Database / System Result.** None.

**Safety Status.** Smoke test through the deployed Worker with a real login as grant (member): `/health` ok, no token gives 401, session 200 (Demo Trading Co., role member, modules core and inventory), items 5, stock 9 rows, requests OUT-0001 issued and OUT-0002 submitted, ledger 11 rows, a foreign `X-Org-Id` gives 403 `not_a_member`. CORS: `erp-live.pages.dev` and `localhost:5173` allowed, an unknown origin gets no allow header. The web app pages return 200; the sign-in screen and the click-through are **not yet tested by anyone in a browser**. Supabase Auth "Site URL" and redirect URLs still point to defaults, so password-reset and invite links will not return to `erp-live`.

## 2026-10-29 — Demo users created, demo organization seeded, real-login checks pass (all via the CLI)

**Objective.** Put real data and real sign-in behind the inventory slice, per `neworder.md` (slice 1) and "run the Supabase stuff using the CLI".

**Actions Completed.**
- Created three Supabase Auth users by SQL through the CLI (`auth.users` plus `auth.identities`, bcrypt via `extensions.crypt`, email pre-confirmed; no email sent): `chris.johnson.wiz@gmail.com`, `joseph.brown.wiz@gmail.com`, `grant.holden.wiz@gmail.com`. Passwords were generated randomly and saved only to `.temp/demo-credentials.txt` (git-ignored); they were not printed or committed. The temporary SQL file that held them was blanked.
- Ran `sql/seed/001_demo_organization.sql` via CLI. Result: organization "Demo Trading Co." (EGP, Africa/Cairo), 3 members (chris owner, joseph admin, grant member), module `inventory` on, 2 warehouses, 5 items, 2 requests (one issued, one waiting for approval), 21 audit rows, `audit_verify` 0 problems. Stock read back: cartons 460 (500 − 40 issued), tape 54 (60 − 6), gloves 120 on hand with 30 reserved for the waiting request.
- `scripts/real-login-check.mjs` extended with inventory checks (items readable, direct ledger insert refused, direct balance change refused with a permission error, issue of an unapproved request refused, member cannot approve) and a clearer sign-in error message.

**Database / System Result.** Project `plhuuhcpvlytozyedamt` now holds the demo organization and 3 more auth users (5 in total). Real sign-in worked for all three through Supabase's password sign-in, which also shows the SQL-created users are accepted by Supabase Auth.

**Safety Status.** Real-login check (real password sign-in, then Supabase REST calls with `X-Org-Id`): **chris 15/15, joseph 15/15, grant 17/17 passed**. This proves the browser path the SQL tests could only simulate: header accepted for own organization and refused for another or missing, isolation, no direct writes, admin functions closed, approval enforced for real users. Skipped on purpose (would change data): approving as owner/admin. Not yet tested: the Worker routes and the screens against this data. Credentials created by direct SQL is non-standard; if Supabase Auth ever misbehaves for these users, recreate them from the dashboard.

## 2026-10-29 — Workstream C: inventory API routes, screens on the real API, demo seed script (not run)

**Objective.** Connect the inventory database layer (`sql/006`) to the API and the web screens, and prepare the demo organization.

**Actions Completed.**
- Roles for the demo users (from Ben): `chris.johnson.wiz@gmail.com` owner, `joseph.brown.wiz@gmail.com` manager (admin), `grant.holden.wiz@gmail.com` requester (member). **These three users do not exist in Supabase Auth yet** (checked via CLI: only `ben@prime-ad.com` and `ben.arthur.wiz@gmail.com`).
- `packages/shared/src/modules.ts`: inventory permissions (`inventory.items.read`, `.items.manage`, `.warehouses.manage`, `.request.create`, `.request.approve`, `.stock.issue`) and member grants.
- `apps/api/src/modules/inventory/routes.ts`: reads (warehouses, items, stock, ledger, requests) filtered by the caller's organization, and changes through the seven `sql/006` functions; response shapes match the existing screens. No admin client used.
- Web: `modules/inventory/InventoryDemo.tsx` renamed `Inventory.tsx` and now registered in every build (sales and purchasing stay demo-only); new `lib/people.ts` resolves user ids to names from the members list (fixed names in demo mode); the warehouse default no longer assumes a demo id.
- `sql/seed/001_demo_organization.sql` (written, **not run**): creates "Demo Trading Co." with the three users above, two warehouses, five items with opening stock, one issued request and one waiting for approval, all through the real functions. Stops with a clear message if a user is missing; does nothing if the organization already exists.

**Database / System Result.** None from this entry.

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17. API routes and screens not run against the real database yet (needs the users, the seed, a running API). Known gaps: no API test for the new routes; Worker not deployed; web not built against the real API.

## 2026-10-29 — Workstream C started: sql/005 and sql/006 applied via the Supabase CLI, inventory tests pass

**Objective.** Start the live demo on a real database (orders.md, workstream C): database layer for the inventory slice.

**Actions Completed.**
- Ben ran `supabase init` and `supabase link --project-ref plhuuhcpvlytozyedamt` in the repo; from now on Supabase work uses the CLI (`supabase db query --linked -f <file>`, `supabase db advisors --linked`). Read-only state check first: 4 core tables with RLS, 14 functions, 3 audit triggers, 1 organization, 5 audit rows, 0 chain problems.
- `supabase db advisors --linked`: warnings only. Fixed by new `sql/005_advisor_fixes.sql` (pinned `search_path` on `set_updated_at`, `audit_log_is_append_only`, `audit_log_no_truncate`; `auth.uid()` wrapped in the `memberships_own_read` policy). Applied via CLI; verified (all three functions show `search_path=public`, the policy shows the wrapped call, the advisors no longer list those items). `001` and `004` edited to carry the same changes for fresh installs. Remaining advisor warnings are intentional (four `SECURITY DEFINER` functions callable by signed-in users by design) plus **leaked password protection is off** (Auth setting in the dashboard; Ben to decide).
- `documentation/plans/INVENTORY_PLAN.md` written (slice 1 only, approved by Ben through `orders.md`).
- `sql/006_inventory_core.sql` applied via CLI: eight `inv_` tables (warehouses, items, counters, requests, request lines, approvals, stock moves, stock balances), RLS select-only, seven public functions (`inv_create_warehouse`, `inv_create_item`, `inv_receive_stock`, `inv_submit_request`, `inv_decide_request`, `inv_post_issue`, `inv_cancel_request`), triggers: request status transitions, issue only for an approved request, ledger and approvals append-only. Table check: nobody decides their own request. Verification: 8 tables RLS on; no non-SELECT privilege for anon/authenticated; exactly the 7 public functions executable by signed-in users.
- `sql/tests/002_inventory_approval.sql` run via CLI: **ALL TESTS PASSED (everything rolled back)** on first run. Covers viewer read-only, reservation and over-reservation refusal, member cannot approve, owner cannot approve own request, issue without approval refused (function, signed-in direct insert, and even a privileged direct insert), table refuses self-approval and a skipped state, manager approves, issue once only, reject and cancel release reservations, organization isolation, module switch enforced in the database, ledger and approvals append-only, audit row per step, audit chains clean. `sql/tests/001` re-run via CLI: still passes.
- API: `lib/rpc.ts` maps `INVALID_STATE`, `NOT_FOUND`, `MODULE_DISABLED` and includes the database's detail text (for example "30 available, 80 requested").

**Database / System Result.** Project `plhuuhcpvlytozyedamt` now holds `sql/001`-`006`. After the rolled-back tests: 1 organization, 0 items, 0 requests, 2 auth users, 5 audit rows (nothing left behind).

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17. Not done yet: API routes for inventory, wiring the web screens to the API, test users and demo organization, Worker deploy with secrets, web deploy against the real API, the real-login script for inventory calls. Known limit (in INVENTORY_PLAN): a refused action raises an error, so the refusal is not itself audit-logged.

## 2026-10-29 — Real-login check script written (not run)

**Objective.** Prove over the real path (sign-in, then Supabase REST calls with `X-Org-Id`) what the SQL tests could only simulate.

**Actions Completed.** `scripts/real-login-check.mjs`: signs in with `TEST_EMAIL`/`TEST_PASSWORD`, then checks that the user sees only their organizations and audit rows, that `current_org_id` accepts their own organization header and refuses a random organization (`NOT_A_MEMBER`) and a missing header (`ORG_REQUIRED`), that direct update of `organizations`, delete from and insert into `audit_log` are refused, that `audit_append_admin` and `audit_verify` are not callable, and, for a plain member, that `core_update_org` is `FORBIDDEN` (skipped for owners and admins because it would change data). Never prints the password or token. Reads settings from environment variables or the repo-root `.env`. Supabase Auth currently has two users (from a screenshot): `ben@prime-ad.com` (signed in) and `ben.arthur.wiz@gmail.com` (invited 28 Oct, not yet accepted).

**Database / System Result.** None yet; the script has not been run against Supabase.

**Safety Status.** Syntax checked with `node --check`, and confirmed to stop with a clear message when settings are missing. The only write it attempts is the member-role call, which must be refused; the other write attempts must also be refused. The password is entered by the user in their own terminal, never in chat or a file.

## 2026-10-29 — SQL test script run: all passed

**Objective.** Record the run of `sql/tests/001_core_isolation_and_audit.sql`.

**Actions Completed.** Ben ran the script in the Supabase SQL Editor (postgres role). Result: `ERROR: P0001: ALL TESTS PASSED (everything rolled back)`, raised at line 144 of the block, i.e. the final deliberate `raise exception` after every check (T1 to T11) had passed. No setup problem with `auth.users` occurred.

**Database / System Result.** Proven on the real database: organizations cannot see each other (RLS), the `X-Org-Id` header is refused when missing or for a non-member, owners can change settings and plain members get `FORBIDDEN`, signed-in users have no direct writes (no inserts, updates, deletes, forged audit rows or TRUNCATE), `audit_append_admin` and `audit_verify` are closed to signed-in users, anon is blocked, each organization has its own gapless audit chain that verifies clean, and even the owner cannot update, delete or truncate `audit_log`. Everything was rolled back; no test data remains.

**Safety Status.** Still unproven: the browser path (`X-Org-Id` through PostgREST with a real token from the API) and a real second sign-in. The script simulates sign-in with `set_config`, which matches what PostgREST does but is not the same path. Re-run this script after every change to `sql/`.

## 2026-10-29 — Plans moved into documentation; SQL test script written

**Objective.** Finish the documentation layout from the migration brief and add runnable proof for the database rules.

**Actions Completed.** `TECHNICAL_PLAN.md` moved to `documentation/plans/`, `MANAGEMENT_PLAN.md` to `documentation/planning/`; links in the checklist, `PRODUCT_BRIEF.md`, plans README and planning README fixed (the dead `INPUT_NEEDED.md` pointer replaced by `update.md`). A relative-link check over all repo markdown found only the two intentional template placeholders. New `sql/tests/001_core_isolation_and_audit.sql` plus `sql/tests/README.md`: creates three throwaway users and two organizations, then checks organization isolation (RLS), the `X-Org-Id` header (missing and non-member refused), owner versus member roles, no direct writes by signed-in users (including forged audit rows and TRUNCATE), admin-only functions closed, anon blocked, separate gapless audit chains verified clean, and append-only refusal even for the owner. It always rolls back by ending with a deliberate error: "ALL TESTS PASSED (everything rolled back)" means pass.

**Database / System Result.** None. The test script has **not been run**; it was written without access to the database and may need small fixes (for example if inserting into `auth.users` needs more columns).

**Safety Status.** Link check passed. Not covered by this script and still open: the browser path through PostgREST with a real token. Typecheck and tests unchanged.

## 2026-10-29 — Root README and PRODUCT_BRIEF written

**Objective.** Complete the migration documents from `migration.md` step 3 (README and product brief; `agents.md`, research README and first worklog entry were done earlier).

**Actions Completed.** `README.md` (what it is, four hypotheses with the demand caveat, architecture table, how to run the demo and the real app, the PowerShell `&&` caveat) and `PRODUCT_BRIEF.md` (what it is, why it might win, first vertical slice and its rules, module table by wave, out of scope, open decisions, non-negotiable rules). Product name stays `{{PRODUCT_NAME}}`.

**Database / System Result.** None.

**Safety Status.** Documents only. Commands in the README were written from the existing scripts (`npm run dev:demo -w apps/web`, `build:demo`, `dev:api`, `dev:web`); only the demo commands have been run. The "run the real app" steps have not been tried against the new Supabase project.

## 2026-10-29 — sql/004 run in Supabase and verified

**Objective.** Record the run of `sql/004_revoke_extra_privileges.sql`.

**Actions Completed.** Ben ran `sql/004` and both verification queries (screenshots): query 2, triggers on `audit_log` are `audit_log_append_only`, `audit_log_chain`, `audit_log_no_truncate` (PASS); query 1, no non-SELECT privileges for `anon`/`authenticated` on the four core tables (PASS, zero rows). The TRUNCATE refusal itself was not exercised (deliberately not tested on real data).

**Database / System Result.** `audit_log` has the `audit_log_no_truncate` trigger (query 2: three triggers). Query 1 then returned "Success. No rows returned" (screenshot): `anon` and `authenticated` hold no privilege other than SELECT on `organizations`, `memberships`, `org_modules` and `audit_log`. **`sql/004` is verified; the privilege gap is closed** for those four tables and, by default privileges, for future tables created by the same role.

**Safety Status.** The TRUNCATE refusal was not exercised on real data (deliberately). Still unproven, as before: the browser path (`X-Org-Id` through PostgREST with a real token) and cross-organization refusal.

## 2026-10-29 — sql/003 verified on a database; privilege gap found, sql/004 written

**Objective.** Record the verification results Ben pasted and the gap they exposed.

**Actions Completed.** Results reported by Ben from the Supabase SQL Editor (postgres role): check 5, hash chain: after two `core_update_org` calls as a simulated authenticated owner, `audit_log` shows `seq` 1 (`prev_hash` null, `hash` 4fc1aa5dae) and `seq` 2 (`prev_hash` 4fc1aa5dae, `hash` 8ccaa9eeec), channel `api`, action `organization.updated`; `bad_rows` 0 from `audit_verify` on every row; the three older rows from before `003` have null seq and hash and are ignored by the chain, as designed. Check 6: update on `audit_log` refused (see entry below). Query 3b: `anon` holds nothing; `authenticated` holds **REFERENCES, TRIGGER and TRUNCATE** on all four core tables and no INSERT, UPDATE or DELETE (so query 3 would return zero rows; query 3 and query 4 were not run as separate statements, their conditions are covered by 3b and by `bad_rows` 0). New `sql/004_revoke_extra_privileges.sql` (written, **not run**): revokes TRUNCATE, REFERENCES, TRIGGER from `anon` and `authenticated`, adds a trigger that refuses TRUNCATE on `audit_log`, and revokes those rights by default on future tables. `agents.md` gains the rule for new tables.

**Database / System Result.** `sql/003` is verified for: chain numbering and linking, `audit_verify`, `core_update_org` writing its audit row in the same transaction, append-only update refusal, admin-function privileges. Two real audit rows (`organization.updated`, no setting changed) were added by the test. Not yet verified: the browser path (`X-Org-Id` header through PostgREST, needs an API test with a real token) and cross-organization refusal (needs a second organization and user). The TRUNCATE gap exists in the database until `sql/004` is run.

**Safety Status.** TRUNCATE is not exposed through the Supabase API, so the gap was not remotely reachable, but it let a signed-in role empty the audit log over a direct database connection; treat `sql/004` as required before real data. Typecheck and tests unchanged.

## 2026-10-29 — sql/003 run in Supabase, partly checked (superseded by the entry above)

**Objective.** Record what is known about `sql/003` after Ben ran it.

**Actions Completed.** Ben ran `sql/001`-`003` in the Supabase SQL Editor (as reported; not seen by Claude). Verification results reported by Ben: query 1 PASS (triggers `audit_log_append_only` and `audit_log_chain`); query 2 PASS (anon and authenticated false for `append_admin`, `verify`, `require_role`; service_role true). Check 6 (`update public.audit_log set summary = 'x' where id = 1;`) PASS: refused with `ERROR: P0001: audit_log is append-only (UPDATE refused)` from `audit_log_is_append_only()` (run as the SQL Editor's postgres role, so the rule holds even for the owner). Queries 3, 3b and 4 not confirmed. Chain check (two `core_update_org` calls as an authenticated user, then `audit_verify`) not run.

**Database / System Result.** The Supabase project holds `001`-`003`. Existing audit rows from before `003` have no sequence or hash and are ignored by `audit_verify`.

**Safety Status.** `003` is **not verified** until queries 3 and 4 and the chain check are confirmed. The signed-in path through PostgREST (the `X-Org-Id` header reaching `current_org_id()`) cannot be proven from the SQL Editor; it waits for an API test with a real user token. Cross-organization refusal needs a second organization and user. Open point to check with the extended privileges query: whether `authenticated` still holds TRUNCATE, REFERENCES or TRIGGER on the four core tables (`sql/001` only revoked INSERT, UPDATE, DELETE).

## 2026-10-29 — Demo: purchasing and sales (wave 2 sample) and redeploy

**Objective.** Show on the demo how the product grows past the first slice: buying goods, selling goods, and how both connect to stock and approvals.

**Actions Completed.** `apps/web/src/lib/demoTrade.ts` (sample suppliers, customers, purchase orders, sales orders; money in integer minor units, EGP). `demoInventory.ts`: stock requests can carry a sales-order source, ledger moves carry a reference (purchase order number), exported `createRequest`/`receiveGoods`. `demo.ts`: `/v1/purchasing` and `/v1/sales` routes; Purchasing and Sales appear as demo-only modules in Settings → Apps. Screens: `modules/trade/common.tsx`, `modules/purchasing/PurchasingDemo.tsx` (suppliers, purchase orders, receive goods adds stock), `modules/sales/SalesDemo.tsx` (customers, sales orders, "request stock" raises a stock request that still needs manager approval; the order shows delivered once that request is issued). Request page links back to its sales order; ledger links receipts to their purchase order. Registered in `modules/registry.tsx` in demo mode only. No SQL, API or real module manifest changes.

**Database / System Result.** None. Redeployed the demo to the same Cloudflare Pages project `erp-demo` (deployment `c7e52f6a`); https://erp-demo-bas.pages.dev serves the new bundle.

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17. Live URL answers 200 on `/` and `/sales/orders`. Screens not clicked through in a browser by me. Demo-only: these two apps are a sample of wave 2 and are not committed scope; the real modules wait for the trials and interviews and approved plans.

## 2026-10-28 — Demo published on Cloudflare Pages

**Objective.** Give management a link to the same clickable demo that runs locally.

**Actions Completed.** Added `npm run build:demo` (Vite `demo` mode; ignores any `.env`, so no Supabase values can reach the bundle) and `apps/web/public/_headers` (`X-Robots-Tag: noindex, nofollow`, `nosniff`, no referrer). Built `apps/web/dist`, checked the bundle contains no project address or key. Logged in with `wrangler login`, created the Pages project `erp-demo` (needed `--force`: wrangler 4.154 otherwise delegates Pages to Workers and fails in a workspace root), and deployed with `wrangler pages deploy apps/web/dist --project-name erp-demo --branch main`.

**Database / System Result.** Cloudflare account "Meetings.dmedeskai@gmail.com's Account": Pages project `erp-demo`, production URL **https://erp-demo-bas.pages.dev**, first deployment `d7820af9` (47 files). No Supabase project, API or database involved; sample data only, no sign-in. Public: anyone with the link can open it.

**Safety Status.** Root URL and the deep link `/inventory/requests` answer 200 and the `noindex` header is present. Not opened in a browser by me. Updates are manual: rebuild with `npm run build:demo`, then run the deploy command again (no `--force`). The per-deployment URL `d7820af9.erp-demo-bas.pages.dev` did not resolve from here at the time of checking. Not done: access restriction (Cloudflare Access), GitHub-connected automatic deploys, a custom domain.

## 2026-10-28 — UI restyle: "loading dock" look, logical CSS, Home and stock screens

**Objective.** Make the web UI look designed and ready for right-to-left use, and remove CRM-era leftovers.

**Actions Completed.** `apps/web/src/styles.css` rewritten (warm paper and ink palette with cargo-green accent and signal amber for items that need a person, light and dark, logical properties for RTL, motion that respects reduced-motion; CRM-only styles removed). Self-hosted IBM Plex Sans Arabic and IBM Plex Mono via `@fontsource` (new dependencies in `apps/web`). Home page: line icons, date, staggered tiles. Stock screen: summary cards, stock-level bars. Request page: progress steps. Topbar brand mark. Demo bar: RTL layout toggle.

**Database / System Result.** None.

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17; dev server compiles the changed files. **Not looked at in a browser by me**, so spacing, contrast and the RTL flip are unchecked. Screen text is still English only; the toggle flips layout, not language.

## 2026-10-28 — Demo mode: clickable sample of the app and the first inventory slice

**Objective.** Let the screens and the first vertical slice (item, stock request, manager approval, issue, audit entry) be tried in a browser before the real inventory module and a running API exist.

**Actions Completed.** `npm run dev:demo -w apps/web` (Vite `demo` mode, flag `VITE_DEMO_MODE`, off in every other mode). `apps/web/src/lib/demo.ts` (in-memory org, members, modules, audit and a switchable acting person), `lib/demoInventory.ts` (pretend inventory rules: approval gate, no self-approval, reservation, append-only ledger), `DemoApp.tsx` (yellow banner to act as owner, admin, member or viewer), `modules/inventory/InventoryDemo.tsx` (stock on hand, requests, new request, request page with approve/reject/issue, ledger), registered in `modules/registry.tsx` only in demo mode. `lib/api.ts` routes to the demo handlers in demo mode. No API, SQL or `inventory` manifest changes.

**Database / System Result.** None. The demo never talks to Supabase.

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17. Dev server answers on http://localhost:5173 and compiles the new files; the screens have **not** been clicked through by me and are not browser-tested. The demo imitates the rules in the browser; it proves nothing about the database. Demo code is still bundled in normal builds (registered only when the flag is on); to be split out before any deploy.

## 2026-10-28 — ADR-0003: user-scoped database access, audit hash chain, first RPC functions

**Objective.** Make the audit log and tenant checks hold in the database instead of depending on every API route, as required before any stock or approval feature (ADR-0003, `TECHNICAL_PLAN.md` section 3.4).

**Actions Completed.**
- `documentation/architecture/decisions/ADR-0003-mutations-via-rpc.md` (Proposed); active organization is the `X-Org-Id` header checked against membership in the database, not a JWT claim.
- `sql/003_audit_chain_and_core_rpc.sql` (new, **not run**): `audit_log` gains `seq`, `prev_hash`, `hash`, `channel`, `request_id`; per-organization hash-chain trigger with an advisory lock; `audit_verify`; service-role-only `audit_append_admin`; `current_org_id()`, `require_org_role()`; `core_set_module()` and `core_update_org()` which change data and write the audit row in one transaction.
- API: `lib/db.ts` replaced by `lib/db.user.ts` (publishable key plus the caller's JWT) and `lib/db.admin.ts` (secret key); new `lib/rpc.ts` mapping reason codes to HTTP errors; `lib/audit.ts` reduced to an admin-path helper that calls `audit_append_admin`. `tenant.ts`, org settings, module enable/disable and the audit read now run as the user; `memberRoutes.ts` stays on the admin client for Supabase Auth admin calls. New `SUPABASE_PUBLISHABLE_KEY` binding.
- `apps/api/test/boundaries.test.ts`: fails if a file outside an allow-list imports the admin client, or inserts into `audit_log` directly. Added `@types/node` for it.

**Database / System Result.** At the time of writing `sql/003` had not been run (see the later entry: run by Ben, partly checked), so the `X-Org-Id` header check, the hash chain and the two RPC functions are untested against a real database.

**Safety Status.** `npm run typecheck` clean; `npm test` 17/17 (shared 4, api 13). Not browser-tested. Not done: SQL tests (state machine, isolation, audit verification); a second-organization isolation test; ADR-0003 is still Proposed. Manual: run `sql/001`, `002`, `003` in order on a staging Supabase project, run the verification queries, then record the run here.

## 2026-10-28 — Migration: generic foundation copied from the previous internal ERP

**Objective.** Start the new product ({{PRODUCT_NAME}}, warehouse-first ERP for Egypt and the GCC) by reusing the generic parts of the previous internal ERP, without carrying over CRM, time tracking or customer-specific content. The old repository was only read, never modified.

**Actions Completed.**
- Documentation system: `agents.md` (rewritten for this product, logging rules kept, stock/approval/audit and competitor-licensing rules added), `CLAUDE.md`, `PLANS.md`, `documentation/` structure with reset worklog, checklist, plan template, ADR format and research/teardown template, competitor index (Edara, Daftra, Odoo, Wafeq, Zoho, ERPNext, Business Central).
- Code foundation: monorepo tooling; `apps/api` (auth, tenant resolution, permission/module guards, response helpers, core org/members/modules/audit routes); `apps/web` (module-driven shell, sign-in, org picker, core settings screens, list view); `packages/shared` (API types, permissions, module manifest, money); `sql/001`, `sql/002`.
- Changed on the way: the old package scope to `@erp/*`; default currency `USD` to `EGP` in `sql/001`; CRM manifest replaced by an empty `inventory` placeholder module (API routes file, empty web and shared folders); CRM wiring removed from the API and web registries, Home and Shell.
- Left behind: CRM and activities/timeline/my-tasks code and SQL, the generic record-page/field components built for CRM, the old internal plans, discovery notes, old worklog and checklist content.
- `apps/api/src/lib/db.ts` and `audit.ts` copied as-is and marked `TODO(ADR-0003)`: they use the secret key and a separate-call audit insert, which must be reworked before the stock and approval features (see `TECHNICAL_PLAN.md`).

**Database / System Result.** None. `sql/001` and `sql/002` have not been run against any Supabase project.

**Safety Status.** `npm install` ok (0 vulnerabilities); `npm run typecheck` clean in shared, api and web; `npm test` passing (shared 4, api 11). Not browser-tested. No `.env` files, secrets, node_modules or git history copied. Open: product name and deciders placeholders, README, PRODUCT_BRIEF, ADR-0003, the db/audit rework.


## 2026-11-06 (ui) — UI audit of the sample and live builds, and the fixes

**Objective.** Ben asked for an extensive UI audit in the `ui-work` worktree, using the project skills and a browser.

**Actions Completed.**
- Created worktree `../ERP-ui` on new branch `ui-work` from main (002046c); `npm install` there.
- Playwright + axe-core crawl of 21 sample-build pages in 6 viewport/language/theme configurations.
- Second crawl of 40 live screens (English light and dark), signed in by Ben in a test browser; read-only, nothing clicked or submitted.
- Fixes in `apps/web/src` (no api, shared or sql changes): list counter and quantity lines in Arabic (`components/views/ListView.tsx`,
  `lib/format.ts`, inventory Inventory/Transfers), untranslated step labels, app descriptions and audit-log actions, labels on unlabelled
  dropdowns and empty table headers (`sr-only`), bell label, forecast dates and numbers, chart-of-accounts kind/underline/search, statement
  empty prompt, contrast tokens, 12px minimum text and 44px phone touch targets (`styles.css`).
- New Arabic strings are in `lib/i18nAudit.ts` (merged in `lib/i18n.tsx`), not `i18nScreens.ts`, to avoid a merge conflict with the
  integrations work. They can move into `SCREENS_AR` after merge. New tests: `lib/i18nAudit.test.ts`.
- `ui-work` was moved (no commit authored) to the tip of `origin/integrations-wave1` (13f10e7), which already contains main, accounting
  phase 1 and treasury phase 2; the fixes were re-applied on top as uncommitted changes, with no conflicts. Checked on the combined code:
  typecheck, tests (shared 31, API 216, web 67), `biome ci` (no errors) and the smoke test (4/4).
- Not touched (other session): `ConnectPhone.tsx` still has one empty `<th>`; `Messaging.tsx`, `registry.tsx`, `modules.ts`, Integrations.
- The full findings are saved in `documentation/reviews/2026-11-06-ui-audit.md`.

**Database / System Result.** None.

**Safety Status.** `npm run typecheck` clean; `npm test` passing (web 67); smoke test 4/4; `biome ci` unchanged (it only covers api and shared).
Re-crawl of the sample build after the fixes: no text under 12px, no unlabelled controls, no empty headers, no contrast failures once
animations finish. Not verified: live Arabic (the account's saved language overrides the browser setting), live phone, any live screen after
the fixes. Arabic is machine draft. `.env` was copied into the worktree (gitignored) at Ben's request. Audit scripts are not in the repo.

## 2026-11-11 — Warm UI theme and Design Lab, ported onto main (worktree `ui-warm`)

**Objective.** Ben disliked the grey UI and wants to dictate the whole look. Earlier warm-theme work had been built on `integrations-all`; main then reverted that UI (PR #12) and built its own left menu (#21), inventory screens (#33) and integration headers (#20). The work was re-applied onto `origin/main` (7008ade) on branch `worktree-ui-warm`; nothing is committed.

**Actions Completed.**
- `theme.css`: warm paper background, deep-teal primary, saffron accent, radius 0.75rem, dark mode re-derived.
- `icons.tsx`: `LogoMark` and a warm per-app hue (`appHueStyle`). `AppMenu.tsx` (`AppSideMenu`): brand block and app header. `Shell.tsx`: logo, breadcrumbs. `Home.tsx`: patterned hero, tile hue. `styles.css`: one block appended at the end (dark-teal sidebar with saffron marker, paper top bar, hero, tiles, stat cards, tables, forms).
- Dropped on purpose: the channel-logo cards on Integrations (main has its own `IntegrationLogo`/`IntegrationHeader`).
- Design Lab (dev server only, behind `import.meta.env.DEV`): `lib/designLab.ts`, `components/DesignLab.tsx`, `design-lab.css`, one line in `main.tsx`. 38 options (palette, fonts, radius, cards, density, sidebar, top bar, hero, tiles, stats, tables, chips, buttons, inputs, motion), 6 presets, "Copy my choices". Google fonts load from the internet in the lab only; the winners get self-hosted, the lab is then deleted.
- `scripts/dev.mjs` and the root `dev` script: `npm run dev` starts the API and web app together.

**Database / System Result.** None. No SQL, API or shared files changed.

**Safety Status.** `tsc --noEmit` clean for apps/web after the port. Not checked: how it looks on main's new screens (Chrome extension was not connected), `npm test`, phone width. The web server ran in demo mode only; the API was not started (needs `.env`, which was not copied into the worktree). Main's `agents.md` forbids running `npm install` in a worktree; none was run (the font install was refused earlier in any case).

**Addendum (11 Nov), Design Lab picks baked in.** From Ben's Design Lab choices he kept the colours, font and heading choices: `theme.css` is now the graphite palette (light and dark), body text 16px, page titles 2.6rem and the Home hero title 3.6rem, hero gradient graphite. Fonts stay IBM Plex Sans Arabic. All other lab options stay open (Ben was not sure of them). The Design Lab defaults match (palette graphite, headings xl, text large). Not verified: `tsc` ran out of memory on this machine (not a type error; only CSS values and three default strings changed), so rerun `npm run typecheck`; not looked at in a browser. The sample-data demo does not include the apps added on main since its registry was written, so the real app (web + API with `.env`) is needed to see them.

**Addendum (11 Nov), speed and Design Lab v2.** Ben asked for the new UI to be as fast as the old one and for the Design Lab to stay and grow. Speed: removed three paint-cost items from the warm layer in `styles.css` (fixed-attachment page background, 10px backdrop blur on the sticky top bar, drop-shadow filter on the logo); the Design Lab is dev-only and never bundled, so it costs nothing in a production build. Not measured: no before/after timing or bundle comparison was run (machine was low on memory). Design Lab v2 (`lib/designLab.ts`, `components/DesignLab.tsx`, `design-lab.css`): 60 options (new: custom colour sliders, exact radius/text size/row height/content and sidebar width, heading weight, line spacing, icon weight, avatar shape, links, focus ring, scrollbars, selection colour, button size and more), undo/redo, A/B compare, saved presets, share link and import, light/dark switch, jump-to-screen buttons, search, per-option reset, WCAG contrast check, panel side switch and Ctrl+Shift+D. The panel now runs in a shadow root so the options being tried cannot restyle it. Checked: `tsc` reports no errors in these files; the only errors (17) are in the Integrations screens, where `@erp/shared` (resolved through the main checkout) no longer matches the web code while another session edits it. Not checked in a browser.

**Addendum (11 Nov), Design Lab v3: memory of what Ben edited, and more options.** Ben asked the lab to remember which settings he edited and which he did not. Each option is now "chosen by you" (clicked directly, including re-clicking the value it already had), "via preset" (set by a preset, Surprise, import or A/B flip, so not an individual decision) or "not touched"; there are filters for each, per-section counts, a progress summary, and a time-stamped change log (slider drags merge into one line; undo/redo and reset are logged). The log, marks and options persist in the browser (`erp.designLab.*` keys); "Copy my choices" and "Download" produce a report that lists decided / unconfirmed / never-touched options and the last 80 log lines. Choices made before tracking existed are marked "via preset" (unconfirmed) with an `import` log line, never as "chosen by you". Also added 32 options (accent colour, text contrast, sidebar surface, checkbox colour, small-heading case, letter spacing, label style, table and stat text size, page margins, chip shape, input height, empty-list icon, page entrance, tile hover, pop-up backdrop, top bar height, sidebar label/app header/shape, company name in top bar, hero height/alignment, tile size, group headings): 79 in total (70 pickers and 9 sliders). Checked: `tsc` 0 errors for apps/web; Vite compiles the lab. Not checked in a browser.

**Addendum (11 Nov), Ben's Design Lab choices kept in code.** Ben asked that his choices are not lost (the Lab keeps them per browser address, so `localhost:5173` and `5174` do not share them). His report is saved as `documentation/planning/2026-11-11-design-lab-choices.md` (18 decided, 12 kept but unconfirmed, 49 never touched, plus the exact JSON). In `lib/designLab.ts`: `SEED` and `SEED_DECIDED` hold the values; a browser with nothing saved now starts from them and gets the same decided/unconfirmed marks; the Lab has a built-in preset "Ben's saved choices (11 Nov)". Not baked into the real theme: Ben is unsure about most options, so `theme.css` / `styles.css` are unchanged. Checked: `tsc` 0 errors for apps/web. Not checked in a browser.

**Addendum (12 Nov), automatic sync of main into long-lived branches.** Ben asked for the sync with main to be automatic. Two pieces, both on `worktree-ui-warm`, neither active until used or merged: (1) `.github/workflows/sync-main-into-branches.yml` runs on every push to main (and by hand), merges main into each branch listed in `.github/sync-branches.txt` (now `worktree-ui-warm`) and pushes; a conflict leaves the branch unchanged and fails the run so GitHub emails the owner. It never pushes to main and never force-pushes; commits pushed with `GITHUB_TOKEN` do not start CI on their own (GitHub rule). It only takes effect once merged to main; it was added for Ben's decision, as it is a change to shared CI. (2) `scripts/sync-main.mjs` (`npm run sync:main`, optional `--dry-run`, `--push`) does the same on a local checkout and skips when tracked files have uncommitted changes. Checked: workflow YAML parses and the shell block passes `bash -n`; the local script ran in dry-run mode and correctly refused on a dirty tree. Not checked: the workflow has not run on GitHub.

**Addendum (12 Nov), preview deploys and the Design Lab build switch.** Ben asked how to put the UI branch on a Cloudflare preview. Findings: web deploys to the Pages project `erp-live` from `ci-deploy.yml`; the API only allows requests from `https://erp-live.pages.dev` (`ALLOWED_ORIGINS` in `apps/api/wrangler.toml`), so a branch preview of the real app would be blocked and would use production data; the sample-data demo is a separate project, `erp-demo`. Built: (1) a Design Lab build switch: `DESIGN_LAB=1` at build time (`apps/web/vite.config.ts` define, `main.tsx` condition); without it the branch is constant-false and the Lab is dropped. (2) `.github/workflows/preview-deploy.yml`: manual, sample-data build only, deploys a Pages preview of the chosen branch to `erp-demo` (refuses `main`, so it cannot replace the public demo), optionally with the Lab, fails if the Lab is in a build that should not have it. How-to: `documentation/operations/PREVIEW_DEPLOYS.md`. Checked: workflow YAML parses and its shell steps pass `bash -n`; two local builds into a temp folder: without the switch the bundle has no Lab text, no Lab styles and no Lab storage keys (0 matches), with the switch it has them; `tsc` 0 errors for apps/web. Not checked: the workflow has not run on GitHub (it only appears in the Actions tab once merged to main), nothing was deployed to Cloudflare, and the `pages-deployment-alias-url` output name of the wrangler action was not verified. `ci-deploy.yml` is unchanged and must not set `DESIGN_LAB`.

## 2026-11-12 — Let the branch preview of the real app call the API (so the Design Lab can be tried with real data)

**Objective.** Ben wants the new look with the Design Lab on a preview link that works with real sign-in and real data, not the sample-data build. A real-app preview showed "Cannot reach the server": the API Worker only accepts requests whose `Origin` is in `ALLOWED_ORIGINS` (exact match, `apps/api/src/index.ts`), and that was only `https://erp-live.pages.dev`, so the browser blocked every call from the preview address. The Supabase change Ben made (`*.erp-live`) does not affect this: Supabase's list controls sign-in redirects, not which sites may call our API.

**Actions Completed.** `apps/api/wrangler.toml`: `ALLOWED_ORIGINS` now also lists `https://worktree-ui-warm.erp-live.pages.dev` (the fixed branch address of the Pages project `erp-live`, branch `worktree-ui-warm`), with the live app kept first. Side effects checked in code: `telegram.ts` and `memberRoutes.ts` use the first entry as the default app address (unchanged); invite and password-reset links are sent to the address of the app that made the request when it is on the list, so an invite sent from the preview links to the preview. Not applied: this is a change to the production Worker and takes effect only after it is merged to main and the production deploy runs. Branch `preview-api-origin`, nothing pushed.

**Database / System Result.** None (no SQL). The preview reads and writes the same database as the live app.

**Safety Status.** `wrangler.toml` parses (checked with a TOML parser). Not checked: the change has not been deployed or tested against the live Worker. Remove the second entry when the preview is not needed. Sign-in from the preview address also needs it in Supabase Auth's redirect URLs only for email-link/OAuth flows; password sign-in does not.
## 2026-11-12 — Undo the new look on production (it was merged by mistake); keep it as a preview

**Objective.** Ben wanted the new look (warm/graphite theme, left menu, Home banner, Design Lab) only as a Cloudflare preview. PR #48 was merged to main (97af299) and the production deploy ran successfully, so the live app (`erp-live`) got the new look. It was my mistake: I walked Ben through a PR and merge when he had asked for a preview.

**Actions Completed.** (1) Started the preview he asked for: `Preview deploy (sample-data build)` on branch `worktree-ui-warm` with the Design Lab (run 43286007482; erp-demo project preview, not production). (2) Prepared branch `undo-new-look-on-production` from `origin/main`: restored the six look files (`theme.css`, `styles.css`, `Shell.tsx`, `AppMenu.tsx`, `icons.tsx`, `Home.tsx`) to their versions before the merge (97af299^1), and removed `worktree-ui-warm` from `.github/sync-branches.txt` so the sync workflow does not merge this undo into the new-look branch. Kept on main: the preview and sync workflows, the dev-only Design Lab code and the `DESIGN_LAB` build switch (a normal build has no Lab). Nothing was pushed or merged by this session. (3) To undo what is live right now without waiting for code: Cloudflare dashboard > Workers & Pages > erp-live > Deployments > the production deployment before 18:56 UTC on 12 Nov > Rollback to this deployment.

**Database / System Result.** None (no SQL). The API Worker was redeployed by the same job with identical API code.

**Safety Status.** Undo branch: `biome ci` 0 errors, web `tsc` 0 errors, web tests 142 passed. Not checked: the undo has not been deployed; the Cloudflare rollback was not done by this session (needs the dashboard). The new look stays on `worktree-ui-warm` (do not merge it to main; use the preview workflow instead). If main later needs the new look, revert this undo commit.
