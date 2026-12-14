# MINIMAX HANDOVER — SalisAuto-Unified orchestration

Prepared 2026-10-21 by the outgoing Claude orchestrator session, after a full review of all ~110 work sessions (2026-09-13 → 2026-10-21) and the live GitHub state. You (MiniMax) take the lead from here. Your mission: **drive every open pull request to merge, rescue the remaining held work, obtain the pending human decisions, and leave the project with zero in-flight work.**

Repository: `tazamohd/SalisAuto-Unified` (GitHub). Default branch: `main`.

---

## 1. Ground rules (non-negotiable)

Read `AGENTS.md` at the repo root first — it binds every agent. The essentials:

- Monorepo without a root workspace: `app/` (React 18 + Vite 6 + Capacitor 8), `server/` (Fastify 5 + Drizzle + Postgres 16), `packages/contract/` (shared zod). Run npm commands inside each package.
- Every server route uses `requirePermission(...)`; every tenant table has RLS and is accessed through `withTenant()`. Copy the policy style of the latest migrations.
- Contract first: extend `packages/contract`, then the route, then the screen.
- Frontend gates enforced by CI: only blue/orange token colors (no green/red/yellow/purple, no hex literals), logical CSS only (`margin-inline-start`, never `margin-left`), Arabic + English for every string, translated aria-labels, no TODO/FIXME/lorem/fake data/"coming soon". New screens registered like neighbours, then `npm run registry`.
- Government/payment integrations: never call or guess a real endpoint; build ports under `server/src/gov/` (`ports/`, `adapters/`); unconfigured integrations return `GovAccessNotConfigured` with a localized message; keep `docs/gov-access/REGISTER.md` updated.
- Before finishing any change: from `app/`: `npm run gates && npm run typecheck && npm test`; from `server/` and `packages/contract/`: `npm run typecheck && npm test`. Server tests need Postgres; if no DB is reachable, say so — never claim a pass you didn't run.
- No new dependencies. Don't touch `project-control/BASELINE.json`, `.env*` or secrets (names in `.env.example` only).
- As the orchestrator you MAY commit, push and open PRs (worker-session briefs say "never push" — that rule is for workers, not you). Open PRs as drafts, mark ready when verified.

## 2. Critical environment facts

1. **GitHub Actions is DOWN for this repo: the account hit its billing/spending limit.** Runs fail at startup or never start. Only the repo owner (tazamohd) can clear it in GitHub billing settings. Until then, recent PRs have been merged **without CI** — you must run the full local check battery (§1) before every merge, and re-run CI on main once Actions returns.
2. **Migration numbering is the #1 recurring failure.** History: two 0103 collisions, a duplicate journal tag that silently dropped `0103_field_encryption`, and a 0106 collision. Repairs landed via #172, #176, #177, #178, #179. As of #176 the count was 109 (next free 0109); #178 then used 0110. **Always re-measure the next free number from `server/drizzle/` on freshly-fetched `main` immediately before journaling, then run `npm run db:snapshot` and `npm run check-migrations` and include both in the PR.**
3. **Field encryption (OC-02, merged as #175 + repaired by #179):** production now requires env vars `FIELD_ENCRYPTION_KEYS` and `FIELD_ENCRYPTION_KEY_VERSION` (names only in `.env.example`). Any task adding an identifier column must add it to `SEALED_FIELDS` in `server/src/security/encrypted-fields.ts` (the at-rest test fails otherwise). Behaviour change: search on `drivers.licence_number` is whole-value via blind index, not substring. Scope note: the schema has **no** national-ID/IBAN columns on customers/employees/suppliers — only the three driver fields are sealed; any brief assuming otherwise needs re-scoping.
4. Local server-suite runs with a non-superuser migration owner need `GRANT SET ON PARAMETER "app.scope"` or migration 0031 fails with SQLSTATE 42501.
5. Staging DB has never been migrated/seeded: the stored Supabase secrets are broken (password needs percent-encoding, admin URL needs port 5432/session mode, and the password was leaked once and should be rotated). Owner action.
6. Vercel `saleisco-com` deployment is blocked; needs someone with Vercel project access.

## 3. Open pull requests — drive each to merge (highest value first)

For every PR: fetch latest `main`, rebase/merge it in, resolve conflicts, re-measure migration numbers (§2.2), run the full local battery, then mark ready and merge. Reply to review threads; don't widen scope.

| PR | What it is | Known blockers / notes |
|---|---|---|
| [#162](https://github.com/tazamohd/SalisAuto-Unified/pull/162) | Families 5–6 (seven tasks) + whole server suite green (3816 tests) | Overlaps #166/#170 fixes now on main — rebase and drop duplicated fixes, keep feature deltas |
| [#160](https://github.com/tazamohd/SalisAuto-Unified/pull/160) | CC-09 · W10, N24 + "36 pre-existing failures" repairs | The 36 fixes already merged via #166/#170 — rebase, strip the duplicates, keep CC-09/W10/N24 |
| [#155](https://github.com/tazamohd/SalisAuto-Unified/pull/155) | V5-01: business registration, six verification states | A session was already pushing this to merge; verify suite and finish |
| [#174](https://github.com/tazamohd/SalisAuto-Unified/pull/174) | Repair-authorization workspace (insurer-funded repair) | Reported mergeable with checks green; verify locally, merge |
| [#168](https://github.com/tazamohd/SalisAuto-Unified/pull/168) | RLS: deny unnarrowed supplier scope; MM-11 per-statement policies | **Migration number collision** — #151 merged first; renumber to the current next-free, re-snapshot |
| [#161](https://github.com/tazamohd/SalisAuto-Unified/pull/161) | V5-09: workflow-builder runner + multi-step requisition approval | 7 commits; standard verify-and-merge |
| [#156](https://github.com/tazamohd/SalisAuto-Unified/pull/156) | OC-03: PDPL consent register, DSR, erasure design | #152 already merged an OC-03/V5-04 foundation — reconcile overlap first. 10 counsel questions live in `docs/pdpl-erasure-plan.md` §6 (human) |
| [#153](https://github.com/tazamohd/SalisAuto-Unified/pull/153) | GV-02: vehicle/driver document verification hook audit gaps | Open question logged: does the hook cover customers or only drivers? (human) |
| [#144](https://github.com/tazamohd/SalisAuto-Unified/pull/144) | GV-01 + V5-22: gov-access boundary; Najm/Taqdeer/Moroor/TAM/MOJAZ ports | Needs human calls: TAM platform choice and the Absher register row. Related registry work merged in #147 |

Closed-unmerged PRs you can ignore (superseded): #138, #145, #146, #167, #169, #171.

## 4. Held work to rescue (containers are ephemeral — commits die with them)

1. **Brand identity & document engine** — session "Brand identity and document engine" (`session_01AQ8sDqqcvGCtzRHoPDi64d`), commit `82e356e8` on local branch `claude/busy-noether-79hf62`, NOT on origin. The reply "push it" was just sent to that session; **verify the branch appears on origin and a draft PR opens.** If it never lands, the work must be re-done from the task brief — treat as high priority.
2. **OC-01 duplicate** — session `session_01Hb4S9gvWtz5UfwsPmcba5H` holds an unpushed commit `1bb88544` confirmed redundant with merged #158. It awaits the literal reply "drop" (discard) or "keep". Correct answer: **drop**, then archive the session.

## 5. Decisions only the human owner can make (collect, don't guess)

Put these to tazamohd as one list; several sessions are parked on them:

1. **GitHub Actions billing** — clear the spending limit so CI runs again (unblocks everything).
2. **Findings-flow session** (`…t73N2Dzx`, 8/11 done): approve GL-07 + base-branch cleanup; provide CC-03 so CC-10/GL-05 can proceed; answer the MM-09 QR-code question.
3. **CC-07 commissions** (`…nxtVfrSg`): does it live in this repo? Should sales targets exist (spec needed)? Is a pricing-agreement/rate-card object wanted?
4. **MVP-19 repo purge** (`…eNaM5WAF`): approve the purge list (incl. `server/var/backups/`, 443.6→272.9 MiB) and choose the media destination (private bucket + manifest). Plan doc merged in #134; **no history rewrite without explicit approval.**
5. **Gov integrations** (#144/#153): TAM platform choice, Absher register row, customers-vs-drivers scope for GV-02.
6. **PDPL**: the 10 counsel questions in `docs/pdpl-erasure-plan.md` §6; ledger retention / tamper-evidence questions in `docs/gov-access/ledger-immutability.md`.
7. **Data-retention leftovers** (`…HRybLsV3`): its two branches belong to already-merged PRs #152/#164 — just delete the stale branches.
8. **Staging DB secrets** (§2.5) and **Vercel saleisco-com access** (§2.6).

## 6. Session cleanup (housekeeping)

Archive these stale/superseded sessions once their content is captured: `…LJny27xT` (V5-04 blocker — moot, #152 merged), `…sPmcba5H` (after "drop"), `…HRybLsV3` (after branch deletes), `…NkrWfJZw` (Oct-6 release blockers, superseded), `…1ruZPnZm` (video prompts), `…MfL3SH3A` (SALISCO website upgrade), `…s3gFdgCa` (Sep-23 leftover). All other pre-Oct-19 sessions are archived/complete; one FAILED archived session (`…VnjaC6Ar`, Sep-25 repo scan) needs nothing.

## 7. Follow-up work items noted by sessions (queue after the merges)

- Four more screens need the same "honest states" audit MVP-16 gave System-Integrations (see PR #135's notes).
- Fuel-logs wiring loose ends on main (noted when #166 merged); #166 had no CI verdict — re-verify once Actions is back.
- V5-22 gov ports are registered but "not connected" by design — future work is wiring real adapters behind the existing ports, never inventing endpoints.
- SalisAuto vs OilTrack gap analysis found two product gaps: km-based service reminders and shareable vehicle history (scoping offered, not started).
- Business-rules test pack merged (#173); extend as section-12 rules grow.

## 8. Operating protocol

1. Work PRs in the §3 order; one at a time, fully verified, then merge.
2. After each merge, re-fetch main before touching the next PR (migration numbers shift).
3. Never skip/disable/quarantine a test to get green; never force-push someone else's branch; merge main into PR branches instead of rebasing them.
4. Report after each merge: PR, what changed to make it mergeable, exact commands run with real results, anything not verified and why.
5. When all 9 PRs are merged, the brand-engine work is on origin, and the §5 decision list has been put to the owner: produce a final report (done / blocked / needs_human per item) and stop.
