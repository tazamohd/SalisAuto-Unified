<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/control.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - the docs/ tree
       - tools/docs/lib/structure.mjs
       - tools/docs/lib/migration.mjs
-->

# Architecture decisions

**Status:** GENERATED · **Sources as of:** 2026-10-25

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
