# SALIS AUTO — Documentation Migration Manifest

| Field | Value |
|---|---|
| Document ID | SA-ENG-DOC-MANIFEST-001 |
| Type | Normative — classifies existing documentation before any further build |
| Owner | 24 Documentation |
| Generated | No — hand-authored from a live inspection of the repository on this date |
| Compiled | 2026-09-12, against the live `SalisAuto-Unified` working tree |

> Required by the documentation build order: classify every existing document
> **before** creating, merging or deleting anything. "Never destroy useful
> history." This manifest is the classification. It also records what this
> session actually changed, and — honestly — what the much larger
> documentation-system request still needs, which this session did not
> attempt to fabricate.

---

## 1. Headline finding

This is not a greenfield documentation task. `docs/` is a mature, largely
evidence-grounded, actively-maintained library with its own governing index
(`docs/DOCS_INDEX.md`), its own generated/hand-maintained convention, its own
ratcheting quality gates, and its own 24-agent orchestration plan
(`docs/99_ARCHIVE/session-records/SALIS_AUTO_ULTRA_LEAN_CLAUDE_CODE_MASTER_PROMPT.md`) that already names
most of what a fresh master prompt would ask for. The dominant classification
below is **KEEP**. The real work this repository needs is reconciliation,
automation and a small number of genuinely missing documents — not a rewrite.

---

## 2. Classification: top-level `docs/` (engineering documentation)

| Class | Meaning | Applies to |
|---|---|---|
| **KEEP** | Current, evidenced, in active use | The large majority: `DOCS_INDEX.md`, `MASTER_ARCHITECTURE.md`, `MASTER_RELEASE_PLAN.md`, `MASTER_DEPENDENCY_GRAPH.md`, `MASTER_AGENT_OWNERSHIP.md`, `MASTER_RBAC_MATRIX.md`, `MASTER_BUSINESS_RULES.md`, `MASTER_TEST_STRATEGY.md`, `MASTER_DEFINITION_OF_DONE.md`, `MASTER_GAP_REPORT.md`, `MASTER_SCOPE_REGISTRY.md`, `certification-report.md`, `security-report.md`, `performance-report.md`, `DATA_MODEL.md`, `DATABASE.md`, `api.md`, `domains.md`, `STATE_MACHINES.md`, `registry-audit.md`, `pr48-reconciliation.md`, `release-blockers.md`, and the `system/` detail tree (`system/testing-strategy.md`, `system/security/*`, `system/incident-response.md`, etc.) |
| **MOVED (this session)** | Promoted from a duplicate location to its correct one, content unchanged | `docs/docs/SECURITY.md` → `docs/SECURITY.md`; `docs/docs/TESTING.md` → `docs/TESTING.md`; `docs/docs/INTEGRATIONS.md` → `docs/INTEGRATIONS.md`; `docs/docs/DESIGN_SYSTEM.md` → `docs/DESIGN_SYSTEM.md`; all 22 `docs/docs/ADR/*.md` + `docs/docs/ADR/README.md` → `docs/ADR/` (this path did not exist at all before this session) |
| **CREATE (this session)** | Genuinely new | `app/scripts/lib/docs-scan.mjs`, `app/scripts/docs-registry.mjs`, `app/scripts/docs-check.mjs`, `npm run docs:generate` / `npm run docs:check` (wired into `npm run gates`), this manifest |
| **ARCHIVED (2026-09-13)** | A stale, superseded snapshot of the whole tree, `docs/docs/` (200+ files) | See §3 for the evidence. Moved to `_ARCHIVE/docs-docs-stale-snapshot-2026-09-12/` at the user's confirmation; permanent deletion left to the user. |
| **UPDATE (flagged, not auto-edited)** | A stated figure worth checking against current state, not confirmed wrong | See §4 |

`documentation-index.md`'s claimed "208-document library" undercounts a raw
recursive scan of `docs/` by a wide margin (low thousands of `.md` files).
**Root cause identified this session (§3):** `docs/docs/` alone duplicates
200+ of those files. The 208 figure likely describes the curated `docs/`
corpus as originally scoped, before `docs/docs/` accumulated alongside it —
consistent with `docs/docs/`'s content being dated 2026-08-31 through
2026-09-06, i.e. present from early in the project's life. Once `docs/docs/`
is deleted (§3), a recount against `documentation-index.md`'s own list is the
right way to confirm the 208 figure is still accurate.

---

## 3. `docs/docs/` — resolved: a stale snapshot, safe to retire

`docs/docs/` is not a handful of stray files — a full recursive listing shows
**over 200 files across 15+ subdirectories**, mirroring almost the entire
`docs/` tree exactly: the same top-level names (`ADR/`, `customer/`,
`departments/`, `developer/`, `knowledge-base/`, `legal/`, `management/`,
`marketing/`, `project-management/` — including its `prince2/` and `agile/`
subtrees, `requirements/`, `system/`, `testing/`, `training/`,
`user-documentation/`, `visualizations/`), file for file. `docs/` already has
every one of those directories itself, so this is not net-new content sitting
in the wrong place — it is a **second, older copy of the same corpus**.

**Evidence.** Seven representative pairs were staged and diffed directly
(not just compared by size), spanning hand-maintained and generated docs, a
top-level file and a three-levels-deep one:

| Pair | Result |
|---|---|
| `MASTER_SRS.md` | `docs/docs/` dated 2026-09-02 (v1.0); `docs/` dated 2026-09-03 (v1.1) — 183 lines of revision |
| `MASTER_GAP_REPORT.md` | `docs/docs/` generated 2026-09-02, records 285 mock-only capabilities and an unresolved BLK-006; `docs/` generated 2026-09-04, records 174 mock-only and BLK-006 resolved and removed |
| `DATABASE.md` | `docs/docs/` claims a `check-migrations` CI gate exists; `docs/` corrects this — no such script exists in `server/package.json` |
| `DEPLOYMENT.md` | `docs/docs/` last verified 2026-09-05; `docs/` last verified 2026-09-06, with an added section on the (still-missing) security-header generator |
| `MASTER_AGENT_OWNERSHIP.md` | `docs/docs/` generated 2026-08-31; `docs/` is a 114-line rewrite reflecting a later ownership model (W2 routing changes) |
| `OPERATIONS.md` | `docs/docs/` states `check-headers` enforces the generated-header block; `docs/` corrects this to name the real gap (ADR-0018 — the generator referenced in the marker doesn't exist) |
| `system/security/security-architecture.md` | **Byte-identical** (md5 match) — no drift on this one |

Every pair that differs shows `docs/` as the later, more corrected version —
newer dates, fixed claims, resolved blockers removed. None run the other way.
This is a consistent signature, not scattered noise: `docs/docs/` is a
snapshot of the documentation tree as it stood roughly 2026-08-31 through
2026-09-06, left behind — plausibly by a script whose output path resolved
relative to a working directory already inside `docs/`, doubling the segment
— while `docs/` itself kept being corrected in place afterward.

**Conclusion:** `docs/` is authoritative. `docs/docs/` is superseded and,
once the exceptions below are accounted for, safe to delete in its entirety.
This was **not** proven for all 200+ files individually — 7 were sampled
directly across varied document types and one nesting depth, and all 7 point
the same direction — so the residual risk is a file this sample didn't touch
behaving differently, not a wrong overall read.

**Exceptions already carved out and rescued this session:** the `ADR/`
directory (22 records + README) and four entry-point documents (`SECURITY.md`,
`TESTING.md`, `INTEGRATIONS.md`, `DESIGN_SYSTEM.md`) existed **only** under
`docs/docs/` — `docs/` had no counterpart at all. Both were promoted to their
correct `docs/` location earlier this session (§2), so deleting `docs/docs/`
loses nothing.

**Update — resolved 2026-09-13:** with the user's go-ahead, `docs/docs/` was
moved (not permanently deleted — that stays the user's call, not an
assistant's) to
`_ARCHIVE/docs-docs-stale-snapshot-2026-09-12/` at the repository root.
`docs/` itself is untouched and verified intact (all 27 previously-rescued
files, all subdirectories, all normative documents present). Once the user
is satisfied nothing in the archive is needed, they can delete that folder
themselves.

---

## 4. Figures flagged, not asserted as errors

The `docs:check` gate built this session (§2) includes an advisory,
non-blocking check for capability-count mentions that disagree with the live
`project-control/STATUS.json` total (424 as of this compile). Two hits were
found and investigated by hand rather than auto-corrected:

| Document | Figure | Verdict |
|---|---|---|
| `MASTER_ARCHITECTURE.md` §"The two sources of scope" | "the union is 402 capabilities" | **Not stale** — this is the union of two *source-discovery* counts (design mockups ∩ spec files) at initial scope discovery, a different metric from the live registered-capability total. Left unchanged. |
| `MASTER_RELEASE_PLAN.md` §"Where we are" / "Progress ... as of tranche 4-A (2026-08-12)" | "402 capabilities discovered" / "155 of 402 routes" | **Not stale** — explicitly dated progress snapshots, correctly framed as history, not current state. Left unchanged. |

This is recorded to show the gate working as designed — flag, don't
fabricate a fix — and to correct an earlier, too-hasty read of these same
two figures during this session's own discovery pass as a "confirmed
staleness bug." They are not. The `docs:check` script text itself documents
this false-positive risk so a future run isn't misread the same way.

---

## 5. Also observed, not remediated this session

| Item | Detail | Why not fixed here |
|---|---|---|
| Root-level junk files | A handful of zero-byte files at the repository root with shell-fragment names (e.g. a stray `{const`-style filename), consistent with an accidentally-expanded shell glob in an earlier command | This session has no delete capability on the device; flagging for the user or a locally-shelled session to remove |
| `docs/DOCS_INDEX.md` §6 reconciliation items | Two unreconciled test-strategy documents, RBAC matrix duplication, others already named in that file | Already tracked there; not duplicated into this manifest |

---

## 6. What this manifest is *not*

The originating request (full PRINCE2 governance, ITIL service management,
BPMN/C4/UML diagram libraries, commercial/legal/financial documentation,
portal and UI/UX documentation sets, etc.) is a much larger body of work than
classifying and reconciling the existing engineering documentation set. Most
of that broader ask has **no existing source material to classify** — it
would be net-new authorship, and per the governing constraint ("do not
fabricate... mark clearly instead of inventing"), it has not been fabricated
in this pass. It is intentionally out of scope for this manifest and is left
for a scoped, phased follow-up once a human has confirmed which of those
bodies of work is actually wanted next.
