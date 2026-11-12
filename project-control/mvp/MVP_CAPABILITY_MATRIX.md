# MVP Capability Matrix

Generated: 2026-11-12 from `project-control/MASTER_REGISTRY.json` (generator: `app/scripts/build-registry.mjs`).

## Totals

| Classification | Count | Share |
|---|---:|---:|
| DONE | 159 | 34.4% |
| NEEDS OWNERSHIP FIX | 232 | 50.2% |
| MVP GAP | 12 | 2.6% |
| EXTERNAL DEPENDENCY | 7 | 1.5% |
| POST-MVP | 28 | 6.1% |
| FUTURE | 24 | 5.2% |
| **TOTAL** | **462** | 100% |

## Scope classes

The three words the owner is asked to accept. `MVP` is a step of a frozen journey; `FULL` is in the product but not this MVP (POST_MVP, NOT_FROZEN, FUTURE and EXTERNAL DEPENDENCY all sit here, with the fine class kept beside it); `REFERENCE` is a reference-only surface.

| Scope class | Screens | Share |
|---|---:|---:|
| MVP | 294 | 63.6% |
| FULL | 140 | 30.3% |
| REFERENCE | 28 | 6.1% |

Registry status rungs (source of truth, not reclassified silently):

| Registry status | Count | MVP class mapping |
|---|---:|---|
| PRODUCTION_READY | 29 | DONE |
| TESTED | 63 | DONE |
| DATA_BACKED | 232 | NEEDS OWNERSHIP FIX |
| IMPLEMENTED | 79 | DONE (auth content) or MVP GAP |
| BLOCKED | 31 | EXTERNAL DEPENDENCY or FUTURE |
| REFERENCE_ONLY | 28 | POST-MVP |

Full per-row data: `MVP_SCREEN_CLASSIFICATION.json` (machine-readable) and `MVP_CAPABILITY_MATRIX.csv` (view).

## Capability scope slices (GAP-005, GAP-006, GAP-007)

Screens are attributed by surface, then permission module, then domain; endpoints by their own path namespace where they have one, otherwise by the guard module. The same rule was fixed in the registry generator (`tools/docs/lib/model.mjs`) by MVP-02, so `CAPABILITY_REGISTRY.json` and this table now agree capability by capability — before the fix, `CAP-CUSTOMERAPP` and `CAP-WEBSITE` read zero there and 98 screens sat in `CAP-PLATFORM`. The test `app/tests/mvp-scope-reconciliation.test.ts` asserts the agreement, not just this table.

| Capability | Slice | Scope | Scope class | Screens | Data-backed | Endpoints |
|---|---|---|---|---:|---:|---:|
| CAP-ACCOUNTING | ALL | MVP_REQUIRED | MVP | 40 | 37 | 231 |
| CAP-ACCOUNTING | FUTURE | FUTURE | FULL | 1 | 0 | 0 |
| CAP-AI | ALL | NOT_FROZEN | FULL | 13 | 13 | 42 |
| CAP-AI | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-AI | FUTURE | FUTURE | FULL | 8 | 0 | 0 |
| CAP-BILLING | ALL | MVP_REQUIRED | MVP | 11 | 10 | 60 |
| CAP-BILLING | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 0 | 0 |
| CAP-CRM | ALL | NOT_FROZEN | FULL | 25 | 25 | 111 |
| CAP-CRM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-CUSTOMERAPP | ADJACENT | NOT_FROZEN | FULL | 4 | 4 | 6 |
| CAP-CUSTOMERAPP | JOURNEY | MVP_REQUIRED | MVP | 7 | 6 | 15 |
| CAP-CUSTOMERS | ALL | MVP_REQUIRED | MVP | 5 | 5 | 31 |
| CAP-DESIGNSYSTEM | REFERENCE | REFERENCE_ONLY | REFERENCE | 28 | 0 | 0 |
| CAP-GOVERNANCE | ALL | MVP_REQUIRED | MVP | 8 | 8 | 71 |
| CAP-HR | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-HR | HR_ADMIN | NOT_FROZEN | FULL | 5 | 5 | 63 |
| CAP-HR | MINIMUM_MECHANICS | MVP_REQUIRED | MVP | 12 | 12 | 48 |
| CAP-HR | PAYROLL | POST_MVP | FULL | 3 | 3 | 19 |
| CAP-IDENTITY | AUTH | MVP_REQUIRED | MVP | 30 | 3 | 23 |
| CAP-INVENTORY | ALL | MVP_REQUIRED | MVP | 11 | 11 | 66 |
| CAP-PLATFORM | CORE | MVP_REQUIRED | MVP | 50 | 46 | 247 |
| CAP-PLATFORM | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-PLATFORM | FUTURE | FUTURE | FULL | 5 | 0 | 0 |
| CAP-PORTALS | ALL | MVP_REQUIRED | MVP | 38 | 38 | 17 |
| CAP-PORTALS | NATIVE | NOT_FROZEN | FULL | 2 | 0 | 0 |
| CAP-PROCUREMENT | ALL | MVP_REQUIRED | MVP | 15 | 15 | 38 |
| CAP-REPORTING | ALL | NOT_FROZEN | FULL | 18 | 17 | 5 |
| CAP-VEHICLES | ALL | MVP_REQUIRED | MVP | 14 | 14 | 135 |
| CAP-VEHICLES | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 3 | 0 | 0 |
| CAP-VEHICLES | FUTURE | FUTURE | FULL | 2 | 0 | 0 |
| CAP-WEBSITE | ACQUISITION_ENTRY | MVP_REQUIRED | MVP | 4 | 1 | 2 |
| CAP-WEBSITE | MARKETING_CONTENT | NOT_FROZEN | FULL | 39 | 2 | 0 |
| CAP-WORKSHOP | ALL | MVP_REQUIRED | MVP | 49 | 49 | 281 |
| CAP-WORKSHOP | EXTERNAL | EXTERNAL_DEPENDENCY | FULL | 1 | 1 | 0 |
| CAP-WORKSHOP | FUTURE | FUTURE | FULL | 1 | 0 | 0 |

## Reconciliation

Screens: 462 of 462 attributed. Endpoints: 1511 of 1511. Both are asserted by `app/tests/mvp-scope-reconciliation.test.ts`; a screen or endpoint that maps nowhere fails this script before it writes.

| Surface | Screens | Capability | Attributed |
|---|---:|---|---:|
| auth | 30 | CAP-IDENTITY | 30 |
| public | 43 | CAP-WEBSITE | 43 |
| customer-app | 11 | CAP-CUSTOMERAPP | 11 |
| reference | 28 | CAP-DESIGNSYSTEM | 28 |

