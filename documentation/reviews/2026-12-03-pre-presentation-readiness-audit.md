# Pre-presentation readiness audit — 3 December 2026

## Scope and evidence

Scope is the clean local `main` checkout at `a2d8e99` (same as `origin/main` when checked). This is a code, CI, and rehearsal-readiness audit for a sample-data presentation. It is not a customer acceptance test, a security penetration test, or proof that the live UI works in the presenter's browser.

Evidence checked: repository instructions, architecture and plans index, project checklist, worklog, SQL migration register, package scripts, CI workflows, local checks, and GitHub Actions for the current commit. No live app was opened or changed. No production database was queried or changed.

## Results

| Area | Result | Evidence |
|---|---|---|
| Local typecheck | Pass | `npm run typecheck` completed for shared, API, and web. |
| Local automated tests | Pass with skips | `npm test`: shared 161 passed; API 1,357 passed and 7 skipped; web 262 passed. |
| Local browser smoke | Pass with expected skips | `npm run test:e2e -w apps/web`: 21 passed, 9 skipped; sample-data build only. Covers desktop and phone rendering, RTL screens, inputs, and print layouts. |
| Local lint / format | Pass with warnings | `npm run lint` exited 0; Biome checked 509 files and reported 240 warnings and 3 informational notices. |
| Local production build | Pass | `npm run build` completed; Vite transformed 801 modules. |
| Latest CI checks | Pass | [CI and Cloudflare deploy, run 46960479810](https://github.com/bennnnnnyyyyyyyy/erp/actions/runs/46960479810): lint, typecheck, tests, docs links, migration numbers, browser smoke, and production build passed. The deploy job also succeeded. [Workflow tests with local Supabase, run 46960479753](https://github.com/bennnnnnyyyyyyyy/erp/actions/runs/46960479753) and [SQL tests with local Supabase, run 46960479621](https://github.com/bennnnnnyyyyyyyy/erp/actions/runs/46960479621) succeeded on the same commit. |
| Live manual acceptance | Not checked | Deployment success is evidenced by CI, but the deployed site was not opened or exercised. |
| Real customer / phone / provider use | Not evidenced | The repo history still describes these as needing real-world checks. |

The local machine did not expose Docker or `psql`, so local SQL migration and real-database workflow suites were not run here. The matching CI jobs ran these suites against throwaway local Supabase databases and passed. The 7 API skips include environment-gated ETA PreProd checks; the shared suite also has an optional SDK comparison. The browser suite’s skips are platform/print conditions. Skips are not failures, but they do mean those external integrations and platform-specific print cases were not validated in this local run.

## Findings to resolve or disclose

### P1 — Readiness documentation has drifted

- `documentation/plans/checklist.md` says it was updated 18 November and describes migrations only through 100, while current `main` includes 129–132 and the migration register records them as live.
- `documentation/operations/WORKLOG.md` ends with a 12 November entry. It does not record the later accounting changes and deployments visible in Git history and CI.
- `sql/README.md` has an entry for migration 132 but says migration 131 is still on `feat/acc-wht`, even though the current commit includes 131 and the run log records the deployment.

Correction (erp-master, 3 Dec): WORKLOG lists newest first; it is up to date to 3 Dec.

This does not make the green tests false; it makes the repository's human handoff unreliable. For tomorrow, use the current commit and the three successful run links above as the technical evidence, and get Claude to reconcile these documents before anyone presents them as the current status.

### P1 — A green suite does not equal a rehearsed trial

The current CI includes strong automated checks, including SQL and real workflow tests on temporary infrastructure. The local browser run uses fake sample data. Neither proves that the exact demo organization, sign-in accounts, permissions, populated screens, language, projector layout, or presenter network will behave as expected tomorrow.

### P2 — Lint warnings remain visible

Biome exits successfully, but reports 240 warnings. Treat this as cleanup backlog, not a release blocker for tomorrow by itself. Do not run auto-fix during demo preparation.

### P2 — External checks remain out of scope

ETA PreProd is skipped without credentials; real ETA submission, WhatsApp/voice on a real phone, third-party transactions, and native Arabic review were not demonstrated by this audit. Do not describe those as proven in a trial.

## Rehearsal checklist for the presenter

Run this manually in the exact environment and organization intended for the call. Use only the designated demo/sample organization. Do not use a live customer company for rehearsal.

1. **Identify the build.** Confirm the URL being presented and check that it is the intended product build, not a design preview or sample/demo site by accident. Have a backup demo tab ready.
2. **Check the accounts.** Sign in using the intended owner and member accounts in separate windows. Confirm company, role, language, Home data, and that no first-run prompt or personal notification will interrupt screen sharing.
3. **Prove the control.** As the member, submit a small stock request. As the owner, approve it and post the issue. Confirm the stock balance changes and the audit log records the request, decision, and movement. In the demo company, try the requester's self-approval path and show that it is refused.
4. **Show one complete stock flow.** If time allows, rehearse a transfer from dispatch through receipt and point out the in-transit state. Check quantities before and after.
5. **Show one money flow.** Open a sales invoice and its payment/outstanding view, then the owner summary. Confirm the numbers agree for the selected demo records. Avoid presenting this as a statutory accounting or tax return result.
6. **Check the presentation setup.** Rehearse at the actual screen size and zoom. Check Arabic/RTL only if you intend to show it. Close unrelated tabs and disable notifications.
7. **Confirm the recovery path.** Keep the sample-data fallback open and know how to switch to it without exposing credentials or live customer data.
8. **Keep claims evidence-based.** Say the software is being offered for a trial/pilot and ask the reviewer to validate fit. Do not claim measured customer savings, fully reviewed Arabic, live ETA filing, or real-phone WhatsApp/voice verification without separate evidence.

Record any failure with: screen, account role, steps, expected result, actual result, timestamp, and a screenshot with personal data removed. Do not fix or deploy changes during the presentation.

## Context to get from the original builder before the call

This workspace has no channel to message Claude directly. Send Claude the following and ask for concise, evidence-backed answers; ask for links or commit/migration IDs, never secrets:

> I am presenting the ERP for a trial tomorrow. Please give me the current, verified handoff for `main` at `a2d8e99` (or say what newer commit supersedes it):
>
> 1. Which exact URL and build should I present, and is it the production app, a preview, or the sample-data demo? What is the fallback URL?
> 2. Which organization and account roles are safe for rehearsal? Is the data entirely invented sample data, and which demo actions are safe to perform?
> 3. What changed after the last worklog entry? Reconcile the checklist, WORKLOG, and `sql/README.md` through migration 132. Which migrations are confirmed live, and what evidence confirms each?
> 4. For the latest commit, what passed in CI? Please link the exact deploy, SQL, local-database workflow, smoke-test, and unit-test runs. Which tests were skipped, and why?
> 5. What known bugs or unfinished areas could interrupt the walkthrough? Which screens or modules should I avoid opening?
> 6. Which claims can I make about approvals, audit history, tenant isolation, accounting/tax, Arabic, WhatsApp/voice, ETA, and third-party integrations? For each, distinguish automated evidence from live/customer evidence.
> 7. Has anyone manually rehearsed the exact owner/member demo flow since the latest deploy? If yes, give the date, environment, roles, and outcome. If not, say so.
> 8. Are there any required account settings, feature flags, or modules that must be enabled for the trial? Do not send credentials, tokens, customer personal data, or private exports.

## Audit conclusion

The software has a substantial automated test setup, and the latest main commit passed its current CI gates and deployed successfully. It is reasonable to present as a **trial candidate** after the manual rehearsal above. The evidence does not support presenting it as customer-validated or fully production-proven. The main pre-call action is to verify the exact build and demo organization, rehearse the owner/member approval flow, and get the original builder's answers on current deployment and known limitations.
