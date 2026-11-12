# LANE G — documentation truth (S1-G): blocked, nothing edited

**Status:** blocked before the first edit. No file in tree A was read or written.
**Date:** 2026-11-10
**Target:** tree A, `C:\Users\Salisco\SalisAuto-Fix-Integration`, branch `fix/local-integration` @ `df838bcd6`.

## Why blocked

1. Every file tool is scoped to `C:\Users\Salisco\OneDrive\Desktop\SalisAuto-Unified`. Reading tree A returns
   `tool_permission_revoked` / "outside the workspace" — tried absolute and forward-slash forms, both for `read` and `grep`.
2. This session exposes no shell or exec tool, so the prescribed route (stage a Python script under
   `audit-2026-11-10\_work\`, run it with `python`) cannot be executed. `tool_search` returns three skills and zero tools.
3. `audit-2026-11-10/07-docs-evidence.md:13-19` records the same block from the earlier audit lane.

## Why the readable checkout cannot stand in for tree A

Tree A was not replaced with the workspace checkout deliberately: the two disagree on the exact files this lane must edit.

| Check | Workspace checkout (tree B, `feature/port-16-boards`) |
|---|---|
| `docs/29_OPERATIONS_DEVOPS/BACKUP_SCHEDULE.md` | **absent** — `ls` of the directory lists 11 files, none of them this one |
| `MVP-21.md:158` (G2) | says the file "is absent" — **true in tree B**, which is why the claim cannot be judged from here |
| `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md` | line 191 reads "No API deployment exists … no image", not the `:35,37` wording the brief quotes |
| `docs/gov-access/REGISTER.md` | present but **not UTF-8** (`read` refuses it; `grep` can reach it) |

Item 3 needs the text of `BACKUP_SCHEDULE.md` §6 as it stands in tree A; item 1 needs the five evidence docs at `df838bcd6`.
Both are unavailable, and drafting replacement prose from a different checkout would be a guess dressed as an edit.

## Per-item status

| Item | Status |
|---|---|
| 1 — five false "does not exist" claims (MVP-21 G2, MVP-30 E-05, MVP-09, MVP-17, MVP-18; `ENVIRONMENTS_AND_DEPLOYMENT.md:35,37`) | not started — tree A unreadable |
| 2 — `DESIGN-PORT-PLAN.md` section on `1480111a` superseding `BiLabel` + three boards, `WorkshopCheckIn` carried over | not started — file lives in tree A |
| 3 — record 30-day retention decision in `BACKUP_SCHEDULE.md` §6 and point the contradicting doc at it | not started — §6 text unreadable; target file absent from tree B |
| 4 — report `REGISTER.md` rows citing `zatca-discount-treatment.md` and `labour-systems.md` | not started — tree A's register not readable (tree B's is non-UTF-8 and may predate lane E) |

## Unblock (either one is enough)

- Expose tree A to the file tools, or
- grant a shell/exec tool so the staged-Python route works.

Then this lane is mechanical: five claim corrections, one section, one decision paragraph, one read-only report.
