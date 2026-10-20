# State Machines

| Field | Value |
|-------|-------|
| Document ID | SA-ENG-STM-001 |
| Type | Normative |
| Owner | 08 Workshop (facts) / 24 Documentation (structure) |
| Source of truth | `packages/contract/src/entities/*.ts` |
| Generated | No |
| Last verified | 2026-09-05 against `7d83317a` |

Related: [Business Rules](MASTER_BUSINESS_RULES.md) · [Error Handling](ERROR_HANDLING.md) · [Data Model](DATA_MODEL.md)

---

## 1. Where a state machine lives

Every status enum is declared in the shared contract package, not in the app
and not in the server. The client's stepper is a convenience; the transition
table is the rule. A transition that is not listed is refused with
`rule_violated` (422).

Only the job card currently has an explicit transition table. Every other
entity below has an enumerated status set whose legal transitions are enforced
in the service layer rather than in a declared table — that asymmetry is real
and is listed in §5 as a gap.

---

## 2. Job card — the one declared machine

A job card carries two independent state fields, and this is deliberate:

- **`status`** is what the board shows.
- **`stage`** is the gate machine the job walks through.

A gate cannot be skipped, and the board must still be able to say
`in_progress` while the job moves between gates. Collapsing them into one
field would force one of those two truths to give.

### `status` (board)

`pending` · `in_progress` · `completed` · `delivered` · `cancelled`

### `stage` (gate machine)

Declared as `JOB_STAGE_TRANSITIONS` in
`packages/contract/src/entities/jobCard.ts`:

| From | May move to |
|------|-------------|
| `checkin` | `inspection` |
| `inspection` | `estimate` |
| `estimate` | `repair`, `inspection` |
| `repair` | `qc` |
| `qc` | `delivery`, `repair` |
| `delivery` | `invoiced` |
| `invoiced` | `closed` |
| `closed` | — (terminal) |

```
checkin → inspection → estimate → repair → qc → delivery → invoiced → closed
              ↑            │              ↑     │
              └────────────┘              └─────┘
           (estimate revision)         (QC rejection)
```

Two backward edges exist and only two: an estimate can send the job back for
re-inspection, and QC can send it back to repair. Everything else is forward
only.

Guard: `canTransition(from, to)`.

---

## 3. Enumerated statuses by domain

### Workshop and customer-facing

| Entity | States |
|--------|--------|
| Appointment | `confirmed` · `awaiting` · `no-show` · `cancelled` · `completed` |
| Estimate | `draft` · `sent` · `approved` · `rejected` · `expired` |
| Vehicle | `active` · `service` · `inactive` |

### Finance

| Entity | States |
|--------|--------|
| Invoice | `draft` · `unpaid` · `partial` · `paid` · `overdue` · `cancelled` |

`partial` and `overdue` are computed from payment allocation and due date; they
are not set directly by a client. Totals, VAT, rounding and allocation are
server-owned — see `packages/contract/src/rules/money.ts`.

### Procurement and inventory

| Entity | States |
|--------|--------|
| Supplier | `active` · `inactive` |
| Requisition | `draft` · `submitted` · `approved` · `rejected` · `ordered` |
| Purchase order | `draft` · `approved` · `sent` · `receiving` · `received` · `closed` |

`receiving` is a distinct state, not a flag: partial receipt is the normal
case, and receiving must never exceed what was ordered.

### Insurance, fleet and loans

| Entity | States |
|--------|--------|
| Insurance policy | `active` · `expired` · `cancelled` |
| Insurance claim | `submitted` · `under_review` · `approved` · `rejected` · `paid` |
| Fleet contract | `active` · `renewal` · `expired` · `suspended` |
| Loan contract | `active` · `settled` · `defaulted` · `cancelled` |
| Loan repayment | `due` · `paid` · `overdue` |

A claim's `approved` amount is decided by the adjuster at approval and is not
the claimed amount — the two are separate columns.

### HR

| Entity | States |
|--------|--------|
| Employment | `active` · `on_leave` · `terminated` |
| Payroll run | `draft` · `posted` |
| Timesheet | `submitted` · `approved` · `rejected` |
| Leave request | `submitted` · `approved` · `rejected` |

A `posted` payroll run is terminal. Correcting one is a new run, not an edit.

### CRM

| Entity | States |
|--------|--------|
| CRM task | `todo` · `in_progress` · `done` |

---

## 4. Rules that apply to every machine

1. **The server decides.** A client may render only the transitions it believes
   are legal, but the server re-checks every one.
2. **A refused transition is `rule_violated` (422)**, with a message naming the
   rule — not a generic 400.
3. **Terminal is terminal.** `closed`, `posted`, `paid` and `cancelled` are not
   reopened; the corrective action is a new record.
4. **Transitions are audited.** The mutation and its audit row share one
   transaction — see [Database](DATABASE.md) §Audit.
5. **State survives reload.** A status that exists only in client memory is not
   a status.

---

## 5. Known gaps

- Only `jobStage` has a declared transition table. Invoice, purchase order,
  requisition, claim, loan and HR transitions are enforced in service code
  without a single reviewable table. Lifting them into the contract the way
  `JOB_STAGE_TRANSITIONS` is lifted would make them testable in isolation.
- There is no generated state diagram. The ASCII diagram above is
  hand-maintained and will drift; the visual set in
  [`visualizations/`](visualizations/index.html) is likewise hand-built.
