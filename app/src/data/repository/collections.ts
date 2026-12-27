import * as T from '../generated/tables'
import type {
  CalibrationEquipmentRow,
  CalibrationRecordRow,
  ComplianceObligationRow,
  ContractRow,
  NonconformityRow,
  SafetyIncidentRow,
  WasteDisposalRow,
} from '../compliance-types'
import type { Collection } from './types'
import type { RepairCaseRow } from './rows-repair-cases'
import type { TechnicianSkill } from '@contract'
import type {
  AccountGroupRow,
  AccountJournalRow,
  AccountPaymentRow,
  AccountRow,
  AccountTaxRow,
  JournalEntryRow,
  PartnerRow,
  PaymentMethodLineRow,
  PaymentTermRow,
} from './rows-accounts'
import type { EntityMeta } from './types'
import type {
  AppointmentRow,
  ServiceCatalogRow,
  ArrivalSignoffRow,
  BankStatementRow,
  BranchRow,
  CannedJobRow,
  CustomerRow,
  DashboardWidgetPrefRow,
  DeclinedJobRow,
  DeliverySignoffRow,
  DriverRow,
  EmployeeRow,
  EquipmentWarrantyRow,
  EstimateRow,
  FeedbackRow,
  FuelLogRow,
  GatePassRow,
  InspectionFindingRow,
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
  PurchaseOrderRow,
  ReorderRuleRow,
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
  WithMeta,
  InsuranceIncidentRow,
  InsuranceProviderRow,
} from './rows'
import type {
  CallLogRow,
  ChecklistTemplateRow,
  LoanerAgreementRow,
  LoanerVehicleRow,
  OdometerReadingRow,
  PartWarrantyClaimRow,
  PartWarrantyRow,
  ServiceBayRow,
  StorageSlotRow,
  StoredItemRow,
  TyreMeasurementRow,
  TyreRow,
  TyreSetRow,
  VehicleChecklistRow,
  VehiclePartyRow,
  VehicleWalkaroundRow,
  WorkshopPhotoRow,
} from './rows-blk013'
import type {
  DocumentRow,
  DocumentTemplateRow,
  EstimateVideoRow,
  FranchiseUnitRow,
  OemToolRow,
  SalesPlaybookEntryRow,
  TowProviderRow,
  TowRequestRow,
  TowTruckRow,
  VinDecodeRow,
  WorkshopToolCheckoutRow,
  WorkshopToolRequestRow,
  WorkshopToolRow,
} from './apis-vehicle'
import type {
  PerformanceCriterionRow,
  PerformanceReviewRow,
  StaffScheduleRow,
  SupplierBillRow,
} from './apis-blk013'

/* BLK-013 wave 2 · pack AH1: no-backend screens */
export interface EmergingTechnologyRow extends EntityMeta {
  id: string
  name: string
  nameAr: string
  category?: string
  status?: string
  recordCount?: number
  integrationStatus?: string
}

export interface NextGenTechnologyRow extends EntityMeta {
  id: string
  name: string
  nameAr: string
  category?: string
  status?: string
  recordCount?: number
  integrationStatus?: string
}

/** One check, as a recorded QC attempt holds it: the key, the label the
 *  inspector saw, and whether the item passed. The server writes the
 *  checklist it was given, one entry per item on the garage's list. */
export interface QcChecklistEntry {
  key: string
  label: string
  labelAr?: string
  passed: boolean
  note?: string
}

export interface QualityControlRow extends EntityMeta {
  id: string
  jobCardId: string
  status: string
  passed: boolean
  /** The decision itself: `pass` or `return`. `status` is the server's word
   *  for the same thing (`passed` / `returned`). */
  result?: string
  /** What was checked, as the inspector saw it. */
  checklist?: QcChecklistEntry[]
  inspectedBy?: string
  /** Who that is, by name; null when the person is gone. */
  inspectedByName?: string | null
  inspectedAt?: string
  /** The road test: metres driven, and the odometer after it. Null when none
   *  was recorded. */
  roadTestM?: number | null
  odometerAfterKm?: number | null
  notes?: string
}

/** One step of an approval chain, as `workflowStep` in the contract pins it. */
export interface WorkflowStepRow {
  key: string
  title: string
  titleAr?: string
  approverRole: string
}

export interface WorkflowBuilderRow extends EntityMeta {
  id: string
  title: string
  nameAr: string
  description?: string
  status?: string
  /** `''` when the definition names no subject; today only `requisition`. */
  appliesTo?: string
  /** Stored as written; only a chain of `WorkflowStepRow` is runnable. */
  steps?: readonly unknown[]
  stepCount?: number
  runnable?: boolean
  notRunnableReason?: string
  runCount?: number
}

/** One step of a canvas document, as the Workflow Builder draws it. The
 *  definition JSON is deliberately schemaless on the server; this is the shape
 *  the builder writes today. */
export interface WorkflowDefinitionStep {
  icon: string
  label: string
}

/** A Workflow Builder canvas document (D-26, `workflow-definitions`): the
 *  save-anything store beside the runnable `workflowBuilder` chains. The
 *  server round-trips `definition` exactly, so what a reload lists back is
 *  what was edited. */
export interface WorkflowDefinitionRow extends EntityMeta {
  id: string
  name: string
  desc: string
  description: string
  status: string
  definition: { steps?: WorkflowDefinitionStep[] } & Record<string, unknown>
}
/* end */

/* One slice of `../repository.ts`, the module every importer uses. The
 * `Repository` contract, `CollectionKey` and `ENDPOINTS`. */

/** A technician. `jobs` is their open job cards, counted by the server; null
 *  when the reader may not see this person's cards. */
export type TechnicianRow = WithMeta<Omit<(typeof T.TECHS)[number], 'jobs'>> & {
  jobs: number | null
  active?: boolean
  skills?: TechnicianSkill[]
}

export interface Repository {
  branches: Collection<BranchRow>
  vehicles: Collection<VehicleRow>
  /* ── MM-04: the fuel log ── */
  fuelLogs: Collection<FuelLogRow>
  /* ── end MM-04 ── */
  /* ── MM-01: the driver master record ── */
  drivers: Collection<DriverRow>
  /* ── end MM-01 ── */
  invoices: Collection<InvoiceRow>
  invoiceLines: Collection<WithMeta<(typeof T.INVOICE_LINES)[number]>>
  invoicePayments: Collection<WithMeta<(typeof T.INVOICE_PAYMENTS)[number]>>
  jobs: Collection<
    WithMeta<(typeof T.JOBS)[number]> & {
      assignedTechName?: string | null
      /** The linked records; null on a card opened with a name or label only. */
      customerId?: string | null
      vehicleId?: string | null
    }
  >
  appointments: Collection<AppointmentRow>
  estimates: Collection<EstimateRow>
  declinedJobs: Collection<DeclinedJobRow>
  inspectionFindings: Collection<InspectionFindingRow>
  inspectionMedia: Collection<InspectionMediaRow>
  arrivalSignoffs: Collection<ArrivalSignoffRow>
  deliverySignoffs: Collection<DeliverySignoffRow>
  gatePasses: Collection<GatePassRow>
  cannedJobs: Collection<CannedJobRow>
  customers: Collection<CustomerRow>
  fleets: Collection<WithMeta<(typeof T.FLEETS)[number]>>
  parts: Collection<PartRow>
  warehouseZones: Collection<WarehouseZoneRow>
  /* `active` is the server's answer to "is this person still here". The
   *  `technicians` table has no status column, so it is read from the staff
   *  account behind the row (`server/src/registry/domains/team.ts`). Optional:
   *  a fixture row carries no account and no flag, and a server that predates
   *  the field sends none either - the roster itself is then the list of
   *  people working here. */
  technicians: Collection<TechnicianRow>
  services: Collection<WithMeta<(typeof T.SERVICES)[number]>>
  serviceCatalog: Collection<ServiceCatalogRow>
  leads: Collection<WithMeta<(typeof T.LEADS)[number]>>
  opportunities: Collection<WithMeta<(typeof T.OPPORTUNITIES)[number]>>
  campaigns: Collection<WithMeta<(typeof T.CAMPAIGNS)[number]>>
  segments: Collection<WithMeta<(typeof T.SEGMENTS)[number]>>
  crmTasks: Collection<WithMeta<(typeof T.CRM_TASKS)[number]>>
  feedback: Collection<FeedbackRow>
  chartOfAccounts: Collection<AccountRow>
  accountGroups: Collection<AccountGroupRow>
  journalEntries: Collection<JournalEntryRow>
  /* finance F1-03, read on Configuration since F1-09 */
  accountJournals: Collection<AccountJournalRow>
  /* finance F1-05 */
  paymentTerms: Collection<PaymentTermRow>
  /* finance F1-06 */
  accountTaxes: Collection<AccountTaxRow>
  partners: Collection<PartnerRow>
  /* finance F1-07 */
  paymentMethodLines: Collection<PaymentMethodLineRow>
  accountPayments: Collection<AccountPaymentRow>
  expenses: Collection<WithMeta<(typeof T.EXPENSES_DATA)[number]>>
  bankStatements: Collection<BankStatementRow>
  savedReports: Collection<SavedReportRow>
  insurancePolicies: Collection<InsurancePolicyRow>
  insuranceClaims: Collection<InsuranceClaimRow>
  insuranceIncidents: Collection<InsuranceIncidentRow>
  insuranceProviders: Collection<InsuranceProviderRow>
  repairCases: Collection<RepairCaseRow>
  loanContracts: Collection<LoanContractRow>
  loanRepayments: Collection<LoanRepaymentRow>
  employees: Collection<EmployeeRow>
  payrollRuns: Collection<PayrollRunRow>
  payrollLines: Collection<PayrollLineRow>
  timesheets: Collection<TimesheetRow>
  leaveRequests: Collection<LeaveRequestRow>
  trainingCourses: Collection<TrainingCourseRow>
  trainingEnrolments: Collection<TrainingEnrolmentRow>
  suppliers: Collection<SupplierRow>
  requisitions: Collection<RequisitionRow>
  purchaseOrders: Collection<PurchaseOrderRow>
  reorderRules: Collection<ReorderRuleRow>
  equipmentWarranties: Collection<EquipmentWarrantyRow>
  notifications: Collection<NotificationRow>
  dashboardWidgets: Collection<DashboardWidgetPrefRow>
  partsNetworkMembers: Collection<PartsNetworkMemberRow>
  partsNetworkRequests: Collection<PartsNetworkRequestRow>
  partsNetworkQuotations: Collection<PartsNetworkQuotationRow>
  partsNetworkOrders: Collection<PartsNetworkOrderRow>
  receipts: Collection<WithMeta<(typeof T.RECEIPTS)[number]>>
  departments: Collection<WithMeta<(typeof T.DEPARTMENTS)[number]>>
  aiAgents: Collection<WithMeta<(typeof T.AI_AGENTS)[number]>>
  conversations: Collection<WithMeta<(typeof T.CONVERSATIONS)[number]>>
  obdDevices: Collection<WithMeta<(typeof T.OBD_DEVICES)[number]>>
  supportTickets: Collection<SupportTicketRow>
  obdReadings: Collection<ObdReadingRow>
  dtcCodes: Collection<WithMeta<(typeof T.DTC_CODES)[number]>>
  oemTools: Collection<OemToolRow>
  integrations: Collection<WithMeta<(typeof T.SYS_INTEGRATIONS)[number]>>
  kbProcedures: Collection<WithMeta<(typeof T.KB_PROCEDURES)[number]>>
  approvalLines: Collection<WithMeta<(typeof T.APPROVAL_LINES)[number]>>
  diagStages: Collection<WithMeta<(typeof T.DIAG_STAGES)[number]>>
  diagFindings: Collection<WithMeta<(typeof T.DIAG_FINDINGS)[number]>>
  diagParts: Collection<WithMeta<(typeof T.DIAG_PARTS)[number]>>
  diagLabour: Collection<WithMeta<(typeof T.DIAG_LABOUR)[number]>>
  diagCopies: Collection<WithMeta<(typeof T.DIAG_COPIES)[number]>>
  /* Compliance registers (BLK-013 wave 2, pack AF) — `./compliance-types`. */
  complianceObligations: Collection<ComplianceObligationRow>
  qualityNonconformities: Collection<NonconformityRow>
  wasteDisposals: Collection<WasteDisposalRow>
  safetyIncidents: Collection<SafetyIncidentRow>
  calibrationEquipment: Collection<CalibrationEquipmentRow>
  calibrationRecords: Collection<CalibrationRecordRow>
  contracts: Collection<ContractRow>
  // ── BLK-013 wave 2 · pack AD ──
  vinDecodes: Collection<VinDecodeRow>
  towProviders: Collection<TowProviderRow>
  towTrucks: Collection<TowTruckRow>
  towRequests: Collection<TowRequestRow>
  estimateVideos: Collection<EstimateVideoRow>
  // ── BLK-013 wave 2 · pack AH2 ──
  documentTemplates: Collection<DocumentTemplateRow>
  documents: Collection<DocumentRow>
  franchiseUnits: Collection<FranchiseUnitRow>
  workshopTools: Collection<WorkshopToolRow>
  workshopToolCheckouts: Collection<WorkshopToolCheckoutRow>
  workshopToolRequests: Collection<WorkshopToolRequestRow>
  salesPlaybookEntries: Collection<SalesPlaybookEntryRow>
  // ── BLK-013 wave 2 · pack AC ──
  serviceBays: Collection<ServiceBayRow>
  workshopPhotos: Collection<WorkshopPhotoRow>
  checklistTemplates: Collection<ChecklistTemplateRow>
  vehicleChecklists: Collection<VehicleChecklistRow>
  vehicleWalkarounds: Collection<VehicleWalkaroundRow>
  odometerReadings: Collection<OdometerReadingRow>
  /* ── GL-07: part warranties and supplier/OEM claims ── */
  partWarranties: Collection<PartWarrantyRow>
  partWarrantyClaims: Collection<PartWarrantyClaimRow>
  tyreSets: Collection<TyreSetRow>
  tyres: Collection<TyreRow>
  tyreMeasurements: Collection<TyreMeasurementRow>
  storageSlots: Collection<StorageSlotRow>
  storedItems: Collection<StoredItemRow>
  loanerVehicles: Collection<LoanerVehicleRow>
  loanerAgreements: Collection<LoanerAgreementRow>
  /* ── BLK-013 pack R: call center ── */
  callLogs: Collection<CallLogRow>
  /* Vehicle party roles (V5-05). */
  vehicleParties: Collection<VehiclePartyRow>
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  supplierBills: Collection<SupplierBillRow>
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  timeClockEntries: Collection<TimeClockEntryRow>
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  staffSchedules: Collection<StaffScheduleRow>
  performanceCriteria: Collection<PerformanceCriterionRow>
  performanceReviews: Collection<PerformanceReviewRow>
  /* ── end pack U ── */
  /* ── BLK-013 wave 2 · pack AH1: no-backend screens ── */
  emergingTechnologies: Collection<EmergingTechnologyRow>
  nextGenTechnologies: Collection<NextGenTechnologyRow>
  qualityControl: Collection<QualityControlRow>
  workflowBuilder: Collection<WorkflowBuilderRow>
  /** The builder's canvas documents (D-26). */
  workflowDefinitions: Collection<WorkflowDefinitionRow>
  /* ── end pack AH1 ── */
}

export type CollectionKey = keyof Repository

/** Where each collection lives on the API. Mirrors `server/src/registry.ts`;
 *  the seed-fidelity suite fetches every one of these paths, so a name that
 *  drifts fails a test rather than a screen. */
export const ENDPOINTS: Readonly<Record<CollectionKey, string>> = {
  branches: 'branches',
  customers: 'customers',
  vehicles: 'vehicles',
  /* ── MM-04: the fuel log ── */
  fuelLogs: 'fuel-logs',
  /* ── end MM-04 ── */
  /* ── MM-01: the driver master record ── */
  drivers: 'drivers',
  /* ── end MM-01 ── */
  fleets: 'fleets',
  services: 'services',
  serviceCatalog: 'service-catalog',
  jobs: 'jobs',
  appointments: 'appointments',
  estimates: 'estimates',
  declinedJobs: 'declined-jobs',
  inspectionFindings: 'inspection-findings',
  inspectionMedia: 'inspection-media',
  arrivalSignoffs: 'arrival-signoffs',
  deliverySignoffs: 'delivery-signoffs',
  gatePasses: 'gate-passes',
  cannedJobs: 'canned-jobs',
  invoices: 'invoices',
  invoiceLines: 'invoice-lines',
  invoicePayments: 'payments',
  receipts: 'receipts',
  parts: 'inventory',
  warehouseZones: 'warehouse-zones',
  technicians: 'technicians',
  departments: 'admin/departments',
  leads: 'crm/leads',
  opportunities: 'crm/opportunities',
  campaigns: 'crm/campaigns',
  segments: 'crm/segments',
  crmTasks: 'crm/tasks',
  feedback: 'customer-feedback',
  chartOfAccounts: 'accounting/coa',
  accountGroups: 'accounting/account-groups',
  journalEntries: 'accounting/journal-entries',
  accountJournals: 'accounting/journals',
  /* finance F1-05 */
  paymentTerms: 'accounting/payment-terms',
  /* finance F1-06 */
  accountTaxes: 'accounting/taxes',
  partners: 'partners',
  /* finance F1-07 */
  paymentMethodLines: 'accounting/payment-method-lines',
  accountPayments: 'accounting/payments',
  expenses: 'accounting/expenses',
  bankStatements: 'bank-statements',
  savedReports: 'saved-reports',
  insurancePolicies: 'insurance-policies',
  insuranceClaims: 'insurance-claims',
  insuranceIncidents: 'insurance-incidents',
  insuranceProviders: 'insurance-providers',
  repairCases: 'repair-cases',
  loanContracts: 'loan-contracts',
  loanRepayments: 'loan-repayments',
  emergingTechnologies: 'emerging-technologies',
  nextGenTechnologies: 'next-gen-technologies',
  qualityControl: 'quality-control',
  workflowBuilder: 'workflow-builder',
  workflowDefinitions: 'workflow-definitions',
  employees: 'employees',
  payrollRuns: 'payroll/runs',
  payrollLines: 'payroll/lines',
  timesheets: 'timesheets',
  leaveRequests: 'leave-requests',
  trainingCourses: 'training/courses',
  trainingEnrolments: 'training/enrolments',
  suppliers: 'procurement/suppliers',
  requisitions: 'procurement/requisitions',
  purchaseOrders: 'procurement/purchase-orders',
  reorderRules: 'reorder-rules',
  equipmentWarranties: 'equipment-warranties',
  notifications: 'notifications',
  dashboardWidgets: 'dashboard-widgets',
  partsNetworkMembers: 'parts-network/members',
  partsNetworkRequests: 'parts-network/requests',
  partsNetworkQuotations: 'parts-network/quotations',
  partsNetworkOrders: 'parts-network/orders',
  aiAgents: 'ai/agents',
  conversations: 'ai/conversations',
  supportTickets: 'support-tickets',
  obdDevices: 'diagnostics/devices',
  obdReadings: 'diagnostics/readings',
  dtcCodes: 'kb/dtc',
  oemTools: 'integrations/oem-tools',
  integrations: 'integrations',
  kbProcedures: 'kb/procedures',
  approvalLines: 'approvals/lines',
  diagStages: 'diagnostics/stages',
  diagFindings: 'diagnostics/findings',
  diagParts: 'diagnostics/parts',
  diagLabour: 'diagnostics/labour',
  diagCopies: 'diagnostics/copies',
  complianceObligations: 'compliance/obligations',
  qualityNonconformities: 'quality/nonconformities',
  wasteDisposals: 'environment/waste-disposals',
  safetyIncidents: 'safety/incidents',
  calibrationEquipment: 'quality/calibration/equipment',
  calibrationRecords: 'quality/calibration/records',
  contracts: 'contracts',
  // ── BLK-013 wave 2 · pack AD ──
  vinDecodes: 'vin/decodes',
  towProviders: 'towing/providers',
  towTrucks: 'towing/trucks',
  towRequests: 'towing/requests',
  estimateVideos: 'estimate-videos',
  // ── BLK-013 wave 2 · pack AH2 ──
  documentTemplates: 'document-templates',
  documents: 'documents',
  franchiseUnits: 'franchise/units',
  workshopTools: 'workshop-tools',
  workshopToolCheckouts: 'workshop-tool-checkouts',
  workshopToolRequests: 'workshop-tool-requests',
  salesPlaybookEntries: 'sales-playbook',
  // ── BLK-013 wave 2 · pack AC ──
  serviceBays: 'service-bays',
  workshopPhotos: 'workshop-photos',
  checklistTemplates: 'checklist-templates',
  vehicleChecklists: 'vehicle-checklists',
  vehicleWalkarounds: 'vehicle-walkarounds',
  odometerReadings: 'odometer-readings',
  partWarranties: 'part-warranties',
  partWarrantyClaims: 'part-warranty-claims',
  tyreSets: 'tyre-sets',
  tyres: 'tyres',
  tyreMeasurements: 'tyre-measurements',
  storageSlots: 'storage-slots',
  storedItems: 'stored-items',
  loanerVehicles: 'loaner-vehicles',
  loanerAgreements: 'loaner-agreements',
  /* ── BLK-013 pack R: call center ── */
  callLogs: 'call-logs',
  vehicleParties: 'vehicle-parties',
  /* ── end pack R ── */
  /* ── BLK-013 pack S: accounts payable & refunds ── */
  supplierBills: 'accounting/supplier-bills',
  /* ── end pack S ── */
  /* ── BLK-013 pack T: time & attendance ── */
  timeClockEntries: 'time-clock/entries',
  /* ── end pack T ── */
  /* ── BLK-013 pack U: staff scheduling & reviews ── */
  staffSchedules: 'staff-schedules',
  performanceCriteria: 'performance/criteria',
  performanceReviews: 'performance-reviews',
  /* ── end pack U ── */
}
