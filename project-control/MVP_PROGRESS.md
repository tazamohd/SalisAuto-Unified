# MVP progress — multi-agent programme (started 20 Dec 2026)

**Last reviewed:** 2026-12-20

Lead's tracking file for the "finish the SALIS AUTO MVP" programme: 60 of 164 audit scenarios
passing at the start, target all 164 passing on staging, each with a test. The owner alone
merges, deploys and enters provider credentials. This file records, per lane, the pull request,
its status, the migration number it will take, and the questions waiting for the owner.

Base at start: `main` @ `3e1ae523` (PR #531). Main holds migration 0182.

## Lanes

| Lane | Work | PR | Status | Migration now → at merge |
|---|---|---|---|---|
| 1 | SMS retry | #491 | in progress: catching up with main | none |
| 1 | One live invoice per job card | #496 | in progress | 0183 → 0183 |
| 1 | Unique plates, SKUs, +966 phones, vehicle links | #494 | in progress | 0183 → 0184 |
| 1 | Stage clock, no delete on delivered, stuck-jobs alert | #512 | in progress | 0183 → 0185 |
| 1 | Release gates RB-09 and RB-11 | #493 | in progress | 0183 → 0186 |
| 1 | ZATCA seller identity | #495 | in progress | to be confirmed |
| 2 | Menus and permissions | #500 | in progress | none |
| 3 | Parts and purchasing | #510 | in progress | none |
| 4 | VAT and statements | #509 | waiting for #496 to merge | none |
| 4 | Terms and overdue | #516 | waiting for #496 to merge | none |
| 4 | Bills, expenses, bank | #517 | waiting for #496 to merge | 0183, 0184 → 0187, 0188 |
| 5a | Job card screens | new | waiting for lanes 1 to 3 to merge | none expected |
| 5b | Payroll and HR | new | waiting for lanes 1 to 3 (and #511) to merge | to be assigned |
| 6 | Small screens | #511 | in progress | none |
| 6 | Appointments, bays, seeding, sign-in follow-up | new | scoping; starts after #511 | 0190 (renumber at merge) |
| 7 | Outside services checklists, FI8 spec | new | waiting for #495 and #491 to merge | none |
| 8 | Live specs on staging | — | waiting for the first staging deploy | none |
| 9 | Final audit of all 164 scenarios | — | last | none |

## Migration numbers

`check-migrations` compares each file's number with its journal position, so a branch can only
be green in CI when its migration sits directly after main's last one. Every open branch
therefore carries its migration as **0183** today. The right-hand number above is the one it
takes when merged in the suggested order; each branch renumbers after the one before it lands.
#383 (OTP, passkey, PIN override) takes the next free number wherever the owner places it in
the order. New work starts at 0190 and is marked "renumber at merge".

## Suggested merge order for the owner

1. #491, #496, #494, #512, #493, #495 (lane 1), then deploy main to staging and production
   (audit rows G2, G3).
2. #500 (lane 2), #510 (lane 3), #511 (lane 6).
3. #509, #516, #517 (lane 4). #510 and #516 both add path aliases to `app/tsconfig.json`,
   `app/vite.config.ts` and `app/vitest.config.ts`; the second to merge resolves it by hand.
4. Lanes 5a, 5b, the lane 6 follow-up, lane 7.
5. Lane 9 final audit.

After each merge every other open lane merges main in and re-runs its checks.

## Questions waiting for the owner

1. G4: wire "Remember me" to session length, or remove it?
2. Should storekeepers see Declined work (lane 2)?
3. Confirm the merge order above, including where #383 lands relative to the lane 1 pull requests.
4. #527 (workshop fixes FIX-004 to FIX-012) and #532 (appointments tests) are open and touch
   lane 5a and lane 6 files. Do they merge before those lanes start?

## Staging results

No staging run has been recorded yet.
