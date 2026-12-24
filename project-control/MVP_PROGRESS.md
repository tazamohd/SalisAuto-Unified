# MVP progress — multi-agent programme (started 20 Dec 2026)

**Last reviewed:** 2026-12-24

Lead's tracking file for the "finish the SALIS AUTO MVP" programme: 60 of 164 audit scenarios
passing at the start, target all 164 passing on staging, each with a test. The owner alone
merges, deploys and enters provider credentials. This file records, per lane, the pull request,
its status, the migration number it will take, and the questions waiting for the owner.

Base at start: `main` @ `3e1ae523` (PR #531). Main holds migration 0182.

## Lanes

Status as checked on 2026-12-24 03:50 UTC. Main is at `8ff9aee9a` (#510, merged 03:46 UTC) and
holds migrations up to 0189. "Green" means every check that ran on that head passed (optional sweeps skipped).

**Lanes 1 and 2 and #510 of lane 3 are merged.** The owner merged #491, #496, #494, #512, #493 and #495 between
07:29 and 08:26 UTC on 22 Dec, in the planned order, and #500 at 09:49 UTC.

Merged by the owner since then: #566 and #567 (22 Dec), #383, #568, #511 and #539 (23 Dec), #570 (24 Dec).
On 24 Dec at 03:46 UTC the lead merged #572 and then #510, at the owner's explicit request for those two only.
Lane 6's small screens (#511) and the re-label (#539) are therefore done.

**Main's checks on the merged result are running.** #510 had not been tested together with #570 before
the merge, so this is their first full run together. Until #572, the app check failed on 24 Dec because
two job card tests matched that fixed date; it is expected to pass now.

Two other failures on main, neither of which blocks a merge: Supabase Preview timed out connecting to its
database on `e0793a9f2`, and the daily documentation job has failed since 23 Dec on one toolchain test
("CAP-IDENTITY claims no permission module"). The causes have not been found.

Other sessions have opened draft pull requests that cover most of the remaining lanes (#555 to
#560) and are keeping #509, #516 and #517 current. This session has not started lanes 4 to 7, to avoid
duplicating them; the owner decides which session owns each (question 16).

| Lane | Work | PR | Head | Status | Migration |
|---|---|---|---|---|---|
| 1 | SMS retry | #491 | | merged 22 Dec | none |
| 1 | One live invoice per job card | #496 | | merged 22 Dec | 0184 on main |
| 1 | Unique plates, SKUs, +966 phones, vehicle links | #494 | | merged 22 Dec | 0185 on main |
| 1 | Stage clock, no delete on delivered, stuck-jobs alert | #512 | | merged 22 Dec | 0186 on main |
| 1 | Release gates RB-09 and RB-11 | #493 | | merged 22 Dec | none (RB-11 migration came from #538 as 0183) |
| 1 | ZATCA seller identity | #495 | | merged 22 Dec | none |
| 2 | Menus and permissions | #500 | | merged 22 Dec; RM1 not done (ID undefined) | none |
| 3 | Parts and purchasing (3.1.1 to 3.7.2) | #510 | | merged 24 Dec | none |
| 3 | Part cost, cost backfill, vehicles in the workshop (3.3.1, 3.3.3, 3.3.4, 3.8.1; other session) | #559 | `8787d83ac` | draft; was waiting for #510, now merged; contains #516; conflicts with main in the stock list, error messages and three config files | one, carried as 0187; renumber at merge |
| 4 | VAT and statements | #509 | `ed306bb7d` | draft; conflicts with main in documentation and generated files only | none |
| 4 | Terms and overdue | #516 | `1698455d6` | draft; conflicts with main in error messages and three config files, plus documentation and generated files | none |
| 4 | Bills, expenses, bank | #517 | `ab7780834` | draft; conflicts with main in authored files too (permission tests, Arabic text, website pages) | two, carried as 0187 and 0188; renumber at merge |
| 4 | Money and invoices (other session) | #557 | `3ef3760df` | draft; conflicts with main in error messages and three config files, plus documentation and generated files | none |
| 5a | Job card screens (other session) | #566, #560 | `674165d3a` | #566 merged 22 Dec; #560 draft, conflicts with main in documentation and generated files only | none |
| 5b | Payroll and HR (other session) | #556, #555 | `12e2decd3`, `7445a2381` | drafts; #556 conflicts in documentation and generated files only, #555 also in `server/src/auth/routes.ts` and `service.ts` | none |
| 6 | Small screens | #511 | | merged 23 Dec | none |
| 6 | Appointments, bays, seeding, sign-in follow-up | | | RD6 and S2 not started here; G4 (remember me) merged by another session in #562 | to be assigned |
| 7 | Outside services and release (other session) | #558 | `de3a3ae45` | draft; conflicts with main in documentation and generated files only | none |
| 8 | Live specs on staging | — | | waiting for the staging deploy of lane 1 (audit rows G2, G3) | none |
| 9 | Final audit of all 164 scenarios | — | | last | none |
| — | Re-label six hand-kept data files as authored | #539 | | merged 23 Dec | none |
| — | Composite tenant keys, ADR-009 (other session) | #568, #570 | | merged 23 and 24 Dec | 0188 and 0189 on main |
| — | Date-dependent job card tests | #572 | | merged 24 Dec | none |
| — | Organisation-level permission cells (other session) | #569 | `c309ebfd7` | ready for review; conflicts with main; not reviewed here | none |
| — | Workforce: KPI series, rotation, certifications, training sessions | not started | | designed (four PRs: K, R, C, T); waiting for the owner's charter and scope answers | to be assigned |

Known on main: the live end-to-end check failed once on `5ea348d4e` (customer portal "Reviews & Chat":
the reply was not linked to the review). It passed on the three earlier main commits checked. Not
investigated.

**To check before the next production step:** the tenant keys added by migrations 0188 and 0189 are
`NOT VALID`. They apply to new and changed rows; rows already in staging and production have not been
checked for references that cross organisations. That check is needed before the keys can be validated.

## Decisions recorded

- 2026-12-20: Departments moves into the MVP and is gated by the `departments` module (#500).
  MVP screens 303 → 304.
- 2026-12-20: Declined work stays as it is.
- 2026-12-20: the six hand-kept files under `app/src/data/generated/` are labelled authored
  rather than regenerated (#539).

## Migration numbers

`check-migrations` compares each file's number with its journal position, so a branch can only
be green in CI when its migration sits directly after main's last one. Main holds 0189, so the next
free number is **0190**. Three migrations are waiting: one in #559 and two in #517. Whichever merges
first takes 0190, and the other renumbers.

The migration in #559 makes a part's cost required. It must not be applied to a real database until
every existing part has a cost; the steps are in that pull request's description.

## Suggested merge order for the owner

1. Done on 22 Dec: #491, #496, #494, #512, #493, #495 (lane 1) and #500. Next: deploy main to staging and production
   (audit rows G2, G3).
2. Done on 24 Dec: #572 and #510.
3. #509, #516, #517 (lane 4), then #559, which contains #516. #516, #557 and #559 each conflict with the
   path aliases #510 added to `app/tsconfig.json`, `app/vite.config.ts` and `app/vitest.config.ts`.
4. Lanes 5a, 5b, the lane 6 follow-up, lane 7.
5. Lane 9 final audit.

After each merge every other open lane merges main in and re-runs its checks.

## Questions waiting for the owner

1. G4: wire "Remember me" to session length, or remove it? Today the box is never sent to the server.
2. Confirm the merge order above, including where #383 lands relative to the lane 1 pull requests.
3. #527 (workshop fixes FIX-004 to FIX-012) and #532 (appointments tests) are open and touch
   lane 5a and lane 6 files. Do they merge before those lanes start?
4. Where are the audit source documents (12 Dec audit, 13 Dec gap list, 14 Dec build plan, the
   list of 164 scenarios)? They are not in the repository. RM1 and C8 have no definition anywhere.
5. Another session pushed "Merge main" commits to #493, #494, #496 and #512 on 20 Dec without a
   session trailer. Is it yours? Two sessions on one branch reject each other's pushes.
6. #510: the new refusal sentence says "choose today or a later date, then send the order", but
   only a draft can be edited and only an approved order can be sent. Make an approved order's
   expected date editable, or change the sentence? Answered 22 Dec: editable. Done in #510
   (`982c7504d`): an approved order may change its expected date and nothing else.
7. #500: superadmin loses Export on four accounting screens (tax management, bank
   reconciliation, vehicle cost report, partners current account) because the export gate now
   follows the permission matrix. Change the matrix, or accept?
8. Technicians can open Declined work and see declined values and lost revenue, though estimate
   prices are hidden from them elsewhere (not confirmed at runtime). Check and hide?
9. Workforce work: which charter does it count against (A007 and A015 are the closest), and is
   rotation, certifications and training sessions built now on main, on a new phase-2 branch, or
   only the KPI series now? Are certificates recorded by HR only, or verified by an outside body?
10. S2 says to seed "message templates" at organisation creation; no such table exists. What is meant?
11. #510 has no charter of its own; A015 (frontend) or A007 (backend)?
12. #539: the generator drops the `TriangleAlert` icon from the icon registry (already true on
    main). Fix the scan in a separate change, or accept the regenerated file?
13. #493 leaves one moderate `semver` advisory (GHSA-rfgr-cjwv-66j6). Accept for the MVP?
14. Some commits on #495, #500 and #510 carry a trailer naming a model. Removing it needs a
    history rewrite, which the rules forbid. Leave as is?
15. Merge lane 1 (#491, #496, #494, #512, #493, #495) before any more test-adding pull requests,
    or keep re-catching-up every lane after each merge to main (one full CI run per branch each time)? Answered by events: lane 1 merged on 22 Dec.
16. Lanes 3 to 7 now have pull requests from more than one session (#510 and #559 for parts and
    purchasing; #509, #516, #517 and #557 for money). Which session owns each lane, and which pull
    request is the one to merge? Partly settled: #510 and #559 cover different audit items; #510 merged 24 Dec
    and #559 follows it. Ownership of lanes 4 to 7 is still open.
17. #510: the agent that fixed the expected date reports two things it did not change: audit rows
    for purchase order updates store timestamps as empty objects, and one purchase order lookup
    relies on row-level security without an explicit tenant filter. Neither is confirmed. Look
    into them in a separate change?
18. #511: the user profile screen finds a branch's name from the first page of branches only, the
    same fault fixed on the inventory screen. Fix it in #511 or separately?
19. #511: choosing Unassigned on a booking that has only a typed technician name now clears that
    name. Acceptable?

## Staging results

No staging run has been recorded yet.
