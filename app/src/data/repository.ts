/** The seam between screens and their data.
 *
 *  Screens never import the mock tables directly — they go through a
 *  `Repository`. Swapping the fixtures for the REST API in `API_ENDPOINTS.md`
 *  is then a matter of setting `VITE_API_URL`, and no screen has to move. That
 *  is the whole point of this file: the shape below is the contract, and both
 *  implementations satisfy it.
 *
 *  Money crossing this boundary is already formatted by the server. A row also
 *  carries the underlying halalas (`totalHalalas`, `amountHalalas`, …) for the
 *  rare case a screen needs to compare two amounts — but a total a screen
 *  computes is a display convenience, never a value the server will accept
 *  back.
 */

/* The implementation lives in `./repository/`, cut along the section markers
 * this file always had and kept in its original order; this module is the one
 * public path to it. Every screen, hook and test imports `@/data/repository`,
 * and `scripts/build-registry.mjs` credits a screen as data-backed by that
 * import (and reads this file plus every file in `./repository/` as one text).
 *
 * Runtime dependencies inside the directory run one way — types and row shapes
 * first, then mock/http, the API factories, `active.ts` (which owns `API_URL`
 * and the backend choice), and the accessor slices after it — so module
 * initialization never meets an uninitialized binding. Type-only imports may
 * point either way; they are erased.
 *
 * A slice re-exported by name rather than with `export *` also exports
 * helpers its siblings need (`request`, `buildUrl`, …) that were private to
 * this module before the split; they stay out of the public surface. */
export * from './repository/types'
export type {
  AppointmentRow,
  ServiceCatalogRow,
  ArrivalSignoffRow,
  BankStatementRow,
  BranchRow,
  CannedJobRow,
  CustomerRow,
  DashboardWidgetPrefRow,
  DeclinedJobRow,
  DeliverySignoffChecklist,
  DeliverySignoffRow,
  EmployeeRow,
  EquipmentWarrantyRow,
  EstimateRow,
  FeedbackRow,
  GatePassRow,
  InspectionAnnotation,
  InspectionFindingReviewStatus,
  InspectionFindingRow,
  InspectionMeasurement,
  InspectionMediaRow,
  InsuranceClaimRow,
  InsurancePolicyRow,
  InvoiceRow,
  LeaveRequestRow,
  LoanContractRow,
  LoanRepaymentRow,
  NotificationRow,
  ObdReadingRow,
  PartRow,
  PartsNetworkMemberRow,
  PartsNetworkOrderRow,
  PartsNetworkQuotationRow,
  PartsNetworkRequestRow,
  PayrollLineRow,
  PayrollRunRow,
  PurchaseOrderLineRow,
  PurchaseOrderRow,
  ReorderRuleRow,
  RequisitionLineRow,
  RequisitionRow,
  SavedReportRow,
  SupplierRow,
  SupportTicketRow,
  TimeClockEntryRow,
  TimesheetRow,
  TrainingCourseRow,
  TrainingEnrolmentRow,
  VehicleRow,
  WarehouseZoneRow,
  InsuranceCaseSummary,
  InsuranceRepairAuthorizationRow,
  InsuranceClaimSupplementRow,
  InsuranceAuthorizationInput,
  InsuranceSupplementInput,
  InsuranceSupplementRespondInput,
  InsuranceIncidentRow,
  InsuranceProviderRow,
} from './repository/rows'
export * from './repository/rows-repair-cases'
export * from './repository/rows-blk013'
export * from './repository/collections'
/* `./repository/mock` is deliberately NOT re-exported here.
 *
 * It was, and because a re-export makes the module statically reachable from
 * this one, Rollup kept the whole fixture backend — and `data/generated/tables.ts`
 * with it — in the entry chunk of every build, live ones included. Measured on
 * `SALIS_BUILD_KIND=test`, dropping this one block took the entry from 309.1 kB
 * to 273.5 kB against a 300 kB budget. Nothing in `src/` outside the fixture
 * module itself reads those tables at runtime; every other importer uses them
 * in `typeof T.X` positions, which TypeScript erases.
 *
 * So the fixtures are reached two ways now, neither of them through this file:
 * screens get them from `repository`, which is the deferred handle in
 * `./repository/deferred-fixtures` when `VITE_API_URL` is unset, loading the
 * rows in their own async chunk on the first collection call; and the tests
 * that arrange rows import `mockRepository`, `seedFixtureRows` and
 * `removeFixtureRows` from `@/data/repository/mock` directly. Adding any of
 * them back to this barrel puts the tables back on first paint and fails
 * `check-bundle`. */
export { deferredFixtureRepository } from './repository/deferred-fixtures'
export {
  apiUrl,
  createHttpRepository,
  getAccessToken,
  request,
  setAccessTokenProvider,
  type RequestOptions,
} from './repository/http'
export {
  createApprovalLinksApi,
  createAuditLogApi,
  createCrmReports,
  createDiagnosticsApi,
  createEstimateOtpApi,
  createFinanceReports,
  createHistoryApi,
  createOrganizationApi,
  createPublicEstimateApi,
  createWorkshopReports,
} from './repository/apis-core'
export type {
  ApprovalLinkIssued,
  ApprovalLinkDeliveryOutcome,
  PublicQuote,
  ApprovalLinksApi,
  AuditLogApi,
  AuditLogEntry,
  AuditLogQuery,
  CrmReportsApi,
  DiagnosticsApi,
  EntityHistory,
  EstimateOtpApi,
  FeedbackSummary,
  FinanceReportsApi,
  HistoryApi,
  HistoryEntry,
  IntegrationStatus,
  InvoiceSummary,
  NetIncomeByYear,
  NetIncomeYear,
  ObdCommandResult,
  OrgTaxProfile,
  OrganizationApi,
  PublicEstimate,
  PublicEstimateFinding,
  PublicEstimateApi,
  PublicOtpRequested,
  PublicOtpVerified,
  PublicSignInput,
  PublicSignResult,
  ReportRange,
  SodConflict,
  StaffTime,
  TaxReturn,
  TimesheetSummary,
  TrialBalance,
  TrialBalanceAccount,
  WorkshopReport,
  WorkshopReportsApi,
} from './repository/apis-core'
export * from './repository/apis-lifecycle'
export * from './repository/apis-repair-cases'
export * from './repository/active'
export type { AccountingSettings, AccountingSettingsApi, AccountingSettingsRole } from './repository/apis-accounting-settings'
export * from './repository/ai'
export * from './repository/accessors'
export * from './repository/apis-finance-portal'
export * from './repository/apis-invoice-defaults'
export * from './repository/apis-fleet-portal'
export * from './repository/apis-customer'
export * from './repository/apis-data-import'
export * from './repository/apis-card-payments'
export * from './repository/apis-card-accounts'
export * from './repository/apis-customer-work'
export * from './repository/apis-promotions'
export * from './repository/apis-workshop-floor'
export * from './repository/apis-job-totals'
export * from './repository/apis-job-notes'
export * from './repository/apis-repair-guides'
export * from './repository/apis-branding'
/* -- OC-03: PDPL consent register, data-subject requests, erasure -- */
export * from './repository/apis-pdpl'
/* -- F-226: per-user language/theme following the account across devices -- */
export * from './repository/apis-user-preferences'
export * from './repository/apis-approvals'
export * from './repository/apis-segments'
export * from './repository/apis-vehicle'
export * from './repository/apis-document-verification'
export * from './repository/apis-document-expiry'
export * from './repository/apis-fuel'
export * from './repository/apis-blk013'
/* -- finance F2-07: manual journal entries, reversals and the period lock -- */
export * from './repository/apis-ledger'
export * from './repository/apis-time-clock'
/* ── V5-01: business registration and verification states ──
 *
 *  Deliberately NOT re-exported here. `repository.ts` is reached from the
 *  entry chunk, which `check-bundle` holds to 300 kB and which every first
 *  paint downloads; the registration client is needed by two lazily loaded
 *  admin screens and nothing else, so they import
 *  `@/data/repository/apis-registration` directly and it lands in their chunk
 *  instead of everybody's. The types and the two clients live there.
 *  ── end V5-01 ── */
/* OC-07's client is deliberately NOT re-exported here. `repository.ts` is in
 * the entry chunk, so anything it re-exports is downloaded on every first
 * paint — and the impersonation client is reached from one lazily loaded
 * admin screen. `ImpersonationPanel` imports `./repository/apis-oc07`
 * directly, which keeps it in that screen's chunk where it belongs.
 * `check-bundle` is the gate that cares; the entry budget is the one cost no
 * route can avoid. */
/* ── V5-03: the Integration Center ── */
export * from './repository/apis-integration-center'
export * from './repository/apis-finance'
export * from './repository/apis-parts-catalog'
export * from './repository/apis-parts-flow'
export * from './repository/apis-fleet-flow'
export * from './repository/apis-insurance-flow'
