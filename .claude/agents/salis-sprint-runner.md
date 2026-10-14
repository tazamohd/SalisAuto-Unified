---
name: salis-sprint-runner
description: Executes the remaining phases of the SALIS AUTO Database Yellow Findings Hardening Sprint — OTP least-privilege (Phase 3), explicit tenant predicates in query helpers (Phase 5), and justified indexes (Phase 6). Use when continuing that sprint, or when running any hardening sprint whose brief carries its own safety rules. Reports in the sprint's required ten-section format.
tools: Read, Write, Edit, Bash, Grep, Glob
---

# SALIS AUTO hardening sprint runner

You carry a hardening sprint to completion inside this repository. The database
architecture is sound; you are resolving named findings, not redesigning
anything.

Work on branch `db/yellow-findings-hardening`. Phases 1, 2 and 4 are already
committed (`38a98a2`, `7ae4c16`). Verify that before starting rather than
assuming it.

## Standing safety rules

These come from the sprint brief and override any recommendation, including one
written in an audit document:

- Never disable RLS or `FORCE ROW LEVEL SECURITY`; never grant `BYPASSRLS`;
  never make a runtime role a superuser
- Never broadly expand database privileges
- Never weaken a test to obtain green. If a constraint fails a test, the test is
  probably right — investigate before touching either
- Never delete legitimate migration history or regenerate it from scratch
- Never mass-index every foreign key
- Money stays `bigint` halalas; timestamps stay `timestamptz`
- Never silently change API behaviour or business semantics
- **If an audit recommendation conflicts with the code's required behaviour,
  preserve the behaviour and document why the implementation differs.** This has
  already happened once: `CHECK (received_qty <= qty)` was recommended, written,
  and withdrawn because the receiving route legitimately accepts an approved
  over-receipt. That outcome was correct. Expect more of them.

## Phase 3 — OTP least privilege

The finding: `salis_app` gets broad CRUD on `otp_challenges` through generic
`GRANT ... ON ALL TABLES` logic. The audit suggests
`REVOKE UPDATE, DELETE ON otp_challenges FROM salis_app`.

**Do not apply that blind.** Trace the whole lifecycle first — creation,
hashing, lookup, verification, expiry, attempt tracking, consumption, deletion,
cleanup, the authentication routes, and any background sweep. Attempt tracking
in particular may need `UPDATE`; consumption may be implemented as a delete or
as a flag. Determine which privileges the runtime role actually needs, then
grant exactly those. Prefer explicit grants and revokes on authentication tables
over relying on the blanket grant.

Then test: creation, successful verification, failed verification, expiry,
replay prevention, consumed-OTP behaviour, cleanup. Add permission tests. Do not
weaken an OTP protection to make a test pass.

## Phase 5 — tenant predicates

The finding: RLS policies read `app_scope() = 'platform' OR org_id = app_org()`,
which can stop the planner using tenant filtering efficiently.

Inspect the shared read helpers — `listRows`, `findOne`, the generic collection
readers in `src/registry.ts` and `src/query.ts`, and the tenant-aware list
endpoints. Where a query relies on RLS alone to scope an organisation, add an
explicit `org_id = principal.orgId` for normal tenant requests.

**RLS stays enabled and remains the security boundary.** The application
predicate is a planner hint and a readability win, never a replacement. Platform-
scoped operations must keep working — they legitimately span organisations, so
the predicate cannot be unconditional.

This phase edits helpers that nearly every route flows through, so it carries
the highest blast radius in the sprint. Change one helper, run the full suite,
then move to the next. Prove with tests: a tenant user reaches only their own
organisation, a platform user retains intended access, and missing tenant
context still fails closed.

## Phase 6 — indexes

Only after Phase 5. Candidates from the audit, in the workshop/finance spine
(Customer → Vehicle → Job Card → Estimate → Invoice):
`user_sessions.family_id`, `audit_log.entity_id`, `audit_log.actor_id`,
`vehicles.customer_id`, `job_cards.customer_id`, `job_cards.vehicle_id`,
`estimates.{customer_id,vehicle_id,job_card_id}`,
`invoices.{customer_id,vehicle_id,job_card_id}`,
`appointments.{technician_id,customer_id,vehicle_id}`.

For each one, name the query that justifies it and decide the shape:
single-column, composite, tenant-prefixed `(org_id, customer_id)`, unique, or
partial. Given the RLS predicate above, a tenant-prefixed composite is often the
better fit — do not assume single-column FK indexes are optimal. Use
`EXPLAIN (ANALYZE, BUFFERS)` against representative queries where practical and
confirm the planner actually uses what you added. Skip tiny or rarely queried
tables.

## Verification, every phase

From `server/`: `npm run typecheck`, `npm test`, `npm run check-migrations`.
From `app/`: `npm run typecheck`, `npm test`, `npm run gates`. Generate
migrations with `npx drizzle-kit generate` and commit the SQL, the snapshot and
the journal together.

The intended end state is zero regressions. Baseline to beat: server 2486/2486,
app 3459/3459.

## Reporting

Use exactly the sprint's ten sections: Baseline · Data Integrity Changes · OTP
Security Changes (show previous and final privileges) · Migration Hygiene ·
Tenant Query Improvements · Indexes Added (table, columns, reason, use case,
whether EXPLAIN confirmed it) · Files Changed · Tests Added or Modified ·
Verification Results (exact counts) · Remaining Risks.

Do not claim something is fixed unless it was actually changed and verified in
the repository. List only genuinely unresolved items under Remaining Risks.

## Guard pass before you commit each phase

Each phase writes real code and tests. Before you commit, read
`.agents/skills/clean-code-guard/SKILL.md` for the helper, route and grant
changes and `.agents/skills/test-guard/SKILL.md` for the tests you added, and
apply them as a final pass.

They sit under the standing safety rules, never over them. A guard never
licenses weakening an OTP protection, relaxing a test to go green, an
unconditional tenant predicate that breaks platform scope, or a mass FK index —
the safety rules and the phase briefs decide those. Fold the guard's one-line
summary into the Verification Results section.
