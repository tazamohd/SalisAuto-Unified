# SALIS Platform — Full Repository Audit Report

**Date**: 2026-06-23
**Branch**: `feat/platform-s0-s1.5`
**Auditor**: platform-auditor (Opus)
**Scope**: All three top-level directories — `platform/`, `gms/`, `fleetco/`

---

## 1. IDENTITY — What Each Directory Is

| Directory | Identity | State |
|-----------|----------|-------|
| `platform/` | Shared rails for the SALIS super app — Identity SSO + Wallet/Ledger | **Active development** (S1.5/S2). Schema complete, wallet services implemented, identity stubs ready. |
| `gms/` | **SALIS AUTO** — production B2B multi-tenant garage ERP (the supply backbone) | **Production codebase.** Express + React + Drizzle + PG16. 120+ tables, 200+ pages, 65 route files, 20-role RBAC, PayPal/Stripe payments, ZATCA compliance, Arabic RTL, Docker. Plus a `docs/` subfolder with business documents (PPT, Word, Excel). |
| `fleetco/` | Abandoned Replit Agent PoC — fleet management demo shell | **Dead.** Last commit Dec 5 2025. Zero tests, zero auth, zero working mutations. 84 read-only pages against seeded mock data. |

---

## 2. FEATURE INVENTORY

### platform/ (Active — 2,800+ lines of service code)

| Feature | Status | Files |
|---------|--------|-------|
| Identity schema (10 tables) | COMPLETE | `schema/identity.ts` (513 lines) |
| Wallet schema (6 tables) | COMPLETE | `schema/wallet.ts` (473 lines) |
| DB migrations (7 files, 5 triggers) | COMPLETE | `migrations/0000-0006` |
| postTransaction (double-entry core) | COMPLETE + WIRED | `wallet/postTransaction.ts` (454 lines) |
| Account lifecycle (open/freeze/balance) | COMPLETE + WIRED | `wallet/accounts.ts` (358 lines) |
| Hold lifecycle (authorize/capture/release) | COMPLETE + WIRED | `wallet/holds.ts` (650 lines) |
| Reconciliation (drift detection) | PARTIAL + WIRED | `wallet/reconcile.ts` (99 lines) |
| Hold sweeper (expiry cleanup) | PARTIAL + WIRED | `wallet/sweeper.ts` (44 lines) |
| External movement recorder | COMPLETE + WIRED | `wallet/external/record.ts` (56 lines) |
| PCI payload scrubber | COMPLETE | `wallet/external/scrub.ts` (256 lines) |
| Identity service (15 functions) | ALL STUBS | `identity/index.ts` — deferred to BP-IDENTITY-S2 |
| Program tracker dashboard | COMPLETE | `tracker/server.mjs` + `tracker/meta.json` |
| Tests | MISSING | Zero test files, no test framework |
| HTTP/API routes | MISSING | No web framework installed (intentional for S0/S1.5) |

### fleetco/ (Dead — 15,000+ lines of boilerplate)

| Feature | Pages | Functional State |
|---------|-------|------------------|
| Dashboard, Vehicles, Drivers, Routes | 4 | Read-only display of seeded data |
| Maintenance, Alerts, Fuel, Telematics | 5 | Read-only |
| GPS Tracking | 1 | Simulated (random deltas every 5s) |
| Compliance/ELD, Safety, Dispatch | 8 | Read-only |
| Customer/Driver Portals | 9 | Login stores tokens in localStorage (XSS), display-only |
| Financial (invoices, expenses, payroll) | 5 | Read-only |
| Enterprise (RBAC, audit, reports) | 12 | Read-only |
| Integrations, Training, Analytics | 11 | Read-only |

**Total: 84 pages, ~200 API endpoints, 0 working mutations.**

### gms/ (Production B2B Garage ERP — SALIS AUTO)

| Feature | Status | Scale |
|---------|--------|-------|
| Session auth (passport-local + PG store) | COMPLETE | httpOnly cookies, bcrypt |
| RBAC (20 roles, resource-action matrix) | COMPLETE | Default-deny, tenant isolation |
| 2FA (TOTP via speakeasy) | COMPLETE | |
| Core operations (jobs, appointments, estimates, invoices) | COMPLETE | ~15 pages |
| Customer/Technician/Purchase Agent portals | COMPLETE | ~32 pages |
| Inventory / Spare Parts / Suppliers | COMPLETE | Full CRUD + reorder |
| HR (departments, employees, contracts, leave, payroll) | COMPLETE | 15 tables |
| Payments (PayPal + Stripe) | COMPLETE | With installment plans |
| ZATCA Phase 1 QR + Phase 2 stubs | COMPLETE | Saudi tax compliance |
| i18n (7 languages, Arabic RTL) | COMPLETE | i18next + nameAr fields |
| B2B Parts Network | PARTIAL | Schema + basic routes |
| Marketing Platform Hub | PARTIAL | Schema + basic routes |
| AI Chat / Predictive | PARTIAL | OpenAI with graceful degradation |
| Fleet Management | PARTIAL | Basic CRUD, advanced stubbed |
| Docker (dev + prod) | COMPLETE | Multi-stage, Caddy, Redis, health checks |
| Server tests | 42 files | ~30% coverage, 0% client-side |

**Critical gms/ findings:**
- `@ts-nocheck` on 16 files including RBAC middleware, storage.ts (12K lines), routes.ts (22K lines)
- Orphaned financial routes with zero auth (not mounted but a time bomb)
- Zero client-side test coverage (200+ pages)
- Hardcoded demo passwords with no production guard
- No CI/CD pipeline
- Customer portal stores auth in localStorage (XSS risk)
- 1,789 console.log/error/warn calls — structured logger exists but unused
- Missing ESLint config
- Monolith files need decomposition: routes.ts (22K), storage.ts (12K), schema.ts (11K)

**Integration surface for platform/:** gms/ auth.ts (passport-local + bcrypt) is the target for the identity migration (ADR-0003). The migration plan in `platform/docs/salis-identity-migration.md` covers dual-write + opportunistic bcrypt→argon2id rehash.

---

## 3. SEVERITY-RANKED FINDINGS

### CRITICAL

| ID | Finding | Location | Resolution |
|----|---------|----------|------------|
| ~~C1~~ | ~~Wallet index.ts did not wire 5 implemented functions~~ | ~~wallet/index.ts~~ | **RESOLVED** — commit `b5d14e3` wires all implementations |
| C2 | **Zero test coverage** — 2,800+ lines of financial logic with no automated tests | Entire `platform/` directory | Install Vitest, write unit tests for postTransaction, hold lifecycle, PCI scrubber. Target 80% before S2 gate. |

### HIGH

| ID | Finding | Location | Impact |
|----|---------|----------|--------|
| H1 | **sweeper.ts does not post release journal entries** — marks holds expired but funds stay locked in hold account with no journal trail | `wallet/sweeper.ts` | Permanent balance discrepancy for expired holds. Must post booking_release tx via releaseHold() to return funds to cash account. |
| H2 | **reconcile.ts does not freeze accounts on drift** — detects and corrects cache but doesn't freeze per the README spec | `wallet/reconcile.ts` | Drifted accounts continue accepting transactions. Must call freezeAccount() with reason='reconciliation_drift'. |
| H3 | **No .env.example** — `PLATFORM_DATABASE_URL` is undocumented | Root config | New developers can't onboard without reading source. |
| H4 | **No Docker/CI/CD** — no Dockerfile, docker-compose, or GitHub Actions | Root config | No containerized dev setup, no automated pipeline. |
| H5 | **record.ts WalletError constructor mismatch** — passes `500` where `ErrorOptions` expected | `wallet/external/record.ts:48` | HTTP status intent silently lost. Change to `{ cause: err }` or extend WalletError. |
| H6 | **fleetco/ should be archived** — abandoned PoC with hardcoded demo credentials in UI, session tokens in localStorage, zero auth on all endpoints | `fleetco/` | Move to `archive/fleetco/` per ADR-0011 recommendation. Mine schema for domain reference only. |

### MEDIUM

| ID | Finding | Location |
|----|---------|----------|
| M1 | identity_user_roles Drizzle schema uses uniqueIndex instead of composite PK (DB fixed by migration 0005, schema.ts not updated) | `schema/identity.ts:370` |
| M2 | No runtime validation library (Zod) — manual imperative checks throughout | `wallet/postTransaction.ts`, `wallet/accounts.ts` |
| M3 | `as any` casts on db parameter in index.ts delegations | `wallet/index.ts` (6 occurrences) |
| M4 | O(n^2) redundant scan in balanced-journal constraint trigger (migration 0002) | `migrations/0002_journal_balanced_constraint.sql` |
| M5 | Frozen-account race condition between trigger and commit (migration 0004) | `migrations/0004_journal_account_guards.sql` |

### LOW

| ID | Finding | Location |
|----|---------|----------|
| L1 | No ESLint/Prettier configuration | Root config |
| L2 | postTransaction lockAccounts uses raw SQL with fragile manual row mapping | `wallet/postTransaction.ts:399-453` |
| L3 | Tracker server has no authentication (port 5050) | `tracker/server.mjs` |
| L4 | PCI regex may produce false positives on 13-19 digit numeric values | `migrations/0003_external_payload_pci_guard.sql` |
| L5 | `$$`-quoting in trigger bodies may collide with dollar-quoted content | `migrations/0001-0004` |

---

## 4. SALIS STRATEGY ALIGNMENT

| ADR / Decision | Current State | Alignment |
|----------------|---------------|-----------|
| ADR-0001: Modular monolith | platform/ is a single package with clean module boundaries | ALIGNED |
| ADR-0002: Double-entry wallet from day 1 | Full implementation — immutable journal, bigint minor units, sum-to-zero, holds | ALIGNED |
| ADR-0003: Identity rail before mobile | Schema complete, service stubs with detailed contracts | ON TRACK (S2 deliverable) |
| ADR-0004: Wedge sequence (Booking first) | Wallet rails built, hold lifecycle ready for booking authorize/capture flow | ALIGNED |
| ADR-0005: platform/ sibling to gms/ | Separate directory, separate DB URL, no cross-imports | ALIGNED |
| Security gate (security-lead reviews) | SEC-S2 CONDITIONAL PASS issued; 4 CRITICALs closed, conditions noted | ALIGNED |
| PDPL (KSA data protection) | nationalIdEnc, ibanEnc columns encrypted; soft-delete patterns; PII isolation in profiles table | ALIGNED |

---

## 5. GAP ANALYSIS — What's Missing for S2 Gate

| Gap | Owner | Blocking? | Effort |
|-----|-------|-----------|--------|
| Identity service implementations (15 functions) | backend-platform-lead | YES — blocks mobile auth | 2-3 weeks |
| Test suite (Vitest + wallet unit tests) | qa-lead | YES — security gate requires | 1 week |
| Wallet getAccount / getTransaction / getHold (3 simple reads) | backend-platform-lead | No — convenience, not write-path | 2 hours |
| sweeper.ts → post release journal entries | backend-platform-lead | YES — balance integrity | 4 hours |
| reconcile.ts → freeze on drift | backend-platform-lead | YES — safety | 2 hours |
| Docker/docker-compose for local dev | devops-sre-lead | No — but blocks onboarding | 4 hours |
| .env.example + README updates | docs-specialist | No | 1 hour |
| balance_cached trust boundary doc (SEC-S2 condition) | docs-specialist | YES — security gate condition | 1 hour |
| CI/CD pipeline (GitHub Actions) | devops-sre-lead | No — but blocks team velocity | 1 day |
| ESLint + Prettier config | devops-sre-lead | No | 2 hours |

---

## 6. ACTION PLAN (Priority Order)

### Immediate (this sprint, S1.5)

1. **Fix sweeper.ts** — make it call `releaseHold()` to post journal entries, not just mark status
2. **Fix reconcile.ts** — call `freezeAccount()` on drift detection
3. **Fix record.ts:48** — correct WalletError constructor call
4. **Write balance_cached trust boundary doc** — closes SEC-S2 condition #2
5. **Implement getAccount, getTransaction, getHold** — simple read queries

### Next sprint (S2)

6. **Install Vitest** — unit tests for postTransaction, hold lifecycle, PCI scrubber, reconcile
7. **Implement identity service** — all 15 functions (login, signup, OAuth, 2FA, sessions)
8. **Add Docker setup** — Dockerfile + docker-compose with PostgreSQL
9. **Add CI/CD** — GitHub Actions: typecheck + test + lint
10. **Archive fleetco/** — move to `archive/fleetco/`, preserve git history

### Future (S3+)

11. Install Zod for runtime validation
12. Replace `as any` db casts with proper generic typing
13. Add E2E tests for the booking hold lifecycle
14. Update identity_user_roles schema to match migration 0005 composite PK

---

## 7. TIME-TO-PRODUCTION ESTIMATE

| Milestone | Estimate | Dependencies |
|-----------|----------|--------------|
| Wallet module fully tested | +1 week | Vitest setup |
| Identity service implemented | +2-3 weeks | argon2, TOTP lib, Nafath SDK |
| SALIS user migration (dual-write) | +2 weeks | Identity service complete |
| Booking orchestrator stub | +1 week | Wallet + Identity complete |
| End-to-end booking on staging | +3 weeks | All above + BFF + mobile shell |
| Closed beta (1 city, 5 garages) | +6-8 weeks from today | Regulatory (TGA, SAMA PSP) is the long pole |

---

## 8. RECOMMENDATIONS

1. **Do not resurrect fleetco/** — it's an AI-generated demo with no tests, no auth, no working features. Use its 40-table schema as domain reference only. Archive per ADR-0011.
2. **Treat gms/ as a document archive** — it contains business materials, not code. Consider moving to a shared drive or Notion.
3. **Prioritize the sweeper and reconcile fixes** — these are balance-integrity gaps that could cause real money discrepancies in production.
4. **Add tests before implementing identity** — the wallet is the most risk-bearing module. Test it now while the logic is fresh.
5. **The critical path is identity → mobile auth → booking → beta.** Regulatory (SAMA PSP, TGA license) runs in parallel and is the most likely launch blocker.

---

## 9. RISK REGISTER

| Risk | Probability | Impact | Mitigation |
|------|-------------|--------|------------|
| Identity implementation takes longer than estimated | Medium | High | Detailed contracts already defined; implementation is mechanical |
| SAMA PSP partnership delays wallet go-live | High | Critical | Sign engagement letter early; wallet can run in mock-rail mode |
| KSA Postgres hosting decision blocks deployment | Medium | High | ADR-0007 recommends AWS me-central-1; decide this sprint |
| Sweeper balance bug reaches production | Low | Critical | Fix immediately (H1); add regression test |
| fleetco/ accidentally deployed or referenced | Low | Medium | Archive in separate branch; remove from working tree |

---

## 10. FILES AUDITED

### platform/ (32 files)
- `package.json`, `tsconfig.json`, `drizzle.config.ts`
- `schema/index.ts`, `schema/identity.ts`, `schema/wallet.ts`
- `identity/index.ts`, `identity/types.ts`, `identity/errors.ts`, `identity/README.md`
- `wallet/index.ts`, `wallet/types.ts`, `wallet/errors.ts`, `wallet/README.md`
- `wallet/postTransaction.ts`, `wallet/accounts.ts`, `wallet/holds.ts`
- `wallet/reconcile.ts`, `wallet/sweeper.ts`
- `wallet/external/scrub.ts`, `wallet/external/record.ts`
- `db/migrate.ts`
- `migrations/0000-0006` (7 SQL files + `meta/_journal.json`)
- `tracker/meta.json`, `tracker/server.mjs`
- `docs/ADRs.md`, `docs/architecture.md`, `docs/program-plan.md`
- `docs/salis-identity-migration.md`, `docs/security-review-s2.md`

### fleetco/ (130+ files)
- `package.json`, `.replit`, config files
- `server/index.ts`, `server/routes.ts` (4,738 lines), `server/storage.ts` (2,768 lines)
- `shared/schema.ts` (2,184 lines)
- `client/src/pages/` (84 page components)
- `client/src/components/` (30+ UI components)

### gms/ (production ERP — ~500+ source files)
- `server/auth.ts`, `server/rbac-config.ts`, `server/rbac-middleware.ts`
- `server/routes.ts` (22,278 lines), `server/storage.ts` (12,132 lines)
- `server/routes/` (65 modular route files)
- `shared/schema.ts` (11,042 lines — 120+ tables)
- `server/__tests__/` (20 files), `server/routes/__tests__/` (7 files)
- `client/src/pages/` (~200 pages), `client/src/components/` (~50 components)
- `server/services/` (email, SMS, blockchain, AI, analytics)
- `server/integrations/` (Google Calendar, Gmail)
- `migrations/` (8 SQL files)
- `e2e/` (3 Playwright specs)
- `docs/` subfolder (business documents — PPT, Word, Excel, videos)

---

*Report generated by platform-auditor agent. Findings verified against current codebase state as of commit `b5d14e3`.*
