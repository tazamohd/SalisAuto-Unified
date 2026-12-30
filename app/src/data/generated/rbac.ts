// AUTHORED FILE, the source of truth: edit it directly. It began as a port of
// project/gms-data.js, which is stale; nothing regenerates this file.
//
// Batch 9 (UX6): every screen that had no module entry below now has one or is
// named in the ungated list, mirrored into project/gms-data.js. 190 feature-map,
// portal and customer-app screens were reachable by any signed-in role —
// a customer could open /general-ledger — because `canScreen` opens a screen
// with no module. Each now carries the module its API already enforces on the
// data it reads (the server's registry.ts), so no grant in PERMS moved and the
// client now refuses what the server would have refused one request later.
// The 82 added to the ungated list are the public site, the auth flow, the UI
// pattern reference and the two native info pages: open by design, now said
// so rather than left unclassified.
// Where Batch 9 and BLK-013 packs S-U both classified a screen, the pack's
// module won, because each names the gate its server route checks:
// "Refund-Management" is `invoices` (not `payments`), the three clock screens
// are `timeclock` (not `portaltech`) and "Staff-Performance-Review" is
// `dashboard` (not `hr`). project/gms-data.js carries the same values.
//
// V5-02 — one hand-applied SCREEN_MODULE entry: "Brand-Identity" reads and
// writes `server/src/routes/brand-profile.ts`, which requires `admin:v` to read
// and `admin:e` to write, the same module "Templates" already carries. No grant
// moves.
//
// MVP-26 · C050 — one hand-applied SCREEN_MODULE entry: "Observability" reads
// `server/src/routes/observability.ts`, which requires `settings:v` — the same
// module "SystemIntegrations" carries, and one the static matrix grants to
// owner, superadmin and test only. The read is deployment-level fact with no
// tenant data in it, and the people who configure the deployment are the ones
// who need to see that METRICS_TOKEN is what separates a scrape from a 404.
// No grant moves.
//
// Exception: the "Inspection internal notes" entry in FIELD_RULES below, and
// the "HealthCheckReport": "jobcards" / "CannedJobs": "estimates" /
// "Warranty-Management": "accounting" / "Internal-Warehouse": "inventory" /
// "Training-LMS": "hr"
// "Technician-Leaderboards": "hr"
// "Productivity-Tracker": "hr"
// "Support-Chat-Dashboard": "callcenter"
// "VAT-Settings" / "ZATCA-Settings" / "Zakat-Settings": "accounting"
// "Tasks": "crm"
// "Parts-Catalogue": "inventory" (the TecDoc catalogue screen reads and
// writes the `inventory` module's own `parts` and their catalogue references)
// "Close-The-Month": "accounting" (the month-end checklist reads the ledger
// periods and the finance reports, and closes a period)
// entries in SCREEN_MODULE, were added by
// hand alongside the matching FIELD_RULES entry in project/gms-data.js (DVHC,
// Sprint 2, P0; Canned Jobs, build-order item 5; Warranty Management, BLK-004;
// Internal Warehouse, BLK-004 — it reads and writes the `inventory` module's
// own collections, `warehouseZones` and `parts`, and widens no role: the
// module and its grants already existed; Training LMS, BLK-004 — same shape
// again, it reads and writes the `hr` module's own collections,
// `trainingCourses`, `trainingEnrolments` and `employees`, and widens no role
// (`hr` already grants owner/hr/test `vcedax` and manager/accountant `vx`) —
// none of the five has a design
// module and its grants already existed; Technician Leaderboards, BLK-004 —
// a ranking of named staff by their recorded output, which is a narrower
// audience than the `technicians` roster that advisor, technician, qc and
// frontdesk all hold `v` on. `hr` already grants exactly the audience that
// has business seeing it (owner, manager, accountant, hr, and the all-access
// `test` account) and is what `GET /reports/technician-leaderboard` enforces,
// so no cell in PERMS moves — none of the five has a design
// source, same reasoning as "DeclinedJobs"
// Productivity Tracker, BLK-013 — the screen reads
// `GET /hr/reports/timesheet-summary`, which the server gates on `hr:v`.
// Gating the screen on the same module means the roles without that grant
// cannot open a screen whose only read would answer 403; until now it was
// ungated, so they reached it and saw an error state. A narrowing, and it
// widens nothing: `hr` and its grants already existed (owner/hr/test
// `vcedax`, manager/accountant `vx`, superadmin `v`), and `timesheets` and
// `employees` are that module's own collections. Note this is emphatically
// NOT a grant of `hr` to `technician`, which holds none: the technician
// portal's own Attendance and Time Clock screens read the same `timesheets`
// table and therefore stay honest gap states, because wiring them would mean
// widening `hr` to technicians and exposing payroll and leave with it.
// Support Chat Dashboard, BLK-013 — the screen reads the `supportTickets`
// collection and `GET /support/reports/queue-summary`, both of which the server
// gates on `callcenter:v`. Gating the screen on the same module means the roles
// without that grant cannot open a screen whose only reads would answer 403;
// until now it carried no module at all, so every role reached it. A narrowing,
// and it widens nothing: `callcenter` and its grants already existed (callcenter
// `vcedx`, owner/manager `vx`, advisor/frontdesk/superadmin `v`, test
// `vcedax`), and `support_tickets` is that module's own collection — it is the
// first screen to read it. Note this is emphatically NOT a grant to
// `technician`, `parts`, `accountant`, `hr`, `qc`, `procurement`, `supplier` or
// `customer`, none of which holds `callcenter`: a customer's own support thread
// would need a customer-scoped read that `support_tickets` has no column for
// (it carries no customer reference), so the customer app keeps its honest gap.
// Pack AB, BLK-013 wave 2 — nine procurement/parts screens gated on the module
// the server already enforces for their reads, so no role opens a screen whose
// only read would answer 403: Purchase-Agent Tasks / Delivery / Tracking /
// Reports and Automated-Reordering / Parts-Auto-Reorder on `procurement`
// (GET /procurement/tasks, /deliveries, /reports/summary and
// /procurement/reorder/status all need `procurement:v`), Purchase-Agent
// Price-Compare and Parts-Marketplace on `network` (quotations are that
// module's), Parts-Availability on `inventory` (GET
// /inventory/reports/availability). All nine were ungated, so this narrows and
// widens nothing: every module and grant already existed.
// Pack AJ, BLK-013 wave 2 — nine forecasting/recommendation/pricing screens
// gated on the module the server enforces for their read, so no role opens a
// screen whose only read would answer 403: Smart-Inventory-Forecasting, Smart
// Parts Recommender / Recommendations, Dynamic-Pricing and Intelligent Price
// Optimizer on `inventory` (GET /predictive/inventory-forecast,
// /parts-associations, /parts-recommendations/:id, /pricing all need
// `inventory:v`), Predictive-Maintenance on `vehicles`
// (/predictive/maintenance), Predictive-Diagnostics and Smart-Assignment on
// `jobcards` (/predictive/diagnostics, /predictive/assignment), AI-Scheduling
// on `appointments` (/predictive/scheduling). All nine were ungated, so this
// narrows and widens nothing: every module and grant already existed.
// ── BLK-013 wave 2 · pack AG ──
// "Loyalty-Program" / "Customer-Loyalty" / "Referral-Program" /
// "Marketing-Automation": "crm", "Appointment-Reminders": "appointments",
// "Chat": "callcenter". Each screen reads bespoke routes the server gates on
// the same module (server/src/routes/loyalty.ts, referrals.ts,
// marketing-automation.ts, appointment-reminders.ts, chat.ts). All six carried
// no module, so every role reached them; each mapping is a narrowing and none
// widens a grant — `crm`, `appointments` and `callcenter` and their cells are
// untouched. The one write gated elsewhere is the loyalty program's settings,
// on `settings:e`, an existing module and grant. `customer` holds none of
// `crm`/`callcenter`; it does hold `appointments: vc` for its own bookings, and
// `canScreen` already keeps self-scoped roles off non-portal screens — the
// reminder routes additionally refuse a `self` principal server-side. A
// customer reads their own loyalty ledger and chat threads through
// `GET /portal/loyalty` and `GET /portal/chat/threads` (`portalcustomer: v`,
// narrowed by RLS to `app_customer()`); posting in chat is not granted, and
// app/tests/rbac-matrix.test.ts pins that the customer holds no create grant
// beyond appointments.
// module and its grants already existed — VAT / ZATCA / Zakat Settings,
// Tasks, BLK-004 — the screen reads `crmTasks` (`GET /crm/tasks`), which the
// server gates on `crm:v`. Gating the screen on the same module means the nine
// roles without that grant cannot open a screen whose only read would answer
// 403; they used to reach it and see an error state. A narrowing, and it widens
// nothing — `crm` and its grants already existed (owner/test `vcedax`, manager
// `vcedx`, advisor `vce`, callcenter `vced`, superadmin `v`).
// BLK-004 — the three tax-compliance screens read
// `GET /accounting/tax/return`, which is gated server-side on `accounting:v`,
// so gating the screens on the same module means no role can open a screen
// whose data it would be refused; this narrows access (they were ungated) and
// widens nothing. Their other read, `GET /organization`, is authenticated but
// deliberately ungated — it returns the org's own registration numbers and the
// VAT rate, all of which are stamped onto every invoice the workshop hands
// out, so a gate there would protect nothing (see the route's docstring) — none of the seven has a
// design source, same reasoning as "DeclinedJobs"
// already in this file) — a full
// `node scripts/port-design-data.mjs` run also touched
// nav.ts/screens.ts/badges.ts/icon-registry.ts with unrelated drift this
// change did not intend to carry, so only the entries this feature needs
// were hand-applied here. A future full regeneration will fold them in and
// this note can go.
//
// BLK-013 wave 2, pack AA (Finance/BI) — fifteen feature-map screens that
// carried no module (every role reached them) are gated on the module of the
// endpoint each one reads, the Productivity-Tracker precedent: the eight
// ledger screens (Cash-Flow-Statement, Accounts-Payable, Budget-Management,
// Capital/Assets/Liabilities-Management, Loss-Account, Partners-Current-
// Account) read `GET /accounting/reports/*` and `/budgets`, gated on
// `accounting:v`; the five BI screens read `GET /bi/reports/*`, gated on
// `execreports:v` (the module BIDashboard/ExecutiveReports already use);
// Customer-LTV-Analysis reads `GET /crm/reports/customer-value` (`crm:v`);
// Technician-Performance reads `GET /reports/technician-leaderboard` (`hr:v`,
// like Technician-Leaderboards). Narrowings only: no cell in PERMS moves, and
// each module's audience already held `v` on the data behind it
// (execreports and accounting grant `v` to the same five roles).
//
// Portals, BLK-013 wave 2 (pack AE) — the fourteen portal screens below
// ("Client-Portal-Profile" … "Technician-App-Profile") are gated on the portal
// module whose persona they serve (`portalcustomer`, `portaltech`,
// `portalsupplier`). They read `server/src/routes/portal.ts`, which requires
// that module *and* the persona's own scope, so gating the screens on it means
// no role opens a screen whose reads would answer 403. A narrowing: they were
// ungated. One PERMS cell widens, and only on a portal module — `customer` on
// `portalcustomer` goes from `vx` to `vcex` — because the customer portal now
// writes the caller's own rows (contact preferences, a review, a message),
// each narrowed by `r_self` in `drizzle/0058_portal_scopes.sql`. The
// technician's clock and profile are pack T's (below), so `technician` keeps
// `vx` on `portaltech`, and still has no `hr`.
//
// ── BLK-013 wave 2 · pack AH1 ──
// "CustomerApp.Wallet" / "CustomerApp.Orders" / "CustomerApp.Marketplace" /
// "CustomerApp.Notifications": "portalcustomer" — the four customer-app screens
// read `GET /customer-app/wallet`, `/customer-app/notifications`,
// `/customer-app/marketplace` (all gated on `portalcustomer:v`) and the
// self-scoped `jobs`/`estimates`/`invoices` collections. They carried no module,
// so every role reached them; mapping them to the portal module the endpoints
// enforce narrows that to the roles holding it (customer `vx`; owner, manager,
// advisor, frontdesk, callcenter, superadmin `v`; test `vcedax`) and widens
// nothing. Wallet and inbox additionally require the `self` scope server-side,
// so a staff member who opens them sees a 403 explained, never a customer's
// payment tokens or messages.
// "Backup" moves from "settings" to "superadmin", and "Data-Backup":
// "superadmin" is new — both screens now show only restore-drill results
// (`GET /backup/drills`, gated on `superadmin:v`), which the matrix grants to
// owner, superadmin and test. `SCREEN_ROLES` in `src/data/rbac.ts` narrows
// both screens further, to `owner` alone: drill results are the tenant's own
// owner's, and the platform operator (whose scope spans every tenant) and the
// all-access test account are refused, by the route's owner check and, for
// the platform scope, by `r_not_platform` in `drizzle/0044`. A branch manager
// held `settings:ve` and could open Backup; no cell of PERMS moves to say so.
// "Data-Import-Export": "admin" — bulk import is an administrative act. The
// server needs the entity module's `c` for a dry run and `admin:c` as well for
// a real run, so the roles holding `admin` (owner/superadmin `vcedax`,
// manager `v`, test) may open the screen; a manager can check a file but only
// the owner commits one. No grant moves.
// ── BLK-013 pack T: time & attendance ──
// Also hand-applied: the "timeclock" module in PERMS below (packages/contract's
// PERMS carries the identical row; server/tests/rbac-parity.test.ts keeps the
// two in step) and five SCREEN_MODULE entries. The three clock screens —
// "Technician-Portal-Time-Clock", "Technician-App-Clock",
// "Technician-Portal-Attendance" — read `timeClockEntries`
// (`GET /time-clock/entries`) and `GET /time-clock/current|summary`, all gated
// server-side on `timeclock:v`, so the screens are gated on the same module:
// owner/test `vcedax`, manager `vcex`, hr `vex`, technician `vc`, superadmin
// `v`. A new module rather than a reuse, and a narrowing that widens nothing
// else: it is emphatically NOT `hr` for technician (which would hand over
// employees, payroll lines and leave), not `portaltech` (which advisor holds,
// and which would open branch attendance to advisors), and not `technicians`
// (whose roster grants advisor/qc/frontdesk would inherit punch and correct
// letters). Technician gets `vc` — punch their own shift — with no `e` (no
// self-correction) and no `x` (technician export stays pinned to
// `portaltech`). The two profile screens — "Technician-Portal-Profile",
// "Technician-App-Profile" — read `GET /technician-profile/me`, which the
// server gates on `portaltech:v`, so they are mapped to `portaltech`, a module
// and grants that already existed; they were ungated before.
// ── end pack T ──
//
// Also hand-applied: `e`/`d` added to every role already holding `v` on
// "dashboard" below (BLK-004, Notification Center — packages/contract's
// PERMS carries the matching change and server/tests/rbac-parity.test.ts
// is what keeps the two in step). Notifications are the first `dashboard`
// collection that needs write letters this module never carried; marking
// one read or dismissing it is a personal act on a user's own feed, not a
// business-record edit, so it rides the same broad view grant every
// operating role already holds here.
//
// Also hand-applied (BLK-013 wave 2, pack AF): three new modules in PERMS —
// "compliance", "quality" and "safety" — and six SCREEN_MODULE entries:
// "Compliance-Management" / "Environmental-Compliance": "compliance",
// "ISO-Quality-Management" / "Equipment-Calibration": "quality",
// "Safety-Incidents": "safety", and "Contract-Management": "accounting".
// packages/contract's PERMS carries the matching modules and
// server/tests/rbac-parity.test.ts keeps the two in step. Three modules
// rather than one because the registers have three different audiences:
// owner and branch manager for the obligations register and waste records;
// the same plus `qc` (`vce`) for nonconformities and calibration, which are
// QC's own work; and the same plus `hr` (`v` only) for the incident log.
// Owner and the all-access `test` account hold `vcedax`, manager `vce`,
// superadmin `v` as on every tenant module, and no external role holds any.
// The grants are proposals recorded as D-072 in
// project-control/DECISIONS.md for the organization to confirm. Every one of
// the six screens was ungated before, so each mapping is a narrowing: a role
// without the module can no longer open a screen whose only reads would
// answer 403. "Contract-Management" moves no PERMS cell — the `contracts`
// collection is gated on the existing `accounting` module, the same module
// "Warranty-Management" and its `equipmentWarranties` use.
//
// Also hand-applied (BLK-013 wave 2, pack AH): five SCREEN_MODULE entries for
// feature-map screens that carried no module, each gated on the module the
// server enforces for the screen's own reads — "Document-Management": "admin"
// (GET /documents, the upload and the download all need `admin`),
// "Data-Import-Export": "customers" (its write is POST /import/customers,
// `customers:c`; each export button is further shown only where the role holds
// that collection's `x`), "Data-Backup": "settings" (GET /system/backups needs
// `settings:v`, as its sibling "Backup" already is), "Franchise-Management":
// "execreports" (GET /enterprise/branch-rollup needs `execreports:v`, the
// module BIDashboard and ExecutiveReports use) and "Globalization-Layer":
// "settings" (its reads are the organization's settings). All five were
// ungated, so each is a narrowing; no PERMS cell moves.
//
// BLK-013 wave 2, pack AG (CRM, loyalty and customer channels) — ten screens
// that carried no module are gated on the module of the endpoints each one
// reads, the Productivity-Tracker precedent: Customer-Loyalty, Loyalty-Program,
// Referral-Program, Marketing-Automation and Chat read `/crm/loyalty/*`,
// `/crm/referrals`, `/crm/automation/*` and `/crm/portal-messages*`, all
// gated on `crm:v`; Refund-Management reads `/refunds` (`payments:v`); the
// four customer-app screens CustomerApp.Wallet/Orders/Marketplace/
// Notifications read the customer's own records (`/portal/customer/*`, which
// also requires the `self` scope, and the self-scoped `jobs`/`invoices`) and
// are gated on `portalcustomer` like the part I portal screens. Narrowings
// only: no cell in PERMS moves, no module is added, and each module's audience
// already held `v` on the data behind it. The refund grants in force are
// recorded as D-145 in project-control/DECISIONS.md.
// ── BLK-013 wave 2 · pack AD ──
// "VIN-Decoder" / "Vehicle-Health-Monitoring": "vehicles", "Diagnostics-OBD-Hub"
// / "Towing-Assistance" / "Towing-Services" / "Routing-Optimizer": "jobcards",
// "Video-Estimates": "estimates", "OEM-Software-Subscriptions": "settings" —
// the last eight entries in SCREEN_MODULE, hand-applied for BLK-013 (JSON
// allows no comment beside them, so the reasoning is here). Each screen is
// gated on exactly the module its server reads enforce, so a role that can
// open it is never met by a 403, and each is a narrowing: all eight carried no
// module before, so every role reached them. None widens a grant — PERMS is
// untouched. VIN Decoder reads `vinDecodes` and `GET /vin/decodes/summary`
// (`vehicles:v`; decoding is `vehicles:c`, saving `vehicles:e`). Vehicle
// Health reads `GET /vehicle-health`, gated on `vehicles:v` and `jobcards:v`;
// every role holding the first holds the second, so mapping to `vehicles`
// excludes nobody the server admits. The hub, both towing screens and the
// route plan read `obdDevices`/`obdReadings`/`towRequests`/`towProviders`/
// `towTrucks` and `GET /diagnostics/hub-summary`, `/towing/summary`,
// `/towing/route-plan` — all `jobcards:v`, the module diagnostics already live
// under. Video Estimates reads `GET /video-estimates` and the clips
// (`estimates:v`; uploading is `estimates:e`, which technicians do not hold).
// OEM Software Subscriptions reads `oemTools` and its summary (`settings:v`,
// the module `oemTools` and OEM Integrations already carry). The customer
// role holds `v` on vehicles, jobcards and estimates for its portal; canScreen
// still turns it away from all eight (self scope), and every new table denies
// the self scope in RLS as well.
// ── BLK-013 wave 2 · pack AH2 ──
// Five hand-applied SCREEN_MODULE entries, each gating a screen on exactly the
// module its reads are enforced under server-side, so no role can open a
// screen whose only reads would answer 403. Every one is a narrowing (the five
// were ungated) and none widens a grant — no cell in PERMS moves:
//   "Document-Management": "admin" — `documents` + `POST /documents/upload`
//     + `GET /documents/:id/file`, all `admin` (owner/superadmin/test full,
//     manager `v`), the module "Templates" already carried.
//   "Franchise-Management": "admin" — `franchiseUnits` and
//     `GET /franchise/royalty-summary` (`admin:v` and `invoices:v`; every
//     `admin:v` holder already holds `invoices:v`).
//   "Globalization-Layer": "settings" — shows the org's locale from
//     `GET /org-settings/effective` (any staff) and links to Advanced
//     Settings, the one editor (`settings:e`). The screen stays on `settings`.
//   "Tools": "inventory" — `workshopTools`, `workshopToolCheckouts`,
//     `GET /workshop-tools/summary` and checkout/return (`inventory:v` / `:e`).
//     Technicians keep `v` (they see the register) and cannot record a
//     checkout, which is the crib's act.
//   "Sales-Guide": "crm" — `salesPlaybookEntries` (`crm`: advisor `vce`,
//     callcenter `vced`, manager `vcedx`, owner/test `vcedax`).
// "Templates" was already mapped to "admin" and is unchanged. None of the five
// reaches `customer` or `supplier`: neither holds any of these modules.
// ── BLK-013 wave 2 · pack AC ──
// Workshop operations A — nine screens that were ungated feature-kit or
// GapCard screens, each now mapped to the module its server reads enforce, so
// a role without the grant cannot open a screen whose reads would answer 403.
// Every one is a narrowing; none widens a cell of PERMS, and none is a grant
// to `customer` (canScreen() refuses the `self` scope for non-portal modules,
// and every table behind these screens denies `self` in RLS):
//   "Service-Bay-Dashboard" / "Computer-Vision-QC" / "Vehicle-Checklist" /
//   "Digital-Vehicle-Walkaround" / "Live-Service-Tracking": "jobcards" — the
//   bay board, QC results and photos, checklists, walkarounds and the job
//   stages are all gated on `jobcards:v` server-side (owner/manager/test,
//   advisor, technician, qc, parts, accountant, frontdesk, callcenter,
//   superadmin already hold it; hr, procurement and supplier do not).
//   "Service-Templates": "estimates" — it reads `cannedJobs` and
//   `GET /workshop/service-templates/summary`, both gated on `estimates:v`,
//   the module the canned-job catalogue already belongs to.
//   "Tire-Management" / "Vehicle-Storage" / "Loaner-Vehicles": "vehicles" —
//   tyre sets, storage slots and stays, and the courtesy fleet are gated on
//   `vehicles:v` (owner/manager/test, advisor, technician, qc, accountant,
//   frontdesk, callcenter, superadmin; not parts, hr, procurement, supplier).
//
// ── BLK-013 pack U: staff scheduling & reviews ──
// Also hand-applied, and committed although it sits under `generated/`, for
// the same reason as everything above: the `performance` PERMS row, and two
// SCREEN_MODULE entries. `performance` is a NEW module (packages/contract's
// PERMS carries the identical row; server/tests/rbac-parity.test.ts keeps the
// two in step): owner/hr/test `vcedax`, manager `vce`, nobody else — superadmin
// and accountant included, since a performance review is a personnel judgement
// about a named employee. "Staff-Scheduling" is gated on the existing
// `technicians` module, whose `staffSchedules` collection it reads — a
// narrowing (it was ungated) that widens nothing. "Staff-Performance-Review" is
// gated on `dashboard`, the every-operating-role gate, NOT on `performance`:
// the employee under review (a technician, say) must open the screen to read
// and acknowledge their own reviews, which `GET /performance-reviews/mine`
// authorises by identity rather than by module. Customers and suppliers hold
// no dashboard grant and stay out. Management inside the screen is gated on
// `can('performance', …)`. The PERMS row and the two SCREEN_MODULE entries are
// the last in their objects, carrying no inline marker because
// scripts/build-registry.mjs parses those object bodies as JSON.
// ── end pack U ──
//
// ── OC-07: support impersonation ──
// One hand-applied PERMS row, `impersonation`, for the same reason as every
// pack above, and committed although this file sits under `generated/`.
// A NEW module (packages/contract's PERMS carries the identical row;
// server/tests/rbac-parity.test.ts keeps the two in step): `superadmin` holds
// `vcd` — read the impersonation record, start one, end one — and `owner`
// holds NOTHING, which is the point: acting as a named tenant user is a
// platform-support capability, not the top of a tenant's own hierarchy, and an
// owner who could do it could produce requests attributed to any of their
// staff. `test` carries `vcedax` like every other column, the invariant
// tests/test-account.test.tsx pins; it grants nothing, because the server also
// requires the `platform` data scope and `test` is tenant-scoped — the same
// arrangement BLK-013 pack Q left for `superadmin: vcedax` on owner and test.
// The row carries no inline marker because
// scripts/build-registry.mjs parses this object body as JSON. No SCREEN_MODULE
// entry: the control is the banner the app shell renders for an impersonated
// session (app/src/components/shell/ImpersonationBanner.tsx), which is not a
// screen, and the start is a platform console action.
// ── end OC-07 ──
//
// ── Receiving goods against a purchase order ──
// One hand-applied PERMS row, `receiving`, and one changed cell, mirrored in
// project/gms-data.js and packages/contract's PERMS. P1-5 gave `parts`
// `procurement:e` only so the storekeeper could book a receipt, and that
// grant also opened every other procurement edit (purchase-order lines and
// supplier, requisitions, suppliers, part-warranty claims). `parts` is back to
// `vc` on `procurement` and holds `ve` on `receiving`; owner, procurement and
// test copy their `procurement` letters. The receive route accepts
// `procurement:e` or `receiving:e`, and the two receive panels ask the same.
// The row carries no inline marker because scripts/build-registry.mjs parses
// this object body as JSON.
// ── end receiving ──
//
// ── FI11: expenses are a module of their own ──
// One hand-applied PERMS row, `expenses`, and three changed SCREEN_MODULE
// entries, mirrored in project/gms-data.js and packages/contract's PERMS.
// The expense lifecycle (record → approve → pay) is not ledger authority, and
// gating it on `accounting` conflated "may record what the workshop spends"
// with "may post journal entries, open supplier bills and register payments".
// So `expenses` was split from `accounting` the way `insurance` was (F-034).
//
// Every role's cell here is the one it holds on `accounting`, copied verbatim,
// except the owner's: it gains `c` — create an expense — and keeps everything
// else. The owner's decision of 17 December is that the owner records
// expenses and nothing more. The owner therefore still holds no `c` on
// `accounting` itself, so it still cannot post a journal entry, create a
// supplier bill or register a payment.
//
// The three SCREEN_MODULE entries move the two expense screens and the
// expense-tracking board from `accounting` to `expenses`: "Expenses",
// "Expense-Tracking" and "Expenses-Management". Every other accounting screen
// — Chart of Accounts, Journal Entries, Accounts Payable, the tax rates, the
// bank and tax-management screens — stays on `accounting`, and no other
// grant moved.
//
// The row carries no inline marker because scripts/build-registry.mjs parses
// this object body as JSON.
// ── end FI11 expenses ──
// ── Customer signature recorded on the customer's behalf ──
// One hand-applied PERMS row, `signonbehalf`, mirrored in project/gms-data.js
// and packages/contract's PERMS. `c` = record that the customer accepted an
// estimate, with a written reason (POST /estimates/:id/sign-on-behalf); `v`
// rides with it because no write is granted without its read. Owner, manager
// and advisor hold `vc`; `test` carries the full set like every column.
// It never sets the shop's approval, which stays on `estimates:a`. The row
// carries no inline marker because scripts/build-registry.mjs parses this
// object body as JSON.
// ── end signonbehalf ──
//
// ── S3-1: SCREEN_MODULE backfill for every gated-but-unmapped route ──
// 142 entries hand-applied here and in project/gms-data.js (wholesale
// regeneration stays unsafe until the hand exceptions above are reconciled
// into the source; same precedent as every pack in this header).
// scripts/audit-unmapped-screens.mjs listed 170 gated routes with no
// SCREEN_MODULE entry; the 28 REFERENCE_ONLY screens (the 25 UI.* galleries
// plus Index, FlowSpec, RBACSpec) stay unmapped on purpose — the S3-2
// SIGNED_IN_ONLY allowlist is their lane — and the other 142 are mapped to
// the module whose server collections each screen reads (the S1-2 analysis,
// verified against server/src/registry.ts). Every mapping is a narrowing:
// canScreen fails open for an unmapped screen, so every signed-in role could
// reach all 142 until now. None widens a grant — no cell in PERMS moves.
// Judgment notes, JSON allowing no comment beside the entries themselves:
//   "Portal-Dashboard" / "Portal-Communications": "dashboard", NOT
//   "portalcustomer" — their collections (portalActivity,
//   portalCommunications) are staff-only by in-session decision, so a
//   customer mapped to a portal module there would open a dead screen whose
//   every read answers 403; "dashboard" is the every-operating-role gate and
//   customers hold none of it. The sibling Portal-Appointments /
//   Portal-Invoices / Portal-Vehicles read self-scoped collections and go to
//   "portalcustomer" as normal.
//   Two EXISTING entries also move: "Client-Portal-Appointments" (was
//   "appointments") and "Client-Portal-Vehicles" (was "vehicles") →
//   "portalcustomer". The old mappings blocked customers from their own
//   portal screens — canScreen confines a self-scoped role to portal
//   modules, so a customer holding appointments:vc / vehicles:v was still
//   turned away; "portalcustomer" is the module the portal endpoints
//   enforce, narrowed to the customer's own rows by RLS (app_customer()).
// ── end S3-1 ──
//
// ── Control Room: the platform operator's console ──
// Hand-applied, same precedent as every pack in this header: "Control-Room"
// (app/src/screens/control-room/, routed at /control-room) is "superadmin" —
// the module server/src/security/platform.ts `requirePlatformOperator` checks
// on every /platform/* route. That module is also held by owner and test in
// the design matrix; the server refuses both (scope is not `platform`), and so
// does ControlRoomShell before any Control Room screen renders. No grant in
// PERMS moves. The other nineteen Control Room screens are added here, with
// "superadmin" too, in the same change that routes each one.
// ── end Control Room ──
//
// ── Control Room · staff group ──
// "Control-Room-Staff", "Control-Room-Security", "Control-Room-Help" and
// "Control-Room-More" are "superadmin", the same rule as "Control-Room", added
// beside it in SCREEN_MODULE. (No comment inside that literal: the design
// generator, scripts/port-design-data.mjs, reads it back as JSON.)
// ── end Control Room · staff group ──
// ── Control Room · requests group ──
// "Control-Room-Requests", "Control-Room-Review" and "Control-Room-States"
// are "superadmin", on the same terms as "Control-Room" above. The entries sit
// beside it in SCREEN_MODULE with no marker there: port-design-data.mjs reads
// that literal as JSON, so a comment inside it breaks the generator.
// ── end Control Room · requests group ──
// ── Control Room · support sessions and audit log ──
// "Control-Room-Support" (impersonation, /platform/impersonation, which the
// server gates with requireImpersonationOperator) and "Control-Room-Audit"
// (/platform/audit, requirePlatformOperator) are "superadmin", on the same
// terms as "Control-Room" above. No grant in PERMS moves.
// ── end Control Room · support sessions and audit log ──
import type { Role, PermissionMatrix, FieldRule, SodRule } from '../types'

export const ROLES = [
  {
    "id": "owner",
    "label": "Owner / CEO",
    "ar": "المالك / الرئيس التنفيذي",
    "icon": "Crown",
    "demo": {
      "name": "Abdullah Al-Salis",
      "ar": "عبدالله السالس",
      "email": "owner@salisauto.sa"
    },
    "scope": "all",
    "limit": null,
    "color": "var(--salis-blue)"
  },
  {
    "id": "superadmin",
    "label": "Super Admin",
    "ar": "المشرف العام",
    "icon": "Shield",
    "demo": {
      "name": "Platform Admin",
      "ar": "مشرف المنصة",
      "email": "admin@salisauto.com"
    },
    "scope": "platform",
    "limit": null,
    "color": "var(--salis-navy)"
  },
  {
    "id": "manager",
    "label": "Branch Manager",
    "ar": "مدير الفرع",
    "icon": "UserCog",
    "demo": {
      "name": "Faisal Al-Harbi",
      "ar": "فيصل الحربي",
      "email": "manager@salisauto.sa"
    },
    "scope": "branch",
    "limit": 50000,
    "color": "var(--salis-blue)"
  },
  {
    "id": "advisor",
    "label": "Service Advisor",
    "ar": "مستشار الخدمة",
    "icon": "Headset",
    "demo": {
      "name": "Noura Al-Qahtani",
      "ar": "نورة القحطاني",
      "email": "advisor@salisauto.sa"
    },
    "scope": "branch",
    "limit": 5000,
    "color": "var(--salis-blue-bright)"
  },
  {
    "id": "technician",
    "label": "Technician",
    "ar": "فني",
    "icon": "Wrench",
    "demo": {
      "name": "Saeed Al-Zahrani",
      "ar": "سعيد الزهراني",
      "email": "tech@salisauto.sa"
    },
    "scope": "own",
    "limit": 0,
    "color": "var(--salis-blue-bright)"
  },
  {
    "id": "qc",
    "label": "QC Inspector",
    "ar": "مفتش الجودة",
    "icon": "ClipboardCheck",
    "demo": {
      "name": "Majed Al-Otaibi",
      "ar": "ماجد العتيبي",
      "email": "qc@salisauto.sa"
    },
    "scope": "branch",
    "limit": 0,
    "color": "var(--salis-blue-bright)"
  },
  {
    "id": "parts",
    "label": "Storekeeper",
    "ar": "أمين المستودع",
    "icon": "Package",
    "demo": {
      "name": "Yousef Al-Ghamdi",
      "ar": "يوسف الغامدي",
      "email": "parts@salisauto.sa"
    },
    "scope": "branch",
    "limit": 10000,
    "color": "var(--salis-blue)"
  },
  {
    "id": "accountant",
    "label": "Accountant",
    "ar": "محاسب",
    "icon": "Calculator",
    "demo": {
      "name": "Hessa Al-Mutairi",
      "ar": "حصة المطيري",
      "email": "finance@salisauto.sa"
    },
    "scope": "all",
    "limit": 25000,
    "color": "var(--salis-blue)"
  },
  {
    "id": "hr",
    "label": "HR Manager",
    "ar": "مدير الموارد البشرية",
    "icon": "Users",
    "demo": {
      "name": "Reem Al-Dossari",
      "ar": "ريم الدوسري",
      "email": "hr@salisauto.sa"
    },
    "scope": "all",
    "limit": 15000,
    "color": "var(--salis-blue)"
  },
  {
    "id": "frontdesk",
    "label": "Receptionist",
    "ar": "موظف الاستقبال",
    "icon": "Bell",
    "demo": {
      "name": "Lama Al-Shehri",
      "ar": "لمى الشهري",
      "email": "frontdesk@salisauto.sa"
    },
    "scope": "branch",
    "limit": 0,
    "color": "var(--salis-blue-bright)"
  },
  {
    "id": "callcenter",
    "label": "Call Center Agent",
    "ar": "موظف مركز الاتصال",
    "icon": "PhoneCall",
    "demo": {
      "name": "Turki Al-Anazi",
      "ar": "تركي العنزي",
      "email": "calls@salisauto.sa"
    },
    "scope": "all",
    "limit": 0,
    "color": "var(--salis-blue-bright)"
  },
  {
    "id": "procurement",
    "label": "Procurement Agent",
    "ar": "وكيل المشتريات",
    "icon": "ShoppingCart",
    "demo": {
      "name": "Bandar Al-Subaie",
      "ar": "بندر السبيعي",
      "email": "procurement@salisauto.sa"
    },
    "scope": "all",
    "limit": 20000,
    "color": "var(--salis-blue)"
  },
  {
    "id": "supplier",
    "label": "Supplier",
    "ar": "مورّد",
    "icon": "Truck",
    "demo": {
      "name": "Al-Jazira Parts Co.",
      "ar": "شركة الجزيرة للقطع",
      "email": "supplier@aljazira.sa"
    },
    "scope": "external",
    "limit": 0,
    "color": "var(--salis-orange)"
  },
  {
    "id": "customer",
    "label": "Customer",
    "ar": "عميل",
    "icon": "User",
    "demo": {
      "name": "Ahmed Al-Rashid",
      "ar": "أحمد الراشد",
      "email": "ahmed@example.sa"
    },
    "scope": "self",
    "limit": 0,
    "color": "var(--salis-orange)"
  },
  {
    "id": "fleet_manager",
    "label": "Fleet Manager",
    "ar": "مدير الأسطول",
    "icon": "Truck",
    "demo": {
      "name": "Fleet Manager",
      "ar": "مدير الأسطول",
      "email": "fleet.manager@example.sa"
    },
    "scope": "self",
    "limit": 0,
    "color": "var(--salis-blue)"
  },
  {
    "id": "insurer_assessor",
    "label": "Insurer Assessor",
    "ar": "مقيّم شركة التأمين",
    "icon": "ShieldCheck",
    "demo": {
      "name": "Insurer Assessor",
      "ar": "مقيّم شركة التأمين",
      "email": "insurer.assessor@example.sa"
    },
    "scope": "external",
    "limit": 0,
    "color": "var(--salis-blue)"
  },
  {
    "id": "test",
    "label": "Test User",
    "ar": "مستخدم اختبار",
    "icon": "FlaskConical",
    "demo": {
      "name": "Test User",
      "ar": "مستخدم اختبار",
      "email": "test@salisauto.sa"
    },
    "scope": "all",
    "limit": null,
    "color": "var(--salis-navy)"
  }
] as const satisfies readonly Role[]

/** module → role → granted actions, e.g. "vcex". "" means hidden from nav. */
export const PERMS: PermissionMatrix = {
  "dashboard": {
    "owner": "vedx",
    "manager": "vedx",
    "advisor": "ved",
    "technician": "ved",
    "qc": "ved",
    "parts": "ved",
    "accountant": "vedx",
    "hr": "ved",
    "frontdesk": "ved",
    "callcenter": "ved",
    "procurement": "ved",
    "superadmin": "vedx",
    "test": "vcedax"
  },
  "jobcards": {
    "owner": "vcedax",
    "manager": "vcedax",
    "advisor": "vcea",
    "technician": "ve",
    "qc": "va",
    "parts": "v",
    "accountant": "vx",
    "frontdesk": "vc",
    "callcenter": "v",
    "customer": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "appointments": {
    "owner": "vcedax",
    "manager": "vcedax",
    "advisor": "vced",
    "technician": "v",
    "qc": "",
    "parts": "",
    "accountant": "",
    "hr": "",
    "frontdesk": "vced",
    "callcenter": "vced",
    "procurement": "",
    "customer": "vc",
    "superadmin": "v",
    "test": "vcedax"
  },
  "estimates": {
    "owner": "vcedax",
    "manager": "vceax",
    "advisor": "vce",
    "technician": "v",
    "qc": "",
    "parts": "v",
    "accountant": "vx",
    "frontdesk": "v",
    "callcenter": "v",
    "customer": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "customers": {
    "owner": "vcedax",
    "manager": "vcedx",
    "advisor": "vce",
    "technician": "v",
    "qc": "",
    "parts": "",
    "accountant": "vx",
    "hr": "",
    "frontdesk": "vce",
    "callcenter": "vce",
    "procurement": "",
    "superadmin": "v",
    "test": "vcedax"
  },
  "vehicles": {
    "owner": "vcedax",
    "manager": "vcedx",
    "advisor": "vce",
    "technician": "v",
    "qc": "v",
    "parts": "",
    "accountant": "v",
    "frontdesk": "vce",
    "callcenter": "v",
    "customer": "vc",
    "superadmin": "v",
    "test": "vcedax"
  },
  "inventory": {
    "owner": "vcedax",
    "manager": "vcedax",
    "advisor": "v",
    "technician": "v",
    "qc": "",
    "parts": "vcedax",
    "accountant": "vx",
    "procurement": "vcex",
    "superadmin": "v",
    "test": "vcedax"
  },
  "procurement": {
    "owner": "vcedax",
    "manager": "vcax",
    "advisor": "",
    "technician": "",
    "qc": "",
    "parts": "vc",
    "accountant": "vax",
    "procurement": "vcedax",
    "supplier": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "invoices": {
    "owner": "vcedax",
    "manager": "vceax",
    "advisor": "vc",
    "technician": "",
    "qc": "",
    "parts": "",
    "accountant": "vcedax",
    "frontdesk": "vc",
    "callcenter": "v",
    "customer": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "payments": {
    "owner": "vcedax",
    "manager": "vcax",
    "advisor": "vc",
    "technician": "",
    "qc": "",
    "parts": "",
    "accountant": "vcedax",
    "frontdesk": "vc",
    "callcenter": "",
    "superadmin": "v",
    "test": "vcedax"
  },
  "accounting": {
    "owner": "vax",
    "manager": "vx",
    "accountant": "vcedax",
    "superadmin": "v",
    "test": "vcedax"
  },
  "hr": {
    "owner": "vcedax",
    "manager": "vx",
    "hr": "vcedax",
    "accountant": "vx",
    "superadmin": "v",
    "test": "vcedax"
  },
  "technicians": {
    "owner": "vcedax",
    "manager": "vcedax",
    "advisor": "v",
    "technician": "v",
    "qc": "v",
    "hr": "vcedx",
    "frontdesk": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "crm": {
    "owner": "vcedax",
    "manager": "vcedx",
    "advisor": "vce",
    "callcenter": "vced",
    "superadmin": "v",
    "test": "vcedax"
  },
  "callcenter": {
    "owner": "vx",
    "manager": "vx",
    "advisor": "v",
    "callcenter": "vcedx",
    "frontdesk": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "reports": {
    "owner": "vx",
    "manager": "vx",
    "advisor": "v",
    "technician": "",
    "qc": "v",
    "parts": "vx",
    "accountant": "vx",
    "hr": "vx",
    "procurement": "vx",
    "superadmin": "vx",
    "test": "vcedax"
  },
  "approvals": {
    "owner": "vax",
    "manager": "vax",
    "advisor": "va",
    "technician": "",
    "qc": "",
    "parts": "va",
    "accountant": "vax",
    "hr": "va",
    "frontdesk": "",
    "callcenter": "",
    "procurement": "vax",
    "supplier": "",
    "customer": "",
    "superadmin": "vx",
    "test": "vcedax"
  },
  "kiosk": {
    "owner": "v",
    "manager": "v",
    "advisor": "v",
    "technician": "",
    "qc": "",
    "parts": "",
    "accountant": "",
    "hr": "",
    "frontdesk": "vcex",
    "callcenter": "v",
    "procurement": "",
    "supplier": "",
    "customer": "",
    "superadmin": "v",
    "test": "vcedax"
  },
  "execreports": {
    "owner": "vx",
    "manager": "vx",
    "advisor": "",
    "technician": "",
    "qc": "",
    "parts": "",
    "accountant": "vx",
    "hr": "",
    "frontdesk": "",
    "callcenter": "",
    "procurement": "",
    "superadmin": "vx",
    "test": "vcedax"
  },
  "portaltech": {
    "owner": "v",
    "manager": "v",
    "advisor": "v",
    "technician": "vx",
    "qc": "vx",
    "parts": "",
    "accountant": "",
    "hr": "",
    "frontdesk": "",
    "callcenter": "",
    "procurement": "",
    "superadmin": "v",
    "test": "vcedax"
  },
  "portalcustomer": {
    "owner": "v",
    "manager": "v",
    "advisor": "v",
    "technician": "",
    "qc": "",
    "parts": "",
    "accountant": "",
    "hr": "",
    "frontdesk": "v",
    "callcenter": "v",
    "procurement": "",
    "customer": "vcex",
    "superadmin": "v",
    "test": "vcedax"
  },
  "portalsupplier": {
    "owner": "v",
    "manager": "v",
    "advisor": "",
    "technician": "",
    "qc": "",
    "parts": "v",
    "accountant": "",
    "hr": "",
    "frontdesk": "",
    "callcenter": "",
    "procurement": "v",
    "supplier": "vx",
    "superadmin": "v",
    "test": "vcedax"
  },
  "portalfleet": {
    "owner": "v",
    "manager": "v",
    "fleet_manager": "vcea",
    "superadmin": "v",
    "test": "vcedax"
  },
  "portalinsurer": {
    "owner": "v",
    "manager": "v",
    "insurer_assessor": "vea",
    "superadmin": "v",
    "test": "vcedax"
  },
  "portalprocure": {
    "owner": "v",
    "manager": "v",
    "advisor": "",
    "technician": "",
    "qc": "",
    "parts": "v",
    "accountant": "v",
    "hr": "",
    "frontdesk": "",
    "callcenter": "",
    "procurement": "vx",
    "superadmin": "v",
    "test": "vcedax"
  },
  "insurance": {
    "owner": "vax",
    "manager": "vx",
    "advisor": "vce",
    "accountant": "vcedax",
    "superadmin": "v",
    "test": "vcedax"
  },
  "expenses": {
    "owner": "vcax",
    "manager": "vx",
    "accountant": "vcedax",
    "superadmin": "v",
    "test": "vcedax"
  },
  "ai": {
    "owner": "vcedax",
    "manager": "vce",
    "advisor": "v",
    "accountant": "v",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "aiadmin": {
    "owner": "vcedax",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "admin": {
    "owner": "vcedax",
    "manager": "v",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "departments": {
    "owner": "vcedax",
    "manager": "v",
    "hr": "vc",
    "accountant": "v",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "settings": {
    "owner": "vcedax",
    "manager": "ve",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "superadmin": {
    "owner": "vcedax",
    "superadmin": "vcedax",
    "test": "vcedax"
  },
  "audit": {
    "owner": "vx",
    "manager": "vx",
    "accountant": "vx",
    "superadmin": "vx",
    "test": "vcedax"
  },
  "network": {
    "owner": "vcedax",
    "manager": "vcedx",
    "parts": "vced",
    "procurement": "vcedax",
    "supplier": "vce",
    "superadmin": "v",
    "test": "vcedax"
  },
  "compliance": {
    "owner": "vcedax",
    "manager": "vce",
    "superadmin": "v",
    "test": "vcedax"
  },
  "quality": {
    "owner": "vcedax",
    "manager": "vce",
    "qc": "vce",
    "superadmin": "v",
    "test": "vcedax"
  },
  "safety": {
    "owner": "vcedax",
    "manager": "vce",
    "hr": "v",
    "superadmin": "v",
    "test": "vcedax"
  },
  "timeclock": {
    "owner": "vcedax",
    "manager": "vcex",
    "technician": "vc",
    "hr": "vex",
    "superadmin": "v",
    "test": "vcedax"
  },
  "performance": {
    "owner": "vcedax",
    "manager": "vce",
    "hr": "vcedax",
    "test": "vcedax"
  },
  "impersonation": {
    "superadmin": "vcd",
    "test": "vcedax"
  },
  "receiving": {
    "owner": "vcedax",
    "superadmin": "v",
    "parts": "ve",
    "procurement": "vcedax",
    "test": "vcedax"
  },
  "signonbehalf": {
    "owner": "vc",
    "manager": "vc",
    "advisor": "vc",
    "test": "vcedax"
  }
}

/** Screens that bypass RBAC entirely (auth, errors, design reference). */
export const RBAC_UNGATED: readonly string[] = [
  "EstimateApproval",
  "WaitingRoomBoard",
  "SharedVehicleHistory",
  "CustomerRegister",
  "PublicPortal.FindGarage",
  "Index",
  "RBACSpec",
  "FlowSpec",
  "UI.EmptyStates",
  "UI.LoadingStates",
  "UI.FormValidation",
  "Login",
  "Splash",
  "Welcome",
  "Error404",
  "Maintenance",
  "SessionExpired",
  "AccountLocked",
  "Unauthorized",
  "PrivacyPolicy",
  "TermsConditions",
  "BiometricSetup",
  "CookiePolicy",
  "CreatePIN",
  "ForcePasswordChange",
  "ForgotPassword",
  "InviteAcceptance",
  "LanguageSelection",
  "LogoutConfirmation",
  "Onboarding",
  "OrganizationSelection",
  "OTPVerification",
  "ProfileCompletion",
  "PublicPortal.About",
  "PublicPortal.Accounting",
  "PublicPortal.AI",
  "PublicPortal.Automation",
  "PublicPortal.Blog",
  "PublicPortal.BookDemo",
  "PublicPortal.Careers",
  "PublicPortal.CompanyStory",
  "PublicPortal.ComparePlans",
  "PublicPortal.Contact",
  "PublicPortal.CRM",
  "PublicPortal.CustomerPortal",
  "PublicPortal.DealsOffers",
  "PublicPortal.FAQ",
  "PublicPortal.Features",
  "PublicPortal.Fleet",
  "PublicPortal.GettingStarted",
  "PublicPortal.Industries",
  "PublicPortal.Insurance",
  "PublicPortal.Integrations",
  "PublicPortal.Landing",
  "PublicPortal.Loans",
  "PublicPortal.MiniERP",
  "PublicPortal.PartsAccessories",
  "PublicPortal.Platform",
  "PublicPortal.Pricing",
  "PublicPortal.Products",
  "PublicPortal.RequestDemo",
  "PublicPortal.Resources",
  "PublicPortal.RoiCalculator",
  "PublicPortal.Security",
  "PublicPortal.Services",
  "PublicPortal.Solutions",
  "PublicPortal.SpareParts",
  "PublicPortal.SupplierPortal",
  "PublicPortal.SupplyChain",
  "PublicPortal.Support",
  "PublicPortal.TechnicianPortal",
  "PublicPortal.Workshop",
  "RegionSelection",
  "Register",
  "ResetPassword",
  "RoleSelection",
  "SocialLogin",
  "SSOLogin",
  "TwoFactorVerification",
  "UI.ActivityFeed",
  "UI.AdvancedFilters",
  "UI.Attachments",
  "UI.CalendarView",
  "UI.CardView",
  "UI.Charts",
  "UI.Comments",
  "UI.ExportCenter",
  "UI.ImportCenter",
  "UI.KanbanView",
  "UI.ListView",
  "UI.MapView",
  "UI.MediaGallery",
  "UI.Messages",
  "UI.Modals.Actions",
  "UI.Modals.Capture",
  "UI.Modals.CRUD",
  "UI.Modals.Data",
  "UI.Modals.Lifecycle",
  "UI.Modals.Status",
  "UI.TableView",
  "UI.TimelineView",
  "WorkspaceSelection"
]

// ── BLK-013 pack S: accounts payable & refunds ──
// "Accounts-Payable": "accounting" and "Refund-Management": "invoices" — the last
// two entries of SCREEN_MODULE below — are hand-applied like the exception
// entries named in this file's header (precedent: Support Chat Dashboard).
// Both narrow access and widen nothing: no cell in PERMS moves.
//
// Accounts Payable reads `supplierBills` and GET /accounting/payables/summary,
// both gated server-side on `accounting:v`, and every action in it is an
// `accounting` grant (c record, e pay / void a draft, a post / void a posted
// bill). Gating the screen on the same module means the roles without it —
// advisor, technician, qc, parts, hr, frontdesk, callcenter, procurement,
// supplier, customer — cannot open a screen whose only reads answer 403; it
// carried no module until now, so every role reached it.
//
// Refund Management reads GET /credit-notes, gated on `invoices:v`, so the
// screen is gated on `invoices`. That module already reaches advisor and
// frontdesk (`vc`) and callcenter (`v`): they may see the list, exactly as
// they may already read the invoices it credits; issuing (`invoices:e`) and
// paying a refund (`payments:c` + `invoices:e`) stay refused by the server
// and disabled by each row's server-reported standing. `customer` holds
// `invoices:v` but is self-scoped, so canScreen confines it to its portal —
// and the server's r_self deny would give it an empty list regardless.
//
// "Supplier-Bill-Detail": "accounting" is hand-applied the same way, and for
// the same reason: the screen is the bill itself — its invoice lines, the
// journal items it posted and the order behind it — and every one of those
// reads is an `accounting` read (the bill through `supplierBills`, the ledger
// through GET /accounting/journal-items, the order's lines through
// GET /accounting/supplier-bills/:id/lines), all three gated on
// `accounting:v`. Gating it on the same module means the roles without it
// cannot open a screen whose every read would answer 403.
//
// "Purchase-Order-Detail": "procurement" is hand-applied the same way, and it
// is gated on the module the *data* belongs to rather than the one the screen
// sits in: the order is read through `purchaseOrders` and
// GET /procurement/purchase-orders/:id/lines, both `procurement` reads. The
// accountant holds `procurement:vax`, so the finance user who opens the order
// behind a bill can read it; the roles without it cannot open a screen whose
// reads would answer 403. Its ledger tab is an `accounting` read and says so
// when the role has no accounting grant.
// Spare parts flow (P1-P3) — three hand-applied SCREEN_MODULE entries, each on the
// module its routes enforce (`server/src/routes/parts-flow.ts`): "Parts-Desk"
// and "Parts-Receiving" read and write the request, quotes, match and receipt
// under `procurement` (the storekeeper holds `vce`), and "Parts-Approval" is the
// customer's own offer and decision (`portalcustomer`, self-scoped), confined to
// the customer role by SCREEN_ROLES in src/data/rbac.ts. No grant moves.
// Insurance payer flow (I1-I4): "Insurance-Job-Claim" is the garage's claim
// (`insurance`, `server/src/routes/insurance-flow.ts`), "Insurance-Settlement"
// is on `insurance` too, so invoice viewers outside the insurance desk get no
// link to it (its reads need `invoices:v`, remittances `payments:c`),
// "Insurer-Review" is the assessor's own queue (`portalinsurer`, held by the
// insurer_assessor role and confined to it by SCREEN_ROLES) and "Customer-Claim-Tracker" is the
// policyholder's own claim (`portalcustomer`, confined to the customer role).
// ── end pack S ──
// MM-08 — "Client-Portal-Notification-Preferences" reads and writes
// `server/src/routes/customer-notification-preferences.ts`, which requires
// `portalcustomer:v` AND the `self` scope. Gating the screen on the portal
// module means no role opens a screen whose reads would answer 403, and the
// self-scope check inside the route keeps it to the caller's own rows.
// OC-03 — "Privacy-Requests" reads and writes `server/src/routes/pdpl.ts`'s
// staff half, which requires the `compliance` module: `v` to read the queue and
// the consent register, `e` to move a request, `c` to set the response period
// and `d` to carry out an erasure. That is the module the obligations register
// and the waste-disposal records already use, so a tenant that has decided who
// answers for compliance has already decided who answers for this, and no grant
// in PERMS moved. "Client-Portal-Privacy-Requests" is the data subject's own
// half and is gated on `portalcustomer`, exactly as the notification
// preferences beside it: the route requires `portalcustomer:v` AND the `self`
// scope, so no role opens a screen whose reads would answer 403.
// The note lives above the object on purpose: `scripts/build-registry.mjs`
// reads this map by slicing the literal and parsing it as JSON, so a comment
// *inside* the braces would break the registry build.
/* MM-05: "Vehicle-Cost-Report" is "accounting", not "vehicles". The route
 * reads vehicles, invoices, insurance policies and the fleet membership, and
 * gates on all four — `vehicles:v` ∧ `invoices:v` ∧ `insurance:v` ∧
 * `customers:v` is exactly owner, superadmin, manager, accountant and test,
 * which is the same set `accounting:v` holds. Putting it on "vehicles" would
 * list it for the technician, advisor and front-desk roles the route refuses,
 * which is a dead entry in the navigation.
 *
 * The reasoning lives here, above the literal, and not inside it: the
 * generator reads this object with a plain `JSON.parse` of the braces
 * (`scripts/build-registry.mjs` `pickObject`), so a comment between the
 * entries would fail the build rather than document it.
 *
 * "Client-Portal-Approvals" is gated on `portalcustomer` like the client-portal
 * screens beside it. Its one read is `GET /estimates` (`estimates:v`), and
 * every role holding `portalcustomer:v` also holds `estimates:v`, so no role
 * is listed a screen whose read answers 403. Signing goes through
 * `CustomerApproval`'s one-time-code routes, which check the caller there. */
// "Accounts-Receivable" is `accounting`, not `invoices`: it totals what every
// customer owes, and an advisor or the front desk holds `invoices` to bill one
// customer at a time. No grant moves; the summary route is unchanged.
export const SCREEN_MODULE: Record<string, string> = {
  "TechnicianPortal": "portaltech",
  "TechnicianPortal.JobDetail": "portaltech",
  "TechnicianKB": "technicians",
  "CustomerPortal": "portalcustomer",
  "CustomerPortal.Booking": "portalcustomer",
  "CustomerPortal.Vehicles": "portalcustomer",
  "KioskCheckIn": "kiosk",
  "SupplierPortal": "portalsupplier",
  "SupplierPortal.Orders": "portalsupplier",
  "ProcurementPortal": "portalprocure",
  "ProcurementPortal.Requisitions": "portalprocure",
  "SuperAdmin": "superadmin",
  "FinancialStatements": "accounting",
  "Dashboard": "dashboard",
  "JobCards": "jobcards",
  "JobCardDetail": "jobcards",
  "Job-Detail": "jobcards",
  "WorkshopCheckIn": "jobcards",
  "WorkshopInspection": "jobcards",
  "WorkshopEstimate": "estimates",
  "WorkshopQC": "jobcards",
  "WorkshopSignature": "jobcards",
  "WorkshopDelivery": "jobcards",
  "Appointments": "appointments",
  "AppointmentCalendar": "appointments",
  "Estimates": "estimates",
  "EstimateDetail": "estimates",
  "Customers": "customers",
  "CustomerDetail": "customers",
  "NewCustomer": "customers",
  "CustomerFeedback": "customers",
  "Vehicles": "vehicles",
  "VehicleDetail": "vehicles",
  "FleetManagement": "vehicles",
  "FleetContract": "vehicles",
  "FleetPlan": "vehicles",
  "FleetInvoice": "invoices",
  "FleetPortal": "portalcustomer",
  "Inventory": "inventory",
  "PurchaseOrder": "procurement",
  "PartsNetwork": "network",
  "PartsSupplyNetwork": "network",
  "Invoices": "invoices",
  "InvoiceDetail": "invoices",
  "InvoiceCreate": "invoices",
  "InvoicePreview": "invoices",
  "Payments": "payments",
  "Receipts": "payments",
  "ChartOfAccounts": "accounting",
  "JournalEntries": "accounting",
  "Expenses": "expenses",
  "TaxManagement": "accounting",
  "Tasks": "crm",
  "VAT-Settings": "accounting",
  "ZATCA-Settings": "accounting",
  "Zakat-Settings": "accounting",
  "BankReconciliation": "accounting",
  "FinancialReports": "accounting",
  "HRPayroll": "hr",
  "HRReports": "hr",
  "Technicians": "technicians",
  "TechnicianSchedule": "technicians",
  "Departments": "departments",
  "Staff-Directory": "hr",
  "HR-Management": "hr",
  "LeadPipeline": "crm",
  "LeadDetail": "crm",
  "Opportunities": "crm",
  "Campaigns": "crm",
  "EmailMarketing": "crm",
  "SMSCampaigns": "crm",
  "WhatsAppCampaigns": "crm",
  "CustomerSegments": "crm",
  "CRMTasks": "crm",
  "CRMCalendar": "crm",
  "CallCenter": "callcenter",
  "CallCenter.Logs": "callcenter",
  "Inbox": "callcenter",
  "Reports": "reports",
  "ReportsAnalytics": "reports",
  "ExecutiveReports": "execreports",
  "OperationalReports": "reports",
  "WorkshopReports": "reports",
  "InventoryReports": "reports",
  "SalesReports": "execreports",
  "InsuranceReports": "execreports",
  "LoanReports": "execreports",
  "CustomReports": "reports",
  "BIDashboard": "execreports",
  "AIAssistant": "ai",
  "PromptLibrary": "ai",
  "KnowledgeBase": "ai",
  "WorkflowBuilder": "aiadmin",
  "AgentDashboard": "ai",
  "AgentRegistry": "aiadmin",
  "ConversationHistory": "aiadmin",
  "ModelSettings": "aiadmin",
  "AIAnalytics": "ai",
  "AutomationRules": "aiadmin",
  "AI-Automation": "aiadmin",
  "Smart-Damage-Assessment": "jobcards",
  "ML-Fraud-Detection": "ai",
  "Neural-Network-Prediction": "ai",
  "Voice-Commands": "ai",
  "Voice-Command-Interface": "ai",
  "Smart-Parts-Recommender": "estimates",
  "Smart-Parts-Recommendations": "estimates",
  "AI-Scheduling": "appointments",
  "Smart-Assignment": "jobcards",
  "Predictive-Maintenance": "vehicles",
  "Predictive-Diagnostics": "jobcards",
  "Smart-Inventory-Forecasting": "inventory",
  "Organizations": "superadmin",
  "Branches": "admin",
  "UsersTeams": "admin",
  "RolesPermissions": "superadmin",
  "Integrations": "admin",
  "Templates": "admin",
  "Settings": "settings",
  "AdvancedSettings": "settings",
  "Backup": "superadmin",
  "Subscription": "settings",
  "NotificationCenter": "dashboard",
  "GlobalSearch": "dashboard",
  "Profile": "dashboard",
  "AuditLog": "audit",
  "ApprovalInbox": "approvals",
  "DeclinedJobs": "estimates",
  "CannedJobs": "estimates",
  "Parts-Catalogue": "inventory",
  "Close-The-Month": "accounting",
  "HealthCheckReport": "jobcards",
  "Warranty-Management": "accounting",
  "Internal-Warehouse": "inventory",
  "Training-LMS": "hr",
  "Technician-Leaderboards": "hr",
  "Productivity-Tracker": "hr",
  "Support-Chat-Dashboard": "callcenter",
  "CustomerApproval": "estimates",
  "OBDDiagnostics": "jobcards",
  "DiagnosticReport": "jobcards",
  "OEMIntegrations": "settings",
  "SystemIntegrations": "settings",
  "Observability": "settings",
  "Insurance-Claims": "insurance",
  "Claim-Settlement": "insurance",
  "ClaimDetail": "insurance",
  "ClaimSubmit": "insurance",
  "Payroll-Management": "hr",
  "Timesheet-Management": "hr",
  "Timeclock-Payroll": "hr",
  "Leave-Requests": "hr",
  "Interactive-3D-Parts": "inventory",
  "Purchase-Agent-Payments": "procurement",
  "Purchase-Agent-Suppliers": "procurement",
  "Client-Portal-Appointments": "portalcustomer",
  "Client-Portal-Vehicles": "portalcustomer",
  "Technician-Portal-Dashboard": "jobcards",
  "Technician-Portal-My-Jobs": "jobcards",
  "Workshop-Calendar": "jobcards",
  "Email-Marketing-Campaigns": "crm",
  "Customers-List": "customers",
  "CustomerApp.Wallet": "portalcustomer",
  "CustomerApp.Orders": "portalcustomer",
  "CustomerApp.Marketplace": "portalcustomer",
  "CustomerApp.Notifications": "portalcustomer",
  "Data-Backup": "superadmin",
  "Data-Import-Export": "admin",
  "Odoo-Import": "accounting",
  "Accounting-Config": "accounting",
  "Loyalty-Program": "crm",
  "Customer-Loyalty": "crm",
  "Referral-Program": "crm",
  "Marketing-Automation": "crm",
  "Appointment-Reminders": "appointments",
  "Chat": "callcenter",
  "VIN-Decoder": "vehicles",
  "Vehicle-Health-Monitoring": "vehicles",
  "Diagnostics-OBD-Hub": "jobcards",
  "Towing-Assistance": "jobcards",
  "Towing-Services": "jobcards",
  "Routing-Optimizer": "jobcards",
  "Video-Estimates": "estimates",
  "OEM-Software-Subscriptions": "settings",
  "Document-Management": "admin",
  "Data-Retention": "admin",
  "Data-Subject-Requests": "admin",
  "Franchise-Management": "admin",
  "Globalization-Layer": "settings",
  "Tools": "inventory",
  "Sales-Guide": "crm",
  "Service-Bay-Dashboard": "jobcards",
  "Blocked-Work": "jobcards",
  "GatePass": "jobcards",
  "Floor-Board": "jobcards",
  "Quotes": "estimates",
  "Quote-New": "estimates",
  "Daily-Close": "payments",
  "RecordPayment": "payments",
  "Report-Export": "reports",
  "Accounting-Dashboard": "accounting",
  "Part-Detail": "inventory",
  "Parts-Quotes": "network",
  "Goods-Receipt": "procurement",
  "Notification-Settings": "settings",
  "System-Status": "settings",
  "Certifications": "hr",
  "My-Training": "dashboard",
  "Control-Room": "superadmin",
  "Control-Room-Staff": "superadmin",
  "Control-Room-Security": "superadmin",
  "Control-Room-Help": "superadmin",
  "Control-Room-More": "superadmin",
  "Control-Room-Requests": "superadmin",
  "Control-Room-Review": "superadmin",
  "Control-Room-States": "superadmin",
  "Control-Room-Tickets": "superadmin",
  "Control-Room-Ticket": "superadmin",
  "Control-Room-Comms": "superadmin",
  "Control-Room-WhatsApp": "superadmin",
  "Control-Room-Tenants": "superadmin",
  "Control-Room-Tenant": "superadmin",
  "Control-Room-Billing": "superadmin",
  "Control-Room-Partners": "superadmin",
  "Control-Room-Health": "superadmin",
  "Control-Room-Incident": "superadmin",
  "Control-Room-Releases": "superadmin",
  "Control-Room-Analytics": "superadmin",
  "Control-Room-Support": "superadmin",
  "Control-Room-Audit": "superadmin",
  "Reception-Queue": "appointments",
  "BookAppointment": "appointments",
  "Booking-Services": "settings",
  "Computer-Vision-QC": "jobcards",
  "Vehicle-Checklist": "jobcards",
  "Digital-Vehicle-Walkaround": "jobcards",
  "Live-Service-Tracking": "jobcards",
  "Service-Templates": "estimates",
  "Tire-Management": "vehicles",
  "Vehicle-Storage": "vehicles",
  "Loaner-Vehicles": "vehicles",
  "CustomerApp.Appointments": "portalcustomer",
  "CustomerApp.Garage": "portalcustomer",
  "CustomerApp.Home": "portalcustomer",
  "CustomerApp.Insurance": "portalcustomer",
  "CustomerApp.Loans": "portalcustomer",
  "CustomerApp.Profile": "portalcustomer",
  "CustomerApp.ServiceTracking": "portalcustomer",
  "Client-Portal-Dashboard": "portalcustomer",
  "Client-Portal-Invoices": "portalcustomer",
  "Client-Portal-Profile": "portalcustomer",
  "Client-Portal-Service-History": "portalcustomer",
  "Client-Portal-Live-Tracking": "portalcustomer",
  "Client-Portal-Reminders": "portalcustomer",
  "Client-Portal-Review-Chat": "portalcustomer",
  "Client-Portal-Notification-Preferences": "portalcustomer",
  "Client-Portal-Privacy-Requests": "portalcustomer",
  "Client-Portal-Approvals": "portalcustomer",
  "Customer-App-Booking": "portalcustomer",
  "Customer-App-Vehicles": "portalcustomer",
  "Customer-App-Payments": "portalcustomer",
  "Portal-Dashboard": "portalcustomer",
  "Portal-Appointments": "portalcustomer",
  "Portal-Invoices": "portalcustomer",
  "Portal-Vehicles": "portalcustomer",
  "Portal-Communications": "portalcustomer",
  "Technician-Portal-Parts": "portaltech",
  "Technician-Portal-Documentation": "portaltech",
  "Technician-Portal-Guides": "portaltech",
  "Technician-Portal-Software": "portaltech",
  "Technician-App-Home": "portaltech",
  "Technician-App-Lookup": "portaltech",
  "Vendor-Supplier-Portal": "portalsupplier",
  "PartsNetwork.Incoming": "network",
  "PartsNetwork.Members": "network",
  "PartsNetwork.Orders": "network",
  "PartsNetwork.Quotations": "network",
  "PartsNetwork.Requests": "network",
  "PartsNetwork.SendRequest": "network",
  "Parts-Network-Dashboard": "network",
  "Parts-Network-My-Requests": "network",
  "Parts-Network-Incoming-Requests": "network",
  "Parts-Marketplace": "network",
  "Purchase-Agent-Dashboard": "procurement",
  "Purchase-Agent-Tasks": "procurement",
  "Purchase-Agent-Quotations": "procurement",
  "Purchase-Agent-Delivery": "procurement",
  "Purchase-Agent-Orders": "procurement",
  "Purchase-Agent-Inventory": "procurement",
  "Purchase-Agent-Price-Compare": "network",
  "Purchase-Agent-Tracking": "procurement",
  "Purchase-Agent-Reports": "procurement",
  "Suppliers": "procurement",
  "Purchase-Orders": "procurement",
  "Dashboard-Home": "dashboard",
  "Welcome-Page": "dashboard",
  "Dashboard-Main": "dashboard",
  "KPI-Dashboard": "execreports",
  "Dashboard-Widgets": "dashboard",
  "Notifications": "dashboard",
  "User-Profile": "dashboard",
  "User-Settings": "dashboard",
  "Customer-Reviews-Ratings": "crm",
  "Customer-LTV-Analysis": "crm",
  "Marketing-Hub": "crm",
  "Social-Media-Integration": "crm",
  "Social-Media-Monitoring": "crm",
  "Google-My-Business": "crm",
  "Task-Management": "crm",
  "VR-Showroom": "crm",
  "Video-Consultations": "crm",
  "Calendar": "appointments",
  "Vehicles-List": "vehicles",
  "Vehicle-History": "vehicles",
  "Vehicle-Tracking": "vehicles",
  "Fleet-Tracking": "vehicles",
  "Telematics-Integration": "vehicles",
  "License-Plate-Recognition": "vehicles",
  "Blockchain-Service-History": "vehicles",
  "Vehicle-Inspections": "jobcards",
  "Quality-Control": "jobcards",
  "Drone-Inspection": "jobcards",
  "Stripe-Payment-Processing": "payments",
  "Inventory-Management": "inventory",
  "Parts-Availability": "inventory",
  "Parts-Auto-Reorder": "procurement",
  "Automated-Reordering": "procurement",
  "Spare-Parts": "inventory",
  "Barcode-Scanner": "inventory",
  "Dynamic-Pricing": "inventory",
  "Intelligent-Price-Optimizer": "inventory",
  "Equipment-Calibration": "quality",
  "Privacy-Requests": "compliance",
  "Technician-Management": "technicians",
  "AR-Repair-Guide": "technicians",
  "Technician-Performance": "hr",
  "Wearable-Integration": "hr",
  "Safety-Incidents": "safety",
  "Business-Intelligence": "execreports",
  "Business-Intelligence-Dashboard": "execreports",
  "Business-Heatmaps": "execreports",
  "Profit-Analysis": "execreports",
  "Multi-Location-Dashboard": "execreports",
  "General-Ledger": "accounting",
  "Trial-Balance": "accounting",
  "Balance-Sheet": "accounting",
  "Income-Statement": "accounting",
  "Cash-Flow-Statement": "accounting",
  "Bank-Account-Management": "accounting",
  "Budget-Management": "accounting",
  "Capital-Management": "accounting",
  "Assets-Management": "accounting",
  "Liabilities-Management": "accounting",
  "Equity-Management": "accounting",
  "Retained-Earnings": "accounting",
  "Cost-Centers": "accounting",
  "Loss-Account": "accounting",
  "Partners-Current-Account": "accounting",
  "Expense-Tracking": "expenses",
  "Expenses-Management": "expenses",
  "Accounting-Integration": "accounting",
  "Financial-Settings": "accounting",
  "Contract-Management": "accounting",
  "Smart-Contracts": "accounting",
  "Accounts-Receivable": "accounting",
  "Sales-Management": "invoices",
  "Compliance-Management": "compliance",
  "Environmental-Compliance": "compliance",
  "ISO-Quality-Management": "quality",
  "Role-Management": "admin",
  "Document-OCR": "admin",
  "Mobile-Device-Management": "admin",
  "System-Settings": "settings",
  "Security-Settings": "settings",
  "SMS-Integration": "settings",
  "Digital-Signage": "settings",
  "Security-Cameras": "settings",
  "Sustainable-Energy-Monitoring": "settings",
  "Emerging-Technologies": "ai",
  "NextGen-Technologies": "ai",
  "IoT-Dashboard": "ai",
  "Edge-Computing": "ai",
  "Digital-Twin-Viewer": "ai",
  "Quantum-Computing": "ai",
  "AR-Overlay": "ai",
  "Accounts-Payable": "accounting",
  "Refund-Management": "invoices",
  "Technician-Portal-Time-Clock": "timeclock",
  "Brand-Identity": "admin",
  "Technician-Portal-Job-Timer": "timeclock",
  "Supervisor-Job-Timer-Approvals": "timeclock",
  "Technician-App-Clock": "timeclock",
  "Technician-Portal-Attendance": "timeclock",
  "Technician-Portal-Profile": "portaltech",
  "Technician-App-Profile": "portaltech",
  "Staff-Scheduling": "technicians",
  "Staff-Performance-Review": "dashboard",
  "Native.iOS": "portalcustomer",
  "Native.Android": "portalcustomer",
  "Fuel-Log": "vehicles",
  "Vehicle-Cost-Report": "accounting",
  "Supplier-Bill-Detail": "accounting",
  "Purchase-Order-Detail": "procurement",
  "Parts-Desk": "procurement",
  "Parts-Receiving": "procurement",
  "Parts-Approval": "portalcustomer",
  "Fleet-Check-In": "jobcards",
  "Fleet-Estimate": "estimates",
  "Fleet-Repair-QC": "jobcards",
  "Fleet-Release": "jobcards",
  "Fleet-Billing": "invoices",
  "Fleet-Manager-Home": "portalfleet",
  "Fleet-Manager-Approvals": "portalfleet",
  "Fleet-Manager-Statement": "portalfleet",
  "Insurance-Job-Claim": "insurance",
  "Insurance-Settlement": "insurance",
  "Insurer-Review": "portalinsurer",
  "Customer-Claim-Tracker": "portalcustomer"
}

/** Field-level redaction: which roles may NOT see each field. */
export const FIELD_RULES: readonly FieldRule[] = [
  {
    "field": "Part cost / margin",
    "ar": "تكلفة القطعة / الهامش",
    "hidden": [
      "advisor",
      "technician",
      "qc",
      "frontdesk",
      "callcenter",
      "customer",
      "supplier",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Labour cost rate",
    "ar": "تكلفة أجر العمل",
    "hidden": [
      "technician",
      "qc",
      "frontdesk",
      "callcenter",
      "customer",
      "supplier",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Employee salary",
    "ar": "راتب الموظف",
    "hidden": [
      "manager",
      "advisor",
      "technician",
      "qc",
      "parts",
      "frontdesk",
      "callcenter",
      "procurement",
      "supplier",
      "customer",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Supplier purchase price",
    "ar": "سعر الشراء من المورد",
    "hidden": [
      "advisor",
      "technician",
      "qc",
      "frontdesk",
      "callcenter",
      "customer",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Customer contact details",
    "ar": "بيانات اتصال العميل",
    "hidden": [
      "technician",
      "qc",
      "supplier",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Customer spend",
    "ar": "إجمالي إنفاق العميل",
    "hidden": [
      "technician"
    ]
  },
  {
    "field": "Estimate prices",
    "ar": "أسعار عرض السعر",
    "hidden": [
      "technician"
    ]
  },
  {
    "field": "Bank account details",
    "ar": "بيانات الحساب البنكي",
    "hidden": [
      "advisor",
      "technician",
      "qc",
      "parts",
      "frontdesk",
      "callcenter",
      "hr",
      "procurement",
      "supplier",
      "customer",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Branch P&L",
    "ar": "أرباح وخسائر الفرع",
    "hidden": [
      "advisor",
      "technician",
      "qc",
      "parts",
      "frontdesk",
      "callcenter",
      "procurement",
      "supplier",
      "customer",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Inspection internal notes",
    "ar": "ملاحظات الفحص الداخلية",
    "hidden": [
      "customer",
      "supplier",
      "fleet_manager",
      "insurer_assessor"
    ]
  },
  {
    "field": "Booking notes",
    "ar": "ملاحظات الحجز",
    "hidden": [
      "customer",
      "supplier",
      "fleet_manager",
      "insurer_assessor"
    ]
  }
]

/** Duty pairs that must never sit with one person. */
export const SOD: readonly SodRule[] = [
  {
    "a": "Raise purchase order",
    "b": "Approve purchase order",
    "ar": [
      "رفع أمر شراء",
      "اعتماد أمر شراء"
    ],
    "risk": "high"
  },
  {
    "a": "Create supplier",
    "b": "Approve supplier payment",
    "ar": [
      "إنشاء مورد",
      "اعتماد دفعة للمورد"
    ],
    "risk": "high"
  },
  {
    "a": "Post journal entry",
    "b": "Approve journal entry",
    "ar": [
      "تسجيل قيد",
      "اعتماد قيد"
    ],
    "risk": "high"
  },
  {
    "a": "Perform repair",
    "b": "Pass quality check",
    "ar": [
      "تنفيذ الإصلاح",
      "اعتماد فحص الجودة"
    ],
    "risk": "high"
  },
  {
    "a": "Issue stock",
    "b": "Adjust stock count",
    "ar": [
      "صرف مخزون",
      "تعديل جرد المخزون"
    ],
    "risk": "medium"
  },
  {
    "a": "Create employee",
    "b": "Approve payroll run",
    "ar": [
      "إنشاء موظف",
      "اعتماد مسير الرواتب"
    ],
    "risk": "medium"
  }
]
