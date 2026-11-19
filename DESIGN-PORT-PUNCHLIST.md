# Workshop Flow port — where it stands, 2026-11-18

Supersedes [DESIGN-PORT-PLAN.md](https://github.com/tazamohd/SalisAuto-Unified/blob/feature/port-16-boards/DESIGN-PORT-PLAN.md),
which lives on `feature/port-16-boards` and is kept as the record of the
board-by-board pass. Read that branch's plan for the per-screen deferral
reasons; this file is only the current truth and what is still open.

## What changed while the port lane ran

Two large landed PRs overtook the lane's premise — that the boards needed
porting screen by screen:

- **#247** "implement the SALIS AUTO Workshop Flow design" (2026-11-08) —
  544 files: all 37 workshop screens, the whole UI kit, `Sidebar`,
  `WorkflowStepper`, and its own dual-label primitive **`Bilingual`**
  (Arabic written as string pairs in JSX). It is the **design of record**.
- **#260** "port operational workflows and add remediation plan" — carried
  the lane's non-design work to main independently: the production-delivery
  gate, the MVP-26 alert catalogue, the DEF-092 staging pre-flight, and
  `stockMovementPosting` **with the server-side posting half the lane never
  built** (`server/src/accounting/stock-posting.ts`).

The lane's dual-label primitive `BiLabel` (dictionary-key-driven, covered by
`check-i18n` by construction) was **not** adopted; main's convention is
`Bilingual`. New screens must use `Bilingual`. The lane's six port commits
remain on `feature/port-16-boards` as reference, not as a merge candidate.

## What the lane had that main did not — now landed here

Three data-backed additions survived the overlap check and are carried by
this branch (`feat/port-survivors`), re-expressed in main's own conventions:

1. **Job card detail — live finish estimate.** CC-08's server-owned `etaAt`
   in the board's blue cell: the record panel's cells, the mobile quick
   stat, `Paused` while `etaPaused` withdraws it, and the check-in odometer
   kept on the phone's vehicle line where the artboard drops it. Main had
   the contract fields but rendered neither.
2. **Estimate — Parts and Labour subtotals** opening the summary card,
   display sums over the advisor's own draft lines; the server's subtotal,
   VAT and total stay authoritative.
3. **Check-in — the fifth fuel level `Empty`**, so a vehicle that arrived
   dry is no longer logged as a quarter full.

Dropped as superseded, with the reason: the quality-check per-row status
chip — main's D-220 server-backed checklist renders each item through a
three-state control (pass / needs repair / untouched), which answers the
board's binary chip's question with more information, not less. The
technician `★ rating` the boards draw turned out to be real on main
(`technician.rating`), closing the lane's old deferral from the other side.

## Still open

- The lane's remaining Phase 2 targets (AppointmentsCalendar,
  BookAppointment, Arrivals, TechBoard, TechMyJobs) and Phases 3–6 were
  scoped against the old screens; re-diff each against #247's versions
  before assuming the work still exists. The boards' *data* gaps — Bay and
  Service Advisor columns on `job_cards`, fuel level capture — remain
  schema decisions, recorded in the old plan and still true.
- `feature/port-16-boards` is 149+ commits behind main and its 23 commits
  are all present in main's history by content or by #260/#247 equivalents;
  keep it pushed as archive, do not merge it.
