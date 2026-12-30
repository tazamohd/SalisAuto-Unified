# ADR-010 — The four platform tables outside tenant row-level security

**Status:** NORMATIVE · **Owner:** Security architect · **Date:** 2026-09-25

**Decision status:** ACCEPTED, with a required follow-up before any route touches three of the tables.

## Context

Tenant isolation in SALIS AUTO is FORCE row-level security keyed on `org_id` ([ADR-007](../system/adr/adr-007-multi-tenant-orgid.md), [`0001_rls.sql`](../../server/drizzle/0001_rls.sql)). Four tables are outside it. In a database fully migrated on 2026-09-25, `pg_class.relrowsecurity` and `relforcerowsecurity` are both false for exactly these:

| Table | Holds |
|---|---|
| `otp_challenges` | live one-time codes: a hash of each code, its destination (phone or user id), channel, expiry, attempt counter, consumption time |
| `garage_applications` | a workshop's application to join: legal name, CR and VAT numbers, contact name, phone, email, city |
| `supplier_applications` | a supplier's application: company, CR and VAT numbers, contact name, phone, email, categories, regions |
| `system_health` | platform operating metrics: uptime, queue depth, error rate, database size, active sessions |

None of the four has an `org_id` column, and none is in the `tenant_tables` array `0001_rls.sql` loops over. The migration says why: they are "pre-tenant by nature and are reachable only through platform-scoped routes". An application exists before the organization it applies to; a challenge is issued to a phone number before any principal exists to own it. Tenant isolation does not describe them — there is no tenant to isolate them *to*.

That explains why they are outside RLS. It does not, by itself, say what protects them. This ADR records that, and it is not the same answer for all four.

## Decision

The four tables stay outside tenant RLS. Each is protected as follows.

### `otp_challenges` — protected

- **One module.** Every read and write goes through the functions in [`auth/otp.ts`](../../server/src/auth/otp.ts). They are called by the auth service (`src/auth/service.ts`, under `withAuthPlane`) and by the estimate-approval route (`src/routes/estimate-otp.ts`, inside the caller's `withTenant` transaction after the estimate has been loaded under RLS). Because the table has no RLS, the tenant transaction reads it unfiltered. The key it looks up by is the destination phone number, not a tenant.
- **The code is never stored.** `code_hash` holds a SHA-256 of it. A challenge has a time-to-live, an attempt cap (`OTP_MAX_ATTEMPTS`), and a resend throttle (`OTP_RESEND_SECONDS`). Consumption sets `verified_at`, so a code cannot be replayed.
- **Column-level grants.** [`scripts/migrate.ts`](../../server/scripts/migrate.ts) revokes `UPDATE` and `DELETE` on this table from the application role. It then grants `UPDATE` on `attempts` and `verified_at` only. A compromised application role can count an attempt and consume a challenge. It cannot rewrite `code_hash`, extend `expires_at` or redirect `destination`. [`otp-privileges.test.ts`](../../server/tests/otp-privileges.test.ts) proves this as the role itself.
- **Known gap:** DEF-004 in [`DEFECTS.json`](../../project-control/DEFECTS.json). Challenges are not bound to a purpose, so a code issued for one estimate's approval verifies another's for the same phone. Approval codes also share the `sms` channel with login codes. The fix belongs to that defect, not to this ADR.

### `garage_applications`, `supplier_applications`, `system_health` — protected by absence only

The plain fact: **no code path in `server/src` reads or writes these three tables.** Only the schema and the initial migration create them. The blanket grant in [`scripts/migrate.ts`](../../server/scripts/migrate.ts) (`grant select, insert, update, delete on all tables … to` the application role, plus the matching default privileges) gives the application role full CRUD on them. Two of them hold personal and commercial data: phone, email, CR number and VAT number.

So their only protection today is that no route touches them. That is acceptable while it stays true, and only then. The first route to read an application, however well-meant, would get every applicant's contact details across the platform, with no policy to narrow it and no test to notice.

## Consequences

- A tenant request can never reach an application or a health row through RLS, because no policy exists to reach through. It cannot reach one through a route either, because none exists.
- The day a platform screen for reviewing applications is built, isolation for these three tables has to be designed first. It cannot be retrofitted after the route ships.
- Enabling RLS on any of them interacts with an existing guard. [`customer-self-scope.test.ts`](../../server/tests/customer-self-scope.test.ts) (*"covers every table row-level security is enabled on"*) requires every RLS-enabled table to carry an `r_self` restrictive policy, apart from the named plumbing tables (`audit_log`, `idempotency_keys`, `organizations`). A migration that enables RLS on these tables without an `r_self` policy fails that test. That failure is correct: a self-scoped principal must be narrowed everywhere.

## Follow-up

Before any route touches `garage_applications`, `supplier_applications` or `system_health`, do one of the following:

1. **Enable and force RLS with a platform-only policy.** For example: `USING (app_scope() = 'platform') WITH CHECK (app_scope() = 'platform')`. Add a restrictive `r_self` policy that denies self-scoped principals, and a test that a tenant-scoped principal reads nothing. This is the preferred option, because it makes the database refuse what the route forgets.
2. **Or revoke the application role's privileges on them.** Serve the platform screens through a separate, narrowly granted role. This is simpler, but it adds a second database identity to operate.

Until one of these lands, a change that adds a reader or writer for these tables must be treated as a security change and reviewed as one.

## Evidence

- [`0001_rls.sql`](../../server/drizzle/0001_rls.sql): the `tenant_tables` array, and the comment calling the control-plane tables pre-tenant.
- [`scripts/migrate.ts`](../../server/scripts/migrate.ts): the blanket grant, and the `otp_challenges` narrowing with its reasoning.
- [`otp-privileges.test.ts`](../../server/tests/otp-privileges.test.ts): the column grants, proved as the application role.
- [`customer-self-scope.test.ts`](../../server/tests/customer-self-scope.test.ts): the `r_self` coverage guard.
- The absence of readers and writers was established by searching `server/src` for the three table names and their schema identifiers on 2026-09-25. Only `db/schema.ts` matched. Re-run the search before relying on it.

## Amendment — 2026-11-29

The follow-up landed, so no table in this ADR is still outside row-level security:

- [`0114_business_registration.sql`](../../server/drizzle/0114_business_registration.sql) enables and forces RLS on `garage_applications`, with `p_tenant`, `r_self` and `r_external`.
- [`0163_rls_gap_tables.sql`](../../server/drizzle/0163_rls_gap_tables.sql) enables and forces RLS, with a platform-only policy and `r_self`, on `plans`, `supplier_applications` and `system_health` (option 1 above).
- [`0172_rls_auth_challenge_tables.sql`](../../server/drizzle/0172_rls_auth_challenge_tables.sql) does the same for `otp_challenges` and `auth_challenges`, adding `platform_only`, `r_self` and `r_external`. Every reader and writer of these tables runs on the auth plane (`withAuthPlane`, or `issueBoundChallengeOnAuthPlane` / `verifyBoundChallengeOnAuthPlane` in the approval routes). The estimate-approval route no longer touches `otp_challenges` inside the caller's `withTenant` transaction, as the Decision section above describes.
- The column-level grants on `otp_challenges` in `scripts/migrate.ts` still apply on top.
- [`rls-gap-tables.test.ts`](../../server/tests/rls-gap-tables.test.ts) and [`otp-privileges.test.ts`](../../server/tests/otp-privileges.test.ts) prove that RLS is enabled, that the policies exist, and that a tenant-scoped principal is refused.
