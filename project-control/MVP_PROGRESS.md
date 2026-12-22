# MVP progress — multi-agent programme (started 20 Dec 2026)

**Last reviewed:** 2026-12-22

Lead's tracking file for the "finish the SALIS AUTO MVP" programme: 60 of 164 audit scenarios
passing at the start, target all 164 passing on staging, each with a test. The owner alone
merges, deploys and enters provider credentials. This file records, per lane, the pull request,
its status, the migration number it will take, and the questions waiting for the owner.

Base at start: `main` @ `3e1ae523` (PR #531). Main holds migration 0182.

## Lanes

Status as checked on 2026-12-22 04:25 UTC. No lane 1 pull request has merged yet. "Green" means every
repository check on that head passed (optional sweeps skipped). Main is at `7d53c89e7` (#532) and
holds migration 0183 (from #538). Merged to main on 22 Dec so far: #538, #542, #537, #534, #545, #532.

**Every lane pull request below conflicts with main again**, in generated test and documentation
registries only. Lane 1 was caught up three times on 22 Dec (to `4612b7351`, `fcac675ca`,
`356091e5b`) and was green each time; #532 merged two minutes after the third. Each merge to main
that adds a test re-conflicts every open branch that also adds one. A fourth catch-up waits for the
owner's answer to question 15.

| Lane | Work | PR | Head | Status | Migration now → at merge |
|---|---|---|---|---|---|
| 1 | SMS retry | #491 | `c8c438dad` | green on this head; conflicts with main `7d53c89e7` | none |
| 1 | One live invoice per job card | #496 | `4670e4647` | 14 checks passed, 1 running on this head; conflicts with main `7d53c89e7` | 0184 → 0184 |
| 1 | Unique plates, SKUs, +966 phones, vehicle links | #494 | `8a9ac4062` | green on this head; conflicts with main `7d53c89e7` | 0184 → 0185 |
| 1 | Stage clock, no delete on delivered, stuck-jobs alert | #512 | `58857ed57` | green on this head; conflicts with main `7d53c89e7`; the three review threads on `server/src/jobs/stuck-jobs.ts` were checked against the code on 22 Dec and are fixed with tests (threads left open on GitHub); a fourth thread (duplicate alert after a failed push) is not yet checked | 0184 → 0186 |
| 1 | Release gates RB-09 and RB-11 | #493 | `abb88df0a` | 14 checks passed, 1 running on this head; conflicts with main `7d53c89e7`; its RB-11 migration was identical to #538's and was removed | none |
| 1 | ZATCA seller identity | #495 | `6c0d91ab4` | 14 checks passed, 1 running on this head; conflicts with main `7d53c89e7` | none |
| 2 | Menus and permissions | #500 | `9a53e4940` | green on this head, draft, held at main `fcac675ca` until lane 1 lands; RM1 not done (ID undefined) | none |
| 3 | Parts and purchasing | #510 | `379b9b91b` | green on this head, draft, held at main `fcac675ca` until lane 1 lands | none |
| 4 | VAT and statements | #509 | | waiting for #496 to merge | none |
| 4 | Terms and overdue | #516 | | waiting for #496 to merge | none |
| 4 | Bills, expenses, bank | #517 | | waiting for #496 to merge | two migrations → 0187, 0188 |
| 5a | Job card screens | new | | waiting for lanes 1 to 3 to merge | none expected |
| 5b | Payroll and HR | new | | waiting for lanes 1 to 3 (and #511) to merge | to be assigned |
| 6 | Small screens | #511 | `c2cb08ad6` | green on this head, draft, held at main `fcac675ca` until lane 1 lands | none |
| 6 | Appointments, bays, seeding, sign-in follow-up | new | | scoped (FD2 and G7 already in #511; RD6, S2, G4 remain); starts after #511 | 0190 (renumber at merge) |
| 7 | Outside services checklists, FI8 spec | new | | waiting for #495 and #491 to merge | none |
| 8 | Live specs on staging | — | | waiting for the first staging deploy | none |
| 9 | Final audit of all 164 scenarios | — | | last | none |
| — | Re-label six hand-kept data files as authored | #539 | `208c9767d` | green on this head, draft, held at main `fcac675ca` until lane 1 lands; permission files change in comments only; it also stops the generator emitting the six files and replaces `port-design-guards.test.ts` with `port-design-authored.test.ts` (owner to look at that replacement) | none |
| — | Workforce: KPI series, rotation, certifications, training sessions | not started | | designed (four PRs: K, R, C, T); waiting for the owner's charter and scope answers | 0190 to 0192 if built |

Not run locally after the 22 Dec catch-up: the full suites on any branch (CI ran them). Locally: type checks,
the migration check and the documentation check on every branch, and two server test files on #512.

## Decisions recorded

- 2026-12-20: Departments moves into the MVP and is gated by the `departments` module (#500).
  MVP screens 303 → 304.
- 2026-12-20: Declined work stays as it is.
- 2026-12-20: the six hand-kept files under `app/src/data/generated/` are labelled authored
  rather than regenerated (#539).

## Migration numbers

`check-migrations` compares each file's number with its journal position, so a branch can only
be green in CI when its migration sits directly after main's last one. Every open branch
therefore carries its migration as **0184** today (main holds 0183 since #538). #493 no longer
adds one. The right-hand number above is the one it
takes when merged in the suggested order; each branch renumbers after the one before it lands.
#383 (OTP, passkey, PIN override) takes the next free number wherever the owner places it in
the order. New work starts at 0190 and is marked "renumber at merge".

## Suggested merge order for the owner

1. #491, #496, #494, #512, #493, #495 (lane 1), then deploy main to staging and production
   (audit rows G2, G3).
2. #500 (lane 2), #510 (lane 3), #511 (lane 6), #539 (re-label; it and #500 both touch
   `app/src/data/generated/rbac.ts`, on different lines).
3. #509, #516, #517 (lane 4). #510 and #516 both add path aliases to `app/tsconfig.json`,
   `app/vite.config.ts` and `app/vitest.config.ts`; the second to merge resolves it by hand.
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
   expected date editable, or change the sentence?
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
    or keep re-catching-up every lane after each merge to main (one full CI run per branch each time)?

## Staging results

No staging run has been recorded yet.
