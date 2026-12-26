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

**Status:** GENERATED · **Sources as of:** 2026-12-26

Covers: the collection registry, the generic router, query contract, presentation, soft delete, the repository seam.

## One description, many routes

`server/src/registry.ts` describes each of the 140 collections once. `server/src/routes/collections.ts` generates 768 endpoints from those descriptions — list, export, detail, and for the 73 writable ones create, update, delete, bulk-update and bulk-delete.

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

`DELETE` sets `deleted_at`; the row stays. 276 tables carry the column and the generic router filters on it. A hard delete is not exposed through the API at all.

## Collections

| Collection | Path | Module | Writable | Search | Sortable | Filterable |
| --- | --- | --- | --- | --- | --- | --- |
| fuelLogs | `/fuel-logs` | vehicles | read-only | 3 | 5 | 3 |
| paymentMethodLines | `/accounting/payment-method-lines` | accounting | yes | 3 | 3 | 5 |
| accountPayments | `/accounting/payments` | accounting | read-only | 2 | 3 | 6 |
| serviceBays | `/service-bays` | jobcards | yes | 3 | 4 | 2 |
| workshopPhotos | `/workshop-photos` | jobcards | read-only | 1 | 1 | 5 |
| checklistTemplates | `/checklist-templates` | jobcards | yes | 2 | 2 | 1 |
| vehicleChecklists | `/vehicle-checklists` | jobcards | read-only | 2 | 3 | 4 |
| vehicleWalkarounds | `/vehicle-walkarounds` | jobcards | read-only | 2 | 2 | 3 |
| tyreSets | `/tyre-sets` | vehicles | yes | 2 | 3 | 3 |
| tyres | `/tyres` | vehicles | yes | 3 | 3 | 3 |
| tyreMeasurements | `/tyre-measurements` | vehicles | read-only | 1 | 1 | 2 |
| storageSlots | `/storage-slots` | vehicles | yes | 2 | 4 | 2 |
| storedItems | `/stored-items` | vehicles | read-only | 1 | 3 | 5 |
| loanerVehicles | `/loaner-vehicles` | vehicles | yes | 3 | 4 | 1 |
| loanerAgreements | `/loaner-agreements` | vehicles | read-only | 2 | 4 | 4 |
| odometerReadings | `/odometer-readings` | vehicles | read-only | 1 | 3 | 4 |
| partWarranties | `/part-warranties` | jobcards | read-only | 5 | 4 | 5 |
| partWarrantyClaims | `/part-warranty-claims` | procurement | read-only | 3 | 3 | 4 |
| branches | `/branches` | dashboard | yes | 2 | 3 | 2 |
| customers | `/customers` | customers | yes | 3 | 5 | 3 |
| vehicles | `/vehicles` | vehicles | yes | 4 | 5 | 2 |
| vehicleParties | `/vehicle-parties` | vehicles | yes | 1 | 3 | 5 |
| drivers | `/drivers` | vehicles | yes | 4 | 4 | 2 |
| fleets | `/fleets` | customers | yes | 2 | 5 | 2 |
| services | `/services` | jobcards | read-only | 1 | 2 | 0 |
| jobs | `/jobs` | jobcards | yes | 3 | 5 | 7 |
| appointments | `/appointments` | appointments | yes | 6 | 5 | 4 |
| serviceCatalog | `/service-catalog` | appointments | yes | 2 | 2 | 0 |
| appointmentSeries | `/appointment-series` | appointments | read-only | 5 | 4 | 4 |
| estimates | `/estimates` | estimates | read-only | 3 | 5 | 2 |
| cannedJobs | `/canned-jobs` | estimates | read-only | 2 | 3 | 2 |
| declinedJobs | `/declined-jobs` | estimates | yes | 3 | 5 | 5 |
| inspectionFindings | `/inspection-findings` | jobcards | yes | 2 | 2 | 4 |
| inspectionMedia | `/inspection-media` | jobcards | yes | 0 | 1 | 4 |
| arrivalSignoffs | `/arrival-signoffs` | jobcards | read-only | 0 | 1 | 1 |
| deliverySignoffs | `/delivery-signoffs` | jobcards | yes | 0 | 1 | 1 |
| gatePasses | `/gate-passes` | jobcards | read-only | 4 | 3 | 2 |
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
| chartOfAccounts | `/accounting/coa` | accounting | yes | 3 | 3 | 5 |
| accountGroups | `/accounting/account-groups` | accounting | yes | 3 | 2 | 1 |
| accountJournals | `/accounting/journals` | accounting | yes | 3 | 3 | 3 |
| journalEntries | `/accounting/journal-entries` | accounting | read-only | 3 | 4 | 1 |
| paymentTerms | `/accounting/payment-terms` | accounting | yes | 2 | 2 | 1 |
| accountTaxes | `/accounting/taxes` | accounting | yes | 3 | 4 | 3 |
| taxGrids | `/accounting/tax-grids` | accounting | read-only | 3 | 3 | 1 |
| partners | `/partners` | customers | yes | 7 | 4 | 6 |
| expenses | `/accounting/expenses` | expenses | read-only | 3 | 4 | 2 |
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
| repairCases | `/repair-cases` | insurance | read-only | 8 | 5 | 5 |
| repairCaseLines | `/repair-case-lines` | insurance | read-only | 1 | 2 | 2 |
| repairCasePhotos | `/repair-case-photos` | insurance | read-only | 1 | 1 | 2 |
| repairCaseDecisions | `/repair-case-decisions` | insurance | read-only | 2 | 1 | 2 |
| loanContracts | `/loan-contracts` | insurance | read-only | 2 | 5 | 2 |
| loanRepayments | `/loan-repayments` | insurance | read-only | 1 | 5 | 2 |
| equipmentWarranties | `/equipment-warranties` | accounting | yes | 3 | 5 | 2 |
| notifications | `/notifications` | dashboard | yes | 2 | 4 | 2 |
| dashboardWidgets | `/dashboard-widgets` | dashboard | read-only | 1 | 2 | 1 |
| partsNetworkMembers | `/parts-network/members` | network | yes | 4 | 7 | 2 |
| partsNetworkRequests | `/parts-network/requests` | network | yes | 5 | 7 | 4 |
| partsNetworkQuotations | `/parts-network/quotations` | network | yes | 2 | 7 | 4 |
| partsNetworkOrders | `/parts-network/orders` | network | yes | 4 | 7 | 4 |
| employees | `/employees` | hr | yes | 4 | 5 | 2 |
| payrollRuns | `/payroll/runs` | hr | yes | 2 | 4 | 2 |
| payrollLines | `/payroll/lines` | hr | yes | 1 | 3 | 2 |
| timesheets | `/timesheets` | hr | yes | 1 | 4 | 2 |
| leaveRequests | `/leave-requests` | hr | yes | 2 | 4 | 3 |
| trainingCourses | `/training/courses` | hr | yes | 3 | 6 | 2 |
| trainingEnrolments | `/training/enrolments` | hr | yes | 2 | 5 | 3 |
| complianceObligations | `/compliance/obligations` | compliance | yes | 5 | 6 | 2 |
| qualityNonconformities | `/quality/nonconformities` | quality | yes | 4 | 6 | 3 |
| wasteDisposals | `/environment/waste-disposals` | compliance | yes | 3 | 6 | 4 |
| safetyIncidents | `/safety/incidents` | safety | yes | 4 | 5 | 3 |
| calibrationEquipment | `/quality/calibration/equipment` | quality | yes | 5 | 5 | 2 |
| calibrationRecords | `/quality/calibration/records` | quality | yes | 3 | 4 | 2 |
| contracts | `/contracts` | accounting | yes | 3 | 8 | 3 |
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
| diagStages | `/diagnostics/stages` | jobcards | read-only | 2 | 1 | 2 |
| diagFindings | `/diagnostics/findings` | jobcards | read-only | 2 | 2 | 3 |
| diagParts | `/diagnostics/parts` | jobcards | read-only | 2 | 1 | 2 |
| diagLabour | `/diagnostics/labour` | jobcards | read-only | 1 | 1 | 1 |
| diagCopies | `/diagnostics/copies` | jobcards | read-only | 1 | 1 | 2 |
| suppliers | `/procurement/suppliers` | procurement | yes | 4 | 4 | 1 |
| requisitions | `/procurement/requisitions` | procurement | read-only | 3 | 6 | 2 |
| purchaseOrders | `/procurement/purchase-orders` | procurement | read-only | 2 | 6 | 3 |
| reorderRules | `/reorder-rules` | inventory | yes | 1 | 4 | 3 |
| vinDecodes | `/vin/decodes` | vehicles | read-only | 3 | 2 | 3 |
| towProviders | `/towing/providers` | jobcards | yes | 2 | 3 | 1 |
| towTrucks | `/towing/trucks` | jobcards | yes | 2 | 3 | 3 |
| towRequests | `/towing/requests` | jobcards | yes | 5 | 4 | 5 |
| estimateVideos | `/estimate-videos` | estimates | read-only | 1 | 1 | 1 |
| documentTemplates | `/document-templates` | admin | yes | 2 | 6 | 3 |
| documents | `/documents` | admin | yes | 2 | 4 | 4 |
| franchiseUnits | `/franchise/units` | admin | yes | 2 | 6 | 1 |
| workshopTools | `/workshop-tools` | inventory | yes | 4 | 8 | 4 |
| workshopToolCheckouts | `/workshop-tool-checkouts` | inventory | read-only | 2 | 2 | 3 |
| workshopToolRequests | `/workshop-tool-requests` | inventory | read-only | 3 | 4 | 3 |
| salesPlaybookEntries | `/sales-playbook` | crm | yes | 2 | 4 | 3 |
| emergingTechnologies | `/emerging-technologies` | ai | read-only | 2 | 2 | 2 |
| nextGenTechnologies | `/next-gen-technologies` | ai | read-only | 2 | 2 | 2 |
| qualityControl | `/quality-control` | jobcards | read-only | 2 | 2 | 2 |
| workflowBuilder | `/workflow-builder` | aiadmin | yes | 1 | 2 | 2 |
| workflowDefinitions | `/workflow-definitions` | ai | yes | 1 | 3 | 1 |
| callLogs | `/call-logs` | callcenter | yes | 7 | 8 | 9 |
| supplierBills | `/accounting/supplier-bills` | accounting | read-only | 3 | 7 | 3 |
| timeClockEntries | `/time-clock/entries` | timeclock | read-only | 2 | 5 | 3 |
| staffSchedules | `/staff-schedules` | technicians | yes | 3 | 4 | 3 |
| performanceCriteria | `/performance/criteria` | hr | yes | 3 | 3 | 1 |
| performanceReviews | `/performance-reviews` | performance | yes | 2 | 4 | 3 |
| rbacMatrix | `/admin/rbac-matrix` | admin | yes | 2 | 3 | 2 |
