# BLK-004 buckets (from main's MASTER_REGISTRY.json, 2026-09-19)

224 PRODUCT capabilities are flagged mock-only (`dataBacked: false`). Split:

- **Bucket A, 62 screens: reclassify, no code.** Public website and auth/legal pages that render content, not a collection. Add a `contentOnly` (or similar) flag in `build-registry.mjs` so `dataBacked` is not owed, and BLK-004 drops by 62 in one PR.
- **Bucket B, 50 screens: wire to an existing contract entity.** One PR per entity group, merged serially.
- **Bucket C, 112 screens: no entity exists.** Convert to the honest `EmptyState` GAP pattern already used in waves 6 to 9, in one mechanical PR, or decide the feature is out of scope and retire the screen.

## Bucket A: reclassify — DONE

Implemented in `app/scripts/build-registry.mjs`: auth and public surfaces now carry `CONTENT_ONLY` instead of `MOCK_ONLY`. BLK-004 fell from 237 to 170 (67 screens; the registry had grown since the 62 counted below).

| Screen | Route | Domain |
|---|---|---|
| AccountLocked | `/account-locked` | auth |
| BiometricSetup | `/biometric-setup` | auth |
| CookiePolicy | `/cookie-policy` | auth |
| CreatePIN | `/create-pin` | auth |
| Error404 | `/error404` | auth |
| ForgotPassword | `/forgot-password` | auth |
| InviteAcceptance | `/invite-acceptance` | auth |
| LanguageSelection | `/language-selection` | auth |
| Login | `/login` | auth |
| LogoutConfirmation | `/logout-confirmation` | auth |
| Maintenance | `/maintenance` | auth |
| OTPVerification | `/otpverification` | auth |
| Onboarding | `/onboarding` | auth |
| OrganizationSelection | `/organization-selection` | auth |
| PrivacyPolicy | `/privacy-policy` | auth |
| ProfileCompletion | `/profile-completion` | auth |
| RegionSelection | `/region-selection` | auth |
| Register | `/register` | auth |
| ResetPassword | `/reset-password` | auth |
| RoleSelection | `/role-selection` | auth |
| SSOLogin | `/ssologin` | auth |
| SessionExpired | `/session-expired` | auth |
| SocialLogin | `/social-login` | auth |
| Splash | `/splash` | auth |
| TermsConditions | `/terms-conditions` | auth |
| TwoFactorVerification | `/two-factor-verification` | auth |
| Unauthorized | `/unauthorized` | auth |
| Welcome | `/welcome` | auth |
| PublicPortal.AI | `/public-portal/ai` | website |
| PublicPortal.About | `/public-portal/about` | website |
| PublicPortal.Accounting | `/public-portal/accounting` | website |
| PublicPortal.Automation | `/public-portal/automation` | website |
| PublicPortal.Blog | `/public-portal/blog` | website |
| PublicPortal.BookDemo | `/public-portal/book-demo` | website |
| PublicPortal.CRM | `/public-portal/crm` | website |
| PublicPortal.Careers | `/public-portal/careers` | website |
| PublicPortal.Contact | `/public-portal/contact` | website |
| PublicPortal.CustomerPortal | `/public-portal/customer-portal` | website |
| PublicPortal.DealsOffers | `/public-portal/deals-offers` | website |
| PublicPortal.FAQ | `/public-portal/faq` | website |
| PublicPortal.Features | `/public-portal/features` | website |
| PublicPortal.Fleet | `/public-portal/fleet` | website |
| PublicPortal.Industries | `/public-portal/industries` | website |
| PublicPortal.Insurance | `/public-portal/insurance` | website |
| PublicPortal.Integrations | `/public-portal/integrations` | website |
| PublicPortal.Landing | `/public-portal/landing` | website |
| PublicPortal.Loans | `/public-portal/loans` | website |
| PublicPortal.MiniERP | `/public-portal/mini-erp` | website |
| PublicPortal.PartsAccessories | `/public-portal/parts-accessories` | website |
| PublicPortal.Pricing | `/public-portal/pricing` | website |
| PublicPortal.Products | `/public-portal/products` | website |
| PublicPortal.RequestDemo | `/public-portal/request-demo` | website |
| PublicPortal.Resources | `/public-portal/resources` | website |
| PublicPortal.RoiCalculator | `/public-portal/roi-calculator` | website |
| PublicPortal.Security | `/public-portal/security` | website |
| PublicPortal.Services | `/public-portal/services` | website |
| PublicPortal.Solutions | `/public-portal/solutions` | website |
| PublicPortal.SpareParts | `/public-portal/spare-parts` | website |
| PublicPortal.SupplierPortal | `/public-portal/supplier-portal` | website |
| PublicPortal.Support | `/public-portal/support` | website |
| PublicPortal.TechnicianPortal | `/public-portal/technician-portal` | website |
| PublicPortal.Workshop | `/public-portal/workshop` | website |

## Bucket B: wire to an entity

### `part` (19)
| Screen | Route | Module |
|---|---|---|
| Partners-Current-Account | `/partners-current-account` | None |
| Parts-Auto-Reorder | `/parts-auto-reorder` | None |
| Parts-Availability | `/parts-availability` | None |
| Parts-Marketplace | `/parts-marketplace` | None |
| Parts-Network-Dashboard | `/parts-network-dashboard` | None |
| Parts-Network-Incoming-Requests | `/parts-network-incoming-requests` | None |
| Parts-Network-My-Requests | `/parts-network-my-requests` | None |
| PartsNetwork | `/parts-network` | network |
| PartsNetwork.Incoming | `/parts-network/incoming` | None |
| PartsNetwork.Members | `/parts-network/members` | None |
| PartsNetwork.Orders | `/parts-network/orders` | None |
| PartsNetwork.Quotations | `/parts-network/quotations` | None |
| PartsNetwork.Requests | `/parts-network/requests` | None |
| PartsNetwork.SendRequest | `/parts-network/send-request` | None |
| PartsSupplyNetwork | `/parts-supply-network` | network |
| Smart-Parts-Recommendations | `/smart-parts-recommendations` | None |
| Smart-Parts-Recommender | `/smart-parts-recommender` | None |
| Spare-Parts | `/spare-parts` | None |
| Technician-Portal-Parts | `/technician-portal-parts` | None |

### `customer` (9)
| Screen | Route | Module |
|---|---|---|
| Customer-App-Booking | `/customer-app-booking` | None |
| Customer-LTV-Analysis | `/customer-ltv-analysis` | None |
| Customer-Loyalty | `/customer-loyalty` | None |
| Customer-Reviews-Ratings | `/customer-reviews-ratings` | None |
| CustomerApp.Marketplace | `/customer-app/marketplace` | None |
| CustomerApp.Notifications | `/customer-app/notifications` | None |
| CustomerApp.Orders | `/customer-app/orders` | None |
| CustomerApp.Profile | `/customer-app/profile` | None |
| CustomerApp.Wallet | `/customer-app/wallet` | None |

### `procurement` (8)
| Screen | Route | Module |
|---|---|---|
| ProcurementPortal.Requisitions | `/procurement-portal/requisitions` | portalprocure |
| Purchase-Agent-Delivery | `/purchase-agent-delivery` | None |
| Purchase-Agent-Price-Compare | `/purchase-agent-price-compare` | None |
| Purchase-Agent-Quotations | `/purchase-agent-quotations` | None |
| Purchase-Agent-Reports | `/purchase-agent-reports` | None |
| Purchase-Agent-Tasks | `/purchase-agent-tasks` | None |
| Purchase-Agent-Tracking | `/purchase-agent-tracking` | None |
| Vendor-Supplier-Portal | `/vendor-supplier-portal` | None |

### `vehicle` (6)
| Screen | Route | Module |
|---|---|---|
| Digital-Vehicle-Walkaround | `/digital-vehicle-walkaround` | None |
| Loaner-Vehicles | `/loaner-vehicles` | None |
| Vehicle-Checklist | `/vehicle-checklist` | None |
| Vehicle-Health-Monitoring | `/vehicle-health-monitoring` | None |
| Vehicle-History | `/vehicle-history` | None |
| Vehicle-Storage | `/vehicle-storage` | None |

### `feedback` (2)
| Screen | Route | Module |
|---|---|---|
| Client-Portal-Review-Chat | `/client-portal-review-chat` | None |
| Staff-Performance-Review | `/staff-performance-review` | None |

### `jobCard` (1)
| Screen | Route | Module |
|---|---|---|
| HealthCheckReport | `/customer-portal/health-check-report` | jobcards |

### `appointment` (1)
| Screen | Route | Module |
|---|---|---|
| Appointment-Reminders | `/appointment-reminders` | None |

### `inspection` (1)
| Screen | Route | Module |
|---|---|---|
| Vehicle-Inspections | `/vehicle-inspections` | None |

### `estimate` (1)
| Screen | Route | Module |
|---|---|---|
| Video-Estimates | `/video-estimates` | None |

### `crm` (1)
| Screen | Route | Module |
|---|---|---|
| Technician-Leaderboards | `/technician-leaderboards` | None |

### `bankStatement` (1)
| Screen | Route | Module |
|---|---|---|
| Bank-Account-Management | `/bank-account-management` | None |

## Bucket C: DONE (2026-09-19)

Two halves, both in `app/scripts/build-registry.mjs`:

- **Rule.** A screen that renders the honest gap state (the new `GapCard` component, the hand-written wave 6-9 card, or the feature kit's zero-stat view from `definitions.ts`) reads no fixtures, so it is no longer MOCK_ONLY. It carries `NO_BACKEND` and is counted under a new blocker, BLK-013, so the gap stays visible instead of hidden.
- **Conversion.** 53 fixture-only screens were replaced with a `GapCard` stub that keeps the page header, the mobile branch and the route's expected text. Each stub names the collection it should read once the API serves it.

**BLK-004: 170 → 43.** BLK-013 (NO_BACKEND): 127.

InternalWarehouse and TrainingLMS were converted and then restored: golden paths 7 (Inventory receiving) and 14 (Employee onboarding) assert on their content, so they need real data (bucket B), not an empty state.

Skipped on purpose (25), because they are forms, tools, profiles, navigation hubs, multi-screen files, or already wired outside the seam: DashboardWidgets, DataBackup, DataImportExport, RolesPermissions, Tools, UsersTeams, VoiceCommandInterface, VoiceCommands, VATSettings, ZATCASettings, ZakatSettings, CustomerAppBooking, WelcomePage, PartsNetwork.tsx (4 screens), Procurement.tsx, BarcodeScanner, ClientPortalProfile, TechnicianAppProfile, TechnicianPortalProfile, FinancialSettings, RoleManagement, SecuritySettings, SystemSettings, UserProfile, UserSettings.

### Remaining MOCK_ONLY after bucket C (43)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| HealthCheckReport | `/customer-portal/health-check-report` | admin |
| Internal-Warehouse | `/internal-warehouse` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| PartsNetwork.Quotations | `/parts-network/quotations` | parts |
| PartsNetwork.SendRequest | `/parts-network/send-request` | parts |
| PartsSupplyNetwork | `/parts-supply-network` | parts |
| ProcurementPortal.Requisitions | `/procurement-portal/requisitions` | portals |
| Profile | `/profile` | admin |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Role-Management | `/role-management` | featuremap |
| RolesPermissions | `/roles-permissions` | admin |
| Security-Settings | `/security-settings` | featuremap |
| Spare-Parts | `/spare-parts` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| User-Profile | `/user-profile` | featuremap |
| User-Settings | `/user-settings` | featuremap |
| UsersTeams | `/users-teams` | admin |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Welcome-Page | `/welcome-page` | featuremap |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

These are bucket B (wire to an entity) or a product decision (settings and profile forms need a persistence endpoint, not an empty state).

## Bucket B, first pass: DONE (2026-09-19)

Two kinds of fix, both real wiring, no new detector shortcuts:

- **Registry detection gap.** `network/Procurement.tsx`'s procurement seam
  (`ProcurementRequisitions`, and by extension `PartsNetwork.Quotations` /
  `ProcurementPortal.Requisitions`) predates `useCollection` — it is a typed
  `ProcurementApi` object, null on a fixture build and a real HTTP client
  otherwise (`repository.ts`'s `procurement`, gated on `API_URL` the same way
  every collection is). `build-registry.mjs` only recognised the
  `useCollection` family, so a screen wired this way still counted as
  MOCK_ONLY. Added `PROCUREMENT_API_CALL` alongside the existing
  `REPORT_HOOK_CALL` special case: same shape, one more legitimate seam.
- **Honest-gap detection was file-scoped, not export-scoped.** Bucket C's
  `honestGapScreens` grepped a whole file for a gap marker, so a file mixing
  one wired screen with several honest-gap ones (`network/Procurement.tsx`,
  `network/PartsNetwork.tsx`) either credited the gap ones by accident
  (inheriting a marker from a sibling export) or missed them entirely (a
  file-level `SEAM_ANY` check throwing out three honest exports because a
  fourth uses `useCollection`). Rewritten to scan per export via the same
  `exportBodies` slicing `dataBackedScreens` already uses, and generalised to
  resolve a local wrapper component — `PartsNetwork.tsx`'s `GapPanel`,
  `hr/StaffGap.tsx`'s `GapShell` — the same way `dataBackedScreens` already
  resolves a wrapper that mounts a sibling. Also recognises `hr/bits.tsx`'s
  cross-file `ConnectApi`, already used honestly across HR.
- **`PartsSupplyNetwork`** inlined its own `EmptyState` per tab (four tabs,
  every stat zero) instead of the file's shared `NetworkGapPanel`; refactored
  to use it, for the same honest state with a named missing collection.
- **`SparePartsList.tsx`** genuinely rendered an invented 10-row parts catalog
  with a `category`/`brand`/`compatibility`/`status` shape the `parts`
  collection doesn't have. Rewired to `useCollection('parts')`; the three
  fields with no real backing were dropped rather than filled with
  placeholders, and `status` is now derived from `stock` vs `reorder`, the
  same comparison `Inventory.tsx` and `ProcurementPurchaseOrder.tsx` already
  use to flag a part for reordering.

**BLK-004: 43 → 38.** BLK-013 (NO_BACKEND): 129.

### Remaining MOCK_ONLY after bucket B first pass (38)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| HealthCheckReport | `/customer-portal/health-check-report` | admin |
| Internal-Warehouse | `/internal-warehouse` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| Profile | `/profile` | admin |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Role-Management | `/role-management` | featuremap |
| RolesPermissions | `/roles-permissions` | admin |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| User-Profile | `/user-profile` | featuremap |
| User-Settings | `/user-settings` | featuremap |
| UsersTeams | `/users-teams` | admin |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Welcome-Page | `/welcome-page` | featuremap |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

Grouped by what they actually need:

- **Wire to `crmTasks` or a similar existing collection, with care about
  overlap with `CRMTasks.tsx`:** Tasks.
- **Wire to `vehicles`/`jobs` (service history) or `inventory` movements:**
  Vehicle-History, Internal-Warehouse.
- **Need a genuinely new backend collection, not just frontend wiring** (no
  matching entity in `packages/contract`, `API_REGISTRY.json`, or
  `server/drizzle/`): AIAssistant, Barcode-Scanner, Cash-Flow-Statement,
  Customer-App-Booking, CustomerApp.* (5), Notifications, Retained-Earnings,
  Technician-Leaderboards, Training-LMS, HealthCheckReport,
  Native.Android/iOS. These are bucket-C-shaped (an honest `GapCard`), not
  bucket-B-shaped, and were left as-is rather than converted in the same
  pass because each needs its own product decision about what the missing
  collection should be named and whether it belongs in this session's
  scope at all.
- **Settings/profile/admin forms needing a persistence endpoint, not an
  empty state:** Dashboard-Widgets, Data-Backup, Data-Import-Export,
  Financial-Settings, Profile, Role-Management, RolesPermissions,
  Security-Settings, System-Settings, Tools, User-Profile, User-Settings,
  UsersTeams, VAT-Settings, Voice-Command-Interface, Voice-Commands,
  Welcome-Page, ZATCA-Settings, Zakat-Settings. A `GapCard` on a form is the
  wrong fix — these need the actual write endpoint (some, like `UsersTeams`
  and `RolesPermissions`, already partly exist per PR #128's admin/staff
  routes; the rest do not).

## Bucket B: main moved under this branch — merged, not re-fought (2026-09-19)

A concurrent session's PR #155 landed on main while this pass was in
flight: a real `warehouseZones` collection plus a `zone_code` reference on
`parts`, closing `Internal-Warehouse` honestly (derived item counts, not
recorded ones — see 4397971's own message) without touching golden path 7.
It also generalised `build-registry.mjs`'s file-admission gate to a
"file imports from `data/repository`" catch-all, which conflicted with this
branch's named `HEALTH_CHECK_API_CALL` clause in the same spot. Resolved by
keeping both: the broad import check as the general net, the named clause
kept alongside it for the same reason `PROCUREMENT_API_CALL` is named rather
than folded away — a reader asking "why does this file get scanned" finds
the specific answer, not just the general one.

**BLK-004: 37 → 36** (Internal-Warehouse's fix landed on main independently
of this branch; the 37 above already reflected this branch's own two fixes
before the merge). BLK-013 (NO_BACKEND): 129 → 117 (Internal-Warehouse
leaves the honest-gap count entirely, since it's dataBacked now, not gap).

## Bucket B, second pass: DONE (2026-09-19)

**Another registry detection gap, same shape as the first pass.**
`workshop/inspection-api.ts`'s `fetchHealthCheckReport` is a real
`GET /jobs/:id/health-check-report` call — live-only, rejecting with a named
error rather than a fixture fallback when it isn't — read via `useQuery` in
`CustomerHealthCheckReport.tsx`, so `SEAM_CALL` never saw a collection key to
credit it by. Added `HEALTH_CHECK_API_CALL` beside `PROCUREMENT_API_CALL`.

**Investigated the rest of the previous pass's list and found each one
genuinely blocked, not a missed wiring job:**

- **`Tasks` (`TasksList.tsx`).** The only real task collection is `crmTasks`,
  whose `type` values (`call`/`meeting`/`document`/`task`) and sales-oriented
  content are what `CRMTasks.tsx` already renders under that name. `Tasks`'
  own categories (Maintenance/Follow-up/Administrative/Inspection) don't
  exist in that data — wiring `Tasks` to `crmTasks` would show CRM outreach
  rows under invented operational categories, the same mislabelling problem
  bucket A and C exist to catch. Needs its own ops-task collection, not a
  wire to an existing one.
- **`Vehicle-History` (`VehicleHistory.tsx`).** Takes no vehicle in its route
  or props — it is an orphaned static page, linked from nowhere, so there is
  no vehicle to show history *for*. Even granting it a vehicle picker,
  `jobs` carries no `vehicleId` foreign key (only a free-text `veh` string
  like `"Toyota Camry 2022"`), so a job cannot be reliably matched to a
  vehicle record without guessing by string match. Needs a real
  `jobs.vehicleId` column before this is wireable at all.
- **`Internal-Warehouse`.** No zones/locations concept exists anywhere in
  `packages/contract`, `API_REGISTRY.json`, or `server/drizzle/` — the
  closest real thing, `inventory` movements, tracks quantity, not physical
  zone/capacity. It also can't become a `GapCard` without breaking
  golden path 7 (`e2e/inventory-receiving.spec.ts`), which asserts a
  "Receiving" zone and a numeric utilisation figure — a real fix here means
  either building zone tracking or rewriting that golden path, both product
  decisions past a wiring pass.
- **`Cash-Flow-Statement` / `Retained-Earnings`.** Multi-year opening/closing
  balances and net-income-by-period aren't something `chartOfAccounts` /
  `journalEntries` give you directly the way `useTrialBalance` derives a
  balance from posted entries — they need real period-close accounting logic
  (accumulated retained earnings across fiscal years, cash-flow
  classification of movements), which is new financial computation, not
  wiring to what exists.
- **`Notifications` / `CustomerApp.Notifications`.** No notifications
  endpoint anywhere in `API_REGISTRY.json` — confirmed no hidden seam like
  the two found above.
- **`AIAssistant`.** Already honest (PR #151): no fabricated transcript, a
  toast on send. It doesn't fit the GAP-marker shape (no list/table with an
  empty state to show) because it's an interactive chat shell, not a report
  — MOCK_ONLY here is a known, accepted limit of what the flag can
  distinguish, not a bug.

**BLK-004: 38 → 37.** BLK-013 (NO_BACKEND): 129 (unchanged: a detection-gap
fix moves a screen straight to dataBacked, not through NO_BACKEND).

### Remaining MOCK_ONLY after bucket B second pass (37)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Internal-Warehouse | `/internal-warehouse` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| Profile | `/profile` | admin |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Role-Management | `/role-management` | featuremap |
| RolesPermissions | `/roles-permissions` | admin |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| User-Profile | `/user-profile` | featuremap |
| User-Settings | `/user-settings` | featuremap |
| UsersTeams | `/users-teams` | admin |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Welcome-Page | `/welcome-page` | featuremap |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

All 37 are now confirmed blocked on a real product or schema decision, not a
missed wire: settings/profile forms need a persistence endpoint (`Profile`,
`RolesPermissions`, `UsersTeams`, `System-Settings`, etc.), the rest need a
new backend collection or computation (`Tasks`, `Vehicle-History`,
`Internal-Warehouse`, `Cash-Flow-Statement`, `Retained-Earnings`,
`Notifications`, `CustomerApp.*`, `AIAssistant`, `Barcode-Scanner`,
`Customer-App-Booking`, `Technician-Leaderboards`, `Training-LMS`,
`Native.Android`/`iOS`). Bucket B is done as a wiring pass; what's left is
product scoping work, one collection or endpoint at a time.

## Bucket D: real self-service profile edit and password change (2026-09-19)

Where the other buckets stopped at "this screen has no backend, product
scoping needed", this one does the scoping: `Profile` (`/profile`) and
`UserProfile` (`/user-profile`) both had a real, narrow gap a small
backend addition closes cleanly.

- **Server.** Two new authenticated routes: `PATCH /auth/me` (name only —
  `nameAr` is written nowhere `GET /auth/me` reads back, so it stays
  untouched) and `POST /auth/change-password` (verifies the current
  password, enforces the real 12-character policy, revokes every session
  including the caller's own, same reasoning `resetPassword` already
  uses). Both follow `server/src/auth/service.ts`'s existing conventions
  exactly and are audited. 7 new tests against a real Postgres.
- **`Profile.tsx`** was a fake-success form: "Save Changes" always toasted
  success without persisting the name or checking the current password
  against anything. Wired to the two new routes through
  `SessionProvider`'s new `updateProfile`/`changePassword` (same pattern
  as `switchRole`/`revokeAllDevices`). Also fixed a latent bug where the
  name field's initial value never resynced once a live session finished
  its async bootstrap, and raised the local password-length check from 8
  to 12 to match the server's actual policy.
- **`UserProfile.tsx`** rendered one hardcoded person regardless of who
  was signed in, plus three fabricated stats. Rewired to `useSession()`
  (real name/email/role) and `useCollection('branches')` (real branch
  name); `department`, `joinedDate`, `lastLogin` and the stats had no
  real column or collection and are dropped rather than re-invented.
- **Registry.** `PROFILE_API_CALL` added beside `PROCUREMENT_API_CALL` /
  `HEALTH_CHECK_API_CALL` — same non-`useCollection` seam shape.

**BLK-004: 37 → 34.**

### Remaining MOCK_ONLY after bucket D (34)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Role-Management | `/role-management` | featuremap |
| RolesPermissions | `/roles-permissions` | admin |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| User-Settings | `/user-settings` | featuremap |
| UsersTeams | `/users-teams` | admin |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Welcome-Page | `/welcome-page` | featuremap |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

Of these, `RolesPermissions` / `UsersTeams` (PR #128's admin/staff routes
already exist, just not wired to these two screens) and `System-Settings` /
`Security-Settings` / `VAT-Settings` / `ZATCA-Settings` / `Zakat-Settings`
/ `Financial-Settings` (each is a single-row settings form, the same shape
`Profile` just closed) look like the next tractable slice — a persistence
endpoint per settings group, not a new subsystem. The rest still need a new
collection: `Tasks`, `Vehicle-History`, `Cash-Flow-Statement`,
`Retained-Earnings`, `Notifications`, `CustomerApp.*`, `AIAssistant`,
`Barcode-Scanner`, `Customer-App-Booking`, `Technician-Leaderboards`,
`Training-LMS`, `Native.Android`/`iOS`.

## Bucket E: registry gaps in the settings group, no new backend (2026-09-19)

Three more of bucket D's "next candidates" turned out to need no new
backend at all — either a real seam the registry couldn't see, or real data
that was already one hook away.

- **`UsersTeams`** already called the real `listStaff()` (PR #128); it was
  never re-wired, just miscounted — same detection gap as `Procurement.tsx`.
  Added `STAFF_API_CALL` beside `PROCUREMENT_API_CALL`.
- **`RolesPermissions`** renders `@/data/rbac` — the compiled RBAC matrix
  `packages/contract/src/rbac.ts` generates at build time. Changing it is a
  contract change and a regeneration, never a runtime write, so there is no
  collection for it to be `dataBacked` by design, same reasoning as the
  auth/public `CONTENT_ONLY` surfaces. Named case added rather than a general
  "imports `@/data/rbac`" rule, since most of that import's other readers use
  it alongside a real collection.
- **`Role-Management`** (`RoleManagement.tsx`) had six hand-picked rows with
  invented `userCount`/`permissionCount` figures, one of them ("Viewer") not
  among the 15 roles the matrix actually defines. Rewired to the real
  `ROLES` list, `permissionCount` counted from the real `PERMS` matrix, and
  `userCount` from `listStaff()` on a live build (an honest "—" on a fixture
  build, which has no account table to count).
- **`User-Settings`** showed one hardcoded person regardless of who was
  signed in, plus a "System" theme value `PreferencesProvider` never offers
  (only light/dark) and three fields (notification preference, date format,
  time format) no column tracks. Rewired to `useSession()` (name/email) and
  `usePreferences()` (the real language/theme); the three unbacked fields
  dropped. Added `identityContent` beside `staticMatrixContent`: real
  session/preference data with no collection to read by design, same
  `CONTENT_ONLY` shape.

**BLK-004: 34 → 30.**

### Remaining MOCK_ONLY after bucket E (30)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Welcome-Page | `/welcome-page` | featuremap |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

The six settings/compliance forms left (`System-Settings`,
`Security-Settings`, `VAT-Settings`, `ZATCA-Settings`, `Zakat-Settings`,
`Financial-Settings`) are genuinely different from the three just closed:
none has any interactive control at all (no toggle, no save button — pure
display of fabricated config), and `VAT-Settings`' summary figures
(`totalCollected`/`totalPaid`/`netVat`) are the one case here that
could plausibly be computed from real `journalEntries`/`invoices` data the
way `useTrialBalance` derives a balance — but doing that without a
report-hook-equivalent already built for VAT risks showing a wrong tax
figure as if it were official, which is a worse failure than an honest
"not configured yet". Each of the six needs a real settings-table decision
(a `PATCH /settings/{group}` per domain, or one general
`organizations.settings` jsonb column with one writer), which is
product scoping, not a wiring pass. The rest are unchanged from bucket D's
list: a new collection needed (`Tasks`, `Vehicle-History`,
`Cash-Flow-Statement`, `Retained-Earnings`, `Notifications`, `CustomerApp.*`,
`AIAssistant`, `Barcode-Scanner`, `Customer-App-Booking`,
`Technician-Leaderboards`, `Training-LMS`, `Native.Android`/`iOS`) or a
persistence endpoint (`Dashboard-Widgets`, `Data-Backup`,
`Data-Import-Export`, `Tools`, `Voice-Command-Interface`, `Voice-Commands`,
`Welcome-Page`).

## Bucket F: Welcome-Page's quick stats, real collections (2026-09-19)

`WelcomePage.tsx` showed four fixed numbers ("5"/"12"/"8"/"3") that never
moved regardless of what the underlying data held, one of them
("Notifications") backed by no collection at all. Rewired the three real
ones — Appointments, Active Jobs, Pending Invoices — to `useCollection`
reads, counted the exact same way `Dashboard.tsx`'s own `ManagerDashboard`
already counts them (`st !== 'delivered' && st !== 'cancelled'` for an
active job, `status === 'unpaid' || status === 'overdue'` for a pending
invoice), rather than inventing a new rule for this screen. The
notifications stat is dropped.

Also a registry-detector fix: the new `useQuickStats` hook was a private,
unexported helper `WelcomePage` called — `dataBackedScreens`'s
wrapper-mount inheritance only resolves *other exported* functions in a
file, so a private helper's `useCollection` calls were invisible to it.
Exported the hook, which is all the existing inheritance logic needed.

**BLK-004: 30 → 29.**

### Remaining MOCK_ONLY after bucket F (29)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Notifications | `/notifications` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Technician-Leaderboards | `/technician-leaderboards` | featuremap |
| Tools | `/tools` | featuremap |
| Training-LMS | `/training-lms` | featuremap |
| VAT-Settings | `/vat-settings` | featuremap |
| Vehicle-History | `/vehicle-history` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| ZATCA-Settings | `/zatca-settings` | featuremap |
| Zakat-Settings | `/zakat-settings` | featuremap |

## Bucket G: Vehicle-History real wiring, Cash-Flow-Statement detection fix (2026-09-19)

Two screens closed, one a real rewiring and one a registry-detection gap
that had nothing wrong with its actual behavior.

- **`Vehicle-History`** showed six invented rows — fake dates, fake
  technicians ("Ahmad Al-Harbi" etc.), fake costs — for every visitor
  alike. Its route (`/vehicle-history`) carries no vehicle id anywhere in
  the app (nothing links to it with one), so rather than inventing a
  per-vehicle scope that doesn't exist yet, it is now honestly a
  fleet-wide service timeline: the real `jobs` collection's
  completed/delivered rows, each joined to its own invoice
  (`invoices.jobCardId === job._id`, the same join `JobDetail.tsx`
  already uses) for its real cost, and to `technicians` for the
  assignee's real name. A column with nothing real behind it on a given
  row — no fixture technician id, no matching invoice, no `_createdAt` on
  a demo build — reads "—" rather than a fabricated figure. The removed
  "Total Spent" card is not replaced with a client-side sum: `invoices`
  is a paginated collection (`MAX_PAGE_SIZE`), so summing the page a
  browser holds would silently undercount on any shop with more history
  than one page, the same reason `TechnicianLeaderboards` (BLK-004
  bucket, earlier) refused to sum invoiced value client-side and left it
  to a server aggregate that doesn't exist for this screen either. A
  `partial` flag (mirroring `TechnicianLeaderboards`' own) names that gap
  instead of hiding it.
- **`Cash-Flow-Statement`** was never actually a mock: it already renders
  `ReportGap`, `accounting/ReportControls.tsx`'s honest "no server
  aggregate to show" card, because no journal entry in the schema carries
  an operating/investing/financing classification to report on (see the
  screen's own comment). It rendered no `useCollection`/`useTrialBalance`
  call at all — because there is nothing to call — so `honestGapScreens`
  never recognized it, the same class of detection gap `GapCard`/
  `NetworkGapPanel`/`ConnectApi` were added for. Added `<ReportGap` to
  `GAP_MARKERS`; the screen's own code did not change.

**BLK-004: 26 → 24** from this bucket's own two fixes. A concurrent branch
(F-042/F-043/F-044, merged as PR #160 into the same main this bucket
rebased onto) independently wired `ZATCA-Settings` to the real
organization VAT/CR number, so the count on the merged main after this
bucket is **23**, not 24 — `ZATCA-Settings` is gone from the list below
because of that other work, not this one.

### Remaining MOCK_ONLY after bucket G (23)

| Screen | Route | Domain |
|---|---|---|
| AIAssistant | `/aiassistant` | ai |
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Customer-App-Booking | `/customer-app-booking` | featuremap |
| CustomerApp.Marketplace | `/customer-app/marketplace` | customerapp |
| CustomerApp.Notifications | `/customer-app/notifications` | customerapp |
| CustomerApp.Orders | `/customer-app/orders` | customerapp |
| CustomerApp.Profile | `/customer-app/profile` | customerapp |
| CustomerApp.Wallet | `/customer-app/wallet` | customerapp |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Native.Android | `/native/android` | portals |
| Native.iOS | `/native/i-os` | portals |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Tools | `/tools` | featuremap |
| VAT-Settings | `/vat-settings` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |
| Zakat-Settings | `/zakat-settings` | featuremap |

Every remaining screen needs either a genuine product decision (the six
settings/compliance forms — no interactive control at all, needs a
settings-table design) or a new backend collection/schema
(`Retained-Earnings` needs a P&L/net-income aggregate, a dividends
record and closing-entry logic that don't exist; `Tasks`,
`Data-Backup`/`Data-Import-Export`, the `CustomerApp.*` screens,
`Barcode-Scanner`/`Voice-Command*` native features, and
`Native.Android`/`Native.iOS` placeholders all need something that isn't
in the schema today). None of these should be forced through without
that decision.

## Bucket H: seven registry misdetections, no screen changed (2026-09-19)

None of these seven screens were ever fabricating data — every one was
already an honest gap or real identity/build content, just using a shape
the detector didn't recognize. A second-opinion sweep of the remaining
list (after bucket G) found them; no screen's own code changed here,
only `app/scripts/build-registry.mjs`'s classification.

- **`CustomerApp.Wallet`/`.Orders`/`.Marketplace`/`.Notifications`**
  (`customer-app/CustomerApp.tsx`) already render `EmptyState` with
  honest "not available yet" copy explaining exactly what's missing
  (no product catalog/cart/checkout; no customer-addressed notification
  audience on the `notifications` table). `<EmptyState` itself is far
  too broad to add as a marker — 132 files render it for an ordinary
  "no rows yet" case on real data — so the narrower `'not available
  yet'` string was added to `GAP_MARKERS` instead: four files carry it
  in the whole app, all of them already-documented gaps.
- **`AIAssistant`** shows a toast, "AI Assistant is not available on
  this deployment yet", on every send — no AI/chat endpoint exists
  anywhere in the contract, so there's no transcript to render, and the
  suggestion prompts above the composer are static copy, not
  invented data. Added that toast's exact phrase to `GAP_MARKERS` too
  (two files total, the other already `CONTENT_ONLY` via the auth
  surface).
- **`CustomerApp.Profile`** is a navigation menu built from
  `useSession()`'s real `userName`/`roleLabel` plus a logout button —
  no business rows at all, the same shape `User-Settings` already
  carries `CONTENT_ONLY` for. Widened `identityContent` to cover it by
  name.
- **`Native.Android`/`Native.iOS`** render `native-build.ts`, a
  build-time constant `scripts/check-native-claims.mjs` verifies against
  the actual native projects — version against the manifest/plist, each
  capability against an installed Capacitor plugin, each gap against one
  being absent. There is no collection to be `dataBacked` by; the number
  is honest because a CI gate fails if it drifts, not because a server
  returned it — the same shape `RolesPermissions`'s `staticMatrixContent`
  already carries. Added a `verifiedBuildContent` case for both by name.

**BLK-004: 23 → 15.**

This bucket's own two fixes took 23 → 15. This branch then rebased onto
main after two concurrent PRs landed independently: #167 wired
`Customer-App-Booking` to a real service catalogue, and #165 built the
tax-compliance screens (`VAT-Settings`/`Zakat-Settings`) onto a real
enforced-rate read. Neither is this bucket's own work — both are gone
from the list below because of that other work, landing the count on
the merged main at **12**, not 15.

### Remaining MOCK_ONLY after bucket H (12)

| Screen | Route | Domain |
|---|---|---|
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| Security-Settings | `/security-settings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Tools | `/tools` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |

A second-opinion sweep of the 15 this bucket started from (not just
skimmed by name) confirmed each was genuinely category (c): a new
backend collection/schema or a product decision, not a wiring pass.
Two of them (`Customer-App-Booking`, `VAT-Settings`/`Zakat-Settings`)
were independently closed by other sessions in the meantime, which
does not contradict that assessment — a product/schema decision is
still exactly what each of those PRs made. Of the twelve left:
`Financial-Settings`/`Security-Settings`/`System-Settings` need a real
settings-table design; `Retained-Earnings` needs a real
aggregation/computation engine the ledger doesn't have yet;
`Tasks`/`Data-Backup`/`Data-Import-Export`/`Dashboard-Widgets` need
collections that don't exist; `Barcode-Scanner`/`Voice-Command-
Interface`/`Voice-Commands` need a device/speech integration with
nothing in the schema to hook into. None of these should be forced
through without that decision.

## Bucket I: Security-Settings, read-only policy is not a settings-table decision (2026-09-19)

Bucket H's own list carried `Security-Settings` under "needs a real
settings-table design", by extension from bucket E's identical
conclusion about its five siblings. That extension doesn't hold up on
a direct look: there is no toggle, no save button and no per-org row to
persist here at all, which is exactly why a settings-table design was
never the blocker — the screen only ever needed to *read* policy the
server already enforces from deployment configuration, the same
"enforced, not recorded" shape `GET /organization`'s `vatRateBps` field
established for VAT (PR #165).

- **Server.** New `GET /security/summary` (`routes/security.ts`),
  authenticated but ungated like `GET /organization`: `passwordMinLength`
  (`MIN_PASSWORD_LENGTH`), `loginMaxAttempts`/`loginLockoutSeconds`
  (`AuthConfig.LOGIN_MAX_ATTEMPTS`/`LOGIN_LOCKOUT_SECONDS` — the same figures
  `LoginThrottle` locks a repeatedly-failing sign-in out with), and
  `refreshTokenTtlDays` (`AuthConfig.REFRESH_TOKEN_TTL_DAYS`) — every one a
  real constant or env-derived config value, not a database row. Plus
  `activeSessions`, a genuine count of live `user_sessions` rows, read
  through `withTenant` with **no scope override**: the row-level policy
  narrows it exactly the way it narrows every other tenant read (an owner's
  `scope: 'all'` sees the whole org, an `own`-scoped role sees only its own
  session) — nothing special-cased for this endpoint.
- **`SecuritySettings.tsx`** dropped `Require 2FA`, `IP Whitelist Enabled`
  and `Audit Log Retention` outright — none of the three exists anywhere in
  this system, confirmed against the auth module — and replaced the other
  three hand-picked literals (`'12'`, `'30 minutes'`, `'5'`, none of them
  actually *read* from the real constants they happened to resemble) with
  the real enforced values, plus the new `Active Sessions` row this screen
  could not have shown at all before.
- **`repository.ts`** gained `securityApi`, the same
  `export const x: XApi | null = API_URL ? createX(API_URL) : null` bespoke
  live-only shape as `organizationApi`. The registry's generic-fetch
  detection credited it as `dataBacked: true` with no new detector case.

**BLK-004: 12 → 11.**

### Remaining MOCK_ONLY after bucket I (11)

| Screen | Route | Domain |
|---|---|---|
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Financial-Settings | `/financial-settings` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Tools | `/tools` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |

Worth checking directly rather than assuming identical to their siblings:
`System-Settings` and `Financial-Settings` are both plausible candidates for
the same "read-only, enforced-not-recorded" treatment this bucket gave
`Security-Settings` — neither has been looked at closely enough yet to say
whether it holds real backing the same way, only assumed to need a
settings-table decision by the same by-extension reasoning this bucket found
wrong for its own screen. The rest are unchanged: a new backend collection
(`Retained-Earnings`, `Tasks`, `Barcode-Scanner`) or an actual write
endpoint for a screen with a real control (`Dashboard-Widgets`, `Data-Backup`,
`Data-Import-Export`, `Tools`, `Voice-Command-Interface`, `Voice-Commands`).


## Bucket J: Financial-Settings, a second copy of the VAT-literal bug (2026-09-19)

`Financial-Settings` was the first of bucket I's two flagged candidates.
It didn't need a settings-table decision either, and it needed even less
new work than `Security-Settings` did: no new endpoint at all.

- **`Tax Rate: '15%'`** was a second, independent copy of the exact
  hardcoded-VAT-literal bug the tax-compliance screens carried before
  their own fix — this screen simply never got the same fix. Rewired to
  `organizationApi.taxProfile()`, the accessor `VATSettings`/
  `ZATCASettings`/`ZakatSettings` already use. No new server route.
- **`Currency`** (`SAR`) and **`Invoice Numbering`** (`Sequential`,
  `Invoice Prefix: 'INV-'`) turned out to have real backing on inspection:
  `HALALAS_PER_SAR` is a code-enforced, parity-tested constant (not a
  per-org setting), and `routes/invoices.ts`'s `nextCode()` genuinely
  assigns `INV-<year>-<sequence>`. Both are shown as facts rather than
  editable rows — the same "enforced, not recorded" shape bucket I
  established, not a new pattern.
- **`Fiscal Year Start: 'January 1'`** and **`Payment Terms: 'Net 30'`**
  have no real backing at all: no fiscal year concept exists anywhere in
  the schema, and `dueDate` is required per invoice precisely because
  there is no default term (`routes/invoices.ts`'s own comment: "payment
  terms are a commercial decision"). Dropped outright.
- **`Rounding: '2 decimal places'`** was never its own setting — just
  `HALALAS_PER_SAR`'s two decimal places restated under a different
  label. Folded into the `Currency` fact rather than kept as a separate,
  synthetic row.

**BLK-004: 11 -> 10.**

### Remaining MOCK_ONLY after bucket J (10)

| Screen | Route | Domain |
|---|---|---|
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Retained-Earnings | `/retained-earnings` | featuremap |
| System-Settings | `/system-settings` | featuremap |
| Tasks | `/tasks` | featuremap |
| Tools | `/tools` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |

`System-Settings` is next worth checking directly, the same way: its
`General` section carries `Company Name` (real, `organizationApi`'s own
`name` field) and `Language` (real, `usePreferences()`), and its
`Security` section duplicates `Security-Settings`' own three fields —
all readable off `securityApi.summary()`/`organizationApi.taxProfile()`
with no new server work. Its `Notifications` section (`Email`/`SMS`/`Push
Notifications` toggles) has no real backing at all and would be dropped
the same way `Fiscal Year Start`/`Payment Terms` were here. The rest are
unchanged: a new backend collection (`Retained-Earnings`, `Tasks`,
`Barcode-Scanner`) or an actual write endpoint for a screen with a real
control (`Dashboard-Widgets`, `Data-Backup`, `Data-Import-Export`,
`Tools`, `Voice-Command-Interface`, `Voice-Commands`).

## Bucket K: System-Settings, exactly the check bucket J left open (2026-09-23)

Checked directly, per bucket J's own note, rather than assumed to need a
settings-table decision — and it needed none.

- **General**: `Company Name` ('SALIS Auto') is real —
  `organizationApi.taxProfile()`'s own `name` field, the same accessor
  `FinancialSettings`/the tax-compliance screens already use. `Language`
  ('English') is real — `usePreferences()`'s live setting, the same fact
  `UserSettings` shows. `Currency` ('SAR') is real too, the identical
  enforced fact `FinancialSettings` shows — not a per-org setting.
  `Timezone` ('Asia/Riyadh (UTC+3)') has no backing anywhere: no timezone
  column or config exists on the organization row or anywhere else in the
  schema. Dropped.
- **Notifications**: `Email`/`SMS`/`Push Notifications` toggles have no
  backing at all — no notification-preference table or column exists.
  Dropped outright, the same as `Fiscal Year Start`/`Payment Terms` were
  in bucket J.
- **Security**: the old `Session Timeout: '30 minutes'`, `2FA Required`
  and `Password Policy: 'Strong'` trio duplicated `SecuritySettings`' own
  fabricated fields before bucket I's fix, and never got the same fix.
  Now shows three of `SecuritySettings`' own real fields (`GET
  /security/summary`): password minimum length, failed-attempts-before-
  lockout, and sign-in session length. `2FA Required` and a `'Strong'`
  password-policy label are dropped — neither describes anything this
  system enforces (`SecuritySettings`' own comment: 2FA does not exist
  here).

One new test file (`settings-system-settings.test.tsx`, fixture + four
live cases covering both accessors and both error paths).

**This bucket's own fix: 10 -> 9.** (`SlClNe` was deleted on 2026-09-20 as
part of the 19-repository consolidation into `SalisAuto-Unified`; this
repository's `project-control/STATUS.json` recorded the count as 10
mock-only at that point, one more than bucket J's own "9" — bucket J's PR
must not have been the very last one merged to `SlClNe main` before the
consolidation snapshot.)

This branch rebased onto main twice before merging, picking up two
concurrent PRs that independently closed two more screens: #12 wired
`Retained-Earnings` to the posted ledger's real net income, and #16
wired `Tasks` onto the real `crmTasks`/`crm_tasks` collection (the exact
fix a parallel investigation in this same session had also arrived at
and built independently — dropped in favour of #16's more careful
version, which additionally handles a real `assigned`/`assignedTo`
fixture-vs-API field-name mismatch this session's own attempt missed).
Neither is this bucket's own work, so the count below reflects both
landing on the merged main: **9 -> 7**.

### Remaining MOCK_ONLY after bucket K (7)

| Screen | Route | Domain |
|---|---|---|
| Barcode-Scanner | `/barcode-scanner` | featuremap |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap |
| Data-Backup | `/data-backup` | featuremap |
| Data-Import-Export | `/data-import-export` | featuremap |
| Tools | `/tools` | featuremap |
| Voice-Command-Interface | `/voice-command-interface` | admin |
| Voice-Commands | `/voice-commands` | admin |

A second-opinion investigation of all remaining screens (this session,
2026-09-23) confirmed each is genuinely category (c) — a new backend
collection (`Barcode-Scanner`, `Dashboard-Widgets`, `Data-Backup`,
`Data-Import-Export`) or a device/speech integration with nothing in the
schema to hook into (`Tools`, `Voice-Command-Interface`,
`Voice-Commands`). `Voice-Command-Interface`/`Voice-Commands` both
already disclose the speech-recognition gap in their own UI copy, but
neither is an honest-gap screen in the `GapCard`/`ReportGap` sense:
both still render fully interactive, fabricated controls beside that
disclosure (toggleable command groups, a sensitivity slider, invented
transcripts with confidence scores) — a real detector fix would need
those fabricated controls removed, not just a new `GAP_MARKERS` string.
None of these seven should be forced through without a product/schema
decision.

## Bucket C (original list): no entity, EmptyState or retire

| Screen | Route | Domain | Module |
|---|---|---|---|
| AdvancedSettings | `/advanced-settings` | admin | settings |
| AuditLog | `/audit-log` | admin | audit |
| Backup | `/backup` | admin | settings |
| NotificationCenter | `/notification-center` | admin | dashboard |
| Organizations | `/organizations` | admin | superadmin |
| Profile | `/profile` | admin | dashboard |
| RolesPermissions | `/roles-permissions` | admin | superadmin |
| Settings | `/settings` | admin | settings |
| Subscription | `/subscription` | admin | settings |
| SuperAdmin | `/super-admin` | admin | superadmin |
| Templates | `/templates` | admin | admin |
| UsersTeams | `/users-teams` | admin | admin |
| AIAnalytics | `/aianalytics` | ai | ai |
| AIAssistant | `/aiassistant` | ai | ai |
| AutomationRules | `/automation-rules` | ai | aiadmin |
| ModelSettings | `/model-settings` | ai | aiadmin |
| PromptLibrary | `/prompt-library` | ai | ai |
| WorkflowBuilder | `/workflow-builder` | ai | aiadmin |
| AI-Automation | `/ai-automation` | featuremap | None |
| AI-Scheduling | `/ai-scheduling` | featuremap | None |
| Accounts-Payable | `/accounts-payable` | featuremap | None |
| Assets-Management | `/assets-management` | featuremap | None |
| Automated-Reordering | `/automated-reordering` | featuremap | None |
| Barcode-Scanner | `/barcode-scanner` | featuremap | None |
| Budget-Management | `/budget-management` | featuremap | None |
| Business-Heatmaps | `/business-heatmaps` | featuremap | None |
| Business-Intelligence | `/business-intelligence` | featuremap | None |
| Business-Intelligence-Dashboard | `/business-intelligence-dashboard` | featuremap | None |
| Capital-Management | `/capital-management` | featuremap | None |
| Cash-Flow-Statement | `/cash-flow-statement` | featuremap | None |
| Chat | `/chat` | featuremap | None |
| Client-Portal-Profile | `/client-portal-profile` | featuremap | None |
| Client-Portal-Reminders | `/client-portal-reminders` | featuremap | None |
| Compliance-Management | `/compliance-management` | featuremap | None |
| Contract-Management | `/contract-management` | featuremap | None |
| Cost-Centers | `/cost-centers` | featuremap | None |
| Dashboard-Widgets | `/dashboard-widgets` | featuremap | None |
| Data-Backup | `/data-backup` | featuremap | None |
| Data-Import-Export | `/data-import-export` | featuremap | None |
| Diagnostics-OBD-Hub | `/diagnostics-obd-hub` | featuremap | None |
| Document-Management | `/document-management` | featuremap | None |
| Dynamic-Pricing | `/dynamic-pricing` | featuremap | None |
| Emerging-Technologies | `/emerging-technologies` | featuremap | None |
| Environmental-Compliance | `/environmental-compliance` | featuremap | None |
| Equipment-Calibration | `/equipment-calibration` | featuremap | None |
| Financial-Settings | `/financial-settings` | featuremap | None |
| Franchise-Management | `/franchise-management` | featuremap | None |
| Globalization-Layer | `/globalization-layer` | featuremap | None |
| ISO-Quality-Management | `/iso-quality-management` | featuremap | None |
| Intelligent-Price-Optimizer | `/intelligent-price-optimizer` | featuremap | None |
| Internal-Warehouse | `/internal-warehouse` | featuremap | None |
| Inventory-Management | `/inventory-management` | featuremap | None |
| KPI-Dashboard | `/kpi-dashboard` | featuremap | None |
| Liabilities-Management | `/liabilities-management` | featuremap | None |
| Live-Service-Tracking | `/live-service-tracking` | featuremap | None |
| Loss-Account | `/loss-account` | featuremap | None |
| Loyalty-Program | `/loyalty-program` | featuremap | None |
| Marketing-Automation | `/marketing-automation` | featuremap | None |
| Multi-Location-Dashboard | `/multi-location-dashboard` | featuremap | None |
| NextGen-Technologies | `/next-gen-technologies` | featuremap | None |
| Notifications | `/notifications` | featuremap | None |
| OEM-Software-Subscriptions | `/oem-software-subscriptions` | featuremap | None |
| Portal-Communications | `/portal-communications` | featuremap | None |
| Portal-Dashboard | `/portal-dashboard` | featuremap | None |
| Predictive-Diagnostics | `/predictive-diagnostics` | featuremap | None |
| Predictive-Maintenance | `/predictive-maintenance` | featuremap | None |
| Productivity-Tracker | `/productivity-tracker` | featuremap | None |
| Profit-Analysis | `/profit-analysis` | featuremap | None |
| Quality-Control | `/quality-control` | featuremap | None |
| Referral-Program | `/referral-program` | featuremap | None |
| Refund-Management | `/refund-management` | featuremap | None |
| Retained-Earnings | `/retained-earnings` | featuremap | None |
| Role-Management | `/role-management` | featuremap | None |
| Routing-Optimizer | `/routing-optimizer` | featuremap | None |
| Safety-Incidents | `/safety-incidents` | featuremap | None |
| Sales-Guide | `/sales-guide` | featuremap | None |
| Security-Settings | `/security-settings` | featuremap | None |
| Service-Bay-Dashboard | `/service-bay-dashboard` | featuremap | None |
| Service-Templates | `/service-templates` | featuremap | None |
| Smart-Assignment | `/smart-assignment` | featuremap | None |
| Smart-Inventory-Forecasting | `/smart-inventory-forecasting` | featuremap | None |
| Staff-Scheduling | `/staff-scheduling` | featuremap | None |
| Support-Chat-Dashboard | `/support-chat-dashboard` | featuremap | None |
| System-Settings | `/system-settings` | featuremap | None |
| Task-Management | `/task-management` | featuremap | None |
| Tasks | `/tasks` | featuremap | None |
| Technician-App-Clock | `/technician-app-clock` | featuremap | None |
| Technician-App-Profile | `/technician-app-profile` | featuremap | None |
| Technician-Management | `/technician-management` | featuremap | None |
| Technician-Performance | `/technician-performance` | featuremap | None |
| Technician-Portal-Attendance | `/technician-portal-attendance` | featuremap | None |
| Technician-Portal-Documentation | `/technician-portal-documentation` | featuremap | None |
| Technician-Portal-Guides | `/technician-portal-guides` | featuremap | None |
| Technician-Portal-Profile | `/technician-portal-profile` | featuremap | None |
| Technician-Portal-Software | `/technician-portal-software` | featuremap | None |
| Technician-Portal-Time-Clock | `/technician-portal-time-clock` | featuremap | None |
| Tire-Management | `/tire-management` | featuremap | None |
| Tools | `/tools` | featuremap | None |
| Towing-Assistance | `/towing-assistance` | featuremap | None |
| Towing-Services | `/towing-services` | featuremap | None |
| Training-LMS | `/training-lms` | featuremap | None |
| User-Profile | `/user-profile` | featuremap | None |
| User-Settings | `/user-settings` | featuremap | None |
| VAT-Settings | `/vat-settings` | featuremap | None |
| VIN-Decoder | `/vin-decoder` | featuremap | None |
| Welcome-Page | `/welcome-page` | featuremap | None |
| ZATCA-Settings | `/zatca-settings` | featuremap | None |
| Zakat-Settings | `/zakat-settings` | featuremap | None |
| CallCenter | `/call-center` | portals | callcenter |
| CallCenter.Logs | `/call-center/logs` | portals | callcenter |
| Native.Android | `/native/android` | portals | None |
| Native.iOS | `/native/i-os` | portals | None |

Entity match is a name heuristic on screen and module names; confirm each row before wiring. Order of work: A (one PR, biggest drop), then C (one PR, mechanical), then B by entity group.
