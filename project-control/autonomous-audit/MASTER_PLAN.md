# Version 2 integration notice
Read V2_INTEGRATION.md and IMPLEMENTATION_PACKAGE_REGISTER.csv before executing. The 60 task briefs and independent review/correction prompts supplement this file. Where progression rules differ, use the v2 precedence rules.

# SALIS Master Programme | 6 December 2026

## Purpose
Complete the approved SalisAuto MVP, correct defects, independently certify the release, and establish a separate provider-independent Mission Control plane. This is a planning package, not runtime evidence.

## Sources and reconciliation
Four distinct files: first audit/execution export, Mission Control export, expanded audit/execution export, and quality workspace/MVP export. An additional uploaded copy is byte-identical to the expanded audit. The expanded audit is the canonical detailed transcript; the original shorter export is supporting evidence. Preserve original IDs and corrected priorities (6 P0, 17 P1, 4 P2). Historical workspace reports 20 certification gates, repository 14 gates, 15 production criteria; original audit 17 checklist gates plus 11 additional checks. Do not equate these; retrieve authoritative definitions and map overlaps. The exact ROAD-01–16 and MVP-001–022 definitions are not included in the exported page summary. No current repository or production tests were performed.

## Scope
Garage, Spare Parts v1 and network, client app/public portal, garage-scoped technicians, basic fleet contracts/memberships and basic insurance, plus essential Mini ERP, CRM, HR, Accounting, Sales, Marketing Hub, AI, Customer Service, Administration, BI/reporting, Procurement and Inventory. Full Fleet, full Insurance, standalone mechanics marketplace and Rental are future scope.

## Execution waves and exit criteria
| Wave | Outcome | Exit evidence |
|---|---|---|
| W00 | Inventory, recover work, scope and baseline | Current SHAs, clean isolated worktree, scope matrix |
| W01 | Security, deployment and P0 containment | Credential rotation evidence, incident disposition, isolated staging, deployment identity |
| W02 | Auth, RBAC, canonical identities, data integrity | Multi-tenant negative tests, migration and reconciliation |
| W03 | Garage lifecycle | Reception through repair/QC/delivery with approval evidence |
| W04 | Spare Parts, inventory, procurement | RFQ to receipt, returns, stock reconciliation |
| W05 | Finance | Balanced postings, approvals, invoice/payment reconciliation |
| W06 | Shared modules | Scope-approved workflows and cross-module tests |
| W07 | Customer channels | Mobile/portal journey with secure data and notifications |
| W08 | Basic Fleet and Insurance | Contract, payer, claims and approval flows |
| W09 | UX, localization, accessibility | Screen checklist and visual regression |
| W10 | Integrations, performance, reliability | Sandbox contract tests and restoration |
| W11 | Cross-role and cross-module E2E | All required scenarios evidence-backed |
| W12 | Negative impact remediation | Regressions resolved or explicitly blocked |
| W13 | Independent release candidate regression | Tests/gates tied to candidate SHA |
| W14 | Release certification | Owner GO only after mandatory gates pass |

Run independent dependency-ready tasks concurrently; serialize shared invariants/migrations. Mission Control should begin with registry, logs, checkpoints and adapters in parallel, not become a release prerequisite. See MASTER_EXECUTION_PROMPT.md for the detailed task lifecycle and control rules.

## Metrics
December 1 reported snapshot: 471/471 rendering, 357/471 wired, 321/410 production-ready classification, 1366/1561 endpoints with matched tests, 60/106 lifecycle transitions, 416/860 FK-backed relationships, 13/15 production criteria, 11/14 release gates. December 5 reported audit: 236 screens, 185 APIs, 600 audit records, 29 datasets, 11 write experiments, 16 original findings decomposed into 27 tracked items. No new verified closures. Do not sum overlapping gaps. Compute MVP and full product separately: verified mandatory capabilities / approved mandatory capabilities; unknown/blocked/untested remain in denominator. Report executed test coverage separately. No invented percentages.

## Evidence and final decision
Every task requires source, environment, SHA, role, reproduction, expected/actual behavior, root cause, smallest fix, changed files, reviewer, tests, impact checks, commit, remote CI and deployment evidence where applicable. All mandatory certification gates must pass and owner must authorize release. Baseline decision: NO-GO pending verification. Use the task and scenario registers as initial queues; enrich each with task-specific evidence before closure.
