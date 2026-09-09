# QA Checklists and Release Gates

| | |
|---|---|
| **Audience** | Release owners, QA leads, on-call engineers, support leads |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_test_strategy.md](./01_test_strategy.md), [02_test_plan_and_coverage_matrix.md](./02_test_plan_and_coverage_matrix.md), `../08_Deployment & Maintenance/01_deployment_guide.md` |

## Summary

This is the operational checklist set: what must be true before a release ships, how bugs move through severity buckets, and what the release cadence is. It is written to be copied into a release ticket and ticked off.

## Release cadence

| Release type | Cadence | Extra requirements |
|---|---|---|
| Hotfix | Any time | Sev-1 fix only, rollback plan attached |
| Minor | Every 2 weeks | Full gate below |
| Major | Every 4 weeks | Full gate plus Arabic and English release notes |
| Heightened-risk (billing, ZATCA, RLS changes) | As scheduled | Friday-evening pre-release smoke test plus written rollback plan |

## Release qualification gate

A release ships only when every line is ticked.

1. [ ] CI green on the release tag.
2. [ ] All eight P0 journeys green in staging.
3. [ ] Visual regression delta reviewed and accepted.
4. [ ] Manual Arabic UX sign-off by a native reviewer.
5. [ ] ZATCA portal end-to-end run on the sandbox certificate.
6. [ ] Performance regression check: no P95 latency degradation greater than 10%.
7. [ ] Security scan: zero high findings, medium findings triaged.
8. [ ] Release notes published in Arabic and English.
9. [ ] Rollback plan documented (required for heightened-risk releases, recommended for all).
10. [ ] Support team briefed on user-visible changes.

## Pre-merge checklist (every PR)

- [ ] Unit and integration tests pass locally and in CI.
- [ ] New behaviour has tests; fixed bugs have a regression test.
- [ ] Zod validation present on any new endpoint.
- [ ] Any new query is scoped by `garageId`.
- [ ] No secrets, tokens, or connection strings in the diff.
- [ ] No stray console logging in production code paths.
- [ ] Translation keys added for both English and Arabic when UI text changes.
- [ ] Accessibility: dialogs carry a description, touch targets meet 44 by 44 px, focus order verified.

## Compliance smoke checklist (run before any ZATCA or finance release)

| Check | Expected result |
|---|---|
| Generate a B2B invoice on the sandbox | XML validates against the ZATCA schema; clearance returns success |
| Generate a B2C simplified invoice | QR TLV decodes to seller name, TRN, timestamp, total, VAT amount |
| Issue a credit note | Linked to the original invoice; totals reverse correctly |
| SAR 300 net invoice at 15% VAT | VAT SAR 45, total SAR 345 |
| Run the VAT period summary | Output VAT, input VAT, net VAT reconcile to invoices |
| Post a journal entry | Debits equal credits; trial balance still balances |
| Attempt cross-tenant read via API | Rejected |

## Post-deploy smoke checklist (within 15 minutes of release)

1. Liveness and readiness health endpoints return healthy.
2. Login succeeds for one account per portal (main, customer, technician).
3. Create a job card and move it through one status change.
4. Generate a sandbox invoice and confirm the QR renders.
5. Check the error-tracking dashboard for new exception signatures.
6. Check the uptime monitor shows no probe failures.
7. Confirm WebSocket real-time updates arrive on the dashboard.

## Bug lifecycle and severity

| Severity | Definition | Response |
|---|---|---|
| Sev-1 | Data corruption, wrong billing, invalid ZATCA output, tenant cannot operate, data leak | Hotfix within 24 h; on-call paged; founder notified for Pro-and-above tenants |
| Sev-2 | Workflow broken, multi-step workaround required | Fix in next scheduled release |
| Sev-3 | Cosmetic or edge case | Backlog with prioritisation |
| Sev-4 | Nice-to-have or feature request | Product backlog |

Lifecycle: reported, triaged (severity and owner assigned), reproduced, fixed with regression test, verified in staging, closed on release. Any test failure older than two weeks is triaged in the engineering weekly.

## Exploratory testing charters

Use one charter per session, 60 to 90 minutes, one tester.

| Charter | Focus |
|---|---|
| New owner | Fresh tenant, no guidance, reach first invoice |
| Arabic-first advisor | Whole day in RTL, check mirrored layouts and flipped icons |
| Technician on a phone | Clock in with GPS, photos, parts request, offline then reconnect |
| Accountant month-end | Close checklist end to end, including a refund reversal |
| Multi-branch manager | Switch branches, verify data never crosses tenants |
| Kiosk walk-in | Large-button flow on a tablet, no keyboard |

## Test data hygiene

- Reset the sandbox tenant daily.
- Never test against production, even read-only.
- Seeded credentials live in environment configuration only; never in tickets, screenshots, or documents.
- Redact customer names and phone numbers from any bug report attachment.

## Open items

- Confirm who signs the Arabic UX gate when the native reviewer is unavailable.
- Confirm whether hotfix releases require the full ZATCA sandbox run or only the compliance smoke checklist.
- Agree a documented rollback rehearsal cadence (proposed: with each quarterly restore drill).
