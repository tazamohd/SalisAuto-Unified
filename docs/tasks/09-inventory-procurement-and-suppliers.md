# 09 — Inventory, procurement & suppliers

[Master index](README.md) · [Shared rules](00-SHARED-RULES.md)

Parts requests/quotes, purchase orders, receiving, stock movement and supplier communications/performance.

**11 tasks.** Topic grouping only; all original dependencies and authorization requirements apply.

## Task index

| ID | Priority | Task |
|---|---|---|
| [BOARD-016](09-inventory-procurement-and-suppliers.md#board-016) | P2 | Port and verify Inventory |
| [BOARD-017](09-inventory-procurement-and-suppliers.md#board-017) | P2 | Port and verify PartsQuotes |
| [BOARD-018](09-inventory-procurement-and-suppliers.md#board-018) | P2 | Port and verify PurchaseOrder |
| [BOARD-019](09-inventory-procurement-and-suppliers.md#board-019) | P2 | Port and verify Suppliers |
| [BOARD-020](09-inventory-procurement-and-suppliers.md#board-020) | P2 | Port and verify SupplierBills |
| [BOARD-051](09-inventory-procurement-and-suppliers.md#board-051) | P2 | Port and verify PartsRequest |
| [BOARD-069](09-inventory-procurement-and-suppliers.md#board-069) | P2 | Port and verify PartDetail |
| [BOARD-070](09-inventory-procurement-and-suppliers.md#board-070) | P2 | Port and verify GoodsReceipt |
| [LIVE-D10](09-inventory-procurement-and-suppliers.md#live-d10) | P2 | Supplier performance has no visible supporting records |
| [API-031](09-inventory-procurement-and-suppliers.md#api-031) | P2 | Supplier messaging |
| [API-041](09-inventory-procurement-and-suppliers.md#api-041) | P2 | Inventory movement ledger |

### Cross-section prerequisites — derived navigation only

These are the existing direct task dependencies outside this section. This list adds no requirements and does not replace each card's dependency field.

| Prerequisite | Home section |
|---|---|
| [REM-T00](01-repository-baseline-and-recovery.md#rem-t00) | 01 — Repository baseline & recovery |
| [REM-T04](02-engineering-ci-and-test-foundations.md#rem-t04) | 02 — Engineering, CI & test foundations |
| [REM-T05](06-data-provenance-and-demo-policy.md#rem-t05) | 06 — Data provenance & demo-write policy |
| [REM-T13](05-design-system-navigation-and-localization.md#rem-t13) | 05 — Design system, navigation & localization |
| [REM-T14](05-design-system-navigation-and-localization.md#rem-t14) | 05 — Design system, navigation & localization |
| [REM-T18](06-data-provenance-and-demo-policy.md#rem-t18) | 06 — Data provenance & demo-write policy |
| [SET-001](05-design-system-navigation-and-localization.md#set-001) | 05 — Design system, navigation & localization |
| [SET-002](05-design-system-navigation-and-localization.md#set-002) | 05 — Design system, navigation & localization |
| [SET-004](05-design-system-navigation-and-localization.md#set-004) | 05 — Design system, navigation & localization |
| [SET-006](05-design-system-navigation-and-localization.md#set-006) | 05 — Design system, navigation & localization |
| [SET-007](05-design-system-navigation-and-localization.md#set-007) | 05 — Design system, navigation & localization |
| [SET-010](05-design-system-navigation-and-localization.md#set-010) | 05 — Design system, navigation & localization |
| [FIX-005](05-design-system-navigation-and-localization.md#fix-005) | 05 — Design system, navigation & localization |
| [FIX-014](05-design-system-navigation-and-localization.md#fix-014) | 05 — Design system, navigation & localization |
| [BOARD-076](05-design-system-navigation-and-localization.md#board-076) | 05 — Design system, navigation & localization |
| [BOARD-077](05-design-system-navigation-and-localization.md#board-077) | 05 — Design system, navigation & localization |

## Full original task cards

### BOARD-016

**Port and verify Inventory**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-016

Candidate: `Inventory` `/inventory`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-017

**Port and verify PartsQuotes**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-017

Candidate: `PartsNetwork.Quotations`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-018

**Port and verify PurchaseOrder**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-018

Candidate: `PurchaseOrder` `/purchase-order`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-019

**Port and verify Suppliers**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-019

Candidate: `Suppliers` `/suppliers`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-020

**Port and verify SupplierBills**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-020

Candidate: `Accounts-Payable` `/accounts-payable`. Identity: counterpart reported. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-051

**Port and verify PartsRequest**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-051

Candidate: `PartsNetwork.SendRequest`. Identity: identity unresolved. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-069

**Port and verify PartDetail**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-069

Candidate: inventory. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### BOARD-070

**Port and verify GoodsReceipt**

- Priority / suggested owner: P2 / Unassigned
- Status: Proposed — scope dependent
- Workstream / phase: Design port / 3
- Dependencies: SET-001; SET-002; SET-004; REM-T00; SET-006; SET-007; SET-010; FIX-014; BOARD-076; BOARD-077; FIX-005; REM-T04; REM-T05; REM-T13; REM-T14
- Source: DESIGN; OLD-TASKS BOARD-070

Candidate: purchasing. Identity: net-new proposed; confirm overlap. Historical report: Not assessed in this review.

Acceptance: Apply the shared board acceptance checklist below. Confirm identity before implementation; inspect existing work and implement only remaining gaps. Close all applicable required follow-ups or link approved deviations.

- [ ] Evidence and closure disposition recorded.

### LIVE-D10

**Supplier performance has no visible supporting records**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Live finding / Product correctness
- Dependencies: REM-T00; REM-T18
- Source: LIVE §D10

- /supplier-portal shows no orders/deliveries, zero revenue, and 0.0 rating, yet 2.4-day average delivery, 96% on-time rate, and 98% fulfillment.
- Expected: explain sample metrics or show unavailable rather than unsupported performance claims.
- Priority: P2. No conclusion about hidden historical data is possible from this view alone.

Acceptance: Trace supplier metrics to supporting records; distinguish explained historical/sample metrics from unavailable data; empty-state metrics do not imply unsupported performance.

- [ ] Evidence and closure disposition recorded.

### API-031

**Supplier messaging**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /supplier-portal. Related board tasks (coordinate; identity must be confirmed): BOARD-019.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

### API-041

**Inventory movement ledger**

- Priority / suggested owner: P2 / Unassigned
- Status: Open
- Workstream / phase: Capability disposition / API/product scope
- Dependencies: REM-T00; REM-T05; REM-T18
- Source: LIVE unavailable-feature table and page inventory

Observed unavailable/partial in the deployed demo, not proof of missing repository implementation. Routes: /inventory-reports. Related board tasks (coordinate; identity must be confirmed): none confirmed.

Acceptance: Reproduce on the identified build and role; record data mode and expected scope. If authorized for the target release, identify and connect the real contract/API/provider, then verify the named capability with permissions, tenant boundaries, loading/error behavior and persistence or source-backed output as applicable. If intentionally unavailable, record a named product disposition and truthful not-configured UI; do not enable fabricated success.

- [ ] Evidence and closure disposition recorded.

