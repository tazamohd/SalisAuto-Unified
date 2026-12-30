# MVP Capability Matrix

Generated: 2026-12-29 from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).

## Totals

| Classification | Count | Share |
|---|---:|---:|
| DONE | 412 | 84.1% |
| NEEDS OWNERSHIP FIX | 0 | 0.0% |
| MVP GAP | 17 | 3.5% |
| EXTERNAL DEPENDENCY | 9 | 1.8% |
| POST-MVP | 28 | 5.7% |
| FUTURE | 24 | 4.9% |
| **TOTAL** | **490** | 100% |

## Scope classes

The three words the owner is asked to accept. `MVP` is a step of a frozen journey; `FULL` is in the product but not this MVP (POST_MVP, NOT_FROZEN, FUTURE and EXTERNAL DEPENDENCY all sit here, with the fine class kept beside it); `REFERENCE` is a reference-only surface.

| Scope class | Screens | Share |
|---|---:|---:|
| MVP | 323 | 65.9% |
| FULL | 139 | 28.4% |
| REFERENCE | 28 | 5.7% |

Registry status rungs (source of truth, not reclassified silently):

| Registry status | Count | MVP class mapping |
|---|---:|---|
| PRODUCTION_READY | 372 | DONE |
| TESTED | 4 | DONE |
| DATA_BACKED | 0 | NEEDS OWNERSHIP FIX |
| IMPLEMENTED | 45 | DONE (auth content) or MVP GAP |
| BLOCKED | 33 | EXTERNAL DEPENDENCY or FUTURE |
| REFERENCE_ONLY | 28 | POST-MVP |

Full per-row data: `MVP_SCREEN_CLASSIFICATION.json` (machine-readable) and `MVP_CAPABILITY_MATRIX.csv` (view).

## Capability scope slices (GAP-005, GAP-006, GAP-007)

Screens are attributed by surface, then permission module, then domain; endpoints by their own path namespace where they have one, then by the identity domain (`auth`, which owns no permission module), otherwise by the guard module. The same rule was fixed in the registry generator (`tools/docs/lib/model.mjs`) by MVP-02, so `CAPABILITY_REGISTRY.json` and this table now agree capability by capability — before the fix, `CAP-CUSTOMERAPP` and `CAP-WEBSITE` read zero there and 98 screens sat in `CAP-PLATFORM`. The test `app/tests/mvp-scope-reconciliation.test.ts` asserts the agreement, not just this table.

| Capability | Slice | Scope | Scope class | Screens | Data-backed | Endpoints |
|---|---|---|---|---:|---:|---:|
| CAP-ACCOUNTING | ALL | MVP_REQUIRED | MVP | 44 | 44 | 255 |
| CAP-ACCOUNTING | FUTURE | FUTURE | FULL | 1 | 0 | 0 |
| CAP-AI | ALL | NOT_FROZEN | FULL | 13 | 13 | 51 |
| CAP-AI | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-AI | FUTURE | FUTURE | FULL | 8 | 0 | 0 |
| CAP-BILLING | ALL | MVP_REQUIRED | MVP | 13 | 12 | 93 |
| CAP-BILLING | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-CRM | ALL | NOT_FROZEN | FULL | 25 | 25 | 117 |
| CAP-CRM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-CUSTOMERAPP | ADJACENT | NOT_FROZEN | FULL | 4 | 4 | 6 |
| CAP-CUSTOMERAPP | JOURNEY | MVP_REQUIRED | MVP | 7 | 7 | 24 |
| CAP-CUSTOMERS | ALL | MVP_REQUIRED | MVP | 5 | 5 | 41 |
| CAP-DESIGNSYSTEM | REFERENCE | REFERENCE_ONLY | REFERENCE | 28 | 0 | 0 |
| CAP-GOVERNANCE | ALL | MVP_REQUIRED | MVP | 8 | 8 | 72 |
| CAP-HR | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-HR | HR_ADMIN | NOT_FROZEN | FULL | 4 | 4 | 83 |
| CAP-HR | MINIMUM_MECHANICS | MVP_REQUIRED | MVP | 14 | 14 | 68 |
| CAP-HR | PAYROLL | POST_MVP | FULL | 3 | 3 | 20 |
| CAP-IDENTITY | AUTH | MVP_REQUIRED | MVP | 30 | 14 | 51 |
| CAP-INVENTORY | ALL | MVP_REQUIRED | MVP | 13 | 13 | 78 |
| CAP-PLATFORM | CORE | MVP_REQUIRED | MVP | 53 | 51 | 278 |
| CAP-PLATFORM | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-PLATFORM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-PORTALS | ALL | MVP_REQUIRED | MVP | 42 | 42 | 19 |
| CAP-PORTALS | NATIVE | NOT_FROZEN | FULL | 2 | 0 | 0 |
| CAP-PROCUREMENT | ALL | MVP_REQUIRED | MVP | 19 | 19 | 44 |
| CAP-REPORTING | ALL | NOT_FROZEN | FULL | 18 | 18 | 5 |
| CAP-VEHICLES | ALL | MVP_REQUIRED | MVP | 14 | 14 | 139 |
| CAP-VEHICLES | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 3 | 0 | 0 |
| CAP-VEHICLES | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-WEBSITE | ACQUISITION_ENTRY | MVP_REQUIRED | MVP | 4 | 4 | 2 |
| CAP-WEBSITE | MARKETING_CONTENT | NOT_FROZEN | FULL | 39 | 3 | 0 |
| CAP-WORKSHOP | ALL | MVP_REQUIRED | MVP | 57 | 50 | 338 |
| CAP-WORKSHOP | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-WORKSHOP | FUTURE | FUTURE | FULL | 1 | 0 | 0 |

## Reconciliation

Screens: 490 of 490 attributed. Endpoints: 1784 of 1784. Both are asserted by `app/tests/mvp-scope-reconciliation.test.ts`; a screen or endpoint that maps nowhere fails this script before it writes.

| Surface | Screens | Capability | Attributed |
|---|---:|---|---:|
| auth | 30 | CAP-IDENTITY | 30 |
| public | 43 | CAP-WEBSITE | 43 |
| customer-app | 11 | CAP-CUSTOMERAPP | 11 |
| reference | 28 | CAP-DESIGNSYSTEM | 28 |

