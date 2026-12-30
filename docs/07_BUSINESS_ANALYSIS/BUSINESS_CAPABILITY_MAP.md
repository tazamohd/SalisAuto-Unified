<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/rbac.ts
       - project-control/MASTER_REGISTRY.json
       - server/src/registry.ts
-->

# Business capability map

**Status:** GENERATED · **Sources as of:** 2026-12-30 · 18 capabilities

## How capabilities are defined here

A capability is a grouping of **permission modules** and **screen domains** — the two taxonomies the implementation already agrees on. Inventing a third taxonomy for the documentation would give a map that looks tidy and drifts from the product within a release.

All 490 registered screens and all 1790 endpoints map to exactly one capability. That is a property this generator checks, not a claim: an unmapped screen or endpoint is a failure in `docs:check`.

## Objectives to capabilities

```mermaid
flowchart LR
  OBJ_THROUGHPUT["Increase workshop throughput"]
  OBJ_MARGIN["Protect parts and labour margin"]
  OBJ_CASH["Shorten the cash cycle"]
  OBJ_RETENTION["Retain customers"]
  OBJ_CAPACITY["Use technician capacity well"]
  OBJ_VISIBILITY["Give owners operational visibility"]
  OBJ_CONTROL["Keep financial control auditable"]
  CAP_WORKSHOP["Workshop operations<br/>55 screens · 338 endpoints"]
  OBJ_THROUGHPUT --> CAP_WORKSHOP
  CAP_CUSTOMERS["Customer management<br/>5 screens · 41 endpoints"]
  OBJ_RETENTION --> CAP_CUSTOMERS
  CAP_VEHICLES["Vehicle management<br/>19 screens · 139 endpoints"]
  OBJ_THROUGHPUT --> CAP_VEHICLES
  CAP_INVENTORY["Parts and inventory<br/>13 screens · 78 endpoints"]
  OBJ_MARGIN --> CAP_INVENTORY
  CAP_PROCUREMENT["Procurement<br/>19 screens · 44 endpoints"]
  OBJ_MARGIN --> CAP_PROCUREMENT
  CAP_BILLING["Invoicing and payments<br/>13 screens · 93 endpoints"]
  OBJ_CASH --> CAP_BILLING
  CAP_ACCOUNTING["Accounting and finance<br/>46 screens · 255 endpoints"]
  OBJ_CASH --> CAP_ACCOUNTING
  CAP_HR["HR and payroll<br/>23 screens · 171 endpoints"]
  OBJ_CAPACITY --> CAP_HR
  CAP_CRM["CRM and sales<br/>30 screens · 122 endpoints"]
  OBJ_RETENTION --> CAP_CRM
  CAP_REPORTING["Reporting and analytics<br/>18 screens · 5 endpoints"]
  OBJ_VISIBILITY --> CAP_REPORTING
  CAP_GOVERNANCE["Approvals, governance and compliance<br/>8 screens · 72 endpoints"]
  OBJ_CONTROL --> CAP_GOVERNANCE
  CAP_PORTALS["Portals and channels<br/>48 screens · 19 endpoints"]
  OBJ_RETENTION --> CAP_PORTALS
  CAP_AI["AI and automation<br/>22 screens · 51 endpoints"]
  OBJ_THROUGHPUT --> CAP_AI
  CAP_PLATFORM["Administration and platform<br/>59 screens · 278 endpoints"]
  OBJ_CONTROL --> CAP_PLATFORM
  CAP_IDENTITY["Identity and access<br/>30 screens · 52 endpoints"]
  OBJ_CONTROL --> CAP_IDENTITY
  CAP_WEBSITE["Public website and acquisition<br/>43 screens · 2 endpoints"]
  OBJ_RETENTION --> CAP_WEBSITE
  CAP_CUSTOMERAPP["Customer mobile application<br/>11 screens · 30 endpoints"]
  OBJ_RETENTION --> CAP_CUSTOMERAPP
  CAP_DESIGNSYSTEM["Design system and reference surfaces<br/>28 screens · 0 endpoints"]
  OBJ_VISIBILITY --> CAP_DESIGNSYSTEM
```

## Capabilities

| Capability | Name | Objective | Permission modules | Screens | Data-backed | Endpoints | Entities | Roles with access |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | Workshop operations | OBJ-THROUGHPUT | `jobcards`, `appointments`, `estimates`, `signonbehalf` | 55 | 50 | 338 | 32 | 12 |
| CAP-CUSTOMERS | Customer management | OBJ-RETENTION | `customers` | 5 | 5 | 41 | 3 | 9 |
| CAP-VEHICLES | Vehicle management | OBJ-THROUGHPUT | `vehicles` | 19 | 14 | 139 | 13 | 11 |
| CAP-INVENTORY | Parts and inventory | OBJ-MARGIN | `inventory` | 13 | 13 | 78 | 6 | 9 |
| CAP-PROCUREMENT | Procurement | OBJ-MARGIN | `procurement` | 19 | 19 | 44 | 4 | 8 |
| CAP-BILLING | Invoicing and payments | OBJ-CASH | `invoices`, `payments` | 13 | 11 | 93 | 4 | 9 |
| CAP-ACCOUNTING | Accounting and finance | OBJ-CASH | `accounting`, `insurance`, `expenses` | 46 | 45 | 255 | 29 | 6 |
| CAP-HR | HR and payroll | OBJ-CAPACITY | `hr`, `technicians`, `performance`, `timeclock` | 23 | 21 | 171 | 12 | 10 |
| CAP-CRM | CRM and sales | OBJ-RETENTION | `crm`, `callcenter` | 30 | 25 | 122 | 9 | 7 |
| CAP-REPORTING | Reporting and analytics | OBJ-VISIBILITY | `reports`, `execreports` | 18 | 18 | 5 | 0 | 10 |
| CAP-GOVERNANCE | Approvals, governance and compliance | OBJ-CONTROL | `approvals`, `audit`, `compliance`, `quality`, `safety` | 8 | 8 | 72 | 7 | 10 |
| CAP-PORTALS | Portals and channels | OBJ-RETENTION | `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `portalfleet`, `portalinsurer`, `kiosk` | 48 | 43 | 19 | 0 | 14 |
| CAP-AI | AI and automation | OBJ-THROUGHPUT | `ai`, `aiadmin` | 22 | 13 | 51 | 6 | 6 |
| CAP-PLATFORM | Administration and platform | OBJ-CONTROL | `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` | 59 | 52 | 278 | 13 | 14 |
| CAP-IDENTITY | Identity and access | OBJ-CONTROL | _(screen domain: auth)_ | 30 | 14 | 52 | 0 | 0 |
| CAP-WEBSITE | Public website and acquisition | OBJ-RETENTION | _(screen domain: website)_ | 43 | 7 | 2 | 0 | 0 |
| CAP-CUSTOMERAPP | Customer mobile application | OBJ-RETENTION | _(screen domain: customerapp)_ | 11 | 11 | 30 | 0 | 0 |
| CAP-DESIGNSYSTEM | Design system and reference surfaces | OBJ-VISIBILITY | _(screen domain: ui, featuremap)_ | 28 | 0 | 0 | 0 | 0 |

## Objectives and the benefit each is for

| Objective | Name | Benefit |
| --- | --- | --- |
| OBJ-THROUGHPUT | Increase workshop throughput | More jobs completed per bay per day |
| OBJ-MARGIN | Protect parts and labour margin | Cost visibility and controlled procurement |
| OBJ-CASH | Shorten the cash cycle | Faster invoicing, fewer unpaid balances |
| OBJ-RETENTION | Retain customers | Repeat service revenue |
| OBJ-CAPACITY | Use technician capacity well | Utilisation and scheduling |
| OBJ-VISIBILITY | Give owners operational visibility | Decisions on current numbers |
| OBJ-CONTROL | Keep financial control auditable | Approvals, segregation of duties, audit trail |

## Reading the "data-backed" column

369 of 490 screens are wired to the live API. Of the rest, 1 have no backend collection yet, 8 read design fixtures, and 112 read no collection by design (content-only, reference-only or waiting on an external service). That is the single largest fact about the product's current state, and it is measured per screen in `project-control/MASTER_REGISTRY.json` rather than asserted here.

## Per-capability detail

### CAP-WORKSHOP — Workshop operations

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `jobcards`, `appointments`, `estimates`, `signonbehalf` |
| Screen domains | `workshop` |
| Screens | 55 (50 data-backed) |
| Endpoints | 338 |
| Entities | `appointmentSeries`, `appointments`, `arrivalSignoffs`, `cannedJobs`, `checklistTemplates`, `declinedJobs`, `deliverySignoffs`, `diagCopies`, `obdDevices`, `diagFindings`, `diagLabour`, `diagParts`, `obdDtcReadings`, `diagStages`, `estimateVideos`, `estimates`, `gatePasses`, `inspectionFindings`, `inspectionMedia`, `jobCards`, `dtcCodes`, `kbProcedures`, `customerPartWarranties`, `qualityControl`, `serviceBays`, `services`, `towProviders`, `towRequests`, `towTrucks`, `vehicleChecklists`, `vehicleWalkarounds`, `workshopPhotos` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, frontdesk, callcenter, customer, test |
| Rule guards | — |

### CAP-CUSTOMERS — Customer management

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `customers` |
| Screen domains | — |
| Screens | 5 (5 data-backed) |
| Endpoints | 41 |
| Entities | `customers`, `fleets`, `partners` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, accountant, frontdesk, callcenter, test |
| Rule guards | BR-CUSTOMER-BOOKING-customerBookingSlots, BR-CUSTOMER-BOOKING-customerBookingWindow, BR-CUSTOMER-BOOKING-customerVisitMinutes, BR-CUSTOMER-BOOKING-DEFAULT_SERVICE_MINUTES |

### CAP-VEHICLES — Vehicle management

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `vehicles` |
| Screen domains | — |
| Screens | 19 (14 data-backed) |
| Endpoints | 139 |
| Entities | `drivers`, `fuelLogs`, `loanerAgreements`, `loanerVehicles`, `odometerReadings`, `storageSlots`, `storedItems`, `tyreMeasurements`, `tyreSets`, `tyres`, `vehicleParties`, `vehicles`, `vinDecodes` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, accountant, frontdesk, callcenter, customer, test |
| Rule guards | BR-VEHICLE-LINKS-JOB_VEHICLE_REQUIRED, BR-VEHICLE-LINKS-JOB_VEHICLE_REQUIRED_AR, BR-VEHICLE-LINKS-VEHICLE_OWNER_REQUIRED, BR-VEHICLE-LINKS-VEHICLE_OWNER_REQUIRED_AR |

### CAP-INVENTORY — Parts and inventory

**Objective:** OBJ-MARGIN (Protect parts and labour margin)

| Aspect | Value |
| --- | --- |
| Permission modules | `inventory` |
| Screen domains | `parts` |
| Screens | 13 (13 data-backed) |
| Endpoints | 78 |
| Entities | `parts`, `reorderRules`, `warehouseZones`, `workshopToolCheckouts`, `workshopToolRequests`, `workshopTools` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, parts, accountant, procurement, test |
| Rule guards | BR-INVENTORY-checkMovement, BR-INVENTORY-checkReceipt, BR-INVENTORY-checkReservation, BR-INVENTORY-checkReservationRelease, BR-INVENTORY-movementDelta, BR-INVENTORY-nextMovingAverageCost, BR-INVENTORY-partNameKey, BR-INVENTORY-partRequestDescriptionMatches, BR-INVENTORY-sellsBelowCost, BR-INVENTORY-shelfDraw, BR-INVENTORY-STOCK_ACCOUNT, BR-INVENTORY-stockMovementPosting, BR-INVENTORY-uncoveredIssuedQty |

### CAP-PROCUREMENT — Procurement

**Objective:** OBJ-MARGIN (Protect parts and labour margin)

| Aspect | Value |
| --- | --- |
| Permission modules | `procurement` |
| Screen domains | — |
| Screens | 19 (19 data-backed) |
| Endpoints | 44 |
| Entities | `partWarrantyClaims`, `purchaseOrders`, `requisitions`, `suppliers` |
| Roles with any grant | owner, superadmin, manager, parts, accountant, procurement, supplier, test |
| Rule guards | BR-PROCUREMENT-checkPurchaseOrderAmendment, BR-PROCUREMENT-checkPurchaseOrderApprovable, BR-PROCUREMENT-checkPurchaseOrderExpectedDate, BR-PROCUREMENT-checkPurchaseOrderSendable, BR-PROCUREMENT-checkPurchaseOrderSendDate, BR-PROCUREMENT-checkReceive, BR-PROCUREMENT-purchaseOrderTotals, BR-PROCUREMENT-requisitionEstimatedTotalHalalas |

### CAP-BILLING — Invoicing and payments

**Objective:** OBJ-CASH (Shorten the cash cycle)

| Aspect | Value |
| --- | --- |
| Permission modules | `invoices`, `payments` |
| Screen domains | — |
| Screens | 13 (11 data-backed) |
| Endpoints | 93 |
| Entities | `invoiceLines`, `invoices`, `payments`, `receipts` |
| Roles with any grant | owner, superadmin, manager, advisor, accountant, frontdesk, callcenter, customer, test |
| Rule guards | — |

### CAP-ACCOUNTING — Accounting and finance

**Objective:** OBJ-CASH (Shorten the cash cycle)

| Aspect | Value |
| --- | --- |
| Permission modules | `accounting`, `insurance`, `expenses` |
| Screen domains | — |
| Screens | 46 (45 data-backed) |
| Endpoints | 255 |
| Entities | `accountGroups`, `chartOfAccounts`, `expenses`, `journalEntries`, `accountJournals`, `paymentMethodLines`, `paymentTerms`, `accountPayments`, `supplierBills`, `taxGrids`, `accountTaxes`, `bankStatements`, `contracts`, `equipmentWarranties`, `insuranceCaseEvents`, `insuranceClaimSupplements`, `insuranceClaims`, `insuranceIncidentParties`, `insuranceIncidents`, `insurancePolicies`, `insuranceProviders`, `insuranceRepairAuthorizations`, `loanContracts`, `loanRepayments`, `repairCaseDecisions`, `repairCaseLines`, `repairCasePhotos`, `repairCases`, `savedReports` |
| Roles with any grant | owner, superadmin, manager, advisor, accountant, test |
| Rule guards | BR-INSURANCE-FLOW-claimStageOf, BR-INSURANCE-FLOW-coverageSplitOf, BR-INSURANCE-FLOW-customerStepsOf, BR-INSURANCE-FLOW-deductibleInvoiceTotalsOf, BR-INSURANCE-FLOW-deductibleIsInvoiceable, BR-INSURANCE-FLOW-INSURANCE_REPAIR_CHECK_KEYS, BR-INSURANCE-FLOW-insuranceInvoiceSplit, BR-INSURANCE-FLOW-insuranceRepairChecks, BR-INSURANCE-FLOW-insuranceSlaOf, BR-INSURANCE-FLOW-insurerTotalsOf, BR-INSURANCE-FLOW-linesWithoutPhoto, BR-INSURANCE-FLOW-missingPhotoSuggestionOf, BR-INSURANCE-FLOW-settlementKpisOf, BR-INSURANCE-FLOW-settlementStatusOf |

### CAP-HR — HR and payroll

**Objective:** OBJ-CAPACITY (Use technician capacity well)

| Aspect | Value |
| --- | --- |
| Permission modules | `hr`, `technicians`, `performance`, `timeclock` |
| Screen domains | — |
| Screens | 23 (21 data-backed) |
| Endpoints | 171 |
| Entities | `employees`, `leaveRequests`, `payrollLines`, `payrollRuns`, `performanceReviews`, `performanceCriteria`, `staffSchedules`, `technicians`, `timeClockEntries`, `timesheets`, `trainingCourses`, `trainingEnrolments` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, accountant, hr, frontdesk, test |
| Rule guards | BR-HR-checkShiftFree, BR-HR-payrollLineNetHalalas, BR-HR-sumPayrollLines, BR-TECHNICIAN-BOARD-lateMinutes, BR-TECHNICIAN-BOARD-TECHNICIAN_BOARD_STATES, BR-TECHNICIAN-BOARD-technicianBoardState, BR-TECHNICIAN-KPIS-attendanceBps, BR-TECHNICIAN-KPIS-avgRatingTenths, BR-TECHNICIAN-KPIS-efficiencyBps, BR-TECHNICIAN-KPIS-EXPECTED_MINUTES_MAX, BR-TECHNICIAN-KPIS-EXPECTED_MINUTES_MIN, BR-TECHNICIAN-KPIS-FASTER_SERVICE_MIN_BPS, BR-TECHNICIAN-KPIS-FASTER_SERVICE_MIN_JOBS, BR-TECHNICIAN-KPIS-fasterService, BR-TECHNICIAN-KPIS-KPI_FORMULAS, BR-TECHNICIAN-KPIS-kpiFigures, BR-TECHNICIAN-KPIS-kpiSeries, BR-TECHNICIAN-KPIS-medianMinutes, BR-TECHNICIAN-KPIS-productivityBps, BR-TECHNICIAN-KPIS-qualityBps, BR-TECHNICIAN-KPIS-reworkBps, BR-TECHNICIAN-KPIS-suggestedExpectedMinutes, BR-TECHNICIAN-KPIS-SUGGESTION_MIN_SAMPLES, BR-TECHNICIAN-KPIS-technicianKpis |

### CAP-CRM — CRM and sales

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `crm`, `callcenter` |
| Screen domains | — |
| Screens | 30 (25 data-backed) |
| Endpoints | 122 |
| Entities | `callLogs`, `campaigns`, `leads`, `opportunities`, `segments`, `crmTasks`, `customerFeedback`, `salesPlaybookEntries`, `supportTickets` |
| Roles with any grant | owner, superadmin, manager, advisor, frontdesk, callcenter, test |
| Rule guards | — |

### CAP-REPORTING — Reporting and analytics

**Objective:** OBJ-VISIBILITY (Give owners operational visibility)

| Aspect | Value |
| --- | --- |
| Permission modules | `reports`, `execreports` |
| Screen domains | — |
| Screens | 18 (18 data-backed) |
| Endpoints | 5 |
| Entities | — |
| Roles with any grant | owner, superadmin, manager, advisor, qc, parts, accountant, hr, procurement, test |
| Rule guards | — |

### CAP-GOVERNANCE — Approvals, governance and compliance

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | `approvals`, `audit`, `compliance`, `quality`, `safety` |
| Screen domains | — |
| Screens | 8 (8 data-backed) |
| Endpoints | 72 |
| Entities | `approvalLines`, `complianceObligations`, `wasteDisposals`, `calibrationEquipment`, `calibrationRecords`, `qualityNonconformities`, `safetyIncidents` |
| Roles with any grant | owner, superadmin, manager, advisor, qc, parts, accountant, hr, procurement, test |
| Rule guards | BR-APPROVALS-checkApprovalCeiling, BR-APPROVALS-checkQcIndependence, BR-APPROVALS-checkSelfApproval, BR-APPROVALS-SOD_PAIRS |

### CAP-PORTALS — Portals and channels

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `portalfleet`, `portalinsurer`, `kiosk` |
| Screen domains | `portals` |
| Screens | 48 (43 data-backed) |
| Endpoints | 19 |
| Entities | — |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, frontdesk, callcenter, procurement, supplier, customer, test |
| Rule guards | — |

### CAP-AI — AI and automation

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `ai`, `aiadmin` |
| Screen domains | — |
| Screens | 22 (13 data-backed) |
| Endpoints | 51 |
| Entities | `aiAgents`, `conversations`, `emergingTechnologies`, `nextGenTechnologies`, `workflowBuilder`, `workflowDefinitions` |
| Roles with any grant | owner, superadmin, manager, advisor, accountant, test |
| Rule guards | — |

### CAP-PLATFORM — Administration and platform

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` |
| Screen domains | `admin` |
| Screens | 59 (52 data-backed) |
| Endpoints | 278 |
| Entities | `departments`, `branches`, `dashboardWidgetPrefs`, `documentTemplates`, `documents`, `franchiseUnits`, `integrations`, `oemTools`, `notifications`, `partsNetworkMembers`, `partsNetworkOrders`, `partsNetworkQuotations`, `partsNetworkRequests` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, hr, frontdesk, callcenter, procurement, supplier, test |
| Rule guards | — |

### CAP-IDENTITY — Identity and access

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `auth` |
| Screens | 30 (14 data-backed) |
| Endpoints | 52 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-WEBSITE — Public website and acquisition

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `website` |
| Screens | 43 (7 data-backed) |
| Endpoints | 2 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-CUSTOMERAPP — Customer mobile application

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `customerapp` |
| Screens | 11 (11 data-backed) |
| Endpoints | 30 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-DESIGNSYSTEM — Design system and reference surfaces

**Objective:** OBJ-VISIBILITY (Give owners operational visibility)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `ui`, `featuremap` |
| Screens | 28 (0 data-backed) |
| Endpoints | 0 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |
