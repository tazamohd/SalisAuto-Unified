import type { CollectionKey } from '../repository'

/** Where each collection lives in the REST contract.
 *
 *  `null` is deliberate, not an oversight: `API_ENDPOINTS.md` has no list
 *  endpoint for that collection. Some are expansions of a parent (an invoice's
 *  lines arrive inside `GET /invoices/:id`), some belong to a diagnostic
 *  session, and a few the contract simply doesn't cover yet.
 *
 *  Typing this as a total `Record<CollectionKey, …>` means adding a collection
 *  to the repository fails the typecheck until someone decides where it comes
 *  from — the gap can't be forgotten, and it can't be papered over with a
 *  guessed URL that would 404 in production. */
export const ENDPOINTS: Record<CollectionKey, string | null> = {
  // ─── Workshop core ───────────────────────────────────────────────────────
  jobs: '/jobs',
  appointments: '/appointments',
  estimates: '/estimates',
  declinedJobs: '/declined-jobs',
  inspectionFindings: '/inspection-findings',
  inspectionMedia: '/inspection-media',
  deliverySignoffs: '/delivery-signoffs',
  cannedJobs: '/canned-jobs',
  invoices: '/invoices',
  receipts: '/receipts',

  // ─── Customers, vehicles, fleets ─────────────────────────────────────────
  customers: '/customers',
  vehicles: '/vehicles',
  fleets: '/fleets',

  // ─── Inventory and team ──────────────────────────────────────────────────
  parts: '/inventory',
  warehouseZones: '/warehouse-zones',
  technicians: '/technicians',

  // ─── CRM ─────────────────────────────────────────────────────────────────
  leads: '/crm/leads',
  opportunities: '/crm/opportunities',
  crmTasks: '/crm/tasks',
  segments: '/crm/segments',
  campaigns: '/crm/campaigns',

  // ─── Accounting ──────────────────────────────────────────────────────────
  chartOfAccounts: '/accounting/coa',
  journalEntries: '/accounting/journal-entries',
  expenses: '/accounting/expenses',
  equipmentWarranties: '/equipment-warranties',
  notifications: '/notifications',
  dashboardWidgets: '/dashboard-widgets',
  partsNetworkMembers: '/parts-network/members',
  partsNetworkRequests: '/parts-network/requests',
  partsNetworkQuotations: '/parts-network/quotations',
  partsNetworkOrders: '/parts-network/orders',

  // ─── AI platform and knowledge base ──────────────────────────────────────
  aiAgents: '/ai/agents',
  conversations: '/ai/conversations',
  supportTickets: '/support-tickets',
  kbProcedures: '/kb/procedures',

  // ─── HR & Payroll ────────────────────────────────────────────────────────
  employees: '/hr/employees',
  payrollRuns: '/hr/payroll-runs',
  payrollLines: '/hr/payroll-lines',
  leaveRequests: '/hr/leave-requests',
  timesheets: '/hr/timesheets',
  /* BLK-004. The real server paths, as `server/src/registry.ts` mounts them —
   * the `/hr/` prefix on the four rows above predates those collections and is
   * not copied here, because a guessed URL is exactly what this map exists to
   * prevent. */
  trainingCourses: '/training/courses',
  trainingEnrolments: '/training/enrolments',

  // ─── Insurance & Loans ──────────────────────────────────────────────────
  insuranceClaims: '/insurance/claims',
  insurancePolicies: '/insurance/policies',
  loanContracts: '/loans/contracts',
  loanRepayments: '/loans/repayments',

  // ─── Procurement ────────────────────────────────────────────────────────
  suppliers: '/procurement/suppliers',
  requisitions: '/procurement/requisitions',
  purchaseOrders: '/procurement/purchase-orders',

  // ─── Other ──────────────────────────────────────────────────────────────
  branches: '/branches',
  feedback: '/feedback',
  bankStatements: '/accounting/bank-statements',
  savedReports: '/accounting/saved-reports',
  obdReadings: null,

  // ─── Not in the contract ─────────────────────────────────────────────────
  invoiceLines: null,
  invoicePayments: null,
  diagStages: null,
  diagFindings: null,
  diagParts: null,
  diagLabour: null,
  diagCopies: null,
  approvalLines: null,
  dtcCodes: null,
  obdDevices: null,
  oemTools: null,
  services: null,
  departments: null,
  integrations: null,

  // ── BLK-013 wave 2 · pack AD ──
  vinDecodes: '/vin/decodes',
  towProviders: '/towing/providers',
  towTrucks: '/towing/trucks',
  towRequests: '/towing/requests',
  estimateVideos: '/estimate-videos',
  // ── BLK-013 wave 2 · pack AH2 ──
  documentTemplates: '/document-templates',
  documents: '/documents',
  franchiseUnits: '/franchise/units',
  workshopTools: '/workshop-tools',
  workshopToolCheckouts: '/workshop-tool-checkouts',
  salesPlaybookEntries: '/sales-playbook',

  // ── BLK-013 wave 2 · pack AC ──
  serviceBays: '/service-bays',
  workshopPhotos: '/workshop-photos',
  checklistTemplates: '/checklist-templates',
  vehicleChecklists: '/vehicle-checklists',
  vehicleWalkarounds: '/vehicle-walkarounds',
  tyreSets: '/tyre-sets',
  tyres: '/tyres',
  tyreMeasurements: '/tyre-measurements',
  storageSlots: '/storage-slots',
  storedItems: '/stored-items',
  loanerVehicles: '/loaner-vehicles',
  loanerAgreements: '/loaner-agreements',
}

/** Collections the API can actually serve today. */
export function servedByApi(key: CollectionKey): boolean {
  return ENDPOINTS[key] !== null
}
