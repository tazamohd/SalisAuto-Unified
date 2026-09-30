<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/architecture.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/entities/*.ts
       - packages/contract/src/rules/*.ts
-->

# State machines

**Status:** GENERATED · **Sources as of:** 2026-09-27

## What is and is not declared

All 29 lifecycles in the contract declare a machine-readable transition table. A move a table does not list is refused — by `checkLifecycleTransition` in the generic collection router, or by the same tables in the bespoke transition routes — so every diagram below is a guarantee the code makes, not a picture of what a handler happens to check.



## appointment — `APPOINTMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/appointment.ts` · 5 states, 10 legal transitions

The appointment's own lifecycle, now declared rather than implied. A booking moves between `awaiting` and `confirmed` while it is still in the future, and ends exactly once: kept (`completed`, which `POST /appointments/:id/job-card` performs), `cancelled`, or a `no-show`. An ended appointment is terminal — the work it became lives on the job card's stage machine, and reopening a booking here would desynchronise the two.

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

## crm — `CRM_TASK_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/crm.ts` · 3 states, 5 legal transitions

The task's lifecycle. Work starts as `todo`, is picked up, and finishes — and a finished task can be reopened (`done → todo`), because "actually, not done" is a fact a task board needs to be able to record. What it can never do is skip the work: `todo → done` directly is legal for a task completed the moment it was picked up, but a `done` task returns to `todo`, never straight back to `in_progress` without being re-taken.

```mermaid
stateDiagram-v2
  todo --> in_progress
  todo --> done
  in_progress --> todo
  in_progress --> done
  done --> todo
```

| From | To |
| --- | --- |
| `todo` | `in_progress` |
| `todo` | `done` |
| `in_progress` | `todo` |
| `in_progress` | `done` |
| `done` | `todo` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## declined-job — `DECLINED_JOB_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/declined-job.ts` · 7 states, 23 legal transitions

The follow-up pipeline. The open states (declined → scheduled → contacted → reconsidering) may move freely among themselves, because a follow-up conversation does not proceed in a straight line — a customer who was contacted can ask to be called again next month. Resolution is one of the three `resolvedAt` states. `approved_later` keeps one door open: the same customer who approved later may change their mind again, which reopens the row as `reconsidering` and clears `resolvedAt` (the writer derives it). A permanent decline and an expiry close the record for good.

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
| `approved_later` | `reconsidering` |
| `permanently_declined` | _terminal_ |
| `expired` | _terminal_ |

Terminal states: `permanently_declined`, `expired`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## estimate — `ESTIMATE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/estimate.ts` · 5 states, 9 legal transitions

The estimate's lifecycle — the money document whose approval is gated on a ceiling and segregation of duties. Status never moves through a patch (`estimateUpdate` omits it): a draft is sent, decided (approved or rejected), and a sent estimate that outlives its `validUntil` expires. Approved and rejected are decisions and do not reopen — a changed estimate is a revision, a new row with its own trail. Expired is terminal too: an expired estimate is refused by the approval route's freshness check, so no writer may legally move it anywhere.

```mermaid
stateDiagram-v2
  draft --> sent
  draft --> approved
  draft --> rejected
  sent --> approved
  sent --> rejected
  sent --> expired
  approved --> [*]
  rejected --> [*]
  expired --> [*]
```

| From | To |
| --- | --- |
| `draft` | `sent` |
| `draft` | `approved` |
| `draft` | `rejected` |
| `sent` | `approved` |
| `sent` | `rejected` |
| `sent` | `expired` |
| `approved` | _terminal_ |
| `rejected` | _terminal_ |
| `expired` | _terminal_ |

Terminal states: `approved`, `rejected`, `expired`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## fleet — `FLEET_CONTRACT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/fleet.ts` · 4 states, 9 legal transitions

The service contract's lifecycle. `renewal` is the negotiation window a live contract enters as its end approaches; `POST /fleets/:id/renew` is the way back to `active` — from `renewal`, from `suspended`, or from `expired` (a lapsed contract can still be won back). `suspended` holds the account without ending it. Every state can reach `expired`, because a contract ends when its term does, whatever it was doing.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 3 states, 5 legal transitions

The employment lifecycle. Leave is a round trip — an employee comes back — but termination is not: a terminated employment is a historical fact about the organization, not a state a row passes through again.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 2 states, 2 legal transitions

The payroll run's lifecycle, and §5b in one line: a run is drafted, then posted once by `POST /payroll/runs/:id/post`, which freezes the totals. Posted is terminal — a posted run cannot be reopened or edited, only corrected by a new run.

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

## hr — `DECISION_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/hr.ts` · 3 states, 4 legal transitions

The shared three-state decision machine — the shape a submitted record that waits for one yes-or-no decision takes. The `timesheets` collection follows it (a submitted timesheet is approved or rejected by HR), and so do leave requests, whose `leaveStatus` enum carries the same three states and whose `routes/leave.ts` decisions are checked against this table. A decision does not reopen: a rejected timesheet is re-entered, not un-rejected.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/inspection.ts` · 2 states, 2 legal transitions

The evidence stage, declared as the fixed lifecycle it is. A media row's stage is chosen at upload — the file records what the vehicle looked like before or after the work — and `inspectionMediaUpdate` deliberately accepts only annotation overlays, so no write can relabel evidence after the fact. Both rows are empty on purpose: that *is* the declaration, and it is what makes "evidence is never restaged" a stated rule rather than an accident of one schema.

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

## insurance — `INSURANCE_POLICY_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/insurance.ts` · 3 states, 4 legal transitions

The policy's lifecycle. A policy is in force, then ends exactly once — by reaching its end date (`expired`) or being withdrawn (`cancelled`). Neither end state revives: a customer who renews is sold a new policy with its own number and term, not the old one resurrected.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/insurance.ts` · 5 states, 8 legal transitions

The claim's adjudication lifecycle, matching `routes/insurance-claims.ts` gate for gate: a claim is submitted, may be taken under review, and is then decided — approved against a ceiling with segregation of duties, or rejected with a reason. Only an approved claim settles (`paid`); a rejected or paid claim is closed, and no decision reopens.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/invoice.ts` · 6 states, 11 legal transitions

The invoice's lifecycle — the tax document whose issue is hashed into the ZATCA chain. A draft is issued (`unpaid`) or cancelled; once issued the row is immutable and the only moves left are the payment-derived ones: `partial` as money arrives, `paid` when the balance reaches zero, `overdue` when the due date passes with money still outstanding. `paid` and `cancelled` are terminal — money is never un-taken, and a cancelled document is referenced by nothing.

```mermaid
stateDiagram-v2
  draft --> unpaid
  draft --> cancelled
  unpaid --> partial
  unpaid --> paid
  unpaid --> overdue
  partial --> paid
  partial --> overdue
  overdue --> partial
  overdue --> paid
  cancelled --> [*]
  paid --> [*]
```

| From | To |
| --- | --- |
| `draft` | `unpaid` |
| `draft` | `cancelled` |
| `unpaid` | `partial` |
| `unpaid` | `paid` |
| `unpaid` | `overdue` |
| `partial` | `paid` |
| `partial` | `overdue` |
| `overdue` | `partial` |
| `overdue` | `paid` |
| `paid` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `paid`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## jobCard — `JOB_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/jobCard.ts` · 5 states, 7 legal transitions

The board status, declared so its two writers agree with each other. It is *derived*: the stage machine (`JOB_STAGE_TRANSITIONS`) is the rule, and `STATUS_FOR_STAGE` in `server/src/routes/workshop.ts` maps each stage to the status the board shows. This table is what that mapping is checked against, so the board status can never walk somewhere the stage machine did not lead: pending while checked in, in_progress through the work, completed at delivery, delivered once closed — or cancelled, which only a direct cancellation may set and which nothing currently does.

```mermaid
stateDiagram-v2
  pending --> in_progress
  pending --> cancelled
  in_progress --> completed
  in_progress --> cancelled
  completed --> delivered
  cancelled --> [*]
  delivered --> [*]
```

| From | To |
| --- | --- |
| `pending` | `in_progress` |
| `pending` | `cancelled` |
| `in_progress` | `completed` |
| `in_progress` | `cancelled` |
| `completed` | `delivered` |
| `delivered` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `delivered`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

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

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## loan — `LOAN_CONTRACT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/loan.ts` · 4 states, 6 legal transitions

The finance contract's lifecycle. A live contract ends once — paid through (`settled`), `defaulted`, or `cancelled` before drawdown completes — and no ending reopens: a restructured loan is a new contract, so the old row stays as the record of what was originally financed.

```mermaid
stateDiagram-v2
  active --> settled
  active --> defaulted
  active --> cancelled
  settled --> [*]
  defaulted --> [*]
  cancelled --> [*]
```

| From | To |
| --- | --- |
| `active` | `settled` |
| `active` | `defaulted` |
| `active` | `cancelled` |
| `settled` | _terminal_ |
| `defaulted` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `settled`, `defaulted`, `cancelled`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## loan — `LOAN_REPAYMENT_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/loan.ts` · 3 states, 4 legal transitions

One instalment's lifecycle. An instalment falls `due`, becomes `overdue` when its date passes, and either state ends at `paid` — the only way money owed stops being owed. Paid is terminal: an instalment is never un-paid, and a refund is a contract-level event, not a schedule edit.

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
| `overdue` | `paid` |
| `paid` | _terminal_ |

Terminal states: `paid`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_MEMBER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 3 states, 3 legal transitions

A trading partner's lifecycle: onboarded (`pending`), activated, and suspendable while active. Suspension is reversible — a supplier who made good comes back — but a member cannot be walked straight from `pending` to `suspended`, because suspending someone you have never traded with states a history that does not exist.

```mermaid
stateDiagram-v2
  pending --> active
  active --> suspended
  suspended --> active
```

| From | To |
| --- | --- |
| `pending` | `active` |
| `active` | `suspended` |
| `suspended` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 5 states, 10 legal transitions

The sourcing request's lifecycle, the spine of the domain: `open`, quoted by a member, `ordered` when a quotation is accepted (the accept route does that, together with rejecting the siblings), then closed — or cancelled while still being sourced. Both ends reopen (`open`): re-sourcing a part is the same request again, and the writer clears the stale end-date rather than leaving it behind. Each forward move stamps its own timestamp in the writer; an ordered request can only be closed, not cancelled — the order it raised has its own cancellation.

```mermaid
stateDiagram-v2
  open --> quoted
  open --> closed
  open --> cancelled
  quoted --> ordered
  quoted --> closed
  quoted --> cancelled
  ordered --> closed
  ordered --> cancelled
  closed --> open
  cancelled --> open
```

| From | To |
| --- | --- |
| `open` | `quoted` |
| `open` | `closed` |
| `open` | `cancelled` |
| `quoted` | `ordered` |
| `quoted` | `closed` |
| `quoted` | `cancelled` |
| `ordered` | `closed` |
| `ordered` | `cancelled` |
| `closed` | `open` |
| `cancelled` | `open` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## parts-network — `PARTS_NETWORK_QUOTATION_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/parts-network.ts` · 4 states, 6 legal transitions

A quotation, once sent, ends exactly once. `accepted` is reachable only through the accept route — which also rejects the sibling quotations and raises the order, which is why `partsNetworkQuotationUpdate` omits it from the statuses a patch may carry. A quotation is never revisited after an ending: the member quotes again if the price moves.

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

The order's lifecycle, each move stamping its own timestamp server-side: `placed`, `shipped`, `received` — or `cancelled`, but only while the goods are still on the road. A shipment that has arrived is a stock fact (`received` books the quantity), not a delivery option someone reconsiders.

```mermaid
stateDiagram-v2
  placed --> shipped
  placed --> cancelled
  shipped --> received
  cancelled --> [*]
  received --> [*]
```

| From | To |
| --- | --- |
| `placed` | `shipped` |
| `placed` | `cancelled` |
| `shipped` | `received` |
| `received` | _terminal_ |
| `cancelled` | _terminal_ |

Terminal states: `cancelled`, `received`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## procurement — `SUPPLIER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 2 states, 2 legal transitions

A vendor directory entry is active or inactive, and either way round is reversible — a supplier who returns comes back. Deactivation is the directory's soft "we no longer buy from this one"; it is not a lifecycle end, and a hard removal is the generic router's delete, not a status.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 5 states, 6 legal transitions

The request-to-buy pipeline, matching `routes/procurement.ts` gate for gate: drafted, `submitted` for decision, then `approved` (ceiling and segregation of duties checked) or `rejected` with a reason. An approved requisition ends at `ordered` — the purchase order raised from it marks it so it cannot be raised twice. A draft is withdrawn by deletion or edited in place; it is never *rejected*, because a rejection is a decision about a request that was actually made, and `rejected` and `ordered` are ends.

```mermaid
stateDiagram-v2
  draft --> submitted
  submitted --> approved
  submitted --> rejected
  approved --> ordered
  rejected --> [*]
  ordered --> [*]
```

| From | To |
| --- | --- |
| `draft` | `submitted` |
| `submitted` | `approved` |
| `submitted` | `rejected` |
| `approved` | `ordered` |
| `rejected` | _terminal_ |
| `ordered` | _terminal_ |

Terminal states: `rejected`, `ordered`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## procurement — `PURCHASE_ORDER_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/procurement.ts` · 6 states, 10 legal transitions

The purchase order's lifecycle. A draft is `approved` (ceiling and segregation of duties checked) and may then be `sent` to the supplier; a sent or approved order `receives` stock line by line — `receiving` while any line is short, `received` when every line has met its ordered quantity, which one complete receipt may reach from any receivable state — and a fully received order is `closed`. Approval is the money gate and nothing moves before it: the receiving route refuses a draft outright.

```mermaid
stateDiagram-v2
  draft --> approved
  draft --> sent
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
| `draft` | `sent` |
| `approved` | `sent` |
| `approved` | `receiving` |
| `approved` | `received` |
| `sent` | `receiving` |
| `sent` | `received` |
| `receiving` | `received` |
| `received` | `closed` |
| `closed` | _terminal_ |

Terminal states: `closed`. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## subscription — `SUBSCRIPTION_REQUEST_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/subscription.ts` · 3 states, 4 legal transitions

The plan request's lifecycle. A tenant files; the platform side decides — which is why no review endpoint exists in the tenant-facing API yet (see `routes/subscription.ts`): the tenant does not approve its own plan change. Approved and rejected are the decisions, and neither reopens; a rejected tenant files a new request.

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

## training — `TRAINING_COURSE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/training.ts` · 3 states, 5 legal transitions

The catalogue lifecycle: written (`draft`), published (`active` — enrolments require it), retired (`archived`). A published course can go back to draft to finish the writing, and an archived one can return — reactivated, or back to draft — because retirement is a catalogue decision, not a historical fact. A draft has never been published, so it cannot leap straight to archived. `publishedAt`/`archivedAt` are derived from these moves by the writer, and cleared when the row leaves the state they describe, never posted.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/training.ts` · 4 states, 7 legal transitions

Progress through one course: enrolled, working, finished — or withdrawn, which is a real state rather than a deletion (the roster's history). A completion can be corrected — a withdrawn enrolment is the recording of a departure, which can happen after someone was marked complete — but a withdrawal is final: someone who returns is enrolled anew, so the record shows both facts. `completedAt` is derived from the move into `completed` and cleared when the row leaves it, never posted.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/vehicle.ts` · 3 states, 5 legal transitions

The vehicle's operational lifecycle. `service` is a round trip (the car comes back to the floor); `inactive` is the ledger's way of retiring a vehicle that is still someone's property, and is reversible — a sold-then- returned or mistakenly retired vehicle comes back. Nothing here says anything about a job card: work in the workshop is the stage machine's business, not the directory's.

```mermaid
stateDiagram-v2
  active --> service
  active --> inactive
  service --> active
  service --> inactive
  inactive --> active
```

| From | To |
| --- | --- |
| `active` | `service` |
| `active` | `inactive` |
| `service` | `active` |
| `service` | `inactive` |
| `inactive` | `active` |

Terminal states: none. Enforced by `checkLifecycleTransition` (`packages/contract/src/rules/lifecycles.ts`) and the routes and writers that own this lifecycle's writes.

## warehouse — `WAREHOUSE_ZONE_STATUS_TRANSITIONS`

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/warehouse.ts` · 3 states, 5 legal transitions

The zone's lifecycle: in service, out for `maintenance` (a round trip — `maintenanceSince` is derived from the move in and cleared on the way back), or `closed`, which retires the bay for good. A closed zone cannot reopen: parts still assigned to it are re-binned, not the bay resurrected.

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

**DECLARED TRANSITION TABLE** · `packages/contract/src/entities/warranty.ts` · 3 states, 5 legal transitions

The warranty's lifecycle. `claimed` is the cover being used — the row stays claimed while the claim stands (`claimedAt` records when it began), and a withdrawn or refused claim puts the warranty back in force, clearing the date. Cover always ends at `expired`, claimed or not. An expired warranty is history; a replacement is a new row with its own term.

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
