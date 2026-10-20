# Event Sourcing and CQRS at SalisAuto — When to Apply, When Not, Operational Reality

**Document type:** Engineering practice deep dive
**Audience:** Architects, tech leads, domain teams considering event-sourcing adoption, platform engineering
**Status:** Production reference
**Related canonical topic:** `_TOPIC_FULL/distributed_systems.md`, `theme_03/16_postgres_at_scale.md`

---

## Executive Summary

Event sourcing — persisting domain events as the source of truth rather than the current state — and Command Query Responsibility Segregation (CQRS) — separating the write model from the read model — are powerful patterns that solve real problems and create new ones. They are not universally applicable. Applied to the wrong domain, they introduce complexity that pays no dividend; applied to the right domain, they unlock capabilities that other architectures cannot match. This document specifies the SalisAuto position on event sourcing and CQRS: where the patterns earn their keep, where they don't, the implementation patterns the team adopts when applying them, the operational reality of running event-sourced systems in production, and the migration paths into and out of the patterns. The document is opinionated because opinionated guidance is what teams need on patterns this consequential.

---

## Table of Contents

1. The Patterns and What They Solve
2. Where Event Sourcing Earns Its Keep at SalisAuto
3. Where It Doesn't — The Costs You Pay
4. CQRS Without Event Sourcing
5. Implementation Patterns
6. Operational Reality
7. Migration Paths
8. Use Cases
9. Related Topics
10. Sources
11. Audiences

---

## 1. The Patterns and What They Solve

### 1.1 Event Sourcing Defined

Event sourcing makes the sequence of domain events the source of truth. Current state is derived by replaying events. The append-only event log is the system's primary persistent artifact. Reconstruction is by replay; temporal queries (what was the state at time T?) are trivial; audit is built-in because every state change is an event with timestamp and actor.

### 1.2 CQRS Defined

CQRS separates the write model (commands that mutate state) from the read model (queries that present state). The write model is optimised for consistency and business logic; the read model is optimised for query performance and consumer convenience. The two models communicate through the event stream (in an event-sourced system) or through other change-propagation mechanisms (in a non-event-sourced CQRS system).

### 1.3 The Problems They Solve

Event sourcing solves: rich auditability (the event log is the audit log), temporal queries (replay to any point in time), late-arriving business requirements (replay events into new projections), reproducible state transitions (replay deterministically), and natural integration with event-driven downstream consumers.

CQRS solves: query-vs-command performance optimisation conflicts (different models for different needs), scaling reads independently from writes, multiple read-model representations of the same domain (a list view, a detail view, an analytics view), and reducing coupling between transactional and analytical workloads.

### 1.4 The Problems They Don't Solve

Event sourcing does not solve: the need to think clearly about the domain, the need to design good schemas, the need for operational discipline. It does not eliminate database complexity — it shifts it from "managing mutable state" to "managing event streams and projections." Teams adopting event sourcing for the wrong reasons (resume-driven development, cargo-cult adoption from successful peers in different domains) usually regret it.

## 2. Where Event Sourcing Earns Its Keep at SalisAuto

### 2.1 The Job-Card Lifecycle

A job-card moves through a structured lifecycle: created, scheduled, assigned, started, paused, resumed, parts requested, parts received, work logged, customer-approval requested, customer-approved, completed, invoiced, archived. Each transition is a meaningful event. Auditors and customers ask "show me the history of this job-card" — and the answer is the event stream.

The current state of a job-card (which we project from the events) is what the workshop UI displays. The events are what we store. Customers contesting an invoice trigger event-stream replay to reconstruct what happened. Service-quality investigations trace through the event stream. The job-card domain is a textbook event-sourcing fit.

### 2.2 The Customer Service Communication Log

Customer communications (calls, SMS, WhatsApp, email, in-person notes) accumulate into a per-customer history that is itself the value. The communication-log domain treats each communication as an event; the current state is "no current state, just the history."

### 2.3 The Audit and Compliance Domain

Several regulatory contexts — ZATCA invoice generation, SAMA-aligned financial audit trails, NCA-aligned operational audit — require the immutable record of what happened. The event-sourced design naturally produces the immutable record. Replay against the event log produces the audit report.

### 2.4 The Anti-Pattern: Mutable Data with Modest History Need

A SKU master record with current price, current stock-on-hand, current supplier reference is not an event-sourcing fit. The history is useful but the current state is what 99% of consumers need; the natural model is "current state with history side-table." Forcing event sourcing here adds complexity without benefit.

## 3. Where It Doesn't — The Costs You Pay

### 3.1 The Schema Evolution Burden

Events are immutable once written. Schema changes to events require either upcasting (versioning each event type and transforming on read) or migration (rewriting historical events, which compromises the immutability promise). Neither is free; the schema-evolution discipline is the principal cost.

### 3.2 The Projection-Lag Problem

Read-model projections lag the write model by some amount. The lag is usually milliseconds but can grow during high write volume or projection deployment. Consumers expecting read-your-writes consistency need to handle the lag explicitly — either by reading from the write model directly, by polling the projection, or by accepting eventual consistency.

### 3.3 The Operational Complexity

Operating an event-sourced system requires expertise in the event store, the projection runtime, the catch-up replay mechanism, the snapshotting strategy, and the schema-evolution tooling. The operations team's skill profile must include the patterns; a small team without the expertise will struggle.

### 3.4 The Debugging Difficulty

"Why does this read model show X?" is harder to answer than "why does this row in this table contain X?". The reasoning chain spans the event stream, the projection logic, and the projection runtime. Debugging tooling — event-stream browsers, projection-replay tools, state-comparison views — needs investment.

## 4. CQRS Without Event Sourcing

### 4.1 The Pragmatic Middle Ground

Many systems benefit from CQRS without needing the full event-sourcing commitment. The write model uses traditional persistence (a relational database with the canonical row-level state); the read model is built from changes propagated by change-data-capture (CDC) or by application-level event publishing.

### 4.2 The CDC Pattern

PostgreSQL's logical replication and tools built on it produce a change stream from the write database. The change stream feeds the read projections — separate read databases optimised for their queries, search indices, analytics warehouses. The pattern delivers the read-write separation without the event-sourcing complexity.

### 4.3 The Application-Level Event Publishing Pattern

When the write model deliberately publishes domain events (as it might for downstream integration anyway), those events feed the read projections in addition to the integration consumers. The pattern aligns CQRS with the broader integration architecture.

### 4.4 The SalisAuto Practice

The SalisAuto practice uses CQRS-without-event-sourcing for several domains where the read-write separation matters but the temporal-replay value is lower: the customer-search index (fed by CDC), the analytics warehouse (fed by CDC), the parts-inventory projection (fed by CDC), the reporting database (fed by CDC). Full event sourcing is reserved for the domains where the events themselves are the value.

## 5. Implementation Patterns

### 5.1 The Event Store

The SalisAuto event store is PostgreSQL with an append-only events table per domain stream. Each event row carries the stream ID, the version within the stream, the event type, the event payload (JSONB), the metadata (actor, timestamp, correlation ID), and the optional checkpoint identifier. The append-only constraint is enforced by the database; the per-stream version monotonicity is the optimistic-concurrency control.

### 5.2 The Aggregate Reconstruction

A domain aggregate is reconstructed by replaying its event stream. Performance is supported by snapshotting — periodic captures of the aggregate state at a version, allowing replay to start from the snapshot rather than from the beginning. The snapshot cadence balances reconstruction time against snapshot storage.

### 5.3 The Projection Runtime

Projections are processes that consume the event stream and update the read model. Each projection has its checkpoint (the last consumed event); after a restart, it resumes from the checkpoint. The runtime supports parallel projections per event stream and handles back-pressure when the read database is slow.

### 5.4 The Schema Evolution

Schema evolution uses event-type versioning. A new version of an event type can be introduced; old events of the prior version are upcast on read. The upcast logic is tested deterministically against historical data. The discipline is enforced through the event-schema registry.

```
+--------------------------------------------------------------+
|                Event-Sourced Domain Architecture             |
+--------------------------------------------------------------+
|                                                              |
|  Command                                                     |
|     |                                                        |
|     v                                                        |
|  Aggregate (reconstructed from events + snapshot)            |
|     |                                                        |
|     v                                                        |
|  Domain logic produces new event(s)                          |
|     |                                                        |
|     v                                                        |
|  Append to event store (optimistic concurrency)              |
|     |                                                        |
|     +---> Subscribers (in-process and out-of-process)        |
|     |          |                                             |
|     |          v                                             |
|     |     Projection runtime                                 |
|     |          |                                             |
|     |          v                                             |
|     |     Read model (PostgreSQL, ElasticSearch, others)     |
|     |                                                        |
|     +---> Integration consumers (downstream services)        |
|                                                              |
+--------------------------------------------------------------+
```

## 6. Operational Reality

### 6.1 The Event Store as the Primary Asset

The event store is the most important asset in an event-sourced domain. Backup, replication, disaster recovery, and operational discipline around the event store are non-negotiable. The SalisAuto event-store operations use PostgreSQL streaming replication with point-in-time recovery and offsite backup.

### 6.2 The Projection Recovery

Projections can be rebuilt from scratch by replaying the event stream. The rebuild capability is exercised periodically as a chaos drill — pick a projection, drop it, rebuild it, measure the time. The recovery confidence is the operational reward of the discipline.

### 6.3 The Storage Growth

Event stores grow monotonically. The growth rate is the event-emission rate. Storage planning is multi-year. Cold-storage tiers for older events (older than the active business horizon) are operated for cost management.

### 6.4 The On-Call Burden

The on-call burden for event-sourced domains is concentrated in projection lag and event-store performance. The runbook for the on-call engineer specifies the lag-detection mechanism, the lag-recovery approach, and the escalation criteria.

## 7. Migration Paths

### 7.1 Adopting Event Sourcing

Adopting event sourcing in an existing domain typically proceeds in stages. The team starts by emitting events from the current write model in addition to its current persistence (the events shadow the state writes). When the event stream is reliable and complete, the team builds projections from the event stream. When the projections are reliable, the team can either switch to event-sourced primary (the events are the source of truth) or stay in the dual-write pattern.

### 7.2 The Dual-Write Risk

The intermediate dual-write state is risky — the canonical state and the event stream can drift. The SalisAuto practice is to keep the dual-write phase short and to validate continuously against state-vs-events reconciliation.

### 7.3 Migrating Away

Migrating away from event sourcing is rare but possible. The current state is materialised into a traditional persistence model; the events are retained as audit history; the application logic is shifted to operate against the materialised state directly. The migration is structurally similar to the adoption but in reverse.

### 7.4 The Decision Documentation

Every event-sourcing adoption decision is documented in the architecture decision record (ADR). The ADR captures the domain context, the alternative considered, the chosen pattern, the trade-offs, and the operational commitment. The ADR is referenced in future debates about the pattern.

| Domain | Pattern | Rationale |
|---|---|---|
| Job-card | Event-sourced | Rich audit, temporal replay, transition semantics |
| Customer profile | Traditional + CDC | Current state primary; history secondary |
| Customer communications | Event-sourced | History is the value |
| Parts inventory | Traditional + CDC | Current quantities primary |
| ZATCA invoice | Event-sourced | Immutable audit imperative |
| Workshop schedule | Traditional | Current schedule primary; history low-value |
| Financial ledger | Event-sourced | Immutable audit imperative |
| Marketing campaigns | Traditional + CDC | Current campaign primary |

## 8. Use Cases

**Use Case 1 — Job-Card Event-Sourcing Implementation.** The workshop-operations team migrates the job-card domain from a CRUD-on-PostgreSQL model to an event-sourced model. The migration proceeds: dual-write phase (events emitted alongside state writes) for 4 weeks; reconciliation validation; full cut-over to event-sourced primary in week 5. The post-migration audit capability is materially stronger — a job-card history query that previously required joining 6 tables now reads the event stream directly. The customer-dispute resolution time drops from average 22 minutes (with manual reconstruction) to 4 minutes.

**Use Case 2 — Parts Inventory Decision Against Event Sourcing.** The parts-inventory team considered event sourcing for the SKU-quantity domain. The ADR captured: the read pattern is overwhelmingly "current quantity" (99% of reads), the write pattern is high-volume (transactional stock movements), the temporal-history value exists but is satisfied by a quantity-change history table, the team's event-sourcing experience is limited. The decision: CQRS-without-event-sourcing using CDC from the canonical SKU-quantity table to the search index and the analytics warehouse. The decision saved the team from a significant complexity adoption that would have paid limited dividend.

**Use Case 3 — Financial Ledger Audit Capability.** The financial-ledger domain operates with event sourcing from day one. The ADR captured: immutable audit imperative under SAMA-aligned audit, multi-projection requirement (real-time balance, period-end statements, audit query view), temporal-replay value for any-date-point balance reconstruction. The implementation has run for 22 months with zero data-integrity incidents; the audit team's quarterly review notes the audit-trail quality as a strength.

## 9. Related Topics

- `theme_03/16_postgres_at_scale.md` — PostgreSQL operational depth
- `theme_03/08_database_migration_safety.md` — Schema evolution discipline
- Change-data-capture tooling and patterns
- Domain-driven design and aggregate modeling
- Multi-tenant data isolation
- Audit and compliance evidence production

## 10. Sources

- Greg Young event-sourcing reference materials
- Martin Fowler's writing on CQRS and event sourcing
- SalisAuto internal ADRs for adopted domains
- PostgreSQL logical replication documentation
- Domain-driven design source materials

## 11. Audiences

- Architects considering event-sourcing adoption
- Domain team tech leads
- Platform engineering team operating the event store
- Audit and compliance teams reviewing event-source domains
- On-call engineers for event-sourced services
- Engineering leadership reviewing pattern-adoption decisions
