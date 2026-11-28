# Feature-map screen reconciliation — retrieval record

_Generated 2026-08-31. This file records the disposition of the 63 "orphan" screen
files flagged by BLK-010 (screen files unreachable from any route), so any removed
file can be retrieved from git when needed._

## How to restore a deleted file

Every deleted file below still lives in git history. To restore one:

```bash
# view it
git show 2e33f7d^:<path>
# restore it to the working tree
git show 2e33f7d^:<path> > <path>
```

Deletion commit: `2e33f7d` — "refactor(screens): delete the shadow copy of the app (BLK-010)".
Wiring commit:   `5f4a12b` — "feat(feature-map): wire 4 orphan screens into routes/registry".

---

## 1. Wired — graduated to real, reachable screens (4)

These were the sole implementation of an unclaimed spec-screen; they now render
their real component instead of the generic `FeatureScreenView` kit.

| File | Route | Capability |
|------|-------|-----------|
| `app/src/screens/ai/VoiceCommands.tsx` | `/voice-commands` | Voice-Commands |
| `app/src/screens/ai/VoiceCommandInterface.tsx` | `/voice-command-interface` | Voice-Command-Interface |
| `app/src/screens/fleet/LoanerVehicles.tsx` | `/loaner-vehicles` | Loaner-Vehicles |
| `app/src/screens/fleet/TowingServices.tsx` | `/towing-services` | Towing-Services |

## 2. Deleted — superseded shadow copies (57)

Stale pre-split originals; a canonical per-screen implementation already exists in
the domain barrels. Removed in `2e33f7d`. Restore any with the command above.

- `app/src/routes/SpecScreenResolver.tsx`
- `app/src/screens/accounting/BankReconciliation.tsx`
- `app/src/screens/accounting/CustomReports.tsx`
- `app/src/screens/accounting/InsuranceReports.tsx`
- `app/src/screens/accounting/InventoryReports.tsx`
- `app/src/screens/accounting/InvoicePreview.tsx`
- `app/src/screens/accounting/LoanReports.tsx`
- `app/src/screens/accounting/ReportsAnalytics.tsx`
- `app/src/screens/accounting/ReportsHub.tsx`
- `app/src/screens/accounting/SalesReports.tsx`
- `app/src/screens/accounting/TaxManagement.tsx`
- `app/src/screens/admin/ComplianceScreens.tsx`
- `app/src/screens/admin/HRPayroll.tsx`
- `app/src/screens/admin/HRScreens.tsx`
- `app/src/screens/admin/OrganizationScreens.tsx`
- `app/src/screens/admin/SettingsScreens.tsx`
- `app/src/screens/ai/AutomationRules.tsx`
- `app/src/screens/ai/WorkflowBuilder.tsx`
- `app/src/screens/auth/PrivacyPolicy.tsx`
- `app/src/screens/auth/TermsConditions.tsx`
- `app/src/screens/callcenter/CallCenter.tsx`
- `app/src/screens/comms/CommunicationScreens.tsx`
- `app/src/screens/compliance/ComplianceScreens.tsx`
- `app/src/screens/crm/CustomerFeedback.tsx`
- `app/src/screens/fleet/FleetTracking.tsx`
- `app/src/screens/fleet/TowingAssistance.tsx`
- `app/src/screens/infra/InfraScreens.tsx`
- `app/src/screens/insurance/ContractManagement.tsx`
- `app/src/screens/insurance/WarrantyManagement.tsx`
- `app/src/screens/marketing/MarketingScreens.tsx`
- `app/src/screens/meta/Native.tsx`
- `app/src/screens/meta/Specs.tsx`
- `app/src/screens/network/NetworkScreens.tsx`
- `app/src/screens/network/PurchaseOrder.tsx`
- `app/src/screens/procurement/ProcurementScreens.tsx`
- `app/src/screens/productivity/ProductivityScreens.tsx`
- `app/src/screens/reporting/ReportingScreens.tsx`
- `app/src/screens/settings/SettingsScreens.tsx`
- `app/src/screens/ui/Collaboration.tsx`
- `app/src/screens/ui/Insights.tsx`
- `app/src/screens/ui/Media.tsx`
- `app/src/screens/ui/ModalsCore.tsx`
- `app/src/screens/ui/ModalsFlow.tsx`
- `app/src/screens/ui/States.tsx`
- `app/src/screens/ui/Transfer.tsx`
- `app/src/screens/ui/Views.tsx`
- `app/src/screens/ui/ViewsAlt.tsx`
- `app/src/screens/website/About.tsx`
- `app/src/screens/website/Blog.tsx`
- `app/src/screens/website/Contact.tsx`
- `app/src/screens/website/FAQ.tsx`
- `app/src/screens/website/Insurance.tsx`
- `app/src/screens/website/Landing.tsx`
- `app/src/screens/website/Loans.tsx`
- `app/src/screens/website/Marketplace.tsx`
- `app/src/screens/website/Services.tsx`
- `app/src/screens/website/Support.tsx`

## 3. Retained on purpose — reference implementations (3)

Listed in `app/scripts/build-registry.mjs` `RETAINED_REFERENCE`. Unwired
deliberately (routing one would put a legacy screen in front of users); kept as the
reference for building the real screen. **Do not delete** without the same review.

- `app/src/screens/admin/SystemScreens.tsx` — reference for /security-cameras, /digital-signage (kit routes today)
- `app/src/screens/emerging/EmergingTechScreens.tsx` — reference for /drone-inspection, /ar-repair-guide, /ar-overlay, /vr-showroom, /blockchain-service-history, /smart-contracts, /quantum-computing
- `app/src/screens/enterprise/EnterpriseScreens.tsx` — reference for /wearable-integration

## 4. BLK-010 — the 49 unreachable screen files (2026-11-21)

The release inventory reported 49 screen files that no route reaches. Every one was
traced to its importers across the whole repository — app source, tests, e2e specs,
scripts and tooling — before anything was removed. Two groups, two remedies.

### 4a. Removed (37)

Each was imported by **nothing at all** in the repository. Each was either a shadow
copy of a canonical file that carries the same exports, or an implementation that
was never wired into a route. These are the shadow copies of the app that commit
`2e33f7d` removed once already; these are the ones that arrived with later
reorganisations. Restore any with the command above against the commit that removed
it.

**Shadow copies — the canonical file is live and reached, and carries the same exports:**

- `app/src/screens/inventory/` (16 files: `AddPartModal.tsx`, `InventoryBits.tsx`,
  `InventoryReportPanels.tsx`, `InventoryReportTable.tsx`, `InventoryScreen.tsx`,
  `MovementDrawer.tsx`, `MovementHistory.tsx`, `MovementModal.tsx`, `PartsTable.tsx`,
  `PricingTab.tsx`, `RecordMovementModal.tsx`, `ReservationModal.tsx`, `ledger.ts`,
  `movementApi.ts`, `movementKinds.ts`, `partFields.ts`) — shadow of
  `app/src/screens/feature/inventory/`, which the routes reach.
- `app/src/screens/registry/registryShared.tsx` — shadow of
  `app/src/screens/registry/registry-shared.tsx` (`RowActions`, `NoMatches`).
- `app/src/screens/ai/SmartPartsRecommendations.tsx` — shadow of
  `app/src/screens/ai/Recommenders.tsx`.
- `app/src/screens/hr/StaffGap.tsx` — shadow of `app/src/screens/hr/StaffScheduling.tsx`
  and `app/src/screens/hr/StaffPerformanceReview.tsx`.

**Never wired — no route reached them and nothing imported them:**

- `app/src/screens/ai/AIAutomation.tsx`, `AIChatbot.tsx`, `AIChatbotAssistant.tsx`,
  `AIServiceAdvisor.tsx`
- `app/src/screens/auth/AuthFormField.tsx`
- `app/src/screens/dashboard/OperationalDashboard.tsx`
- `app/src/screens/admin/SettingsShell.tsx`, `useSystemIntegrations.ts`
- `app/src/screens/hr/payroll-modals.tsx`, `staff-modals.tsx`
- `app/src/screens/parts/PartsNetworkDashboardSpec.tsx`, `PartsNetworkIncomingRequests.tsx`,
  `PartsNetworkMyRequests.tsx` — the live parts-network screens are
  `app/src/screens/network/parts-network/requests.tsx` and `trading.tsx`.
- `app/src/screens/public/Marketplace.tsx` — retired in favour of
  `app/src/screens/public/PartsAccessories.tsx`, its documented successor.
- `app/src/screens/workshop/ScheduleTimeline.tsx`, `delivery-parts.tsx`,
  `estimate-parts.tsx`, `inspection-parts.tsx`, `workshop-qc-parts.tsx` — split out of
  workshop screens that no longer exist.

### 4b. Retained on purpose (12)

These are members of two **approved libraries**, not superseded copies, so deleting
them would strip the building blocks the site is built from. Each now carries the
disclosure at the file itself and is listed in `RETAINED_REFERENCE` in
`app/scripts/build-registry.mjs`:

- `app/src/screens/public/sections/` (10 files: `CtaBanner.tsx`, `Hero.tsx`,
  `HowItWorks.tsx`, `LeadField.tsx`, `LeadOutcome.tsx`, `PartnerLogos.tsx`,
  `Testimonials.tsx`, `TrustBand.tsx`, `ValueProposition.tsx`) — the approved
  public-site section library. Nine of its nineteen members are composed into the
  public pages today; these ten are not composed into a page yet.
- `app/src/screens/feature/layouts.ts` and `app/src/screens/feature/FeatureLayouts.tsx`
  — the feature-screen layout system. The behaviour half is live and asserted by
  `app/tests/unit/feature-definitions.test.ts`; the renderer half is not composed
  into the generic feature-screen kit yet, and deleting it would strand the tested
  half.

---

_Total accounted for: 4 wired + 56 deleted screens (+ router shim) + 3 retained, and
then 37 more deleted and 12 more retained in §4. Registry now reports
`orphanScreenFiles: 0`._
