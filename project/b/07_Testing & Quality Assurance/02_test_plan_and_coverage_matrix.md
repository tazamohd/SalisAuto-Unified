# Test Plan and Coverage Matrix

| | |
|---|---|
| **Audience** | QA engineers, engineering managers, product managers planning hardening sprints |
| **Status** | Draft v1.0 |
| **Last updated** | 2026-09-05 |
| **Related** | [01_test_strategy.md](./01_test_strategy.md), [03_qa_checklists_and_release_gates.md](./03_qa_checklists_and_release_gates.md), `../06_Product & Module Documentation/` |

## Summary

This document turns the strategy into a plan: which journeys are P0, which modules are covered by which test type, what the historical production-readiness reports found, and which known defects remain open. It is the working reference for a QA lead scoping a release or a hardening sprint.

## Critical (P0) journeys

Every P0 journey must have a green Playwright run in staging before any release ships.

| # | Journey | Modules touched | Compliance-sensitive |
|---|---|---|---|
| 1 | Owner signs up a tenant, completes onboarding, logs in next day | Auth, tenant setup, sessions | Yes (isolation) |
| 2 | Service advisor creates a job card from a phone call | Customers, vehicles, job cards | No |
| 3 | Technician opens the job card on mobile, attaches photos, marks complete | Technician PWA, uploads, status workflow | No |
| 4 | Accountant issues a B2B tax invoice; XML signed, QR valid, Fatoora clearance succeeds | Invoicing, ZATCA | Yes |
| 5 | Accountant issues a B2C simplified invoice; XML signed, QR valid, batch report submits | Invoicing, ZATCA | Yes |
| 6 | Customer follows the portal link, sees status, approves quote | Customer portal, tracking link, estimates | No |
| 7 | Customer pays via Mada or Apple Pay; payment reconciles to the invoice | Payments, reconciliation | Yes (PCI scope) |
| 8 | Owner runs end-of-day cash report; numbers match invoices and payments | Reports, finance | Yes (VAT) |

## Coverage matrix by domain

| Domain | Unit | Integration | E2E | Visual | Security scan | Notes |
|---|---|---|---|---|---|---|
| Auth and sessions | Yes | Yes | P0-1 | No | Yes | 2FA via TOTP, session cookies |
| Multi-tenant isolation | Yes | Fuzz suite | Implicit | No | Yes | 100% of tables target |
| Job cards and workflow | Yes | Yes | P0-2, P0-3 | Yes | No | Six customer-visible statuses |
| Vehicles and VIN decode | Yes | Yes | P0-2 | No | No | External NHTSA lookup mocked |
| Inventory and parts | Yes | Yes | No | Yes | No | Barcode via `@zxing/library` |
| Estimates and approvals | Yes | Yes | P0-6 | Yes | No | |
| Invoicing and ZATCA | Yes (golden files) | Yes | P0-4, P0-5 | Yes | Yes | Schema validation gated |
| Payments | Yes | Yes (webhook signatures) | P0-7 | No | Yes | Stripe, PayPal, Mada rails |
| Accounting and reports | Yes | Yes | P0-8 | Yes | No | Trial balance must balance |
| HR and payroll | Yes | Yes | No | No | No | GOSI, leave types |
| Customer portal and PWA | Partial | Yes | P0-6 | Yes | Yes | Tracking link expires in 7 days |
| AI features | Mocked | Contract | No | No | Yes | Keys never present in CI |
| Notifications | Mocked | Yes | No | No | No | Twilio, WhatsApp, email |
| Settings and RBAC | Yes | Yes | No | No | Yes | 24 roles, plan gating |

## Production-readiness report history

| Date | Report | Headline result |
|---|---|---|
| 17 Oct 2025 | Review summary | 0 TypeScript errors, 200+ endpoints with no duplicates, 60+ tables, 39 pages; architect sign-off |
| 17 Oct 2025 | E2E run | 36 of 36 modules PASS, 0 critical, 0 minor; verdict "approved for deployment" |
| 19 Oct 2025 | Bug-fix milestone | Two critical TanStack Query bugs fixed (see below) |
| 26 Dec 2025 | Comprehensive test report | 156+ modules, 320+ tables; three critical API bugs and 17 missing routes surfaced |
| 7 Jan 2026 | System check | 246 unique routes, 215 tested via HTTP, 0 x 404, 0 x 500; minor cleanup only |

The December 2025 health snapshot by area: Auth 100%, Core APIs 72%, DB schema 85%, UI 95%, AI accessibility 100%, Security 98%, overall 78%. The January 2026 check closed most of those gaps.

The October 2025 root cause worth remembering: the technicians list failed to render 250 records and detail views broke, both because the query function joined the query key with a slash and flattened filter objects into the literal string `[object Object]` inside the URL. The fix rewrote the key-to-URL logic to support single-element, query-parameter, and multi-segment patterns.

## Known defects carried forward

Status as of the January 2026 log. Items marked closed should be verified against the current tracker `[to confirm]`.

| ID | Severity | Item | Required action |
|---|---|---|---|
| C1 | Critical | Missing `probation_end_date` column on HR employee profiles | Run the additive migration |
| C2 | Critical | Service-bays storage implementation failing | Debug the storage method |
| C3 | Critical | Missing expenses getter in the storage interface | Add method |
| H1-H3 | High | Missing inventory, services, and parts API routes | Implement or route to modular catalog |
| M1-M5 | Medium | Loyalty programs, workshop events, AR overlays, analytics dashboard, franchises routes | Phase 14 backlog |
| L | Low | 23 stray console logs, 4 TODOs, HMR WebSocket warning, slow PDF export on large tables, missing `aria-describedby` on dialogs | Cleanup sprint |

Performance observations from the same reports: page load under 2 s average, API under 500 ms average, with the HR departments endpoint an outlier at roughly 1.5 s.

## Frontend inventory used for test scoping

| Item | Count |
|---|---|
| Page components | 249 |
| Button elements | 834 |
| Forms | 150+ |
| Cards | 500+ |
| Tables | 100+ |
| `data-testid` hooks | 958+ |

These figures come from the December 2025 inventory and are used to size visual-regression and accessibility sweeps. The product fact sheet quotes 235 UI pages; the difference reflects components versus routed pages.

## AI accessibility files verified

The following public files are checked on every deploy and all passed in the last report: `/robots.txt`, `/.well-known/llms.txt`, `/sitemap.xml`, `/openapi.json`, `/.well-known/openapi.json`, `/.well-known/ai-plugin.json`. Allowed AI crawlers: GPTBot, Google-Extended, anthropic-ai, PerplexityBot, CCBot.

## Defect KPIs

| KPI | Target |
|---|---|
| Sev-1 defects per release | 0 |
| Sev-2 defects per release | 2 or fewer |
| Mean time to detect a Sev-1 after release | under 1 hour |
| Mean time to fix a Sev-1 | under 8 hours |
| Defect escape rate (production bugs / all bugs found) | under 5% |
| Flaky-test rate | under 1% |

## Open items

- Verify which of C1 to C3 and H1 to H3 are closed in the current tracker.
- Confirm the current count of routed pages (235 in the fact sheet, 249 components in the inventory).
- Add P1 journey list once the Year 2 coverage target (75% of P1) is activated.
- Confirm whether the HR departments endpoint has been optimised.
