# SALIS AUTO — Repository Divergence Report

| Field | Value |
|---|---|
| Generated | 2026-09-16 by `app/scripts/compare-repos.mjs` |
| Type | Generated — do not hand-edit |
| Compared | `SalisAuto-Unified` (main) vs `SlClNe` (claude/obsidian-integration-*) |
| Subtrees | `server/src`, `server/drizzle`, `app/src`, `packages` |

> These are two **separate GitHub repositories** that share an ancestor and have
> since forked. Neither supersedes the other: each is ahead of the other on
> different files. "One fact, one source of truth" cannot be restored by picking
> a repo — it has to be settled per file. This is that worksheet.

**Method.** Per-file figures are a line-multiset delta (how many distinct lines
each side has that the other lacks), not a positional diff. It ranks how far
apart two copies are and which way. Run a real `git diff` on a file before
merging it.

## Summary

| Metric | Count |
|---|---|
| Files compared | 668 |
| Identical | 473 |
| **Diverged (same path, different content)** | **134** |
| Only in SalisAuto-Unified | 59 |
| Only in SlClNe | 2 |

Needing a decision, by risk tier:

| Tier | Files | Why it matters |
|---|---|---|
| CRITICAL | 11 | schema, isolation, authz, contract — a wrong merge is silent data or security damage |
| HIGH | 10 | API surface, routing, side effects |
| MEDIUM | 161 | UI screens and shared components |
| LOW | 13 | supporting files |

Work top-down. Nothing below CRITICAL should be merged until CRITICAL is settled,
because the lower tiers are written against whatever the top tier decides.

## CRITICAL — 11 file(s)

| File | Status | Unified | SlClNe | Direction | Last touched (U) | Last touched (S) |
|---|---|---|---|---|---|---|
| `server/src/db/schema.ts` | DIVERGED | 1444L / +64 | 1391L / +11 | Unified ahead | 2026-09-02 | 2026-08-29 |
| `server/src/db/seed.ts` | DIVERGED | 68L / +14 | 68L / +14 | both changed | 2026-08-29 | 2026-09-12 |
| `server/src/security/approvals.ts` | DIVERGED | 99L / +9 | 102L / +12 | both changed | 2026-08-29 | 2026-09-12 |
| `server/drizzle/meta/_journal.json` | DIVERGED | 104L / +7 | 98L / +0 | Unified ahead | 2026-09-02 | 2026-09-02 |
| `app/src/data/rbac.ts` | DIVERGED | 221L / +4 | 218L / +1 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `server/drizzle/0000_lonely_black_widow.sql` | ONLY_IN_SLCLNE | — | present | — | 2026-09-02 | 2026-08-28 |
| `server/drizzle/0013_money_and_quantity_invariants.sql` | ONLY_IN_UNIFIED | present | — | — | 2026-09-02 | — |
| `server/drizzle/meta/0013_snapshot.json` | ONLY_IN_UNIFIED | present | — | — | 2026-09-02 | — |
| `server/src/auth/rbac-data.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-08-29 | 2026-09-12 |
| `server/src/auth/rbac.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-08-29 | 2026-09-12 |
| `server/src/db/seed-demo-users.ts` | ONLY_IN_SLCLNE | — | present | — | — | 2026-09-12 |

## HIGH — 10 file(s)

| File | Status | Unified | SlClNe | Direction | Last touched (U) | Last touched (S) |
|---|---|---|---|---|---|---|
| `app/src/routes/RequireAccess.tsx` | DIVERGED | 98L / +23 | 76L / +2 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/routes/index.tsx` | DIVERGED | 625L / +19 | 606L / +2 | Unified ahead | 2026-09-05 | 2026-08-30 |
| `app/src/providers/PreferencesProvider.tsx` | DIVERGED | 196L / +17 | 178L / +1 | Unified ahead | 2026-09-03 | 2026-08-31 |
| `app/src/lib/useMediaQuery.ts` | DIVERGED | 35L / +10 | 29L / +5 | both changed | 2026-09-03 | 2026-08-28 |
| `app/src/lib/storage.ts` | DIVERGED | 49L / +6 | 43L / +0 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/lib/focusTrap.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/lib/formatDate.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/lib/useBreadcrumbs.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/lib/useDebounce.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/lib/useReducedMotion.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |

## MEDIUM — 161 file(s)

| File | Status | Unified | SlClNe | Direction | Last touched (U) | Last touched (S) |
|---|---|---|---|---|---|---|
| `app/src/screens/feature/Inventory.tsx` | DIVERGED | 34L / +32 | 2243L / +2105 | SlClNe ahead | 2026-09-05 | 2026-08-29 |
| `app/src/screens/registry/Registries.tsx` | DIVERGED | 235L / +80 | 979L / +791 | SlClNe ahead | 2026-09-03 | 2026-08-30 |
| `app/src/screens/Dashboard.tsx` | DIVERGED | 662L / +386 | 674L / +400 | both changed | 2026-09-04 | 2026-09-04 |
| `app/src/screens/auth/Onboarding.tsx` | DIVERGED | 529L / +466 | 183L / +139 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/feature/InventoryReports.tsx` | DIVERGED | 271L / +34 | 717L / +442 | SlClNe ahead | 2026-09-05 | 2026-08-29 |
| `app/src/screens/accounting/Accounting.tsx` | DIVERGED | 512L / +173 | 627L / +279 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/finance/InvoiceCreate.tsx` | DIVERGED | 972L / +326 | 715L / +81 | Unified ahead | 2026-09-05 | 2026-08-30 |
| `app/src/components/ui/DataTable.tsx` | DIVERGED | 562L / +369 | 205L / +30 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/customer-app/CustomerAppBooking.tsx` | DIVERGED | 395L / +304 | 166L / +83 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/customer-app/CustomerApp.tsx` | DIVERGED | 797L / +325 | 499L / +41 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/admin/Profile.tsx` | DIVERGED | 238L / +178 | 227L / +171 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/finance/Invoices.tsx` | DIVERGED | 387L / +178 | 360L / +155 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/screens/workshop/JobCards.tsx` | DIVERGED | 338L / +197 | 266L / +133 | both changed | 2026-09-03 | 2026-09-03 |
| `app/src/screens/feature/FeatureScreenView.tsx` | DIVERGED | 336L / +255 | 141L / +71 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/JobCardDetail.tsx` | DIVERGED | 712L / +192 | 657L / +131 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/KioskCheckIn.tsx` | DIVERGED | 615L / +233 | 438L / +71 | Unified ahead | 2026-09-03 | 2026-08-31 |
| `app/src/screens/admin/AuditLog.tsx` | DIVERGED | 220L / +137 | 232L / +152 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/admin/NotificationCenter.tsx` | DIVERGED | 160L / +105 | 235L / +173 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/finance/Payments.tsx` | DIVERGED | 346L / +175 | 269L / +99 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/admin/Settings.tsx` | DIVERGED | 255L / +189 | 126L / +70 | Unified ahead | 2026-09-05 | 2026-08-29 |
| `app/src/components/ui/Toast.tsx` | DIVERGED | 301L / +222 | 99L / +32 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/GlobalSearch.tsx` | DIVERGED | 682L / +153 | 619L / +98 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/components/ui/PageHeader.tsx` | DIVERGED | 272L / +230 | 48L / +20 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/registry/Appointments.tsx` | DIVERGED | 292L / +176 | 178L / +70 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/Register.tsx` | DIVERGED | 193L / +93 | 252L / +151 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/Landing.tsx` | DIVERGED | 286L / +157 | 214L / +87 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/auth/Login.tsx` | DIVERGED | 376L / +132 | 331L / +93 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/customer-app/CustomerAppPayments.tsx` | DIVERGED | 198L / +144 | 135L / +79 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/registry/CustomerDetail.tsx` | DIVERGED | 449L / +148 | 359L / +63 | Unified ahead | 2026-09-03 | 2026-08-30 |
| `app/src/screens/public/Contact.tsx` | DIVERGED | 312L / +80 | 333L / +102 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/portals/client/ClientPortalLiveTracking.tsx` | DIVERGED | 120L / +89 | 121L / +85 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/finance/InvoiceDetail.tsx` | DIVERGED | 486L / +104 | 446L / +62 | both changed | 2026-09-03 | 2026-09-02 |
| `app/src/screens/portals/client/ClientPortalDashboard.tsx` | DIVERGED | 137L / +109 | 86L / +55 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/BookDemo.tsx` | DIVERGED | 143L / +100 | 98L / +61 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/sections/Hero.tsx` | DIVERGED | 203L / +148 | 65L / +13 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/workshop/TechnicianSchedule.tsx` | DIVERGED | 200L / +83 | 192L / +77 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/purchase/PurchaseAgentDashboard.tsx` | DIVERGED | 152L / +115 | 79L / +41 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/client/ClientPortalProfile.tsx` | DIVERGED | 124L / +81 | 114L / +71 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/RequestDemo.tsx` | DIVERGED | 135L / +93 | 94L / +58 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/crm/Crm.tsx` | DIVERGED | 1152L / +69 | 1163L / +79 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/TechnicianPortal.tsx` | DIVERGED | 350L / +118 | 254L / +27 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/Charts.tsx` | DIVERGED | 279L / +140 | 135L / +0 | Unified ahead | 2026-09-03 | 2026-08-30 |
| `app/src/screens/workshop/WorkshopCheckIn.tsx` | DIVERGED | 239L / +73 | 233L / +64 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/VerificationScreens.tsx` | DIVERGED | 461L / +106 | 378L / +26 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/crm/LeadDetail.tsx` | DIVERGED | 387L / +79 | 359L / +52 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/screens/settings/SystemSettings.tsx` | DIVERGED | 85L / +37 | 143L / +93 | SlClNe ahead | 2026-09-05 | 2026-08-29 |
| `app/src/screens/workshop/AppointmentCalendar.tsx` | DIVERGED | 107L / +33 | 174L / +96 | SlClNe ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/WorkshopDelivery.tsx` | DIVERGED | 173L / +82 | 136L / +40 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/JobDetail.tsx` | DIVERGED | 303L / +54 | 321L / +67 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/components/shell/Sidebar.tsx` | DIVERGED | 200L / +95 | 123L / +23 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/accounting/ReportSuite.tsx` | DIVERGED | 1367L / +101 | 1276L / +15 | Unified ahead | 2026-09-05 | 2026-09-01 |
| `app/src/screens/public/sections/Testimonials.tsx` | DIVERGED | 145L / +96 | 60L / +18 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/feature/types.ts` | DIVERGED | 162L / +109 | 43L / +3 | Unified ahead | 2026-09-05 | 2026-08-28 |
| `app/src/screens/accounting/Reports.tsx` | DIVERGED | 614L / +67 | 587L / +44 | both changed | 2026-09-05 | 2026-08-30 |
| `app/src/screens/portals/technician/TechnicianPortalParts.tsx` | DIVERGED | 100L / +65 | 81L / +44 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/WorkshopInspection.tsx` | DIVERGED | 196L / +45 | 211L / +55 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/PortalShell.tsx` | DIVERGED | 337L / +73 | 288L / +26 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/technician/TechnicianPortalDashboard.tsx` | DIVERGED | 87L / +54 | 83L / +45 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/WorkshopSignature.tsx` | DIVERGED | 209L / +68 | 174L / +31 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/portals/technician/TechnicianPortalMyJobs.tsx` | DIVERGED | 72L / +50 | 75L / +48 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/PublicShell.tsx` | DIVERGED | 221L / +74 | 164L / +20 | Unified ahead | 2026-09-04 | 2026-08-31 |
| `app/src/components/ui/Button.tsx` | DIVERGED | 136L / +83 | 60L / +11 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/KpiCard.tsx` | DIVERGED | 116L / +84 | 34L / +3 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/CustomerAppShell.tsx` | DIVERGED | 222L / +67 | 168L / +18 | Unified ahead | 2026-09-03 | 2026-08-31 |
| `app/src/screens/portals/client/ClientPortalServiceHistory.tsx` | DIVERGED | 62L / +40 | 67L / +41 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/sections/HowItWorks.tsx` | DIVERGED | 73L / +29 | 90L / +45 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/workshop/WorkshopEstimate.tsx` | DIVERGED | 177L / +30 | 196L / +43 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/AuthLayout.tsx` | DIVERGED | 148L / +67 | 82L / +4 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/States.tsx` | DIVERGED | 312L / +67 | 246L / +3 | Unified ahead | 2026-09-05 | 2026-08-31 |
| `app/src/components/shell/AppShell.tsx` | DIVERGED | 131L / +15 | 168L / +53 | SlClNe ahead | 2026-09-03 | 2026-09-03 |
| `app/src/screens/settings/SecuritySettings.tsx` | DIVERGED | 70L / +31 | 76L / +35 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/workshop/stages.ts` | DIVERGED | 151L / +64 | 81L / +0 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/Pagination.tsx` | DIVERGED | 165L / +55 | 117L / +7 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/FeatureScreen.tsx` | DIVERGED | 172L / +7 | 220L / +54 | SlClNe ahead | 2026-09-05 | 2026-08-29 |
| `app/src/components/shell/ListPage.tsx` | DIVERGED | 40L / +21 | 57L / +37 | both changed | 2026-09-03 | 2026-08-28 |
| `app/src/screens/auth/StatusScreens.tsx` | DIVERGED | 331L / +44 | 301L / +14 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/Welcome.tsx` | DIVERGED | 66L / +34 | 51L / +21 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/settings/FinancialSettings.tsx` | DIVERGED | 59L / +30 | 56L / +25 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/screens/workshop/WorkshopQC.tsx` | DIVERGED | 380L / +28 | 385L / +27 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/Topbar.tsx` | DIVERGED | 112L / +37 | 89L / +15 | Unified ahead | 2026-09-03 | 2026-08-30 |
| `app/src/screens/settings/UserSettings.tsx` | DIVERGED | 49L / +23 | 57L / +29 | both changed | 2026-09-05 | 2026-08-29 |
| `app/src/components/ui/Popover.tsx` | DIVERGED | 118L / +44 | 79L / +5 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/MobileShell.tsx` | DIVERGED | 170L / +18 | 180L / +28 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/screens/public/sections/LegalDocument.tsx` | DIVERGED | 109L / +40 | 72L / +5 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/components/shell/RouteLoader.tsx` | DIVERGED | 53L / +23 | 45L / +15 | both changed | 2026-09-03 | 2026-08-30 |
| `app/src/components/ui/icon-registry.ts` | DIVERGED | 657L / +34 | 627L / +4 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/RegionSelection.tsx` | DIVERGED | 80L / +19 | 82L / +19 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/Modal.tsx` | DIVERGED | 435L / +4 | 461L / +28 | SlClNe ahead | 2026-09-05 | 2026-08-29 |
| `app/src/screens/public/sections/FaqList.tsx` | DIVERGED | 34L / +15 | 36L / +17 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/components/ui/Drawer.tsx` | DIVERGED | 100L / +3 | 125L / +28 | SlClNe ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/Workshop.tsx` | DIVERGED | 96L / +26 | 75L / +5 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/auth/LanguageSelection.tsx` | DIVERGED | 144L / +12 | 149L / +16 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/Splash.tsx` | DIVERGED | 78L / +22 | 60L / +5 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/shell/AuthCard.tsx` | DIVERGED | 98L / +21 | 79L / +2 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/Fleet.tsx` | DIVERGED | 90L / +23 | 67L / +0 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/sections/StatBand.tsx` | DIVERGED | 38L / +13 | 35L / +10 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/SpareParts.tsx` | DIVERGED | 90L / +23 | 67L / +0 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/sections/Footer.tsx` | DIVERGED | 95L / +12 | 88L / +5 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/sections/ValueProposition.tsx` | DIVERGED | 46L / +10 | 42L / +6 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/portals/client/ClientPortalVehicles.tsx` | DIVERGED | 89L / +10 | 84L / +5 | both changed | 2026-09-03 | 2026-09-01 |
| `app/src/screens/portals/portal-data.ts` | DIVERGED | 84L / +15 | 68L / +0 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/Select.tsx` | DIVERGED | 29L / +10 | 23L / +4 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/auth/PasswordScreens.tsx` | DIVERGED | 243L / +4 | 245L / +6 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/components/ui/Card.tsx` | DIVERGED | 55L / +8 | 47L / +1 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/workshop/JobCardForm.tsx` | DIVERGED | 258L / +9 | 249L / +0 | Unified ahead | 2026-09-05 | 2026-08-30 |
| `app/src/screens/portals/client/ClientPortalAppointments.tsx` | DIVERGED | 141L / +5 | 138L / +2 | Unified ahead | 2026-09-03 | 2026-09-01 |
| `app/src/screens/portals/client/ClientPortalInvoices.tsx` | DIVERGED | 145L / +5 | 141L / +1 | Unified ahead | 2026-09-03 | 2026-09-01 |
| `app/src/components/ui/CalendarView.tsx` | DIVERGED | 166L / +4 | 163L / +1 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/Insurance.tsx` | DIVERGED | 104L / +4 | 101L / +1 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/sections/IconCardGrid.tsx` | DIVERGED | 126L / +4 | 123L / +1 | Unified ahead | 2026-09-04 | 2026-08-29 |
| `app/src/screens/workshop/VehiclesList.tsx` | DIVERGED | 122L / +3 | 120L / +1 | Unified ahead | 2026-09-03 | 2026-09-01 |
| `app/src/components/ui/Money.tsx` | DIVERGED | 82L / +1 | 82L / +1 | both changed | 2026-09-03 | 2026-08-29 |
| `app/src/screens/public/CookiePolicy.tsx` | DIVERGED | 71L / +1 | 71L / +1 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/PrivacyPolicy.tsx` | DIVERGED | 87L / +1 | 87L / +1 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/screens/public/Terms.tsx` | DIVERGED | 93L / +1 | 93L / +1 | both changed | 2026-09-04 | 2026-08-29 |
| `app/src/components/shell/CommandPalette.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/shell/commands.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/shell/featureScreen.types.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/components/shell/ScreenFrame.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/shell/ShellContext.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/ui/Breadcrumbs.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/ui/PasswordInput.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/components/ui/PipelineStrip.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/admin/SettingsShell.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/auth/AuthFormField.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/auth/firstRun.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/auth/OneTimeCodeInput.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/feature/FeatureLayouts.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/feature/layouts.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/inventory/AddPartModal.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/InventoryBits.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/InventoryReportPanels.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/InventoryReportTable.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/InventoryScreen.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/ledger.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/movementApi.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/MovementDrawer.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/MovementHistory.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/movementKinds.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/MovementModal.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/partFields.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/PartsTable.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/PricingTab.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/RecordMovementModal.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/inventory/ReservationModal.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/public/sections/LeadField.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-04 | — |
| `app/src/screens/public/sections/LeadOutcome.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-04 | — |
| `app/src/screens/registry/Customers.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/registry/registryShared.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/registry/Vehicles.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/workshop/ScheduleTimeline.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/workshop/StageFrame.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/workshop/useStageDraft.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/screens/workshop/vehicle-catalog/american.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/german.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/index.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/japanese.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/korean.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/other.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/vehicle-catalog/types.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |
| `app/src/screens/workshop/VehiclePicker.tsx` | ONLY_IN_UNIFIED | present | — | — | 2026-09-05 | — |

## LOW — 13 file(s)

| File | Status | Unified | SlClNe | Direction | Last touched (U) | Last touched (S) |
|---|---|---|---|---|---|---|
| `app/src/data/generated/master-registry.ts` | DIVERGED | 10181L / +941 | 9637L / +397 | Unified ahead | 2026-09-05 | 2026-09-03 |
| `app/src/data/ar-overrides.ts` | DIVERGED | 4150L / +578 | 3571L / +0 | Unified ahead | 2026-09-05 | 2026-09-03 |
| `app/src/styles/index.css` | DIVERGED | 231L / +50 | 182L / +2 | Unified ahead | 2026-09-03 | 2026-08-30 |
| `app/src/data/useCollection.ts` | DIVERGED | 414L / +40 | 371L / +0 | Unified ahead | 2026-09-03 | 2026-09-02 |
| `app/src/data/repository.ts` | DIVERGED | 1676L / +27 | 1649L / +2 | Unified ahead | 2026-09-03 | 2026-08-30 |
| `app/src/data/registry-types.ts` | DIVERGED | 81L / +8 | 74L / +1 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/main.tsx` | DIVERGED | 53L / +9 | 44L / +0 | Unified ahead | 2026-09-03 | 2026-08-31 |
| `app/src/App.tsx` | DIVERGED | 38L / +4 | 35L / +1 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/data/http/endpoints.ts` | DIVERGED | 98L / +3 | 94L / +0 | Unified ahead | 2026-09-03 | 2026-08-29 |
| `app/src/data/feature-rows.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/data/nav-journey.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/data/notifications-seed.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |
| `app/src/data/useNotifications.ts` | ONLY_IN_UNIFIED | present | — | — | 2026-09-03 | — |

## How to work this list

For each CRITICAL row, in order:

1. `git -C <repo> log --oneline -- <path>` on both sides to see intent.
2. `diff` the two files directly — this report ranks, it does not merge.
3. Decide: take Unified, take SlClNe, or hand-merge.
4. Record the decision. A merged file with no recorded reason becomes the next fork.

Until the CRITICAL tier is settled, generated documentation describing the data
model, permissions or API is accurate for **one** repo at most, and should say which.
