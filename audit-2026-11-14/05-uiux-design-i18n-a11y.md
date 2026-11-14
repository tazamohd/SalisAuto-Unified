# Lane 05: UI/UX, design system, localisation, accessibility

**Snapshot reviewed:** `git rev-parse HEAD` = `805b98d384`. The branch moved during the review. It started at `1f32e00705`, then one commit landed: `805b98d` "registration is the only way in, and the demo logins are gone". That commit took in the auth, demo-account, Sidebar, `vercel.json` and `docker-compose.yml` work the briefing lists as uncommitted. `git status --short | wc -l` = **55** at 2026-11-14 07:07 AST. Most of those 55 are junk untracked files at the repository root, `app/` and `server/` whose names are shell fragments (`'`, `{const`, `x.screenId` …). Every static check below ran against the tree as it stood around that time. Other sessions were editing the repository during the review.

The real output of every command quoted here is in `audit-2026-11-14/_work/lane05-uiux/*.log`. My scripts are in the same folder: `journey-scan.cjs`, `fidelity.cjs`, `terms.mjs`, `arabic-checks.mjs`, plus the contrast script whose output is `contrast.log`.

---

## 1. Verdict

The experience layer is **broad, mostly well built, and still much less proven than the registry says**.

- The four static UI gates are honestly green: tokens, i18n, a11y-structure and logical CSS.
- The shared component layer is solid: the focus-trapped Modal and Drawer, `DataTable` with captions, `ErrorState` with retry, and polite/assertive live regions on toasts.
- The workshop-flow design port stands at **40 of 72 deliverable screens counted done**. A further **13 are built or partly built against their boards but not counted**, and **19 are not started**.

Four things weaken the "done" claims:

1. **The four-quadrant sweep that makes a screen "swept" is never run in CI.** The gate counts a spec *file*, not a passing run.
2. **Axe has only ever been run in light English, and only on first paint.**
   - Dark-mode contrast, Arabic, and validation and error text are unmeasured.
   - Computed from the tokens: orange error text fails AA in light mode (2.80:1, 124 uses).
   - `text-salis-blue` fails in dark mode (2.93:1, 601 uses).
   - Every input boundary is about 1.3:1 against the 3:1 that WCAG 1.4.11 requires.
3. **Server errors reach Arabic sessions in English.** `ErrorState` never translates its `description`, and 422 sites pass `error?.message` to it.
4. **Several planning documents describe states the code no longer has.** `DESIGN-PORT-PLAN.md`'s Sidebar and BiLabel sections, its Phase 2 table, and the stale "19 of 72" handover are examples.

Localisation coverage is real at 7,504 of 7,504 literal keys. Quality is uneven:

- 148 dictionary entries use Arabic-Indic digits, against the stated Western-digits rule.
- One concept is translated several ways: check-in has 3 variants, QC 3, estimate 2, approve 2.
- One key translates to an empty string.
- Fragment keys are assembled into sentences.

The public marketing surfaces use three different palettes, and none of them matches the product tokens.

---

## 2. Scoreboard

| Measure | Value | Source |
|---|---|---|
| Brand tokens gate | 0 forbidden · 0 drift · 3 inline (baseline 3) | `npm run check-tokens` → `_work/lane05-uiux/check-tokens.log` |
| i18n literal coverage | 7,504 of 7,504 unique literal keys · 12,500 literal `t()` sites · **2,106 dynamic sites unchecked** · 1,553 text props, 0 problems · 976 files | `npm run check-i18n` |
| Committed `i18n-coverage.ts` | literalKeys 7,504, dynamicSites 2,103, dictionary 15,806 (uncommitted edit, down from 7,511 / 15,807) | `git diff app/src/data/generated/i18n-coverage.ts` |
| Dictionary entries parsed | 15,806 after merge (generated 2,122 · supplement 3,763 · overrides-1/2/3: 3,431 / 3,305 / 3,389) | `terms.mjs` → `terms.log` |
| Static a11y scan | 0 findings across 8 rules (baseline 0) | `npm run check-a11y` |
| aria-label translation | clean | `npm run lint:a11y` |
| Logical CSS | clean | `npm run lint:css` |
| UX ratchet | all 10 keys 0 | `npm run check-ux` |
| Public claims (app `screens/public`) | 0 violations / 78 files | `npm run check-claims` |
| Static site claims (`sites/salisauto`) | 108 pages consistent | `node sites/salisauto/check.mjs` |
| Design-port coverage | **40 of 72 ported and swept, 32 owed** (ledger 32) | `npm run check-design-coverage` (+ `--verbose`) |
| Quadrant specs on disk | 40 files, 5,229 lines | `ls app/e2e/quadrants`, `wc -l` |
| CI jobs that run the quadrant projects (`light-en`/`dark-en`/`light-ar`/`dark-ar`) | **0** | `grep -n "light-en\|dark-ar\|quadrant" .github/workflows/ci.yml` → no `--project=<quadrant>` |
| Registry entries | 464; successState DONE 93 · N/A 371 · MISSING 0 | node over `project-control/MASTER_REGISTRY.json` |
| Registry `arabic` / `rtl` / `tablet` | VERIFIED 464 / VERIFIED 464 / DONE 464, all derived from CI wiring, not from a run artefact | same, and `build-registry.mjs:1668-1682` |
| Registry `mobile` | DONE 171 · PARTIAL 292 · MISSING 1 | same |
| Token contrast pairs computed | 60 pairs; 20 FAIL (see §5) | `_work/lane05-uiux/contrast.log` |
| `text-salis-orange` used as text colour | 124 uses / 68 files | `grep -rnE "text-salis-orange(\s|\"|'|\`)"` |
| `text-salis-blue` (constant across themes) | 601 uses; `dark:text-` overrides 8 | grep |
| Bare `toLocaleString()` / `toLocaleDateString()` bypassing `lib/format.ts` | 43 (108 including explicit `en-US` / `en-GB` / `en-CA`) | grep |
| Dictionary entries with Arabic-Indic digits | 148 | `arabic-checks.mjs` |
| `text-[11px]` / `[10px]` / `[9px]` | 451 / 46 / 2 | grep |
| Tailwind `md:` uses (768px, which disagrees with the 860px mobile hook) | 217 in 90 files (vs `desktop:` 50 in 26) | grep |
| Routed screens absent from the registry | 5 known: `/inbox`, `/parts/:id`, `/parts-quotes/:requestId`, `/goods-receipt/:poId`, Observability | `routes/index.tsx:735-751`; registry lookup |

---

## 3. What is done and working

1. **The token layer is coherent and matches the canvas design system.** VERIFIED.
   - All 15 colour tokens in `project/workshop-flow/ds/salis-auto/tokens.json` equal `app/src/styles/tokens/colors.css` in both themes. This covers navy, blue, blue-bright, orange, on-orange, surface, surface-raised, ink, muted, line, chip, blue-tint, blue-ink, orange-tint and orange-ink.
   - The type scale matches: title-xl 34/40/700, title-md 20/28/700, body 15/24, label 14/20/600, caption 12/16, id 14/20/600 mono.
   - Spacing matches: 8/16/24/40, with 12 added. Touch-min is 44px (`--h-input`, `--h-btn`).
   - `--warning-fg` and `--destructive-fg` now use `--on-orange` (6.73:1) instead of white (2.80:1).
   - Dark mode is a full `.dark` re-declaration (`colors.css:85-110`) via `@custom-variant dark` (`index.css:68`). The sidebar is navy in both themes by design.
2. **The static gates pass, and the passing output was reproduced** (§2). check-tokens bands hue, so no forbidden hue exists. Per the repository rule, the absence of green or red is not a finding.
3. **The shared primitives carry real accessibility behaviour.** VERIFIED by reading source.
   - `Modal.tsx`: focus trap, Escape, restore-to-opener, stacked dialogs (`:120-191`).
   - `Drawer.tsx`: trap, Escape and focus restore (`:33-78`).
   - `Toast.tsx`: separate polite and assertive regions (`:183-187`).
   - `ErrorState` (`States.tsx:304-349`): `role="alert"` and a mandatory retry.
   - Loading states use `role="status"` and `aria-busy`.
   - `Input` uses a 3px focus-visible outline (`Input.tsx:28-30`).
   - `@utility outline-none` is redefined to keep a transparent outline for forced-colours mode (`index.css:95-98`).
   - The global reduced-motion rule is in `base.css`.
4. **Formatting has one owner.**
   - `lib/format.ts:15` uses `ar-SA-u-ca-gregory-nu-latn`, which gives Western digits and the Gregorian calendar.
   - `formatDualDate` (`:42-52`) gives Hijri over Gregorian and is used in 8 screen files.
   - `Money.tsx` holds money in bigint halalas → `1,546.75 SAR`, in mono and pinned LTR.
5. **Fixed since the 2026-11-10 audit:**
   - The type-scale classes `text-label`, `text-title-xl` and `text-copy` are now defined (`tailwind.config.js:108-116`). This was the earlier audit's P2 #5.
   - `BiLabel.tsx` is present again.
   - 12 of the 16 previously unregistered routed screens are now registered.
6. **The marketing static site has its own claims gate and passes it** (108 pages). The ban-list words that do appear in the static site are in negations ("no guarantees", "This is a planning estimate, not a guarantee": `site/roi-calculator/index.html`), not claims.
7. **Destructive actions in the registry lists confirm first.**
   - Customers: `setDoomed` → `DeleteRecordModal` with consequences (`registry/Customers.tsx:159, 361-377`). Vehicles does the same (`:99-183`).
   - ApprovalInbox reject: `confirm()` with a reason (`workshop/ApprovalInbox.tsx:238`).
   - InvoiceCreate: discard guard (`finance/InvoiceCreate.tsx:293`).

---

## 4. What is incomplete, missing or unproven

### 4.1 Design port ledger: all 77 boards

Base names in `project/workshop-flow/*.dc.html` (counted with `ls … | sed | sort -u`): **77**, made up of 75 screen stems and 2 shared components.

The gate (`check-design-coverage.mjs:8-36`) derives **72** deliverable screens from `canvas.json`:

- It starts from 80 stems.
- It removes 7 non-screens: States, SystemStates, Sidebar, Stepper, and the Bento, Floor and Night dashboard directions, which the owner rejected on 2026-11-01.
- It folds `Dashboard` into `Main`.

The plan's "75 screens" figure is stale. The script's own docstring explains the arithmetic.

"Swept" in the gate means only that `e2e/quadrants/<Screen>.spec.ts` exists (`check-design-coverage.mjs:262-266`). No CI job runs those specs (§4.3). Variant columns:

- **D/M** = registry `designSource` and `designMobileSource` point at the workshop-flow desktop and phone boards (checked by the gate).
- **Dk/Ar** = a quadrant spec exists that would run dark and Arabic.
- **T** = tablet board exists; only Inspection has one.

#### A. Counted ported and swept: 40 (VERIFIED by `check-design-coverage --verbose`)

| Board | App screen (registry) | Evidence (first port → sweep) | Variants |
|---|---|---|---|
| AppointmentsCalendar | AppointmentCalendar | `36ebb83` (#263) | D/M, Dk/Ar spec |
| Arrivals | Reception-Queue | `36ebb83` | D/M, spec |
| BankRecon | BankReconciliation | `5353f41` | D/M, spec |
| BookAppointment | BookAppointment | `36ebb83` | D/M, spec |
| CallScreen | CallCenter | `36ebb83` (G-17: hand-entered calls only) | D/M, spec |
| Campaigns | Campaigns | `a9cad9c`, `f82f9bc` | D/M, spec (no dark assertion) |
| CheckIn | WorkshopCheckIn | `950e23d` → `c04b100`; re-ported `dcdcde8` | D/M, spec |
| ClaimDetail | ClaimDetail | `36ebb83` | D/M, spec (2 tests, no dark assertion) |
| ClaimSettlement | Claim-Settlement | `36ebb83` | D/M, spec (2 tests) |
| ClaimSubmit | ClaimSubmit | `36ebb83` | D/M, spec (2 tests) |
| Claims | Insurance-Claims | `36ebb83` | D/M, spec (2 tests) |
| CustomerBooking | CustomerPortal.Booking | `36ebb83` | phone L/Dk only; spec has **1 test** |
| CustomerEstimate | EstimateApproval (public) | `36ebb83` | phone L/Dk; spec |
| CustomerHome | CustomerApp.Home | `36ebb83` | phone L/Dk; spec |
| CustomerJob | CustomerApp.ServiceTracking | `36ebb83` | phone L/Dk; spec |
| CustomerPay | CustomerApp.Orders | `36ebb83` | phone L/Dk; spec |
| CustomerProfile | CustomerDetail | `36ebb83` | D/M, spec |
| Customers | Customers | `0ccf9c5` (#265) | D/M, spec |
| Delivery | WorkshopDelivery | `9280da3`; re-ported `718860a` | D/M, spec |
| Estimate | WorkshopEstimate | `0384a10` → `81d6102` | D/M, spec |
| Expenses | Expenses | `27595c4` | D/M, spec |
| FleetAccount | FleetContract | `36ebb83` | D/M, spec |
| FleetInvoice | FleetInvoice | `36ebb83` | D/M, spec |
| FleetPlan | FleetPlan | `36ebb83` | D/M, spec |
| Inspection | WorkshopInspection | `bf0dae0` → `5ffc502` | D/M/**T**, spec (10 tests, tablet measured) |
| JobCardDetail | JobCardDetail | `6391ca7` → `87808db`; `56a406a` | D/M, spec |
| JobCards | JobCards | `39cf86d`, `92e3c86`; `6c12a06` | D/M, spec |
| LeaveRequests | Leave-Requests | `9952234` | D/M, spec |
| Main (+Dashboard.Mobile) | Dashboard | `3eb9d44` | D/M, spec |
| NewCustomer | NewCustomer | `0ccf9c5` | D/M, spec |
| PayrollPrep | Payroll-Management | `aaa98e8` | D/M, spec |
| ProfitLoss | Profit-Analysis | `213392e` | D/M, spec |
| QualityCheck | WorkshopQC | `20955fd`; `b8ca664` | D/M, spec |
| Reviews | Customer-Reviews-Ratings | `0b9c127` | D/M, spec (2 tests) |
| SettingsHome | Settings | `349afd1` | D/M, spec |
| SettingsTemplates | Templates | `16b2262` | D/M, spec |
| SettingsZatca | ZATCA-Settings | `9375b75` | D/M, spec |
| Staff | Staff-Directory | `2bb785c` | D/M, spec |
| VehicleProfile | VehicleDetail | `0ccf9c5` | D/M, spec |
| Vehicles | Vehicles | `0ccf9c5` | D/M, spec |

#### B. Built or partly built against the board, but not counted: 13 (VERIFIED by file citations and registry lookups)

| Board | Code that exists | Why the gate says incomplete |
|---|---|---|
| DailyClose | `Daily-Close` `/daily-close` (`finance/DailyClose.tsx`, built from `project/finance-flow/CashBox.dc.html`) | no alias DailyClose↔Daily-Close; designSource null; no spec |
| GoodsReceipt | `network/GoodsReceipt.tsx` at `/goods-receipt/:poId` (`routes/index.tsx:750`) cites the board | route **not in the registry** |
| Inbox | `call-center/Inbox.tsx` at `/inbox` (`routes/index.tsx:739`) cites the board | not in the registry; G-18 (inbound messaging) blocks half the board |
| InspectionTemplates | `workshop-ops/ServiceTemplates.tsx` and `workshop/CannedJobs.tsx` cite the board; sidebar "Inspections & guides" → `/service-templates` | identity is still an owner question (PLAN.md §2 class C); designSource null |
| NotificationSettings | `settings/NotificationSettings.tsx`, `Notification-Settings` `/notification-settings` IMPLEMENTED | no alias; `dataSource: []` |
| PartDetail | `parts/PartDetail.tsx` at `/parts/:id` cites the board | not in the registry |
| PartsQuotes | `network/PartsQuotes.tsx` at `/parts-quotes/:requestId` cites the board | the alias points at `PartsNetwork.Quotations`, a different screen; the cited one is unregistered |
| QuoteNew | `finance/QuoteNew.tsx` cites the board; `Quote-New` `/quotes/new` registered | no alias |
| Quotes | `finance/Quotes.tsx` cites the board; `Quotes` `/quotes` registered | designSource null; no spec |
| ReportExport | `finance/ReportExport.tsx`; `Report-Export` registered | no alias; three states MISSING |
| TechMyJobs | `TechnicianAppHome` ported per `DESIGN-PORT-PLAN.md` Phase 2 (`a936a1b`) | no alias; `TechnicianAppHome` has no registry entry; PLAN.md maps it to `Technician-Portal-My-Jobs` instead |
| TechnicianProfile | `hr/TechnicianProfile.tsx` cites the board | no alias |
| WorkshopSetup | `auth/Onboarding.tsx` cites the board | blocked by the `registrationSubmit` schema mismatch (`NET-NEW-SCREENS-DECISION.md`); designSource is the old bundle |

#### C. Not started (still drawn from the old `project/` bundle or with no screen): 19

Approvals (→ApprovalInbox) · FleetPortal (→PublicPortal.Fleet, CONTENT_ONLY) · Inventory · InvoiceDetail · Invoices · PartsRequest (→PartsNetwork.SendRequest) · **PurchaseOrder** (`network/ProcurementPurchaseOrder.tsx` cites `project/PurchaseOrder.dc.html`, the *old* board) · Receivables (→Accounts-Receivable) · RecordPayment (modal only) · RepairGuide · ReportsHome (→Reports) · RevenueReport (→SalesReports) · SettingsRoles (owner question) · ShiftRoster (→Staff-Scheduling) · **SignIn** (→Login, which is email+password; the board is phone+OTP first) · SupplierBills (→Accounts-Payable) · Suppliers · TechBoard (identity conflict, §6) · VerifyCode (→OTPVerification).

Check: 40 + 13 + 19 = 72.

#### D. The 2 shared components and the 3 non-deliverables

- **Sidebar.** It is ported, but differently from what `DESIGN-PORT-PLAN.md` §Phase 1 records (§6). Current `Sidebar.tsx` (214 lines):
  - reads `data/design-nav.ts`: 3 groups, 20 items, role-filtered;
  - the Job cards and Approvals count badges come from `item.count` hooks;
  - the branch control is a "Branches" link with a chevron.
- **Stepper.** `ui/WorkflowStepper.tsx` (240 lines), job and parts flows, both themes.
- **States / SystemStates.** Implemented as primitives in `ui/States.tsx` (commits `17de6bc`, `c5b39f6`, `3f34d95`).
- **Dashboard Bento / Floor / Night.** Rejected directions; correctly excluded.

#### Remaining port work, in priority order (MVP journeys first)

1. GP-MVP-03 parts chain: PurchaseOrder, PartsRequest, register PartsQuotes, GoodsReceipt and PartDetail, then SupplierBills and Suppliers.
2. GP-MVP-02 money: Invoices, InvoiceDetail, RecordPayment, Receivables.
3. GP-MVP-01 entry: SignIn, VerifyCode, WorkshopSetup (blocked).
4. Approvals; Inventory.
5. Technicians: TechMyJobs alias, TechBoard identity, TechnicianProfile alias.
6. Alias-only wins with no drawing needed: DailyClose, QuoteNew, Quotes, ReportExport, NotificationSettings.
7. Long tail: ReportsHome, RevenueReport, ShiftRoster, RepairGuide, FleetPortal, InspectionTemplates, SettingsRoles, Inbox.

### 4.2 Fidelity spot-check: 12 screens, board source read against code (no rendering)

Method:

- `fidelity.cjs` extracts every English text run and every `aria-label` from each desktop board.
- It looks each one up, case-insensitively, in the screen file plus its local imports two levels deep.
- I then read the screen's docstring for deliberate deviations.

String presence is a heuristic: fixture values such as `RUH 4821` are correctly absent, and copy may be rephrased. Output is in `fidelity.log`.

| Board → screen | Board strings found / total | Differences that matter (structure, actions, states) | Deliberate? |
|---|---|---|---|
| CheckIn → `workshop/WorkshopCheckIn.tsx` | 11/40 | Missing from the screen: the board's six named photo tiles with "4 of 6 required", the damage diagram ("Visible damage", "Add mark", car top view), Bay and Promised time, and "Customer signed the arrival condition". Section copy differs: board "Condition on arrival / Customer concern / Belongings left in car" vs code "Fuel Level / Reported Issues / Personal Belongings" (`WorkshopCheckIn.tsx` `t()` keys). The code adds "Add-On Suggestions", which is not on the board. | Bay, promised time, signature, photos and diagram are documented as absent in `e2e/quadrants/CheckIn.spec.ts:16-19` ("see WAVE-0"). The copy drift is not documented. |
| JobCards → `JobCards.tsx` | 19/34 | No bulk selection or bulk actions ("Assign technician", "Send update", `aria-label="Bulk actions"`); no "Showing N of 27" pager line | Bulk actions are documented as open work (DESIGN-PORT-PLAN §Phase 2 "Open work"; `DataTable` has no row selection) |
| JobCardDetail → `JobCardDetail.tsx` | 19/41 | No "Update customer", "Request parts" or "Send to QC" actions; no work-items checklist ("2 of 4 done"); no technician notes; no activity timeline ("Estimate approved via WhatsApp"); no AI suggestion card; no "Promised" cell | Docstring `:43-53` covers the advisor, bay, fuel, part lines and money split; `:236-240` says the stage moves on the stage screen. Notes, request-parts, timeline and update-customer are **not** explained. |
| Inspection → `WorkshopInspection.tsx` | 17/26 | No "OBD codes" panel; no add-photo control named on the board | Undocumented |
| Estimate → `WorkshopEstimate.tsx` | 18/35 | No "Valid until"; no "Send to customer"; no PDF preview; no warranty line | "Valid until" and the channel picker are documented as no-data (DESIGN-PORT-PLAN §Phase 2 recurring deferrals) |
| Delivery → `WorkshopDelivery.tsx` | 8/20 | No amount-due-incl-VAT panel; no payment method; no "E-invoice with QR"; no "Next service / WhatsApp reminder"; no "Take payment & close". The screen's own citation is `JobBilling.dc.html` (old bundle). | Partly documented (DESIGN-PORT-PLAN Delivery row); payment-on-delivery is not |
| Customers → `registry/Customers.tsx` | 19/33 | No Excel import, no "Send reminders", no balance column | Documented at `Customers.tsx:50` ("Not drawn because nothing holds them") |
| Vehicles → `registry/Vehicles.tsx` | 16/27 | No "In shop now" filter, no odometer column | Documented at `Vehicles.tsx:60` |
| Invoices → `finance/Invoices.tsx` | 17/33 | Not ported: no KPI strip (Invoiced today, Collected today, overdue, ZATCA status / retrying), no Receivables link; the file cites no board | Not started (§4.1 C) |
| PurchaseOrder → `network/ProcurementPurchaseOrder.tsx` | 20/44 | Not ported: no supplier card (VAT no., contact), no Deliver-to branch picker, no Terms, no per-line on-hand or "for JC-…" link, no ± steppers; cites `project/PurchaseOrder.dc.html` | Not started |
| Main → `Dashboard.tsx` + `dashboard/MainDashboard.tsx` | 24/43 | No greeting line or date; no "of daily target" progress (`aria-label` "84% of 22,000 SAR daily target"); no AI suggestion card (Review list / Dismiss) | Daily target has no data source (INFERRED: no target column found by grep) |
| SignIn → `auth/Login.tsx` | 6/25 | A different screen. The board is phone-first ("Mobile number", "Send code", "We send a 6-digit code by SMS or WhatsApp"), has a sign-in-method switch and an EN/AR toggle, plus feature bullets and a "New workshop? Set up in about 10 minutes" CTA. The code is email+password only (`Login.tsx:114-207`), page title is an **h2**, no h1 (`Login.tsx:102`; `AuthLayout.tsx` has no h1). | Not started |

Light/dark, mobile and tablet were not compared visually. That would need rendering, which the brief excluded.

### 4.3 What the sweeps prove, and what they cannot

- **Quadrant specs are never executed in CI.** VERIFIED.
  - `playwright.config.ts:235-262` defines `light-en`, `dark-en`, `light-ar` and `dark-ar`.
  - `desktop` and `mobile` `testIgnore` the quadrant specs.
  - `ci.yml` invokes `--project=desktop` only (`:616, :680, :721`) or named files (`a11y.spec.ts`, `native-capture.spec.ts`).
  - `npm run golden` runs golden files only (`golden-paths.mjs:178-181`).
  - So the 40 "swept" screens have no CI evidence in dark mode or Arabic.
  - `project-control/design-port/PLAN.md:32` records "156 passed across the five ported screens", from local runs at `0d06fe2`. There is no recorded run for the other 35.
- **What the quadrant specs assert**, for example `CheckIn.spec.ts`:
  - structure counts (one h1, one `aria-current="step"`, radio counts);
  - the absence of invented values;
  - no horizontal overflow;
  - `html.dark` and `dir`.
  - They do **not** run axe, check contrast, compare against the board, or take screenshots.
  - 13 of the 40 specs have no dark-class assertion (Campaigns, the four Claims specs, CustomerBooking, CustomerHome, CustomerJob, CustomerPay, Reviews, SettingsHome, SettingsTemplates, SettingsZatca).
- **The axe inventory** (`e2e/a11y-inventory.spec.ts`) covers every `REGISTRY` route at 1280 and 390. Its limits:
  - It runs as `owner`, in **light** theme (no colorScheme or seedTheme) and **English** (`seedRole` pins English per `quadrants/CheckIn.spec.ts:38-40`).
  - It uses WCAG 2.0/2.1 A/AA tags only. No `wcag22aa`, so target size (2.5.8) is untested.
  - It sees first paint only: modals, validation errors and toasts are never opened.
  - Routes not in the registry are excluded.
  - It runs only on `main` or dispatch (`ci.yml:592`).
  - It therefore cannot prove dark contrast, Arabic, error text or 1.4.11.

### 4.4 UX across the three MVP journeys (33 steps, 76 screen references)

Scan of every screen named in `project-control/mvp/MVP_JOURNEY_MANIFEST.json`, with registry states, a confirm, toast or success surface, empty state and form for each. Full table: `_work/lane05-uiux/journey-scan.log`.

1. **The registry undercounts writes, so its success-state figure is unreliable.** VERIFIED.
   - These screens are recorded with `crud` all false and successState `N/A`, yet they write and toast:
     - InvoiceCreate: `createInvoice` + `toast.show` at `finance/InvoiceCreate.tsx:220-248`.
     - PurchaseOrder: `api.raisePurchaseOrder` + toast at `network/ProcurementPurchaseOrder.tsx:125-129`.
     - WorkshopQC: `recordQcResult` + toasts at `workshop/WorkshopQC.tsx:147-198`.
     - Accounts-Payable: `payables.create` / `.post` at `accounting/AccountsPayable.tsx:565, 714`.
     - ApprovalInbox: `approveQueueItem` at `workshop/ApprovalInbox.tsx:251`.
     - CustomerApproval.
   - The "93 of 464 success states" figure is therefore a measure of the CRUD scanner (`build-registry.mjs:1183-1188`), not of the product.
2. **Navigation dead zones for GP-MVP-03.** The sidebar (`data/design-nav.ts:65-110`) has Inventory and Suppliers but no entry for parts requests, supplier quotes, purchase orders or goods receipt. Payments and Estimates also have none, and check-in is only the header action. A garage user working journey 3 has to know the URLs or go through Inventory. Three items point at stand-in screens on purpose (`PENDING_ROUTES`, `design-nav.ts:124-128`).
3. **Login (commit `805b98d`):**
   - Validation is a toast only ("Please fill in all fields", `Login.tsx:51-53`). There is no inline message, no `aria-invalid` and no focus move.
   - **"Remember this device" is a control that does nothing.** `remember` state (`:44`) is never passed to `signInWithPassword(email, password)` (`:68`; signature at `SessionProvider.tsx:253`).
   - The password-visibility toggle is a 20×20 target with `p-0` (`:150-158`), below the 24×24 minimum of WCAG 2.5.8. It has no `aria-pressed`.
4. **The Kiosk's back and continue arrows do not mirror in Arabic** (`portals/KioskCheckIn.tsx:493, 502, 535, 545, 630`). This is a customer-facing Arabic-default screen.
5. **Engineering wording in product copy.** 177 dictionary keys say things like "this build has no API configured" or "connect a live API" (`arabic-checks.log`), and they reach users in fixture builds. Examples: `WaitingRoomBoard.tsx:56` "needs the live API"; `Login.tsx:61`.
6. **States are present in the journey screens.** All journey screens have loading, empty and error marked DONE, except OTPVerification (three MISSING) and CustomerRegister (N/A). Every list in the journeys has an empty state.
7. **Destructive actions:**
   - The registry lists confirm (§3.7).
   - JobCards (`crud.delete: true`) shows no confirm in the screen file. I found no delete control there, so the registry's `delete:true` is likely inherited from a mounted modal. INFERRED, not resolved.

### 4.5 Localisation

- **How `t()` works.** VERIFIED at `PreferencesProvider.tsx:138-151, 233-276`.
  - In Arabic it looks up `LOOKUP[source]`, then `localizeLabel`, then quantity-with-unit, then the English source, reporting a miss.
  - In English `t()` is the identity function. `ar()` always returns Arabic. `tPair()` falls back to the `CHROME_PAIRS` map in English.
  - Every session now preloads the dictionary (`:172-174`).
- **Three dual-label mechanisms coexist:**
  - `Bilingual` / `useBilingual`: 52 files.
  - `tPair` + `chrome-pairs.ts`: 9 files.
  - `BiLabel` / `ar()`: **2 consumers**, `Checklist.tsx` and `JobCardDetail.tsx`.
  - `Bilingual` derives its Arabic from `t(en)`. In an English session that equals the English text, so the second line disappears unless `ar` is passed explicitly (`Bilingual.tsx:11-21, 64-67`).
  - `Bilingual` voices both lines to screen readers; `BiLabel` hides the sub-label with `aria-hidden`. The same UI therefore announces labels differently depending on which mechanism a screen uses.
- **Coverage recomputed:** 7,504 of 7,504 literal keys; 2,106 dynamic sites not statically checkable.
- **Copy quality.** 100-string deterministic sample (every 158th key, `arabic-sample-100.txt`) plus targeted term counts (`terms.log`). Most strings are fluent and idiomatic. The problems:
  - **One concept, several renderings:**
    - check-in: `Check-In` → «التسجيل», `Check-in` → «الاستقبال», generated `Check-In` → «الاستقبال». The board and the stepper say «استلام». In strings: استلام 24, تسجيل الوصول 8, **تسجيل دخول 5**, which reads as "log in".
    - QC: فحص الجودة 37 / ضبط الجودة 27 / مراقبة الجودة 6.
    - estimate: عرض سعر 126 / تقدير 37. For example "Estimate Sent" → «تم إرسال التقدير».
    - approve: اعتماد 185 / موافقة 40.
    - job card: بطاقة 227 / **أمر عمل** 14. For example "Put a job on hold" → «إيقاف أمر عمل مؤقتًا».
    - bay: مسار الخدمة 78 / منصة 16. The sidebar uses «الفنيون والمنصات». `I18N_RTL.md` §5 mandates مسار الخدمة.
    - "Delivery" → «توصيل», which means shipping; only the stepper overrides it to «التسليم».
  - **Literal or wrong:**
    - "Workshop delivery" → «تسليم الورشة» ("handing over the workshop").
    - "Wearer" → «المرتدي».
    - "Policy" → «الوثيقة», an insurance-policy sense applied to every "Policy" key.
  - **Empty translation:** `"The": ""` (`ar-overrides-2.ts:755`).
  - **Fragment keys, which mean sentences are built from parts** against `I18N_RTL.md` §3: `"of"`, `"or"`, `"From"`, `"To"`, `"of budget"`, `"of target"`, `"the raiser has been notified."`, `"the garage you picked"`, `" and tell us about yourself."`. (The heuristic count was 463 and includes many legitimate status phrases such as "In Stock", so I report examples, not that count.)
  - **Arabic-Indic digits in 148 entries**, against `I18N_RTL.md` §5 "Western Arabic numerals throughout". Examples: «٦ أرقام» in the OTP prompt (`ar-overrides-3.ts`), «٢٠٬٠٠٠ كم», «مصفوفة الصلاحيات ١٤ × ٣٨». The UI therefore mixes digit systems on one screen, because live figures are Western.
- **Formatting outside `format.ts`:**
  - 43 bare `toLocaleString()` / `toLocaleDateString()` calls follow the OS locale, not the app language. Examples: `admin/DataRetention.tsx:283, 433, 530`, `admin/backup-drills.tsx:38, 104`, `admin/AutomationRules.tsx:274`.
  - `public/WaitingRoomBoard.tsx:96` uses bare `ar-SA`, which gives Eastern digits.
- **Currency** is always the Latin "SAR" suffix, Arabic sessions included (`Money.tsx:42-51`). This is a stated design decision (master §9), recorded here, not called a defect.
- **Server English in Arabic sessions:**
  - `ErrorState` renders `description` raw (`States.tsx:331-333`).
  - 422 sites reference `error?.message`, and only 3 pass it through `t()`. Login does (`Login.tsx:76`).
  - `ApiError` carries the server's English `message` (`data/http/client.ts:21-31`), and no `Accept-Language` is sent.
  - `I18N_RTL.md` §8 acknowledges this. It is still open.
- **Hijri:** available and used on 8 screens via `formatDualDate`.

### 4.6 RTL

- `lint:css` is clean. Its centring exemption (`check-logical-css.mjs:35-41`) is correct.
- **Directional icons:** 20 of the 29 literal uses of ChevronRight, ArrowRight, ArrowLeft or ChevronLeft have no `rtl:` class and no `rtl ?` swap (`grep -rnE "name=\"(ChevronRight|ArrowRight|ArrowLeft|ChevronLeft)\"" | grep -vE "rtl:|ltr:"` gives 22 lines, two of which flip through an `rtl ?` className). Examples:
  - `portals/KioskCheckIn.tsx:493, 502, 535, 545, 630`
  - `hr/HRPayroll.tsx:119, 199, 258`
  - `accounting/ReportSuite.tsx:132, 183`
  - `insurance/ClaimDetail.tsx:281`
  - `network/parts-network/requests.tsx:115`
  - `workshop/ControlTracker.tsx:248`
  - `dashboard/WelcomePage.tsx:131`
  - Correct patterns exist for comparison: `TechnicianAppHome.tsx:259`, `PrintLayout.tsx:85`, `DashboardCards.tsx:44`, and 55 `rtl ?` swaps.
- **`Tooltip.tsx:27, 32` and `Popover.tsx:46`** use `start-1/2 -translate-x-1/2`. In RTL `start` is right, so the element is pushed a full width off-centre. Both components have **0 importers** today, so they are dead code with a latent bug. VERIFIED.
- **Charts** (`ui/Charts.tsx`) have no direction handling. Time axes stay left to right in Arabic. This can be acceptable, but nothing documents it. INFERRED.
- **Bidi:** 1,484 `dir="ltr"` islands for codes, money and plates; `<bdi>` 0; isolate 3. Mono LTR spans inside Arabic sentences are isolated by element. Sentence assembly such as ``${t('Welcome back')}${rtl?'، ':', '}${name}`` (`KioskCheckIn.tsx:515`) is hand-managed.

### 4.7 Accessibility (WCAG 2.2 AA, from code and token values)

Contrast, computed from token values (`contrast.log`; 20 of 60 pairs FAIL):

| Pair | Ratio | Need | Used where |
|---|---:|---:|---|
| Orange `#F97316` as text on white | **2.80** | 4.5 | `text-salis-orange`, 124 uses: field errors `role="alert"` at 11–13px (`AccountsPayable.tsx:852`, `BudgetManagement.tsx:384`, `AccessPolicyPanel.tsx:283`, `DeleteAccount.tsx:106`, `PasswordInput.tsx:132`) |
| `--salis-blue` as text on dark card | **2.93** | 4.5 | `text-salis-blue`, 601 uses; constant in both themes; only 8 `dark:text-` overrides |
| `--text-faint` `#97A6B8` on white (light) | **2.48** | 4.5 | 6 `text-faint` + `placeholder:text-faint` (`GlobalSearchPalette.tsx:462`) |
| `--salis-blue-bright` on white | 2.36 | 4.5 / 3 | `text-salis-bright` 22 uses (some intended for dark only); white on bright 2.36 |
| Input boundary `--border-default` vs card (light / dark) | **1.29 / 1.35** | 3 (1.4.11) | every `fieldSurface` input (`Input.tsx:35`); the inset fill `#E8EEF6` on white is also below 3:1 |
| Charts: chart-2 / chart-3 / chart-5 vs white; chart-1 vs dark card | 2.36 / 2.14 / 2.80 / 2.93 | 3 | `--chart-*` (not re-themed in `.dark`) |
| Passing: text-primary, text-muted (both themes, every surface, ≥4.85), on-orange on orange 6.73, chip inks (≥5.16), sidebar inks (≥7.96), focus rings (5.84 light, 7.27 dark) | | | |

Other WCAG checks:

- **Structure:** Login has no h1. `PageHeader` exists twice, in `ui/PageHeader.tsx:109` and `shell/AppShell.tsx:221-247`. Both render an h1.
- **Dialogs:**
  - Modal and Drawer trap focus correctly.
  - `GlobalSearchPalette.tsx:440-441` declares `aria-modal` with Escape and arrow keys, but has **no Tab trap and no focus restore**: Tab leaves the "modal" (`:340-400`).
  - `Popover` toggles on any click inside itself and sets no `aria-expanded`. It is unused.
- **Focus-visible:** 728 `focus-visible:` uses. 12 `outline-none` uses have no paired focus style. Examples: `TechnicianAppLookup.tsx:67` (no indicator at all) and `InventoryScreen.tsx:318` (1px border change plus a 15% ring).
- **Target size:** Login's password toggle is 20px (above). The static gate does not measure size. Axe 2.2 tags are not enabled.
- **Live regions:** toasts are good. `WaitingRoomBoard` updates on an interval with no live region, which is acceptable for a wall display.
- **Reduced motion:** global transition kill plus `.animate-pulse` (`base.css:16-20`); `check-a11y` motion rule 0.
- **Dual-label voicing** is inconsistent (§4.5).

### 4.8 Responsive and mobile

- **Breakpoints.**
  - The product's own line is 860/861px: `MOBILE_QUERY` (`lib/useMediaQuery.ts:24`) and `desktop:` (`tailwind.config.js:19-21`).
  - `md:` (768px) is still used 217 times in 90 files, `lg:` 108 and `sm:` 490.
  - The config's own comment explains that `md:` disagreed with the hook for 92px of tablet width, and that this overflowed headers on iPad portrait. Each `md:` site is a candidate for the same bug.
  - `tablet:` (`index.css:77`) is a pointer-coarse variant used in 3 files.
- **Tablet boards:** only Inspection has them, and they were measured (`5ffc502`). The registry's `tablet: DONE` on all 464 entries is derived from the existence of the tablet sweep spec (`build-registry.mjs:1668-1671`). No run artefact is in the repository.
- **Waiting room** (`public/WaitingRoomBoard.tsx`): `min-h-screen` (vh, not dvh), `lg:` grid, bare `ar-SA` time. Interval refetch with a stale indicator is good.
- **Kiosk:** 48–56px targets (`KioskCheckIn.tsx:498`), arrows not mirrored.
- Technician and customer mobile shells: not examined beyond the quadrant specs (§9).

### 4.9 Marketing surfaces

| Surface | What it is (README) | Last change | Palette vs product | Claims |
|---|---|---|---|---|
| `sites/salisauto/` | SALIS AUTO product site, Vercel + Netlify, static, 136 files | `55d180b` 2026-11-12 | **old dark ramp** `#0E1117`, `#151A23`, `#232A36`, `#9BA4B0` (the pre-Phase-0 tokens), `#FDBA74` (`assets/site.css`) | own gate passes, 108 pages |
| `site/` | Salisco parent-company page, static | `0e43e52` 2026-11-12 (snapshot commit) | own palette `#16243F`, `#6AA9EF`, `#EF7A2A`; also `#FF5F57` / `#FEBC2E` (red and yellow, mock window dots) | no gate; ban-list grep: only negations; "thousands of transactions" is technical, not a scale claim |
| `sites/salisco-next/site` | SALISCO platform Next.js app | `a618b63` 2026-09-23 (stale) | `#FF7A29`, `#4A7FD6`, `#1E3FA0`; `DESIGN.md` (root) is *this* site's system (`#0B63E5` / `#8993A4` silver / `#F26522`, Plus Jakarta / Cairo), not the product's | no gate; hero says "ALL IN ONE PLATFORM" and "in one platform" (`content/en.ts`), against the one-use-per-page cap in `VERIFIED_CLAIMS.md` §4 |

`npm run check-claims` scans only `app/src/screens/public` (`check-verified-claims.mjs:26-27`). Neither `site/` nor `salisco-next` is covered by any claims gate.

NOT VERIFIED: which of the three is live in production. Checking would mean contacting deployed hosts, which the briefing forbids.

---

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Status tag | Suggested fix |
|---|---|---|---|---|---|
| UX-01 | HIGH | The four-quadrant sweep that makes 40 screens count as "swept" is never executed in CI; the gate counts spec *files* | `check-design-coverage.mjs:262-266`; `playwright.config.ts:235-262`; no `--project=light-en…` in `ci.yml` (`:367, 616, 680, 721`) | VERIFIED | Add a CI job running the four quadrant projects; make the gate read a run artefact rather than file existence |
| UX-02 | HIGH | Orange text (`#F97316`, 2.80:1 on white) is the colour of field errors and alerts: 124 uses in 68 files, at 11–13px | `contrast.log`; e.g. `accounting/AccountsPayable.tsx:852`, `admin/AccessPolicyPanel.tsx:283`, `components/ui/PasswordInput.tsx:132` | VERIFIED (ratio); first-paint axe cannot see post-validation text | Use `text-salis-orange-ink` (5.75:1) for any orange text; keep the orange fill for icons and borders |
| UX-03 | HIGH | Dark mode: `text-salis-blue` (`#0A5ED7`, constant) is 2.93:1 on the dark card; 601 uses, 8 `dark:` overrides; never axe-checked because axe runs light-only | `colors.css:16` (brand identical in both themes); `contrast.log`; `e2e/a11y-inventory.spec.ts:36-40` (no theme seed) | VERIFIED (ratio, sweep scope); affected rendered nodes NOT VERIFIED (no render) | Introduce a themed `--accent-text` (light `#0A5ED7`, dark `#8CC2FF` = `--link`) and migrate `text-salis-blue` used as text |
| UX-04 | MEDIUM | Input boundaries fail WCAG 1.4.11: `--border-default` vs card 1.29:1 (light) and 1.35:1 (dark); the inset fill does not reach 3:1 either | `Input.tsx:35`; `contrast.log` | VERIFIED ratios; conformance judgement INFERRED | Give fields a `--border-strong`-class boundary of ≥3:1 (e.g. `#8A97A8` light) |
| UX-05 | MEDIUM | Server error text reaches Arabic sessions in English: `ErrorState` renders `description` untranslated; 422 `error?.message` references, 3 through `t()` | `components/ui/States.tsx:331-333`; `data/http/client.ts:21-31` | VERIFIED | Server error codes → client catalogue; send `Accept-Language`; never pass raw `message` as the description |
| UX-06 | MEDIUM | Axe evidence covers only light, English, first paint, WCAG 2.1 tags, registered routes, on `main` only. Dark, Arabic, dialogs, validation, target size and the 5 unregistered routes are unmeasured | `a11y-inventory.spec.ts:30-60`; `ci.yml:592` | VERIFIED | Run the inventory in `dark-ar` too; add `wcag22aa`; open primary dialogs in a spec |
| UX-07 | MEDIUM | 13 screens built against their boards are invisible to the port ledger (alias missing or route unregistered); 5 routes are absent from the registry (`/inbox`, `/parts/:id`, `/parts-quotes/:requestId`, `/goods-receipt/:poId`, Observability) | §4.1 B; `routes/index.tsx:735-751` | VERIFIED | Register the routes; add `REGISTRY_ALIAS` pairs; write the specs |
| UX-08 | MEDIUM | Registry CRUD detection misses real writes, so `successState` is `N/A` on writing screens and "93 success states" is not a product measure | §4.4.1; `build-registry.mjs:1183-1188` | VERIFIED | Teach the scanner the `api.*` / mutation helpers, or declare writes per screen |
| UX-09 | MEDIUM | 148 dictionary entries use Arabic-Indic digits against the Western-digits rule, mixing digit systems on screen | `arabic-checks.log`; `I18N_RTL.md` §5 | VERIFIED | Normalise the digits in the overrides; add a check to `check-i18n` |
| UX-10 | MEDIUM | Terminology drift for core workshop concepts (check-in ×3 incl. «تسجيل دخول», QC ×3, estimate ×2, approve ×2, job card «أمر عمل» ×14, bay «منصة» ×16, Delivery «توصيل») | `terms.log` | VERIFIED | Glossary (none exists in `docs/`, `I18N_RTL.md` §8) and a term-consistency check |
| UX-11 | MEDIUM | Physical-direction icons not mirrored in 20 places, including the customer-facing kiosk | `portals/KioskCheckIn.tsx:493, 502, 535, 545, 630`; §4.6 | VERIFIED | `rtl:-scale-x-100` or an Icon `directional` prop |
| UX-12 | MEDIUM | 43 bare `toLocaleString()` / `toLocaleDateString()` calls (date and number in the OS locale, not the app language); `WaitingRoomBoard.tsx:96` uses bare `ar-SA` (Eastern digits) | grep; `lib/format.ts:7-15` explains why bare `ar-SA` is wrong | VERIFIED | Route through `formatDate` / `formatTime` / `formatNumber` |
| UX-13 | MEDIUM | `GlobalSearchPalette` claims `aria-modal` but has no Tab trap and no focus restore | `shell/GlobalSearchPalette.tsx:340-441` | VERIFIED (no Tab handling in key handler) | Reuse Modal's trap |
| UX-14 | MEDIUM | 217 `md:` (768px) utilities across 90 files disagree with the 860px mobile hook; the config documents this exact class of overflow bug | `tailwind.config.js:10-21`; grep | VERIFIED count; individual overflow NOT VERIFIED | Migrate chrome-level `md:` to `desktop:` |
| UX-15 | MEDIUM | `DESIGN-PORT-PLAN.md` misreports the shipped Sidebar and the dual-label primitive (§6) | §6 | VERIFIED | Rewrite §Phase 1–2 to the merged reality |
| UX-16 | LOW | Login: "Remember this device" toggles state that is never used; toast-only validation; 20px icon target; no h1 | `screens/auth/Login.tsx:44, 51-53, 68, 102, 150-158` | VERIFIED (lives in commit `805b98d`, landed mid-review) | Wire `remember` to token persistence or remove it; inline errors with `aria-invalid`; h1 |
| UX-17 | LOW | `"The": ""` empty translation; fragment keys used to assemble sentences | `ar-overrides-2.ts:755`; §4.5 | VERIFIED | Whole-sentence keys |
| UX-18 | LOW | Three dual-label mechanisms (Bilingual 52 files, tPair 9, BiLabel 2) with different SR behaviour; `Bilingual` drops the Arabic line in English sessions unless `ar` is passed | `Bilingual.tsx:11-21, 64-67`; `BiLabel.tsx` | VERIFIED | Pick one (BiLabel's prop-key + `aria-hidden` sub-label model) and migrate |
| UX-19 | LOW | Duplicate or dead primitives: `PageHeader` ×2 (`ui/PageHeader.tsx`, `shell/AppShell.tsx:221`); `Breadcrumbs` (12 files) vs `BreadcrumbNav` (2); `registry/registryShared.tsx` (unimported duplicate of `registry-shared.tsx`); `Tooltip` and `Popover` (0 importers, with an RTL centring bug); five dashboard screen files | grep counts in §3 / §4.6 | VERIFIED | Delete or merge |
| UX-20 | LOW | Sidebar branch control shows a ChevronDown on a plain link and on a non-interactive div (it suggests a menu that does not exist); it shows "Branches", not the branch | `shell/Sidebar.tsx:94-115` | VERIFIED | Drop the chevron until a switch exists; show the branch name once the session carries it |
| UX-21 | LOW | `--text-faint` is 2.48:1 in light mode and used for text and placeholders | `colors.css:56`; `GlobalSearchPalette.tsx:462` | VERIFIED | Use `--text-muted` for any readable text |
| UX-22 | LOW | Chart tokens `--chart-2/3/5` are <3:1 on white and `--chart-1` <3:1 on the dark card; not re-themed | `colors.css:72`; `contrast.log` | VERIFIED | Dark chart ramp; label series directly |
| UX-23 | LOW | Marketing sites use three palettes, none matching the product tokens; `sites/salisauto` still has the pre-Phase-0 dark ramp; `site/` and `salisco-next` have no claims gate | §4.9 | VERIFIED | Point the static site at `tokens.json`; extend `check-claims` |
| UX-24 | LOW | Repository hygiene affecting UI review: ~45 junk untracked files named like shell fragments in `app/`, `server/` and the root | `git status --short` | VERIFIED | Owner to delete (I did not) |

---

## 6. Record versus code

| Record says | Code says |
|---|---|
| `DESIGN-PORT-PLAN.md:21` and `colors.css` comment: tokens at `project/ds/salis-auto/tokens.json` | File is at `project/workshop-flow/ds/salis-auto/tokens.json`; `project/ds` does not exist |
| `DESIGN-PORT-PLAN.md:19, 22`: "75 screens", canvas "zero registry entries reference it" | Gate: 72 deliverables (`check-design-coverage.mjs:8-36`); 40 registry entries point at `workshop-flow/` |
| `DESIGN-PORT-PLAN.md` §Phase 1: Sidebar stays on `useSession().nav`, count badges "not drawn", branch shows `nameAr`/`name`/`city` with the chevron omitted | `Sidebar.tsx:6, 11-15` reads `data/design-nav.ts`; `CountBadge` drawn from `item.count` (`:140-160`); branch control is the static label "Branches"/«الفروع» with a ChevronDown (`:99-101`) |
| `DESIGN-PORT-PLAN.md` §4: `BiLabel` is the dual-label primitive the port ships on | 2 consumers. Sidebar, WorkflowStepper and the stage screens use `Bilingual` / `tPair`. The merge `1cb5057` kept main's versions of `WorkshopInspection.tsx` (last commit `bf0dae0`), `WorkshopEstimate.tsx` (`1480111`) and `Sidebar.tsx` (`1480111`, then `805b98d`), so the branch commits `373b7cd`, `9486b07` and `444b1df` describe code that is not in the tree in that form (`git diff --stat 373b7cd HEAD -- …WorkshopInspection.tsx` = 402+/422−) |
| `DESIGN-PORT-PLAN.md` §Phase 2: "12 of 12 RESOLVED"; TechBoard → `TechnicianManagement`; TechMyJobs → `TechnicianAppHome` | Gate `REGISTRY_ALIAS` maps TechBoard → `Service-Bay-Dashboard` (`check-design-coverage.mjs:186`) and has no TechMyJobs alias; both still incomplete |
| `DESIGN-PORT-PLAN.md` §2.2 / §2.3: CustomerPay → `CustomerApp.Wallet`, CustomerBooking → `CustomerApp.Appointments`, ProfitLoss → `FinancialStatements`, RevenueReport net-new | Gate aliases: `CustomerApp.Orders`, `CustomerPortal.Booking`, `Profit-Analysis`, `SalesReports` |
| `project-control/design-port/HANDOVER-ORCHESTRATION.md:34`: "Ledger 53 of 72; 19 screens ported" | 40 ported, ledger 32 (`COVERAGE.json`, gate run) |
| Git history `8aad95d` "Phase 2 progress — 7 of 12" | Superseded in the file by "12 of 12" (`DESIGN-PORT-PLAN.md:386`); the gate counts 10 of the Phase 2 twelve done (CheckIn, Inspection, Estimate, JobCards, JobCardDetail, QualityCheck, Delivery, AppointmentsCalendar, BookAppointment, Arrivals); TechBoard and TechMyJobs are not |
| `MVP-16-OPEN-WORK.md` §6: `check-i18n` "6542/6542"; `DESIGN-PORT-PLAN.md` §1: "6619 of 6680" | 7,504 of 7,504 today |
| `docs/A11Y_AUDIT.md` §6: contrast "ratcheted, not fixed" per screen | `BASELINE.json` `axeColourContrastNodes: {}` and `a11y-inventory.spec.ts:16-18` "zero … colour contrast included". The doc is stale, and the zero holds only for light English first paint (UX-06) |
| `docs/DESIGN_SYSTEM.md` §3 / §7: `lint:css` and `lint:a11y` "advisory, not in gates" | They are CI steps (`ci.yml:113, 116`), though still outside `npm run gates` |
| `docs/DESIGN_SYSTEM.md` §7: "no documented dark mode position" | Dark mode is fully tokenised (`colors.css:85-110`) and designed on the canvas |
| `docs/MOBILE_RESPONSIVE.md` §7: "No automated coverage at 768/820/834"; `docs/I18N_RTL.md` §7 | `e2e/tablet.spec.ts` (8 tablet viewports) and `rtl-layout.spec.ts` exist and are wired (main-only, `ci.yml:654-721`) |
| `docs/I18N_RTL.md` §2: LOOKUP is "three files" incl. `ar-overrides.ts` | Overrides are split into `ar-overrides-1/2/3.ts` (`ar-overrides.ts` has 0 entries; lazy shards) |
| `docs/I18N_RTL.md` §5: "Western Arabic numerals throughout" | 148 catalogue entries carry Arabic-Indic digits (UX-09) |
| Registry: `tablet: DONE` ×464, `arabic: VERIFIED` ×464, `rtl: VERIFIED` ×464 | Derived from CI step presence (`build-registry.mjs:1668-1682`), not from a stored run; no run artefact is in the repo |
| Root `DESIGN.md` ("SALISCO Design System": `#0B63E5`, silver, `#F26522`, Plus Jakarta / Cairo) | The product uses `#0A5ED7` / `#F97316` / navy, Inter / Montserrat / Noto (`typography.css`). `DESIGN.md` describes the marketing site only, and its name invites confusion |
| `docs/A11Y_AUDIT.md` §1 lists 6 rules | `check-a11y` now runs 8 (adds `button-type`, `motion-reduce`) |

---

## 7. Status of previously listed open items in this lane

| Item (2026-11-10 position / audit) | Status | Evidence |
|---|---|---|
| B2: register the 16 routed screens | **Changed: 11 of 16 now registered** (Quotes, Quote-New, Daily-Close, Report-Export, Notification-Settings, System-Status, Blocked-Work, Reception-Queue, Floor-Board, GatePass, Claim-Settlement). **Still missing: Inbox, Observability, Part-Detail, Parts-Quotes, Goods-Receipt** | registry lookup (§2) |
| B3: localise server errors at the edge | **Open** | UX-05 |
| C3: success states (85 of 439) | **Changed number, same problem**: 93 DONE of 464, and the metric itself is unreliable (UX-08) | registry; §4.4.1 |
| C1 (lane part): states + Arabic/RTL + a11y for DATA_BACKED screens | **Open**: UX ratchet keys are 0, but Arabic/RTL/tablet "VERIFIED" are wiring-derived and dark/Arabic axe has never run | §2, §4.3 |
| Audit 03 #4: merge deleted `BiLabel` and reverted ported screens | **Changed**: `BiLabel.tsx` is back (2 consumers). The stage screens remain main's versions, so the branch's port commits are still not the shipped code | §6 |
| Audit 03 #5: 131 type classes emit no CSS | **Closed**: `fontSize` extension `tailwind.config.js:108-116` (type-scale utilities, #264) | VERIFIED by reading config; build output NOT VERIFIED |
| Audit 03 #9: dual labels cover 32% of headings | **Open**: three mechanisms remain (UX-18); not re-measured per heading | §4.5 |
| Audit 03 #10: 120 `rgba()` brand literals bypass the gate | **Open**: 137 `rgba(`/`rgb(` occurrences in `app/src` (`grep -rn "rgba\?(" … | wc -l`); check-tokens does read `rgb()` (`check-tokens.mjs:120-126`), so coverage of the gate itself was not re-adjudicated | count VERIFIED; per-literal theme behaviour NOT VERIFIED |
| Audit 03 #6: no focus move / title on navigation; #7: photo annotation keyboard dead end; #8: CheckIn loading drops frame | **NOT VERIFIED** (not re-examined in this pass) | — |
| Audit 03 "19 of 72" ledger | **Changed: 40 of 72** | gate |

---

## 8. What remains

1. **(M)** CI job for the four quadrant projects, plus making the gate read a run result. Blocks every "swept" claim (UX-01).
2. **(M)** Contrast fixes at token level: orange-ink for orange text, themed accent text for dark, field boundary ≥3:1, dark chart ramp. Then a `dark-ar` axe inventory run with `wcag22aa`. Blocks AA conformance (UX-02/03/04/06/22).
3. **(M)** Error localisation: code-keyed messages, an `ErrorState` that never shows raw server English. Blocks the Arabic-first promise (UX-05).
4. **(S)** Register the 5 routes and add the alias pairs for the 13 uncounted screens. Lowers the ledger to about 19 owed without drawing anything (UX-07).
5. **(L)** Port the 19 not-started boards in the §4.1 order. The GP-MVP-03 parts chain (PurchaseOrder, PartsRequest, Suppliers, SupplierBills) and the money screens (Invoices, InvoiceDetail, RecordPayment, Receivables) come first; SignIn, VerifyCode and WorkshopSetup follow (WorkshopSetup is blocked on the registration-schema decision).
6. **(M)** Arabic catalogue pass: digits, glossary and terminology, empty and fragment keys, "Workshop delivery"/«توصيل» corrections (UX-09/10/17).
7. **(S)** RTL icon mirroring and the bare-locale calls (UX-11/12).
8. **(S)** GlobalSearchPalette focus trap; Login fixes (UX-13/16).
9. **(M)** Consolidate the dual-label mechanisms and the duplicate primitives (UX-18/19).
10. **(M)** `md:` → `desktop:` migration on chrome (UX-14).
11. **(S)** Rewrite `DESIGN-PORT-PLAN.md` §1/§Phase 1–2 and the stale handovers to match the code (UX-15, §6).
12. **(M)** Marketing sites: token alignment and claims gate coverage (UX-23).

---

## 9. Coverage statement

**Examined.**

- The briefing, and every document named in the brief: `DESIGN.md`, `DESIGN-PORT-PLAN.md` (all 568 lines), root `NET-NEW-SCREENS-DECISION.md`, `MVP-16-OPEN-WORK.md`, `docs/DESIGN_SYSTEM.md`, `docs/I18N_RTL.md`, `docs/A11Y_AUDIT.md`, `docs/MOBILE_RESPONSIVE.md`, the four `.claude/agents/salis-*` files, `VERIFIED_CLAIMS.md`.
- In `project-control/design-port/`: `PORTED.json`, `COVERAGE.json`, and `PLAN.md` lines 1–330 in full, with headings for the rest.
- All 5 token CSS files and `tokens.json`; `tailwind.config.js`; `index.css` (lines 1–130 and 270–300); `PreferencesProvider.tsx` (lines 90–292); `Bilingual.tsx`; `Sidebar.tsx` (full); `design-nav.ts`; `Login.tsx` (full).
- `States.tsx` `ErrorState`, plus the focus-related parts of `Modal`, `Drawer`, `Popover`, `Tooltip`, `GlobalSearchPalette`, `Toast` and `Input`.
- `Money.tsx`, `lib/format.ts` (grep), `check-design-coverage.mjs` (full), and the write-paths of every script I ran.
- `playwright.config.ts` projects; the relevant `ci.yml` jobs; `e2e/quadrants/CheckIn.spec.ts` and `CustomerBooking.spec.ts` (full), with all 40 specs scanned.
- All 77 board base names. The 12 desktop boards listed in §4.2, by text extraction, plus the head of `CheckIn.dc.html`.
- All 76 MVP-journey screen references, by scan. The full dictionary (15,806 entries): term counts, the digit scan and a 100-string sample.
- The three marketing sites: README files, last commits, palette and claims grep, and the `sites/salisauto/check.mjs` run.

**Commands run:** `check-tokens`, `check-i18n`, `check-a11y`, `lint:css`, `lint:a11y`, `check-design-coverage` (plain and `--verbose`, never `--update`), `check-ux`, `check-claims`, `sites/salisauto/check.mjs`. All are read-only (I checked each script's write paths first).

**Not run:**

- `audit-arabic`. It needs `npm run build`, which writes `app/dist` and the service worker into the repository, and a preview server.
- Any Playwright or vitest suite, and `gates` or `registry`. These were forbidden or owned by other lanes.

**Not examined, and why:**

- **Visual fidelity in a browser** (excluded by the brief). Mobile, `.Dark` and `.Tablet` boards were not text-diffed; only desktop boards were.
- **The remaining 28 ported screens' boards** (12 of 40 spot-checked).
- **`WAVE-0.md`** (2,182 lines). Only grep hits were read, so claims in it were not individually verified.
- **`BRIEFS-next-10.md` and the HANDOVER-* files** beyond grep.
- **Technician and customer mobile shells, and the call-centre console**, beyond their quadrant specs.
- **Per-screen keyboard order and heading hierarchy** across all 627 screen files. Only spot checks were made.
- **The 2026-11-10 audit items #6, #7 and #8.**
- **The native Capacitor shells.**
- **Whether CI actually ran green on `main` for the tablet, RTL and axe-inventory jobs.** Reading the run history needs the GitHub API, which belongs to another lane, so there is no run evidence here.
- **Which marketing site is live.** Checking would mean contacting deployed hosts, which the briefing forbids.

**Sampled:**

- Arabic copy: 100 of 15,806 entries, every 158th key in sorted order (`arabic-sample-100.txt`).
- Fidelity: 12 of 40 ported screens, plus PurchaseOrder, Invoices and SignIn, which are not ported.
