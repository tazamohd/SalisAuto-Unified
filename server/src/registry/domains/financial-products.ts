/** Financial products: insurance policies, claims and cases, the repair authorization workspace, loans, equipment warranties, notifications and dashboard widgets.
 *
 *  Part of `COLLECTIONS` (`registry/collections.ts`), which spreads these in
 *  place, so the order below is the order of the final list. */
import * as s from '../../db/schema'
import { count, dateUS, meta, sarString } from '../../present'
import { INSURANCE_FILE_MODULE } from '../../security/insurance-file'
import { parseJsonArray } from '../derive'
import { define, type CollectionDef } from '../types'

export const FINANCIAL_PRODUCT_COLLECTIONS: readonly CollectionDef[] = [
  /* ------------------------------------------------------ financial products */
  define({
    /** Insurance policies — the cover a customer holds on a vehicle (vertical A).
     *  Read-only through the generic router. Gated on `insurance` (F-034: split
     *  from `accounting`, which conflated ledger authority with claim
     *  adjudication — every grant here is `accounting`'s copied onto its own
     *  column, since no dedicated role exists yet to diverge them). Money is
     *  integer halalas; premium and coverage carry both the formatted string
     *  and the raw halalas. */
    key: 'insurancePolicies',
    path: 'insurance-policies',
    table: s.insurancePolicies,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_policy',
    search: ['policyNumber', 'insurer', 'holderName', 'vehicleLabel'],
    sortable: ['policyNumber', 'insurer', 'premiumHalalas', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'type', 'customerId', 'vehicleId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'policyNumber',
    present: (row) => ({
      ...meta(row),
      policyNumber: row.policyNumber,
      insurer: row.insurer,
      type: row.type,
      holder: row.holderName,
      customerId: row.customerId,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      premium: sarString(row.premiumHalalas),
      premiumHalalas: count(row.premiumHalalas),
      coverage: sarString(row.coverageHalalas),
      coverageHalalas: count(row.coverageHalalas),
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      status: row.status,
    }),
  }),

  define({
    /** Insurance claims — a request against a policy (vertical A). Read-only
     *  through the generic router; the lifecycle (submit/approve/reject/pay) is
     *  the bespoke router in `routes/insurance-claims.ts`, gated on the ceiling
     *  and segregation of duties like the estimate. Gated on `insurance` for
     *  the same reason as policies (F-034). `amountApproved` is null until
     *  approval. */
    key: 'insuranceClaims',
    path: 'insurance-claims',
    table: s.insuranceClaims,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_claim',
    search: ['claimNumber', 'policyNumber', 'vehicleLabel', 'description'],
    sortable: ['claimNumber', 'amountClaimedHalalas', 'status', 'incidentDate', 'createdAt'],
    filterable: ['status', 'policyId', 'vehicleId', 'jobCardId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'claimNumber',
    present: (row) => ({
      ...meta(row),
      claimNumber: row.claimNumber,
      policyId: row.policyId,
      policyNumber: row.policyNumber,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      jobCardId: row.jobCardId,
      amountClaimed: sarString(row.amountClaimedHalalas),
      amountClaimedHalalas: count(row.amountClaimedHalalas),
      amountApproved: row.amountApprovedHalalas == null ? null : sarString(row.amountApprovedHalalas),
      amountApprovedHalalas: row.amountApprovedHalalas == null ? null : count(row.amountApprovedHalalas),
      status: row.status,
      incidentDate: dateUS(row.incidentDate),
      description: row.description,
      submittedBy: row.submittedBy ?? null,
      approvedBy: row.approvedBy ?? null,
      /* ── NS7 case fields ── */
      incidentId: row.incidentId ?? null,
      incidentType: row.incidentType,
      faultStatus: row.faultStatus,
      claimantType: row.claimantType,
      reportSource: row.reportSource,
      reportReference: row.reportReference ?? null,
      liabilityStatus: row.liabilityStatus,
      coverageStatus: row.coverageStatus,
      totalLossFlag: row.totalLossFlag,
      customerContribution: sarString(row.customerContributionHalalas),
      customerContributionHalalas: count(row.customerContributionHalalas),
      nextAction: row.nextAction ?? null,
      nextUpdateDue: row.nextUpdateDue ? new Date(row.nextUpdateDue).toISOString() : null,
    }),
  }),

  /* ── NS7 insurance cases ── Read-only through the generic router; every
   *  write is a named action on `routes/insurance-incidents.ts`. Gated on
   *  `insurance` for the same reason as claims (F-034). */
  define({
    key: 'insuranceIncidents',
    path: 'insurance-incidents',
    table: s.insuranceIncidents,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_incident',
    search: ['incidentNumber', 'location', 'city', 'description', 'reportReference'],
    sortable: ['incidentNumber', 'occurredAt', 'incidentType', 'faultStatus', 'createdAt'],
    filterable: ['incidentType', 'faultStatus', 'reportSource', 'customerId'],
    defaultSort: { column: 'occurredAt', dir: 'desc' },
    codeColumn: 'incidentNumber',
    present: (row) => ({
      ...meta(row),
      incidentNumber: row.incidentNumber,
      occurredAt: new Date(row.occurredAt).toISOString(),
      location: row.location,
      city: row.city,
      description: row.description,
      incidentType: row.incidentType,
      faultStatus: row.faultStatus,
      reportSource: row.reportSource,
      reportReference: row.reportReference,
      reportDate: row.reportDate,
      customerId: row.customerId,
    }),
  }),

  define({
    key: 'insuranceIncidentParties',
    path: 'insurance-incident-parties',
    table: s.insuranceIncidentParties,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_incident_party',
    search: ['vehicleLabel', 'driverName', 'claimantName', 'insurerName', 'policyNumber'],
    sortable: ['partyRole', 'vehicleLabel', 'claimantName', 'createdAt'],
    filterable: ['incidentId', 'partyRole', 'vehicleId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      incidentId: row.incidentId,
      partyRole: row.partyRole,
      vehicleId: row.vehicleId,
      vehicleLabel: row.vehicleLabel,
      driverName: row.driverName,
      driverLicense: row.driverLicense,
      claimantName: row.claimantName,
      customerId: row.customerId,
      insurerName: row.insurerName,
      policyNumber: row.policyNumber,
    }),
  }),

  define({
    key: 'insuranceCaseEvents',
    path: 'insurance-case-events',
    table: s.insuranceCaseEvents,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_case_event',
    search: ['eventType', 'summary', 'actorLabel', 'externalRef'],
    sortable: ['createdAt', 'eventType', 'source'],
    filterable: ['claimId', 'incidentId', 'eventType', 'source'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      claimId: row.claimId,
      incidentId: row.incidentId,
      eventType: row.eventType,
      summary: row.summary,
      actorRole: row.actorRole,
      actorLabel: row.actorLabel,
      source: row.source,
      externalRef: row.externalRef,
    }),
  }),

  define({
    key: 'insuranceRepairAuthorizations',
    path: 'insurance-repair-authorizations',
    table: s.insuranceRepairAuthorizations,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_repair_authorization',
    search: ['authorizationNumber', 'authorizedRepairer', 'scopeSummary', 'externalRef'],
    sortable: ['authorizationNumber', 'authorizedHalalas', 'status', 'authorizedAt', 'createdAt'],
    filterable: ['claimId', 'jobCardId', 'status', 'source'],
    defaultSort: { column: 'authorizedAt', dir: 'desc' },
    codeColumn: 'authorizationNumber',
    present: (row) => ({
      ...meta(row),
      authorizationNumber: row.authorizationNumber,
      claimId: row.claimId,
      jobCardId: row.jobCardId,
      authorizedRepairer: row.authorizedRepairer,
      scopeSummary: row.scopeSummary,
      authorized: sarString(row.authorizedHalalas),
      authorizedHalalas: count(row.authorizedHalalas),
      customerContribution: sarString(row.customerContributionHalalas),
      customerContributionHalalas: count(row.customerContributionHalalas),
      status: row.status,
      authorizedAt: new Date(row.authorizedAt).toISOString(),
      expiresAt: row.expiresAt ? new Date(row.expiresAt).toISOString() : null,
      source: row.source,
      externalRef: row.externalRef,
    }),
  }),

  define({
    key: 'insuranceClaimSupplements',
    path: 'insurance-claim-supplements',
    table: s.insuranceClaimSupplements,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_claim_supplement',
    search: ['supplementNumber', 'description'],
    sortable: ['supplementNumber', 'amountHalalas', 'status', 'createdAt'],
    filterable: ['claimId', 'authorizationId', 'status', 'insurerResponse'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'supplementNumber',
    present: (row) => ({
      ...meta(row),
      supplementNumber: row.supplementNumber,
      claimId: row.claimId,
      authorizationId: row.authorizationId,
      description: row.description,
      amount: sarString(row.amountHalalas),
      amountHalalas: count(row.amountHalalas),
      status: row.status,
      insurerResponse: row.insurerResponse,
      respondedAt: row.respondedAt ? new Date(row.respondedAt).toISOString() : null,
      respondedBy: row.respondedBy,
    }),
  }),

  define({
    /** Provider register (NS7). A flat directory, writable through the generic
     *  router — RBAC (`insurance:c/e/d`), tenant RLS, audit and optimistic
     *  concurrency all come from it. `deliveryMode` is how the org meets the
     *  provider today (`MANUAL` · `HANDOFF` · `API`); `readiness` is what has
     *  actually been proven (`UNVERIFIED` · `BLOCKED` · `SANDBOX` · `LIVE`).
     *  LIVE is refused by the writer without recorded evidence — see
     *  `writers.ts`. No row claims a live integration the org does not hold. */
    key: 'insuranceProviders',
    path: 'insurance-providers',
    table: s.insuranceProviders,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'insurance_provider',
    search: ['code', 'name', 'category', 'owner'],
    sortable: ['code', 'name', 'category', 'deliveryMode', 'readiness', 'createdAt'],
    filterable: ['category', 'deliveryMode', 'readiness'],
    defaultSort: { column: 'name', dir: 'asc' },
    codeColumn: 'code',
    writable: true,
    present: (row) => ({
      ...meta(row),
      code: row.code,
      name: row.name,
      category: row.category,
      deliveryMode: row.deliveryMode,
      readiness: row.readiness,
      capabilities: parseJsonArray(row.capabilities),
      officialUrl: row.officialUrl,
      evidenceDate: row.evidenceDate,
      eligibility: row.eligibility,
      documentation: row.documentation,
      fees: row.fees,
      dataPermissions: row.dataPermissions,
      sandbox: row.sandbox,
      owner: row.owner,
      activationBlocker: row.activationBlocker,
    }),
  }),

  /* ── end NS7 ── */

  /* ── Repair authorization workspace ── Read-only through the generic
   *  router; every write is a named action on `routes/repair-cases.ts` (the
   *  stage machine, identity/consent, estimate revisions, the decision, and a
   *  close that reads the linked invoices' ZATCA state). Gated on `insurance`
   *  like the rest of the case layer (F-034), and on `accounting` too: the
   *  advisor's `insurance` grant is for a job card's claim, not this file. */
  define({
    key: 'repairCases',
    path: 'repair-cases',
    table: s.repairCases,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'repair_case',
    search: ['caseNumber', 'claimRef', 'policyNo', 'najmRef', 'holderName', 'vehiclePlate', 'vehicleVin', 'insurerName'],
    sortable: ['caseNumber', 'stage', 'lossDate', 'submittedAt', 'createdAt'],
    filterable: ['stage', 'outcome', 'insurerProviderId', 'claimId', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    codeColumn: 'caseNumber',
    present: (row) => ({
      ...meta(row),
      caseNumber: row.caseNumber,
      stage: row.stage,
      outcome: row.outcome,
      insurerName: row.insurerName,
      insurerNameAr: row.insurerNameAr,
      insurerProviderId: row.insurerProviderId,
      policyNo: row.policyNo,
      claimRef: row.claimRef,
      najmRef: row.najmRef,
      lossDate: row.lossDate,
      vehicleMake: row.vehicleMake,
      vehicleYear: count(row.vehicleYear),
      vehiclePlate: row.vehiclePlate,
      vehicleVin: row.vehicleVin,
      policyVin: row.policyVin,
      policyPlate: row.policyPlate,
      holderName: row.holderName,
      holderIdLast4: row.holderIdLast4,
      holderPhone: row.holderPhone,
      deductibleHalalas: count(row.deductibleHalalas),
      estimateRev: count(row.estimateRev),
      amendmentNote: row.amendmentNote,
      holderVerifiedAt: row.holderVerifiedAt ? new Date(row.holderVerifiedAt).toISOString() : null,
      otpVerifiedAt: row.otpVerifiedAt ? new Date(row.otpVerifiedAt).toISOString() : null,
      consentShareAt: row.consentShareAt ? new Date(row.consentShareAt).toISOString() : null,
      consentShareBy: row.consentShareBy,
      consentUseAt: row.consentUseAt ? new Date(row.consentUseAt).toISOString() : null,
      consentUseBy: row.consentUseBy,
      submittedAt: row.submittedAt ? new Date(row.submittedAt).toISOString() : null,
      submittedBy: row.submittedBy,
      approvedHalalas: row.approvedHalalas == null ? null : count(row.approvedHalalas),
      authorizationNo: row.authorizationNo,
      decidedBy: row.decidedBy,
      repairStartedAt: row.repairStartedAt ? new Date(row.repairStartedAt).toISOString() : null,
      partsInvoiceRef: row.partsInvoiceRef,
      signoffAt: row.signoffAt ? new Date(row.signoffAt).toISOString() : null,
      signoffBy: row.signoffBy,
      insurerInvoiceId: row.insurerInvoiceId,
      customerInvoiceId: row.customerInvoiceId,
      insurerPaidAt: row.insurerPaidAt ? new Date(row.insurerPaidAt).toISOString() : null,
      deductiblePaidAt: row.deductiblePaidAt ? new Date(row.deductiblePaidAt).toISOString() : null,
      closedAt: row.closedAt ? new Date(row.closedAt).toISOString() : null,
      claimId: row.claimId,
      policyId: row.policyId,
      incidentId: row.incidentId,
      customerId: row.customerId,
    }),
  }),

  define({
    key: 'repairCaseLines',
    path: 'repair-case-lines',
    table: s.repairCaseLines,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'repair_case_line',
    search: ['description'],
    sortable: ['lineNo', 'createdAt'],
    filterable: ['caseId', 'kind'],
    defaultSort: { column: 'lineNo', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      lineNo: count(row.lineNo),
      description: row.description,
      kind: row.kind,
      quantity: Number(row.qty),
      unitHalalas: count(row.unitHalalas),
      amountHalalas: count(row.amountHalalas),
    }),
  }),

  define({
    key: 'repairCasePhotos',
    path: 'repair-case-photos',
    table: s.repairCasePhotos,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'repair_case_photo',
    search: ['caption'],
    sortable: ['createdAt'],
    filterable: ['caseId', 'phase'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    /** `storageKey` is deliberately not presented: bytes are served only
     *  through `GET /repair-case-photos/:id/file`, gated like the row. */
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      phase: row.phase,
      caption: row.caption,
      mimeType: row.mimeType,
      sizeBytes: count(row.sizeBytes),
      uploadedBy: row.uploadedBy,
    }),
  }),

  define({
    key: 'repairCaseDecisions',
    path: 'repair-case-decisions',
    table: s.repairCaseDecisions,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'repair_case_decision',
    search: ['note', 'authorizationNo'],
    sortable: ['createdAt'],
    filterable: ['caseId', 'decisionType'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      caseId: row.caseId,
      decisionType: row.decisionType,
      amountHalalas: row.amountHalalas == null ? null : count(row.amountHalalas),
      authorizationNo: row.authorizationNo,
      note: row.note,
      decidedBy: row.decidedBy,
      rev: count(row.rev),
    }),
  }),

  /* ── end repair authorization workspace ── */

  define({
    /** Auto-loan contracts (vertical A). Read-only through the generic router;
     *  the monthly instalment is amortised by the server at origination
     *  (`rules/loans.ts`) and served as both a formatted string and raw halalas.
     *  Gated on `insurance` (F-034 — the vertical-A module covers loans too). */
    key: 'loanContracts',
    path: 'loan-contracts',
    table: s.loanContracts,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'loan_contract',
    search: ['contractNumber', 'borrowerName'],
    sortable: ['contractNumber', 'principalHalalas', 'status', 'startDate', 'createdAt'],
    filterable: ['status', 'customerId'],
    defaultSort: { column: 'createdAt', dir: 'asc' },
    codeColumn: 'contractNumber',
    present: (row) => ({
      ...meta(row),
      contractNumber: row.contractNumber,
      borrower: row.borrowerName,
      customerId: row.customerId,
      principal: sarString(row.principalHalalas),
      principalHalalas: count(row.principalHalalas),
      rateBps: count(row.rateBps),
      termMonths: count(row.termMonths),
      start: dateUS(row.startDate),
      status: row.status,
      monthlyInstalment: sarString(row.monthlyInstalmentHalalas),
      monthlyInstalmentHalalas: count(row.monthlyInstalmentHalalas),
    }),
  }),

  define({
    /** Loan repayments — the amortised schedule a contract implies (vertical A).
     *  Read-only through the generic router; filter by `loanContractId`. Money is
     *  integer halalas and the schedule's amounts sum to principal + interest.
     *  Gated on `insurance` (F-034). */
    key: 'loanRepayments',
    path: 'loan-repayments',
    table: s.loanRepayments,
    module: 'insurance',
    alsoRequires: INSURANCE_FILE_MODULE,
    entity: 'loan_repayment',
    search: ['contractNumber'],
    sortable: ['sequence', 'dueDate', 'amountDueHalalas', 'status', 'createdAt'],
    filterable: ['status', 'loanContractId'],
    defaultSort: { column: 'sequence', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      contractId: row.loanContractId,
      contractNumber: row.contractNumber,
      sequence: count(row.sequence),
      dueDate: dateUS(row.dueDate),
      amountDue: sarString(row.amountDueHalalas),
      amountDueHalalas: count(row.amountDueHalalas),
      amountPaid: sarString(row.amountPaidHalalas),
      amountPaidHalalas: count(row.amountPaidHalalas),
      paidDate: row.paidDate ? dateUS(row.paidDate) : null,
      status: row.status,
    }),
  }),

  /* Equipment warranties (BLK-004) — cover on the shop's own tools and fixed
   * assets, not a customer's vehicle. Writable through the generic router,
   * the same shape `suppliers` gets: a flat directory with no lines, no
   * derived money and one lifecycle move (active -> claimed), so it needs
   * no bespoke router the way estimates or purchase orders do. */
  define({
    key: 'equipmentWarranties',
    path: 'equipment-warranties',
    table: s.equipmentWarranties,
    module: 'accounting',
    entity: 'equipment_warranty',
    search: ['warrantyNumber', 'itemName', 'provider'],
    sortable: ['warrantyNumber', 'itemName', 'endDate', 'status', 'createdAt'],
    filterable: ['status', 'coverage'],
    defaultSort: { column: 'endDate', dir: 'asc' },
    codeColumn: 'warrantyNumber',
    writable: true,
    present: (row) => ({
      ...meta(row),
      id: row.warrantyNumber,
      warrantyNumber: row.warrantyNumber,
      itemName: row.itemName,
      provider: row.provider,
      coverage: row.coverage,
      start: dateUS(row.startDate),
      end: dateUS(row.endDate),
      status: row.status,
      claimedAt: row.claimedAt ? new Date(row.claimedAt as string | Date).toISOString() : null,
      claimNotes: row.claimNotes ?? null,
      notes: row.notes ?? null,
    }),
  }),

  /* Notifications (BLK-004) — a per-tenant feed of job, appointment,
   * invoice and stock alerts. Writable through the generic router, the same
   * shape `equipmentWarranties` gets: a flat directory with no lines, no
   * derived money and one lifecycle move (unread -> read), so it needs no
   * bespoke router. Gated on `dashboard` — the module every operating role
   * already holds view on — because a notification is directory data about
   * a user's own tenant, not a privilege the way an accounting record is. */
  define({
    key: 'notifications',
    path: 'notifications',
    table: s.notifications,
    module: 'dashboard',
    entity: 'notification',
    search: ['title', 'message'],
    sortable: ['createdAt', 'severity', 'category', 'readAt'],
    filterable: ['category', 'severity'],
    defaultSort: { column: 'createdAt', dir: 'desc' },
    writable: true,
    present: (row) => ({
      ...meta(row),
      category: row.category,
      severity: row.severity,
      title: row.title,
      message: row.message,
      link: row.link ?? null,
      read: row.readAt != null,
      readAt: row.readAt ? new Date(row.readAt as string | Date).toISOString() : null,
    }),
  }),

  /* Dashboard widget preferences (BLK-004) — which widgets an org has turned
   * off and in what order. The widget catalog itself (name, description,
   * icon, size, category) is static product content that lives in the app,
   * the same way the workshop service picker's categories do; a widget with
   * no row here shows the catalog's own default (enabled, catalog order).
   *
   * Not `writable` here: toggling a widget an org has never touched is a
   * create-or-update, and the generic router's `POST` needs `dashboard:c`, a
   * grant deliberately withheld from every operating role but `test` so
   * `notifications` above can only be filed by the system. Widening it would
   * reopen that door. `routes/dashboard-widgets.ts` does the upsert itself,
   * gated on `dashboard:e` alone. `GET` still comes from here, same `v` gate
   * as every other collection. */
  define({
    key: 'dashboardWidgets',
    path: 'dashboard-widgets',
    table: s.dashboardWidgetPrefs,
    module: 'dashboard',
    entity: 'dashboard_widget_pref',
    search: ['widgetKey'],
    sortable: ['position', 'widgetKey'],
    filterable: ['enabled'],
    defaultSort: { column: 'position', dir: 'asc' },
    present: (row) => ({
      ...meta(row),
      widgetKey: row.widgetKey,
      enabled: row.enabled,
      position: row.position,
    }),
  }),
]
