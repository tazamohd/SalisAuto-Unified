# SALIS AUTO — Repository Merge Plan

| Field | Value |
|---|---|
| Document ID | SA-ENG-MERGE-001 |
| Type | Analysis — hand-authored, evidence-cited |
| Generated | No. The file-level facts come from [REPO_DIVERGENCE_REPORT.md](REPO_DIVERGENCE_REPORT.md) (generated); the decisions here are reasoned and each cites its evidence. |
| Compiled | 2026-09-16 |
| Status | **PARTIALLY EXECUTED 2026-09-17 — and two claims below were disproved during execution. Read §7 FIRST; it overrides §1, §2 and §4 where they conflict.** |

> `SalisAuto-Unified` (branch `main`) and `SlClNe` (branch
> `claude/obsidian-integration-*`) are two separate GitHub repositories sharing
> an ancestor. They forked. **Neither supersedes the other**, so the source of
> truth has to be settled per file, not per repo.
>
> Nothing in this plan has been applied. It is a worksheet.

---

## 1. The shape of the fork

Of 668 files compared across `server/src`, `server/drizzle`, `app/src` and
`packages`: **473 identical, 134 diverged, 59 only in Unified, 2 only in
SlClNe.**

The 195 needing a decision are overwhelmingly low-risk UI files. The decision
surface that actually matters is **11 CRITICAL files**.

The timeline explains the rest. Unified carried the work forward on
2026-09-02 → 09-05 (database invariants, then a UI infrastructure push).
SlClNe stopped taking that work after 08-29 but received **one later commit on
09-12** that Unified never got. So Unified is ahead nearly everywhere, and
SlClNe is ahead in exactly one place — which is the part worth care.

---

## 2. The finding that matters most: two permission alphabets

`SlClNe`'s final commit (2026-09-12) is titled *"Remove the dead server RBAC
copy that dropped the delete action."* It deleted `server/src/auth/rbac.ts`
and `server/src/auth/rbac-data.ts`. **Unified still has both.**

That deletion was correct, and the evidence is in Unified's own source:

| Source | Grant alphabet | Delete? |
|---|---|---|
| `server/src/security/actions.ts` — what `security/permissions.ts` actually calls | `v c e d a x` (**six**) | **yes**, `d` |
| `server/src/auth/rbac.ts` — the legacy copy | `v c e x a` (**five**) | **no** — zero occurrences of "delete" in the file |

`security/actions.ts` is explicit that six is correct, and documents that
`project/handoff/RBAC.md` is wrong to list five and call `x` delete. So Unified
carries a second permission model that silently disagrees with the enforced one
about whether a delete permission exists at all.

It is **not** currently an open hole — request-path authorization goes through
`server/src/security/`, not through the legacy copy. The live reference is
`server/src/db/seed.ts:8`, which imports `ROLES` from it (seed-time only).

But it is precisely the "one fact, one source of truth" violation this
programme exists to remove, sitting in the permission model — the worst place
for it — and any documentation generated from the wrong file would state that
SALIS AUTO has no delete permission.

**Action:** repoint `server/src/db/seed.ts` to take `ROLES` from
`@salis/contract`, then delete `server/src/auth/rbac.ts` and
`rbac-data.ts` in Unified, matching SlClNe. Verify no other importer first.

---

## 3. F-002 — verified fixed, and one stale comment

Unified's `server/src/security/approvals.ts` describes F-002 as a **live**
defect: `canApprove` reading the ceiling alone, letting `superadmin` approve
any business document despite holding only view+export on `approvals`.

That is out of date. `packages/contract/src/rbac.ts` now applies the two-part
rule — `if (!can(module, 'a', role)) return false` before the ceiling check —
and **that file is byte-identical in both repos**. SlClNe's copy of
`approvals.ts` says so ("F-002 (fixed upstream)"); Unified's still describes
the bug as present.

The two `approvals.ts` files differ **only in comment text** — the executable
code is identical, so taking SlClNe's version carries no functional risk and
removes a stale claim that a security defect is open.

---

## 4. The CRITICAL eleven — proposed disposition

| # | File | Take | Why |
|---|---|---|---|
| 1 | `server/drizzle/0013_money_and_quantity_invariants.sql` | **Unified** | SlClNe never received it. Unified's database is one migration ahead. |
| 2 | `server/drizzle/meta/0013_snapshot.json` | **Unified** | Snapshot for #1; must travel with it. |
| 3 | `server/drizzle/meta/_journal.json` | **Unified** | Journal records #1. Unified +7 lines, SlClNe +0. |
| 4 | `server/src/db/schema.ts` | **Unified** | Ahead (1444L vs 1391L, +64 unique). Carries the money/quantity invariants. |
| 5 | `server/src/security/approvals.ts` | **SlClNe** | Comment-only difference; SlClNe's is factually correct (§3). No code change. |
| 6 | `server/src/auth/rbac.ts` | **Delete from Unified** | Second permission alphabet, missing delete (§2). |
| 7 | `server/src/auth/rbac-data.ts` | **Delete from Unified** | Data for #6. |
| 8 | `server/src/db/seed-demo-users.ts` | **SlClNe** | New file from the 09-12 commit; Unified lacks it. Review before adopting — it seeds users. |
| 9 | `server/src/db/seed.ts` | **Hand-merge** | Both sides changed (+14 each). Must also be repointed off the deleted `auth/rbac` (§2). |
| 10 | `app/src/data/rbac.ts` | **Hand-merge** | Unified ahead overall (+4 vs +1), but SlClNe holds a `journeyNav` nav-grouping feature Unified lacks. Decide whether Unified's later nav work superseded it. |
| 11 | `server/drizzle/0000_lonely_black_widow.sql` | **Verify, likely drop** | Only in SlClNe. A Drizzle auto-named migration absent from Unified's chain — confirm it is a stale artifact and not an applied migration. |

**Order:** 1–4 (database) → 6–7 + 9 (permission cleanup) → 5, 8, 10 → 11.
Do not start HIGH/MEDIUM until these are settled; the lower tiers are written
against whatever these decide.

---

## 5. Tiers below CRITICAL

| Tier | Files | Character |
|---|---|---|
| HIGH | 10 | Unified ahead on all but `useMediaQuery.ts`. Five are new `app/src/lib/*` helpers that exist only in Unified — additive, low risk. |
| MEDIUM | 161 | `app/src/screens/**` and shared components, almost entirely Unified's 09-03→09-05 UI push. Expect to take Unified wholesale, spot-checking any SlClNe-ahead rows. |
| LOW | 13 | Supporting files. |

Per-file figures: [REPO_DIVERGENCE_REPORT.md](REPO_DIVERGENCE_REPORT.md).
Machine-readable: `project-control/REPO_DIVERGENCE.json`.

---

## 6. After the merge

Documentation describing the data model, permissions or API is accurate for at
most one repo until this is resolved, and must name which. Once CRITICAL is
settled:

1. Re-run `node app/scripts/build-doc-registries.mjs` against the merged tree.
2. Retire the losing copy the way `docs/docs/` was retired — move to
   `_ARCHIVE/`, do not delete outright.
3. Record each decision. A merged file with no recorded reason is the seed of
   the next fork.

---

## 7. EXECUTION RECORD — 2026-09-17

Execution was attempted top-down. Three changes landed and are verified. One
was reverted. Two of this document's own claims were disproved along the way
and are corrected here.

### 7.1 Applied and verified

| Change | File | Effect |
|---|---|---|
| Added | `server/src/db/seed-demo-users.ts` | Demo login identities (cosmetic name/ar/email only — no secrets; password still from `env.DEMO_PASSWORD`). |
| Replaced | `server/src/db/seed.ts` | Now reads `ROLE_IDS` / `ROLE_META` from `@salis/contract` instead of the legacy `auth/rbac`. Removes one duplicate path to the permission model. |
| Replaced | `server/src/security/approvals.ts` | Comment-only. Drops the stale claim that F-002 is open. |

**Verification:** `tsc --noEmit` clean in both `server` and `app`; server suite
**32 files / 2,495 tests passing**, including `seed-coherence` (12),
`seed-fidelity` (54) and `rbac-matrix` (2,012).

### 7.2 Reverted — §2 and items 6/7 were wrong

§2 argued for deleting `server/src/auth/rbac.ts` and `rbac-data.ts`. This was
attempted, then reverted with `git restore`. Two reasons, both discovered only
by trying it:

1. **The premise was false.** §2 said SlClNe had removed these files. It has
   not — both exist in SlClNe's working tree today. Its commit *message* says
   the copy was removed; the files are still there, and SlClNe's own
   `tests/rbac-matrix.test.ts` still imports them. That refactor is incomplete
   on SlClNe's side, not a finished change to mirror.
2. **There is nowhere to point.** Of the 11 names the two parity tests import,
   **six are absent from `@salis/contract`**: `isRoleId`, `approvalLimit`,
   `destinationFor`, `ROLES`, `SCREEN_MODULE`, `RBAC_UNGATED`. Deleting the
   module breaks `server/tests/rbac-matrix.test.ts` and
   `app/tests/rbac-matrix.test.ts` with no mechanical replacement.

**The underlying finding in §2 still stands**: two grant alphabets coexist, and
`auth/rbac.ts` lacks `d` (delete) while the enforced `security/actions.ts` has
it. That is still worth fixing. But it is a real refactor — move the six
missing exports into `@salis/contract`, repoint both parity tests, then remove
the legacy module — not a deletion. It should be its own piece of work.

### 7.3 Correction — the database section (§4 items 1–3, 11) is out of date

§4 said Unified was ahead on the database and SlClNe "never received" migration
0013. **Both halves are wrong.** As of 2026-09-17 SlClNe's `server/drizzle`
contains four migrations Unified does not have, all staged (`git status: A`)
but uncommitted, and all written **today**:

| SlClNe migration | Unified |
|---|---|
| `0013_users_acting_role.sql` | absent |
| `0014_customer_id_link.sql` | absent |
| `0015_journal_lines.sql` | absent |
| `0016_document_chain.sql` | absent |
| — | `0013_money_and_quantity_invariants.sql` (absent in SlClNe) |

**The migration chain has a hard collision.** Both repos define a `0013` with
different names and different content: Unified's adds money/quantity CHECK
constraints; SlClNe's does `ALTER TABLE users ADD COLUMN acting_role`. One side
must be renumbered, and which one depends on what has actually been applied to
which database — a fact this document cannot determine from the filesystem.

SlClNe also carries `r_self` RLS policies (3 occurrences) that Unified lacks
entirely, which is why item 10's `PORTAL_SURFACE` change could not be adopted
either: it is a client-side gate whose server-side row policies do not exist in
Unified.

**SlClNe is under active development.** Files there were modified at 05:03 on
2026-09-17, including a `tools/docs/lib/` tree — a second documentation
tooling effort running in parallel with this one. Merging into a target whose
counterpart is changing daily will re-fork immediately.

### 7.4 Recommended next step

Settle the migration collision before any further merging, because everything
in the data model depends on it. That needs a human answer to: which database
has which migrations applied? Until then, items 1–4, 10 and 11 stay open.
