<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/architecture.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/entities/*.ts
       - packages/contract/src/rules/*.ts
-->

# State machines

**Status:** GENERATED · **Sources as of:** 2026-11-29

## What is and is not declared

117 lifecycles exist in the contract. **60 declares a machine-readable transition table**; the other 57 declare a set of states with no table of legal moves.

That distinction matters more than it looks. Where a transition table exists, an illegal move is refused by a single guard that every caller goes through. Where only a state enum exists, the legal moves are whatever the route handlers happen to check — which may be complete, may be partial, and cannot be verified by reading one file. Drawing a confident diagram for those would assert a guarantee the code does not make, so this document shows their states and names what actually guards them.

## appointment — `APPOINTMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/appointment.ts` · 5 states, 8 legal transitions

The appointment lifecycle (enforced by `checkTransition('appointment', …)` in `rules/transitions.ts`). A booking is `awaiting` or `confirmed` while it is open, and the two may swap freely. It ends one of three ways, each final: - `completed` — the booking was kept. Only `POST /appointments/:id/job-card` enters it, from either open state, because a kept booking is one with a job card behind it; a PATCH cannot set it (it is left out of the edit whitelist), so a booking is never closed with no work recorded; - `cancelled` and `no-show` — the booking was not kept; set by an edit. Nothing leaves a final state: a customer who rebooks gets a new appointment, so the history of the missed one survives. Creation is not a transition; a new booking starts where its create body says.

```mermaid
stateDiagram-v2
  awaiting --> confirmed
  awaiting --> cancelled
  awaiting --> no_show
  awaiting --> completed
  confirmed --> awaiting
  confirmed --> cancelled
  confirmed --> no_show
  confirmed --> completed
  cancelled --> [*]
  no_show --> [*]
  completed --> [*]
```

| From | To |
| --- | --- |
| `awaiting` | `confirmed` |
| `awaiting` | `cancelled` |
| `awaiting` | `no-show` |
| `awaiting` | `completed` |
| `confirmed` | `awaiting` |
| `confirmed` | `cancelled` |
| `confirmed` | `no-show` |
| `confirmed` | `completed` |
| `completed` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `no-show`, `completed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## budget — `BUDGET_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/budget.ts` · 4 states, 4 legal transitions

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

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## call-log — `CALL_LOG_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/call-log.ts` · 3 states, 3 legal transitions

The call-log lifecycle (enforced by `checkTransition('callLog', …)` in `rules/transitions.ts`). A logged call either needs nothing more (`resolved`) or somebody owes the caller a follow-up (`follow_up_required`), which is resolved when it is made. `resolved` is final (R1): a callback that turns up something new is a new logged call, with its own time, agent and notes, rather than an old record reopened and rewritten. Rescheduling a follow-up is a PATCH of `followUpDue` with no status move.

```mermaid
stateDiagram-v2
  logged --> follow_up_required
  logged --> resolved
  follow_up_required --> resolved
  resolved --> [*]
```

| From | To |
| --- | --- |
| `logged` | `follow_up_required` |
| `logged` | `resolved` |
| `follow_up_required` | `resolved` |
| `resolved` | _terminal_ |

Terminal states: `resolved`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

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

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## compliance — `NONCONFORMITY_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 5 states, 6 legal transitions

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

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## compliance — `WASTE_DISPOSAL_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 3 legal transitions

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

Terminal states: `cancelled`, `confirmed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## compliance — `SAFETY_INCIDENT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 4 legal transitions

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

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## compliance — `CALIBRATION_EQUIPMENT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 3 states, 4 legal transitions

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

Terminal states: `retired`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## compliance — `CONTRACT_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/compliance.ts` · 4 states, 3 legal transitions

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

Terminal states: `expired`, `terminated`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## creditNote — `CREDIT_NOTE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/creditNote.ts` · 3 states, 2 legal transitions

The credit-note lifecycle (enforced by `checkTransition('creditNote', …)` in `rules/transitions.ts`). - draft to issued is `POST /credit-notes/:id/issue`. The amounts are recomputed under the invoice row lock at that moment, the approval ceiling is applied, and the ledger reversal is posted in the same transaction. A draft reserves nothing: two drafts may each name the whole remaining quantity, and the second to issue is refused. - draft to cancelled is `POST /credit-notes/:id/cancel`. It touches neither the invoice nor the ledger, because a draft moved neither. - issued and cancelled are final. An issued credit note is a tax document and is never edited or withdrawn; a mistaken one is corrected by a new document. The refund state of an issued note lives in its money columns (`refundableHalalas`, `refundedHalalas`), not in its status, so paying a refund is not a transition.

```mermaid
stateDiagram-v2
  draft --> issued
  draft --> cancelled
  issued --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `draft` | `issued` |
| `draft` | `cancelled` |
| `issued` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `issued`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## crm — `CRM_TASK_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/crm.ts` · 3 states, 6 legal transitions

The CRM task lifecycle (enforced by `checkTransition('crmTask', …)`). A to-do list, not a workflow: any state may move to any other, and reopening a done task is normal. The table is still declared so a status it does not recognise fails closed.

```mermaid
stateDiagram-v2
  todo --> in_progress
  todo --> done
  in_progress --> todo
  in_progress --> done
  done --> todo
  done --> in_progress
```

| From | To |
| --- | --- |
| `todo` | `in_progress` |
| `todo` | `done` |
| `in_progress` | `todo` |
| `in_progress` | `done` |
| `done` | `todo` |
| `done` | `in_progress` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## debitNote — `DEBIT_NOTE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/debitNote.ts` · 3 states, 2 legal transitions

The debit-note lifecycle (enforced by `checkTransition('debitNote', …)`). - draft to issued is `POST /debit-notes/:id/issue`: the approval ceiling is applied, the note is signed and chained when the org is onboarded to ZATCA Phase 2, and the receivable is posted (for a standard B2B note, at clearance instead — as for invoices). - draft to cancelled is `POST /debit-notes/:id/cancel`; a draft moved nothing, so cancelling moves nothing. - issued and cancelled are final. How much of an issued note has been paid lives in its money columns (`paidHalalas`), not in its status, so a payment is not a transition.

```mermaid
stateDiagram-v2
  draft --> issued
  draft --> cancelled
  issued --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `draft` | `issued` |
| `draft` | `cancelled` |
| `issued` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `issued`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## declined-job — `DECLINED_JOB_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/declined-job.ts` · 7 states, 22 legal transitions

The declined-job follow-up lifecycle (enforced by `checkTransition('declinedJob', …)` in `rules/transitions.ts`). `declined` is the birth state — only the estimate decline action enters it, so nothing moves back into it. The active follow-up states (`follow_up_scheduled`, `contacted`, `reconsidering`) move freely among themselves and on to a resolution. `approved_later` may fall back to `reconsidering` (a customer who changes their mind again). `permanently_declined` and `expired` are final.

```mermaid
stateDiagram-v2
  declined --> follow_up_scheduled
  declined --> contacted
  declined --> reconsidering
  declined --> approved_later
  declined --> permanently_declined
  declined --> expired
  follow_up_scheduled --> contacted
  follow_up_scheduled --> reconsidering
  follow_up_scheduled --> approved_later
  follow_up_scheduled --> permanently_declined
  follow_up_scheduled --> expired
  contacted --> follow_up_scheduled
  contacted --> reconsidering
  contacted --> approved_later
  contacted --> permanently_declined
  contacted --> expired
  reconsidering --> follow_up_scheduled
  reconsidering --> contacted
  reconsidering --> approved_later
  reconsidering --> permanently_declined
  reconsidering --> expired
  approved_later --> reconsidering
  permanently_declined --> [*]
  expired --> [*]
```

| From | To |
| --- | --- |
| `declined` | `follow_up_scheduled` |
| `declined` | `contacted` |
| `declined` | `reconsidering` |
| `declined` | `approved_later` |
| `declined` | `permanently_declined` |
| `declined` | `expired` |
| `follow_up_scheduled` | `contacted` |
| `follow_up_scheduled` | `reconsidering` |
| `follow_up_scheduled` | `approved_later` |
| `follow_up_scheduled` | `permanently_declined` |
| `follow_up_scheduled` | `expired` |
| `contacted` | `follow_up_scheduled` |
| `contacted` | `reconsidering` |
| `contacted` | `approved_later` |
| `contacted` | `permanently_declined` |
| `contacted` | `expired` |
| `reconsidering` | `follow_up_scheduled` |
| `reconsidering` | `contacted` |
| `reconsidering` | `approved_later` |
| `reconsidering` | `permanently_declined` |
| `reconsidering` | `expired` |
| `approved_later` | `reconsidering` |
| `permanently_declined` | _terminal_ |
| `expired` | _terminal_ |

Terminal states: `permanently_declined`, `expired`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## driver — `DRIVER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/driver.ts` · 4 states, 12 legal transitions

The driver lifecycle (enforced by `checkTransition('driver', …)`). A directory status, like the vehicle's: a driver is on the road, away from it, stood down, or no longer driving here, and any may become any other. The table is declared so a status it does not recognise fails closed.

```mermaid
stateDiagram-v2
  active --> on_leave
  active --> suspended
  active --> inactive
  on_leave --> active
  on_leave --> suspended
  on_leave --> inactive
  suspended --> active
  suspended --> on_leave
  suspended --> inactive
  inactive --> active
  inactive --> on_leave
  inactive --> suspended
```

| From | To |
| --- | --- |
| `active` | `on_leave` |
| `active` | `suspended` |
| `active` | `inactive` |
| `on_leave` | `active` |
| `on_leave` | `suspended` |
| `on_leave` | `inactive` |
| `suspended` | `active` |
| `suspended` | `on_leave` |
| `suspended` | `inactive` |
| `inactive` | `active` |
| `inactive` | `on_leave` |
| `inactive` | `suspended` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## erasure-request — `ERASURE_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/erasure-request.ts` · 5 states, 7 legal transitions

The lifecycle. Two properties are deliberate: - **`completed` is terminal and reachable only from `identity_verified`.** Not from `received`, however obvious the request looks. The erasure is irreversible, so the one path to it runs through a recorded identity check. - **`refused` is reachable from anywhere before completion**, because a request can be refused for reasons that have nothing to do with identity (it names no record we hold; it asks for something the law requires us to keep). It is terminal too: re-opening a refused request would leave the refusal's reason attached to a decision it no longer describes, so the person files a new request instead.

```mermaid
stateDiagram-v2
  received --> identity_pending
  received --> identity_verified
  received --> refused
  identity_pending --> identity_verified
  identity_pending --> refused
  identity_verified --> completed
  identity_verified --> refused
  refused --> [*]
  completed --> [*]
```

| From | To |
| --- | --- |
| `received` | `identity_pending` |
| `received` | `identity_verified` |
| `received` | `refused` |
| `identity_pending` | `identity_verified` |
| `identity_pending` | `refused` |
| `identity_verified` | `completed` |
| `identity_verified` | `refused` |
| `completed` | _terminal_ |
| `refused` | _terminal_ |

Terminal states: `refused`, `completed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## estimate — `ESTIMATE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/estimate.ts` · 5 states, 8 legal transitions

The estimate lifecycle (`MASTER_BUSINESS_RULES.md` §Workshop; enforced by `checkTransition('estimate', …)` in `rules/transitions.ts`). `approved` and `rejected` are reached only through the named actions, `POST /estimates/:id/approve` (permission, SAR ceiling, segregation of duties, freshness) and `POST /estimates/:id/reject` (a mandatory reason, and every line captured as a declined job). A plain edit, `PATCH /estimates/:id`, may move only among draft, sent and expired: letting it write `approved` was an approval bypass, and letting it write `rejected` skipped the reason and the declined-job capture. **A decision may only be made on a quote that was put forward (SAL-11).** `draft → approved` used to be legal here, and the approvals inbox listed every estimate that was not yet approved or rejected — so a draft that had never been sent to the customer was offered an Approve button, and the API accepted it. It is not legal now: a draft is not a quote yet (the customer has been asked to agree to nothing), so it must be sent first. The approvals queue already read the world this way — it selects `sent` estimates — and the contract now agrees with it. A rejection is the customer saying no, so it may also be recorded on an **expired** estimate: the quote lapsed, and the decline is still the outcome. An expired estimate is never approved directly — it is past the validity the customer was quoted. Both decisions are final. A changed quote after approval or rejection is a new estimate, never a resurrected one. An expired estimate may be revised back to a draft (and then re-sent and approved, which re-runs every approval control) or declined. Derived from what the routes already allowed: PATCH moved draft and sent both ways and to expired; approve accepted draft and sent (the approvals inbox approves fresh drafts); reject accepted draft, sent and expired.

```mermaid
stateDiagram-v2
  draft --> sent
  draft --> expired
  sent --> draft
  sent --> approved
  sent --> rejected
  sent --> expired
  expired --> draft
  expired --> rejected
  approved --> [*]
  rejected --> [*]
```

| From | To |
| --- | --- |
| `draft` | `sent` |
| `draft` | `expired` |
| `sent` | `draft` |
| `sent` | `approved` |
| `sent` | `rejected` |
| `sent` | `expired` |
| `approved` | _terminal_ |
| `rejected` | _terminal_ |
| `expired` | `draft` |
| `expired` | `rejected` |

Terminal states: `approved`, `rejected`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## fleet — `FLEET_CONTRACT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/fleet.ts` · 4 states, 9 legal transitions

The fleet-contract lifecycle (enforced by `checkTransition('fleetContract', …)`, on the `contractStatus` column). `active` is entered only by `POST /fleets/:id/renew`, which moves the term forward and records the new value — a contract never becomes active again without a term to be active for. That is why an expired contract has a way out (renewal is exactly the cure for expiry) and why no state is final. An edit may flag a contract for renewal, suspend it, or record that it expired.

```mermaid
stateDiagram-v2
  active --> renewal
  active --> expired
  active --> suspended
  renewal --> active
  renewal --> expired
  renewal --> suspended
  suspended --> active
  suspended --> expired
  expired --> active
```

| From | To |
| --- | --- |
| `active` | `renewal` |
| `active` | `expired` |
| `active` | `suspended` |
| `renewal` | `active` |
| `renewal` | `expired` |
| `renewal` | `suspended` |
| `suspended` | `active` |
| `suspended` | `expired` |
| `expired` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## hr — `EMPLOYMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 3 states, 4 legal transitions

The employment lifecycle (enforced by `checkTransition('employment', …)`). An active employee may go on leave and come back, and either may be terminated. Termination is final: a rehire is a new employee record, so the first engagement's payroll and leave history stay attached to the person they were paid as.

```mermaid
stateDiagram-v2
  active --> on_leave
  active --> terminated
  on_leave --> active
  on_leave --> terminated
  terminated --> [*]
```

| From | To |
| --- | --- |
| `active` | `on_leave` |
| `active` | `terminated` |
| `on_leave` | `active` |
| `on_leave` | `terminated` |
| `terminated` | _terminal_ |

Terminal states: `terminated`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## hr — `PAYROLL_RUN_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 2 states, 1 legal transitions

The payroll-run lifecycle (§5b; enforced by `checkTransition('payrollRun', …)` in `rules/transitions.ts`). A draft run moves to posted only through `POST /payroll/runs/:id/post`, which freezes the totals from the lines. A posted run is never reopened.

```mermaid
stateDiagram-v2
  draft --> posted
  posted --> [*]
```

| From | To |
| --- | --- |
| `draft` | `posted` |
| `posted` | _terminal_ |

Terminal states: `posted`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## hr — `TIMESHEET_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 3 states, 3 legal transitions

The timesheet lifecycle (enforced by `checkTransition('timesheet', …)`). A submitted sheet is approved or rejected; a rejected one is corrected and resubmitted. Approval is final — the hours it approved are what payroll is prepared from. Approval is a plain edit today (no action route); the table is what stops an approved sheet being quietly reopened.

```mermaid
stateDiagram-v2
  submitted --> approved
  submitted --> rejected
  rejected --> submitted
  approved --> [*]
```

| From | To |
| --- | --- |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `rejected` | `submitted` |
| `approved` | _terminal_ |

Terminal states: `approved`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## hr — `LEAVE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 3 states, 2 legal transitions

The leave-request lifecycle (enforced by `checkTransition('leaveRequest', …)`). A request is born `submitted` (the writer sets it; the create body carries no status) and is decided exactly once, by `POST /leave-requests/:id/approve` or `/reject`, which record the approver for segregation of duties. Both decisions are final; nothing moves by edit.

```mermaid
stateDiagram-v2
  submitted --> approved
  submitted --> rejected
  approved --> [*]
  rejected --> [*]
```

| From | To |
| --- | --- |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `approved` | _terminal_ |
| `rejected` | _terminal_ |

Terminal states: `approved`, `rejected`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## inspection — `INSPECTION_MEDIA_STAGE_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/inspection.ts` · 2 states, 0 legal transitions

The inspection-media stage (`checkTransition('inspectionMediaStage', …)`). Fixed at upload: a photo is a before or an after photo and stays one, and `inspectionMediaUpdate` carries no stage. Declared with no moves so the registry says so, rather than listing it as an undeclared lifecycle.

```mermaid
stateDiagram-v2
  before --> [*]
  after --> [*]
```

| From | To |
| --- | --- |
| `before` | _terminal_ |
| `after` | _terminal_ |

Terminal states: `before`, `after`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## inspection — `INSPECTION_FINDING_REVIEW_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/inspection.ts` · 7 states, 6 legal transitions

One step at a time: no state reaches the customer without passing the supervisor and the advisor, and the three terminal states have no way out.

```mermaid
stateDiagram-v2
  recorded --> check_requested
  check_requested --> supervisor_approved
  check_requested --> supervisor_declined
  supervisor_approved --> advisor_released
  advisor_released --> customer_approved
  advisor_released --> customer_declined
  supervisor_declined --> [*]
  customer_approved --> [*]
  customer_declined --> [*]
```

| From | To |
| --- | --- |
| `recorded` | `check_requested` |
| `check_requested` | `supervisor_approved` |
| `check_requested` | `supervisor_declined` |
| `supervisor_approved` | `advisor_released` |
| `supervisor_declined` | _terminal_ |
| `advisor_released` | `customer_approved` |
| `advisor_released` | `customer_declined` |
| `customer_approved` | _terminal_ |
| `customer_declined` | _terminal_ |

Terminal states: `supervisor_declined`, `customer_approved`, `customer_declined`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## insurance — `INSURANCE_POLICY_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/insurance.ts` · 3 states, 2 legal transitions

The insurance-policy lifecycle (enforced by `checkTransition('insurancePolicy', …)` in `rules/transitions.ts`). No write route exists yet; any future one must call `assertTransition`. A lapsed or cancelled policy is final, and a renewal is a new policy.

```mermaid
stateDiagram-v2
  active --> expired
  active --> cancelled
  expired --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `active` | `expired` |
| `active` | `cancelled` |
| `expired` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `expired`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## insurance — `INSURANCE_CLAIM_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/insurance.ts` · 5 states, 6 legal transitions

The insurance-claim lifecycle (enforced by `checkTransition('insuranceClaim', …)` in `rules/transitions.ts`), matching `routes/insurance-claims.ts`: approve and reject act on a submitted claim or one under review; pay settles an approved claim. Nothing writes under_review yet (seed rows only). Rejected and paid are final.

```mermaid
stateDiagram-v2
  submitted --> under_review
  submitted --> approved
  submitted --> rejected
  under_review --> approved
  under_review --> rejected
  approved --> paid
  rejected --> [*]
  paid --> [*]
```

| From | To |
| --- | --- |
| `submitted` | `under_review` |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `under_review` | `approved` |
| `under_review` | `rejected` |
| `approved` | `paid` |
| `rejected` | _terminal_ |
| `paid` | _terminal_ |

Terminal states: `rejected`, `paid`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## invoice — `INVOICE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/invoice.ts` · 9 states, 16 legal transitions

The invoice lifecycle (`MASTER_BUSINESS_RULES.md` §Money; enforced by `checkTransition('invoice', …)` in `rules/transitions.ts`). - draft to unpaid is `POST /invoices/:id/issue`: the ZATCA hash chain, the QR and the ledger posting all happen there, so no edit may perform it. - draft to cancelled is a plain `PATCH` (the finance screen cancels a draft by patching its status). Once issued, an invoice is never cancelled here: that is a credit note, and the issued row stays immutable. - unpaid, partial and overdue to partial or paid are the payment moves made by `settleInvoice` (payments and receipts), after `checkPayment`. - to overdue is reserved for an ageing job. No route performs it yet; seeded overdue rows exist, and payments against them must keep working. - unpaid, partial and overdue to credited is `POST /credit-notes/:id/issue` when the issued credit notes together reach the invoice total (`applyCreditToInvoice`). A partial credit moves no status; it lowers the balance through `creditAppliedHalalas`. If the credit and the payments together settle the invoice without a full credit, the move is to paid instead (the same edge a payment takes). - paid, cancelled and credited are final. A paid invoice stays paid when it is credited, partly or fully: its credit becomes refundable on the credit note, and `creditedHalalas` shows the reversal. ZATCA Phase 2 (`docs/26_LEGAL_COMPLIANCE/ZATCA_PHASE2_DESIGN.md` §8) joins the authority into this table where it gates money: - draft to pending_clearance is issue for a **standard** (B2B) document of an onboarded org: the invoice is signed and chained, but it is not a tax invoice until ZATCA clears it, so it takes no payment, carries no QR on the wire and posts nothing to the ledger yet. - pending_clearance to unpaid is the clearance response (the ledger posting happens then); pending_clearance to rejected is a clearance refusal. A transport failure is neither: the invoice stays pending and the durable queue retries it. - rejected to cancelled voids it. A rejected invoice is a submission failure, not a customer's refusal, and it is not final: it is cancelled (it never reached the ledger) and the corrected supply is invoiced anew, under the next ICV — resubmitting the identical signed document would only be refused again. - a **simplified** (B2C) document is shareable at the point of sale and reported within 24 hours, so its issue is draft to unpaid, as before; its reporting runs on `zatcaStatus`, which payments do not wait for. `cleared` and `reported` are facts about the authority, not about money, so they live on `zatcaStatus` (`INVOICE_ZATCA_TRANSITIONS`), declared here beside this table and enforced by the same `checkTransition`. A cleared invoice is `unpaid` + `zatcaStatus = cleared`: putting `cleared` in this column would have to be un-set by the first payment, and a B2C invoice paid before it is reported could never record that it was.

```mermaid
stateDiagram-v2
  draft --> unpaid
  draft --> pending_clearance
  draft --> cancelled
  pending_clearance --> unpaid
  pending_clearance --> rejected
  rejected --> cancelled
  unpaid --> partial
  unpaid --> paid
  unpaid --> overdue
  unpaid --> credited
  partial --> paid
  partial --> overdue
  partial --> credited
  overdue --> partial
  overdue --> paid
  overdue --> credited
  cancelled --> [*]
  paid --> [*]
  credited --> [*]
```

| From | To |
| --- | --- |
| `draft` | `unpaid` |
| `draft` | `pending_clearance` |
| `draft` | `cancelled` |
| `pending_clearance` | `unpaid` |
| `pending_clearance` | `rejected` |
| `rejected` | `cancelled` |
| `unpaid` | `partial` |
| `unpaid` | `paid` |
| `unpaid` | `overdue` |
| `unpaid` | `credited` |
| `partial` | `paid` |
| `partial` | `overdue` |
| `partial` | `credited` |
| `overdue` | `partial` |
| `overdue` | `paid` |
| `overdue` | `credited` |
| `paid` | _terminal_ |
| `cancelled` | _terminal_ |
| `credited` | _terminal_ |

Terminal states: `cancelled`, `paid`, `credited`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## invoice — `INVOICE_ZATCA_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/invoice.ts` · 5 states, 5 legal transitions

Clearance and reporting outcomes are final: a cleared or reported document is the authority's record, and a rejected one is corrected by a new document, never by re-deciding this one. A transport failure is not a transition — the queue retries from the pending state. pending_clearance to reported is the one cross-over: when the authority switches clearance off (Fatoora answers 303), a standard document is reported instead.

```mermaid
stateDiagram-v2
  pending_clearance --> cleared
  pending_clearance --> reported
  pending_clearance --> rejected
  pending_reporting --> reported
  pending_reporting --> rejected
  cleared --> [*]
  reported --> [*]
  rejected --> [*]
```

| From | To |
| --- | --- |
| `pending_clearance` | `cleared` |
| `pending_clearance` | `reported` |
| `pending_clearance` | `rejected` |
| `pending_reporting` | `reported` |
| `pending_reporting` | `rejected` |
| `cleared` | _terminal_ |
| `reported` | _terminal_ |
| `rejected` | _terminal_ |

Terminal states: `cleared`, `reported`, `rejected`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## job-part-request — `JOB_PART_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/job-part-request.ts` · 4 states, 3 legal transitions

The request lifecycle. Every move is a named action with its own controls — the approver's role and independence, the storekeeper's stock movement — so nothing here is reachable by a plain edit.

```mermaid
stateDiagram-v2
  requested --> approved
  requested --> declined
  approved --> issued
  declined --> [*]
  issued --> [*]
```

| From | To |
| --- | --- |
| `requested` | `approved` |
| `requested` | `declined` |
| `approved` | `issued` |
| `declined` | _terminal_ |
| `issued` | _terminal_ |

Terminal states: `declined`, `issued`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## job-timer — `JOB_TIMER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/job-timer.ts` · 3 states, 4 legal transitions

The timer lifecycle. `running` ⇄ `paused`; either live state stops. `stopped` is final: a stopped timer is never reopened — the technician starts a new one on the job.

```mermaid
stateDiagram-v2
  running --> paused
  running --> stopped
  paused --> running
  paused --> stopped
  stopped --> [*]
```

| From | To |
| --- | --- |
| `running` | `paused` |
| `running` | `stopped` |
| `paused` | `running` |
| `paused` | `stopped` |
| `stopped` | _terminal_ |

Terminal states: `stopped`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## jobCard — `JOB_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/jobCard.ts` · 5 states, 3 legal transitions

The job board status (enforced by `checkTransition('jobStatus', …)`). Not a lifecycle of its own: it is the projection of the stage machine below through `STATUS_FOR_STAGE` in `server/src/routes/workshop.ts`, and it moves only when the stage does (`POST /jobs/:id/transition`). The update schema carries no status, and a consistency test proves every stage edge projects onto an edge here. `delivered` is final. Nothing writes `cancelled` today; it is declared final so a cancelled job is never revived.

```mermaid
stateDiagram-v2
  pending --> in_progress
  in_progress --> completed
  completed --> delivered
  delivered --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `pending` | `in_progress` |
| `in_progress` | `completed` |
| `completed` | `delivered` |
| `delivered` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `delivered`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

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
  repair --> estimate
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
| `repair` | `estimate` |
| `qc` | `delivery` |
| `qc` | `repair` |
| `delivery` | `invoiced` |
| `invoiced` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## jobCard — `JOB_ASSIGNMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/jobCard.ts` · 4 states, 6 legal transitions

The assignment lifecycle (`checkTransition('jobAssignment', …)`). `accepted` and `rejected` are both final, for the same reason: the offer has been answered. A rejected job returns to the unassigned pool and a later change of plan on an accepted one is a *new* offer from the assigner, never a second answer to this one — which is what keeps "who was asked, what they said and why" readable row by row instead of being overwritten in place. `change_requested → offered` is the assigner answering the change request: the ball goes back to the technician, who may then accept, reject or ask again. `change_requested → accepted` and `→ rejected` are the technician settling it without waiting for an answer.

```mermaid
stateDiagram-v2
  offered --> accepted
  offered --> rejected
  offered --> change_requested
  change_requested --> offered
  change_requested --> accepted
  change_requested --> rejected
  accepted --> [*]
  rejected --> [*]
```

| From | To |
| --- | --- |
| `offered` | `accepted` |
| `offered` | `rejected` |
| `offered` | `change_requested` |
| `accepted` | _terminal_ |
| `rejected` | _terminal_ |
| `change_requested` | `offered` |
| `change_requested` | `accepted` |
| `change_requested` | `rejected` |

Terminal states: `accepted`, `rejected`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## loan — `LOAN_CONTRACT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/loan.ts` · 4 states, 4 legal transitions

The loan-contract lifecycle (enforced by `checkTransition('loanContract', …)` in `rules/transitions.ts`). No write route exists yet; any future one must call `assertTransition`. Deliberately conservative: a defaulted contract may still be settled, but there is no cure path from defaulted back to active until a route and a test exist for one. Settled and cancelled are final.

```mermaid
stateDiagram-v2
  active --> settled
  active --> defaulted
  active --> cancelled
  defaulted --> settled
  settled --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `active` | `settled` |
| `active` | `defaulted` |
| `active` | `cancelled` |
| `settled` | _terminal_ |
| `defaulted` | `settled` |
| `cancelled` | _terminal_ |

Terminal states: `settled`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## loan — `LOAN_REPAYMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/loan.ts` · 3 states, 3 legal transitions

The loan-repayment lifecycle (enforced by `checkTransition('loanRepayment', …)` in `rules/transitions.ts`). No write route exists yet; any future one must call `assertTransition`. An instalment falls due, may go overdue, and is paid; a paid instalment is final.

```mermaid
stateDiagram-v2
  due --> paid
  due --> overdue
  overdue --> paid
  paid --> [*]
```

| From | To |
| --- | --- |
| `due` | `paid` |
| `due` | `overdue` |
| `paid` | _terminal_ |
| `overdue` | `paid` |

Terminal states: `paid`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## organization — `ORGANIZATION_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/organization.ts` · 2 states, 2 legal transitions

The organization lifecycle (enforced by `checkTransition('organization', …)` in `rules/transitions.ts`, and by the CHECK constraint in `drizzle/0036_platform_admin.sql`). R4 directory-style: both moves are reversible and nothing is final — a suspension is a lever, not an ending. Closing a tenant for good (`deleted_at`) is deliberately not exposed. Every state is still named, so a legacy or corrupt stored value fails closed rather than moving.

```mermaid
stateDiagram-v2
  active --> suspended
  suspended --> active
```

| From | To |
| --- | --- |
| `active` | `suspended` |
| `suspended` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## partWarranty — `PART_WARRANTY_CLAIM_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/partWarranty.ts` · 6 states, 6 legal transitions

The claim lifecycle (`checkTransition('partWarrantyClaim', …)`). A draft is sent to the supplier or the OEM, or abandoned. A submitted claim is decided by them — or withdrawn by us. An accepted claim is settled once the replacement, credit or refund arrives. `rejected`, `settled` and `cancelled` are final: a rejected claim that is argued again is a new claim with its own number.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> cancelled
  submitted --> accepted
  submitted --> rejected
  submitted --> cancelled
  accepted --> settled
  cancelled --> [*]
  rejected --> [*]
  settled --> [*]
```

| From | To |
| --- | --- |
| `draft` | `submitted` |
| `draft` | `cancelled` |
| `submitted` | `accepted` |
| `submitted` | `rejected` |
| `submitted` | `cancelled` |
| `accepted` | `settled` |
| `rejected` | _terminal_ |
| `settled` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `rejected`, `settled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 3 states, 4 legal transitions

The network-member lifecycle (enforced by `checkTransition('partsNetworkMember', …)` in `rules/transitions.ts`). A directory status. A `pending` member is activated or suspended; an active one may be suspended and a suspended one reinstated. Nothing goes back to `pending` — once the workshop has decided about a member, "not yet decided" is no longer true. No state is final, but every state is declared, so a status the table does not recognise fails closed.

```mermaid
stateDiagram-v2
  pending --> active
  pending --> suspended
  active --> suspended
  suspended --> active
```

| From | To |
| --- | --- |
| `pending` | `active` |
| `pending` | `suspended` |
| `active` | `suspended` |
| `suspended` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 5 states, 8 legal transitions

The network-request lifecycle (enforced by `checkTransition('partsNetworkRequest', …)`). `quoted` and `ordered` are entered only by what they describe: the first quotation arriving (the quotation writer) and a quotation being accepted (`POST /parts-network/quotations/:id/accept`, which also raises the order). Neither is in the edit whitelist, so a PATCH cannot mark a request ordered with no order behind it. An edit may cancel an open or quoted request and close an ordered one — the actions the Parts Network screen offers. `closed` and `cancelled` are final: a need that comes back is a new request, so the quotations the closed one gathered stay attached to it.

```mermaid
stateDiagram-v2
  open --> quoted
  open --> ordered
  open --> closed
  open --> cancelled
  quoted --> ordered
  quoted --> closed
  quoted --> cancelled
  ordered --> closed
  closed --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `open` | `quoted` |
| `open` | `ordered` |
| `open` | `closed` |
| `open` | `cancelled` |
| `quoted` | `ordered` |
| `quoted` | `closed` |
| `quoted` | `cancelled` |
| `ordered` | `closed` |
| `closed` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `closed`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 4 states, 3 legal transitions

The quotation lifecycle (enforced by `checkTransition('partsNetworkQuotation', …)`). A quotation is born `pending` and leaves it exactly once. `accepted` is entered only by the accept action, which rejects the siblings and raises the order in the same transaction; `rejected` and `withdrawn` are edits (the edit whitelist mirrors `partsNetworkQuotationUpdate`). All three are final, so an accepted quotation — one an order was raised against — can no longer be edited to rejected.

```mermaid
stateDiagram-v2
  pending --> accepted
  pending --> rejected
  pending --> withdrawn
  accepted --> [*]
  rejected --> [*]
  withdrawn --> [*]
```

| From | To |
| --- | --- |
| `pending` | `accepted` |
| `pending` | `rejected` |
| `pending` | `withdrawn` |
| `accepted` | _terminal_ |
| `rejected` | _terminal_ |
| `withdrawn` | _terminal_ |

Terminal states: `accepted`, `rejected`, `withdrawn`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_ORDER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 4 states, 5 legal transitions

The network-order lifecycle (enforced by `checkTransition('partsNetworkOrder', …)`). An order is born `placed` by the accept action. It may ship and then be received, be received directly (a counter collection), or be cancelled until it arrives. `received` and `cancelled` are final.

```mermaid
stateDiagram-v2
  placed --> shipped
  placed --> received
  placed --> cancelled
  shipped --> received
  shipped --> cancelled
  received --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `placed` | `shipped` |
| `placed` | `received` |
| `placed` | `cancelled` |
| `shipped` | `received` |
| `shipped` | `cancelled` |
| `received` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `received`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## pdpl — `DATA_SUBJECT_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/pdpl.ts` · 6 states, 9 legal transitions

The request lifecycle (enforced by `checkTransition('dataSubjectRequest', …)`). Forward only, and the three endings are terminal. A closed request is not reopened: the answer was given, or refused on a stated ground, or the person withdrew it, and reopening would blur which of those happened. A person who asks again raises a new request, which is the honest record of a second ask. `withdrawn` is reachable from every live state, because the person may change their mind at any point before the work is finished.

```mermaid
stateDiagram-v2
  received --> verifying
  received --> refused
  received --> withdrawn
  verifying --> in_progress
  verifying --> refused
  verifying --> withdrawn
  in_progress --> completed
  in_progress --> refused
  in_progress --> withdrawn
  refused --> [*]
  withdrawn --> [*]
  completed --> [*]
```

| From | To |
| --- | --- |
| `received` | `verifying` |
| `received` | `refused` |
| `received` | `withdrawn` |
| `verifying` | `in_progress` |
| `verifying` | `refused` |
| `verifying` | `withdrawn` |
| `in_progress` | `completed` |
| `in_progress` | `refused` |
| `in_progress` | `withdrawn` |
| `completed` | _terminal_ |
| `refused` | _terminal_ |
| `withdrawn` | _terminal_ |

Terminal states: `refused`, `withdrawn`, `completed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## procurement — `SUPPLIER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 2 states, 2 legal transitions

The supplier lifecycle (enforced by `checkTransition('supplier', …)`). A directory status, not a workflow: a supplier is switched off and on again as the relationship changes, so neither state is final. The table still names both, so a stored status it does not recognise (a legacy import) fails closed rather than being edited around.

```mermaid
stateDiagram-v2
  active --> inactive
  inactive --> active
```

| From | To |
| --- | --- |
| `active` | `inactive` |
| `inactive` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## procurement — `REQUISITION_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 5 states, 5 legal transitions

The requisition lifecycle (F-022; enforced by `checkTransition('requisition', …)` in `rules/transitions.ts`). Every move is a named action; the requisition PATCH carries no status. Submit takes a draft to submitted. Approve takes a submitted requisition to approved, behind the procurement ceiling and segregation of duties. Reject (with a reason) takes a draft or a submitted one to rejected. Raising a purchase order from an approved requisition marks it ordered, so it cannot be raised twice. Rejected and ordered are final.

```mermaid
stateDiagram-v2
  draft --> submitted
  draft --> rejected
  submitted --> approved
  submitted --> rejected
  approved --> ordered
  rejected --> [*]
  ordered --> [*]
```

| From | To |
| --- | --- |
| `draft` | `submitted` |
| `draft` | `rejected` |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `approved` | `ordered` |
| `rejected` | _terminal_ |
| `ordered` | _terminal_ |

Terminal states: `rejected`, `ordered`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## procurement — `PURCHASE_ORDER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 6 states, 8 legal transitions

The purchase-order lifecycle (F-022; enforced by `checkTransition('purchaseOrder', …)` in `rules/transitions.ts`). Approve takes a draft to approved, behind the ceiling and segregation of duties. Receiving books quantities against the lines and moves the order to receiving (some lines short) or received (every line met). A further partial receipt of a receiving order is a same-state repeat, which the guard allows. No route writes sent or closed yet; both are declared so the lifecycle is complete, and closed is the only final state.

```mermaid
stateDiagram-v2
  draft --> approved
  approved --> sent
  approved --> receiving
  approved --> received
  sent --> receiving
  sent --> received
  receiving --> received
  received --> closed
  closed --> [*]
```

| From | To |
| --- | --- |
| `draft` | `approved` |
| `approved` | `sent` |
| `approved` | `receiving` |
| `approved` | `received` |
| `sent` | `receiving` |
| `sent` | `received` |
| `receiving` | `received` |
| `received` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## registration — `VERIFICATION_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/registration.ts` · 4 states, 11 legal transitions

The lifecycle of one verification state (`LIFECYCLES.verificationState`). R4 directory-style: nothing is terminal, and every state is named so a legacy or corrupt stored value fails closed rather than moving. `verified` deliberately has a way back. A CR expires, a licence lapses, a representative leaves — a verification is a statement about a moment, and a schema that made `verified` final would force an operator to either leave a false "verified" standing or delete the record that explains it. Going back needs a reason, like every other move an operator makes.

```mermaid
stateDiagram-v2
  pending --> in_review
  pending --> verified
  pending --> rejected
  in_review --> pending
  in_review --> verified
  in_review --> rejected
  verified --> in_review
  verified --> rejected
  rejected --> pending
  rejected --> in_review
  rejected --> verified
```

| From | To |
| --- | --- |
| `pending` | `in_review` |
| `pending` | `verified` |
| `pending` | `rejected` |
| `in_review` | `pending` |
| `in_review` | `verified` |
| `in_review` | `rejected` |
| `verified` | `in_review` |
| `verified` | `rejected` |
| `rejected` | `pending` |
| `rejected` | `in_review` |
| `rejected` | `verified` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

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

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## repair-case — `REPAIR_CASE_STAGE_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/repair-case.ts` · 8 states, 12 legal transitions

The stage machine (enforced server-side on every transition route). - review → evidence is the insurer's amendment, bumping the revision; - repair → evidence is a supplement for hidden damage, likewise; - review → closed is the insurer rejecting the claim outright (`outcome: 'rejected'`); - intake → closed and verify → closed are the audited void (`outcome: 'void'`): the identity snapshot was typed wrong at intake and nothing attested yet depends on it, so the file closes and frees its claim reference for a corrected intake. Every other path to closed runs through settlement and its blockers.

```mermaid
stateDiagram-v2
  intake --> verify
  intake --> closed
  verify --> evidence
  verify --> closed
  evidence --> review
  review --> repair
  review --> evidence
  review --> closed
  repair --> completion
  repair --> evidence
  completion --> settlement
  settlement --> closed
  closed --> [*]
```

| From | To |
| --- | --- |
| `intake` | `verify` |
| `intake` | `closed` |
| `verify` | `evidence` |
| `verify` | `closed` |
| `evidence` | `review` |
| `review` | `repair` |
| `review` | `evidence` |
| `review` | `closed` |
| `repair` | `completion` |
| `repair` | `evidence` |
| `completion` | `settlement` |
| `settlement` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## service-reminder — `SERVICE_REMINDER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/service-reminder.ts` · 5 states, 7 legal transitions

The only status changes the route accepts. `pending` and `due` are the system's to set (the sweep and the odometer capture own them); staff act from `due` onwards — sending it, closing it out, or dismissing it. A `dismissed` or `done` reminder is finished and takes no further status.

```mermaid
stateDiagram-v2
  pending --> due
  pending --> dismissed
  due --> sent
  due --> done
  due --> dismissed
  sent --> done
  sent --> dismissed
  dismissed --> [*]
  done --> [*]
```

| From | To |
| --- | --- |
| `pending` | `due` |
| `pending` | `dismissed` |
| `due` | `sent` |
| `due` | `done` |
| `due` | `dismissed` |
| `sent` | `done` |
| `sent` | `dismissed` |
| `dismissed` | _terminal_ |
| `done` | _terminal_ |

Terminal states: `dismissed`, `done`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## staff — `PERFORMANCE_REVIEW_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/staff.ts` · 3 states, 2 legal transitions

The review lifecycle (enforced by `checkTransition('performanceReview', …)`). Forward only. A submitted review is frozen — it is what the employee is shown — and `acknowledged` is final: the employee has read it. There is no "return to draft": nothing asked for one, and a review quietly rewritten after the employee saw it is the thing a frozen submission prevents.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> acknowledged
  acknowledged --> [*]
```

| From | To |
| --- | --- |
| `draft` | `submitted` |
| `submitted` | `acknowledged` |
| `acknowledged` | _terminal_ |

Terminal states: `acknowledged`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## subscription — `SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/subscription.ts` · 3 states, 2 legal transitions

The subscription-request lifecycle (enforced by `checkTransition('subscriptionRequest', …)` in `rules/transitions.ts`). A request is filed `pending` and decided once by the platform. No write path decides it today; the platform review endpoint, when it is built, must call `assertTransition('subscriptionRequest', …)` rather than re-derive this. Both decisions are final: a tenant who wants a different plan files a new request.

```mermaid
stateDiagram-v2
  pending --> approved
  pending --> rejected
  approved --> [*]
  rejected --> [*]
```

| From | To |
| --- | --- |
| `pending` | `approved` |
| `pending` | `rejected` |
| `approved` | _terminal_ |
| `rejected` | _terminal_ |

Terminal states: `approved`, `rejected`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## supplierBill — `SUPPLIER_BILL_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/supplierBill.ts` · 5 states, 6 legal transitions

The supplier-bill lifecycle (enforced by `checkTransition('supplierBill', …)` in `rules/transitions.ts`). Each move is one action: - draft → posted is **post** (`POST /accounting/supplier-bills/:id/post`): `accounting:a`, the approval ceiling on the gross, segregation of duties against whoever recorded it, and the ledger entry (expense-or-accrual + input VAT against accounts payable) in the same transaction. - posted → partially_paid / paid, and partially_paid → paid, are **pay** (`POST …/:id/payments`, `Idempotency-Key` required): Dr accounts payable / Cr cash for the amount, under a cumulative-per-bill ceiling. - draft → void and posted → void are **void** (`POST …/:id/void`, a reason required). A posted bill may be voided only while nothing has been paid against it — which the table enforces on its own, because a posted bill has `paid = 0` by CHECK (`supplier_bills_paid_matches_status`), and the moment money moves it is partially_paid or paid, neither of which lists void. Voiding a posted bill posts the exact mirror of its entry. - paid and void are final. A mistaken paid bill is corrected by a new document (a supplier credit), not by moving this one.

```mermaid
stateDiagram-v2
  draft --> posted
  draft --> void
  posted --> partially_paid
  posted --> paid
  posted --> void
  partially_paid --> paid
  void --> [*]
  paid --> [*]
```

| From | To |
| --- | --- |
| `draft` | `posted` |
| `draft` | `void` |
| `posted` | `partially_paid` |
| `posted` | `paid` |
| `posted` | `void` |
| `partially_paid` | `paid` |
| `paid` | _terminal_ |
| `void` | _terminal_ |

Terminal states: `void`, `paid`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## time-clock — `TIME_CLOCK_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/time-clock.ts` · 4 states, 7 legal transitions

The shift lifecycle (enforced by `checkTransition('timeClockEntry', …)`). Breaks toggle `open` ⇄ `on_break`; either live state closes. Any non-voided entry may be voided. `voided` is final: a voided punch is never revived by a correction — a new, correct entry is recorded instead, so the ledger keeps the history of what was thrown away.

```mermaid
stateDiagram-v2
  open --> on_break
  open --> closed
  open --> voided
  on_break --> open
  on_break --> closed
  on_break --> voided
  closed --> voided
  voided --> [*]
```

| From | To |
| --- | --- |
| `open` | `on_break` |
| `open` | `closed` |
| `open` | `voided` |
| `on_break` | `open` |
| `on_break` | `closed` |
| `on_break` | `voided` |
| `closed` | `voided` |
| `voided` | _terminal_ |

Terminal states: `voided`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## towing — `TOW_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/towing.ts` · 7 states, 9 legal transitions

Which moves are allowed from each status. Forward only, one step or to `cancelled`; a terminal status allows nothing.

```mermaid
stateDiagram-v2
  requested --> dispatched
  requested --> cancelled
  dispatched --> en_route
  dispatched --> cancelled
  en_route --> arrived
  en_route --> cancelled
  arrived --> towing
  arrived --> cancelled
  towing --> delivered
  cancelled --> [*]
  delivered --> [*]
```

| From | To |
| --- | --- |
| `requested` | `dispatched` |
| `requested` | `cancelled` |
| `dispatched` | `en_route` |
| `dispatched` | `cancelled` |
| `en_route` | `arrived` |
| `en_route` | `cancelled` |
| `arrived` | `towing` |
| `arrived` | `cancelled` |
| `towing` | `delivered` |
| `delivered` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `delivered`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## training — `TRAINING_COURSE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/training.ts` · 3 states, 5 legal transitions

The course lifecycle (enforced by `checkTransition('trainingCourse', …)`). A catalogue status, so nothing is final: a draft is published (`active`), a published course may be taken back to draft or retired (`archived`), and a retired one may be published again — the Training screen's Publish button — or taken back to draft. The one refusal is retiring a draft: a course that was never published is deleted, not archived, so `archivedAt` always means "was in the catalogue and was withdrawn".

```mermaid
stateDiagram-v2
  draft --> active
  active --> draft
  active --> archived
  archived --> active
  archived --> draft
```

| From | To |
| --- | --- |
| `draft` | `active` |
| `active` | `draft` |
| `active` | `archived` |
| `archived` | `active` |
| `archived` | `draft` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## training — `TRAINING_ENROLMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/training.ts` · 4 states, 6 legal transitions

The enrolment lifecycle (enforced by `checkTransition('trainingEnrolment', …)`). Enrolled, in progress and completed move forward; any of them may be withdrawn, completed included (a completion recorded in error is withdrawn rather than rewritten). `withdrawn` is final. Re-enrolling a withdrawn employee on the same course means deleting the withdrawn row first: the enrolment writer's duplicate check counts withdrawn rows, so a second enrolment beside one is a 409, and a withdrawn row cannot be revived.

```mermaid
stateDiagram-v2
  enrolled --> in_progress
  enrolled --> completed
  enrolled --> withdrawn
  in_progress --> completed
  in_progress --> withdrawn
  completed --> withdrawn
  withdrawn --> [*]
```

| From | To |
| --- | --- |
| `enrolled` | `in_progress` |
| `enrolled` | `completed` |
| `enrolled` | `withdrawn` |
| `in_progress` | `completed` |
| `in_progress` | `withdrawn` |
| `completed` | `withdrawn` |
| `withdrawn` | _terminal_ |

Terminal states: `withdrawn`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## vehicle — `VEHICLE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/vehicle.ts` · 3 states, 6 legal transitions

The vehicle lifecycle (enforced by `checkTransition('vehicle', …)`). A directory status: a car is on the road, in for service, or no longer serviced here, and any may become any other. The table is declared so a status it does not recognise fails closed.

```mermaid
stateDiagram-v2
  active --> service
  active --> inactive
  service --> active
  service --> inactive
  inactive --> active
  inactive --> service
```

| From | To |
| --- | --- |
| `active` | `service` |
| `active` | `inactive` |
| `service` | `active` |
| `service` | `inactive` |
| `inactive` | `active` |
| `inactive` | `service` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## warehouse — `WAREHOUSE_ZONE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/warehouse.ts` · 3 states, 4 legal transitions

The zone lifecycle (enforced by `checkTransition('warehouseZone', …)`). A zone goes out of service (`maintenance`) and comes back, or is closed. `closed` is final: a bay that is reopened is a new zone, so the history of what was put away in the closed one is not rewritten.

```mermaid
stateDiagram-v2
  active --> maintenance
  active --> closed
  maintenance --> active
  maintenance --> closed
  closed --> [*]
```

| From | To |
| --- | --- |
| `active` | `maintenance` |
| `active` | `closed` |
| `maintenance` | `active` |
| `maintenance` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## warranty — `WARRANTY_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/warranty.ts` · 3 states, 4 legal transitions

The warranty lifecycle (enforced by `checkTransition('warranty', …)`). An active warranty is claimed against or lapses. A claim may be withdrawn, which returns the warranty to active (and clears `claimedAt`). `expired` is final: cover that has run out is not reinstated by an edit.

```mermaid
stateDiagram-v2
  active --> claimed
  active --> expired
  claimed --> active
  claimed --> expired
  expired --> [*]
```

| From | To |
| --- | --- |
| `active` | `claimed` |
| `active` | `expired` |
| `claimed` | `active` |
| `claimed` | `expired` |
| `expired` | _terminal_ |

Terminal states: `expired`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## workflow — `WORKFLOW_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/workflow.ts` · 3 states, 4 legal transitions

The definition state machine. Archiving is one-way: a chain that has run is history, and reviving it would make "which definition decided this run" depend on when the question is asked.

```mermaid
stateDiagram-v2
  draft --> active
  draft --> archived
  active --> draft
  active --> archived
  archived --> [*]
```

| From | To |
| --- | --- |
| `draft` | `active` |
| `draft` | `archived` |
| `active` | `draft` |
| `active` | `archived` |
| `archived` | _terminal_ |

Terminal states: `archived`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## workshop-floor — `RECEPTION_QUEUE_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/workshop-floor.ts` · 4 states, 5 legal transitions

The legal moves. `called → waiting` is the person who did not come up when called and keeps their place; `served` and `left` are final.

```mermaid
stateDiagram-v2
  waiting --> called
  waiting --> left
  called --> served
  called --> waiting
  called --> left
  left --> [*]
  served --> [*]
```

| From | To |
| --- | --- |
| `waiting` | `called` |
| `waiting` | `left` |
| `called` | `served` |
| `called` | `waiting` |
| `called` | `left` |
| `served` | _terminal_ |
| `left` | _terminal_ |

Terminal states: `left`, `served`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## Lifecycles with states but no declared transition table

Each lifecycle is classified below only where it has been reviewed; an unclassified lifecycle remains unassessed and must not be counted as a PR-14 closure.

### ai — `pendingActionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/ai.ts`

States: `pending` · `confirmed` · `rejected` · `failed`

Money or stock: no — an automation action’s outcome (pending/confirmed/rejected/failed) — no money or stock changes with it.

Guarded by: `checkQcIndependence` (packages/contract/src/rules/approvals.ts), `checkSelfApproval` (packages/contract/src/rules/approvals.ts), `SOD_PAIRS` (packages/contract/src/rules/approvals.ts), `scoreBankMatch` (packages/contract/src/rules/bank-reconciliation.ts), `planOldestFirst` (packages/contract/src/rules/billing.ts), `shortfallOf` (packages/contract/src/rules/billing.ts), `canUseContract` (packages/contract/src/rules/fleet.ts), `checkContractUsable` (packages/contract/src/rules/fleet.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `checkShiftFree` (packages/contract/src/rules/hr.ts), `deductibleInvoiceTotalsOf` (packages/contract/src/rules/insurance-flow.ts), `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts), `insuranceRepairChecks` (packages/contract/src/rules/insurance-flow.ts), `settlementKpisOf` (packages/contract/src/rules/insurance-flow.ts), `checkReservation` (packages/contract/src/rules/inventory.ts), `movementDelta` (packages/contract/src/rules/inventory.ts), `nextMovingAverageCost` (packages/contract/src/rules/inventory.ts), `shelfDraw` (packages/contract/src/rules/inventory.ts), `stockMovementPosting` (packages/contract/src/rules/inventory.ts), `legacyKindFor` (packages/contract/src/rules/job-core.ts), `qcItemsForNextRound` (packages/contract/src/rules/job-core.ts), `hourlyCostHalalas` (packages/contract/src/rules/labour.ts), `labourEfficiencyBps` (packages/contract/src/rules/labour.ts), `amortisedInstalmentHalalas` (packages/contract/src/rules/loans.ts), `buildRepaymentPlan` (packages/contract/src/rules/loans.ts), `paymentStateFromResiduals` (packages/contract/src/rules/matching.ts), `applyCreditToInvoice` (packages/contract/src/rules/money.ts), `checkCreditQuantity` (packages/contract/src/rules/money.ts), `creditedTotals` (packages/contract/src/rules/money.ts), `roundHalfUp` (packages/contract/src/rules/money.ts), `matchLine` (packages/contract/src/rules/parts-flow.ts), `checkBillPaidOn` (packages/contract/src/rules/payables.ts), `checkBillPayment` (packages/contract/src/rules/payables.ts), `marginSuggestion` (packages/contract/src/rules/predictive.ts), `checkDiscountCode` (packages/contract/src/rules/promotions.ts), `quoteDiscountCode` (packages/contract/src/rules/promotions.ts), `serviceMoveForPauseReason` (packages/contract/src/rules/service-tracking.ts), `attendanceBps` (packages/contract/src/rules/technician-kpis.ts), `avgRatingTenths` (packages/contract/src/rules/technician-kpis.ts), `efficiencyBps` (packages/contract/src/rules/technician-kpis.ts), `productivityBps` (packages/contract/src/rules/technician-kpis.ts), `reworkBps` (packages/contract/src/rules/technician-kpis.ts), `technicianKpis` (packages/contract/src/rules/technician-kpis.ts), `workedMinutes` (packages/contract/src/rules/time-clock.ts), `countToolLoans` (packages/contract/src/rules/tools.ts), `toolMaintenanceDueOn` (packages/contract/src/rules/tools.ts), `toolMaintenanceStanding` (packages/contract/src/rules/tools.ts), `checkTransition` (packages/contract/src/rules/transitions.ts), `checkGatePassRelease` (packages/contract/src/rules/workshop.ts), `checkStageGates` (packages/contract/src/rules/workshop.ts), `LATE_ARRIVAL_GRACE_MINUTES` (packages/contract/src/rules/workshop.ts).

### billing — `billingStatus`

**STATE SET ONLY** · `packages/contract/src/entities/billing.ts`

States: `draft` · `sending` · `cleared` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `billingStatusOf` (packages/contract/src/rules/billing.ts), `checkExplicitAllocations` (packages/contract/src/rules/billing.ts), `CLEARED_INVOICE_BOOKKEEPING_COLUMNS` (packages/contract/src/rules/billing.ts), `CLEARED_INVOICE_PAYMENT_STATUSES` (packages/contract/src/rules/billing.ts), `compareOldestFirst` (packages/contract/src/rules/billing.ts), `computeExposure` (packages/contract/src/rules/billing.ts), `creditFromGross` (packages/contract/src/rules/billing.ts), `defaultKind` (packages/contract/src/rules/billing.ts), `kindRefusal` (packages/contract/src/rules/billing.ts), `planOldestFirst` (packages/contract/src/rules/billing.ts), `profileOfKind` (packages/contract/src/rules/billing.ts), `shortfallOf` (packages/contract/src/rules/billing.ts), `wouldExceed` (packages/contract/src/rules/billing.ts), `labourRevenueHalalas` (packages/contract/src/rules/labour.ts).

### billing — `disputeStatus`

**STATE SET ONLY** · `packages/contract/src/entities/billing.ts`

States: `open` · `resolved`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `billingStatusOf` (packages/contract/src/rules/billing.ts), `checkExplicitAllocations` (packages/contract/src/rules/billing.ts), `CLEARED_INVOICE_BOOKKEEPING_COLUMNS` (packages/contract/src/rules/billing.ts), `CLEARED_INVOICE_PAYMENT_STATUSES` (packages/contract/src/rules/billing.ts), `compareOldestFirst` (packages/contract/src/rules/billing.ts), `computeExposure` (packages/contract/src/rules/billing.ts), `creditFromGross` (packages/contract/src/rules/billing.ts), `defaultKind` (packages/contract/src/rules/billing.ts), `kindRefusal` (packages/contract/src/rules/billing.ts), `planOldestFirst` (packages/contract/src/rules/billing.ts), `profileOfKind` (packages/contract/src/rules/billing.ts), `shortfallOf` (packages/contract/src/rules/billing.ts), `wouldExceed` (packages/contract/src/rules/billing.ts), `labourRevenueHalalas` (packages/contract/src/rules/labour.ts).

### commission — `commissionLineStatus`

**STATE SET ONLY** · `packages/contract/src/entities/commission.ts`

States: `accrued` · `reversed`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `commissionAmountHalalas` (packages/contract/src/rules/commissions.ts), `commissionBaseHalalas` (packages/contract/src/rules/commissions.ts), `commissionReversalHalalas` (packages/contract/src/rules/commissions.ts), `netCommissionHalalas` (packages/contract/src/rules/commissions.ts).

### crm-loyalty — `referralStatus`

**STATE SET ONLY** · `packages/contract/src/entities/crm-loyalty.ts`

States: `pending` · `rewarded` · `cancelled`

Money or stock: no — a referral’s progress (pending/rewarded/cancelled) — the reward is recorded, paying it out is outside the system.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### crm-loyalty — `automationRunStatus`

**STATE SET ONLY** · `packages/contract/src/entities/crm-loyalty.ts`

States: `sent_mock` · `accepted` · `refused_unconfigured` · `failed` · `no_audience` · `unsupported_trigger`

Money or stock: no — an automation run’s outcome, including mock/audience states — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### crm-loyalty — `reminderStatus`

**STATE SET ONLY** · `packages/contract/src/entities/crm-loyalty.ts`

States: `queued` · `sent_mock` · `accepted` · `refused_unconfigured` · `failed`

Money or stock: no — a reminder’s delivery state — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### crm-loyalty — `chatThreadStatus`

**STATE SET ONLY** · `packages/contract/src/entities/crm-loyalty.ts`

States: `open` · `closed`

Money or stock: no — a support thread being open or closed — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### daily-close — `dailyCloseStatus`

**STATE SET ONLY** · `packages/contract/src/entities/daily-close.ts`

States: `open` · `closed`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### document-template — `templateStatus`

**STATE SET ONLY** · `packages/contract/src/entities/document-template.ts`

States: `draft` · `active` · `archived`

Money or stock: no — a template catalogue state (draft/active/archived) — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### document-verification — `documentVerificationStatus`

**STATE SET ONLY** · `packages/contract/src/entities/document-verification.ts`

States: `unverified` · `verified` · `failed`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### emerging — `emergingTechStatus`

**STATE SET ONLY** · `packages/contract/src/entities/emerging.ts`

States: `Production` · `Beta` · `Pilot` · `Research`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### emerging — `nextGenStatus`

**STATE SET ONLY** · `packages/contract/src/entities/emerging.ts`

States: `In Progress` · `Planned` · `Research`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### fleet-flow — `fleetServiceRequestStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `requested` · `checked_in` · `cancelled`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet-flow — `fleetWalkInStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `awaiting_fleet_confirmation` · `confirmed` · `declined`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet-flow — `fleetVehicleStage`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `awaiting_fleet_confirmation` · `checked_in` · `awaiting_approval` · `in_repair` · `waiting_part` · `qc` · `ready_for_pickup`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet-flow — `fleetPaymentNoticeStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `submitted` · `allocated` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet-flow — `fleetInvoicePaymentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `unpaid` · `partial` · `paid` · `overdue` · `credited`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet-flow — `fleetReleaseOverrideStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet-flow.ts`

States: `pending` · `approved` · `declined` · `used`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `agingBucketOf` (packages/contract/src/rules/fleet-flow.ts), `canCancelServiceRequest` (packages/contract/src/rules/fleet-flow.ts), `FLEET_RELEASE_CHECK_KEYS` (packages/contract/src/rules/fleet-flow.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAging` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetCollectorCheck` (packages/contract/src/rules/fleet-flow.ts), `fleetLineSplit` (packages/contract/src/rules/fleet-flow.ts), `fleetPaymentAmount` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `fleetSelectionTotals` (packages/contract/src/rules/fleet-flow.ts), `fleetStatementFigures` (packages/contract/src/rules/fleet-flow.ts), `missingCheckInPhotos` (packages/contract/src/rules/fleet-flow.ts), `overdueOf` (packages/contract/src/rules/fleet-flow.ts), `planFleetDecision` (packages/contract/src/rules/fleet-flow.ts), `supplementReminderDue` (packages/contract/src/rules/fleet-flow.ts), `utilisationPct` (packages/contract/src/rules/fleet-flow.ts).

### fleet — `fleetVersionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/fleet.ts`

States: `draft` · `approved` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `canUseContract` (packages/contract/src/rules/fleet.ts), `checkContractUsable` (packages/contract/src/rules/fleet.ts), `FLEET_SUPPLEMENT_REMINDER_HOURS` (packages/contract/src/rules/fleet-flow.ts), `fleetAutoApproval` (packages/contract/src/rules/fleet-flow.ts), `fleetReleaseChecks` (packages/contract/src/rules/fleet-flow.ts), `shouldAutoApprove` (packages/contract/src/rules/job-core.ts), `checkGatePassRelease` (packages/contract/src/rules/workshop.ts).

### franchise — `franchiseStatus`

**STATE SET ONLY** · `packages/contract/src/entities/franchise.ts`

States: `prospect` · `active` · `suspended` · `terminated`

Money or stock: no — a franchise directory state — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### gatePass — `gatePassStatus`

**STATE SET ONLY** · `packages/contract/src/entities/gatePass.ts`

States: `issued` · `used`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### insurance-flow — `insuranceInvoicePaymentStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance-flow.ts`

States: `paid` · `short_paid` · `overdue` · `within_terms`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `claimStageOf` (packages/contract/src/rules/insurance-flow.ts), `coverageSplitOf` (packages/contract/src/rules/insurance-flow.ts), `customerStepsOf` (packages/contract/src/rules/insurance-flow.ts), `deductibleInvoiceTotalsOf` (packages/contract/src/rules/insurance-flow.ts), `deductibleIsInvoiceable` (packages/contract/src/rules/insurance-flow.ts), `INSURANCE_REPAIR_CHECK_KEYS` (packages/contract/src/rules/insurance-flow.ts), `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts), `insuranceRepairChecks` (packages/contract/src/rules/insurance-flow.ts), `insuranceSlaOf` (packages/contract/src/rules/insurance-flow.ts), `insurerTotalsOf` (packages/contract/src/rules/insurance-flow.ts), `linesWithoutPhoto` (packages/contract/src/rules/insurance-flow.ts), `missingPhotoSuggestionOf` (packages/contract/src/rules/insurance-flow.ts), `settlementKpisOf` (packages/contract/src/rules/insurance-flow.ts), `settlementStatusOf` (packages/contract/src/rules/insurance-flow.ts).

### insurance — `insuranceFaultStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `own_fault` · `no_fault` · `shared` · `disputed` · `unknown`

Money or stock: no — a fault assessment on a claim, not the claim lifecycle — no money moves with the assessment itself.

Guarded by: `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts).

### insurance — `insuranceLiabilityStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `confirmed` · `pending` · `disputed` · `not_applicable`

Money or stock: no — a liability assessment on a claim — no money moves with the assessment itself.

Guarded by: `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts).

### insurance — `insuranceCoverageStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `pending` · `covered` · `partial` · `denied` · `review_required`

Money or stock: no — a coverage assessment on a claim — no money moves with the assessment itself.

Guarded by: `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts).

### insurance — `insuranceRepairAuthStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `authorized` · `revoked` · `exhausted` · `expired` · `superseded`

Money or stock: no — a repair authorisation’s standing — an incorporates-once flag, not a money mover.

Guarded by: `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts).

### insurance — `insuranceSupplementStatus`

**STATE SET ONLY** · `packages/contract/src/entities/insurance.ts`

States: `submitted` · `approved` · `rejected` · `withdrawn`

Money or stock: no — a supplement’s review state — no money moves with the assessment itself.

Guarded by: `insuranceInvoiceSplit` (packages/contract/src/rules/insurance-flow.ts).

### integration-center — `integrationStatus`

**STATE SET ONLY** · `packages/contract/src/entities/integration-center.ts`

States: `not_connected` · `needs_credentials` · `sandbox` · `live`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### job-core — `estimateVersionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/job-core.ts`

States: `draft` · `sent` · `revision_requested` · `decided` · `superseded`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `computeVersionTotals` (packages/contract/src/rules/job-core.ts), `legacyKindFor` (packages/contract/src/rules/job-core.ts), `qcItemsForNextRound` (packages/contract/src/rules/job-core.ts), `qcRoundPassed` (packages/contract/src/rules/job-core.ts), `RELEASE_CHECK_KEYS` (packages/contract/src/rules/job-core.ts), `releaseGate` (packages/contract/src/rules/job-core.ts), `shouldAutoApprove` (packages/contract/src/rules/job-core.ts), `versionLineTotal` (packages/contract/src/rules/job-core.ts).

### job-timer — `jobPauseStatus`

**STATE SET ONLY** · `packages/contract/src/entities/job-timer.ts`

States: `auto` · `pending` · `approved` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `elapsedWholeMinutes` (packages/contract/src/rules/job-timer.ts), `JOB_TIMER_SETTINGS_DEFAULTS` (packages/contract/src/rules/job-timer.ts), `jobNetMinutes` (packages/contract/src/rules/job-timer.ts), `efficiencyBps` (packages/contract/src/rules/technician-kpis.ts).

### ledger — `fiscalPeriodStatus`

**STATE SET ONLY** · `packages/contract/src/entities/ledger.ts`

States: `open` · `locked`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `stockMovementPosting` (packages/contract/src/rules/inventory.ts), `checkBillPaidOn` (packages/contract/src/rules/payables.ts).

### oem-subscription — `oemSubscriptionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/oem-subscription.ts`

States: `active` · `trial` · `expired` · `cancelled`

Money or stock: no — a diagnostic subscription’s standing — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### partWarranty — `partWarrantyStatus`

**STATE SET ONLY** · `packages/contract/src/entities/partWarranty.ts`

States: `pending` · `fitted`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### parts-flow — `partsRequestStatus`

**STATE SET ONLY** · `packages/contract/src/entities/parts-flow.ts`

States: `open` · `sent_to_customer` · `customer_approved` · `customer_rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `expectedCreditHalalas` (packages/contract/src/rules/parts-flow.ts), `matchLine` (packages/contract/src/rules/parts-flow.ts), `matchStatus` (packages/contract/src/rules/parts-flow.ts), `partsOfferTotals` (packages/contract/src/rules/parts-flow.ts), `partsPriceExpired` (packages/contract/src/rules/parts-flow.ts), `partsStep` (packages/contract/src/rules/parts-flow.ts), `saleUnitFromCost` (packages/contract/src/rules/parts-flow.ts), `suggestSupplierQuote` (packages/contract/src/rules/parts-flow.ts).

### payment-token — `paymentTokenStatus`

**STATE SET ONLY** · `packages/contract/src/entities/payment-token.ts`

States: `active` · `removed`

Money or stock: no — a token’s validity (active/removed) — a credential flag; payments move the money, under their own routes.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### promotion — `discountCodeStatus`

**STATE SET ONLY** · `packages/contract/src/entities/promotion.ts`

States: `active` · `paused`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### retention — `retentionRunStatus`

**STATE SET ONLY** · `packages/contract/src/entities/retention.ts`

States: `completed` · `failed`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### time-clock — `timeClockLocationStatus`

**STATE SET ONLY** · `packages/contract/src/entities/time-clock.ts`

States: `inside` · `outside`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `addDays` (packages/contract/src/rules/time-clock.ts), `daysInclusive` (packages/contract/src/rules/time-clock.ts), `isLate` (packages/contract/src/rules/time-clock.ts), `MAX_CORRECTED_SHIFT_MINUTES` (packages/contract/src/rules/time-clock.ts), `needsCorrection` (packages/contract/src/rules/time-clock.ts), `overtimeMinutes` (packages/contract/src/rules/time-clock.ts), `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract/src/rules/time-clock.ts), `weekStartOf` (packages/contract/src/rules/time-clock.ts), `workedMinutes` (packages/contract/src/rules/time-clock.ts).

### time-clock — `timeClockApprovalStatus`

**STATE SET ONLY** · `packages/contract/src/entities/time-clock.ts`

States: `none` · `pending` · `approved` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `addDays` (packages/contract/src/rules/time-clock.ts), `daysInclusive` (packages/contract/src/rules/time-clock.ts), `isLate` (packages/contract/src/rules/time-clock.ts), `MAX_CORRECTED_SHIFT_MINUTES` (packages/contract/src/rules/time-clock.ts), `needsCorrection` (packages/contract/src/rules/time-clock.ts), `overtimeMinutes` (packages/contract/src/rules/time-clock.ts), `TIME_CLOCK_POLICY_DEFAULTS` (packages/contract/src/rules/time-clock.ts), `weekStartOf` (packages/contract/src/rules/time-clock.ts), `workedMinutes` (packages/contract/src/rules/time-clock.ts).

### towing — `towProviderStatus`

**STATE SET ONLY** · `packages/contract/src/entities/towing.ts`

States: `active` · `inactive`

Money or stock: no — a provider directory flag (active/inactive) — the tow-request lifecycle is declared separately.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### towing — `towTruckStatus`

**STATE SET ONLY** · `packages/contract/src/entities/towing.ts`

States: `available` · `busy` · `out_of_service`

Money or stock: no — a truck availability flag — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### vin — `vinCheckDigitStatus`

**STATE SET ONLY** · `packages/contract/src/entities/vin.ts`

States: `valid` · `invalid` · `not_applicable`

Money or stock: no — a computed validation result (valid/invalid/not_applicable) — nothing transitions; it is recalculated.

Guarded by: `bankDayGap` (packages/contract/src/rules/bank-reconciliation.ts), `canUseContract` (packages/contract/src/rules/fleet.ts), `checkReceipt` (packages/contract/src/rules/inventory.ts), `nextMovingAverageCost` (packages/contract/src/rules/inventory.ts), `shelfDraw` (packages/contract/src/rules/inventory.ts), `checkReceive` (packages/contract/src/rules/procurement.ts), `efficiencyBps` (packages/contract/src/rules/technician-kpis.ts), `LATE_ARRIVAL_GRACE_MINUTES` (packages/contract/src/rules/workshop.ts).

### workflow-definition — `workflowDefinitionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workflow-definition.ts`

States: `Draft` · `Active` · `Archived`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workflow — `workflowRunStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workflow.ts`

States: `running` · `approved` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `serviceBayStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `active` · `blocked`

Money or stock: no — a bay availability flag (active/blocked) — capacity, not stock.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `vehicleChecklistStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `in_progress` · `completed`

Money or stock: no — a checklist’s task state (in_progress/completed) — no money or stock changes with it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `tyreSetStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `fitted` · `stored` · `disposed`

Money or stock: no — a tyre set’s location state (fitted/stored/disposed) — a flag, not a quantity movement.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `storageSlotStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `active` · `closed`

Money or stock: no — a storage slot’s state (active/closed) — capacity, not stock.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `storedItemStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `stored` · `released`

Money or stock: no — a stored item’s custody flag (stored/released) — custody, not a stock quantity movement.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `loanerStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `available` · `maintenance` · `retired`

Money or stock: no — a loaner car’s fleet state — a car is an asset, not stock.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-ops — `loanerAgreementStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-ops.ts`

States: `out` · `returned` · `cancelled`

Money or stock: no — a loan-out agreement’s custody state (out/returned/cancelled) — custody of one car, not a stock movement.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### workshop-tool — `toolStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-tool.ts`

States: `available` · `checked_out` · `maintenance` · `retired`

Money or stock: no — a tool availability flag — no money or stock changes with it.

Guarded by: `countToolLoans` (packages/contract/src/rules/tools.ts).

### workshop-tool — `toolWritableStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-tool.ts`

States: `available` · `maintenance` · `retired`

Money or stock: no — the writable subset of the above — see above.

Guarded by: `countToolLoans` (packages/contract/src/rules/tools.ts).

### workshop-tool — `toolRequestStatus`

**STATE SET ONLY** · `packages/contract/src/entities/workshop-tool.ts`

States: `pending` · `approved` · `rejected` · `cancelled` · `fulfilled`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

Guarded by: `countToolLoans` (packages/contract/src/rules/tools.ts).

### zatca-admin — `zatcaUnitStatus`

**STATE SET ONLY** · `packages/contract/src/entities/zatca-admin.ts`

States: `csr_generated` · `compliance_issued` · `compliance_checked` · `active` · `revoked`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.

### zatca-admin — `zatcaSubmissionStatus`

**STATE SET ONLY** · `packages/contract/src/entities/zatca-admin.ts`

States: `pending` · `done` · `rejected`

Money or stock: UNASSESSED — classify this lifecycle before claiming PR-14 progress on it.

No rule guard in `packages/contract/src/rules` names this lifecycle. Any transition constraint is in the route handler, or absent.
