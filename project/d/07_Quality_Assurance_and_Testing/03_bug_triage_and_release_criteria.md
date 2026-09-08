# Bug Triage and Release Criteria

| | |
|---|---|
| **Audience** | QA, engineering leads, release managers, support tier 3, product |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_qa_strategy.md](01_qa_strategy.md) · [02_test_cases_by_module.md](02_test_cases_by_module.md) · [../08_Deployment_Maintenance_DevOps/03_observability_and_incident_response.md](../08_Deployment_Maintenance_DevOps/03_observability_and_incident_response.md) · [../10_Customer_Support_and_Experience/01_support_model_and_tiers.md](../10_Customer_Support_and_Experience/01_support_model_and_tiers.md) |

## Summary

This document defines severity levels, the triage workflow, response and fix targets, defect KPIs, release qualification gates, and the current state of the open bugs log carried from the December 2025 and January 2026 QA reports. It is the shared rulebook between QA, engineering, and support.

## Severity definitions

| Severity | Definition | Examples |
|---|---|---|
| Sev-1 | Tenant cannot operate; data corruption; billing wrong; ZATCA invalid; data leak | Login broken, invoice VAT miscalculated, clearance failing, cross-tenant read |
| Sev-2 | Major workflow broken; workaround exists | Job card cannot move to QC through the UI but can via API |
| Sev-3 | Minor issue, edge case, feature ambiguity | Slow PDF export of very large tables |
| Sev-4 | Cosmetic or feature request | Missing `aria-describedby` on a dialog |

QA reports also use Critical, High, Medium, Low buckets; they map to Sev-1 through Sev-4.

## Triage workflow

1. **Intake.** Bug arrives from CI, QA, support (tier 3 escalation), or telemetry. Required fields: steps, expected, actual, environment, tenant, role, screenshots, request id.
2. **Classify.** Assign severity and product area tag (auth, job_card, parts, invoicing_zatca, customer_portal, payments, reporting, mobile_pwa, api, billing, branding).
3. **Reproduce.** QA confirms on staging within one business day (Sev-1 immediately).
4. **Assign.** Engineering lead assigns; Sev-1 pages the on-call engineer and the Tech Lead.
5. **Fix and test.** Regression test written before the fix is merged; two reviewers for billing, ZATCA, auth, or isolation code.
6. **Verify.** QA verifies on staging, then in production after release.
7. **Close.** Support notifies the reporting customer; release notes updated.

## Response and fix targets

| Severity | Detection | Fix target | Release vehicle |
|---|---|---|---|
| Sev-1 | < 1 h post-release | < 8 h (hotfix within 24 h) | Hotfix branch off the release tag |
| Sev-2 | Same day | Next release (two-week minor) | Minor release |
| Sev-3 | | Backlog with prioritisation | Scheduled release |
| Sev-4 | | Backlog | As capacity allows |

## Defect KPIs

| KPI | Target |
|---|---|
| Sev-1 defects per release | 0 |
| Sev-2 defects per release | 2 or fewer |
| Mean time to detect Sev-1 | < 1 h |
| Mean time to fix Sev-1 | < 8 h |
| Defect escape rate | < 5% |
| Flaky-test rate | < 1% |
| Sev-1 incidents per quarter | 1 or fewer |

## Release qualification gates

A release ships only when all eight gates pass:

1. CI green on the release tag.
2. All P0 journeys green in staging.
3. Visual-regression delta reviewed and accepted.
4. Manual Arabic UX sign-off by a native reviewer.
5. ZATCA portal end to end on the sandbox certificate.
6. Performance regression check: no P95 latency degradation above 10%.
7. Security scan: zero high findings; mediums triaged.
8. Release notes published in Arabic and English.

Heightened-risk releases (billing, ZATCA, tenant isolation) additionally require a pre-release smoke test the evening before and a written rollback plan. Cadence: hotfixes any time, minor releases every two weeks, major releases every four weeks (quarterly in the PRD's post-launch schedule).

## Definition of "production ready" used in QA reports

The October 2025 end-to-end report declared the platform approved for deployment on 36 of 36 modules passing with zero critical and zero minor findings. Later reports add: zero 404 and zero 500 responses across all routes, zero TypeScript errors, seeded data present, health endpoints responding, and AI accessibility files served.

## Open bugs log (carried from December 2025 into January 2026)

| Bucket | Item | Status |
|---|---|---|
| Critical | C1: missing `probation_end_date` column on the HR employee profiles endpoint (migration required) | Routed to engineering |
| Critical | C2: service-bays storage failure | Routed to engineering |
| Critical | C3: missing `getExpenses` storage method | Routed to engineering |
| High | Missing API routes for inventory, services, and parts | Open |
| Medium | Phase 14 APIs (loyalty programs, workshop events, AR overlays), analytics aggregations, franchise endpoints | Open |
| Low | OBD diagnostics, campaigns, and SaaS-plan routes; 23 console logs; 4 TODOs; mobile WebSocket reconnection; slow PDF export of large tables; missing `aria-describedby` on dialog content; Vite HMR warning | Open |

The 7 January 2026 system check reported all routes returning without 404 or 500, which indicates the route gaps were closed; the three critical items should be confirmed closed against the current build `[to confirm]`.

## Notable fixed defects

On 19 October 2025 two critical issues (a technicians list failing to render 250 records and broken detail views) were traced to a query function joining query-key arrays that contained filter objects, producing malformed URLs. The fix rewrote the key-to-URL logic to support single-element, query-parameter, and multi-segment patterns. The lesson is recorded in section 13.

## Escalation and communication

- Sev-1: incident channel opened, customer status page updated, support macro for acknowledgement sent within 15 minutes, hourly updates until resolved.
- Sev-2: ticket updated daily; affected customers informed of the workaround.
- Post-incident review within five business days for Sev-1 and Sev-2; every review adds at least one test.

## Open items

- Confirm closure of C1 to C3 and the high-priority route gaps in the current release `[to confirm]`.
- Agree whether the major-release cadence is four-weekly (planning) or quarterly (PRD).
