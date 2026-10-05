# MIGRATION_MAP

Where each source line's capabilities go in the unified product, and the compatibility strategy
that avoids a big-bang rewrite. Direction of travel is fixed by ADR-002: **legacy's domain onto
the root's control plane**, never the reverse.

---

## 1. Folder provenance in the unified tree

| Unified path | Source repo | Role now |
|---|---|---|
| `app/`, `server/`, `packages/contract/`, `docs/`, `project/`, `project-control/` | `SlClNe` (+ `sicine` consolidation) | **The product.** The only line CI builds and the only line that ships. |
| `legacy/salis-gms/` | `SALIS-GMS` @ `clean-source` | **Feature quarry.** Frozen; read-only source for ports. Not built, not deployed. |
| `apps-v2/` | `sicine` @ `feat/salisauto-implementation` | **Retired as a runtime.** Prisma rewrite, 0 tests, 0 CI. Mined for its 307 generated screens only. |
| `legacy/gms-design-system/` | `GMS` | Scaffold, 14 pages. Not merged — the root design system wins (Agent F). |
| `legacy/erp-scaffold/` | `platform` | Scaffold, 16 pages, React 19. Not merged. |
| `platform/super-app/` | `platformgf` | Identity + wallet rails, DB-only, no entry point. Imported module-by-module if and when wallet is scoped. |
| `audits/` | `mnus` (+ `CDX`, `gpt`) | Audit reports and design blueprint. Evidence, not code. |
| `site/`, `sites/` | `salisco-site`, `SlClNe` | Marketing sites. Dependency-free static builds; deployed separately from the app. |
| `tools/opencode/` | `opncode` | Agent tooling. **Must not enter the product dependency graph.** |
| `chats/` (archived 2026-09-26 at `docs/99_ARCHIVE/design-chats/`), `obsidian-starter-kit/` | design handoff | Design intent and transcripts. Reference material. |

---

## 2. Canonical contracts — settled, and what they replace

These are the shapes every ported capability must adopt. Where the two lines disagree, the root
wins because the root's choice is the one that is enforced rather than merely intended.

| Contract | Canonical | What it replaces |
|---|---|---|
| Tenant key | `org_id` + Postgres FORCE RLS (`server/drizzle/0001_rls.sql`), context set per request (`server/src/db/tenant.ts:33-41`) | legacy `garage_id` with no RLS and 490 unscoped queries |
| Identity | argon2id + JOSE JWT, scope re-derived from the DB (`server/src/security/principal.ts:9-10`) | legacy session auth with 6 bypasses |
| Authorization | 14 roles × 24 modules, server-side, fail-closed (`server/src/security/permissions.ts`) | legacy's three separate RBAC definitions |
| Money | integer **halalas**; VAT in basis points (`packages/contract/src/rules/money.ts`) | legacy float, computed in the browser and trusted by the server |
| IDs | ULID, 26 chars | legacy serial/uuid mix |
| Audit | append-only, same transaction, credential-redacting (`server/src/audit/audit.ts`) | legacy best-effort middleware |
| Validation | Zod contracts in `packages/contract`, shared by both sides | per-route ad-hoc validation |
| API envelope | the existing `packages/contract/src/envelope.ts` shape | — |

**A ported table lands only if it arrives with:** `org_id`, a FORCE RLS policy, halalas for any
money column, an audit hook on every mutation, a Zod contract, and a forward migration. A port
that satisfies five of six is not a port.

---

## 3. Capability routing — what moves, what is rebuilt, what is dropped

| Capability | Where it is best today | Action |
|---|---|---|
| ZATCA Phase 2 | `legacy` (~70% real) | **PORT** to `packages/zatca` (ADR-005). Add canonicalized hashing and the XAdES envelope, which legacy lacks. |
| Digital inspection | `legacy/salis-gms/shared/schema.ts:3854` | **PORT** the model; root has only `localStorage` + a 500-char transition reason. |
| Uploads / media / signatures | `legacy` | **PORT.** Root has no file storage at all — this blocks three journey stages. |
| `job_card_parts` (with `isDeducted`/`deductedAt`) | `legacy` | **PORT** the model onto root's stock ledger. |
| Service reminders | `legacy` | **PORT.** Root's `ClientPortalReminders.tsx:18` is five fake rows. |
| Kiosk / queue sessions | `legacy` | **PORT** (P1). |
| Hijri formatter | `legacy/salis-gms/client/src/lib/hijriDateFormatter.ts` | **PORT** as-is; it is self-contained. |
| Appointments, suppliers | `legacy` (broader) | **PORT** the fields root lacks. Root has 6 scheduling screens and a contract entity but **no `server/src/routes/appointments.ts`**. |
| Auth, RBAC, sessions, audit | root | **KEEP.** Do not port legacy's. |
| Procurement, requisitions, receiving | root | **KEEP**; fix the ledger reconciliation (WP-05). |
| Customers, CRM | root | **KEEP.** |
| Inventory | split — legacy has breadth, root has provability | **KEEP root**, port the missing fields. |
| Design system | root (Agent F: the only tokenised system, with gates) | **KEEP.** Legacy is shadcn/Radix on a contradicting monochrome palette. |
| Payment gateways | `legacy` only | **PORT** when payment collection is scoped; not on the six-month critical path beyond recording payments. |
| Demo login, `AUTH_BYPASS`, session-secret fallback | `legacy` | **DROP.** Never ported. `POST /api/demo/login` is an anonymous passwordless ADMIN route. |
| ~30 speculative tables (metaverse, quantum, holographic, drone, satellite) | `legacy` | **DROP.** |
| Float VAT utilities | `legacy/shared/vatUtils.ts` | **DROP.** Superseded by halalas. |

---

## 4. Compatibility strategy

Nothing here requires a simultaneous cutover, because the legacy line is not running in
production against the unified database. That removes the usual dual-write problem and makes
this a **port**, not a migration of live data.

1. **Legacy stays frozen and readable.** It is never built or deployed from this repo. Its
   value is as a specification with a working implementation attached.
2. **Ports land table-first, behind the existing contract layer.** A new table plus its Zod
   contract plus its RLS policy is a self-contained change that the server suite can prove
   before any screen depends on it.
3. **Screens migrate last**, once WP-01 makes it possible to tell a working screen from a
   convincing one.
4. **No adapter layer between the lines.** An adapter would only be needed if both ran at once,
   and neither ADR-002 nor the deployment story calls for that. Avoiding it removes a whole
   class of drift.

## 5. Route and table mapping

Not yet written at row level. It depends on WP-01: until the front end runs against the API,
the route-to-table mapping on the root line cannot be confirmed by observation, only read off
the source — and the scans found several places where the source and the behaviour disagree.
Producing it is the first task inside WP-06/WP-07 rather than a document written in advance of
the evidence.
