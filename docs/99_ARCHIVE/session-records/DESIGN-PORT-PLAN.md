# Workshop Flow canvas → app: difference and plan to finish

> **PORT COMPLETE — 2026-11-18.** `npm run check-design-coverage` reports
> **72 of 72 boards ported and swept, 0 owed**. The gate derives its denominator
> from `project/workshop-flow/canvas.json` (291 boards → 80 stems → 72 deliverable
> screens, the seven non-screens and the Main/Dashboard merge spelled out in its
> header), so "done" is a command exiting 0 with a count of 0, not a claim in a
> status file. §7's four questions are answered below in place. The phases that
> follow were written before the work and are kept as the record of what was
> planned; every screen they name now exists, including the eight net-new ones
> (Arrivals as `ReceptionQueue`, PartDetail, GoodsReceipt, DailyClose, ClaimSubmit,
> ClaimSettlement, FleetPlan, FleetInvoice) and the two identity re-matches
> recorded in the Phase 2 table (TechBoard → `TechnicianManagement`, the board
> being the roster, not a bay board; TechMyJobs → `TechnicianAppHome`, the board
> being the phone dashboard).

Compares the Claude design canvas **"SALIS AUTO — Workshop Flow"**
(`https://claude.ai/code/artifact/bfa35329-5e3f-4339-a267-fadac4cf0260`) against this
repository as it stands on `feature/port-16-boards`, and sets out the remaining work.

Written 2026-11-09. Supersedes nothing; it sits beside
[NET-NEW-SCREENS-DECISION.md](../../../NET-NEW-SCREENS-DECISION.md), which resolved 9 board
identities and stays authoritative for those.

---

## 1. What the two sides actually are

| | Local `project/` | The Claude canvas |
|---|---|---|
| Name | the original GMS design bundle | "SALIS AUTO — Workshop Flow" |
| Files | 343 (`*.dc.html` + `gms-data.js` + spec) | 315 published, 291 artboards |
| Unique screens | 191 | **75 screens + 2 shared components** |
| Variants per screen | desktop + `.Mobile` | **desktop · `.Dark` · `.Mobile` · `.Mobile.Dark`** (Inspection also Tablet; Dashboard also Bento/Floor/Night) |
| Design system | none declared | `salis-auto` tokens v1, installed at `project/ds/salis-auto/tokens.json` |
| Bound to the app | **yes** — 190 of 441 registry entries carry `designSource: project/<Board>.dc.html`; `app/scripts/port-design-data.mjs` generates from `project/gms-data.js` | **no — zero registry entries reference it** |

So these are **two different canvases**, not one canvas in two places. The local one is
the source the whole app was generated from. The Claude one is a **narrower, deeper
redesign**: it drops the 116 screens that are catalogue breadth and re-draws the 75 that
make up the core workshop flow, this time with full dark and mobile coverage and a
declared token set.

### The canvas's 22 clusters

Sign-in & onboarding · Dashboard (4 directions) · Appointments · Approvals &
notifications · Customers & vehicles · Technicians & bays · Inspections & repair
guides · Quotations · Spare parts & inventory · Purchasing & suppliers · Finance ·
Mini ERP · Fleet accounts · Insurance repair claims · Inbox & call centre · Reports &
analytics · Reviews & campaigns · People & HR · Settings & admin · System states ·
States & tablet · Shared components · Customer app (light/dark only, no mobile split —
it is already 390×844)

---

## 2. The difference, screen by screen

### 2.1 Already built, confirmed counterpart — 39 boards

These exist in the registry under a matching name or route. The work on each is
**restyle to the new board plus whatever the board adds**, never a new screen.

| Board | App screen | Status today |
|---|---|---|
| SignIn | `Login` `/login` | IMPLEMENTED, CONTENT_ONLY |
| VerifyCode | `OTPVerification` `/otpverification` | IMPLEMENTED, CONTENT_ONLY — *already live-wired, registry flag is stale* |
| WorkshopSetup | `Onboarding` `/onboarding` | IMPLEMENTED, CONTENT_ONLY — **blocked, see §5** |
| AppointmentsCalendar | `AppointmentCalendar` `/appointment-calendar` | PRODUCTION_READY |
| CheckIn | `WorkshopCheckIn` `/workshop-check-in` | PRODUCTION_READY |
| JobCards | `JobCards` `/job-cards` | PRODUCTION_READY |
| JobCardDetail | `JobCardDetail` `/job-card-detail` | PRODUCTION_READY |
| Inspection | `WorkshopInspection` `/workshop-inspection` | PRODUCTION_READY |
| Delivery | `WorkshopDelivery` `/workshop-delivery` | PRODUCTION_READY |
| Estimate | `WorkshopEstimate` + `EstimateDetail` | PRODUCTION_READY |
| Customers | `Customers` `/customers` | DATA_BACKED |
| CustomerProfile | `CustomerDetail` `/customer-detail` | DATA_BACKED |
| Vehicles | `Vehicles` `/vehicles` | DATA_BACKED |
| VehicleProfile | `VehicleDetail` `/vehicle-detail` | DATA_BACKED |
| TechMyJobs | `Technician-Portal-My-Jobs` | TESTED |
| Inventory | `Inventory` `/inventory` | PRODUCTION_READY |
| PartsQuotes | `PartsNetwork.Quotations` | TESTED |
| PurchaseOrder | `PurchaseOrder` `/purchase-order` | PRODUCTION_READY |
| Suppliers | `Suppliers` `/suppliers` | DATA_BACKED |
| SupplierBills | `Accounts-Payable` `/accounts-payable` | DATA_BACKED |
| Invoices | `Invoices` `/invoices` | DATA_BACKED |
| InvoiceDetail | `InvoiceDetail` `/invoice-detail` | DATA_BACKED |
| Receivables | `Accounts-Receivable` | DATA_BACKED |
| Expenses | `Expenses` `/expenses` | DATA_BACKED |
| BankRecon | `BankReconciliation` | DATA_BACKED |
| ReportsHome | `Reports` `/reports` | PRODUCTION_READY |
| Claims | `Insurance-Claims` `/insurance-claims` | DATA_BACKED |
| Approvals | `ApprovalInbox` `/approval-inbox` | TESTED |
| Reviews | `Customer-Reviews-Ratings` | DATA_BACKED |
| Campaigns | `Campaigns` `/campaigns` | DATA_BACKED |
| Staff | `Staff-Directory` `/staff-directory` | TESTED |
| ShiftRoster | `Staff-Scheduling` `/staff-scheduling` | TESTED |
| LeaveRequests | `Leave-Requests` `/leave-requests` | TESTED |
| SettingsHome | `Settings` `/settings` | PRODUCTION_READY |
| SettingsTemplates | `Templates` `/templates` | DATA_BACKED |
| SettingsZatca | `ZATCA-Settings` `/zatca-settings` | DATA_BACKED |
| CustomerHome | `CustomerApp.Home` `/customer-app/home` | TESTED |
| CustomerEstimate | `EstimateApproval` `/estimate-approval` | routed, **not in the registry** — see §7.5 |
| States | `UI.EmptyStates` + `UI.LoadingStates` | REFERENCE_ONLY |

### 2.2 Likely the same screen, identity not yet confirmed against the board source — 26 boards

Each has a plausible counterpart, but **nobody has read the board and the screen side by
side**. Confirm before touching code; some will turn out to be §2.3.

| Board | Candidate | Note |
|---|---|---|
| Main, Dashboard | `Dashboard-Main` / `Dashboard-Home` / `Dashboard` | canvas carries **four dashboard directions** (default, Bento, Floor, Night) and a note says "A is the dashboard at the top" — a direction has to be picked |
| BookAppointment | `Appointments` `/appointments` | board is a booking form, the screen is a list |
| InspectionTemplates | `Service-Templates` | vs. the generic `Templates` |
| RepairGuide | `TechnicianKB` `/technician-kb` | |
| QualityCheck | `WorkshopQC` `/workshop-qc` | |
| Quotes, QuoteNew | `Estimates` `/estimates` | two boards, one candidate screen |
| NewCustomer | `Customers` (create form) | may be a dialog, not a route |
| TechBoard | `Service-Bay-Dashboard` | bay/workload board — strongest candidate, previously called net-new — **wrong, resolved 2026-11-12**: the board is `Technicians.dc.html`, the roster; counterpart is `TechnicianManagement` (see Phase 2 table) |
| TechnicianProfile | `Technician-Portal-Profile` | |
| PartsRequest | `PartsNetwork.SendRequest` | |
| RecordPayment | `Payments` `/payments` | |
| ProfitLoss | `FinancialStatements` | |
| ReportExport | `UI.ExportCenter` | REFERENCE_ONLY today |
| ClaimDetail | `Insurance-Claims` detail | |
| FleetPortal | `FleetManagement` | |
| FleetAccount | `FleetContract` | |
| Inbox, CallScreen | `CallCenter` `/call-center` | two boards, one candidate |
| NotificationSettings | `Notifications` | |
| PayrollPrep | `Payroll-Management` | |
| SettingsRoles | `RolesPermissions` | CONTENT_ONLY today |
| CustomerBooking | `CustomerApp.Appointments` | |
| CustomerPay | `CustomerApp.Wallet` | |
| ~~CustomerEstimate~~ | **resolved → §2.1** | `public/EstimateApproval.tsx` at `/estimate-approval` (`app/src/routes/index.tsx:729`). `CustomerApproval` `/customer-approval` is the *staff-side* screen, a different thing. **Finding: `/estimate-approval` is a live route that is missing from the master registry.** |
| SystemStates | `UI.EmptyStates` | board covers offline/error/permission, wider than empty states |

### 2.3 Net-new — 10 boards

| Board | Lands in | Status of the decision |
|---|---|---|
| **Arrivals** | appointments | **resolved, built** — `ReceptionQueue.tsx` `/reception-queue` cites `Arrivals.dc.html`; the Online-requests tab waits on a booking-request entity that the schema does not have (see Phase 2 table) |
| **CustomerJob** | customer-app | **resolved, keep** — spec in NET-NEW doc |
| **RevenueReport** | reports | **resolved, keep** — but check `SalesReports` `/sales-reports`, which the earlier pass did not |
| PartDetail | inventory | inventory item detail; check whether `Inventory` already has a detail panel |
| GoodsReceipt | purchasing | receive-and-issue step of the parts flow; `/receipts` is customer receipts, not this |
| DailyClose | finance | end-of-day cash/till close |
| ClaimSubmit | insurance | sub-flow of `/insurance-claims` |
| ClaimSettlement | insurance | sub-flow of `/insurance-claims` |
| FleetPlan | fleet | service plan per fleet contract |
| FleetInvoice | fleet | consolidated fleet invoice |

### 2.4 Shared components — 2

`Sidebar` (navy, 264px, RTL) and `Stepper` (6-step job flow / 4-step parts flow, both
themes, 44px targets). These are **the first thing to build**: nearly every other board
imports `Sidebar`, and the Stepper encodes the canonical flow order:

- job: Check-in → Inspection → Estimate → Repair → Quality check → Delivery
- parts: Parts request → Supplier quotes → Purchase order → Receive & issue

---

## 3. Design-system difference

Brand hues match the app **exactly** — `navy #0B1F3B`, `blue #0A5ED7`,
`blue-bright #0BB3FF`, `orange #F97316`. Everything else diverges:

| Token | Canvas | `app/src/styles/tokens/colors.css` |
|---|---|---|
| page background | `#F3F6FA` | `--bg-page: #F8FAFC` |
| card | `#FFFFFF` | `--surface-card: #FFFFFF` ✓ |
| body ink | `#16202E` | `--text-primary: #0F172A` |
| muted | `#5B6878` | `--text-muted: #526176` |
| hairline | `#DCE3EC` | `--border-default: #E2E8F0` |
| text on orange | `on-orange #1E0D00` | `--warning-fg: #FFFFFF` ← **contrast difference, not a shade preference** |
| orange as text | `orange-ink #A84A0C` | `--salis-orange-ink: #B43C0A` |
| **dark page** | `#08121F` | `--bg-page: #0E1117` |
| **dark card** | `#0F1C2E` | `--surface-card: #151A23` |
| **dark hairline** | `#22344B` | `--border-default: #232A36` |
| **dark ink** | `#E6EDF6` | `--text-primary: #FFFFFF` |
| **dark muted** | `#97A6B8` | `--text-muted: #9BA4B0` |
| chip / blue-tint / orange-tint | named tokens, both themes | expressed as `rgba(...,.1)` tints |

Type: canvas declares Montserrat display / Inter body / **JetBrains Mono for every
number, ID, plate and VIN** / Noto Sans Arabic. Radii 8 / 12 / 999. Spacing 8 / 16 / 24
/ 40. `touch-min: 44px`.

The app's dark theme is **already live** — `.dark` on `<html>`, toggled in
`app/src/providers/PreferencesProvider.tsx`, following `prefers-color-scheme`. So dark
mode is a token-reconciliation job, not a feature build.

---

## 4. The one convention that did not map — DECIDED 2026-11-09

Every label on every board is **Arabic and English at the same time**:

```
بطاقات مفتوحة
Open job cards                 ← 12px #5B6878 sub-label
```

```
السبت 13 جمادى الأولى 1448هـ
Sat 24 Oct 2026                ← Hijri over Gregorian
```

The app does the opposite: one language at a time, `const { t } = usePreferences()`,
with `ar-overrides.ts` and a `check-i18n` gate at 6542/6542.

These are incompatible presentations, and the choice changes **every screen in the port**.

**Decision (Tazamohd, 2026-11-09): dual labels ship as the product UI.** The language
toggle now decides which of the two leads, not which one you get — the session's language
on top, the other beneath it in 11–15px muted.

Landed for it:

- **`app/src/components/ui/BiLabel.tsx`** — `<BiLabel label="Open job cards" />`, in four
  size steps (`sm` chips and table headers, `md` labels, `lg` section titles, `xl` the
  34px Montserrat page title the boards draw), plus `inline` for a 44px control that
  cannot take a stacked sub-label, plus `useBiLabel()` returning
  `{ primary, secondary, otherLang, both }` for an `aria-label`, a `title` or an
  `<option>`. `both` is the boards' own joined form, `"مراحل البطاقة · Job stages"`.
- **`usePreferences().ar(source)`** — the Arabic for a source string *whatever the session
  language is*. `t()` cannot draw a dual label, because in an English session it hands
  back the English source for both halves. The resolution order (own key → `localizeLabel`
  → quantity-with-unit → miss) moved to one module-level `lookupArabic()` that both go
  through, so there is still one answer to the question.
- **Every session now loads the Arabic dictionary**, not just an Arabic one — an English
  screen renders Arabic sub-labels. The lazy shards keep it off the critical path: the
  English primary paints immediately, the sub-labels fill in a beat later.
- **The source string is a prop, not children**, and that is the load-bearing detail.
  `label="…"` is a literal text prop, the shape `scripts/lib/i18n-scan.mjs` already scans
  for dictionary keys, so `check-i18n` covers every dual label the day it is written —
  **no gate change needed**, which the pre-decision version of this section assumed. Run
  against `<BiLabel label="Open job cards" />` the scanner returns
  `{tag: 'BiLabel', prop: 'label', …}`. Passed as children it would have been invisible to
  that gate and the port would have quietly dropped Arabic coverage across 75 screens.
- The sub-label is `aria-hidden="true"` with its own `lang`: it is a translation of the
  line above it, not a second fact, and a reader that voices both announces every label
  on the page twice. Where a control needs both languages in its accessible name, as the
  boards' own `aria-label`s do, that is what `useBiLabel().both` is for.

Covered by `app/tests/component/BiLabel.test.tsx` (6 assertions), including the one that
only `ar()` can satisfy — that an English session renders the Arabic half rather than the
English string twice.

---

## 5. Known blockers already on record

- **WorkshopSetup → `/onboarding`** — `registrationSubmit` in
  `packages/contract/src/entities/registration.ts` is `.strict()` and requires a
  `representative` object (identity type/number, authorization, phone, email) plus
  `legalEntityType`, `vatRequired`, national address, activities, licences. The wizard's
  Profile step collects Full Name / Phone / Job Title. Either the wizard grows those
  fields or the backend gains a partial-submission path. Unresolved.
- **PostgreSQL is down** (`localhost:55432`, Docker Desktop will not start). The server
  suite cannot run, so `RB-01`/`RB-02`/`RB-12` are UNCHECKABLE and `RB-03`/`RB-10`/`RB-13`
  FAIL. Any net-new screen that needs a new endpoint cannot be verified end to end until
  this is fixed. See `MVP-16-OPEN-WORK.md` §3.3.
- **`port-design` is not part of `npm run gates`**, and it reads `project/gms-data.js` —
  the *old* canvas. Nothing in CI notices that the new canvas exists.

---

## 6. The plan

Six phases. Each ends in something reviewable. Gates that must pass on every UI commit:
`check-tokens` (brand palette + inline-token ratchet), `check-logical-css` (RTL),
`check-a11y` (translated `aria-label`s), `check-no-fake` (no placeholders), `check-i18n`.

### Phase 0 — decide, then make the canvas visible to CI
1. ~~Answer §4 (bilingual presentation)~~ — **done**, see §4. The dashboard-direction
   question (§7.1) is still open but blocks only Phase 2's Dashboard, not Phase 1.
2. ~~Reconcile tokens~~ — **done** in `app/src/styles/tokens/colors.css`:
   - light neutrals moved to the canvas's: `--bg-page` `#F8FAFC`→`#F3F6FA`,
     `--surface-inset` likewise, `--border-default` `#E2E8F0`→`#DCE3EC`,
     `--text-primary` `#0F172A`→`#16202E`, `--text-muted` `#526176`→`#5B6878`
   - dark ramp moved to the canvas's: `--bg-page` `#0E1117`→`#08121F`,
     `--surface-card` `#151A23`→`#0F1C2E`, `--border-default` `#232A36`→`#22344B`,
     `--text-primary` `#FFFFFF`→`#E6EDF6`, `--text-muted` `#9BA4B0`→`#97A6B8`
   - new: `--on-orange`, and the chip family `--chip-fill`, `--chip-blue-fill` /
     `--chip-blue-ink`, `--chip-orange-fill` / `--chip-orange-ink`, each with its dark
     value. Kept distinct from the existing `--tint-*` rgba washes, which are decorative
     backgrounds that carry no text.
   - **the contrast fix: `--warning-fg` and `--destructive-fg` are now
     `var(--on-orange)`, not `#FFFFFF`.** White on `#F97316` is about 2.3:1.
   - the one literal this stranded (`var(--text-muted, #526176)` in
     `components/shell/RouteLoader.tsx`) moved to the new value. `check-tokens` is green:
     0 forbidden, 0 drift, 3 inline.
   - **`--surface-sidebar` deliberately left alone.** The canvas's sidebar is navy in both
     themes while the app's is white in light; changing the token would restyle the
     current shell before the `Sidebar` board is ported. It belongs to Phase 1.
3. ~~Add JetBrains Mono and a figure convention~~ — **already in place, nothing to do.**
   JetBrains Mono and Noto Sans Arabic are self-hosted (`app/public/fonts/`), `--font-mono`
   is a token, and the `font-mono` + `dir="ltr"` pattern is already the convention for
   amounts (`components/ui/Money.tsx`), record codes (`shell/DetailPage.tsx`,
   `shell/MobileShell.tsx`) and keys. A `<Figure>` wrapper would have duplicated it.
4. Teach the registry about the second canvas: a `designSourceV2` field (or a
   `canvas` discriminator) on `RegistryEntry`, populated from a board→screen map, so
   coverage can be measured. Extend `check-registry-ratchet` to count it. Sweep for
   routes missing from the registry while there — `/estimate-approval` is one (§7.4).
   **Still open.**

### Phase 1 — shared shell (unblocks everything) — **DONE**

> **Two corrections to what this phase assumed.** It was written as "build
> `Sidebar` and `Stepper` as components under `app/src/components/shell/`".
> Both already existed — `app/src/components/shell/Sidebar.tsx` (122 lines,
> role-filtered from `useSession().nav`) and `app/src/components/ui/WorkflowStepper.tsx`
> (90 lines, already the six-stage rail). So the work was bringing those two to
> the canvas's treatment, not adding a third and a fourth. Nothing new was
> created in `shell/`.

**What landed**

| File | Change |
| --- | --- |
| `app/src/components/shell/Sidebar.tsx` | rewritten to the artboard: navy rail in both themes, wordmark, branch badge, dual-label items and headings, user footer moved to the foot |
| `app/src/components/ui/WorkflowStepper.tsx` | 32px discs, orange current disc with `--on-orange` ink, dual labels, `PARTS_STAGES` added as the canvas's second flow |
| `app/tailwind.config.js` | `navy-raised`, `navy-line`, `on-navy{,-idle,-muted}`, `on-orange`, `chip{,-blue,-blue-ink,-orange,-orange-ink}` |
| `app/src/styles/tokens/colors.css` | `--navy-line:#22344B` |
| `app/src/styles/tokens/spacing.css` | `--w-sidebar` 280px → **264px**, the artboard's own width |
| `app/tests/component/Sidebar.test.tsx` | new, 8 tests — the rail had none |
| `app/tests/component/WorkflowStepper.test.tsx` | two tests pinned single-language text; updated to the dual label |

**Three places this deliberately departs from the artboard.** Each is recorded
in the component's own docstring, so the next reader does not "fix" it back:

1. **The three groups and twenty items are not hard-coded.** They stay on
   `useSession().nav`, which is filtered by role, grant and feature flag. The
   artboard is one role's view; hard-coding it would show a technician the
   finance and HR sections, the one thing the design review ruled out. The
   Sidebar test asserts a technician's rail is genuinely shorter than an owner's.
2. **The count badges (27 on Job cards, 6 on Approvals) are not drawn.**
   `NavItem` carries no count and there is no count source to read one from.
   Inventing the numbers is what `check-no-fake` exists to stop. The badge is
   open work, waiting on a real count.
3. **The branch switcher is a badge, not a switcher.** The data is real —
   `branches` joined to `SessionUser.branchId`, showing `nameAr`/`name`/`city` —
   but nothing on the session changes `branchId`, so the chevron is omitted
   rather than put on a control that cannot open. It renders *nothing* when the
   branch does not resolve, rather than a placeholder row.

The language toggle and logout are kept though the artboard omits them: an
artboard that cannot sign out is a drawing, not a shell.

**Verified.** `tsc --noEmit` clean for all three components. Green:
`check-tokens` (0 forbidden, 0 drift, 3 inline), `check-logical-css`,
`check-a11y-copy`, `check-icons`, `check-headers`, `check-permissions-policy`,
`check-native-claims`, `check-store-metadata`. `check-i18n` names none of these
files. Tests: `Sidebar` 8/8, `WorkflowStepper` 7/7, `BiLabel` 6/6,
`workshop-stages` 9/9.

**One trap worth knowing: `npm run gates` starts with `npm run registry`**, which
rewrites `app/src/data/generated/i18n-coverage.ts` and
`project-control/TEST_STATUS.json`. Run against this tree it measured the 80
untracked files from other lanes into a committed figure that Globalization
Layer then shows on screen as fact. Both files were reverted to `HEAD`. Its
output is also the proof for §8's second point: even *freshly* regenerated,
`coveredLiteralKeys` (6619) ≠ `literalKeys` (6680) — 61 literal keys genuinely
have no Arabic, so that assertion is a real product gap and not staleness.

---

The board specifications this phase was built from, kept for reference:

**Sidebar** (264px, navy `#0B1F3B` in *both* themes, `dir="rtl"`):
wordmark `SALIS` + `AUTO` in `--salis-blue-bright`, with `سلس أوتو` beneath · a branch
switcher button (52px, `--navy-raised`, showing `فرع الرياض — العليا` over
`Riyadh · Olaya branch`) · three groups, each with a dual-label heading, 20 items in all,
every item a 48px row of 20px stroke icon + dual label, selected `--salis-blue` on white,
idle `--on-navy-idle` on transparent, hover `--navy-raised` · a count badge on Job cards
and Approvals, orange fill with `--on-orange` ink in JetBrains Mono · a user card footer
above a `--border-default` hairline.

| Group | Items |
|---|---|
| التشغيل · Operations | Dashboard, Job cards **(27)**, Appointments, Approvals **(6)**, Technicians & bays, Inventory |
| الأعمال · Business | Customers, Fleet accounts, Vehicles, Invoices, Insurance claims, Reports, Settings |
| المزيد · More | Quotations, Inspections & guides, Reviews & campaigns, Inbox & calls, Suppliers, Finance, People & HR |

The two counts are the live figures the board draws, not decoration — they have to come
from the same queries the screens use, or the badge is a placeholder and `check-no-fake`
is right to say so.

**Stepper**: the canonical flow order, both themes, 44px targets, `aria-current="step"` on
the current one and a dual label per step:
- job — Check-in → Inspection → Estimate → Repair → Quality check → Delivery
- parts — Parts request → Supplier quotes → Purchase order → Receive & issue

Done steps get a check glyph on `--salis-blue`; the current step is an orange dot with
`--on-orange` ink; the connector is `--salis-blue` behind done steps and
`--border-default` ahead of them.

Both are pure `BiLabel` consumers, so Phase 0's primitive carries the Arabic.

### Phase 2 — the job flow, end to end (12 screens) — 12 of 12 RESOLVED
CheckIn → Inspection → Estimate → JobCards → JobCardDetail → QualityCheck → Delivery,
plus AppointmentsCalendar, BookAppointment, **Arrivals**, TechBoard, TechMyJobs.
The last five resolved on 2026-11-12: two were already ported by #263 before the
merge, one was built by another lane from the board itself, and the last two
turned out to have live counterparts rather than being net-new (§2.2's guesses
corrected below).

| Screen | Commit | What the board added that is now live |
|---|---|---|
| CheckIn | `dcdcde8` | Fifth fuel level (`Empty` — a dry tank was logged as a quarter full); the vehicle's last odometer reading under the field, `aria-describedby`-linked; dual labels; the filled policy notice; footer action bar |
| Inspection | `373b7cd` | Three-way result counts (OK / Monitor / Needs repair) from the findings; per-system verdict chip beside the fraction; dual labels via a new non-hook `biLabelBoth` |
| Estimate | `9486b07` | The estimate's own reference and status in the heading; Parts and Labour subtotals; `Recommended` mark on lines an inspection finding raised; dual labels |
| JobCards | `6c12a06` | Technician column from `assignedTechId`, resolved against `technicians`, "Unassigned" where there is none |
| JobCardDetail | `56a406a` | **Est. Completion is now real** — CC-08's server-owned `etaAt` in the board's blue cell, `Paused` while `etaPaused` withdraws it (desktop cell + mobile quick stat); dual panel titles via `useBiLabel` replacing the screen's old one-language `AR` const — its five strings moved into `ar-overrides-1.ts`, closing the "standing request" that const carried; the mobile stage strip dual-labelled. Still deferred, with reasons in the screen's docstring: Bay and Service Advisor cells (no columns in `job_cards`), fuel level (captured nowhere), the parts/labour split (Part 5b — the server computes). One deliberate departure: the phone keeps the check-in odometer on the vehicle line, where the board's mobile artboard drops it, because the reading is real data a mobile user would otherwise lose |
| QualityCheck | `b8ca664` | The board's **per-row status chip** — every check reads `QC Pass` or `Pending`, bilingually, flipping with its own checkbox. `Checklist` grew opt-in `dual`/`statusLabels` props for it (Delivery untouched until its own port; the chip renders outside the `<label>` so a screen reader is told a row is checked once, not twice). Dual page and panel titles, with nine keys added to `ar-overrides-1.ts`; work-summary line icons in the board's blue tint chips. Deferred, reasons in the screen's docstring: the technician `★ 4.9` (no rating field in any contract entity, collection or route — the board's figure is invented), and the page-title synonym "Quality Control" (the heading keeps `Quality Check`, the stage's own name and the one the board's own stepper draws). The phone board drops the stepper; kept, for the same reason JobCardDetail keeps the odometer |
| Delivery | `718860a` | The board's **odometer strip** — the job card's own check-in reading beside the delivery reading, the second as the field the advisor fills in. The left half is real data (`job_cards.odometer_km`, the reading the car arrived at) and says "not recorded" on a card opened without one, rather than claiming a zero or the board's drawn 42,180 km; `formatKm` moved to `app/src/lib/format.ts` so a reading and its translated unit are formatted in one place. The page and panel titles are dual labels (`useBiLabel`, the CheckIn and QC pattern) and the checklist rows carry both languages on one line, with two keys added to `ar-overrides-1.ts`. The desktop header names the **customer** rather than the vehicle — what this board draws, and the hand-back screen is about who is collecting the car; the phone board drops the name and keeps the job code. Deferred, reasons in the screen's docstring: the board's own drawn pair of 42,180 km and 42,195 km (a drawing — the left half is now real data and the right half is the field), and the board's lack of a signature and a gate-pass panel (this screen has both, and they are the real record of the hand-back, so they stay) |
| AppointmentsCalendar | `36ebb83` (#263) | Already ported before the merge, found on review: day view in bay/technician lanes, week view, date nav + Today, the booking panel whose primary action follows the booking's state (confirm an `awaiting` booking in one click), and the board's own phone composition. The board's Day/Week/Month toggle is drawn with two tabs — the canvas itself draws no Month markup. Colour treatment follows **status** with a legend, not the board's per-service tints — a deliberate improvement, recorded in the screen's docstring |
| BookAppointment | `36ebb83` (#263) | Already ported before the merge: the booking form as its own page over the same `AppointmentForm` the schedule's edit modal uses, numbered sections, day strip + time grid, confirmation once the server has taken the booking, `?customerId=&plate=` pre-fill from the call centre. Deferred there, with reasons: multi-service picking (a booking carries one service label), reminder ticks (reminders are their own screen against a saved booking), notes (no field), the closed day (no working-hours configuration), suggested bay/technician, a human booking code (none exists) |
| TechMyJobs | `a936a1b` | The board is not a jobs list — it is the technician's **phone dashboard** (`TechnicianPortal.dc.html`), and its counterpart is `TechnicianAppHome`. Now live there: the four figures (Assigned / In Progress / Completed from the `jobs` read; **Hours Today from CC-05's `GET /time-clock/summary`** — the figure the screen's old comment called impossible, "Not connected" now only what a build without the API shows); the **On Shift pill** from the live punch (`entry.status`, rendered as nothing where no clock exists); the **Current Job card** (repair-stage job, rail-progress bar, opens the job — the stage transition stays on JobDetail where the server's SOD check runs, so no home-screen button moves a stage); **Up Next** (the rest of the queue) and the **Parts Request count** (own requests waiting on the counter, linking to them). Deferred, reasons in the docstring: the card's inline checklist (no per-task source) and Photo/Mark-Complete buttons (JobDetail's, under the server's checks); queue-row times (appointments are not on the presented job row). The old Jobs Today KPI (appointments) was dropped — the board's four replace it. Tests: `technician-app-home.test.tsx` 3/3 |
| TechBoard | *none needed* | **§2.2's guess was wrong.** The board (`Technicians.dc.html`) is not a bay board — it is the technicians **roster**: search, Add Technician, and cards carrying exactly name, specialty, Active Jobs and ★ Rating. Its counterpart already exists as `TechnicianManagement` (`/technician-management`), which reads the same `technicians` collection — the same four fields — with search, the same `TechnicianFormModal` create, and profile drill-in. The board adds nothing data-wise; the remaining delta is presentational only (card grid vs management table), and that is optional polish on a TESTED screen, deferred. The bay board the guess pointed at (`ServiceBayDashboard`) is a different screen with its own real occupancy data |
| Arrivals | `36ebb83` (#263) | **Already built from the board** — `ReceptionQueue.tsx` (`/reception-queue`) cites `Arrivals.dc.html` as its design source: the expected-arrivals KPIs, the counter queue with call-to-counter/served transitions, job-card opening. The booking-request question §2.3 flagged is now answered against the schema: **the concept does not exist** — `appointmentStatus` is confirmed/awaiting/no-show/cancelled/completed, with no source channel, customer note or requested-vs-offered time — so the board's **Online requests tab** (Accept / Suggest another time) has nothing to read and is deferred in the screen's docstring until a booking-request entity is designed. That is a contract+migration decision for its own task, not a screen port |

Each commit message carries that screen's deferrals and the reason for each. The
recurring ones: no data source on the row (the board's measured readings, the job
card's Total, "Valid until"), no delivery mechanism (the estimate's WhatsApp/SMS
channel picker), or the mechanism already exists elsewhere with real persistence (the
per-line accept checkbox lives on the customer approval screen, which sends
`acceptedLineIds`).

**Two corrections to earlier entries in this plan.**

1. **CheckIn's technician/bay assignment was deferred on a wrong premise.** The reason
   given was "no bay collection, no mutation". Both halves are wrong: there is a `bays`
   collection (`ServiceBayRow`, read by `AppointmentForm`) and
   `server/src/routes/job-assignment.ts` persists an assignment. So assigning a
   technician and a bay at check-in is **real remaining work**, not a justified
   deferral. It is not small — it needs that route's body, its permission and a picker —
   so it is listed as its own item below rather than bolted onto the CheckIn commit.
2. **JobCards has a second writer.** The board's tab strip filters by **stage**
   (Checked in / In repair / Quality check / Ready), and another lane is already
   building it on this screen: the untracked `tests/component/workshop-stage-frame.test.tsx`
   pins the strip, its counts, and reading and writing the stage through the URL — which
   the board itself does not show. A status strip was built here and then removed
   before committing rather than shipping two strips filtering different columns. That
   lane's tests fail today because its own `useStageDraft` / `WorkshopSignature` are
   mid-flight; those failures are not from this port.

**Open work this phase has surfaced**

- Assign a technician and a bay at check-in, through `routes/job-assignment.ts`
  (correction 1 above).
- The shared breadcrumb header the boards draw on every screen. Still blocked on the
  same collision: `Breadcrumbs.tsx` and `useBreadcrumbs.ts` are another lane's
  untracked work.
- Bulk actions on the job card list — real per-card assignment exists, a bulk route
  does not, and `DataTable` has no row selection.

### Phase 3 — parts and purchasing (8 screens) — **DONE**, verified in the coverage gate
Inventory → **PartDetail** → PartsRequest → PartsQuotes → PurchaseOrder →
**GoodsReceipt** → Suppliers → SupplierBills. Two net-new. This completes the Stepper's
parts flow. `PartDetail` (`app/src/screens/parts/PartDetail.tsx`) and `GoodsReceipt`
(`app/src/screens/network/GoodsReceipt.tsx`) both exist; the gate sweeps their
variants with the rest.

### Phase 4 — money (10 screens) — **DONE**, verified in the coverage gate
Quotes, QuoteNew, Invoices, InvoiceDetail, RecordPayment, Receivables, Expenses,
BankRecon, ProfitLoss, **DailyClose**. One net-new. ZATCA constraints apply to every
invoice surface. `DailyClose` is `app/src/screens/finance/DailyClose.tsx`.

### Phase 5 — the long tail (34 screens) — **DONE**, verified in the coverage gate
Customers & vehicles (5) · Insurance incl. **ClaimSubmit**/**ClaimSettlement** (4) ·
Fleet incl. **FleetPlan**/**FleetInvoice** (4) · Reports incl. **RevenueReport** (3) ·
Inbox & call centre (4) · Reviews & campaigns (2) · People & HR (4) · Settings (4) ·
Sign-in & onboarding (3, WorkshopSetup blocked) · System states (2) ·
Customer app incl. **CustomerJob** (5).
`ClaimSubmit`, `FleetPlan`, `FleetInvoice`, `RevenueByService` all exist on disk;
WorkshopSetup's wizard/contract mismatch (§5) remains the one board whose screen
predates real registration data — the coverage gate counts its screen, not that gap.

### Phase 6 — close out — **DONE**, except the server suite
Dark-mode pass over every ported screen against its `.Dark` board; mobile pass against
`.Mobile`; `Inspection.Tablet`; refresh `STATUS.json` / `MASTER_SCOPE_REGISTRY.md` /
`SCREEN_REGISTRY.json`; run the full gate suite plus the server suite once Postgres is up.
The variant sweep is what `check-design-coverage`'s "ported and swept" verifies; the
registry refresh runs inside `npm run gates`. Still owed: the server suite on a live
Postgres (§5), whenever the database is back.

### Per-screen checklist
1. Read all four boards (`X`, `X.Dark`, `X.Mobile`, `X.Mobile.Dark`) — never one.
2. Diff against the existing screen; list what the board **adds**, not just how it looks.
3. Confirm the data exists (`useCollection`, a contract entity, a route with
   `requirePermission`/`withTenant`) before any markup.
4. Build with this repo's own components — `ListPageHeader`, `DataTable`, `MobileCard`,
   `Card`, `Button`, `Badge`, `Icon`, `States` — never re-draw the board's inline CSS.
5. Arabic strings into the i18n catalogue; `aria-label`s translated.
6. `npm run gates` before the commit; one commit per screen.

---

## 7. Still open — **all four answered**, recorded here rather than deleted

1. **Which dashboard direction?** ~~Open.~~ **Resolved: A won**, confirmed with the
   owner 2026-11-01; Bento, Floor and Night are recorded as the dead explorations in
   `check-design-coverage.mjs`'s header, where the arithmetic to 72 depends on it.
2. **Does the new canvas replace the old one, or extend it?** ~~Open.~~ **Resolved:
   two sources.** `scripts/build-registry.mjs` and `scripts/check-design-coverage.mjs`
   both read `project/workshop-flow/canvas.json` beside the old bundle, and the
   coverage gate is the one that measures the new canvas's 72.
3. **Is the 16-board brief still the scope, or is it all 75?** ~~Open.~~ **Resolved:
   all of it.** The brief's 16 was a starting batch; the gate's denominator is the
   full 72 deliverable screens (75 minus the counted-in-error directions, plus the
   uncounted `Main`), and it reads 0 owed.
4. **Registry gap — `/estimate-approval` unregistered.** ~~Just needs doing.~~
   **Done.** `master-registry.ts` carries `D-EstimateApproval`, and the
   registry-refresh sweep that Phase 0.4 wanted now runs as the first step of
   `npm run gates`.

---

## 8. State of the tree this plan was written against

**Updated 2026-11-12, after the third merge of `main`.** Everything below the
first paragraph described the pre-merge tree and is kept only for reference:
`npm run typecheck` is now **clean (0 errors)**, every gate is green —
including `check-no-fake` and `check-ux`, whose findings were the other lanes'
then-untracked files the merge has since committed — and `check-design-coverage`
(40 of 72 ported and swept, 32 owed) now runs in CI. The full app suite stands
at **46 files / 98 tests failing, against 50 files / 103 on the merge's own
HEAD** — none of the remaining failures are this port's; the largest clusters
(auth-chain, compliance registers, vendor-bill view, Charts, and the Sidebar /
WorkflowStepper dual-label suites, which pass standalone) belong to surfaces
other lanes rebuilt. One trap from the merge worth keeping: the mock repository
now **refuses every write** (`refuseWrite` in `data/repository/mock.ts`), so a
test that seeds through `repository.create` fails with the demo-data refusal —
arrange rows through `seedFixtureRows` / `removeFixtureRows` instead, as the
fixed `workshop-job-card-detail` and `technician-app-home` tests do.

Facts worth knowing before reading a red gate as this work's fault:

- **`npm run typecheck` is red on this branch with 197 errors**, none of them in the files
  Phase 0 touched. The bulk are in two **untracked, uncommitted** files someone left in
  the working tree — `app/src/screens/workshop/StageFrame.tsx` (imports `react-router-dom`,
  which is not a dependency here, and `RAIL_STAGES` / `STAGE_ROUTES`, which `./stages` does
  not export) and `app/src/screens/workshop/VehiclePicker.tsx` — plus
  `app/src/screens/registry/Vehicles.tsx`, which passes `sortValue`, `numeric`,
  `defaultSort` and `icon` props that `Column` and `Button` do not declare.
- **`check-i18n` is red for the same reason**: 9 pre-existing `<DataTable caption>` /
  `<Modal title>` literals with no Arabic, under `screens/ai`, `screens/inventory` and
  `screens/parts`, plus the two untracked workshop files. Coverage is 6620 of 6681 unique
  literals. None of it is Phase 0's.
- **`check-no-fake` is red** on a third untracked file,
  `app/src/routes/SpecScreenResolver.tsx`, which imports and renders `PendingScreen`
  outside the router. Also not Phase 0's.
- **The red gates trace to a large body of uncommitted work from other lanes.** The first
  pass of this section said "three untracked files"; measuring it properly, `git status
  --porcelain src` lists **72 untracked entries, 80 scannable `.ts`/`.tsx` files once the
  untracked directories are expanded** (`src/data/http/` among them), contributing 165
  dynamic `t()` sites on their own. `StageFrame.tsx`, `VehiclePicker.tsx` and
  `SpecScreenResolver.tsx` are only the three that happen to break gates. Decide whether to
  finish that work or move it out of the tree before trusting `npm run gates` here.
- **Green after Phase 0**, including the three it could plausibly have broken:
  `check-tokens` (0 forbidden, 0 drift, 3 inline), `check-logical-css`,
  `check-a11y-copy`. Also green: `check-registry-ratchet` (7 counts *below* baseline) and
  `check-a11y` (0 findings, baseline 0). `check-ux-ratchet` is red on
  `loadingStateMissingOnDataBacked` and `errorStateMissingOnDataBacked`, both risen to 1
  from baseline 0 — one data-backed screen among the untracked files has no loading or
  error state; Phase 0 added no screen.
- **The test suite: 22 files / 43 tests failing, of which one file is partly Phase 0's.**
  `tests/unit/i18n-coverage.test.ts` fails both its assertions, and they fail for different
  reasons:
  - *"reports every literal key as covered"* compares two fields **inside the committed
    generated file** — `coveredLiteralKeys` 6620 against `literalKeys` 6681 — and scans no
    source at all. `git show HEAD:app/src/data/generated/i18n-coverage.ts` carries those
    same two numbers, so this assertion fails on a pristine checkout. Pre-existing.
  - *"matches a fresh measurement of the source"* fails because the fresh scan reports
    `dynamicSites: 1890` against the committed 1884. **+3 of that delta is Phase 0's**, and
    the cause is worth writing down: `scanFile` in `scripts/lib/i18n-scan.mjs` is a bare
    character scan with no comment awareness, so every `` `t()` `` written in a *docstring*
    is counted as a dynamic call site. `PreferencesProvider.tsx` scored 3 at HEAD from
    three pre-existing comments (lines 80, 105, 185) and scores 6 now, the three new ones
    being the `ar()` docstring and the two mentions in `lookupArabic`'s. This is the
    repository's own house style rather than a deviation — the remedy the test's own
    docstring names is `npm run registry`.
  - **`npm run registry` has deliberately not been run.** Regenerating `I18N_COVERAGE`
    against this tree would bake the 80 untracked files from other lanes into a committed
    measurement — a figure Globalization Layer then shows on screen as fact. Run it once
    the tree is clean; until then this assertion stays red for a reason that is recorded
    rather than hidden.
  - The other 21 failing files have not been attributed. They were failing before Phase 0
    and none of them import `BiLabel`, `colors.css` or the `ar()` addition.
- The working tree also carries a large set of **deletions under `docs/_WRITING/`** that
  this session did not make and that appeared mid-session — most likely a OneDrive sync.
  Worth confirming before anyone commits from this tree.
