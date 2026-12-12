# MVP Capability Matrix

Generated: 2026-12-09 from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).

## Totals

| Classification | Count | Share |
|---|---:|---:|
| DONE | 360 | 76.4% |
| NEEDS OWNERSHIP FIX | 50 | 10.6% |
| MVP GAP | 0 | 0.0% |
| EXTERNAL DEPENDENCY | 9 | 1.9% |
| POST-MVP | 28 | 5.9% |
| FUTURE | 24 | 5.1% |
| **TOTAL** | **471** | 100% |

## Scope classes

The three words the owner is asked to accept. `MVP` is a step of a frozen journey; `FULL` is in the product but not this MVP (POST_MVP, NOT_FROZEN, FUTURE and EXTERNAL DEPENDENCY all sit here, with the fine class kept beside it); `REFERENCE` is a reference-only surface.

| Scope class | Screens | Share |
|---|---:|---:|
| MVP | 303 | 64.3% |
| FULL | 140 | 29.7% |
| REFERENCE | 28 | 5.9% |

Registry status rungs (source of truth, not reclassified silently):

| Registry status | Count | MVP class mapping |
|---|---:|---|
| PRODUCTION_READY | 321 | DONE |
| TESTED | 3 | DONE |
| DATA_BACKED | 50 | NEEDS OWNERSHIP FIX |
| IMPLEMENTED | 36 | DONE (auth content) or MVP GAP |
| BLOCKED | 33 | EXTERNAL DEPENDENCY or FUTURE |
| REFERENCE_ONLY | 28 | POST-MVP |

Full per-row data: `MVP_SCREEN_CLASSIFICATION.json` (machine-readable) and `MVP_CAPABILITY_MATRIX.csv` (view).

## Capability scope slices (GAP-005, GAP-006, GAP-007)

Screens are attributed by surface, then permission module, then domain; endpoints by their own path namespace where they have one, then by the identity domain (`auth`, which owns no permission module), otherwise by the guard module. The same rule was fixed in the registry generator (`tools/docs/lib/model.mjs`) by MVP-02, so `CAPABILITY_REGISTRY.json` and this table now agree capability by capability — before the fix, `CAP-CUSTOMERAPP` and `CAP-WEBSITE` read zero there and 98 screens sat in `CAP-PLATFORM`. The test `app/tests/mvp-scope-reconciliation.test.ts` asserts the agreement, not just this table.

| Capability | Slice | Scope | Scope class | Screens | Data-backed | Endpoints |
|---|---|---|---|---:|---:|---:|
| CAP-ACCOUNTING | ALL | MVP_REQUIRED | MVP | 42 | 42 | 251 |
| CAP-ACCOUNTING | FUTURE | FUTURE | FULL | 1 | 0 | 0 |
| CAP-AI | ALL | NOT_FROZEN | FULL | 13 | 13 | 51 |
| CAP-AI | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-AI | FUTURE | FUTURE | FULL | 8 | 0 | 0 |
| CAP-BILLING | ALL | MVP_REQUIRED | MVP | 12 | 12 | 60 |
| CAP-BILLING | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-CRM | ALL | NOT_FROZEN | FULL | 25 | 25 | 114 |
| CAP-CRM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-CUSTOMERAPP | ADJACENT | NOT_FROZEN | FULL | 4 | 4 | 6 |
| CAP-CUSTOMERAPP | JOURNEY | MVP_REQUIRED | MVP | 7 | 7 | 17 |
| CAP-CUSTOMERS | ALL | MVP_REQUIRED | MVP | 5 | 5 | 34 |
| CAP-DESIGNSYSTEM | REFERENCE | REFERENCE_ONLY | REFERENCE | 28 | 0 | 0 |
| CAP-GOVERNANCE | ALL | MVP_REQUIRED | MVP | 8 | 8 | 72 |
| CAP-HR | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-HR | HR_ADMIN | NOT_FROZEN | FULL | 5 | 5 | 63 |
| CAP-HR | MINIMUM_MECHANICS | MVP_REQUIRED | MVP | 12 | 12 | 48 |
| CAP-HR | PAYROLL | POST_MVP | FULL | 3 | 3 | 19 |
| CAP-IDENTITY | AUTH | MVP_REQUIRED | MVP | 30 | 14 | 47 |
| CAP-INVENTORY | ALL | MVP_REQUIRED | MVP | 13 | 13 | 75 |
| CAP-PLATFORM | CORE | MVP_REQUIRED | MVP | 50 | 50 | 236 |
| CAP-PLATFORM | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-PLATFORM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-PORTALS | ALL | MVP_REQUIRED | MVP | 40 | 40 | 17 |
| CAP-PORTALS | NATIVE | NOT_FROZEN | FULL | 2 | 0 | 0 |
| CAP-PROCUREMENT | ALL | MVP_REQUIRED | MVP | 17 | 17 | 40 |
| CAP-REPORTING | ALL | NOT_FROZEN | FULL | 18 | 18 | 5 |
| CAP-VEHICLES | ALL | MVP_REQUIRED | MVP | 14 | 14 | 135 |
| CAP-VEHICLES | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 3 | 0 | 0 |
| CAP-VEHICLES | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-WEBSITE | ACQUISITION_ENTRY | MVP_REQUIRED | MVP | 4 | 4 | 2 |
| CAP-WEBSITE | MARKETING_CONTENT | NOT_FROZEN | FULL | 39 | 3 | 0 |
| CAP-WORKSHOP | ALL | MVP_REQUIRED | MVP | 49 | 49 | 286 |
| CAP-WORKSHOP | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-WORKSHOP | FUTURE | FUTURE | FULL | 1 | 0 | 0 |

## Reconciliation

Screens: 471 of 471 attributed. Endpoints: 1578 of 1578. Both are asserted by `app/tests/mvp-scope-reconciliation.test.ts`; a screen or endpoint that maps nowhere fails this script before it writes.

| Surface | Screens | Capability | Attributed |
|---|---:|---|---:|
| auth | 30 | CAP-IDENTITY | 30 |
| public | 43 | CAP-WEBSITE | 43 |
| customer-app | 11 | CAP-CUSTOMERAPP | 11 |
| reference | 28 | CAP-DESIGNSYSTEM | 28 |

