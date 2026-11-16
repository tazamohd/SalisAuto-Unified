<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/scenarios.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - project-control/GOLDEN_PATHS.json
       - app/e2e/**
-->

# Golden paths

**Status:** GENERATED · **Sources as of:** 2026-11-17

23 end-to-end journeys, each a browser test that walks the whole path and asserts the content at every step. Status below is the **last recorded run**, from `project-control/GOLDEN_PATHS.json` — it is a measurement, not a claim this documentation makes.

| # | Journey | Spec | Last recorded status |
| --- | --- | --- | --- |
| 1 | New customer to paid invoice | `app/null` | **UNWRITTEN** |
| 2 | Existing customer service | `app/null` | **UNWRITTEN** |
| 3 | Mobile customer booking | `app/null` | **UNWRITTEN** |
| 4 | Technician job completion | `app/null` | **UNWRITTEN** |
| 5 | Customer estimate approval | `app/null` | **UNWRITTEN** |
| 6 | Parts procurement | `app/null` | **UNWRITTEN** |
| 7 | Inventory receiving | `app/null` | **UNWRITTEN** |
| 8 | Inventory consumption | `app/null` | **UNWRITTEN** |
| 9 | Supplier order | `app/null` | **UNWRITTEN** |
| 10 | CRM lead conversion | `app/null` | **UNWRITTEN** |
| 11 | Insurance claim | `app/null` | **UNWRITTEN** |
| 12 | Fleet contract | `app/null` | **UNWRITTEN** |
| 13 | Loan workflow | `app/null` | **UNWRITTEN** |
| 14 | Employee onboarding | `app/null` | **UNWRITTEN** |
| 15 | Organization / branch setup | `app/null` | **UNWRITTEN** |
| 16 | User invitation + RBAC | `app/null` | **UNWRITTEN** |
| 17 | Accounting reconciliation | `app/null` | **UNWRITTEN** |
| 18 | Report generation | `app/null` | **UNWRITTEN** |
| 19 | Customer portal | `app/null` | **UNWRITTEN** |
| 20 | Technician portal | `app/null` | **UNWRITTEN** |
| 21 | Supplier portal | `app/null` | **UNWRITTEN** |
| 22 | Call center | `app/null` | **UNWRITTEN** |
| 23 | Kiosk | `app/null` | **UNWRITTEN** |

## Why these and not others

A golden path is a journey whose failure means the product is unusable for somebody, not merely degraded. They are the paths that get run before a release and the ones an incident is measured against. A journey that is nice to have is a test; a journey a garage cannot operate without is a golden path.
