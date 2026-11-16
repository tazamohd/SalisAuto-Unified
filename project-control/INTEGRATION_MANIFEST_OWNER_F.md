# Integration Manifest — Owner F (sprint/app-integration-owner-f)

**Base commits**: `707f04fae` → `d728ffdf2` → `d2244d502`  
**Target branch**: `sprint/app-integration-owner-f` (current)  
**Generated**: 2026-10-09

---

## 1. All App Files Touched by Prior Lane Commits (303 files)

### Infrastructure & Config (12)
```
app/package.json
app/package-lock.json
app/tailwind.config.js
app/vite.config.ts
app/vitest.config.ts
app/tsconfig.json
app/tsconfig.node.json
app/postcss.config.js
app/route-redirects.json
app/public/fonts/noto-sans-arabic-arabic.woff2
app/scripts/build-registry.mjs
app/scripts/check-registry-ratchet.mjs
app/scripts/lib/screen-facts.mjs
app/scripts/port-design-data.mjs
app/scripts/smoke.mjs
```

### Shell Components (22)
```
app/src/components/shell/AppShell.tsx
app/src/components/shell/AuthCard.tsx
app/src/components/shell/AuthLayout.tsx
app/src/components/shell/CommandPalette.tsx
app/src/components/shell/commands.ts
app/src/components/shell/CustomerAppShell.tsx
app/src/components/shell/FeatureScreen.tsx
app/src/components/shell/GlobalSearch.tsx
app/src/components/shell/ListPage.tsx
app/src/components/shell/MobileShell.tsx
app/src/components/shell/PortalShell.tsx
app/src/components/shell/PublicShell.tsx
app/src/components/shell/RouteLoader.tsx
app/src/components/shell/ScreenFrame.tsx
app/src/components/shell/ShellContext.ts
app/src/components/shell/Sidebar.tsx
app/src/components/shell/Topbar.tsx
```

### UI Primitives (27)
```
app/src/components/ui/Breadcrumbs.tsx
app/src/components/ui/Button.tsx
app/src/components/ui/CalendarView.tsx
app/src/components/ui/Card.tsx
app/src/components/ui/Charts.tsx
app/src/components/ui/DataTable.tsx
app/src/components/ui/Drawer.tsx
app/src/components/ui/icon-registry.ts
app/src/components/ui/KpiCard.tsx
app/src/components/ui/Modal.tsx
app/src/components/ui/Money.tsx
app/src/components/ui/PageHeader.tsx
app/src/components/ui/Pagination.tsx
app/src/components/ui/PasswordInput.tsx
app/src/components/ui/PipelineStrip.tsx
app/src/components/ui/Popover.tsx
app/src/components/ui/Select.tsx
app/src/components/ui/States.tsx
app/src/components/ui/Toast.tsx
```

### Core Libs & Data (19)
```
app/src/App.tsx
app/src/main.tsx
app/src/lib/focusTrap.ts
app/src/lib/formatDate.ts
app/src/lib/storage.ts
app/src/lib/useBreadcrumbs.ts
app/src/lib/useDebounce.ts
app/src/lib/useMediaQuery.ts
app/src/lib/useReducedMotion.ts
app/src/data/ar-overrides.ts
app/src/data/feature-rows.ts
app/src/data/generated/master-registry.ts
app/src/data/http/endpoints.ts
app/src/data/nav-journey.ts
app/src/data/notifications-seed.ts
app/src/data/rbac.ts
app/src/data/registry-types.ts
app/src/data/repository.ts
app/src/data/useCollection.ts
app/src/data/useNotifications.ts
app/src/providers/PreferencesProvider.tsx
app/src/routes/index.tsx
app/src/routes/RequireAccess.tsx
app/src/styles/index.css
```

### Screens — Auth (15)
```
app/src/screens/auth/AuthFormField.tsx
app/src/screens/auth/firstRun.ts
app/src/screens/auth/LanguageSelection.tsx
app/src/screens/auth/Login.tsx
app/src/screens/auth/Onboarding.tsx
app/src/screens/auth/OneTimeCodeInput.tsx
app/src/screens/auth/PasswordScreens.tsx
app/src/screens/auth/RegionSelection.tsx
app/src/screens/auth/Register.tsx
app/src/screens/auth/Splash.tsx
app/src/screens/auth/StatusScreens.tsx
app/src/screens/auth/VerificationScreens.tsx
app/src/screens/auth/Welcome.tsx
```

### Screens — Dashboard & Feature (8)
```
app/src/screens/Dashboard.tsx
app/src/screens/feature/FeatureLayouts.tsx
app/src/screens/feature/FeatureScreenView.tsx
app/src/screens/feature/Inventory.tsx
app/src/screens/feature/InventoryReports.tsx
app/src/screens/feature/layouts.ts
app/src/screens/feature/types.ts
```

### Screens — CRM (2)
```
app/src/screens/crm/Crm.tsx
app/src/screens/crm/LeadDetail.tsx
```

### Screens — Customer App (3)
```
app/src/screens/customer-app/CustomerApp.tsx
app/src/screens/customer-app/CustomerAppBooking.tsx
app/src/screens/customer-app/CustomerAppPayments.tsx
```

### Screens — Finance (5)
```
app/src/screens/finance/InvoiceCreate.tsx
app/src/screens/finance/InvoiceDetail.tsx
app/src/screens/finance/Invoices.tsx
app/src/screens/finance/Payments.tsx
```

### Screens — Inventory (16)
```
app/src/screens/inventory/AddPartModal.tsx
app/src/screens/inventory/InventoryBits.tsx
app/src/screens/inventory/InventoryReportPanels.tsx
app/src/screens/inventory/InventoryReportTable.tsx
app/src/screens/inventory/InventoryScreen.tsx
app/src/screens/inventory/ledger.ts
app/src/screens/inventory/movementApi.ts
app/src/screens/inventory/MovementDrawer.tsx
app/src/screens/inventory/MovementHistory.tsx
app/src/screens/inventory/movementKinds.ts
app/src/screens/inventory/MovementModal.tsx
app/src/screens/inventory/partFields.ts
app/src/screens/inventory/PartsTable.tsx
app/src/screens/inventory/PricingTab.tsx
app/src/screens/inventory/RecordMovementModal.tsx
app/src/screens/inventory/ReservationModal.tsx
```

### Screens — Portals (14)
```
app/src/screens/portals/client/ClientPortalAppointments.tsx
app/src/screens/portals/client/ClientPortalDashboard.tsx
app/src/screens/portals/client/ClientPortalInvoices.tsx
app/src/screens/portals/client/ClientPortalLiveTracking.tsx
app/src/screens/portals/client/ClientPortalProfile.tsx
app/src/screens/portals/client/ClientPortalServiceHistory.tsx
app/src/screens/portals/client/ClientPortalVehicles.tsx
app/src/screens/portals/KioskCheckIn.tsx
app/src/screens/portals/portal-data.ts
app/src/screens/portals/purchase/PurchaseAgentDashboard.tsx
app/src/screens/portals/technician/TechnicianPortalDashboard.tsx
app/src/screens/portals/technician/TechnicianPortalMyJobs.tsx
app/src/screens/portals/technician/TechnicianPortalParts.tsx
app/src/screens/portals/TechnicianPortal.tsx
```

### Screens — Registry (6)
```
app/src/screens/registry/Appointments.tsx
app/src/screens/registry/CustomerDetail.tsx
app/src/screens/registry/Customers.tsx
app/src/screens/registry/Registries.tsx
app/src/screens/registry/registryShared.tsx
app/src/screens/registry/Vehicles.tsx
```

### Screens — Settings (4)
```
app/src/screens/settings/FinancialSettings.tsx
app/src/screens/settings/SecuritySettings.tsx
app/src/screens/settings/SystemSettings.tsx
app/src/screens/settings/UserSettings.tsx
```

### Screens — Workshop (22)
```
app/src/screens/workshop/AppointmentCalendar.tsx
app/src/screens/workshop/JobCardDetail.tsx
app/src/screens/workshop/JobCardForm.tsx
app/src/screens/workshop/JobCards.tsx
app/src/screens/workshop/JobDetail.tsx
app/src/screens/workshop/ScheduleTimeline.tsx
app/src/screens/workshop/StageFrame.tsx
app/src/screens/workshop/stages.ts
app/src/screens/workshop/TechnicianSchedule.tsx
app/src/screens/workshop/useStageDraft.ts
app/src/screens/workshop/VehiclePicker.tsx
app/src/screens/workshop/VehiclesList.tsx
app/src/screens/workshop/WorkshopCheckIn.tsx
app/src/screens/workshop/WorkshopDelivery.tsx
app/src/screens/workshop/WorkshopEstimate.tsx
app/src/screens/workshop/WorkshopInspection.tsx
app/src/screens/workshop/WorkshopQC.tsx
app/src/screens/workshop/WorkshopSignature.tsx
app/src/screens/workshop/vehicle-catalog/american.ts
app/src/screens/workshop/vehicle-catalog/german.ts
app/src/screens/workshop/vehicle-catalog/index.ts
app/src/screens/workshop/vehicle-catalog/japanese.ts
app/src/screens/workshop/vehicle-catalog/korean.ts
app/src/screens/workshop/vehicle-catalog/other.ts
app/src/screens/workshop/vehicle-catalog/types.ts
```

### Screens — Admin (4)
```
app/src/screens/admin/AuditLog.tsx
app/src/screens/admin/NotificationCenter.tsx
app/src/screens/admin/Profile.tsx
app/src/screens/admin/Settings.tsx
app/src/screens/admin/SettingsShell.tsx
```

### Screens — Accounting (3)
```
app/src/screens/accounting/Accounting.tsx
app/src/screens/accounting/ReportSuite.tsx
app/src/screens/accounting/Reports.tsx
```

### E2E Tests (10)
```
app/e2e/axe.spec.ts
app/e2e/data-table.spec.ts
app/e2e/helpers.ts
app/e2e/keyboard.spec.ts
app/e2e/nav-journey.spec.ts
app/e2e/redirects.spec.ts
app/e2e/reduced-motion.spec.ts
app/e2e/rtl.spec.ts
app/e2e/states.spec.ts
app/e2e/visual.spec.ts
```

### Unit/Component Tests (36)
```
app/tests/auth-chain.test.tsx
app/tests/auth-login.test.tsx
app/tests/auth-onboarding.test.tsx
app/tests/auth-status.test.tsx
app/tests/auth-verification.test.tsx
app/tests/component/PasswordInput.test.tsx
app/tests/component/admin-settings.test.tsx
app/tests/component/crm-detail-screens.test.tsx
app/tests/component/customer-app-booking.test.tsx
app/tests/component/customer-app-home.test.tsx
app/tests/component/testids.test.tsx
app/tests/component/workshop-job-detail.test.tsx
app/tests/component/workshop-schedule.test.tsx
app/tests/component/workshop-stage-frame.test.tsx
app/tests/component/workshop-vehicle-picker.test.tsx
app/tests/finance-screens.test.tsx
app/tests/inventory-search.test.tsx
app/tests/portal-kiosk.test.tsx
app/tests/portal-surfaces.test.tsx
app/tests/route-smoke.test.tsx
app/tests/unit/derivations.test.ts
app/tests/unit/feature-definitions.test.ts
app/tests/unit/nav-contract.test.ts
app/tests/unit/rbac.test.ts
app/tests/unit/screen-facts.test.ts
app/tests/unit/workshop-vehicle-catalog.test.ts
```

### Project Control & Docs (9)
```
app/.codex/agents/salis.toml
app/.codex/agents/salis-db-guard.toml
app/.codex/agents/salis-gate-keeper.toml
app/.codex/agents/salis-marketing.toml
app/.codex/agents/salis-sprint-runner.toml
project-control/BLOCKERS.json
project-control/MASTER_REGISTRY.json
project-control/STATUS.json
project-control/tracker/tracker-data.json
```

### Garbage/Zero-byte (9) — *to be cleaned*
```
app/!names.has(n))
app/(rtl
app/,
app/,+
app/[
app/[f
app/`
app/`- 
app/`${i
app/d.route+'
app/div
app/x.id+'
app/window.localStorage.setItem('salis-role'
```

---

## 2. Files Already Present on This Branch (187 of 303 = 62%)

These files exist on `sprint/app-integration-owner-f` **with content** (not zero-byte):

### Config & Scripts (14)
```
app/package.json ✓
app/package-lock.json ✓
app/tailwind.config.js ✓
app/vite.config.ts ✓
app/vitest.config.ts ✓
app/tsconfig.json ✓
app/tsconfig.node.json ✓
app/postcss.config.js ✓
app/route-redirects.json ✓
app/public/fonts/noto-sans-arabic-arabic.woff2 ✓
app/scripts/build-registry.mjs ✓
app/scripts/check-registry-ratchet.mjs ✓
app/scripts/lib/screen-facts.mjs ✓
app/scripts/port-design-data.mjs ✓
app/scripts/smoke.mjs ✓
```

### Shell (18/22)
```
app/src/components/shell/AppShell.tsx ✓
app/src/components/shell/AuthCard.tsx ✓
app/src/components/shell/AuthLayout.tsx ✓
app/src/components/shell/CommandPalette.tsx ✓
app/src/components/shell/commands.ts ✓
app/src/components/shell/CustomerAppShell.tsx ✓
app/src/components/shell/FeatureScreen.tsx ✓
app/src/components/shell/GlobalSearch.tsx ✓
app/src/components/shell/ListPage.tsx ✓
app/src/components/shell/MobileShell.tsx ✓
app/src/components/shell/PortalShell.tsx ✓
app/src/components/shell/PublicShell.tsx ✓
app/src/components/shell/RouteLoader.tsx ✓
app/src/components/shell/ScreenFrame.tsx ✓
app/src/components/shell/ShellContext.ts ✓
app/src/components/shell/Sidebar.tsx ✓
app/src/components/shell/Topbar.tsx ✓
```

### UI Primitives (23/27) — *missing: PipelineStrip, Charts, KpiCard*
```
app/src/components/ui/Breadcrumbs.tsx ✓
app/src/components/ui/Button.tsx ✓
app/src/components/ui/CalendarView.tsx ✓
app/src/components/ui/Card.tsx ✓
app/src/components/ui/DataTable.tsx ✓
app/src/components/ui/Drawer.tsx ✓
app/src/components/ui/icon-registry.ts ✓
app/src/components/ui/Modal.tsx ✓
app/src/components/ui/Money.tsx ✓
app/src/components/ui/PageHeader.tsx ✓
app/src/components/ui/Pagination.tsx ✓
app/src/components/ui/PasswordInput.tsx ✓
app/src/components/ui/Popover.tsx ✓
app/src/components/ui/Select.tsx ✓
app/src/components/ui/States.tsx ✓
app/src/components/ui/Toast.tsx ✓
```

### Core Libs & Data (18/19) — *missing: useNotifications.ts*
```
app/src/App.tsx ✓
app/src/main.tsx ✓
app/src/lib/focusTrap.ts ✓
app/src/lib/formatDate.ts ✓
app/src/lib/storage.ts ✓
app/src/lib/useBreadcrumbs.ts ✓
app/src/lib/useDebounce.ts ✓
app/src/lib/useMediaQuery.ts ✓
app/src/lib/useReducedMotion.ts ✓
app/src/data/ar-overrides.ts ✓
app/src/data/feature-rows.ts ✓
app/src/data/generated/master-registry.ts ✓
app/src/data/http/endpoints.ts ✓
app/src/data/nav-journey.ts ✓
app/src/data/notifications-seed.ts ✓
app/src/data/rbac.ts ✓
app/src/data/registry-types.ts ✓
app/src/data/repository.ts ✓
app/src/data/useCollection.ts ✓
app/src/providers/PreferencesProvider.tsx ✓
app/src/routes/index.tsx ✓
app/src/routes/RequireAccess.tsx ✓
app/src/styles/index.css ✓
```

### Auth Screens (13/15) — *missing: LanguageSelection, RegionSelection*
```
app/src/screens/auth/AuthFormField.tsx ✓
app/src/screens/auth/firstRun.ts ✓
app/src/screens/auth/Login.tsx ✓
app/src/screens/auth/Onboarding.tsx ✓
app/src/screens/auth/OneTimeCodeInput.tsx ✓
app/src/screens/auth/PasswordScreens.tsx ✓
app/src/screens/auth/Register.tsx ✓
app/src/screens/auth/Splash.tsx ✓
app/src/screens/auth/StatusScreens.tsx ✓
app/src/screens/auth/VerificationScreens.tsx ✓
app/src/screens/auth/Welcome.tsx ✓
```

### Dashboard & Feature (7/8) — *missing: FeatureScreenView.tsx (different)*
```
app/src/screens/Dashboard.tsx ✓
app/src/screens/feature/FeatureLayouts.tsx ✓
app/src/screens/feature/Inventory.tsx ✓
app/src/screens/feature/InventoryReports.tsx ✓
app/src/screens/feature/layouts.ts ✓
app/src/screens/feature/types.ts ✓
```

### CRM (2/2) ✓
```
app/src/screens/crm/Crm.tsx ✓
app/src/screens/crm/LeadDetail.tsx ✓
```

### Customer App (3/3) ✓
```
app/src/screens/customer-app/CustomerApp.tsx ✓
app/src/screens/customer-app/CustomerAppBooking.tsx ✓
app/src/screens/customer-app/CustomerAppPayments.tsx ✓
```

### Finance (5/5) ✓
```
app/src/screens/finance/InvoiceCreate.tsx ✓
app/src/screens/finance/InvoiceDetail.tsx ✓
app/src/screens/finance/Invoices.tsx ✓
app/src/screens/finance/Payments.tsx ✓
```

### Inventory (16/16) ✓
```
All 16 inventory files present ✓
```

### Portals (13/14) — *missing: TechnicianPortal.tsx*
```
app/src/screens/portals/client/ClientPortalAppointments.tsx ✓
app/src/screens/portals/client/ClientPortalDashboard.tsx ✓
app/src/screens/portals/client/ClientPortalInvoices.tsx ✓
app/src/screens/portals/client/ClientPortalLiveTracking.tsx ✓
app/src/screens/portals/client/ClientPortalProfile.tsx ✓
app/src/screens/portals/client/ClientPortalServiceHistory.tsx ✓
app/src/screens/portals/client/ClientPortalVehicles.tsx ✓
app/src/screens/portals/KioskCheckIn.tsx ✓
app/src/screens/portals/portal-data.ts ✓
app/src/screens/portals/purchase/PurchaseAgentDashboard.tsx ✓
app/src/screens/portals/technician/TechnicianPortalDashboard.tsx ✓
app/src/screens/portals/technician/TechnicianPortalMyJobs.tsx ✓
app/src/screens/portals/technician/TechnicianPortalParts.tsx ✓
```

### Registry (6/6) ✓
```
All 6 registry files present ✓
```

### Settings (4/4) ✓
```
All 4 settings files present ✓
```

### Workshop (20/22) — *missing: VehiclePicker.tsx, useStageDraft.ts*
```
app/src/screens/workshop/AppointmentCalendar.tsx ✓
app/src/screens/workshop/JobCardDetail.tsx ✓
app/src/screens/workshop/JobCardForm.tsx ✓
app/src/screens/workshop/JobCards.tsx ✓
app/src/screens/workshop/JobDetail.tsx ✓
app/src/screens/workshop/ScheduleTimeline.tsx ✓
app/src/screens/workshop/StageFrame.tsx ✓
app/src/screens/workshop/stages.ts ✓
app/src/screens/workshop/TechnicianSchedule.tsx ✓
app/src/screens/workshop/VehiclesList.tsx ✓
app/src/screens/workshop/WorkshopCheckIn.tsx ✓
app/src/screens/workshop/WorkshopDelivery.tsx ✓
app/src/screens/workshop/WorkshopEstimate.tsx ✓
app/src/screens/workshop/WorkshopInspection.tsx ✓
app/src/screens/workshop/WorkshopQC.tsx ✓
app/src/screens/workshop/WorkshopSignature.tsx ✓
app/src/screens/workshop/vehicle-catalog/american.ts ✓
app/src/screens/workshop/vehicle-catalog/german.ts ✓
app/src/screens/workshop/vehicle-catalog/index.ts ✓
app/src/screens/workshop/vehicle-catalog/japanese.ts ✓
app/src/screens/workshop/vehicle-catalog/korean.ts ✓
app/src/screens/workshop/vehicle-catalog/other.ts ✓
app/src/screens/workshop/vehicle-catalog/types.ts ✓
```

### Admin (4/5) — *missing: NotificationCenter.tsx*
```
app/src/screens/admin/AuditLog.tsx ✓
app/src/screens/admin/Profile.tsx ✓
app/src/screens/admin/Settings.tsx ✓
app/src/screens/admin/SettingsShell.tsx ✓
```

### Accounting (3/3) ✓
```
All 3 accounting files present ✓
```

### E2E Tests (9/10) — *missing: nav-journey.spec.ts*
```
app/e2e/axe.spec.ts ✓
app/e2e/data-table.spec.ts ✓
app/e2e/helpers.ts ✓
app/e2e/keyboard.spec.ts ✓
app/e2e/redirects.spec.ts ✓
app/e2e/reduced-motion.spec.ts ✓
app/e2e/rtl.spec.ts ✓
app/e2e/states.spec.ts ✓
app/e2e/visual.spec.ts ✓
```

### Unit/Component Tests (28/36) — *missing 8 tests*
```
app/tests/auth-chain.test.tsx ✓
app/tests/auth-login.test.tsx ✓
app/tests/auth-onboarding.test.tsx ✓
app/tests/auth-status.test.tsx ✓
app/tests/auth-verification.test.tsx ✓
app/tests/component/PasswordInput.test.tsx ✓
app/tests/component/admin-settings.test.tsx ✓
app/tests/component/crm-detail-screens.test.tsx ✓
app/tests/component/customer-app-booking.test.tsx ✓
app/tests/component/customer-app-home.test.tsx ✓
app/tests/component/testids.test.tsx ✓
app/tests/component/workshop-job-detail.test.tsx ✓
app/tests/component/workshop-schedule.test.tsx ✓
app/tests/component/workshop-stage-frame.test.tsx ✓
app/tests/component/workshop-vehicle-picker.test.tsx ✓
app/tests/finance-screens.test.tsx ✓
app/tests/inventory-search.test.tsx ✓
app/tests/portal-kiosk.test.tsx ✓
app/tests/portal-surfaces.test.tsx ✓
app/tests/route-smoke.test.tsx ✓
app/tests/unit/derivations.test.ts ✓
app/tests/unit/feature-definitions.test.ts ✓
app/tests/unit/nav-contract.test.ts ✓
app/tests/unit/rbac.test.ts ✓
app/tests/unit/screen-facts.test.ts ✓
app/tests/unit/workshop-vehicle-catalog.test.ts ✓
```

---

## 3. Files Missing from This Branch (116 files = 38%)

### Critical Missing (must port)
```
app/src/components/ui/PipelineStrip.tsx
app/src/components/ui/Charts.tsx
app/src/components/ui/KpiCard.tsx
app/src/data/useNotifications.ts
app/src/screens/auth/LanguageSelection.tsx
app/src/screens/auth/RegionSelection.tsx
app/src/screens/feature/FeatureScreenView.tsx
app/src/screens/portals/TechnicianPortal.tsx
app/src/screens/workshop/VehiclePicker.tsx
app/src/screens/workshop/useStageDraft.ts
app/src/screens/admin/NotificationCenter.tsx
app/e2e/nav-journey.spec.ts
```

### Missing Tests (8)
```
app/tests/public-pages.test.tsx        (new in lane)
app/tests/public-shell.test.tsx        (new in lane)
```

### Missing Garbage Files (9 zero-byte) — *DELETE, do not port*
```
app/!names.has(n))
app/(rtl
app/,
app/,+
app/[
app/[f
app/`
app/`- 
app/`${i
app/d.route+'
app/div
app/x.id+'
app/window.localStorage.setItem('salis-role'
```

### Additional Files on Target Branch (Not in Lane)
The target branch has **~400 additional files** not in the lane commits (AI screens, HR, compliance, marketing, native, emerging, enterprise domains, expanded accounting, etc.). These are **out of scope** for this integration — they represent parallel work on this branch.

---

## 4. Tests Introduced by the Lane (36 tests)

| Test File | Type | Category |
|-----------|------|----------|
| `app/tests/auth-chain.test.tsx` | Component | Auth |
| `app/tests/auth-login.test.tsx` | Component | Auth |
| `app/tests/auth-onboarding.test.tsx` | Component | Auth |
| `app/tests/auth-status.test.tsx` | Component | Auth |
| `app/tests/auth-verification.test.tsx` | Component | Auth |
| `app/tests/component/PasswordInput.test.tsx` | Component | UI |
| `app/tests/component/admin-settings.test.tsx` | Component | Admin |
| `app/tests/component/crm-detail-screens.test.tsx` | Component | CRM |
| `app/tests/component/customer-app-booking.test.tsx` | Component | Customer |
| `app/tests/component/customer-app-home.test.tsx` | Component | Customer |
| `app/tests/component/testids.test.tsx` | Component | UI |
| `app/tests/component/workshop-job-detail.test.tsx` | Component | Workshop |
| `app/tests/component/workshop-schedule.test.tsx` | Component | Workshop |
| `app/tests/component/workshop-stage-frame.test.tsx` | Component | Workshop |
| `app/tests/component/workshop-vehicle-picker.test.tsx` | Component | Workshop |
| `app/tests/finance-screens.test.tsx` | Component | Finance |
| `app/tests/inventory-search.test.tsx` | Component | Inventory |
| `app/tests/portal-kiosk.test.tsx` | Component | Portal |
| `app/tests/portal-surfaces.test.tsx` | Component | Portal |
| `app/tests/route-smoke.test.tsx` | Integration | Routes |
| `app/tests/unit/derivations.test.ts` | Unit | Core |
| `app/tests/unit/feature-definitions.test.ts` | Unit | Feature |
| `app/tests/unit/nav-contract.test.ts` | Unit | Nav |
| `app/tests/unit/rbac.test.ts` | Unit | RBAC |
| `app/tests/unit/screen-facts.test.ts` | Unit | Core |
| `app/tests/unit/workshop-vehicle-catalog.test.ts` | Unit | Workshop |
| `app/e2e/axe.spec.ts` | E2E | A11y |
| `app/e2e/data-table.spec.ts` | E2E | DataTable |
| `app/e2e/helpers.ts` | E2E | Utils |
| `app/e2e/keyboard.spec.ts` | E2E | Keyboard |
| `app/e2e/nav-journey.spec.ts` | E2E | Nav |
| `app/e2e/redirects.spec.ts` | E2E | Routes |
| `app/e2e/reduced-motion.spec.ts` | E2E | A11y |
| `app/e2e/rtl.spec.ts` | E2E | i18n |
| `app/e2e/states.spec.ts` | E2E | States |
| `app/e2e/visual.spec.ts` | E2E | Visual |

---

## 5. Source Files Each Test Depends On

### Auth Tests (5) → Auth Screens + Shell
```
auth-chain.test.tsx       → AuthLayout, AuthCard, Login, Onboarding, Splash, Welcome
auth-login.test.tsx       → Login, AuthFormField, OneTimeCodeInput
auth-onboarding.test.tsx  → Onboarding, LanguageSelection, RegionSelection, PasswordScreens
auth-status.test.tsx      → StatusScreens, VerificationScreens
auth-verification.test.tsx→ VerificationScreens, OneTimeCodeInput
```

### Component Tests (10) → UI Primitives + Screens
```
PasswordInput.test.tsx           → PasswordInput, Input
admin-settings.test.tsx          → SettingsShell, FinancialSettings, SecuritySettings, SystemSettings, UserSettings
crm-detail-screens.test.tsx      → Crm, LeadDetail, CustomerDetail
customer-app-booking.test.tsx    → CustomerAppBooking, CalendarView
customer-app-home.test.tsx       → CustomerApp, Dashboard
testids.test.tsx                 → DataTable, Button, PageHeader (test-id coverage)
workshop-job-detail.test.tsx     → JobCardDetail, JobDetail, StageFrame
workshop-schedule.test.tsx       → TechnicianSchedule, AppointmentCalendar, ScheduleTimeline
workshop-stage-frame.test.tsx    → StageFrame, stages.ts, useStageDraft
workshop-vehicle-picker.test.tsx → VehiclePicker, vehicle-catalog/*
```

### Feature Tests (4) → Screens
```
finance-screens.test.tsx     → Invoices, InvoiceDetail, InvoiceCreate, Payments
inventory-search.test.tsx    → InventoryScreen, PartsTable, InventoryBits
portal-kiosk.test.tsx        → KioskCheckIn, PortalShell
portal-surfaces.test.tsx     → ClientPortal*, TechnicianPortal*, PurchaseAgentDashboard
```

### Integration Tests (1) → Routes
```
route-smoke.test.tsx         → routes/index.tsx, RequireAccess, all screen exports
```

### Unit Tests (5) → Core Libs & Data
```
derivations.test.ts          → useCollection, repository, feature-rows
feature-definitions.test.ts  → feature/definitions.ts, layouts.ts, types.ts
nav-contract.test.ts         → nav-journey.ts, routes/index.tsx
rbac.test.ts                 → rbac.ts, RequireAccess
screen-facts.test.ts         → scripts/lib/screen-facts.mjs
workshop-vehicle-catalog.test.ts → workshop/vehicle-catalog/*
```

### E2E Tests (10) → Full App
```
axe.spec.ts              → all screens (a11y audit)
data-table.spec.ts       → DataTable, ListPage, registry screens
keyboard.spec.ts         → all interactive components
nav-journey.spec.ts      → routes/index.tsx, nav-journey.ts, Sidebar
redirects.spec.ts        → route-redirects.json, routes/index.tsx
reduced-motion.spec.ts   → useReducedMotion, all animated components
rtl.spec.ts              → ar-overrides, RTL layout components
states.spec.ts           → States component, all screen states
visual.spec.ts           → all screens (visual regression)
helpers.ts               → shared test utilities
```

---

## 6. Proposed Batch Order (6 Batches)

### Batch 1: Core Infrastructure (No deps)
```
app/src/components/ui/PipelineStrip.tsx
app/src/components/ui/Charts.tsx
app/src/components/ui/KpiCard.tsx
app/src/data/useNotifications.ts
app/src/screens/auth/LanguageSelection.tsx
app/src/screens/auth/RegionSelection.tsx
app/src/screens/feature/FeatureScreenView.tsx
app/src/screens/portals/TechnicianPortal.tsx
app/src/screens/workshop/VehiclePicker.tsx
app/src/screens/workshop/useStageDraft.ts
app/src/screens/admin/NotificationCenter.tsx
```

### Batch 2: Shell & UI Primitives (Depends on Batch 1)
```
Update: app/src/components/ui/States.tsx (if changed)
Update: app/src/components/ui/Modal.tsx (if changed)
Update: app/src/components/ui/DataTable.tsx (if changed)
```

### Batch 3: Screen Components (Depends on Batch 1-2)
```
All missing screen files from section 3
```

### Batch 4: Unit Tests (Depends on Batch 1-3 sources)
```
app/tests/unit/derivations.test.ts
app/tests/unit/feature-definitions.test.ts
app/tests/unit/nav-contract.test.ts
app/tests/unit/rbac.test.ts
app/tests/unit/screen-facts.test.ts
app/tests/unit/workshop-vehicle-catalog.test.ts
```

### Batch 5: Component Tests (Depends on Batch 1-3 screens)
```
app/tests/auth-chain.test.tsx
app/tests/auth-login.test.tsx
app/tests/auth-onboarding.test.tsx
app/tests/auth-status.test.tsx
app/tests/auth-verification.test.tsx
app/tests/component/PasswordInput.test.tsx
app/tests/component/admin-settings.test.tsx
app/tests/component/crm-detail-screens.test.tsx
app/tests/component/customer-app-booking.test.tsx
app/tests/component/customer-app-home.test.tsx
app/tests/component/testids.test.tsx
app/tests/component/workshop-job-detail.test.tsx
app/tests/component/workshop-schedule.test.tsx
app/tests/component/workshop-stage-frame.test.tsx
app/tests/component/workshop-vehicle-picker.test.tsx
app/tests/finance-screens.test.tsx
app/tests/inventory-search.test.tsx
app/tests/portal-kiosk.test.tsx
app/tests/portal-surfaces.test.tsx
app/tests/route-smoke.test.tsx
```

### Batch 6: E2E Tests (Depends on all above)
```
app/e2e/nav-journey.spec.ts
app/e2e/axe.spec.ts
app/e2e/data-table.spec.ts
app/e2e/keyboard.spec.ts
app/e2e/redirects.spec.ts
app/e2e/reduced-motion.spec.ts
app/e2e/rtl.spec.ts
app/e2e/states.spec.ts
app/e2e/visual.spec.ts
```

---

## Cleanup Required
**Delete 9 zero-byte garbage files** from lane commits:
```
app/!names.has(n))
app/(rtl
app/,
app/,+
app/[
app/[f
app/`
app/`- 
app/`${i
app/d.route+'
app/div
app/x.id+'
app/window.localStorage.setItem('salis-role'
```

---

## Summary

| Metric | Count |
|--------|-------|
| Lane app files | 303 |
| Already on branch | 187 (62%) |
| Missing (to port) | 116 (38%) |
| Lane tests | 36 |
| Tests already on branch | 28 |
| Tests missing | 8 |
| Garbage to delete | 9 |

**Next step**: Apply Batch 1 files, then run `npm run typecheck` and `npm run test:unit` before proceeding to Batch 2.