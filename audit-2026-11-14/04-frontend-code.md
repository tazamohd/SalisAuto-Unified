# Lane 04 — Frontend engineering quality and completeness (`app/src/**`)

**Snapshot reviewed.** `git rev-parse HEAD` → `805b98d38459cf546873ada65c0cbc16a81849b5`; `git status --short | wc -l` → `55` (taken 2026-11-14T04:07Z).
The briefing named `1f32e00705`. During this review one commit landed on top of it:
`805b98d384 feat(app,server): registration is the only way in, and the demo logins are gone`. That commit is the
demo-account removal the brief asked me to review as uncommitted work. Its 18-file stat matches, file for file and
line count for line count, the working-tree diff I read before it was committed. So §7 below now describes
**committed** code, not working-tree code. After the commit the only app-side working-tree changes were
`app/src/data/generated/master-registry.ts` (another session regenerating the registry: date stamp plus flags) and two
junk untracked files, `app/{,` and `app/{,+`.

Method: read-only. Scripts and logs are in `audit-2026-11-14/_work/lane04/` (`inventory.mjs`, `routes.mjs`,
`orphans.mjs`, `fixture-arrays.mjs`, `states.mjs`, `effects.mjs`, plus `*.json` / `*.log` outputs). Commands I ran:
`npm run typecheck`, `node scripts/check-bundle.mjs` (on an existing `dist/`, no build), one scratch `tsc -p` over
`tests/` that writes nothing, and greps. I did not run `npm test`, `gates`, `registry`, any build, or any browser.

---

## 1. Verdict

`app/src` is a large, mostly disciplined React 18 / Vite / TanStack Query codebase:

- 985 files and 251,662 lines on disk.
- The app typecheck is green: `tsc --noEmit` exits 0 with zero errors. Strict mode is on, there are zero `any` and
  zero `@ts-ignore` in source, and the route table is fully lazy-loaded.
- The client fails closed on unknown screens.
- The data layer is one repository seam. A build gate refuses to ship fixture mode as production.

The weak points are completeness and honesty, not type safety:

- **Fabricated data in routed screens.** ControlTracker (B1) is unchanged. I also found **ten more routed,
  signed-in screens** that render invented people, plates and devices with no disclosure. Two auth screens
  (CreatePIN, BiometricSetup) are facades.
- **Five routed screens are still outside the registry**: Inbox, Part-Detail, Parts-Quotes, Goods-Receipt, plus
  Observability, which has no route at all.
- **57 orphan screen files are dead code.** They total 9,562 lines, including a complete second inventory module.
- **The demo-login removal closes every way into a fixture build.** It is internally coherent and typechecks. But
  the GitHub Pages demo and the packaged mobile app are both fixture builds, so they now open on a sign-in form
  that cannot sign anyone in. Its own `.env.example` text says the opposite.
- **The bundle budget fails.** The entry chunk is 315.0 kB against a 300 kB budget.

---

## 2. Scoreboard

| Measure | Value | Source |
|---|---:|---|
| Files under `app/src` (disk = `git ls-files`) | 985 (747 `.tsx`, 231 `.ts`, 7 `.css`) | `inventory.mjs`; `git ls-files app/src \| wc -l` → 985 |
| Lines (ts/tsx/css), all / excluding tests | 251,662 / 250,507 | `inventory.mjs` |
| Test files inside `src/` | 10 (the rest live in `app/tests`, 138 entries) | same; `ls app/tests \| wc -l` |
| Screen `.tsx` (non-test) under `screens/` | 627 in 35 folders | `inventory.mjs` `screensByFolder` |
| Components (`components/**/*.tsx`) | 108 (114 incl. `.ts`) | same |
| Hooks (`use*.ts[x]` files) | 24 | same |
| Providers | 6 files (`NativeProvider`, `PreferencesProvider`, `PushBridge`, `RepositoryProvider`, `SessionProvider`, `refresh-lock.ts`) | same |
| Data modules (`data/**`, non-test) | 80 (41 in `data/repository/`, 12,601 lines) | same; `wc -l data/repository/*.ts` |
| Generated files (`data/generated/`) | 10 (`master-registry.ts` 8,992 lines … `i18n-coverage.ts` 22) | same |
| Route files | 4 (`index.tsx` 967, `RequireAccess.tsx` 104, `FeatureScreenRoute.tsx` 51, `SpecScreenResolver.tsx` 25) | same |
| Files > 500 lines | **99** | same |
| Files > 800 lines | **31** (11 generated/dictionary, 20 hand-written) | same |
| Route paths in the router | **481**: 234 `SCREENS` + 205 spec + 27 extra named + 10 literal + 5 redirects | `routes.mjs` |
| Registry entries | 464 (405 PRODUCT / 31 EXTERNAL / 28 REFERENCE); ladder 79/225/68/33/31/28 | `routes.mjs` (matches STATUS.json) |
| Routed screens not in registry | **5 screens / 6 paths** (Inbox ×2, Part-Detail, Parts-Quotes, Goods-Receipt) + Observability unrouted | `routes.mjs`; grep |
| Registered but unrouted | **0** | `routes.mjs` `registeredNotRouted: []` |
| Orphan screen files | **57** (+1 retained by design) = 9,562 lines | `orphans.mjs` (matches record: 57) |
| `npm run typecheck` | **exit 0, 0 errors**, 1m53s | `_work/lane04/typecheck.log` |
| `tests/` under a scratch strict `tsc` | 160 errors (not run by any script; mostly env/type-noise) | `typecheck-tests.log` |
| `any` / `as any` / `@ts-ignore` / `@ts-expect-error` / `@ts-nocheck` in non-test, non-generated src | 0 / 0 / 0 / 0 / 0 (4 grep hits for "any" are all in comments) | grep, §5 |
| `as unknown as` | 49 | grep |
| `eslint-disable` | 5 | grep, §5 |
| `console.*` | 2 (both justified) | grep |
| `dangerouslySetInnerHTML` | 0 | grep |
| `useEffect` calls / effects with async work and no cleanup or guard | 121 grep / 103 parsed, 1 flagged (benign) | `effects.mjs` |
| `key={index}`-style keys | 31 (≈26 static lists; 5 editable lists) | grep |
| Files calling `fetch(` directly | 35 | `raw-fetch-files.txt` |
| Copies of the action-failure-message helper | **7** (was 4 on 2026-11-10) | grep |
| Hard-coded record arrays in screens/components (≥3 one-line object rows) | 36 blocks; **11 routed signed-in screens show them as live data** | `fixture-arrays.txt`, §4 |
| `check-bundle` on existing `dist/` | **FAIL**: entry 315.0 kB > 300 kB | `check-bundle.log` |
| Registry state claims (PRODUCT), loading/error/empty DONE | 327 / 327 / 326 of 405 (all categories 335/329/336) | MASTER_REGISTRY.json |
| Success state DONE / N/A (all) | 93 / 371; `successStateOwed` 0 | same |
| Per-component state re-check | 358 of 405 PRODUCT screens resolved; 35 flagged; 3 genuine mismatches confirmed by hand, 1 inferred | `states.mjs`, §4 item 4 |

---

## 3. What is done and working

**Type safety (VERIFIED).**
- `app/tsconfig.json` sets `strict`, `noUnusedLocals`, `noUnusedParameters` and `noFallthroughCasesInSwitch`.
- `npm run typecheck` printed no diagnostics and `exit=0` (`_work/lane04/typecheck.log`).
- Zero `any` of any form in shipping source. Zero `@ts-ignore`, `@ts-expect-error` or `@ts-nocheck`.

**Routing (VERIFIED, `app/src/routes/index.tsx`).**
- Every screen element is `React.lazy`: 96 `lazyNamed(` calls, and every domain goes through `lazyBarrel` (`:39-73`).
- One `ErrorBoundary` plus one `Suspense` wraps the table (`:766-767`).
- `/` redirects to the landing page and `*` redirects to `/error404` (`:769`, `:961`).
- Every gated route goes through `RequireAccess`. That component distinguishes loading, expired, never signed in,
  forced password change, wrong role and feature off (`RequireAccess.tsx:71-94`).
- Ungated routes are deliberate and commented. They are the auth chain, the website, and the token-credential pages
  `/estimate-approval`, `/waiting-room` and `/shared-vehicle-history` (`:859-945`).
- The kiosk-shell bug fix carries its own regression fence (`:531-545`).

**Client permission gating (VERIFIED, `data/rbac.ts:190-202`).**
- `canScreen` returns `false` for any screen with no module mapping unless that screen is in `SIGNED_IN_ONLY`. A
  route someone forgets to map is refused, not opened.
- `RequireAccess.tsx:29-34` documents that this is convenience and the server is the boundary.

**Data layer (VERIFIED).**
- **One seam.** `data/repository/active.ts:31-37` picks `createHttpRepository(VITE_API_URL)` or `mockRepository`.
- **Server-computed aggregates are null on fixtures** rather than invented. Examples are `financeReports`,
  `history`, `approvals` and `workshopReports` (`active.ts:39-97`).
- **Fixture writes refuse.** They throw a bilingual `RepositoryError('unsupported')`; they never return a fake
  success (`mock.ts` `refuseWrite`).
- **TanStack Query everywhere** (`data/useCollection.ts`). Configuration is `staleTime` 60 s and
  `refetchOnWindowFocus: false` (`App.tsx:16-17`).
- **Retries** use a per-query rule that never retries final errors (`forbidden`, `unauthenticated`, validation) and
  otherwise defers to the client's default of 3 (`useCollection.ts:160-180`). Mutations invalidate the list and
  the entity.
- **HTTP** sends the bearer token, `idempotency-key` and `if-match-version`. It maps transport failures to
  `RepositoryError('network')` and the server envelope (including `messages: {en, ar}`) into `RepositoryError`
  (`repository/http.ts:77-130`).
- **Malformed list envelopes** are rejected loudly (`http.ts:136-141`).
- **The build gate** `scripts/check-api-config.mjs` fails any undeclared build, any `production` build without
  `VITE_API_URL`, any loopback or cleartext API, and any CSP/API origin mismatch (`:57-170`).

**Effects and resources (VERIFIED by `effects.mjs` and grep).**
- Of 103 parsed `useEffect(() => {…})` bodies, only one starts async work without a cleanup or cancel guard:
  `PreferencesProvider.tsx:172-174`, a one-shot dictionary load that is idempotent, so it is benign.
- 5 real `setInterval` timers and 5 `clearInterval` calls. The other two `setInterval` grep hits are a React state
  setter that shadows the global, `screens/admin/Tools.tsx:368,443`.
- 18 `addEventListener` calls against 17 `removeEventListener` calls.

**Console and HTML (VERIFIED).** Only two console calls exist: `ErrorBoundary.tsx:46`, with an
`eslint-disable` and a reason, and `Icon.tsx:29`, which is DEV-only. There is no `dangerouslySetInnerHTML` and no
`window.alert`, `confirm` or `prompt`.

**Native store screens exist now (VERIFIED).** The previous audit called these absent.
- `/native/android` and `/native/i-os` route to `screens/native/NativeAndroid.tsx` and `NativeIOS.tsx`.
- Every claim on them comes from `screens/native/native-build.ts`. That file's header explains that the old
  invented store listing was removed.
- `scripts/check-native-claims.mjs` checks each claim against the native project files and against `package.json`
  plugins.
- Registry status: `IMPLEMENTED`.

**Demo-login removal (VERIFIED, now commit `805b98d384`).** No file in `app/src`, `app/tests`, `app/e2e`,
`app/scripts`, `server/src` or `packages` imports `data/auth`, `data/demo-accounts`, `activeDemoAccount` or
`registerDemoAccount` (grep, §7). The app typecheck is green with the change in place.

---

## 4. What is incomplete, missing or unproven

### 4.1 Inventory (brief item 1)

**Screen `.tsx` files by folder.** 627 non-test files, counted by `inventory.mjs`.

| Folder | Files | Folder | Files | Folder | Files |
|---|---:|---|---:|---|---:|
| workshop | 73 | crm | 22 | marketing | 11 |
| public | 69 | auth | 22 | dashboard | 9 |
| portals | 57 | ai | 19 | bi | 8 |
| accounting | 56 | finance | 19 | call-center | 8 |
| admin | 51 | hr | 19 | settings | 7 |
| registry | 36 | compliance | 16 | emerging | 6 |
| inventory | 15 | parts | 15 | reference | 6 |
| workshop-ops | 14 | network | 14 | enterprise | 4 |
| customer-app | 12 | insurance | 12 | feature | 10 |
| fleet, integrations, native | 3 each | support, tasks | 2 each | notifications, quality-control | 1 each |
| (screens root) | 2 | | | | |

**Hooks (24).**

- `components/ui/form/useZodForm`
- `data/`: `useAuthenticatedMedia`, `useCollection`, `useNotifications`, `useServerSearch`
- `lib/`: `useBreadcrumbs`, `useDebounce`, `useDebouncedValue`, `useMediaQuery`, `useReducedMotion`
- `screens/accounting/`: `useFinanceReports`, `useFinanceStatements`
- `screens/admin/useSystemIntegrations` (orphan)
- `screens/ai/useAiReports`, `screens/bi/useBiReports`, `screens/crm/useCrmReports`, `screens/hr/useHrReports`
- `screens/portals/technician/usePunch`
- `screens/public/`: `landing/useRevealMotion`, `usePageMeta`
- `screens/support/useSupportReports`
- `screens/workshop/`: `useJobStage`, `useStageDraft`
- `screens/workshop-ops/useWorkshopOps`

`lib/useDebounce` and `lib/useDebouncedValue` are two hooks for the same job (LOW).

**Files over 800 lines (31).**

Generated or dictionary files (11):

| Lines | File |
|---:|---|
| 8,992 | `data/generated/master-registry.ts` |
| 4,537 | `data/ar-supplement.ts` |
| 3,977 | `data/ar-overrides-3.ts` |
| 3,576 | `data/ar-overrides-2.ts` |
| 3,507 | `data/ar-overrides-1.ts` |
| 2,129 | `data/generated/ar.ts` |
| 1,752 | `data/generated/rbac.ts` |
| 1,735 | `data/generated/tables.ts` |
| 1,657 | `data/generated/spec-screens.ts` |
| 1,438 | `data/generated/screens.ts` |
| 1,421 | `data/generated/spec-screen-details.ts` |

Hand-written files (20):

| Lines | File |
|---:|---|
| 999 | `data/repository/apis-vehicle.ts` |
| 994 | `data/repository/apis-finance-portal.ts` |
| 986 | `data/repository/rows.ts` |
| 980 | `screens/accounting/Accounting.tsx` |
| 972 | `providers/SessionProvider.tsx` |
| 969 | `screens/public/EstimateApproval.tsx` |
| 968 | `data/repository/apis-customer.ts` |
| 967 | `routes/index.tsx` |
| 949 | `screens/finance/InvoiceCreate.tsx` |
| 943 | `screens/admin/Tools.tsx` |
| 941 | `screens/feature/definitions/finance-compliance.ts` |
| 937 | `screens/insurance/RepairCaseStages.tsx` |
| 930 | `screens/call-center/CallCenter.tsx` |
| 919 | `screens/accounting/AccountsPayable.tsx` |
| 904 | `screens/admin/BusinessRegistration.tsx` |
| 893 | `screens/workshop/AppointmentForm.tsx` |
| 857 | `data/repository/apis-blk013.ts` |
| 825 | `data/repository/apis-core.ts` |
| 824 | `screens/portals/technician/time-clock-parts.tsx` |
| 811 | `screens/Dashboard.tsx` |

**Files of 501–800 lines (68 more, so 99 over 500 in total).** Paths are relative to `screens/` unless they say otherwise.

| Lines | Files |
|---:|---|
| 791 | `finance/InvoiceDetail` |
| 776 | `accounting/Reports` |
| 775 | `admin/AdvancedSettings` |
| 764 | `data/generated/nav` |
| 758 | `workshop/JobCardDetail` |
| 746 | `admin/BrandIdentity` |
| 737 | `admin/DataSubjectRequests` |
| 736 | `feature/definitions/technicians-procurement` |
| 725 | `workshop/job-card-detail-parts` |
| 718 | `feature/InventoryReports` |
| 704 | `data/repository/mock` |
| 690 | `hr/StaffPerformanceReview` |
| 689 | `data/repository/accessors` |
| 687 | `components/shell/DetailPage`, `compliance/PrivacyRequests`, `hr/Commissions`, `parts/PartDetail`, `registry/CustomerDetail` |
| 679 | `feature/definitions/portals-people` |
| 674 | `components/ui/DataTable` |
| 669 | `components/ui/icon-registry`, `workshop-ops/ReceptionQueue` |
| 664 | `portals/KioskCheckIn` |
| 662 | `reference/views` |
| 646 | `workshop/AppointmentCalendar` |
| 645 | `network/GoodsReceipt` |
| 636 | `customer-app/CustomerApp` |
| 634 | `accounting/RefundManagement` |
| 630 | `crm/CustomerSegmentsLive` |
| 625 | `workshop/WorkshopEstimate` |
| 610 | `network/procurement/requisition-modals` |
| 606 | `admin/api` |
| 605 | `data/repository/apis-lifecycle` |
| 604 | `components/shell/GlobalSearchPalette`, `network/parts-network/bits` |
| 600 | `workshop/WorkshopDelivery` |
| 599 | `workshop/DeliveryBilling` |
| 594 | `finance/DailyClose` |
| 589 | `registry/VehicleDetail` |
| 581 | `components/shell/PortalShell` |
| 577 | `feature/FeatureLayouts` (orphan) |
| 576 | `accounting/VendorBillView` |
| 569 | `crm/tasks-agents` |
| 566 | `data/useCollection`, `admin/DataRetention` |
| 557 | `network/ProcurementPurchaseOrder` |
| 555 | `workshop/CustomerApproval` |
| 552 | `insurance/ClaimDetail`, `workshop/WorkshopInspection` |
| 551 | `feature/definitions/ai-platform` |
| 550 | `portals/CustomerPortalBooking` |
| 548 | `registry/FleetContract` |
| 546 | `hr/TrainingLMS` |
| 540 | `hr/TechnicianLeaderboards` |
| 536 | `admin/SystemIntegrations` |
| 533 | `registry/NewCustomer` |
| 532 | `network/parts-network/requests` |
| 529 | `marketing/DiscountCodes` |
| 524 | `components/ui/form/Field` |
| 520 | `public/RequestDemo` |
| 519 | `admin/AccessPolicyPanel` |
| 516 | `accounting/SupplierBillDetail` |
| 510 | `workshop/EstimateDetail` |
| 508 | `workshop/WorkshopQC` |
| 507 | `admin/Organizations` |
| 505 | `workshop/api`, `workshop/delivery-parts` (orphan) |
| 503 | `hr/PayrollManagement` |

The root `CLAUDE.md` says "Keep files under 500 lines"; 99 files break that. The `WorkshopQC` comment talks about a "thousand-line ratchet" instead (§6).

### 4.2 Routing (brief item 2)

**The route table, all 481 paths (from `routes.mjs`).**

- **234 `SCREENS` routes.** These are ungated where `SCREEN_ENTRIES` marks them `ungated`:
  - 19 `PUBLIC_SCREENS` (`:116-141`)
  - 10 `auth-extra` screens (`:256-260`)
  - 43 website screens (`:546-594`)

  Every other `SCREENS` route sits behind `RequireAccess`.
- **205 spec routes.** Always behind `RequireAccess` (`:815-831`).
- **27 named extras, all gated:** FLOOR 9, FLEET_INSURANCE 6, FINANCE 5, SETTINGS_HR 2, PARTS_FLOW 3, INBOX 2.
- **10 literal routes:**
  - `/`
  - the 3 print views, each gated on its detail screen
  - `/estimate-approval`, `/waiting-room`, `/shared-vehicle-history`: token-credential pages, ungated on purpose and commented as such
  - `/customer-app`
  - `/logout-confirmation`
  - `/support`
  - `*`
- **5 retired-path redirects.**
- Every element is lazy-loaded (VERIFIED).

**Routed but not in the master registry: 5 screens on 6 paths (VERIFIED).** `grep -c '"name": "<X>"' master-registry.ts` returns 0 for each.

| Screen | Path | Declared at |
|---|---|---|
| `Inbox` | `/inbox`, `/inbox/:conversation` | `routes/index.tsx:739`, `:925-934` |
| `Part-Detail` | `/parts/:id` | `:748` |
| `Parts-Quotes` | `/parts-quotes/:requestId` | `:749` |
| `Goods-Receipt` | `/goods-receipt/:poId` | `:750` |
| `Observability` | **no route** | admin barrel `:484`; `screens/domains/admin.ts:29,60` |

**Observability is imported and listed but has no path.**
- `SETTINGS_HR_ROUTES` (`:729-732`) holds only Notification-Settings and System-Status.
- `git log -G observability -- app/src/routes/index.tsx` returns nothing.
- It has a `SCREEN_MODULE` entry (`rbac.ts:25,1356`), but no route reaches it (VERIFIED).
- The previous audit said it was routed. That finding came from a different tree. INFERRED: `/system-status` has replaced it.

**The other 11 of the 2026-11-10 list are now registered (VERIFIED):** Quotes, Quote-New, Daily-Close, Report-Export, Notification-Settings, System-Status, Blocked-Work, Reception-Queue, Floor-Board, GatePass and Claim-Settlement. `EstimateApproval`, `WaitingRoomBoard` and `SharedVehicleHistory` are also registered now.

**Registered but unrouted: 0.** `routes.mjs` reports `registeredNotRouted: []`.

**Route-table smells (VERIFIED, LOW).**
- **Duplicate names in the barrel lists:**
  - `Vehicle-Cost-Report` at `:268` and `:292`
  - `Quality-Control` at `:303` and `:312`
  - six AI names listed twice each (`:422-447`)
- **Silent blank on a typo.** Every extra-route block renders `{Screen ? <Screen/> : null}` (`:871`, `:883`, `:895`, `:907`, `:919`, `:931`). A typo in a barrel name gives a blank shell, not an error.

**Orphan screen files: 57, plus 1 retained (VERIFIED).**
- `orphans.mjs` re-implements the reachability walk in `build-registry.mjs:2123-2196`, starting from `routes/index.tsx`, `App.tsx` and `main.tsx`.
- It finds 58 unreachable files. One of them, `SocialProofBand.tsx`, is the documented `RETAINED_REFERENCE`, which leaves 57.
- That equals `MASTER_REGISTRY.json.orphanScreenFiles`.
- Together the 57 files are **9,562 lines**.

| # | File (`screens/…`) | Lines | What it is |
|---|---|---:|---|
| 1 | admin/SettingsShell.tsx | 131 | A unifying settings frame, never adopted |
| 2 | admin/useSystemIntegrations.ts | 18 | Hook for `GET /diagnostics/integrations`; unused |
| 3 | ai/AIAutomation.tsx | 88 | Superseded: the `AI-Automation` route maps to `admin/AutomationRules`. Hard-coded rows |
| 4 | ai/AIChatbot.tsx | 118 | Retired into `AIAssistant`; hard-coded bots |
| 5 | ai/AIChatbotAssistant.tsx | 111 | Retired; invented conversations |
| 6 | ai/AIServiceAdvisor.tsx | 78 | Retired; invented recommendations |
| 7 | ai/SmartPartsRecommendations.tsx | 82 | Superseded by `ai/Recommenders.tsx` |
| 8 | auth/AuthFormField.tsx | 139 | `useZodForm` control for auth forms; unused |
| 9 | auth/firstRun.ts | 30 | First-run constants; unused |
| 10 | auth/OneTimeCodeInput.tsx | 108 | Six-cell OTP input; the app uses `components/ui/CodeInput` |
| 11 | dashboard/OperationalDashboard.tsx | 322 | An alternative dashboard; unused |
| 12 | feature/FeatureLayouts.tsx | 577 | Feature-kit layout blocks; unused |
| 13 | feature/layouts.ts | 369 | Per-route layouts; only a unit test imports it |
| 14 | hr/payroll-modals.tsx | 208 | Says it was "moved out of" `PayrollManagement`, which does not import it |
| 15 | hr/staff-modals.tsx | 190 | Same, for `StaffDirectory` |
| 16 | hr/StaffGap.tsx | 74 | Gap screens for two HR routes that have since been built |
| 17–32 | inventory/ (AddPartModal, InventoryBits, InventoryReportPanels, InventoryReportTable, InventoryScreen, ledger.ts, movementApi.ts, MovementDrawer, MovementHistory, movementKinds.ts, MovementModal, partFields.ts, PartsTable, PricingTab, RecordMovementModal, ReservationModal) | 3,169 | **A complete second Inventory module.** The routed `Inventory` is `screens/feature/Inventory.tsx` (`routes/index.tsx:162`), which has its own `feature/inventory/*` |
| 33–35 | parts/ (PartsNetworkDashboardSpec, PartsNetworkIncomingRequests, PartsNetworkMyRequests) | 437 | Superseded by `network/parts-network/*`; hard-coded rows |
| 36 | public/Marketplace.tsx | 84 | `PublicPortal.Marketplace`; no route; hard-coded catalogue |
| 37–45 | public/sections/ (CtaBanner, Hero, HowItWorks, LeadField, LeadOutcome, PartnerLogos, Testimonials, TrustBand, ValueProposition) | 861 | An older marketing kit, replaced by `landing/homepage/*` |
| 46 | registry/registryShared.tsx | 139 | Shared registry row actions and search; unused |
| 47 | workshop/delivery-parts.tsx | 505 | Calls itself "Panels of `WorkshopDelivery`", but `WorkshopDelivery.tsx:3-28` imports none of it |
| 48 | workshop/ScheduleTimeline.tsx | 139 | A timeline component; unused |
| 49–55 | workshop/vehicle-catalog/ (american, german, index, japanese, korean, other, types) | 968 | A second vehicle catalogue; the app uses `data/vehicle-catalog.ts` |
| 56 | workshop/VehiclePicker.tsx | 235 | A picker that nothing mounts |
| 57 | workshop/workshop-qc-parts.tsx | 342 | Calls itself "Panels of `WorkshopQC`", which does not import it |

The registry raises this as `BLK-010` MEDIUM (`build-registry.mjs:2685`). No gate scans unreachable code for invented data.

### 4.3 Data layer (brief item 3)

**How screens reach the API (VERIFIED).**

- **The main path** is TanStack Query → `Repository` through `useCollection`, `useEntity` and the mutation hooks.
- **35 non-test files call `fetch(` directly** (`raw-fetch-files.txt`):
  - the per-domain API modules: `screens/{admin,crm,hr,finance,workshop,insurance,workshop-ops}/api.ts`
  - `accounting/ledger-api.ts`
  - `workshop/{canned-job,delivery,gate-pass,inspection}-api.ts`
  - `feature/inventory/transport.ts`
  - the auth screens and the public forms
- **The failure-message helper exists in 7 copies:**
  - `accounting/payables-api.ts:55-58`
  - `admin/api.ts:334-337`
  - `crm/api.ts:193-196`
  - `hr/api.ts:198-201`
  - `finance/api.ts:441-444` (named `writeFailureMessage`)
  - `insurance/api.ts:113-114`
  - `workshop/api.ts:405-406`

  All seven return English literals. "Your session has ended. Sign in and try again." has no Arabic entry in any dictionary (grep → 0). None of them uses `RepositoryError.messages.ar`.
- **There is a second HTTP client that nothing uses.** `data/http/{client,auth,endpoints,repository}.ts` (`ApiError`) has no importer outside its own tests. The only grep hit is a self-reference at `data/http/repository.ts:10`.

**Caching, retries, offline (VERIFIED).**

- **Cache.** One `QueryClient` (`App.tsx:16-17`): `staleTime` 60 s, no refetch on focus.
- **Retries.** Errors marked final are never retried; everything else gets 3 attempts (`useCollection.ts:160-180`).
- **Invalidation.** A mutation invalidates both the list and the entity.
- **`request()` has two gaps (`http.ts:104-113`).**
  - There is no timeout.
  - An error body that is not JSON (an HTML 502, for example) makes `JSON.parse` throw a raw `SyntaxError`. That error is not a `RepositoryError`, so it skips the retry rule and shows parser text in `ErrorState`. MEDIUM.
- **No offline handling.** Grep finds no `navigator.onLine` or `online` listener.
- **Service worker.** It registers on production web builds only, never in native (`lib/service-worker.ts:35-37`).

**Session, tenant and branch (VERIFIED).**

- **Live mode.** `LIVE = API_URL !== ''` (`SessionProvider.tsx:303`). The role and grants come from the signed token and `GET /auth/me` (`:374-380`, `:505`).
- **Demo mode.** The role is read from `localStorage['salis-role']` (`:356-369`).
- **Branch.** The session holds `branchId` (`:136`), but there is no branch switch. No tenant or branch header is sent (grep `x-branch` → 0), so tenancy is decided entirely on the server. `BranchSwitcher` is only a label (`Sidebar.tsx:83-93`).
- **Gating** is `canScreen` plus `can(module, letter)` inside screens. It fails closed.

**Fabricated, hard-coded or design-time data shown as real (VERIFIED; every file opened).**

`fixture-arrays.mjs` found 36 blocks of literal rows. These are excluded as legitimate:
- `UsersTeams.tsx:73-91` and `Branches.tsx:39`: fixture-only, gated on `isLive`.
- `network/procurement/requisition-data.ts`: fixture-only, documented.
- `screens/reference/*`: REFERENCE_ONLY screens.
- `DashboardWidgets.tsx:48`, `FindGarage.tsx:31` (city coordinates) and `feature/layouts.ts`: configuration.
- The vehicle catalogue.

What remains:

| # | File:line | Registry | What is invented | Gated or disclosed? |
|---|---|---|---|---|
| F1 | `workshop/ControlTracker.tsx`: `:60-67` `BAY_DATA`, `:69-72` `APPROVAL_QUEUE`, `:85`, `:89` `activeJobs.length + 1`, `:91` `technicians.length + 1`, `:92` | PRODUCT | Six bays with plates and names, two approvals, and live KPIs with a fixed +1 added | No. **B1 is unchanged**; the last commit to touch the file is `1480111a8b` |
| F2 | `workshop/FleetTracking.tsx:20-31` | EXTERNAL / BLOCKED, routed `/fleet-tracking` | Five vehicles, `FLT 100x` plates, drivers, locations | No |
| F3 | `admin/MobileDeviceManagement.tsx:21-33` | EXTERNAL / BLOCKED | Six devices with users, battery levels and versions | No |
| F4 | `admin/DocumentOCR.tsx:20-32` | EXTERNAL / BLOCKED | Six documents with uploaders and confidence scores | No |
| F5 | `marketing/GoogleMyBusiness.tsx:18` | EXTERNAL / BLOCKED | Five reviews with author names | No |
| F6 | `marketing/SocialMediaIntegration.tsx:19` | EXTERNAL / BLOCKED | Platforms with follower counts, marked `connected: true` | No |
| F7 | `marketing/SocialMediaMonitoring.tsx:20` | EXTERNAL / BLOCKED | Eight social mentions with sentiment | No |
| F8 | `emerging/IoTDashboard.tsx:10` | EXTERNAL / BLOCKED | Eight sensors | No |
| F9 | `emerging/EdgeComputing.tsx:8` | EXTERNAL / BLOCKED | Six gateways with CPU and memory readings | No |
| F10 | `emerging/DigitalTwinViewer.tsx:10` | EXTERNAL / BLOCKED | Six digital twins, "Synced 2 min ago" | No |
| F11 | `emerging/SustainableEnergyMonitoring.tsx:10` | EXTERNAL / BLOCKED | Five energy assets | No |
| F12 | `auth/VerificationScreens.tsx:284-296` (`CreatePIN`) | PRODUCT, IMPLEMENTED | The comment says "the PIN is set" (`:291`), but the PIN is thrown away | Facade |
| F13 | `auth/VerificationScreens.tsx:343-375` (`BiometricSetup`) | PRODUCT, IMPLEMENTED | "Continue" and "Skip" are both `<Link to="/dashboard">`; nothing is enrolled | Facade |
| F14 | `public/PartsAccessories.tsx:54-95` | PRODUCT, IMPLEMENTED (public) | A price list ("Oil Filter (Toyota) 45 SAR") | Marketing copy, not labelled as illustrative. INFERRED acceptable |
| F15 | `public/sections/Hero.tsx:137` | Orphan | Mock job rows | Unreachable |

**How F2–F11 reach users.**
- Each one is routed through its barrel: `domains/workshop.ts:77`, `domains/admin.ts:48-49`, `domains/marketing.ts:19-21`, `domains/emerging.ts:12-15`.
- `RequireAccess` opens them for any role that has the module.
- None of the ten has an `isLive` check, a `useCollection` or `useQuery` call, or a notice. `grep -ciE 'notice|not connected|external|sample|illustrative|preview|blocked'` returns 0 in every one.

This breaks `AGENTS.md:21`. `check-no-fake.mjs:36-42` only looks for markers, so it never sees invented records. The 2026-11-10 audit named only ControlTracker.

**Dead fixture exports.** `data/network.ts` exports four arrays that nothing in `src` or `tests` uses (VERIFIED by whole-word grep):

| Export | Line |
|---|---|
| `PART_REQUESTS` | `:25` |
| `PART_ORDERS` | `:79` |
| `NETWORK_MEMBERS` | `:136` |
| `REQUISITIONS` | `:199` |

`NOTIFICATIONS_SEED` and `FEATURE_ROWS_SEED` also have no named consumer. Whether something reaches them indirectly is NOT VERIFIED.

### 4.4 State coverage (brief item 4)

**How the registry measures it** (`build-registry.mjs:586-612`, `:1136-1190`).
- **Loading, error, empty.** It checks whole-file substrings: `src.includes('ErrorState')`, or `src.includes('empty') && src.includes('.length')`. The result is then credited to **every** `export function` in that file.
- **Success.** A screen counts as DONE if it shows a toast without `error: true` or renders `<SuccessState>`. Read-only screens count as N/A.
- **C3 was redefined, not closed.** Today: 93 DONE, 371 N/A, 0 owed.

**What the registry says (MASTER_REGISTRY.json, PRODUCT entries, n=405).**

| State | DONE | N/A | MISSING |
|---|---:|---:|---:|
| Loading | 327 | 6 | 72 |
| Error | 327 | 6 | 72 |
| Empty | 326 | 8 | 71 |

Across all categories the DONE counts are 335 / 329 / 336, which matches the claim. The 72 MISSING are disclosed openly: mostly auth, status and public pages that load nothing.

**My re-check.**
- **Automated pass.** `states.mjs` resolved **358 of 405** PRODUCT screens to the component that renders them. The 47 it could not resolve are the 43 website pages and 4 literal routes. For each resolved screen it checked that component and its same-file children for state signals; it flagged 35.
- **Hand pass over the 35 flagged screens.**
  - **26 are re-export artefacts.** Their targets do contain the states at file level: `crm/pipeline`, `crm/campaigns`, `crm/tasks-agents`, `network/parts-network/*`, `registry/Vehicles`, `accounting/report-suite/*` and `network/procurement/requisitions`. I did not check these per function.
  - **4 delegate to children that do have the states:** Dashboard, Welcome-Page, Smart-Parts-Recommender and Technician-Performance.
  - **The rest:**

| Screen | Claimed | Actual | Evidence |
|---|---|---|---|
| `FleetManagement` | error DONE | **No error state.** It reads only `isLoading` from `useRegistryPage('fleets')`. The DONE comes from its siblings `Estimates` and `Technicians` (`Registries.tsx:62`, `:167`) | `registry/Registries.tsx:284-372` |
| `CustomerApp.Profile` | loading/error/empty DONE | It loads no data, so all three should be N/A. The DONEs come from 5 sibling screens in the same file | `customer-app/CustomerApp.tsx:603-636` |
| `Daily-Close` | empty DONE | It renders no empty state. The only `empty` is a validation variable (`:238`), which happens to match the substring rule | `finance/DailyClose.tsx`; `grep -cE 'EmptyState\|empty='` → 0 |
| `ProcurementPortal.Requisitions` | all DONE, TESTED | INFERRED to be credited from its barrel file; `procurement/requisitions.tsx:44` not read in full | partial |

- **Random sample of 15 "all DONE" screens** (`state-sample.txt`). In 13, Loading, ErrorState and an empty branch all appear in the component itself. For WorkshopQC and UsersTeams I found nothing in the first 150 lines, so those two are unresolved.
- **Mismatch rate across the 50 screens checked by hand:** 3 confirmed and 1 inferred, so **6–8%**. Across the 358 machine-checked screens the confirmed floor is 0.8%. The risk concentrates in the ~40 files that export several screens each.
- **Caveat.** "Read" here means I read the state-rendering lines of each screen, not the whole file line by line.

### 4.5 Code quality (brief item 5)

**TypeScript.**
- `tsconfig.json` is strict with `noUnused*`, but `include` is only `["src","vite.config.ts"]`. **`app/tests` (138 files) and `e2e/` are never typechecked.**
- I ran a scratch strict check over them (`_work/lane04/tsconfig.tests.json`): exit 2, 160 errors (`typecheck-tests.log`). Most are environment noise: 34 missing `node:*` modules and 7 missing `react-router-dom` types. The real drift found:
  - `tests/auth-onboarding.test.tsx:5` imports `ONBOARDING_DRAFT_KEY` and `EMPTY_DRAFT`, which no longer exist (TS2305).
  - `tests/auth-status.test.tsx:6` imports `SPLASH_MS`, which no longer exists (TS2724).
  - `tests/test-account.test.tsx:153` compares a `RoleId` with `'superadmin'`, so the check can never be true (TS2367).
  - 7 test files import `react-router-dom`, which `package.json` does not declare. It resolves only as a transitive dependency.
- `any`, `as any`, `@ts-*` directives: 0. `as unknown as`: 49, not reviewed one by one.

**ESLint directives.** There are 5 `eslint-disable` lines, but **app has no ESLint config or lint script**, so none of them does anything:

| File:line | Rule disabled |
|---|---|
| `ErrorBoundary.tsx:45` | `no-console` |
| `GarageMap.tsx:127` | `exhaustive-deps` |
| `BrandIdentity.tsx:477` | `exhaustive-deps` |
| `BrandIdentity.tsx:493` | `exhaustive-deps` |
| `CannedJobs.tsx:254` | `exhaustive-deps` |

**Swallowed rejections: 12.**
- `lib/native.ts:44,140,146,224,234` (5 sites) drop native listener-removal and fire-and-forget errors without logging them.
- 7 sites call `.json().catch(() => null)` on error bodies. This is a deliberate fallback: `PasswordScreens.tsx:38`, `VerificationScreens.tsx:109,146`, `BookDemo.tsx:142`, `Contact.tsx:172`, `RequestDemo.tsx:205`, `LeadOutcome.tsx:42`.
- 1,102 `void fn(` calls float their promises, mostly `refetch` and `invalidateQueries`. Not reviewed one by one.

**Keys.** 31 index keys; about 26 are on static lists. Five sit on editable lists, where deleting a row can leave focus on the wrong one (LOW, because the inputs are controlled):
- `requisition-modals.tsx:226`
- `LoyaltyProgram.tsx:216`
- `InspectionEvidence.tsx:262`
- `RepairCaseStages.tsx:507`
- `FeatureLayouts.tsx:343` (orphan)

**Duplicated code.**
- 2 inventory modules
- 2 vehicle catalogues
- 2 HTTP clients
- 2 OTP inputs
- 2 debounce hooks
- 7 copies of the failure-message helper
- 4 files that say they were "split out" of a screen that never imports them

**Dead code.**
- The 57 orphan files.
- `data/http/*`.
- The fixture arrays in `data/network.ts`.
- `SessionValue.signIn`. Since `805b98d384` nothing calls it; grep finds only its definition and the memo entry (`:913`, `:952`). Its doc comment (`:224-228`) still describes the removed `account` parameter.
- No knip or ts-prune was run, so other unused exports are not measured.

**Re-render risk** (INFERRED, not profiled). `SessionProvider` (972 lines) and `PreferencesProvider` provide app-wide context values. Both values are memoised.

**Bundle.**
- `vite.config.ts:30-52` splits react, router, query, icons and other vendor chunks, and keeps camera, scanner and leaflet lazy.
- `scripts/check-bundle.mjs` budgets the entry chunk at 300 kB and every other chunk at 375 kB.
- I ran it on an existing `dist/` that another session built today at 07:13 +0300 (provenance INFERRED). It exited 1 across 219 chunks:
  > `index-C1eDDdgG.js is 315.0 kB, over its 300 kB budget (the entry chunk — every first paint downloads this)`
- Largest chunks: `index-CLyK5CjM` 329.1 kB, `website` 325.8 kB, `ar-overrides-2` 320.0 kB. `master-registry` (172.4 kB raw) ships to the browser.
- CI runs this check (`ci.yml:70`). **HIGH.**

### 4.6 Mobile and native (brief item 6)

- **Capacitor.**
  - `appId` is `com.salisauto.app`, `webDir` is `dist`, `androidScheme` is `https`.
  - Splash, status bar and keyboard are configured.
  - Plugins (all `^8`): app, barcode-scanner, camera, haptics, keyboard, push-notifications, splash-screen, status-bar.
  - `android/` and `ios/` are tracked (76 files).
  - The Android manifest requests INTERNET, CAMERA and location (`:52-70`). The iOS `Info.plist` has the usage strings (`:48-54`), and `App.entitlements:9` has `aps-environment`.
- **Push.**
  - `lib/push.ts` is driven from `providers/PushBridge.tsx:59,74`.
  - **`android/app/google-services.json` is absent**, and it is not git-ignored. INFERRED: FCM registration fails on Android.
  - There is no `POST_NOTIFICATIONS` permission in the app manifest. INFERRED: the plugin merges it in. NOT VERIFIED, because I did not run Gradle.
- **Biometrics.**
  - No biometric plugin is installed.
  - The only real biometric code is WebAuthn for technician punch (`lib/punchAttendance.ts:158-185`).
  - `/biometric-setup` and `/create-pin` are facades (F12, F13). Nothing in the app navigates to `/create-pin`.
- **Service worker / PWA.**
  - `main.tsx:5` calls `initServiceWorker` (web production only).
  - `public/sw.js`, `manifest.json` and `scripts/build-sw.mjs` exist.
  - A `check-sw` script exists but is not part of `gates`.
- **Native store screens: closed.** They now exist and are claim-checked (§3).
- **The packaged app cannot be signed into.** `mobile.yml:78,171` builds with `SALIS_BUILD_KIND=demo` and no API, so the packaged app is a fixture build. Combined with §4.7, nobody can sign in to it.

### 4.7 The demo-account removal (brief item 7)

This change is now committed as `805b98d384`, covering 18 files.

**It is coherent and it typechecks (VERIFIED).**
- No file imports the deleted modules.
- `npm run typecheck` exits 0.
- **Login** has a single path, `signInWithPassword`. When no API is configured it says so honestly.
- **Register** posts only to `/auth/register`.
- `REGISTERED_ROLE` is defined at `:33` and used at `:816`.
- **Sidebar** no longer shows a demo organisation.
- `i18n-coverage` went from 7511 to 7504 entries, as expected.

**What is incomplete or contradictory.**
1. **No fixture build can be entered any more (HIGH).**
   - `signIn(role)` has no caller.
   - `Login` refuses when `!live`, and `register` returns `ok: false` when `!LIVE`.
   - The only way in is to write `localStorage['salis-role']`, which only the e2e helper does (`e2e/helpers.ts:10-12`).
   - Yet two fixture builds still ship to users: the GitHub Pages demo (`deploy-pages.yml:78`, whose comment says "GitHub Pages serves the fixture demo") and the mobile packages (`mobile.yml:78,171`).
   - Both now open on a sign-in form that can never succeed.
2. **One new string is untranslated (LOW).** "This build has no API configured, so no account can be created." has no Arabic; only the sign-in variant was added (`ar-overrides-3.ts:132`). `Register.tsx:169` also renders `result.message` without `t()`.
3. **Stale comments (LOW):** `SessionProvider.tsx:224` and `:226-228`.
4. **Stale docs (LOW).** These still describe `src/data/auth.ts`:
   - `docs/11_PROCESS_FLOW_MODELS/SYSTEM_FLOWS.md:38`
   - `docs/29_OPERATIONS_DEVOPS/ENVIRONMENTS_AND_DEPLOYMENT.md:60,146`
   - `docs/developer/local-development.md:182`
5. **Leftover dictionary keys.** `data/generated/ar.ts:1821,2112,2114,2115,2117,2121` still hold the demo-picker keys. A registry run may remove them; NOT VERIFIED.
6. **`vercel.json` may not build (MEDIUM, INFERRED).**
   - `build.env.VITE_API_URL=/api/v1` plus the rewrite is consistent with `connect-src 'self'` and with the same-origin branch of `check-api-config` (`:83-100`).
   - But `npm run build` fails when `SALIS_BUILD_KIND` is unset (`check-api-config.mjs:57-64`), and `vercel.json` does not set it.
   - The Vercel dashboard settings cannot be seen from the repo.
7. **`.env.example` points at a file a fresh clone will not have.** It names `app/.env.development` as the docker-compose API target, but that file is git-ignored (`.gitignore:29`). I did not read its contents.
8. **`DEMO_PASSWORD` is still exported** (`packages/contract/src/demo.ts:13`). It is used by `e2e/live/*`, `scripts/verify-live-api.mjs:58` and `tests/login-live.test.tsx`. This is the security lane's concern.

### 4.8 Typecheck (brief item 8)

`npm run typecheck` (`tsc --noEmit`): `real 1m53.616s`, `exit=0`, and `grep -c "error TS"` → 0. **Green (VERIFIED).** It covers only `src` and `vite.config.ts`; see §4.5.

---

## 5. Defects and risks

| ID | Sev | Finding | Evidence | Status | Suggested fix |
|---|---|---|---|---|---|
| FE-01 | HIGH | Control Tracker shows invented bays and approvals and adds a fixed +1 to live KPIs | `workshop/ControlTracker.tsx:60-92` | VERIFIED, open (B1) | Bind it to the real collections or show an honest empty state; remove the +1s |
| FE-02 | HIGH | Ten routed BLOCKED/EXTERNAL screens show invented records as if they were live, with no disclosure | F2–F11, §4.3 | VERIFIED | Render a shared "integration not configured" state, or unroute them |
| FE-03 | HIGH | After the demo-login removal, the GitHub Pages demo and the mobile packages (both fixture builds) cannot be signed into | `deploy-pages.yml:78`; `mobile.yml:78,171`; `Login.tsx` `!live` branch; `SessionProvider` `register` | VERIFIED in code; runtime INFERRED | Point them at an API, stop shipping them, or add a sanctioned demo entry; fix `.env.example` |
| FE-04 | HIGH | Entry chunk is 315.0 kB against a 300 kB budget; `check-bundle` exits 1 and CI runs it | `check-bundle.log`; `ci.yml:70` | Output VERIFIED; `dist` provenance INFERRED | Find the static import pulling code into the entry; recheck on a clean build |
| FE-05 | MEDIUM | `CreatePIN` and `BiometricSetup` are facades marked IMPLEMENTED | `VerificationScreens.tsx:284-296`, `:343-375` | VERIFIED | Implement them, or unroute and unregister them |
| FE-06 | MEDIUM | 5 routed screens are not registered, so they miss the axe sweep and the route smoke test | `routes/index.tsx:739,748-750` | VERIFIED (B2: 11 of 16 done) | Register them |
| FE-07 | MEDIUM | Observability is built but has no route | `routes/index.tsx:484,729-732` | VERIFIED | Route it or delete it |
| FE-08 | MEDIUM | 57 orphan files (9,562 lines), including a duplicate inventory module and a duplicate catalogue | §4.2 | VERIFIED | Delete them, or wire in the copy that was meant to be used |
| FE-09 | MEDIUM | Registry state flags are file-level and credited to every export in the file; 3 confirmed overclaims | `build-registry.mjs:586-612`; §4.4 | VERIFIED | Detect states per component; add an error state to FleetManagement |
| FE-10 | MEDIUM | `request()` escapes the error model on a non-JSON body and has no timeout | `http.ts:104-113` | VERIFIED | Catch the parse into `RepositoryError`; add `AbortSignal.timeout` |
| FE-11 | MEDIUM | 7 English-only copies of the failure-message helper, none using `messages.ar` | §4.3 | VERIFIED | Replace with one localised module |
| FE-12 | MEDIUM | `tests/` and `e2e/` are never typechecked, and real drift exists | `tsconfig.json`; `typecheck-tests.log` | VERIFIED | Add a test tsconfig and a script; declare `react-router-dom` |
| FE-13 | MEDIUM | `SALIS_BUILD_KIND` is not set for the Vercel build | `check-api-config.mjs:57-64` | INFERRED | Set it for Vercel |
| FE-14 | MEDIUM | Android push has no `google-services.json` | `git ls-files` | INFERRED at runtime | Supply it from CI, or document push as unconfigured |
| FE-15 | LOW | `data/http/*` is a second client that nothing uses | grep | VERIFIED | Delete it |
| FE-16 | LOW | `signIn` has no caller and its doc comment is stale | `SessionProvider.tsx:224-229,913,952` | VERIFIED | Remove it, or document it as a test hook |
| FE-17 | LOW | The new Register "no API" message is untranslated and rendered raw | `Register.tsx:169` | VERIFIED | Add the Arabic and wrap it in `t()` |
| FE-18 | LOW | 4 docs still reference the deleted `data/auth.ts` | §4.7 | VERIFIED | Update the docs |
| FE-19 | LOW | Duplicate barrel names; a missing barrel entry silently renders `null` | `routes/index.tsx` | VERIFIED | Dedupe the names; fail loudly on a missing entry |
| FE-20 | LOW | `eslint-disable` directives with no ESLint installed | `package.json` | VERIFIED | Add ESLint with react-hooks, or drop the directives |
| FE-21 | LOW | Index keys on editable lists | §4.5 | VERIFIED | Use stable ids |
| FE-22 | LOW | Dead fixture exports in `data/network.ts` | `:25,79,136,199` | VERIFIED | Delete them |
| FE-23 | LOW | A state setter named `setInterval` shadows the global function | `admin/Tools.tsx:368,443` | VERIFIED | Rename it |

---

## 6. Record versus code

| Record | What it claims | What the code shows |
|---|---|---|
| `app/.env.example` (after `805b98d384`) | Fixture mode "now exists only for the test suite" | `deploy-pages.yml:78` and `mobile.yml:78,171` still ship fixture builds |
| `app/.env.example`; `Login.tsx` header | `app/.env.development` sets `VITE_API_URL` | That file is git-ignored (`.gitignore:29`) |
| `AGENTS.md:21`; `check-no-fake` green | No fake data | F1–F13 exist; the gate only looks for markers (`check-no-fake.mjs:36-42`) |
| `STATUS.json` 335 / 329 / 336 | That many screens have loading/error/empty states | The counts reproduce, but they are measured per file; at least 3 are overclaims (§4.4) |
| Position 2026-11-10, C3: "85 of 439" | 354 screens owe a success state | Redefined: 93 DONE, 371 N/A, 0 owed |
| Registry `IMPLEMENTED` for CreatePIN and BiometricSetup | Implemented | Both are facades |
| 2026-11-10 lane 3 §1.3 | Observability is routed | Not routed on this branch |
| `.claude/agents/salis.md:22` | "React 19", "~429 .tsx", "424 registered capabilities" | React `^18.3.1`; 747 `.tsx`; 464 entries |
| `.claude/skills/salis-frontend/SKILL.md:15` | "ten static gates" | `gates` chains 13 scripts |
| Root `CLAUDE.md` | Files stay under 500 lines | 99 files are over 500; 31 are over 800 |
| Four docs (§4.7 item 4) | `src/data/auth.ts` exists | It was deleted |
| Headers of `delivery-parts`, `workshop-qc-parts`, `payroll-modals`, `staff-modals` | "Split out of" / "moved out of" a parent screen | No parent imports them |

---

## 7. Previously listed open items (frontend)

| Item | 2026-11-10 | Now | Evidence |
|---|---|---|---|
| **B1** Control Tracker real data | Open | **Open, unchanged** | §4.3 F1 |
| **B2** Register the 16 routed screens | Open | **Changed: 11 of 16 registered, 5 remain.** 4 are routed but unregistered, and Observability is unrouted. `/estimate-approval` is now registered | §4.2 |
| **B8** Opening-balances screen | Open | **Open (VERIFIED).** The API exists (`server/src/routes/opening-balances.ts:166` GET, `:172` POST). `grep -rn "opening-balances\|openingBalances" app/src` → no hits. There is no registry entry (`grep -c pening master-registry.ts` → 0). The only app mention is a not-tracked note (`accounting/StatementViews.tsx:74`) | grep |
| **C3** Success states | "85 of 439" | **Changed by redefinition** | §4.4 |
| Lane 3: four `actionFailureMessage` copies | 4 | **Worse: now 7** | §4.3 |
| Lane 3: native store screens absent | Absent | **Closed** | §3 |
| Lane 3: route-smoke tautology, Drawer, pills, `text-*` classes | Open | Not re-measured here (UI and test lanes) | — |

---

## 8. What remains (in order)

1. **(M) Remove or disclose the invented data.** Covers F1–F11 and the F12–F13 facades. Teach `check-no-fake` to catch record literals. Blocks: the no-fake rule and B1.
2. **(S) Decide the fixture-demo story after `805b98d384`.** Covers GitHub Pages and the mobile packages; also correct `.env.example`. Blocks: the public demo and the store builds.
3. **(S–M) Bring the entry chunk under 300 kB.** Blocks: CI.
4. **(S) Register Inbox, Part-Detail, Parts-Quotes and Goods-Receipt; route or delete Observability.** Blocks: B2, the axe sweep and the design-port rows.
5. **(M) Delete the 57 orphans, `data/http/*` and the dead fixtures.** Blocks: maintainability. It also removes hidden fake data.
6. **(M) Detect states per component, and add FleetManagement's error state.** Blocks: honesty of the C1/C3 ladder.
7. **(S) Harden `request()` and merge the 7 failure helpers into one.** Blocks: B3.
8. **(S) Typecheck `tests/` and `e2e/`, and declare `react-router-dom`.** Blocks: trust in the test lane.
9. **(S) Set `SALIS_BUILD_KIND` for Vercel, and decide the Android push configuration.** Blocks: the production deploy and push.
10. **(M) Build the opening-balances screen (B8) on the existing API.** Blocks: opening a pilot's books.
11. **(S) LOW clean-ups:** FE-15 to FE-23 and the stale docs.

---

## 9. Coverage statement

**Examined.**
- All 985 `app/src` files, by script: counts, sizes and folders.
- `routes/index.tsx` and `RequireAccess.tsx`, read in full, with every route compared against the registry by script.
- All 57 orphan files, by script plus their doc comments.
- The core of the data layer:
  - `active.ts`
  - parts of `mock.ts`
  - `http.ts`
  - the retry rule
  - `App.tsx`
  - `canScreen`
  - the session and branch logic in `SessionProvider`
- A fabricated-data scan of `screens/` and `components/`, with every hit classified by hand.
- The registry's state detector; a per-component scan of 358 of 405 screens; 50 screens checked by hand.
- The quality counts listed in §2.
- `vite.config.ts`, and `check-bundle` run on the existing `dist/`.
- Native configuration: permissions, push, the service worker and WebAuthn.
- The full app diff of `805b98d384`, with consumer greps across app, server, packages and docs, plus the build kinds in the workflows.
- `npm run typecheck`, and a scratch typecheck of the tests.

**Not examined, and why.**
- **Prohibited or owned by another lane:** `npm test`, `gates`, `registry`, and any build. The `dist/` I checked was built by another session, so its provenance is unverified.
- **No browser:** the fixture-login dead end and push behaviour are not confirmed at runtime.
- **Not resolved by my script:** per-component states for the 43 website pages and the 4 literal routes.
- **Not done:**
  - per-function checks of the ~40 files that export several screens
  - knip or ts-prune — not installed, and installing is prohibited
  - a one-by-one review of the 49 `as unknown as` casts and the 1,102 `void` calls
- **UI lane:** the visual, i18n and a11y findings from the 2026-11-10 lane-3 report.
- **Not read** (briefing §5): the contents of `.env.development`.
- **Moving tree:** HEAD moved to `805b98d384` during the review, and `master-registry.ts` was regenerated. All figures come from the snapshot at the top and from `project-control/*.json` as read.

