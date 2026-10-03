<!-- GENERATED FILE — DO NOT EDIT BY HAND.
     Generator: tools/docs/generators/design.mjs
     Regenerate: node tools/docs/generate.mjs
     Derived from:
       - server/src/app.ts
       - server/src/security/*.ts
       - server/src/http/*.ts
       - server/src/db/tenant.ts
       - server/src/audit/audit.ts
       - server/src/registry.ts
       - packages/contract/src/rules/*.ts
       - server/drizzle/*.sql
-->

# Data access design

**Status:** GENERATED · **Sources as of:** 2026-10-03

Covers: the collection registry, the generic router, query contract, presentation, soft delete, the repository seam.

## One description, many routes

`server/src/registry.ts` describes each of the 131 collections once. `server/src/routes/collections.ts` generates 816 endpoints from those descriptions — list, export, detail, and for the 85 writable ones create, update, delete, bulk-update and bulk-delete.

The argument is about people rather than elegance: fifty-two hand-written routers guarantee that the twenty-ninth forgets the soft-delete filter or the permission check. One description means the filter and the check exist once.

## What a collection description carries

| Field | Decides |
| --- | --- |
| `key` | The name the frontend repository uses |
| `path` | The URL segment under `/api/v1` |
| `table` | The Drizzle table |
| `module` | The permission module every generated route checks against |
| `entity` | The name recorded in the audit log |
| `search` | Columns `?q=` matches, as `ilike` |
| `sortable` | Columns `?sort=` accepts. **Anything else is a 400**, not a silent fallback, so a typo is visible rather than ignored |
| `filterable` | Columns `?filter[x]=` matches for equality |
| `defaultSort` | The order when none is asked for |
| `codeColumn` | The human business code (`INV-2026-0142`); detail routes accept either it or the ULID |
| `present` | How a row is shaped for a screen |
| `writable` | Whether the generated write routes exist at all |

## Presentation, and why it exists

`present` returns the exact shape the ported design fixtures carried, with entity metadata added. That is what makes the fixture-to-HTTP swap non-destructive: a screen moving from fixtures to the API does not change. Without it every screen would need editing on the day its collection was connected, and the migration would be all-or-nothing instead of one collection at a time.

`services` presents as a two-element tuple rather than an object, because that is the shape the design's service picker destructures.

## Soft delete

`DELETE` sets `deleted_at`; the row stays. 184 tables carry the column and the generic router filters on it. A hard delete is not exposed through the API at all.

## Collections

| Collection | Path | Module | Writable | Search | Sortable | Filterable |
| --- | --- | --- | --- | --- | --- | --- |
| branches | `/branches` | dashboard | yes | 2 | 3 | 2 |
| customers | `/customers` | customers | yes | 3 | 5 | 2 |
| vehicles | `/vehicles` | vehicles | yes | 4 | 5 | 2 |
| fleets | `/fleets` | customers | yes | 2 | 5 | 2 |
| services | `/services` | jobcards | read-only | 1 | 2 | 0 |
| jobs | `/jobs` | jobcards | yes | 3 | 5 | 5 |
| appointments | `/appointments` | appointments | yes | 5 | 5 | 4 |
| estimates | `/estimates` | estimates | read-only | 3 | 5 | 2 |
| cannedJobs | `/canned-jobs` | estimates | read-only | 2 | 3 | 2 |
| declinedJobs | `/declined-jobs` | estimates | yes | 3 | 5 | 5 |
| inspectionFindings | `/inspection-findings` | jobcards | yes | 2 | 2 | 3 |
| inspectionMedia | `/inspection-media` | jobcards | yes | 0 | 1 | 4 |
| deliverySignoffs | `/delivery-signoffs` | jobcards | yes | 0 | 1 | 1 |
| invoices | `/invoices` | invoices | read-only | 2 | 6 | 3 |
| invoiceLines | `/invoice-lines` | invoices | read-only | 2 | 2 | 2 |
| invoicePayments | `/payments` | payments | read-only | 2 | 3 | 2 |
| receipts | `/receipts` | payments | read-only | 3 | 4 | 2 |
| parts | `/inventory` | inventory | yes | 2 | 5 | 1 |
| warehouseZones | `/warehouse-zones` | inventory | yes | 3 | 5 | 2 |
| technicians | `/technicians` | technicians | read-only | 2 | 4 | 0 |
| departments | `/admin/departments` | departments | yes | 3 | 3 | 0 |
| leads | `/crm/leads` | crm | yes | 3 | 5 | 2 |
| opportunities | `/crm/opportunities` | crm | yes | 3 | 5 | 1 |
| campaigns | `/crm/campaigns` | crm | yes | 1 | 4 | 2 |
| segments | `/crm/segments` | crm | read-only | 2 | 3 | 0 |
| crmTasks | `/crm/tasks` | crm | yes | 2 | 5 | 3 |
| feedback | `/customer-feedback` | crm | yes | 2 | 2 | 3 |
| chartOfAccounts | `/accounting/coa` | accounting | read-only | 2 | 3 | 2 |
| journalEntries | `/accounting/journal-entries` | accounting | read-only | 3 | 4 | 1 |
| expenses | `/accounting/expenses` | accounting | read-only | 3 | 4 | 2 |
| bankStatements | `/bank-statements` | accounting | read-only | 2 | 3 | 2 |
| savedReports | `/saved-reports` | accounting | yes | 2 | 2 | 1 |
| insurancePolicies | `/insurance-policies` | insurance | read-only | 4 | 6 | 4 |
| insuranceClaims | `/insurance-claims` | insurance | read-only | 4 | 5 | 4 |
| insuranceIncidents | `/insurance-incidents` | insurance | read-only | 5 | 5 | 4 |
| insuranceIncidentParties | `/insurance-incident-parties` | insurance | read-only | 5 | 4 | 4 |
| insuranceCaseEvents | `/insurance-case-events` | insurance | read-only | 4 | 3 | 4 |
| insuranceRepairAuthorizations | `/insurance-repair-authorizations` | insurance | read-only | 4 | 5 | 4 |
| insuranceClaimSupplements | `/insurance-claim-supplements` | insurance | read-only | 2 | 4 | 4 |
| insuranceProviders | `/insurance-providers` | insurance | yes | 4 | 6 | 3 |
| loanContracts | `/loan-contracts` | insurance | read-only | 2 | 5 | 2 |
| loanRepayments | `/loan-repayments` | insurance | read-only | 1 | 5 | 2 |
| equipmentWarranties | `/equipment-warranties` | accounting | yes | 3 | 5 | 2 |
| notifications | `/notifications` | dashboard | yes | 2 | 4 | 2 |
| dashboardWidgets | `/dashboard-widgets` | dashboard | read-only | 1 | 2 | 1 |
| partsNetworkMembers | `/parts-network/members` | network | yes | 4 | 7 | 2 |
| partsNetworkRequests | `/parts-network/requests` | network | yes | 5 | 7 | 4 |
| partsNetworkQuotations | `/parts-network/quotations` | network | yes | 2 | 6 | 4 |
| partsNetworkOrders | `/parts-network/orders` | network | yes | 4 | 7 | 4 |
| employees | `/employees` | hr | yes | 4 | 5 | 2 |
| payrollRuns | `/payroll/runs` | hr | yes | 2 | 4 | 2 |
| payrollLines | `/payroll/lines` | hr | yes | 1 | 3 | 2 |
| timesheets | `/timesheets` | hr | yes | 1 | 4 | 2 |
| leaveRequests | `/leave-requests` | hr | yes | 2 | 4 | 3 |
| trainingCourses | `/training/courses` | hr | yes | 3 | 6 | 2 |
| trainingEnrolments | `/training/enrolments` | hr | yes | 2 | 5 | 3 |
| aiAgents | `/ai/agents` | ai | read-only | 3 | 3 | 1 |
| conversations | `/ai/conversations` | ai | read-only | 2 | 3 | 0 |
| supportTickets | `/support-tickets` | callcenter | read-only | 2 | 4 | 2 |
| obdDevices | `/diagnostics/devices` | jobcards | read-only | 4 | 3 | 2 |
| obdReadings | `/diagnostics/readings` | jobcards | read-only | 2 | 3 | 4 |
| dtcCodes | `/kb/dtc` | jobcards | read-only | 2 | 2 | 2 |
| oemTools | `/integrations/oem-tools` | settings | read-only | 3 | 3 | 1 |
| integrations | `/integrations` | settings | read-only | 2 | 2 | 2 |
| kbProcedures | `/kb/procedures` | jobcards | read-only | 4 | 4 | 2 |
| approvalLines | `/approvals/lines` | approvals | read-only | 1 | 1 | 2 |
| diagStages | `/diagnostics/stages` | jobcards | read-only | 2 | 1 | 1 |
| diagFindings | `/diagnostics/findings` | jobcards | read-only | 2 | 2 | 2 |
| diagParts | `/diagnostics/parts` | jobcards | read-only | 2 | 1 | 1 |
| diagLabour | `/diagnostics/labour` | jobcards | read-only | 1 | 1 | 0 |
| diagCopies | `/diagnostics/copies` | jobcards | read-only | 1 | 1 | 1 |
| suppliers | `/procurement/suppliers` | procurement | yes | 4 | 4 | 1 |
| requisitions | `/procurement/requisitions` | procurement | read-only | 3 | 6 | 2 |
| purchaseOrders | `/procurement/purchase-orders` | procurement | read-only | 2 | 6 | 3 |
| vinDecodes | `/vin/decodes` | vehicles | read-only | 3 | 2 | 3 |
| towProviders | `/towing/providers` | jobcards | yes | 2 | 3 | 1 |
| towTrucks | `/towing/trucks` | jobcards | yes | 2 | 3 | 3 |
| towRequests | `/towing/requests` | jobcards | yes | 5 | 4 | 5 |
| estimateVideos | `/estimate-videos` | estimates | read-only | 1 | 1 | 1 |
| documentTemplates | `/document-templates` | admin | yes | 2 | 6 | 3 |
| documents | `/documents` | admin | yes | 2 | 4 | 4 |
| franchiseUnits | `/franchise/units` | admin | yes | 2 | 6 | 1 |
| workshopTools | `/workshop-tools` | inventory | yes | 4 | 6 | 4 |
| workshopToolCheckouts | `/workshop-tool-checkouts` | inventory | read-only | 2 | 2 | 3 |
| salesPlaybookEntries | `/sales-playbook` | crm | yes | 2 | 4 | 3 |
| callLogs | `/call-logs` | callcenter | yes | 7 | 8 | 9 |
| supplierBills | `/accounting/supplier-bills` | accounting | read-only | 3 | 7 | 3 |
| timeClockEntries | `/time-clock/entries` | timeclock | read-only | 2 | 5 | 3 |
| staffSchedules | `/staff-schedules` | technicians | yes | 3 | 4 | 3 |
| performanceCriteria | `/performance/criteria` | hr | yes | 3 | 3 | 1 |
| performanceReviews | `/performance-reviews` | performance | yes | 2 | 4 | 3 |
| automatedReordering | `/inventory/reorder-rules` | inventory | yes | 3 | 6 | 1 |
| shipments | `/procurement/shipments` | procurement | yes | 4 | 6 | 2 |
| partsNetworkQuotes | `/procurement/network-quotes` | procurement | yes | 3 | 6 | 2 |
| purchaseTasks | `/procurement/tasks` | procurement | yes | 2 | 5 | 3 |
| vendorSupplierPortal | `/portal/suppliers` | portalsupplier | read-only | 4 | 4 | 1 |
| budgetManagement | `/finance/budgets` | accounting | yes | 2 | 5 | 2 |
| capitalManagement | `/finance/capital-assets` | accounting | yes | 3 | 5 | 2 |
| cashFlowStatement | `/finance/cash-flow` | accounting | yes | 3 | 4 | 1 |
| lossAccount | `/finance/loss-entries` | accounting | yes | 3 | 5 | 1 |
| profitAnalysis | `/bi/profit-analysis` | execreports | yes | 1 | 4 | 1 |
| businessHeatmaps | `/bi/heatmaps` | execreports | yes | 3 | 4 | 1 |
| businessIntelligence | `/bi/insights` | execreports | yes | 2 | 5 | 2 |
| businessIntelligenceDashboard | `/bi/dashboard-widgets` | execreports | yes | 1 | 4 | 1 |
| kPIDashboard | `/bi/kpi-snapshots` | execreports | yes | 2 | 5 | 2 |
| portalActivity | `/portal/activity` | dashboard | yes | 4 | 4 | 1 |
| procurementReports | `/procurement/reports` | procurement | yes | 1 | 4 | 1 |
| clientProfiles | `/customer/profiles` | portalcustomer | yes | 4 | 4 | 1 |
| clientReminders | `/customer/reminders` | portalcustomer | yes | 3 | 5 | 2 |
| clientReviewChat | `/customer/reviews` | portalcustomer | yes | 3 | 3 | 1 |
| customerLtv | `/customer/ltv` | customers | yes | 2 | 6 | 2 |
| isoQuality | `/quality/iso` | jobcards | yes | 3 | 5 | 2 |
| qualityControl | `/quality/control` | jobcards | yes | 3 | 5 | 1 |
| technicianPerformance | `/technician/performance` | technicians | yes | 2 | 5 | 1 |
| technicianDocs | `/technician/docs` | technicians | yes | 3 | 4 | 2 |
| technicianParts | `/technician/parts` | technicians | yes | 3 | 4 | 1 |
| technicianSoftware | `/technician/software` | technicians | yes | 2 | 5 | 2 |
| complianceManagement | `/compliance/management` | admin | yes | 3 | 5 | 2 |
| environmentalCompliance | `/compliance/environmental` | admin | yes | 3 | 5 | 2 |
| contractManagement | `/accounting/contracts` | accounting | yes | 2 | 5 | 2 |
| dynamicPricing | `/parts/dynamic-pricing` | inventory | yes | 2 | 4 | 2 |
| emergingTechnologies | `/emerging/technologies` | ai | yes | 2 | 5 | 3 |
| equipmentCalibration | `/compliance/equipment-calibration` | admin | yes | 3 | 5 | 1 |
| intelligentPriceOptimizer | `/ai/price-optimizer` | ai | yes | 2 | 5 | 1 |
| nextGenTechnologies | `/emerging/next-gen` | ai | yes | 2 | 5 | 3 |
| partnersCurrentAccount | `/accounting/partners-account` | accounting | yes | 2 | 5 | 2 |
| partsMarketplace | `/parts/marketplace` | inventory | yes | 4 | 5 | 2 |
| portalCommunications | `/portals/communications` | dashboard | yes | 3 | 6 | 2 |
| safetyIncidents | `/compliance/safety-incidents` | admin | yes | 3 | 6 | 3 |
| workflowBuilder | `/admin/workflow-builder` | admin | yes | 2 | 5 | 2 |
| partsAvailability | `/parts/availability` | inventory | yes | 3 | 5 | 1 |
