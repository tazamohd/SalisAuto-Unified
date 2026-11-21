# Audit findings → tracked tasks — 2026-11-18

Branch `docs/message-deliveries-rls-notes` at `1a24fac892`. Baseline recorded before any edit:
Postgres up (`salis-postgres`, 127.0.0.1:55432), `npm run typecheck` green in `server/`,
`npm run check-migrations` OK (165 migrations, tip snapshot 0164), server ledger suites 69/69
and app ledger suites 45/45 green. `BLOCKERS.json` (2026-11-18) shows BLK-006/BLK-009/BLK-010 open.

Each finding below is a task with owner, files, severity, reproduction, test and acceptance
criterion. Owner `audit-lane` = this session (single writer, main worktree; no other writer was
given edit access to these files).

| id | finding | severity | owner | affected files (found) | state at start |
|----|---------|----------|-------|------------------------|----------------|
| AF-1 | Authorization fail-safe reads + process-local cache invalidation | HIGH | audit-lane | `server/src/security/permission-matrix.ts`, `server/src/security/user-access.ts`, `server/src/security/actions.ts`, `server/src/security/admin-ip-allowlist.ts` | Fail-closed reads already thrown + tested (`access-policy-failure.test.ts`). Residual: static-`PERMS` default in `granted()` for matrix-less principals; 3 unbounded process-local caches (no TTL, no cross-instance signal); stale comment in `admin-ip-allowlist.ts` |
| AF-2 | Session isolation: React Query cache across identity changes | HIGH | audit-lane | `app/src/App.tsx`, `app/src/providers/SessionProvider.tsx` | Provider refreshes grants/flags/impersonation on `[status,user?.id,user?.role]`; **no** `queryClient.clear()` anywhere on logout/login/tenant/impersonation change; query keys carry no identity; zero tests |
| AF-3 | Automation durability | HIGH | audit-lane | `server/src/app.ts` (onSend hook), `server/src/ai/automation.ts`, new migration | Events emitted after commit via `setImmediate`, never persisted; crash loses them; no outbox table exists |
| AF-4 | Signature flow accessibility + resize correctness | MEDIUM | audit-lane | `app/src/components/ui/signature-canvas.ts`, `SignaturePad.tsx`, `form/SignatureField.tsx`, `app/src/screens/workshop/WorkshopSignature.tsx`, `app/src/screens/public/EstimateApproval.tsx` | Keyboard signing, ResizeObserver replay and 4 hook tests already exist; blank-image rejection and rotation/resize coverage at the submit path unproven |
| AF-5 | Operational lists beyond page 1 | MEDIUM | audit-lane | `app/src/data/useCollection.ts`, `app/src/screens/finance/Invoices.tsx`, `app/src/screens/workshop/JobCards.tsx` | `useWholeCollection` (page until short page, MAX_PAGE_SIZE=200) implemented on both screens + hook test (407 rows); screen-level >25 invoice / >200 job-card search-export-count coverage to verify/add |
| AF-6 | Verification blockers | HIGH | audit-lane | `server/tests/ledger*.test.ts`, `server/drizzle/meta/0155_snapshot.json`, `server/src/routes/system-status.ts` | Ledger suites all green (not reproducible — evidence below); snapshot 0155 present + chain OK (already restored by 4faddb302d); **system-status: real defect — after a failed DB probe the route still enters `withTenant`, so the failure response is a 500, not `database:{ready:false}`** |
| AF-7 | Database hardening: three non-RLS tables | HIGH | audit-lane | `server/drizzle/drafts/0156_rls_gap_tables.sql`, `server/scripts/migrate.ts`, new migration | `salis_app` write revokes shipped (bcaa5fbc45); reviewed draft (plans/supplier_applications/system_health → RLS) exists but unapplied |
| AF-8 | Registered product gaps (BLK-006/009/010) | MEDIUM | audit-lane | registry inputs, `app/src/screens/public/Marketplace.tsx`, superseded-screen list | 2 screens owe mobile layout; `PublicPortal.Marketplace` design unregistered; 51 screen files unreachable from any route |

Reproductions, tests and acceptance criteria per task are recorded with each fix in
`docs/orchestration/RUN-LOG.md` (2026-11-18 entries) and the final report. A check that did not
run is recorded as unverified, never as passed.
