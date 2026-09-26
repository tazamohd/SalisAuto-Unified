<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/architecture.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/entities/*.ts
       - packages/contract/src/rules/*.ts
-->

# State machines

**Status:** GENERATED · **Sources as of:** 2026-09-26

## What is and is not declared

38 lifecycles exist in the contract. **10 declares a machine-readable transition table**; the other 28 declare a set of states with no table of legal moves.

That distinction matters more than it looks. Where a transition table exists, an illegal move is refused by a single guard that every caller goes through. Where only a state enum exists, the legal moves are whatever the route handlers happen to check — which may be complete, may be partial, and cannot be verified by reading one file. Drawing a confident diagram for those would assert a guarantee the code does not make, so this document shows their states and names what actually guards them.

## budget — `BUDGET_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/budget.ts` · 4 states, 5 legal transitions

The budget state machine. A transition not listed here is refused with 422.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> approved
  submitted --> draft
  approved --> closed
  closed --> [*]
```

| From | To |
| --- | --- |
| `draft` | `submitted` |
| `submitted` | `approved` |
| `submitted` | `draft` |
| `approved` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `COMPLIANCE_OBLIGATION_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 8 legal transitions

Work starts, and the duty is met or formally waived. A met or waived obligation can be reopened — a renewed licence that was refused, a waiver withdrawn — but it cannot jump from met to waived or back without passing through `open` again, so the history shows the reopening.

```mermaid
stateDiagram-v2
  open --> in_progress
  open --> met
  open --> waived
  in_progress --> open
  in_progress --> met
  in_progress --> waived
  met --> open
  waived --> open
```

| From | To |
| --- | --- |
| `open` | `in_progress` |
| `open` | `met` |
| `open` | `waived` |
| `in_progress` | `open` |
| `in_progress` | `met` |
| `in_progress` | `waived` |
| `met` | `open` |
| `waived` | `open` |

Terminal states: none. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `NONCONFORMITY_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 5 states, 7 legal transitions

The CAPA loop. An action that proves ineffective sends the record back to investigation; verification that fails sends it back to action. Closing is only possible from `verified` — an unverified corrective action is exactly what an ISO 9001 auditor looks for — and a closed record stays closed: a recurrence is a new nonconformity, so the register keeps both.

```mermaid
stateDiagram-v2
  raised --> investigating
  investigating --> action
  action --> verified
  action --> investigating
  verified --> closed
  verified --> action
  closed --> [*]
```

| From | To |
| --- | --- |
| `raised` | `investigating` |
| `investigating` | `action` |
| `action` | `verified` |
| `action` | `investigating` |
| `verified` | `closed` |
| `verified` | `action` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `WASTE_DISPOSAL_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 5 legal transitions

Arranged, collected by the licensed carrier, and confirmed when the carrier's signed manifest (the disposal certificate) comes back. The server also requires a collection date to enter `collected` and a manifest reference to enter `confirmed` — a disposal "confirmed" with no manifest is exactly the undocumented disposal this register exists to expose.

```mermaid
stateDiagram-v2
  pending_collection --> collected
  pending_collection --> cancelled
  collected --> confirmed
  cancelled --> [*]
  confirmed --> [*]
```

| From | To |
| --- | --- |
| `pending_collection` | `collected` |
| `pending_collection` | `cancelled` |
| `collected` | `confirmed` |
| `confirmed` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `confirmed`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `SAFETY_INCIDENT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 5 legal transitions

Reported, investigated, corrective actions taken, closed. Actions that turn out not to address the cause return it to investigation. Closed is final: a recurrence is a new incident.

```mermaid
stateDiagram-v2
  reported --> investigating
  investigating --> actions
  actions --> closed
  actions --> investigating
  closed --> [*]
```

| From | To |
| --- | --- |
| `reported` | `investigating` |
| `investigating` | `actions` |
| `actions` | `closed` |
| `actions` | `investigating` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `CALIBRATION_EQUIPMENT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 3 states, 5 legal transitions

Taken out of service and returned; retired for good.

```mermaid
stateDiagram-v2
  active --> out_of_service
  active --> retired
  out_of_service --> active
  out_of_service --> retired
  retired --> [*]
```

| From | To |
| --- | --- |
| `active` | `out_of_service` |
| `active` | `retired` |
| `out_of_service` | `active` |
| `out_of_service` | `retired` |
| `retired` | _terminal_ |

Terminal states: `retired`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## compliance — `CONTRACT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 5 legal transitions

Drafted, signed (active), and ended — by running its term (expired) or by one side ending it early (terminated). Both ends are final: a renewal is a new contract, so the register keeps each term's value and dates. A draft that is never signed is deleted, not terminated.

```mermaid
stateDiagram-v2
  draft --> active
  active --> expired
  active --> terminated
  expired --> [*]
  terminated --> [*]
```

| From | To |
| --- | --- |
| `draft` | `active` |
| `active` | `expired` |
| `active` | `terminated` |
| `expired` | _terminal_ |
| `terminated` | _terminal_ |

Terminal states: `expired`, `terminated`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## hr — `TIMESHEET_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 4 states, 7 legal transitions

Which status a timesheet may move to from each. The decided statuses keep the freedom HR has always had among themselves; the new rules are only that nothing moves *into* `open`, and `open` leaves only to `submitted`. Enforced server-side by the `timesheets` writer and by the clock routes.

```mermaid
stateDiagram-v2
  open --> submitted
  submitted --> approved
  submitted --> rejected
  approved --> submitted
  approved --> rejected
  rejected --> submitted
  rejected --> approved
```

| From | To |
| --- | --- |
| `open` | `submitted` |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `approved` | `submitted` |
| `approved` | `rejected` |
| `rejected` | `submitted` |
| `rejected` | `approved` |

Terminal states: none. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## jobCard — `JOB_STAGE_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/jobCard.ts` · 8 states, 10 legal transitions

The stage machine. A transition not listed here is refused with 422 — the client's stepper is a convenience, this is the rule.

```mermaid
stateDiagram-v2
  checkin --> inspection
  inspection --> estimate
  estimate --> repair
  estimate --> inspection
  repair --> qc
  qc --> delivery
  qc --> repair
  delivery --> invoiced
  invoiced --> closed
  closed --> [*]
```

| From | To |
| --- | --- |
| `checkin` | `inspection` |
| `inspection` | `estimate` |
| `estimate` | `repair` |
| `estimate` | `inspection` |
| `repair` | `qc` |
| `qc` | `delivery` |
| `qc` | `repair` |
| `delivery` | `invoiced` |
| `invoiced` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## reorder — `REORDER_RULE_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/reorder.ts` · 2 states, 2 legal transitions

Every allowed move. Anything absent is refused server-side (`writers.ts`); staying in the same status is not a transition and is always allowed.

```mermaid
stateDiagram-v2
  active --> paused
  paused --> active
```

| From | To |
| --- | --- |
| `active` | `paused` |
| `paused` | `active` |

Terminal states: none. Enforced by `canTransition` via `checkStageTransition` in `packages/contract/src/rules/workshop.ts`.

## Lifecycles with states but no declared transition table

### appointment — `appointmentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/appointment.ts`

States: `confirmed` · `awaiting` · `no-show` · `cancelled` · `completed`

Guarded by: `overlaps` (packages/contract/src/rules/workshop.ts).

### crm — `crmTaskStatus`

**STATE SET ONLY** · `packages/contract/src/entities/crm.ts`

States: `todo` · `in_progress` · `done`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### declined-job — `declinedJobStatus`

**STATE SET ONLY** · `packages/contract/src/entities/declined-job.ts`

States: `declined` · `follow_up_scheduled` · `contacted` · `reconsidering` · `approved_later` · `permanently_declined` · `expired`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### estimate — `estimateStatus`

**STATE SET ONLY** · `packages/contract/src/entities/estimate.ts`

States: `draft` · `sent` · `approved` · `rejected` · `expired`

Guarded by: `requisitionEstimatedTotalHalalas` (packages/contract/src/rules/procurement.ts), `checkEstimateFresh` (packages/contract/src/rules/workshop.ts).

### fleet — `fleetContractStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet.ts`

States: `active` · `renewal` · `expired` · `suspended`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### hr — `employmentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/hr.ts`

States: `active` · `on_leave` · `terminated`

Guarded by: `payrollLineNetHalalas` (packages/contract/src/rules/hr.ts), `sumPayrollLines` (packages/contract/src/rules/hr.ts).

### hr — `payrollRunStatus`

**STATE SET ONLY** · `packages/contract/src/entities/hr.ts`

States: `draft` · `posted`

Guarded by: `payrollLineNetHalalas` (packages/contract/src/rules/hr.ts), `sumPayrollLines` (packages/contract/src/rules/hr.ts).

### hr — `hrTimesheetStatus`

**STATE SET ONLY** · `packages/contract/src/entities/hr.ts`

States: `submitted` · `approved` · `rejected`

Guarded by: `payrollLineNetHalalas` (packages/contract/src/rules/hr.ts), `sumPayrollLines` (packages/contract/src/rules/hr.ts).

### inspection — `inspectionMediaStage`

**STATE SET ONLY** · `packages/contract/src/entities/inspection.ts`

States: `before` · `after`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### insurance — `insurancePolicyStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `active` · `expired` · `cancelled`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### insurance — `insuranceClaimStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `submitted` · `under_review` · `approved` · `rejected` · `paid`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### invoice — `invoiceStatus`

**STATE SET ONLY** · `packages/contract/src/entities/invoice.ts`

States: `draft` · `unpaid` · `partial` · `paid` · `overdue` · `cancelled`

Guarded by: `checkPayment` (packages/contract/src/rules/money.ts), `computeInvoiceTotals` (packages/contract/src/rules/money.ts).

### jobCard — `jobStatus`

**STATE SET ONLY** · `packages/contract/src/entities/jobCard.ts`

States: `pending` · `in_progress` · `completed` · `delivered` · `cancelled`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### loan — `loanContractStatus`

**STATE SET ONLY** · `packages/contract/src/entities/loan.ts`

States: `active` · `settled` · `defaulted` · `cancelled`

Guarded by: `amortisedInstalmentHalalas` (packages/contract/src/rules/loans.ts), `buildRepaymentPlan` (packages/contract/src/rules/loans.ts).

### loan — `loanRepaymentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/loan.ts`

States: `due` · `paid` · `overdue`

Guarded by: `amortisedInstalmentHalalas` (packages/contract/src/rules/loans.ts), `buildRepaymentPlan` (packages/contract/src/rules/loans.ts).

### parts-network — `partsNetworkMemberStatus`

**STATE SET ONLY** · `packages/contract/src/entities/parts-network.ts`

States: `active` · `pending` · `suspended`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### parts-network — `partsNetworkRequestStatus`

**STATE SET ONLY** · `packages/contract/src/entities/parts-network.ts`

States: `open` · `quoted` · `ordered` · `closed` · `cancelled`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### parts-network — `partsNetworkQuotationStatus`

**STATE SET ONLY** · `packages/contract/src/entities/parts-network.ts`

States: `pending` · `accepted` · `rejected` · `withdrawn`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### parts-network — `partsNetworkOrderStatus`

**STATE SET ONLY** · `packages/contract/src/entities/parts-network.ts`

States: `placed` · `shipped` · `received` · `cancelled`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### procurement — `supplierStatus`

**STATE SET ONLY** · `packages/contract/src/entities/procurement.ts`

States: `active` · `inactive`

Guarded by: `checkPurchaseOrderApprovable` (packages/contract/src/rules/procurement.ts), `checkReceive` (packages/contract/src/rules/procurement.ts), `purchaseOrderTotals` (packages/contract/src/rules/procurement.ts), `requisitionEstimatedTotalHalalas` (packages/contract/src/rules/procurement.ts).

### procurement — `requisitionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/procurement.ts`

States: `draft` · `submitted` · `approved` · `rejected` · `ordered`

Guarded by: `checkPurchaseOrderApprovable` (packages/contract/src/rules/procurement.ts), `checkReceive` (packages/contract/src/rules/procurement.ts), `purchaseOrderTotals` (packages/contract/src/rules/procurement.ts), `requisitionEstimatedTotalHalalas` (packages/contract/src/rules/procurement.ts).

### procurement — `purchaseOrderStatus`

**STATE SET ONLY** · `packages/contract/src/entities/procurement.ts`

States: `draft` · `approved` · `sent` · `receiving` · `received` · `closed`

Guarded by: `checkPurchaseOrderApprovable` (packages/contract/src/rules/procurement.ts), `checkReceive` (packages/contract/src/rules/procurement.ts), `purchaseOrderTotals` (packages/contract/src/rules/procurement.ts), `requisitionEstimatedTotalHalalas` (packages/contract/src/rules/procurement.ts).

### subscription — `subscriptionRequestStatus`

**STATE SET ONLY** · `packages/contract/src/entities/subscription.ts`

States: `pending` · `approved` · `rejected`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### training — `trainingCourseStatus`

**STATE SET ONLY** · `packages/contract/src/entities/training.ts`

States: `draft` · `active` · `archived`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### training — `trainingEnrolmentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/training.ts`

States: `enrolled` · `in_progress` · `completed` · `withdrawn`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### vehicle — `vehicleStatus`

**STATE SET ONLY** · `packages/contract/src/entities/vehicle.ts`

States: `active` · `service` · `inactive`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### warehouse — `warehouseZoneStatus`

**STATE SET ONLY** · `packages/contract/src/entities/warehouse.ts`

States: `active` · `maintenance` · `closed`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### warranty — `warrantyStatus`

**STATE SET ONLY** · `packages/contract/src/entities/warranty.ts`

States: `active` · `claimed` · `expired`

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.
