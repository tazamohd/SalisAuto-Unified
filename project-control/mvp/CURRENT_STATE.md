# SALIS MVP — Current State

Companion to `BASELINE_EVIDENCE.md`, which holds the commands and outputs.
This file records what the evidence *means* for the repository, including two
conditions that affect how any further work on it should be organised.

Established 2026-10-05 at HEAD `accebabd9` (`feat/rbac-matrix`).

---

## 1. The repository is in better shape than its own brief assumed

The brief anticipated that generated state would be stale — "later commits
reported BLK-013 closed while STATUS/BLOCKERS still carried older generated
state". It is not. Regenerating from source changed nothing, `BLOCKERS.json`
reads zero open, and both files are stamped today. Typecheck is clean in both
packages, the app suite is 5462/5462, and the server suite is 2923/2931 with
every remaining failure attributable to one absent local binary.

Four real defects were nonetheless found and fixed (`FIX-001`…`FIX-004`), three
of which were invisible on Linux and so would never have appeared in CI:

- two POSIX-only path/line-ending assumptions (`FIX-002`, `FIX-003`)
- one RLS invariant that five migrations had drifted from (`FIX-001`)
- one over-broad test assertion masking nothing but blocking a green run
  (`FIX-004`)

The pattern worth noting: **this repository is developed on Windows and gated
on Linux.** Two of the four defects were a gate or a feature that only ever
failed on the developer's own machine. That asymmetry will keep producing
defects of this class until either CI gains a Windows job or the dev loop moves
into the container that already runs its PostgreSQL.

## 2. Two conditions constrain further work

### BLK-M03 — a second writer was active in this worktree

At **16:32:59 today, mid-session**, a process other than this one stashed the
entire working tree. All 12 untracked files were removed from disk, including
five uncommitted migrations (0078–0082) belonging to an in-flight "BLK-013 AH1"
stream and a migration this session had just written. Tracked modifications
were left in place.

Nothing was lost — the work was captured in `stash@{0}`, whose message reads
*"BLK-013 AH1 stream (…, 0078-0082) — moved out of shared worktree
2026-10-05"*. It was recovered file-by-file (28 of 30 entries; the 2 skipped
were shell accidents from this session, not project files), after which
`check-migrations` returned to OK. `stash@{0}` was deliberately left in place
as a safety net and should not be dropped until the AH1 stream is committed.

This is the hazard the repository's own `CLAUDE.md` names first: *"Never allow
two writers in one worktree; give each writing agent an isolated worktree and
explicit file ownership."* It was breached here. Until the other writer is
confirmed stopped, any further work in this checkout can be swept again. The
durable fix is a dedicated worktree per writing agent, not vigilance.

Two files in `stash@{0}` deserve attention before it is dropped:
`server/d.key` (an untracked file with a key-shaped name, origin unknown to
this session — **inspect before committing anything near it**) and two
malformed filenames created by this session's own shell quoting, which were
deliberately not restored.

### EXT-001 — no git remote, so "current with origin" is unverifiable

`git config` lists no remote. The `origin/*` refs are stale local copies. Local
`main` and HEAD have diverged in both directions (2 ↔ 144 commits) and neither
contains the other. Everything in `BASELINE_EVIDENCE.md` is therefore true of
*this working tree* and carries no claim about `tazamohd/SalisAuto-Unified`.
Restoring the remote is a prerequisite for any statement about CI, for the PR
history the brief refers to, and for the `main`/HEAD integration decision
(`BLK-M02`), which is a human call about 146 divergent commits and was not
attempted.

## 3. What this means for MVP certification

The brief's Phase 4 asks for three certified end-to-end journeys
(GP-MVP-01/02/03). **None can be certified today**, for a reason that has
nothing to do with the product: the Playwright runner crashes without producing
a report (`BLK-M01`), so no end-to-end claim can be measured in this
environment. The registry's `golden paths: 23 passing` is generator
bookkeeping inherited from an earlier run, not a measurement — and the
`project-control` totals that rest on it (`e2eCovered: 435`,
`goldenPathsMeasured: true`) should be read with that in mind.

This reorders the brief's own plan. Phases 5–13 all terminate in evidence that
an end-to-end run produces. Fixing the runner is therefore the critical path,
ahead of domain convergence (Phase 2) and platform primitives (Phase 3), and
there is a documented, already-diagnosed lead to follow: the SIGILL note in
`docs/90_SESSION_CONCLUSIONS/2026-10-05-chromium-crash-pr75.md`, whose own
recommended next step is to re-run the audit now that CI billing is unblocked,
and which records that `mobile-audit.mjs` and `fidelity-audit.mjs` still bypass
the hardened launcher.

## 4. Scope note on the capability inventory

`CAPABILITY_REGISTRY.json` holds 18 business capabilities; the 435 figure in
`STATUS.json` counts screens. `MVP_CAPABILITY_MATRIX.md` classifies the 18,
because that is the granularity the brief's MVP definition is written at.

One attribution artefact must not be misread as a product gap:
`CAP-CUSTOMERAPP` and `CAP-WEBSITE` both report `endpointCount: 0,
screenCount: 0`, yet `STATUS.json → bySurface` records `customer-app` at 11
screens with 10 data-backed. The customer channel exists; the registry
attributes its screens to the portal surface rather than to the capability. The
gap is in the registry's attribution, not in the product (`GAP-005`).
