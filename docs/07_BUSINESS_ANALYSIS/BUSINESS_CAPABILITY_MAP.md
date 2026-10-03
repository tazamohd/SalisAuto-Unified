<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/capability.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - packages/contract/src/rbac.ts
       - project-control/MASTER_REGISTRY.json
       - server/src/registry.ts
-->

# Business capability map

**Status:** GENERATED · **Sources as of:** 2026-10-03 · 18 capabilities

## How capabilities are defined here

A capability is a grouping of **permission modules** and **screen domains** — the two taxonomies the implementation already agrees on. Inventing a third taxonomy for the documentation would give a map that looks tidy and drifts from the product within a release.

All 431 registered screens and all 1186 endpoints map to exactly one capability. That is a property this generator checks, not a claim: an unmapped screen or endpoint is a failure in `docs:check`.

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
  CAP_WORKSHOP["Workshop operations<br/>49 screens · 193 endpoints"]
  OBJ_THROUGHPUT --> CAP_WORKSHOP
  CAP_CUSTOMERS["Customer management<br/>5 screens · 29 endpoints"]
  OBJ_RETENTION --> CAP_CUSTOMERS
  CAP_VEHICLES["Vehicle management<br/>13 screens · 18 endpoints"]
  OBJ_THROUGHPUT --> CAP_VEHICLES
  CAP_INVENTORY["Parts and inventory<br/>15 screens · 75 endpoints"]
  OBJ_MARGIN --> CAP_INVENTORY
  CAP_PROCUREMENT["Procurement<br/>12 screens · 64 endpoints"]
  OBJ_MARGIN --> CAP_PROCUREMENT
  CAP_BILLING["Invoicing and payments<br/>10 screens · 45 endpoints"]
  OBJ_CASH --> CAP_BILLING
  CAP_ACCOUNTING["Accounting and finance<br/>31 screens · 126 endpoints"]
  OBJ_CASH --> CAP_ACCOUNTING
  CAP_HR["HR and payroll<br/>23 screens · 151 endpoints"]
  OBJ_CAPACITY --> CAP_HR
  CAP_CRM["CRM and sales<br/>24 screens · 98 endpoints"]
  OBJ_RETENTION --> CAP_CRM
  CAP_REPORTING["Reporting and analytics<br/>16 screens · 45 endpoints"]
  OBJ_VISIBILITY --> CAP_REPORTING
  CAP_GOVERNANCE["Approvals and governance<br/>2 screens · 7 endpoints"]
  OBJ_CONTROL --> CAP_GOVERNANCE
  CAP_PORTALS["Portals and channels<br/>33 screens · 37 endpoints"]
  OBJ_RETENTION --> CAP_PORTALS
  CAP_AI["AI and automation<br/>18 screens · 54 endpoints"]
  OBJ_THROUGHPUT --> CAP_AI
  CAP_PLATFORM["Administration and platform<br/>73 screens · 214 endpoints"]
  OBJ_CONTROL --> CAP_PLATFORM
  CAP_IDENTITY["Identity and access<br/>19 screens · 30 endpoints"]
  OBJ_CONTROL --> CAP_IDENTITY
  CAP_WEBSITE["Public website and acquisition<br/>40 screens · 0 endpoints"]
  OBJ_RETENTION --> CAP_WEBSITE
  CAP_CUSTOMERAPP["Customer mobile application<br/>0 screens · 0 endpoints"]
  OBJ_RETENTION --> CAP_CUSTOMERAPP
  CAP_DESIGNSYSTEM["Design system and reference surfaces<br/>48 screens · 0 endpoints"]
  OBJ_VISIBILITY --> CAP_DESIGNSYSTEM
```

## Capabilities

| Capability | Name | Objective | Permission modules | Screens | Data-backed | Endpoints | Entities | Roles with access |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-WORKSHOP | Workshop operations | OBJ-THROUGHPUT | `jobcards`, `appointments`, `estimates` | 49 | 49 | 193 | 24 | 12 |
| CAP-CUSTOMERS | Customer management | OBJ-RETENTION | `customers` | 5 | 5 | 29 | 3 | 9 |
| CAP-VEHICLES | Vehicle management | OBJ-THROUGHPUT | `vehicles` | 13 | 13 | 18 | 2 | 11 |
| CAP-INVENTORY | Parts and inventory | OBJ-MARGIN | `inventory` | 15 | 15 | 75 | 8 | 9 |
| CAP-PROCUREMENT | Procurement | OBJ-MARGIN | `procurement` | 12 | 12 | 64 | 7 | 8 |
| CAP-BILLING | Invoicing and payments | OBJ-CASH | `invoices`, `payments` | 10 | 10 | 45 | 4 | 9 |
| CAP-ACCOUNTING | Accounting and finance | OBJ-CASH | `accounting`, `insurance` | 31 | 31 | 126 | 17 | 5 |
| CAP-HR | HR and payroll | OBJ-CAPACITY | `hr`, `technicians`, `performance`, `timeclock` | 23 | 23 | 151 | 16 | 10 |
| CAP-CRM | CRM and sales | OBJ-RETENTION | `crm`, `callcenter` | 24 | 24 | 98 | 9 | 7 |
| CAP-REPORTING | Reporting and analytics | OBJ-VISIBILITY | `reports`, `execreports` | 16 | 16 | 45 | 5 | 10 |
| CAP-GOVERNANCE | Approvals and governance | OBJ-CONTROL | `approvals`, `audit` | 2 | 2 | 7 | 1 | 9 |
| CAP-PORTALS | Portals and channels | OBJ-RETENTION | `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `kiosk` | 33 | 32 | 37 | 4 | 14 |
| CAP-AI | AI and automation | OBJ-THROUGHPUT | `ai`, `aiadmin` | 18 | 14 | 54 | 5 | 6 |
| CAP-PLATFORM | Administration and platform | OBJ-CONTROL | `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` | 73 | 53 | 214 | 20 | 14 |
| CAP-IDENTITY | Identity and access | OBJ-CONTROL | `auth` | 19 | 1 | 30 | 0 | 0 |
| CAP-WEBSITE | Public website and acquisition | OBJ-RETENTION | _(screen domain: website)_ | 40 | 1 | 0 | 0 | 0 |
| CAP-CUSTOMERAPP | Customer mobile application | OBJ-RETENTION | _(screen domain: customerapp)_ | 0 | 0 | 0 | 0 | 0 |
| CAP-DESIGNSYSTEM | Design system and reference surfaces | OBJ-VISIBILITY | _(screen domain: ui, featuremap)_ | 48 | 1 | 0 | 0 | 0 |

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

302 of 431 screens are wired to the live API. Of the rest, 0 have no backend collection yet, 0 read design fixtures, and 129 read no collection by design (content-only, reference-only or waiting on an external service). That is the single largest fact about the product's current state, and it is measured per screen in `project-control/MASTER_REGISTRY.json` rather than asserted here.

## Per-capability detail

### CAP-WORKSHOP — Workshop operations

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `jobcards`, `appointments`, `estimates` |
| Screen domains | `workshop` |
| Screens | 49 (49 data-backed) |
| Endpoints | 193 |
| Entities | `appointments`, `cannedJobs`, `declinedJobs`, `deliverySignoffs`, `diagCopies`, `obdDevices`, `diagFindings`, `diagLabour`, `diagParts`, `obdDtcReadings`, `diagStages`, `estimateVideos`, `estimates`, `inspectionFindings`, `inspectionMedia`, `jobCards`, `dtcCodes`, `kbProcedures`, `qualityControl`, `isoQuality`, `services`, `towProviders`, `towRequests`, `towTrucks` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, frontdesk, callcenter, customer, test |
| Rule guards | — |

### CAP-CUSTOMERS — Customer management

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `customers` |
| Screen domains | — |
| Screens | 5 (5 data-backed) |
| Endpoints | 29 |
| Entities | `customerLtv`, `customers`, `fleets` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, accountant, frontdesk, callcenter, test |
| Rule guards | — |

### CAP-VEHICLES — Vehicle management

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `vehicles` |
| Screen domains | — |
| Screens | 13 (13 data-backed) |
| Endpoints | 18 |
| Entities | `vehicles`, `vinDecodes` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, accountant, frontdesk, callcenter, customer, test |
| Rule guards | — |

### CAP-INVENTORY — Parts and inventory

**Objective:** OBJ-MARGIN (Protect parts and labour margin)

| Aspect | Value |
| --- | --- |
| Permission modules | `inventory` |
| Screen domains | `parts` |
| Screens | 15 (15 data-backed) |
| Endpoints | 75 |
| Entities | `parts`, `reorderRules`, `partsAvailability`, `dynamicPricing`, `partsMarketplace`, `warehouseZones`, `workshopToolCheckouts`, `workshopTools` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, parts, accountant, procurement, test |
| Rule guards | BR-INVENTORY-checkMovement, BR-INVENTORY-checkReceipt, BR-INVENTORY-checkReservation, BR-INVENTORY-checkReservationRelease, BR-INVENTORY-movementDelta |

### CAP-PROCUREMENT — Procurement

**Objective:** OBJ-MARGIN (Protect parts and labour margin)

| Aspect | Value |
| --- | --- |
| Permission modules | `procurement` |
| Screen domains | — |
| Screens | 12 (12 data-backed) |
| Endpoints | 64 |
| Entities | `partsNetworkQuotes`, `purchaseOrders`, `procurementReports`, `requisitions`, `shipments`, `suppliers`, `purchaseTasks` |
| Roles with any grant | owner, superadmin, manager, parts, accountant, procurement, supplier, test |
| Rule guards | BR-PROCUREMENT-checkPurchaseOrderApprovable, BR-PROCUREMENT-checkReceive, BR-PROCUREMENT-purchaseOrderTotals, BR-PROCUREMENT-requisitionEstimatedTotalHalalas |

### CAP-BILLING — Invoicing and payments

**Objective:** OBJ-CASH (Shorten the cash cycle)

| Aspect | Value |
| --- | --- |
| Permission modules | `invoices`, `payments` |
| Screen domains | — |
| Screens | 10 (10 data-backed) |
| Endpoints | 45 |
| Entities | `invoiceLines`, `invoices`, `payments`, `receipts` |
| Roles with any grant | owner, superadmin, manager, advisor, accountant, frontdesk, callcenter, customer, test |
| Rule guards | — |

### CAP-ACCOUNTING — Accounting and finance

**Objective:** OBJ-CASH (Shorten the cash cycle)

| Aspect | Value |
| --- | --- |
| Permission modules | `accounting`, `insurance` |
| Screen domains | — |
| Screens | 31 (31 data-backed) |
| Endpoints | 126 |
| Entities | `chartOfAccounts`, `contractManagementTable`, `expenses`, `journalEntries`, `partnersCurrentAccount`, `supplierBills`, `bankStatements`, `equipmentWarranties`, `budgets`, `capitalAssets`, `cashFlowEntries`, `lossEntries`, `insuranceClaims`, `insurancePolicies`, `loanContracts`, `loanRepayments`, `savedReports` |
| Roles with any grant | owner, superadmin, manager, accountant, test |
| Rule guards | — |

### CAP-HR — HR and payroll

**Objective:** OBJ-CAPACITY (Use technician capacity well)

| Aspect | Value |
| --- | --- |
| Permission modules | `hr`, `technicians`, `performance`, `timeclock` |
| Screen domains | — |
| Screens | 23 (23 data-backed) |
| Endpoints | 151 |
| Entities | `employees`, `leaveRequests`, `payrollLines`, `payrollRuns`, `performanceReviews`, `performanceCriteria`, `staffSchedules`, `technicianDocs`, `technicianParts`, `technicianPerformance`, `technicianSoftware`, `technicians`, `timeClockEntries`, `timesheets`, `trainingCourses`, `trainingEnrolments` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, accountant, hr, frontdesk, test |
| Rule guards | BR-HR-checkShiftFree, BR-HR-payrollLineNetHalalas, BR-HR-sumPayrollLines |

### CAP-CRM — CRM and sales

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `crm`, `callcenter` |
| Screen domains | — |
| Screens | 24 (24 data-backed) |
| Endpoints | 98 |
| Entities | `callLogs`, `campaigns`, `leads`, `opportunities`, `segments`, `crmTasks`, `customerFeedback`, `salesPlaybookEntries`, `supportTickets` |
| Roles with any grant | owner, superadmin, manager, advisor, frontdesk, callcenter, test |
| Rule guards | — |

### CAP-REPORTING — Reporting and analytics

**Objective:** OBJ-VISIBILITY (Give owners operational visibility)

| Aspect | Value |
| --- | --- |
| Permission modules | `reports`, `execreports` |
| Screen domains | — |
| Screens | 16 (16 data-backed) |
| Endpoints | 45 |
| Entities | `biDashboardWidgets`, `businessHeatmapCells`, `biInsights`, `kpiSnapshots`, `profitReports` |
| Roles with any grant | owner, superadmin, manager, advisor, qc, parts, accountant, hr, procurement, test |
| Rule guards | — |

### CAP-GOVERNANCE — Approvals and governance

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | `approvals`, `audit` |
| Screen domains | — |
| Screens | 2 (2 data-backed) |
| Endpoints | 7 |
| Entities | `approvalLines` |
| Roles with any grant | owner, superadmin, manager, advisor, parts, accountant, hr, procurement, test |
| Rule guards | BR-APPROVALS-checkApprovalCeiling, BR-APPROVALS-checkQcIndependence, BR-APPROVALS-checkSelfApproval, BR-APPROVALS-SOD_PAIRS |

### CAP-PORTALS — Portals and channels

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | `portaltech`, `portalcustomer`, `portalsupplier`, `portalprocure`, `kiosk` |
| Screen domains | `portals` |
| Screens | 33 (32 data-backed) |
| Endpoints | 37 |
| Entities | `clientProfiles`, `clientReminders`, `clientReviewChat`, `suppliers` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, frontdesk, callcenter, procurement, supplier, customer, test |
| Rule guards | — |

### CAP-AI — AI and automation

**Objective:** OBJ-THROUGHPUT (Increase workshop throughput)

| Aspect | Value |
| --- | --- |
| Permission modules | `ai`, `aiadmin` |
| Screen domains | — |
| Screens | 18 (14 data-backed) |
| Endpoints | 54 |
| Entities | `aiAgents`, `conversations`, `intelligentPriceOptimizer`, `nextGenTechnologies`, `emergingTechnologies` |
| Roles with any grant | owner, superadmin, manager, advisor, accountant, test |
| Rule guards | — |

### CAP-PLATFORM — Administration and platform

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | `admin`, `departments`, `settings`, `superadmin`, `dashboard`, `network`, `ungated`, `platform` |
| Screen domains | `admin` |
| Screens | 73 (53 data-backed) |
| Endpoints | 214 |
| Entities | `departments`, `workflowBuilderTable`, `branches`, `environmentalCompliance`, `equipmentCalibration`, `complianceManagement`, `safetyIncidents`, `dashboardWidgetPrefs`, `documentTemplates`, `documents`, `franchiseUnits`, `integrations`, `oemTools`, `notifications`, `partsNetworkMembers`, `partsNetworkOrders`, `partsNetworkQuotations`, `partsNetworkRequests`, `portalActivities`, `portalCommunications` |
| Roles with any grant | owner, superadmin, manager, advisor, technician, qc, parts, accountant, hr, frontdesk, callcenter, procurement, supplier, test |
| Rule guards | — |

### CAP-IDENTITY — Identity and access

**Objective:** OBJ-CONTROL (Keep financial control auditable)

| Aspect | Value |
| --- | --- |
| Permission modules | `auth` |
| Screen domains | `auth` |
| Screens | 19 (1 data-backed) |
| Endpoints | 30 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-WEBSITE — Public website and acquisition

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `website` |
| Screens | 40 (1 data-backed) |
| Endpoints | 0 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-CUSTOMERAPP — Customer mobile application

**Objective:** OBJ-RETENTION (Retain customers)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `customerapp` |
| Screens | 0 (0 data-backed) |
| Endpoints | 0 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |

### CAP-DESIGNSYSTEM — Design system and reference surfaces

**Objective:** OBJ-VISIBILITY (Give owners operational visibility)

| Aspect | Value |
| --- | --- |
| Permission modules | — |
| Screen domains | `ui`, `featuremap` |
| Screens | 48 (1 data-backed) |
| Endpoints | 0 |
| Entities | — |
| Roles with any grant | — |
| Rule guards | — |
