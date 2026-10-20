# ADR-0017: A job card carries both a status and a stage

- **Status:** Accepted
- **Date:** 2026-09-06 (recorded retrospectively)
- **Owner:** 08 Workshop
- **Source:** `packages/contract/src/entities/jobCard.ts`

## Context

The job card is the central workshop entity, and two different consumers ask
different questions of it.

The board asks *what condition is this job in* — pending, in progress,
completed, delivered, cancelled. That is an operational summary, and several
distinct pieces of work all read as "in progress".

The workflow asks *which gate has this job passed* — check-in, inspection,
estimate, repair, QC, delivery, invoiced, closed. Gates cannot be skipped: a
job may not reach invoicing without passing QC.

Collapsing these into one field forces a choice. A single field with the gate
values makes the board show eight columns where the business wants five. A
single field with the board values loses the gate ordering, and with it the
ability to refuse a skipped gate.

## Decision

Model both.

- **`status`** — the operational status the board shows.
- **`stage`** — the gate machine the job walks through.

`JOB_STAGE_TRANSITIONS` declares the legal moves. A transition not listed is
refused with `rule_violated` (422). Exactly two backward edges exist: estimate
back to inspection (an estimate revision), and QC back to repair (a QC
rejection). Everything else is forward only.

The client's stepper is a convenience. The transition table is the rule.

## Alternatives considered

- **One field with gate values.** The board would have to derive five states
  from eight, in the client, differently in each place that renders a board.
- **One field with board values.** No gate ordering, so nothing can refuse a
  job that reaches invoicing without QC.
- **A separate workflow table.** More faithful for a general workflow engine,
  and heavier than one product's fixed eight-gate process needs.
- **Deriving status from stage.** Tempting, but the mapping is not
  one-directional in practice: a job can be cancelled from several stages, and
  cancellation is a status, not a gate.

## Consequences

- Two fields must stay coherent. Nothing in the type system enforces the
  relationship between them; that coherence is service-layer logic.
- The board and the workflow can each evolve without disturbing the other.
- A skipped gate is refused by the server regardless of what the client offers.
- This is the **only** entity in the product with a declared transition table.
  Invoice, purchase order, requisition, claim, loan and HR transitions are
  enforced in service code without one — recorded as a gap in
  [State Machines](../STATE_MACHINES.md).

## Related

[State Machines](../STATE_MACHINES.md) · [ADR-0001](0001-shared-contract-package.md)
