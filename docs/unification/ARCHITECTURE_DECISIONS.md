# ARCHITECTURE_DECISIONS

ADR-style records for the SalisAuto unification. Each states the decision, the evidence, and
the alternatives that were rejected and why. Decisions taken before the Phase 1 scan completed
are marked as such and are revisited if the scan contradicts them.

---

## ADR-001 — The unified destination is a new `SalisAuto-Unified`, seeded from `sicine`

**Date:** 2026-09-05 · **Status:** accepted

**Decision.** The single canonical local working tree is
`C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`, created by cloning
`tazamohd/sicine` and then merging the newer `SlClNe` work into it. The canonical remote is a
new repository, not `sicine`.

**Why seed from `sicine` rather than assemble from scratch.** `sicine` is already the
2026-09-03 consolidation of all 16 `tazamohd` repositories, with a provenance table in its
README and per-source `import/*` branches. Re-importing the same sources by hand would discard
that history, repeat decisions already made correctly (excluding the four empty repositories,
excluding `CDX`/`gpt` as duplicates of `mnus`, excluding tracked secrets), and risk losing the
frozen import branches. Cloning preserves all of it.

**Why not simply keep working in `sicine`.** Three reasons, in order of weight:

1. `sicine` is a *co-location* of eight product lines, not a unified product. Its own README
   describes `apps-v2/` as kept "beside the root app until it reaches parity" and `legacy/*`
   as frozen imports. Treating it as the finished destination would blur the line between the
   consolidation that is done and the unification that is not.
2. Its root README is a Claude Design handoff bundle addressed to a coding agent, telling a
   reader to build HTML prototypes. That is the wrong first document for a production repo and
   would have to be replaced anyway.
3. The name carries no product meaning, and the brief asks for one clearly-named canonical
   product repository. `sicine` remains valuable as the archival consolidation record.

**Rejected alternatives.**
- *Seed from `SALIS-GMS`.* It has the deeper garage domain model and more server tests, but it
  is one product line, has no consolidated history, and is already present in the seed at
  `legacy/salis-gms/`. Choosing it would lose seven other imports. Which line becomes the
  canonical *runtime* is a separate question, decided in ADR-002 on scan evidence — seeding
  from `sicine` does not pre-empt it.
- *Seed from `SlClNe`.* Same objection: it is the root line inside the seed already, and the
  seed is a strict superset.
- *Rename `sicine` to `SalisAuto-Unified`.* Would satisfy "one repository" but silently
  rewrites the identity of the archival record and breaks the `slclne`/`sicine` remotes
  configured in the two source working trees.

**Consequences.** `sicine` must not receive further product commits; it is frozen as the
consolidation record. The unified repository carries exactly one writable `origin`. The
temporary `slclne` and `local-slclne` remotes used for the migration merges are recorded here
and removed from the final working tree.

---

## ADR-002 — Canonical runtime line

**Status:** OPEN — deferred to Phase 1 scan evidence.

The candidates are the root `app/` + `server/` line (React + Vite + Express + Drizzle, which
carries the CI, the e2e suite and the release gates) and `legacy/salis-gms/` (Replit-era
React + Express + Drizzle, which carries the deeper garage domain model, more route files and
more server tests). `apps-v2/` (Prisma rewrite) is a third candidate but has not reached
parity by its own README.

This decision must be made on evidence from Agents A, B, C and D — schema depth, tenancy
correctness, test trustworthiness and end-to-end journey coverage — not on repository age or
file count. It is recorded here as open so that no implementation work assumes an answer.

---

## ADR-003 — Uncommitted user work is migrated, never swept

**Date:** 2026-09-05 · **Status:** accepted

Untracked files in a source working tree are treated as user work until proven otherwise. The
22 untracked paths in `OneDrive/Desktop/SlClNe` were triaged individually: 15 architecture
documents existed in no repository and were copied in verbatim; 7 were shell-quoting accidents
(`$n`, `({js`, `{`, `e.tagName.toLowerCase()`, `app/768`, `cw`, `app/e2e2-fails.json`) and
were left in place, not imported and not deleted.

The corresponding rule for the destination: three 0-byte accident files that had been
*committed* into the consolidated history were removed, because they were verified empty and
referenced by nothing. Deletion in the destination is allowed on evidence; deletion in a source
is not allowed at all.

---

## ADR-002 — RESOLVED: the canonical runtime is `app/` + `server/` + `packages/contract`

**Date:** 2026-09-05 · **Status:** accepted · supersedes the OPEN entry above

**Decision.** The unified product is built on the root line. `legacy/salis-gms/` becomes a
**feature quarry**, not a runtime: its data models and its ZATCA implementation are ported onto
the root's control plane. `apps-v2/` is retired as a runtime and mined for screens.
`legacy/gms-design-system/` and `legacy/erp-scaffold/` are scaffolds and are not merged.

**Evidence.** The two candidates are not close on the axes that matter for a multi-tenant
Saudi SaaS, and each wins a different axis:

| Axis | root `app`+`server` | `legacy/salis-gms` |
|---|---|---|
| Tables | 68 (`org_id`) | 430 (`garage_id`) — 6.3× the domain |
| Row-level security | 65/68 tables `ENABLE`+`FORCE RLS`; superuser DSN refused at `server/src/db/client.ts:38-50` | **zero** RLS in all 4 migration files |
| Query scoping | DB-enforced | 490 of 711 `.from(…)` in `server/storage.ts` unscoped; ownership middleware on 8 of 73 route files |
| Auth | argon2id, JOSE JWT, scope re-derived from the DB, **zero** bypasses in `server/src` | 6 bypasses, incl. `POST /api/demo/login` — anonymous passwordless ADMIN, CSRF-exempt, no production hard-fail |
| Money | integer halalas end to end; VAT in basis points | float throughout; PO and invoice totals computed in the browser and trusted by the server |
| Audit | DB-enforced append-only, same transaction, credential-redacting | best-effort middleware; the main stock-consumption path writes none |
| Tests | 2,495 server tests against real Postgres with a non-superuser role, incl. 20+ tenant-isolation negatives and a 2,352-cell RBAC matrix | ~1,481 tests, none running in any workflow at the repo root |
| ZATCA Phase 2 | columns only, no implementation | ~70% real: UBL XML, ICV, PIH chain, 9-tag QR, ECDSA, CSID onboarding |
| CI | the only line any workflow builds | no workflow at the repo root |

Domain breadth is recoverable — a table can be ported in an afternoon. Tenant isolation,
integer money and an append-only audit trail are architectural: retrofitting RLS onto 430
tables and 490 unscoped queries, and converting float money that the browser computes, is a
larger and far riskier job than porting the domain the other way. So the direction of travel is
**legacy's domain onto the root's control plane**, never the reverse.

**Consequences.** Every ported table must arrive with `org_id`, a FORCE RLS policy, halalas
money and an audit hook, or it does not land. The three `legacy` bypasses and the ~30
speculative tables (metaverse, quantum, holographic, drone, satellite) are not ported at all.

---

## ADR-004 — The launch blocker is integration, not features

**Date:** 2026-09-05 · **Status:** accepted

**Decision.** The first work package is to run the existing front end against the existing API
end to end. No feature work is scheduled ahead of it.

**Evidence.** `app/src/data/repository.ts:1592-1605` selects the backend from `VITE_API_URL`
and falls back to `mockRepository` when it is unset. Nothing sets it: not a committed `.env`,
not `app/playwright.config.ts`, not any CI job, not the Pages deploy. So the front end has only
ever been exercised against fixtures, and `project-control/STATUS.json`'s "424 capabilities,
424 e2e-covered, 23/23 golden paths" describes the **fixture build**.

This is a real gap but it is **not** dishonest engineering, and the distinction matters for
how it gets fixed. The seam is deliberate and it fails loudly: writes on the fixture build
refuse with a visible "Set `VITE_API_URL` to run against the API" notice, `isLive` gates the
screens that need a server computation, and there are tests asserting that the refusal happens
(`app/tests/component/crm-write-gaps.test.tsx:39`, `app/tests/unit/crm-api-fixture.test.ts:17`).
The API side is genuinely proven: 2,495 server tests run against a real PostgreSQL with a
non-superuser role so RLS actually applies.

What is missing is the join. Two proven halves have never been run against each other.

**Consequence.** Until a Playwright project builds the app with `VITE_API_URL` pointed at a
seeded server, no user-facing capability can be classified better than
`IMPLEMENTED_UNVERIFIED`, however many green checks the front-end suite reports. WP-01 in
`EXECUTION_LEDGER.md` exists to close exactly this, and it is the dependency of nearly
everything else.

---

## ADR-005 — ZATCA Phase 2 is ported, not rewritten

**Date:** 2026-09-05 · **Status:** accepted

**Decision.** Extract `legacy/salis-gms/server/services/zatca-phase2.ts`, `zatca-signing.ts`,
the onboarding module and `zatcaUtils` into a new `packages/zatca`, convert its money handling
to halalas, and call it from `POST /invoices/:id/issue` on the root line.

**Why not build it on the root line from scratch.** Phase 2 is a specification-conformance
problem — UBL 2.1, canonicalization, XAdES, TLV tag order, CSID onboarding, the clearance
versus reporting split. The legacy implementation already has roughly 70% of it working and
fails closed on error. Rewriting it would reproduce the same specification reading with none of
the evidence.

**Why not simply keep using it in place.** It lives in a frozen line with float money and no
RLS. It has to move to land on invoices that carry integer halalas and a tenant.

**What the root line has today, and what is wrong with it.** Columns exist
(`server/src/db/schema.ts:319-334`) and there is a partial QR and hash implementation that is
**not fit to issue a production invoice**: the TLV writes `customerName` into tag 1 where the
seller name belongs (`server/src/routes/invoices.ts:518`), only tags 1–5 are emitted, the
"previous invoice hash" is a hex SHA-256 of concatenated fields rather than a base64 hash of
canonicalized XML, there is no genesis PIH, no ICV counter, no invoice UUID, no signature, and
the hash-chain read is unlocked and ignores its own `orgId` argument (`invoices.ts:488-497`).
The only test asserts `typeof qrCode === 'string'` (`server/tests/api.test.ts:410`).

**Consequence.** The QR tag-1 fix and the hash-chain scoping are one-line corrections and are
scheduled ahead of the port, because they are wrong today and cheap to fix. The full port lands
behind a fixture suite that decodes the TLV and validates the XML, since "it produced a string"
is the assertion that let this through.
