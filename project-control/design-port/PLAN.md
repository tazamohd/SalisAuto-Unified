# Design port — the plan for the remaining 69 screens

**Written 2026-11-03**, from a review of the branch at `0d06fe2`. This file is **committed on
purpose**: the effort's first plan lived at `/root/.claude/plans/…` in a session container, was
never committed, and went with the container. WAVE-0 records that loss and that the 21-stream
breakdown died with it. This is the replacement, and it is rebuilt from what the first three ported
screens actually taught rather than from memory of the old one.

- **Ledger**: `WAVE-0.md` in this directory — what happened, screen by screen. Read it second.
- **This file**: what is left, how it is grouped, in what order, and what will bite.
- **Branch**: `claude/design-implementation-69zk0o`, PR #232.

> **Read the ledger's own warning first.** Four of WAVE-0's claims have now proved wrong on
> inspection (§7 below). Re-verify any claim here that would block or redirect work before building
> on it. That includes this file.

---

## 1. Verified status

Measured, not recalled — from `app/` at `0d06fe2`:

| | |
|---|---|
| Screens on the canvas | **72** (derived by the gate; it fails loudly if this stops being 72) |
| Ported and swept | **5** — JobCards, JobCardDetail, CheckIn, Inspection, Estimate |
| Still owed | **67**, ledger `COVERAGE.json` at 67 |
| Gates | `npm run gates` exit 0, thirteen links |
| Tokens | 0 forbidden, 0 drift, 3 inline (baseline untouched) |
| i18n | 6,698 of 6,698 unique literals covered |
| Tests | 312 files, **6,006 passed, 0 failed** — no expected failure remains |
| Quadrant sweeps | 156 passed across the five ported screens (Inspection 40, Estimate 28) |
| Entry bundle | **294.7 kB of 300 kB — 5.3 kB of headroom** (see §8, this is the sharpest risk). Inspection moved it not at all; Estimate added 0.1 kB. |

No ratchet has been raised. `BASELINE.json` has not been edited. `COVERAGE.json` has only ever been
lowered by `check-design-coverage -- --update`.

---

## 2. The 69 are not one kind of work

This is the finding that shapes everything below. *(Counts re-reconciled by T5 to 5 ported + 40 A + 13 B + 4 C + 10 D = 72, after the class D re-read.)* The gate reports 59 of the 69 as
`no registry entry`, which reads as "this screen does not exist yet" and is **mostly not that at
all** — it is the canvas and the registry disagreeing about names. Classifying them properly:

| Class | Count | What a screen in it needs |
|---|---|---|
| **A — reskin-only** | 40 | An app screen exists with its RBAC module, a `dataSource` and all four states already resolved. Needs: alias entry (where the names differ) → reskin both compositions → quadrant spec → `PORTED.json` → lower the ledger. **Nothing else.** |
| **B — reskin + fill a gap** | 13 | As A, but the registry entry is missing a `dataSource`, a state, or its RBAC module, so that has to be earned in the same change. |
| **C — identity undecided** | 4 (owner) | A plausible app screen exists but which one is a judgement call, and two canvas boards sometimes compete for the same entry. Must be settled before any code. |
| **D — net-new** | 10 | No app screen exists under any plausible name. Per P5's standing finding, the `uxRatchet` keys at zero mean a net-new screen **cannot be scaffolded** — it must ship fully built and swept or not at all. These are the expensive ones and they need an owner decision about scope. |

**Class A is the bulk, and it is cheap.** That is the good news in this review: most of the
remaining port is reskinning screens that already satisfy every non-design prerequisite the gate
checks.

### Class A (40 after T5) — reskin-only

Listed as `canvas name → registry name`. Where the two differ, an alias entry is needed in **both**
maps (§5, step 1).

```
AppointmentsCalendar → AppointmentCalendar   Inventory            → Inventory
BankRecon            → BankReconciliation    InvoiceDetail        → InvoiceDetail
CallScreen           → CallCenter            Invoices             → Invoices
Campaigns            → Campaigns             LeaveRequests        → Leave-Requests
Claims               → Insurance-Claims      Main                 → Dashboard      ✓ (T3)
CustomerBooking      → CustomerPortal.Booking PartsRequest        → PartsNetwork.SendRequest
CustomerHome         → CustomerApp.Home      PayrollPrep          → Payroll-Management
Customers            → Customers             ProfitLoss           → Profit-Analysis
Delivery             → WorkshopDelivery      PurchaseOrder        → PurchaseOrder
Estimate             → WorkshopEstimate ✓    QualityCheck         → WorkshopQC
Expenses             → Expenses              ReportsHome          → Reports
Inbox                → (owner, see class C)  Reviews              → Customer-Reviews-Ratings
Inspection           → WorkshopInspection ✓  SettingsHome         → Settings
SettingsTemplates    → Templates             Staff                → Staff-Directory (T5)
SettingsZatca        → ZATCA-Settings        Suppliers            → Suppliers
TechMyJobs           → Technician-Portal-My-Jobs
TechnicianProfile    → Technician-Management (`?tech=`)
VehicleProfile       → VehicleDetail         Vehicles             → Vehicles
```

**Correction (T3, 2026-11-03):** `Main` was listed here as `→ Dashboard-Main`. That was wrong:
`Dashboard-Main` (`/dashboard-main`) has no `designSource` and no board resolves to it. The entry
the boards resolve to is `Dashboard` (`/dashboard`, `project/Dashboard.dc.html`), via
`CANVAS_NAME`'s `Dashboard → Main` for the desktop stem and its own stem for
`Dashboard.Mobile.dc.html`. `Main → Dashboard` is now in `REGISTRY_ALIAS` and the screen is ported.

**Confidence**: the five pilot screens (`Main`, `Inspection`, `Estimate`, `QualityCheck`,
`Delivery`) are confirmed by route and component. The rest are my judgement from name and route
overlap and **must be confirmed at port time** — step 1 of the recipe. Several are shaky on purpose:
`SettingsTemplates → Templates`, `VehicleProfile → VehicleDetail`, `CallScreen → CallCenter`,
`PartsRequest → PartsNetwork.SendRequest`.

**After T5:** `✓` marks a screen now ported (5 in all, with JobCards, JobCardDetail and CheckIn). `Inbox → ApprovalInbox` was wrong and is gone: `ApprovalInbox` is `Approvals`' screen, and `Inbox` is an owner question — see *Class C — resolved*. `Approvals`, `FleetAccount`, `Receivables` and `TechBoard` joined this class from C, making it 35.

### Class B (13 after T5: these 4 + the 5 carve-outs under B′ + 4 from the class D re-read) — a gap to earn as well

| Canvas → registry | What is missing |
|---|---|
| ✓ `CustomerProfile → CustomerDetail` | **Corrected at port time — was `CustomerApp.Profile`, wrong.** The board is the staff-side profile: it sits in the canvas's "Customers & vehicles" section, imports the Sidebar with `active="customers"`, crumbs Customers / name, and carries "+ New job card" and an internal note "not shown to customer". Ported to `/customer-detail` (module `customers`). BOARD-012 (2026-12-28) added what the board draws and the port had no data for: the tier, the service suggestion, declined work, the notes tab and the consent panel, the last to read only. |
| `RepairGuide → AR-Repair-Guide` | no `dataSource`; loading, empty, error states owed |
| `SignIn → Login` | no RBAC module; no `dataSource`; three states owed (a sign-in screen may legitimately be `N/A` for several — decide, don't force) |
| `FleetPortal → PublicPortal.Fleet` | flagged `CONTENT_ONLY`; no RBAC module, no `dataSource`, three states owed. **Also contradicts WAVE-0** — P5 listed FleetPortal as net-new; it exists. Confirm it is the same screen the board draws before reskinning it. |

### Class C — resolved (T5, 2026-11-03): fifteen identities read, four left to the owner

Each row was settled by reading the board's own `<title>`, breadcrumb, `<h1>`, primary action and
`renderVals` fixtures (desktop board; the mobile board is the same screen) against the candidate
screen's component, its `t('…')` strings and its registry entry. String similarity was not used to
decide anything. Verdicts: **A** = reskin an existing registered screen (alias pair below, now in
both maps); **B′** = the screen exists as an in-screen modal or drawer of another entry, so it
needs its own route and registry entry carved from that component (class B, below); **D** = net-new;
**owner** = cannot be settled by reading, the question is in the last column.

| Board | The board's own evidence | Candidate (component, route) | Verdict | Why |
|---|---|---|---|---|
| `Approvals` | "الموافقات · Approvals"; crumb Dashboard / Approvals; Approve, Reject with mandatory reason; fixtures: discount 8 % over the 5 % advisor limit, PO 12,600 over 10,000, stock adjustment, refund after close, credit-limit raise, leave | `ApprovalInbox`, `/approval-inbox` (`workshop/ApprovalInbox.tsx`: "Everything waiting on your signature", "Above my limit", reject reason) | **A** | Same job, same data: a mixed queue of items above someone's delegated limit, approved or rejected with a reason. |
| `BookAppointment` | "حجز موعد · Book an appointment"; crumb Appointments / New booking; Confirm booking; fixtures: services (periodic, oil, brakes, A/C, tyres, inspection), a week of days, 30-min slots | `AppointmentForm` modal opened from `AppointmentCalendar` (`/appointment-calendar`) | **B′** | The staff booking form exists only as a modal of the calendar; the board is that form as a page and links back to `AppointmentsCalendar`. |
| `ClaimDetail` | "Claim CLM-26-00214"; crumb Insurance claims / CLM-…; requested vs approved lines, payment split, timeline; Reject response, + Supplement | `ClaimDetail` drawer inside `InsuranceClaims` (`insurance/InsuranceClaims.tsx:279`, `/insurance-claims`) | **B′** | The detail is real (timeline, approve/reject/pay, supplements) but lives inside the `Claims` entry; two boards cannot share it, so it needs its own route. |
| `ClaimSubmit` | "مطالبة جديدة · New insurance claim"; crumb Insurance claims / New claim; Save draft, Submit to insurer; fixtures: Najm report no., 8 mandatory photo angles, estimate lines | `SubmitClaim` modal inside `InsuranceClaims` (`InsuranceClaims.tsx:674`) | **B′** | Same shape as `ClaimDetail`. The Najm number is typed from the printed report (G-09); nothing calls Najm. |
| `CustomerPay` | "Invoice & payment"; customer-app tab bar (Home, Bookings, Invoices, Account); methods mada, Apple Pay, STC Pay, pay at counter; Pay now; receipt + rating | `CustomerApp.Orders` (`/customer-app/orders`, has the G-16 "Pay online" 503) · `Customer-App-Payments` (`/customer-app-payments`, inside the staff `AppShell`) · `CustomerApp.Wallet` | **owner** | Is `CustomerPay` a reskin of `CustomerApp.Orders`' invoice card (the only customer-shell screen that already answers Pay online with `GovAccessNotConfigured`), of `Customer-App-Payments` (right purpose, wrong shell), or a new single-invoice route? Whichever it is, the online methods stay G-16-refused and only "pay at the counter" is real. |
| `FleetAccount` | "شركة النخبة لتأجير السيارات · Fleet account"; crumb Customers / company; fleet vehicles, auto-approve limit, contract; Statement, Plan maintenance | `FleetContract`, `/fleet-contract?id=` (`registry/FleetContract.tsx`: one fleet's contract, assigned vehicles, active jobs, service history) | **A** | One fleet customer's page with its vehicles and contract. The auto-approve limit has no column anywhere in `schema.ts`; that is a port-time "data cannot hold" item, not an identity question. |
| `FleetPlan` | "صيانة جماعية · Bulk maintenance"; crumb fleet / Bulk maintenance; due vehicles by odometer and date, a day with bay capacity, books N appointments | none — `Predictive-Maintenance` predicts one vehicle's next service, it books nothing | **D** | Nothing in the app books several vehicles of one fleet into one day against bay capacity. |
| `InspectionTemplates` | "قوالب الفحص · Inspection templates"; sidebar inspections; templates (60-point, pre-trip, pre-purchase, insurance intake) with sections and typed items (mm measure, tri-state, text + photo); Save, New | `Vehicle-Checklist` (`/vehicle-checklist`) owns `checklist_templates` — flat points, no sections, no answer types, not read by `WorkshopInspection`, whose 22 points are the hard-coded `CATEGORIES` | **owner** | Is this the template half of `Vehicle-Checklist` (reskinned, flat points only), or net-new templates that would drive `WorkshopInspection`? The second changes what an inspection covers, which WAVE-0 (*The checklist is deliberately NOT the boards'*) already ruled a product decision. |
| `NewCustomer` | "عميل جديد · New customer & vehicle"; crumb Customers / New customer; duplicate-mobile resolution, plate, VIN decode; Open profile, Check in now | `CustomerFormModal` opened from `Customers` (`registry/Registries.tsx:163`), composed with `VehicleFormModal` | **B′** | Customer creation is the `Customers` screen's modal; the board makes it a page that also adds the vehicle. |
| `NotificationSettings` | "إعدادات التنبيهات · Notification settings"; crumb Approvals / Notifications; per-event × channel (app, mail), quiet hours; Save | none — `GET/PUT /notification-preferences` exists (`server/src/routes/push.ts:196`, push on/off per category) but no app screen reads it; `User-Settings` holds name, language, theme | **D** | No screen; the server stores push-only per category, so mail and quiet hours have no column either. |
| `RecordPayment` | "تسجيل دفعة · Record payment"; crumb Invoices / INV-… / Payment; split across mada, Apple Pay via terminal, cash, transfer, customer credit; partial allowed | `RecordPaymentModal` (`finance/RecordPaymentModal.tsx`), opened from `InvoiceDetail` and the invoice row actions | **B′** | The desk-side payment record exists (`POST /invoices/:id/payments`) as a modal; the board is it as a page. Card methods here are recorded, not charged, so G-16 is not involved. |
| `Receivables` | "الذمم المدينة · Receivables"; crumb Invoices / Receivables; aging buckets 0–30 / 31–60 / 61–90 / 90+, corporate accounts with credit terms; Hold credit, Statement | `Accounts-Receivable`, `/accounts-receivable` (`accounting/AccountsReceivable.tsx`: outstanding invoices from `invoices`) | **A** | Same screen. Its header already says the server has no aging split and the schema has no credit terms or hold — port-time gaps, not identity. |
| `ReportExport` | "تصدير وجدولة · Export & schedule reports"; crumb Reports / Export; six fixed reports, xlsx/pdf/csv, once/daily/weekly/monthly, email recipients | none — `Data-Import-Export` is CSV of collections; `CustomReports` saves definitions (`saved_reports`) but schedules and mails nothing | **D** | No scheduled or mailed report exists anywhere in `server/src`. |
| `SettingsRoles` | "المستخدمون والصلاحيات · Users & roles"; crumb Settings / Roles; "14 roles in the system, 7 used here"; per-role view/create/edit/approve matrix, discount limit; Save, New role | `Role-Management` (`/role-management`, role list + live staff counts) · `RolesPermissions` (`/roles-permissions`, the per-role matrix + approval limit; superadmin module, no `dataSource`, three states MISSING) | **owner** | The board is both screens in one and draws them editable, while `PERMS` is a compiled matrix with no per-tenant edit. Which entry carries the board (the other keeps the old design), and is per-tenant role editing in scope? |
| `TechBoard` | "الفنيون والمنصات · Technicians & bays"; bays busy of 6 (car, technician, blocked-on-parts), technicians with time on current job, unassigned queue; Assign | `Service-Bay-Dashboard`, `/service-bay-dashboard` (`workshop-ops/ServiceBayDashboard.tsx`: "which car is in which bay, read from the live job cards", technician per bay, out of service) | **A** | The board's data is live job cards per bay, which is exactly this screen. `TechnicianSchedule` was the other candidate and is rejected: it groups *appointments*, which the board never draws. |

**The `Inbox` / `Approvals` collision, resolved by reading.** `Inbox.dc.html` is "المحادثات ·
Inbox — WhatsApp, app, calls and email in one place": a conversation list, a thread, and customer
context (pay link, inspection photos). It draws no approval at all. `Approvals.dc.html` is the
approval queue and matches `ApprovalInbox` on every axis. So **`Approvals → ApprovalInbox` is
right and the class A row `Inbox → ApprovalInbox` was wrong**; it is removed from class A. `Inbox`'s
nearest screen is `Chat` (`/chat`, `support/Chat.tsx`), whose threads are staff-authored only, have
no channel, and which a customer cannot post to — and two-way WhatsApp/SMS is **G-18**, outbound
only. So `Inbox` joins the owner list: *reskin `Chat` to the Inbox board showing only the
platform's own threads (no WhatsApp, email or missed-call rows), or hold `Inbox` as net-new until
inbound messaging exists?*

**The rest of class A, checked for the same shape.** With the four new pairs and class B added,
no registry name is the target of two canvas boards any more; every target exists in
`MASTER_REGISTRY.json`. The four flagged entries were read at title/crumb/action level only:
`SettingsTemplates` is "Message templates · WhatsApp & SMS" (consistent with `Templates`),
`VehicleProfile` is one vehicle's page (consistent with `VehicleDetail`), `CallScreen` is "Incoming
call" (consistent with `CallCenter`, and gated on G-17), `PartsRequest` is a job card's parts request
sent out for quotes (consistent with `PartsNetwork.SendRequest`). None is a collision; none was read
against its component, so each still gets step 1 of the recipe at port time.

**Alias pairs, now in both maps** (`check-design-coverage.mjs` `REGISTRY_ALIAS`, canvas → registry;
`build-registry.mjs` `CANVAS_NAME`, registry → canvas, inert until the screen is in `PORTED.json`):
`Approvals ↔ ApprovalInbox`, `FleetAccount ↔ FleetContract`, `Receivables ↔ Accounts-Receivable`,
`TechBoard ↔ Service-Bay-Dashboard`. The five B′ carve-outs need no alias: register the new entry
under the canvas name.

**Re-reconciled to 72** (5 ported: JobCards, JobCardDetail, CheckIn, Inspection, Estimate):

| Class | Count | Members that moved |
|---|---|---|
| ported | 5 | + Inspection, Estimate (were counted in class A) |
| A | 35 | 34 − Inspection − Estimate − Inbox + Approvals, FleetAccount, Receivables, TechBoard |
| B | 9 | the original 4 + B′ BookAppointment, ClaimDetail, ClaimSubmit, NewCustomer, RecordPayment |
| C (owner) | 4 | CustomerPay, InspectionTemplates, SettingsRoles, Inbox |
| D | 19 | the original 16 + FleetPlan, NotificationSettings, ReportExport |
| **total** | **72** | 5 + 35 + 9 + 4 + 19; owed 67 = ledger 67 |

*That table is the class C pass alone. After the class D re-read below, the split is 5 + 40 A + 13 B + 4 C + 10 D = 72.*

### Class B′ — carved out of an existing screen (5, counted in class B)

| Canvas board | Component today | Parent entry | RBAC module it would reuse |
|---|---|---|---|
| `BookAppointment` | `workshop/AppointmentForm.tsx` | `AppointmentCalendar` | `appointments` |
| `ClaimDetail` | `ClaimDetail` in `insurance/InsuranceClaims.tsx` | `Insurance-Claims` | `insurance` |
| `ClaimSubmit` | `SubmitClaim` in `insurance/InsuranceClaims.tsx` | `Insurance-Claims` | `insurance` |
| `NewCustomer` | `registry/CustomerForm.tsx` (+ `VehicleFormModal`) | `Customers` | `customers` |
| `RecordPayment` | `finance/RecordPaymentModal.tsx` | `InvoiceDetail` | `payments` |

Precedent for a route per detail/create view is `JobCardDetail`, `InvoiceDetail`, `InvoiceCreate`,
`CustomerDetail`. The alternative — folding the stem into its parent through `STEM_ALIAS` — would
change the gate's `EXPECTED = 72` and is not taken without the owner. Each carve-out ships as a
whole screen (route, barrel line, `routes/index.tsx` line, RBAC module, four states, sweeps) in one
change, like any other screen; the modal stays where it is for its parent until then.

**Found on the way, not fixed (out of scope):** `Appointments`' "New Appointment" button
(`registry/Appointments.tsx:121`) has no `onClick`; only the calendar opens `AppointmentForm`.

### Class D (10 after T5) — no app screen exists

`Arrivals`, `ClaimSettlement`, `CustomerEstimate`, `CustomerJob`, `DailyClose`, `FleetInvoice`,
`GoodsReceipt`, `PartDetail`, `PartsQuotes`, `QuoteNew`, `Quotes`, `RevenueReport`, `ShiftRoster`,
`SupplierBills`, `VerifyCode`, `WorkshopSetup`.

**Plus three from class C (T5):** `FleetPlan`, `NotificationSettings`, `ReportExport`. **Minus nine** that the T5 re-read moved to A or B (*Class D re-read*, below): 10 in all.

**P5 said six. It is about sixteen.** P5's list was `DailyClose`, `GoodsReceipt`, `FleetInvoice`,
`FleetPortal`, `PartDetail`, `WorkshopSetup` — and it was wrong in both directions: `FleetPortal`
exists (class B), and ten more screens have no entry than it recorded. Correcting this matters
because P5's conclusion rides on it: a net-new PRODUCT screen counts against `placeholderRoutes`,
and `uxRatchet` holds `screensWithoutRbacModule`, the three `…StateMissingOnDataBacked` keys,
`successStateOwed`, `axeUnswept`, `tabletUnverified` and `arabicUnverifiedProduct` **all at zero**.
So each of these sixteen needs a component, a domain-barrel line, a line in `routes/index.tsx`, a
route source, an RBAC module, all four states, and axe/tablet/Arabic sweeps — a fully built and
swept screen. There is no "scaffold now, build later" state this repo permits, by design.

**This is the decision that should be taken before the fan-out, not during it:** sixteen built-from-
nothing screens is a different project from fifty-three reskins. They may be out of scope for the
port, or their own wave.

### Class D re-read (T5, at the orchestrator's request): T6's nine flagged boards

T6's pack (`NET-NEW-SCREENS-DECISION.md`) confirmed class D by name only and flagged nine boards
that might already have a screen. Each was read to the same standard as class C. **Seven are not
net-new.** That pack's class D list should be cut to the ten left below.

| Board | The board's own evidence | Screen | Verdict | Why |
|---|---|---|---|---|
| `Arrivals` | "وصول اليوم · Today's arrivals"; crumb Appointments / Arrivals; per booking: arrived at, Open job; Accept / Suggest time | `Reception-Queue`, `/reception-queue` (`workshop-ops/ReceptionQueue.tsx`: "Bookings still expected today", Mark arrived, Open job card) | **B** | Same screen, but it is routed (`routes/index.tsx:620`) and has **no `MASTER_REGISTRY.json` entry**, so its gap is the entry itself. Find out why the registry build skips it before porting. "Accept / Suggest time" for online requests is a port-time data check. |
| `CustomerEstimate` | "بند إضافي · Additional item · JC-…"; no shell; Approve +529.00 incl. VAT / Decline for now; Back to tracking | `EstimateApproval` (`public/EstimateApproval.tsx`, the token-link customer approval: Approve, Decline, OTP, typed signature) | **B** | The customer-facing approval exists as a public route with **no registry entry**. `CustomerApproval` (`/customer-approval`) is rejected: it runs in the staff `AppShell`. |
| `CustomerJob` | "تتبع الخدمة · Service tracking · JC-…"; customer side; stage timeline checked in → inspection → estimate approved …; Review item | `CustomerApp.ServiceTracking`, `/customer-app/service-tracking` (customer shell, `jobs`) | **A** | Same screen, same shell family as `CustomerHome → CustomerApp.Home`. |
| `PartsQuotes` | "عروض الموردين · Supplier quotes" for PR-26-00318; compare suppliers on price, origin, delivery, warranty; Create PO, Counter-offer | `PartsNetwork.Quotations`, `/parts-network/quotations` ("Compare quotes received from the network", Accept & Order) | **A** | Same job. It pairs with `PartsRequest → PartsNetwork.SendRequest`. Counter-offer is a port-time data check. |
| `RevenueReport` | "تحليل الإيرادات · Revenue analysis", month to date, excl. VAT; revenue by service line with mix; Export Excel | `SalesReports`, `/sales-reports` ("Revenue reports"; "Revenue, VAT and receivable by invoice") | **A** | The only revenue report not already claimed (`ProfitLoss → Profit-Analysis`, `ReportsHome → Reports`). A per-service-line breakdown is a port-time data check; the screen sums by invoice and status. |
| `ShiftRoster` | "جدول الورديات · Shift rota", week grid per technician; Copy last week, Publish rota, approve/decline swaps | `Staff-Scheduling`, `/staff-scheduling` (`hr/StaffScheduling.tsx`: "Shift and roster planning", Draft/Publish) | **A** | Same screen. **This exposed a second class A collision:** `Staff → Staff-Scheduling` was wrong. The `Staff` board is "الموظفون · People & HR", an employee directory with iqama and work-permit expiry and Saudization. It is now `Staff → Staff-Directory` (`hr/StaffDirectory.tsx`, "Employees, departments and status", Add employee). |
| `SupplierBills` | "فواتير الموردين · Supplier bills & payments", 24,615.75 due; per bill PO · GRN, three-way match, due/overdue; Request credit note | `Accounts-Payable`, `/accounts-payable` (`supplierBills`, "Aging of open bills", Record payment) | **A** | Same screen. The three-way-match flag is a port-time data check. |
| `VerifyCode` | "رمز التحقق", code sent to +966 55…; Verify, Send via WhatsApp, then a branch picker and Continue to dashboard | `OTPVerification`, `/otpverification` (`auth/VerificationScreens.tsx`, "Enter the 6-digit code sent to") | **B** | Same screen, with the same gaps as `SignIn → Login`: no `dataSource` and three states MISSING. The branch picker and the WhatsApp resend need checking against `auth/otp.ts`. |
| `WorkshopSetup` | Steps: business details (VAT) → branch & bays → team → ready; Save & exit, Skip, Open dashboard | `Onboarding`, `/onboarding` (`auth/Onboarding.tsx`: Organization Details, VAT Number, Commercial Registration, Branch Setup, Service Bays) | **B** | Same wizard. No `dataSource`, three states MISSING. The CR number is typed, not verified (G-05 untouched). |

Alias pairs added for the five new A rows: `CustomerJob ↔ CustomerApp.ServiceTracking`,
`PartsQuotes ↔ PartsNetwork.Quotations`, `RevenueReport ↔ SalesReports`,
`ShiftRoster ↔ Staff-Scheduling`, `SupplierBills ↔ Accounts-Payable`. As with the original B rows,
none were added for the B rows; they are added when each is ported. `Staff → Staff-Directory` is
corrected in the class A list (that row was never in the maps).

**Counts after both passes:** 5 ported + **40 A** (35 + CustomerJob, PartsQuotes, RevenueReport,
ShiftRoster, SupplierBills) + **13 B** (9 + Arrivals, CustomerEstimate, VerifyCode, WorkshopSetup)
+ **4 C** + **10 D** (`ClaimSettlement`, `DailyClose`, `FleetInvoice`, `GoodsReceipt`,
`PartDetail`, `QuoteNew`, `Quotes`, `FleetPlan`, `NotificationSettings`, `ReportExport`) = 72.
The seven original D boards T6 did not flag were not re-read; they stay D on name evidence.

---

## 3. The streams are the canvas's own sections

WAVE-0 says the 21-stream breakdown died with the plan. It did not need reconstructing from
guesswork: the canvas carries **85 `title1` notes** that label vertical sections, and every board's
`y` places it under one. Collapsing them gives **20 sections covering all 72 screens** — which is
almost certainly what the lost plan's "21 streams" were.

| # | Section | Screens | Class mix |
|---|---|---|---|
| 1 | Desktop — Workshop flow | 8 | **5 done**, 3×A |
| 2 | Spare parts & inventory | 6 | 3×A, 3×D |
| 3 | Finance | 5 | 2×A, 2×C, 1×D |
| 4 | Customers & vehicles | 5 | 3×A, 1×B, 1×C |
| 5 | Customer app *(single composition)* | 5 | 2×A, 1×C, 2×D |
| 6 | Technicians & bays | 4 | 2×A, 1×C, 1×D |
| 7 | Insurance repair claims | 4 | 1×A, 2×C, 1×D |
| 8 | Fleet accounts | 4 | 1×B, 2×C, 1×D |
| 9 | Settings & admin | 4 | 3×A, 1×C |
| 10 | Appointments | 3 | 1×A, 1×C, 1×D |
| 11 | Sign-in & onboarding | 3 | 1×B, 2×D |
| 12 | Reports & analytics | 3 | 1×A, 1×C, 1×D |
| 13 | **Mini ERP** | 3 | **3×A** |
| 14 | **People & HR** | 3 | **3×A** |
| 15 | Quotations | 2 | 2×D |
| 16 | Inspections & repair guides | 2 | 1×B, 1×C |
| 17 | **Reviews & campaigns** | 2 | **2×A** |
| 18 | Inbox & call centre | 2 | 2×A by reskin, **2× blocked by data** (G-17, G-18; see §4.5) |
| 19 | Purchasing & suppliers | 2 | 1×A, 1×D |
| 20 | Approvals & notifications | 2 | 2×C |

The mixes are computed, not eyeballed, and they reconcile: 34 A + 4 B + 15 C + 16 D + 3 done = 72,
with no screen in two classes and none unclassified.

**Section 5 is half-price.** The customer-app boards are `CustomerX{,.Dark}` with **no `.Mobile`** —
they *are* the phone. The gate asks for `designMobileSource` only from a screen that has a mobile
board (its own comment says so, and the code agrees), so those five are one composition each.

**Section 1 is the exception to "sections are streams"** — it is the pilot, it is five-eighths done,
and finishing it is the next work regardless of stream order.

---

## 4. Order of work

Cheapest and highest-confidence first, so the fan-out starts from a proven recipe rather than
proving it mid-flight.

1. **Finish the pilot — section 1's remaining four.** All class A, all confirmed by route, all with
   states and `dataSource` already resolved. ~~`Inspection` first~~ — **done**, and it did what it
   was taken first to do: P3's `tablet:` variant is proved in the built CSS and on a rendered box
   (WAVE-0, *Screens — Inspection*). It was the only screen in the port with tablet boards, so no
   later screen tests the variant from its own design. ~~Then `Estimate`~~ — **also done**: the
   money screen, and the one that needed the least new machinery, because every seam it wanted
   already existed. **Three remain**: `QualityCheck` (T1, claimed), `Delivery` (T2, **free**) and
   `Main` (T3, claimed). Briefs are in `BRIEFS-next-10.md`.
2. **Attribute and recover the bundle headroom** (§8). Do this before the fan-out, not after it
   fails.
3. **Settle class C's fifteen identities** in one pass, as one decision set. Cheap to do together
   (read board + candidate screen), expensive to get wrong one at a time.
4. **Put class D's sixteen to the owner** as a scope question before building any of them. **Pack written 2026-11-03: `NET-NEW-SCREENS-DECISION.md`** — per-board data and dependency map,
   cost (16 × 45 min = 12 h machine time, 14,400–20,800 lines), three options, and a recommendation.
   **Awaiting the owner's answer; nothing in class D is to be started until it arrives.**
5. **Fan out the rest of class A by section**, taking the three sections that are *entirely* class A
   and unblocked first — **13 Mini ERP**, **14 People & HR**, **17 Reviews & campaigns** (8 screens,
   nothing entangled, no decisions pending) — then **9 Settings & admin** (3×A; its fourth,
   `SettingsRoles`, waits on the class C pass), which replaces section 18 in that first group, then
   the A-heavy mixed ones: 4 Customers & vehicles, 2 Spare parts.

   *Corrected 2026-11-03 (T10).* This item used to name **18 Inbox & call centre** as a fourth
   all-A, no-decisions section. That was wrong. Its two screens are class A by **reskin** class
   only; both are **blocked at the data**, and `docs/gov-access/REGISTER.md` says so:
   **G-17** `CallScreen` — no dialer, no inbound routing and no call state anywhere in
   `server/src`; `call_logs` is typed in after the fact, so *"the screen cannot be honestly built
   beyond the hand-entered case"*. **G-18** `Inbox` — `server/src/integrations/messaging.ts` is
   outbound only; *"outbound exists, inbound does not"*. Section 18 is therefore **2×A by reskin,
   2×blocked by data**, and is not a fan-out section: both screens wait for the owner's answer on
   the telephony port (`docs/gov-access/telephony.md`) and the inbound-messaging port
   (`docs/gov-access/inbound-messaging.md`). Do not pick it up as a freebie.
6. **Class B's four**, each alongside the gap it has to earn.

---

## 5. The per-screen recipe, as actually performed three times

1. **Settle the name.** Does a registry entry exist for this board? If the names differ, add the
   pair to **both** maps — `REGISTRY_ALIAS` in `app/scripts/check-design-coverage.mjs` (board →
   entry) and `CANVAS_NAME` in `app/scripts/build-registry.mjs` (entry → board). They point in
   opposite directions because the two scripts ask opposite questions. Keep them explicit; a
   `Workshop` prefix rule would silently have matched `KioskCheckIn`.
2. **Read both boards in full** — the markup *and* the `renderVals` script at the bottom. The
   fixtures carry evidence about semantics, not just filler: JobCards' dates run backwards against
   progress, which is what settled them as check-in dates and not delivery promises.
3. **Inventory what the data can fill**, in this order: the contract entity → the repository
   collection → `screens/<domain>/api.ts` → a sibling screen. Three near-misses so far —
   `jobCardRow` is far wider than `RowOf<'jobs'>`; `fetchWorkLines` already existed when the
   collections map showed nothing; `history.job()` was found only by reading `JobDetail`. **A field
   absent from `useCollection` is not a field absent from the app.**
4. **Put the gaps to the owner before coding.** Every screen so far has had two to four of them.
   Never invent, never stub: a control the board draws that nothing can serve is omitted and
   recorded.
5. **Reskin both compositions.** Desktop in a `max-w-[1240px]` column; the phone through
   `OWNS_MOBILE_CHROME` + `MobileSubHeader`/`MobileTopHeader` + one scroller + `MobileActionBar`.
6. **Add `app/e2e/quadrants/<CanvasName>.spec.ts`** — named for the canvas, because that is the name
   the gate looks for.
7. **Verify**: from `app/`,
   `npm run gates && npm run lint:css && npm run lint:a11y && npm run typecheck && npm test`, then
   `SALIS_BUILD_KIND=demo npm run build` and the quadrant run. Revert the four churning
   `project-control`/`docs` files before committing.
8. **Add the canvas name to `PORTED.json` last** — it claims both compositions at once.
9. **`npm run check-design-coverage -- --verbose`** (watch the row clear), then `-- --update` to
   lower the ledger.
10. **Update `WAVE-0.md`.**

**Cost, measured:** the screen commit alone ran 253 / 417 / 1,087 / 697 insertions for the four
halves before Inspection, which came to ~1,050 across two files — call it 700–1,100 lines for both compositions, plus ~200 for the spec. A full
verification pass is ~8 minutes (gates ~2, tests ~4.5) plus ~1.5 for a build and ~1.5 per quadrant
run, and screens have needed two or three passes. Budget ~45 minutes of machine time per screen and
expect the reading and the decisions to take longer than the typing.

---

## 6. Traps that have each cost a round

- **A Tailwind utility that matches no config key emits nothing, silently.** No warning, no failing
  gate — `check-tokens` cannot see it because the name holds no hex. Verify an unfamiliar colour or
  variant by building and grepping `dist/assets/*.css`. Cost two rounds: P3's `tablet:` variant and
  `bg-salis-blue-bright` (the config nests it as `colors.salis.bright`).
  **The `tablet:` variant itself is now settled** — proved in the shipped CSS and on a rendered box
  while porting `Inspection` (WAVE-0, *Screens — Inspection*). `Inspection` was the only screen in
  the port with tablet boards, so a later screen adding `tablet:` utilities is extending a variant
  known to compile rather than testing it. The habit still applies to every *other* unfamiliar
  utility name, which is the part that has bitten twice.
- **An icon name the generated registry does not key renders nothing.** Lucide's names are not
  always the registry's — `Ellipsis` is keyed `MoreHorizontal`.
  `src/components/ui/icon-registry.test.ts` is the only thing that catches it.
- **`check-a11y` and `check-tokens` both read comments.** A quoted `aria-label` or a token's hex in
  prose fails them. Name things in words.
- **An uncovered `t()` key fails `check-i18n`.** Take new copy's Arabic from the artboard, which
  writes both scripts — but where the dictionary already has the term, **the dictionary wins** (P6),
  so one term does not read two ways across the app. Dynamic `t(variable)` calls are skipped by the
  static check and verified at runtime by `audit-arabic`.
- **`check-ux-ratchet` holds `sourceFilesOver1000Loc` at zero.** A screen with two full compositions
  reaches it; split the panels into a sibling `*-parts.tsx` rather than raising anything.
- **A quadrant spec must never match a label**, because every string is translated. `tablet.spec.ts`
  *can* match `Open menu` because it seeds English. Both are true at once.
- **`nav [aria-current="page"]` matches the sidebar's active link too.** The breadcrumb's trailing
  crumb is a `span`, deliberately not a link.
- **`EmptyState` takes `role="status"` only with `announce`**, and its comment explains why not to
  pass it for a starting state. Don't locate empty states by that role.
- **The e2e suite serves `dist/` through `vite preview`.** An e2e run against a stale build silently
  verifies nothing — rebuild first. This cost twenty minutes of a tablet run that was testing a
  build predating the screen it was meant to verify.
- **The full `tablet.spec.ts` sweep is 7,090 tests and does not finish.** Each route is its own
  test, so `--grep "<route>"` runs exactly what a change can affect.
- **`npm run gates` rewrites four `project-control`/`docs` files** with churn that reproduces on a
  clean checkout. Revert them. When `npm run registry` also writes a *real* change into
  `MASTER_REGISTRY.json`, revert the file and re-apply those lines alone.
- **Demo fixtures carry no `EntityMeta`.** `applyMeta` runs on create only, so seeded rows have no
  `_createdAt` and no `_id` — which is why technicians cannot be assigned in a demo build and the
  "Opened" date is correctly absent there. Real against the server; absent in demo. Don't read that
  as a bug, and don't let a quadrant spec assume otherwise.

---

## 7. Corrections this review makes to WAVE-0

Four claims in the ledger are wrong. Each was written in good faith from a partial read, and each
would have sent work the wrong way.

1. **"Nothing creates an assignment offer."** `POST /jobs/:id/assign` sets `assignedTechId` and
   calls `offerAssignment()`, which inserts the offer. Already corrected in WAVE-0 and the owed item
   removed.
2. **P8's "the bright-blue Undo that was missing".** Never emitted —
   `text-salis-blue-bright` compiles to nothing. Nine such call sites remain in `Sidebar`, `Toast`
   and `MobileShell`.
3. **P5's "six net-new screens… still do not exist at any route".** Under-counted and over-stated
   at once.
   - **Under-counted**: five of its six have no registry entry at all (`DailyClose`,
     `GoodsReceipt`, `FleetInvoice`, `PartDetail`, `WorkshopSetup`) — and so do about **eleven
     more** it does not mention (§2, class D).
   - **Over-stated for `FleetPortal`**: a route *does* exist — `PublicPortal.Fleet` at
     `/public-portal/fleet`, flagged `CONTENT_ONLY`. Whether that is the screen the board draws (a
     fleet customer portal) or a public marketing page under a similar name is **not settled here**
     and must be read before it is reskinned. Either way "does not exist at any route" is not what
     the registry says.
   - The class D count itself is derived from a name-and-route probe, so treat **~16 as the working
     figure and confirm per screen** — the same caveat as class A's mappings.
4. **"The 21-stream breakdown needs reconstructing."** It needed *deriving*: the canvas's own 85
   section notes collapse to 20 sections over all 72 screens (§3).

---

## 8. Risks, with a first action each

| Risk | First action |
|---|---|
| **Entry bundle at 292.8 kB of 300 kB** (T4, 2026-11-03: 290.4 at `24db47c` → 294.7 at `272d759`, attributed to the mobile shell — `mobile-chrome.tsx`, `MobileShell.tsx`, `AppShell.tsx` — then 1.9 kB recovered by lazy `PendingScreen`). `check-bundle` is not a local gate link (needs a build, ~55 s vs gates ~4 s) but **CI already runs it**. 67 screens remain. | Gate placement is an owner decision (WAVE-0 *Next action*, T4 report). If room is needed: `data/generated/rbac.ts`, `SessionProvider.tsx`, `generated/spec-screens.ts` are the largest entry modules. |
| **Sixteen net-new screens cannot be scaffolded** — the ux ratchets forbid it, so each is a full build. | Put the scope question to the owner before any of them is started (§4.4). |
| **Fifteen unresolved identities, with at least one known collision** (`Inbox`/`Approvals` both → `ApprovalInbox`). | Settle all fifteen in one pass, reading board against screen (§4.3). |
| **Class A's mappings are my judgement, not verified.** | Step 1 of the recipe confirms each at port time; treat the table in §2 as a lead, not a fact. |
| **The ledger has been wrong four times.** | Re-verify any blocking claim against the code. Including this file's. |
| **`project-control` churn makes every commit a manual separation** when `registry` writes a real change. | Worth a small task of its own: make `build-registry.mjs` deterministic, which would remove a recurring manual step and a recurring chance to lose a real change. |

---

## 9. Audit: RBAC, registration, and the "no API" screens

Added 2026-11-03 after a second review, asking three things directly: is RBAC implemented across all
users and screens, is the registration section active, and what is wrong with the screens that show
a `VITE_API_URL` message. **All three turned out to be already built.** The detail matters, because
each one looks broken from the outside for a different and legitimate reason.

### 9.1 RBAC is implemented and enforced, in three layers

| Layer | State |
|---|---|
| **Registry** | 342 of 441 screens declare an RBAC `module`. The 99 `ungated` are **public (40), auth (30), reference (28)** and `ForcePasswordChange` — all surfaces where a module grant would be the wrong question. Exactly **one** app-surface screen is ungated, and deliberately: the server refuses every screen to a session on a reset password anyway. |
| **App** | `navFor(role, …, grants, flags)` filters the sidebar — a group a role cannot see is *gone*, not disabled. `routes/RequireAccess.tsx` guards every gated route, with four distinct outcomes: still deciding (waits), session expired → `/session-expired`, never signed in → `/login`, signed in but wrong role → `/unauthorized`, and reset password → `/force-password-change`. It is applied in generic route loops, so coverage is not per-route hand-wiring. `can(module, action)` is then used inside **147 screens** for action-level gating, with `canScreen` and `featureOff` behind it. |
| **Server** | **604 `requirePermission` calls across 570 handlers.** The ten route files without it use the right alternative guard instead — `requireStaticPermission` (access-policy, feature-flags, rbac-matrix), `requirePlatformOperator` (platform), `requireImpersonationOperator` (platform-impersonation) — or are `public-*`/`health`. Plus row-level security through `withTenant()` on every tenant table. |

Only **two handlers in the whole server are genuinely unguarded, and both are correct**:
`GET /feature-flags` returns the caller's own organization's flags through `withTenant` (reading your
own flags needs no grant), and `POST /auth/impersonation/end` is authorised by the token's own
impersonation claim — its comment says "No module grant is checked, and none would be right".

`RequireAccess`'s own docstring is worth keeping in mind: *"This is convenience, not security. Every
one of these decisions is made again on the server… A guard that only lives in the client is a guard
an attacker skips by not using the client."*

**One real defect was found here and fixed** — see §9.4.

### 9.2 Registration is built end-to-end, in both modes

There are two distinct things called registration, and both work:

| Screen | Size | Wired to |
|---|---|---|
| `auth/Register.tsx` | 416 lines | `useSession().register()` → demo: `registerDemoAccount`; live: `POST /auth/register`. Validates, puts field-attributed server refusals *on* the field, carries organization name and kind, and redirects by role through `destinationFor`. |
| `admin/BusinessRegistration.tsx` | 903 lines | `registrationApi` → `GET /registration/form`, `GET /registration`, `POST /registration`. Reached as a panel inside **Settings**. |
| `admin/RegistrationVerification.tsx` | 376 lines | `platformRegistrationApi` → `GET /platform/registrations`, `/:id`, `POST /:id/verification/:state`, `POST /:id/registry-check`. Reached as a panel inside **Organizations**. |

Server side: **seven endpoints** in `server/src/routes/registration.ts`. Nothing is missing and
nothing needs activating in code. The two admin panels are inert only when there is no API URL,
which is §9.3 and is by design.

> I nearly reported those two admin screens as unreachable orphans — they have no registry entry of
> their own. They are embedded panels, imported by `Settings.tsx` and `Organizations.tsx`. Checking
> before claiming is the only reason that is not in this file as a finding.

### 9.3 The `VITE_API_URL` screens are the demo build, and it is gated

**62 API clients** are declared as `export const xApi: X | null = API_URL ? createX(API_URL) : null`.
With no `VITE_API_URL` every one is `null`, the app renders from the design fixtures
(`src/data/repository/active.ts`), and a **demo badge** marks it. Screens then say so in words —
"This build has no API configured… Nothing is shown here rather than invented settings" — which is
the same honesty rule the rest of the repo follows.

This is not drift. `app/scripts/check-api-config.mjs` is a build gate that closes both accidents:

- A build **must declare** `SALIS_BUILD_KIND` (`production` | `demo` | `test`). An undeclared build
  fails everywhere, because an undeclared fixture build is exactly the accidental delivery the gate
  exists for.
- **`SALIS_BUILD_KIND=production` with no `VITE_API_URL` fails the build.**
- It also checks the CSP: the shipped policy is `connect-src 'self'` plus `API_CSP_ORIGINS`
  (`app/api-config.mjs`), and a build pointed at a cross-origin API the list does not name is
  refused — the repository's documented "most likely first-deployment failure".

**So making those screens live is a deployment, not a code change:** deploy the API, set
`VITE_API_URL`, build with `SALIS_BUILD_KIND=production`, and name the API origin in
`app/api-config.mjs` followed by `npm run gen:headers`. `.github/workflows/deploy-api.yml`
already does this shape for staging.

### 9.4 The one real defect found, and fixed

**The RBAC action letters had drifted between the code and its own test.** `Action` is six letters —
`v` view, `c` create, `e` edit, **`d` delete**, `a` approve, **`x` export** — and that reading is
settled in `src/data/types.ts`, in `docs/MASTER_RBAC_MATRIX.md` ("x is export, never delete") and in
the server, whose generic export route gates on `'x'` and audits the act as `export`.

`app/tests/unit/rbac.test.ts` still declared **five**, omitting `d`, and carried an `it.fails`
marker describing the drift as unresolved. Two consequences:

- The suite's single "expected failure" was a marker for a defect that had already been fixed
  everywhere except in the test's own constant.
- More seriously, the **deny-by-default test loops over that list** — so `delete` was the one action
  never asserted to be refused to a role whose module does not name it. A real hole in a security
  assertion, hidden by a stale constant.

Fixed: `ACTIONS` now has all six, the shape test asserts six, the marker is an ordinary passing
assertion that would catch a seventh letter, and the file runs **92/92 with no expected failures**.

### 9.5 Verified state of the other packages

Never run in this effort before today:

- **`packages/contract`** — typecheck exit 0, **35 tests pass**.
- **`server` typecheck** — exit 0, **zero errors**.
- **`server` test suite** — 294 spec files; see the environment note below.

> **Environment trap, worth an entry of its own.** `npm install` is needed in **all three** of
> `app/`, `server/` and `packages/contract/`. With the contract's dependencies missing, the server
> typecheck reports **756 errors** — 103 of them `TS2307: Cannot find module 'zod'`, the rest
> `unknown`/implicit-`any` cascading from it. It looks exactly like a broken codebase and is
> entirely the missing install. With the contract installed, the same command is clean.
>
> The server suite additionally needs PostgreSQL and two roles, the arrangement
> `.github/workflows/ci.yml` uses. Without creating any `.env` (AGENTS.md forbids it), pass them as
> environment variables:
> ```
> pg_ctlcluster 16 main start
> psql -c "create role salis login superuser password 'salis'"   # as postgres
> psql -c "create database salis_test owner salis"
> cd server && DATABASE_ADMIN_URL=postgresql://salis:salis@localhost:5432/salis_test \
>   DATABASE_URL=postgresql://salis_app:salis_app@localhost:5432/salis_test \
>   JWT_SECRET=ci-test-secret npx tsx scripts/migrate.ts && … npm test
> ```
> `scripts/migrate.ts` creates `salis_app` from `DATABASE_URL`'s credentials on first run. The two
> roles are not optional: the bootstrap superuser bypasses RLS even where the migrations force it,
> which is what ~48 failing isolation assertions once reported. **The suite takes ~82 minutes** (294
> files, each resetting the schema, run serially).

### 9.6 What this means for the plan

The three things asked about need no implementation work, so they do not become streams. What they
do change:

1. **A deployment task belongs on this plan** — deploy the API and build as `production` — because
   until that happens, 62 API clients, the business-registration panels and anything else behind a
   live seam cannot be *seen* working, only read. That is a different kind of risk from an unported
   screen and it is not tracked anywhere today.
2. **The RBAC fix is done** (§9.4) and the suite no longer carries an expected failure.
3. **The environment trap is now written down** so the next session does not spend a round chasing
   756 phantom errors.

### 9.7 The second real defect, authorised separately and fixed — `drizzle/0146`

Not part of the design port, but it was the highest-value item the audit surfaced and the owner
authorised it by name ("Take 0146 and fix it"). MVP-10 §5.1 recorded a CRITICAL defect: a technician
declining an assignment got a **403**, because the write that returns the job to the unassigned pool
was refused by row-level security with `42501`. The regression test carried an `it.fails` marker.

**The mechanism, measured rather than reasoned.** Migration `0116` had added `OR assigned_tech_id IS
NULL` to the WITH CHECK leg of `job_cards.r_own` and left USING alone, writing down that this was
enough. For a policy declared `FOR ALL`, PostgreSQL applies the **USING** expression to the new row
of an UPDATE as well as the existing one, and reports the refusal as *"new row violates row-level
security policy"* — so the error named the clause `0116` had just widened and the fix looked as
though it had landed. Isolated in psql: real USING with `WITH CHECK (true)` errors; `USING (true)`
with the real WITH CHECK updates one row. Each of the other four restrictive policies was dropped in
turn and none of them was the refuser.

**Both shapes MVP-10 recommended are dead.** The per-command split (a SELECT policy keeping the pool
invisible plus an UPDATE policy admitting the NULL) was written out and measured: an UPDATE needs
read access to the row it writes, so the SELECT policy is applied to the new row and refuses it. No
arrangement of per-command policies lets a narrow-scope caller produce a row its own read policy
hides. The `SECURITY DEFINER` alternative was not needed, and `0121`'s own note records this
repository's preference against scope elevation on the request path.

**What landed** is one clause in *both* halves of one `FOR ALL` policy —
`OR (assigned_tech_id IS NULL AND updated_by = (SELECT app_user()))`. An unassigned card belongs,
for reading and writing, to whoever last touched it; the release route already sets `updated_by` in
the same UPDATE. Four properties were measured, not argued: the pool stays invisible, a released
card is unreadable and unwritable by another own-scope technician, a card never held cannot be
self-assigned, and a release that does not set `updated_by` is still refused. Files: the migration,
its journal entry and snapshot, the `it.fails` marker removed from
`server/tests/job-assignment-response.test.ts`, the route's header comment, the MVP-10 evidence
record (which now corrects its own §10.2), and the `docs/gov-access/REGISTER.md` "none found" line
AGENTS.md requires.

**What the clause does open, recorded not fixed.** A released card is visible to the technician who
released it — that is the whole mechanism — so `POST /jobs/:id/assign` reaches it and they can take
it back: `jobcards` for `technician` is `ve`, which is what that route requires, and the per-garage
role gate is inert unless configured. *Reject with a reason → assign to self → accept own offer* is
reachable with no manager involved. That is the answer-authority question MVP-10 §5.4 already has
open for `/assignment/answer`; 0146 gives it a second route and one owner decision closes both. It
is written into the migration header, the route header and MVP-10 §5.4/§10.3, with the narrowest fix
named, and deliberately not implemented — forbidding a self-assignment is the owner's call, and 0146
was authorised as an RLS repair. A second limit is recorded the same way: `updated_by` is not
scope-stamped, so the closure argument holds per scope rather than per user, and a future task
wanting closure independent of scope history should give the release its own `released_by` column.

**The safety case is asserted, not argued.** Five regressions in
`server/tests/job-assignment-response.test.ts` — the released card still reachable by its releaser,
404 for a second technician on both the read and the grab, 404 on a card never held, and the
unclaimed release refused `42501` as direct SQL under an own-scope context, because no route can
send that statement. 24/24 in that file. A migration comment that argues for a policy and is never
executed is exactly how 0116 survived thirty migrations; that was worth not repeating.

**A trap paid for twice.** The two-role requirement in §9.5 is not a formality. Run with the
bootstrap superuser as `DATABASE_URL` and RLS is bypassed entirely: this session's first run of
eight suites reported **41 failures**, all of them cross-tenant isolation assertions getting 200
where they expect 404, and briefly looked like a regression from the migration. With `salis_app` as
`DATABASE_URL` and `salis` only as `DATABASE_ADMIN_URL`, the same eight files are **99/99**. Any
suite named `isolation`, `tenant` or `scope` that fails wholesale is this, not the code.

## 10. Working rules for a session on this effort

**The 40% rule.** When a session's remaining context reaches **40%**, it stops taking new work and
hands off: finish and commit whatever is in hand, update `WAVE-0.md` and this file, push, verify the
push against `git ls-remote` rather than `git status`, write the next step down, and say plainly
that a new session should pick it up. Do not run toward compaction.

This exists because the effort has already lost work that way once — the original plan died
uncommitted in a reclaimed container (§ the header of `WAVE-0.md`). A screen is roughly 45 minutes
of machine time and two or three verification passes, so 40% is about the point where one more
screen plus its ledger entry still fits comfortably.

What "handing off" means in practice is already written down: §5 is the per-screen recipe, §4 is the
order, and the next action is always the top of §4 that is not yet done.

## 11. Done means

**Per screen** — the gate's row clears (`✓ <CanvasName>` in `--verbose`), the ledger drops by one,
the quadrant spec passes 4×N, gates/linters/typecheck/tests are green, every omission is recorded in
WAVE-0 with the reason, and nothing on screen is data the app cannot produce.

**For the port** — `COVERAGE.json`'s `screensIncomplete` reaches **0** against `screensTotal` 72,
with `BASELINE.json` never edited and no ratchet raised.

**The honest remaining distance**: 5 of 72 done. Of the 67 left, roughly 32 are cheap, 4 are nearly
cheap, 15 need a decision, and 16 are a different project. The port is further along than "5 of 72"
suggests for the first fifty-one, and further away than it suggests for the last sixteen.
