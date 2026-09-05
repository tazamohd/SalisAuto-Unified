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
