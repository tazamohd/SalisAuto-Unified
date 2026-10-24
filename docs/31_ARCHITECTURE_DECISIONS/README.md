<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Architecture decisions

**Status:** GENERATED · **Sources as of:** 2026-10-24

ADRs for the decisions the code actually reflects.

## In this section

| Document | Title | Kind |
| --- | --- | --- |
| [`ADR_009_FOREIGN_KEY_POSITION.md`](ADR_009_FOREIGN_KEY_POSITION.md) | ADR-009 — Foreign-key position: which references the database must enforce | authored |
| [`ADR_010_PLATFORM_TABLES_OUTSIDE_TENANT_RLS.md`](ADR_010_PLATFORM_TABLES_OUTSIDE_TENANT_RLS.md) | ADR-010 — The four platform tables outside tenant row-level security | authored |
| [`ADR_011_INVOICE_WITHOUT_JOB_CARD.md`](ADR_011_INVOICE_WITHOUT_JOB_CARD.md) | ADR-011: Can an invoice exist without a job card? (DF-002) | authored |
| [`ADR_012_PAYROLL_POSTING_APPROVAL.md`](ADR_012_PAYROLL_POSTING_APPROVAL.md) | ADR-012: Should payroll posting be an approval against a ceiling? (DF-005) | authored |

## Pre-existing material destined for this section

| Document | Title | Disposition |
| --- | --- | --- |
| [`docs/ADR/0001-shared-contract-package.md`](../ADR/0001-shared-contract-package.md) | ADR-0001: One package defines every shape | `KEEP` |
| [`docs/ADR/0002-money-as-integer-halalas.md`](../ADR/0002-money-as-integer-halalas.md) | ADR-0002: Money is an integer count of halalas | `KEEP` |
| [`docs/ADR/0003-ulid-identifiers.md`](../ADR/0003-ulid-identifiers.md) | ADR-0003: ULIDs, not serial integers, as primary keys | `KEEP` |
| [`docs/ADR/0004-rls-tenant-isolation.md`](../ADR/0004-rls-tenant-isolation.md) | ADR-0004: Tenant isolation lives in the database, not in query code | `KEEP` |
| [`docs/ADR/0005-restrictive-rls-policies.md`](../ADR/0005-restrictive-rls-policies.md) | ADR-0005: Narrowing RLS policies are RESTRICTIVE, not PERMISSIVE | `KEEP` |
| [`docs/ADR/0006-not-found-for-cross-tenant.md`](../ADR/0006-not-found-for-cross-tenant.md) | ADR-0006: A cross-tenant read is 404, never 403 | `KEEP` |
| [`docs/ADR/0007-statement-level-audit-immutability.md`](../ADR/0007-statement-level-audit-immutability.md) | ADR-0007: Audit immutability is enforced by statement-level triggers | `KEEP` |
| [`docs/ADR/0008-two-token-authentication.md`](../ADR/0008-two-token-authentication.md) | ADR-0008: Short bearer access token, database-backed refresh session | `KEEP` |
| [`docs/ADR/0009-optimistic-concurrency.md`](../ADR/0009-optimistic-concurrency.md) | ADR-0009: Optimistic concurrency via a claimed row version | `KEEP` |
| [`docs/ADR/0010-idempotency-keys.md`](../ADR/0010-idempotency-keys.md) | ADR-0010: A reused idempotency key with a different body is refused, not replayed | `KEEP` |
| [`docs/ADR/0011-unconfigured-integrations-refuse.md`](../ADR/0011-unconfigured-integrations-refuse.md) | ADR-0011: An unconfigured integration refuses; it never simulates | `KEEP` |
| [`docs/ADR/0012-fail-fast-configuration.md`](../ADR/0012-fail-fast-configuration.md) | ADR-0012: Configuration is validated once at boot, and no secret has a default | `KEEP` |
| [`docs/ADR/0013-json-logs-with-redaction.md`](../ADR/0013-json-logs-with-redaction.md) | ADR-0013: JSON logs in every environment, redacted at the serialiser | `KEEP` |
| [`docs/ADR/0014-liveness-and-readiness-are-separate.md`](../ADR/0014-liveness-and-readiness-are-separate.md) | ADR-0014: Liveness and readiness are separate endpoints | `KEEP` |
| [`docs/ADR/0015-ratcheting-static-gates.md`](../ADR/0015-ratcheting-static-gates.md) | ADR-0015: Static gates ratchet against a baseline instead of demanding zero | `KEEP` |
| [`docs/ADR/0016-arabic-from-the-same-markup.md`](../ADR/0016-arabic-from-the-same-markup.md) | ADR-0016: Arabic renders from the same markup, and the English literal is the key | `KEEP` |
| [`docs/ADR/0017-job-card-status-and-stage.md`](../ADR/0017-job-card-status-and-stage.md) | ADR-0017: A job card carries both a status and a stage | `KEEP` |
| [`docs/ADR/0018-generated-security-headers.md`](../ADR/0018-generated-security-headers.md) | ADR-0018: One security header set, replicated into every host config | `KEEP` |
| [`docs/ADR/0019-repository-seam.md`](../ADR/0019-repository-seam.md) | ADR-0019: Screens reach data only through a repository seam | `KEEP` |
| [`docs/ADR/0020-soft-deletes.md`](../ADR/0020-soft-deletes.md) | ADR-0020: Records are soft-deleted, never physically removed | `KEEP` |
| [`docs/ADR/0021-blue-and-orange-only-palette.md`](../ADR/0021-blue-and-orange-only-palette.md) | ADR-0021: The palette permits blue and orange, and a hue-band check enforces it | `KEEP` |
| [`docs/ADR/0022-shared-tenant-columns.md`](../ADR/0022-shared-tenant-columns.md) | ADR-0022: One shared column set on every tenant-owned table | `KEEP` |
| [`docs/ADR/README.md`](../ADR/README.md) | Architecture Decision Records | `KEEP` |
| [`docs/system/adr/adr-001-react-spa.md`](../system/adr/adr-001-react-spa.md) | SALIS AUTO — ADR-001: React 18 Single-Page Application over Next.js/SSR | `KEEP` |
| [`docs/system/adr/adr-002-pglite-dev-mode.md`](../system/adr/adr-002-pglite-dev-mode.md) | SALIS AUTO — ADR-002: PGlite for Local Development Mode | `KEEP` |
| [`docs/system/adr/adr-003-repository-seam.md`](../system/adr/adr-003-repository-seam.md) | SALIS AUTO — ADR-003: Repository Seam Pattern for Data Access | `KEEP` |
| [`docs/system/adr/adr-004-drizzle-orm.md`](../system/adr/adr-004-drizzle-orm.md) | SALIS AUTO — ADR-004: Drizzle ORM over Prisma and TypeORM | `KEEP` |
| [`docs/system/adr/adr-005-jwt-httponly.md`](../system/adr/adr-005-jwt-httponly.md) | SALIS AUTO -- ADR-005: JWT Authentication with httpOnly Cookies | `KEEP` |
| [`docs/system/adr/adr-006-integer-halalas.md`](../system/adr/adr-006-integer-halalas.md) | SALIS AUTO -- ADR-006: Money Storage as Integer Halalas | `KEEP` |
| [`docs/system/adr/adr-007-multi-tenant-orgid.md`](../system/adr/adr-007-multi-tenant-orgid.md) | SALIS AUTO -- ADR-007: Multi-Tenancy via org_id with Row-Level Security | `KEEP` |
| [`docs/system/adr/adr-008-zatca-xml-generation.md`](../system/adr/adr-008-zatca-xml-generation.md) | SALIS AUTO -- ADR-008: ZATCA Phase 2 E-Invoicing XML Generation | `KEEP` |
| [`docs/unification/ARCHITECTURE_DECISIONS.md`](../unification/ARCHITECTURE_DECISIONS.md) | ARCHITECTURE_DECISIONS | `UPDATE` |

Dispositions come from the [migration ledger](../00_DOCUMENT_CONTROL/MIGRATION_LEDGER.md); the reasoning is in the [migration manifest](../00_DOCUMENT_CONTROL/DOCUMENTATION_MIGRATION_MANIFEST.md). Material moves one section per change so each move stays reviewable.

## Around this section

- Previous: [Release and certification](../30_RELEASE_CERTIFICATION/README.md)
- Next: [Metrics, KPI and reporting](../32_METRICS_KPI_REPORTING/README.md)
- [Documentation index](../00_DOCUMENT_CONTROL/DOCS_INDEX.md) · [Gap report](../00_DOCUMENT_CONTROL/DOCUMENTATION_GAP_REPORT.md) · [Owner actions](../03_PRINCE2_GOVERNANCE/OWNER_ACTIONS.md)
