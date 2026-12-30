/** Insurance: policies and claims, incidents and case events, repair
 *  authorizations, supplements, providers, damage assessments and the repair
 *  authorization workspace. */
import { sql } from 'drizzle-orm'
import {
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/pg-core'
import { money, quantity, ULID_LENGTH } from './_columns'
import { tenant } from './_tenant'

/** Insurance policies — the cover a customer holds on a vehicle. Money is
 *  integer halalas (premium, coverage). Read-only through the generic router;
 *  gated on `accounting` (there is no dedicated `insurance` module in the RBAC
 *  matrix — see registry.ts). */
export const insurancePolicies = pgTable(
  'insurance_policies',
  {
    ...tenant,
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    insurer: varchar('insurer', { length: 160 }).notNull(),
    /** The policyholder. */
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    holderName: varchar('holder_name', { length: 200 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** `comprehensive` · `third_party` · `own_damage`. */
    type: varchar('type', { length: 24 }).notNull().default('comprehensive'),
    premiumHalalas: money('premium_halalas').notNull().default(0),
    coverageHalalas: money('coverage_halalas').notNull().default(0),
    startDate: date('start_date').notNull(),
    endDate: date('end_date').notNull(),
    status: varchar('status', { length: 16 }).notNull().default('active'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_policies_org_number_idx').on(t.orgId, t.policyNumber),
    byOrg: index('insurance_policies_org_idx').on(t.orgId, t.branchId, t.status),
    /* ADR-009 (`drizzle/0137`): legal composite FK target for
     *  `insurance_claims.policy_id`. */
    orgScopedId: uniqueIndex('insurance_policies_org_id_key').on(t.orgId, t.id),
  }),
)

/** Insurance claims — a request against a policy, which may relate to a repair.
 *  Read-only through the generic router; the lifecycle (submit, approve, reject,
 *  pay) is the bespoke router in `routes/insurance-claims.ts`, with approval
 *  gated on the ceiling and segregation of duties like the estimate. */
export const insuranceClaims = pgTable(
  'insurance_claims',
  {
    ...tenant,
    claimNumber: varchar('claim_number', { length: 40 }).notNull(),
    policyId: varchar('policy_id', { length: ULID_LENGTH }),
    policyNumber: varchar('policy_number', { length: 40 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }).notNull(),
    /** Null when the claim relates to no workshop job. */
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    amountClaimedHalalas: money('amount_claimed_halalas').notNull().default(0),
    /** Null until the claim is approved. */
    amountApprovedHalalas: money('amount_approved_halalas'),
    status: varchar('status', { length: 16 }).notNull().default('submitted'),
    incidentDate: date('incident_date').notNull(),
    description: text('description').notNull(),
    /** Segregation of duties: the submitter may not also approve. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedBy: varchar('approved_by', { length: ULID_LENGTH }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    /* ── NS7 case fields ── */
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    /** `collision` · `theft` · `vandalism` · `fire` · `flood` · `glass` ·
     *  `animal` · `debris` · `breakdown` · `property_damage` · `other`. */
    incidentType: varchar('incident_type', { length: 32 }).notNull().default('collision'),
    /** `own_fault` · `no_fault` · `shared` · `disputed` · `unknown`. */
    faultStatus: varchar('fault_status', { length: 24 }).notNull().default('unknown'),
    /** `policyholder` · `third_party` · `representative` · `beneficiary`. */
    claimantType: varchar('claimant_type', { length: 24 }).notNull().default('policyholder'),
    /** `manual` · `najm` · `moroor` · `insurer` · `garage`. */
    reportSource: varchar('report_source', { length: 24 }).notNull().default('manual'),
    reportReference: varchar('report_reference', { length: 80 }),
    /** `confirmed` · `pending` · `disputed` · `not_applicable`. */
    liabilityStatus: varchar('liability_status', { length: 24 }).notNull().default('unknown'),
    /** `pending` · `covered` · `partial` · `denied` · `review_required`. */
    coverageStatus: varchar('coverage_status', { length: 24 }).notNull().default('pending'),
    totalLossFlag: boolean('total_loss_flag').notNull().default(false),
    customerContributionHalalas: money('customer_contribution_halalas').notNull().default(0),
    nextAction: varchar('next_action', { length: 240 }),
    nextUpdateDue: timestamp('next_update_due', { withTimezone: true }),
    closureNotes: text('closure_notes'),
    /* ── Insurance payer flow C6 (`drizzle/0236`) ── */
    /** The insurer partner who pays and whose assessor decides. */
    payerPartnerId: varchar('payer_partner_id', { length: ULID_LENGTH }),
    najmNumber: varchar('najm_number', { length: 40 }),
    liabilityPct: integer('liability_pct'),
    /** `comprehensive` · `third_party` (the contract's `insurancePolicyType`). */
    coverageType: varchar('coverage_type', { length: 24 }),
    noteToAssessor: text('note_to_assessor'),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    /** `draft` · `awaiting_review` · `awaiting_surveyor` ·
     *  `revision_requested` · `authorized` · `rejected` (CHECKed). */
    reviewState: varchar('review_state', { length: 24 }).notNull().default('draft'),
    /** The estimate version under the insurer's review. */
    reviewVersionId: varchar('review_version_id', { length: ULID_LENGTH }),
    conditions: text('conditions'),
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
    deductiblePaidAt: timestamp('deductible_paid_at', { withTimezone: true }),
    deductiblePaymentId: varchar('deductible_payment_id', { length: ULID_LENGTH }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_claims_org_number_idx').on(t.orgId, t.claimNumber),
    byPolicy: index('insurance_claims_policy_idx').on(t.orgId, t.policyId),
    byOrg: index('insurance_claims_org_idx').on(t.orgId, t.branchId, t.status),
    byIncident: index('insurance_claims_incident_idx').on(t.orgId, t.incidentId),
    /* `drizzle/0236`: one live payer claim per job card. */
    payerClaimPerJob: uniqueIndex('insurance_claims_job_card_idx')
      .on(t.orgId, t.jobCardId)
      .where(sql`job_card_id IS NOT NULL AND payer_partner_id IS NOT NULL AND deleted_at IS NULL`),
    /* ADR-009 (`drizzle/0188`): a legal target for the supplements and repair authorizations that name a claim. */
    orgScopedId: uniqueIndex('insurance_claims_org_id_key').on(t.orgId, t.id),
    /* ADR-009 Tier 1 (`drizzle/0137`): a claim with no contract behind it is
     *  money owed by nobody. */
    policy: foreignKey({
      name: 'insurance_claims_policy_fk',
      columns: [t.orgId, t.policyId],
      foreignColumns: [insurancePolicies.orgId, insurancePolicies.id],
    }).onDelete('restrict'),
  }),
)

/** An advisory damage draft. Never an estimate; never money totals. */
export const damageAssessments = pgTable('damage_assessments', {
  ...tenant,
  jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
  vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
  observations: jsonb('observations').notNull(),
  draft: jsonb('draft').notNull(),
  labourMinutes: integer('labour_minutes').notNull().default(0),
  status: varchar('status', { length: 16 }).notNull().default('advisory'),
}, (t) => ({
  byJob: index('damage_assessments_job_idx').on(t.orgId, t.jobCardId),
}))

/* NS3-NS6 (drizzle/0055-0058) built the BLK-013 wave-2 screens a second way,
 * as hand-entered collection rows; wave 2 (derived from the ledger and the
 * operational records) was kept and NS retired (drizzle/0064). Their tables
 * remain in the database, unused, and are deliberately not modelled here. */

/* ── NS7 insurance cases ── */

export const insuranceIncidents = pgTable(
  'insurance_incidents',
  {
    ...tenant,
    incidentNumber: varchar('incident_number', { length: 40 }).notNull(),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    location: varchar('location', { length: 300 }),
    city: varchar('city', { length: 120 }),
    description: text('description').notNull(),
    /** `collision` · `theft` · `vandalism` · `fire` · `flood` · `glass` ·
     *  `animal` · `debris` · `breakdown` · `property_damage` · `other`. */
    incidentType: varchar('incident_type', { length: 32 }).notNull().default('collision'),
    /** `own_fault` · `no_fault` · `shared` · `disputed` · `unknown`. */
    faultStatus: varchar('fault_status', { length: 24 }).notNull().default('unknown'),
    /** `manual` · `najm` · `moroor` · `insurer` · `garage`. */
    reportSource: varchar('report_source', { length: 24 }).notNull().default('manual'),
    reportReference: varchar('report_reference', { length: 80 }),
    reportDate: varchar('report_date', { length: 40 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    notes: text('notes'),
  },
  (t) => ({
    /* ADR-009 (`drizzle/0190`): legal composite FK target; the pair is
     *  unique already because `id` is the primary key, so this adds no
     *  uniqueness — only a target a tenant-scoped key can point at. */
    orgScopedId: uniqueIndex('insurance_incidents_org_id_key').on(t.orgId, t.id),
    numberPerOrg: uniqueIndex('insurance_incidents_org_number_idx').on(t.orgId, t.incidentNumber),
    byOrg: index('insurance_incidents_org_idx').on(t.orgId, t.branchId, t.occurredAt),
  }),
)

export const insuranceIncidentParties = pgTable(
  'insurance_incident_parties',
  {
    ...tenant,
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    incidentId: varchar('incident_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** `insured_vehicle` · `other_vehicle` · `claimant` · `driver` ·
     *  `witness` · `beneficiary`. */
    partyRole: varchar('party_role', { length: 24 }).notNull(),
    vehicleId: varchar('vehicle_id', { length: ULID_LENGTH }),
    vehicleLabel: varchar('vehicle_label', { length: 160 }),
    driverName: varchar('driver_name', { length: 200 }),
    driverLicense: varchar('driver_license', { length: 40 }),
    claimantName: varchar('claimant_name', { length: 200 }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
    insurerName: varchar('insurer_name', { length: 160 }),
    policyNumber: varchar('policy_number', { length: 40 }),
    notes: text('notes'),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `incident_id`. */
    incident: foreignKey({
      name: 'insurance_incident_parties_incident_fk',
      columns: [t.orgId, t.incidentId],
      foreignColumns: [insuranceIncidents.orgId, insuranceIncidents.id],
    }).onDelete('restrict'),
    byIncident: index('insurance_incident_parties_incident_idx').on(t.orgId, t.incidentId),
  }),
)

export const insuranceCaseEvents = pgTable(
  'insurance_case_events',
  {
    ...tenant,
    claimId: varchar('claim_id', { length: ULID_LENGTH }),
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    eventType: varchar('event_type', { length: 40 }).notNull(),
    summary: text('summary').notNull(),
    actorRole: varchar('actor_role', { length: 40 }),
    actorLabel: varchar('actor_label', { length: 120 }),
    /** `system` · `staff` · `customer` · `insurer` · `external`. */
    source: varchar('source', { length: 24 }).notNull().default('system'),
    externalRef: varchar('external_ref', { length: 120 }),
    /** JSON payload for structured evidence; null when the summary suffices. */
    data: text('data'),
  },
  (t) => ({
    byClaim: index('insurance_case_events_claim_idx').on(t.orgId, t.claimId, t.createdAt),
    byIncident: index('insurance_case_events_incident_idx').on(t.orgId, t.incidentId, t.createdAt),
  }),
)

export const insuranceRepairAuthorizations = pgTable(
  'insurance_repair_authorizations',
  {
    ...tenant,
    authorizationNumber: varchar('authorization_number', { length: 40 }).notNull(),
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    claimId: varchar('claim_id', { length: ULID_LENGTH })
      .notNull()
      ,
    jobCardId: varchar('job_card_id', { length: ULID_LENGTH }),
    authorizedRepairer: varchar('authorized_repairer', { length: 200 }),
    scopeSummary: text('scope_summary').notNull(),
    authorizedHalalas: money('authorized_halalas').notNull().default(0),
    customerContributionHalalas: money('customer_contribution_halalas').notNull().default(0),
    /** `authorized` · `revoked` · `exhausted` · `expired` · `superseded`. */
    status: varchar('status', { length: 24 }).notNull().default('authorized'),
    authorizedAt: timestamp('authorized_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    /** `insurer` · `manual` · `partner_api`. */
    source: varchar('source', { length: 24 }).notNull().default('insurer'),
    externalRef: varchar('external_ref', { length: 120 }),
    notes: text('notes'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_repair_auth_org_number_idx').on(t.orgId, t.authorizationNumber),
    byClaim: index('insurance_repair_auth_claim_idx').on(t.orgId, t.claimId),
    /* ADR-009 Tier 1 (`drizzle/0188`): the authorized amount and the customer contribution belong to the claim. A single-column key until `0188`. */
    claim: foreignKey({
      name: 'insurance_repair_authorizations_claim_fk',
      columns: [t.orgId, t.claimId],
      foreignColumns: [insuranceClaims.orgId, insuranceClaims.id],
    }).onDelete('restrict'),
  }),
)

export const insuranceClaimSupplements = pgTable(
  'insurance_claim_supplements',
  {
    ...tenant,
    supplementNumber: varchar('supplement_number', { length: 40 }).notNull(),
    /* The reference is the composite key in the table config below. This
     *  column also carried a single-column `.references()` that no migration
     *  ever created, so the schema asserted a key the database never had
     *  (ADR-009 follow-up 8, `drizzle/0191`). */
    claimId: varchar('claim_id', { length: ULID_LENGTH })
      .notNull()
      ,
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
    description: text('description').notNull(),
    amountHalalas: money('amount_halalas').notNull().default(0),
    /** `submitted` · `approved` · `rejected` · `withdrawn`. */
    status: varchar('status', { length: 24 }).notNull().default('submitted'),
    /** `approved` · `rejected` · `partial` · null while pending. */
    insurerResponse: varchar('insurer_response', { length: 24 }),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    respondedBy: varchar('responded_by', { length: ULID_LENGTH }),
    responseNotes: text('response_notes'),
    /** JSON array of evidence references (upload ids, report numbers). */
    evidenceRefs: text('evidence_refs'),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('insurance_claim_suppl_org_number_idx').on(t.orgId, t.supplementNumber),
    byClaim: index('insurance_claim_suppl_claim_idx').on(t.orgId, t.claimId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a supplement's amount belongs to its claim. A single-column key until `0188`. */
    claim: foreignKey({
      name: 'insurance_claim_supplements_claim_fk',
      columns: [t.orgId, t.claimId],
      foreignColumns: [insuranceClaims.orgId, insuranceClaims.id],
    }).onDelete('restrict'),
  }),
)

export const insuranceProviders = pgTable(
  'insurance_providers',
  {
    ...tenant,
    code: varchar('code', { length: 60 }).notNull(),
    name: varchar('name', { length: 200 }).notNull(),
    /** `insurer` · `broker` · `najm` · `taqdeer` · `moroor` · `elm_ertah` ·
     *  `mojaz` · `payment` · `parts` · `towing` · `rental` · `financier` ·
     *  `dispute_committee` · `other`. */
    category: varchar('category', { length: 40 }).notNull(),
    /** `MANUAL` · `HANDOFF` · `API`. */
    deliveryMode: varchar('delivery_mode', { length: 16 }).notNull().default('MANUAL'),
    /** `UNVERIFIED` · `BLOCKED` · `SANDBOX` · `LIVE`. LIVE requires
     *  successful authorised evidence. */
    readiness: varchar('readiness', { length: 16 }).notNull().default('UNVERIFIED'),
    /** JSON array of capability strings the provider is contracted for. */
    capabilities: text('capabilities').notNull(),
    officialUrl: varchar('official_url', { length: 400 }),
    evidenceDate: varchar('evidence_date', { length: 40 }),
    eligibility: text('eligibility'),
    documentation: text('documentation'),
    fees: text('fees'),
    dataPermissions: text('data_permissions'),
    sandbox: text('sandbox'),
    owner: varchar('owner', { length: 120 }),
    activationBlocker: text('activation_blocker'),
    notes: text('notes'),
  },
  (t) => ({
    codePerOrg: uniqueIndex('insurance_providers_org_code_idx').on(t.orgId, t.code),
  }),
)
/* ── end NS7 ── */

/* ── Repair authorization workspace ──
 *
 *  The garage's side of an insurer-funded repair, stage by stage (contract:
 *  `entities/repair-case.ts`). Where the NS7 tables model the adjuster's
 *  ledger, these model the bodyshop's file: references captured at intake,
 *  identity and PDPL consent verified before anything is shared, the estimate
 *  (lines + photos) with its revision counter, the insurer's decisions, and a
 *  settlement that reads the linked invoices' ZATCA state before it will
 *  close. Only the ID's last four digits are stored, ever. All four tables are
 *  read-only through the generic router; every write is a named action on
 *  `routes/repair-cases.ts`. */

export const repairCases = pgTable(
  'repair_cases',
  {
    ...tenant,
    /** `RAC-0001` — the human case number (`nextDocumentCode`). */
    caseNumber: varchar('case_number', { length: 40 }).notNull(),
    /** `intake` · `verify` · `evidence` · `review` · `repair` · `completion`
     *  · `settlement` · `closed`. */
    stage: varchar('stage', { length: 16 }).notNull().default('intake'),
    /** `completed` · `rejected` · null while open. */
    outcome: varchar('outcome', { length: 16 }),
    insurerName: varchar('insurer_name', { length: 160 }).notNull(),
    insurerNameAr: varchar('insurer_name_ar', { length: 160 }),
    insurerProviderId: varchar('insurer_provider_id', { length: ULID_LENGTH }),
    policyNo: varchar('policy_no', { length: 24 }).notNull(),
    claimRef: varchar('claim_ref', { length: 24 }).notNull(),
    najmRef: varchar('najm_ref', { length: 16 }),
    lossDate: date('loss_date').notNull(),
    vehicleMake: varchar('vehicle_make', { length: 80 }).notNull(),
    vehicleYear: integer('vehicle_year').notNull(),
    vehiclePlate: varchar('vehicle_plate', { length: 16 }).notNull(),
    vehicleVin: varchar('vehicle_vin', { length: 17 }).notNull(),
    /** What the policy schedule says, stored beside what the vehicle says so
     *  the verify stage shows a match or a mismatch instead of trusting either. */
    policyVin: varchar('policy_vin', { length: 17 }).notNull(),
    policyPlate: varchar('policy_plate', { length: 16 }).notNull(),
    holderName: varchar('holder_name', { length: 200 }).notNull(),
    /** Last four digits only — the full number is never accepted (PDPL). */
    holderIdLast4: varchar('holder_id_last4', { length: 4 }).notNull(),
    holderPhone: varchar('holder_phone', { length: 24 }).notNull(),
    deductibleHalalas: money('deductible_halalas').notNull().default(0),
    estimateRev: integer('estimate_rev').notNull().default(1),
    /** The insurer's amendment (or the supplement note) the current revision
     *  answers; cleared on resubmission. */
    amendmentNote: text('amendment_note'),
    holderVerifiedAt: timestamp('holder_verified_at', { withTimezone: true }),
    otpChallengeId: varchar('otp_challenge_id', { length: ULID_LENGTH }),
    otpVerifiedAt: timestamp('otp_verified_at', { withTimezone: true }),
    consentShareAt: timestamp('consent_share_at', { withTimezone: true }),
    consentShareBy: varchar('consent_share_by', { length: 200 }),
    consentUseAt: timestamp('consent_use_at', { withTimezone: true }),
    consentUseBy: varchar('consent_use_by', { length: 200 }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    /** The segregation-of-duties pair: whoever submitted the estimate may not
     *  record the insurer's decision on it. */
    submittedBy: varchar('submitted_by', { length: ULID_LENGTH }),
    approvedHalalas: money('approved_halalas'),
    authorizationNo: varchar('authorization_no', { length: 40 }),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    repairStartedAt: timestamp('repair_started_at', { withTimezone: true }),
    partsInvoiceRef: varchar('parts_invoice_ref', { length: 120 }),
    signoffAt: timestamp('signoff_at', { withTimezone: true }),
    signoffBy: varchar('signoff_by', { length: 200 }),
    /** The verified bound challenge the sign-off was confirmed against —
     *  like the estimate signature, the fact lives on the record (DF-007). */
    signoffChallengeId: varchar('signoff_challenge_id', { length: ULID_LENGTH }),
    insurerInvoiceId: varchar('insurer_invoice_id', { length: ULID_LENGTH }),
    customerInvoiceId: varchar('customer_invoice_id', { length: ULID_LENGTH }),
    insurerPaidAt: timestamp('insurer_paid_at', { withTimezone: true }),
    deductiblePaidAt: timestamp('deductible_paid_at', { withTimezone: true }),
    closedAt: timestamp('closed_at', { withTimezone: true }),
    claimId: varchar('claim_id', { length: ULID_LENGTH }),
    policyId: varchar('policy_id', { length: ULID_LENGTH }),
    incidentId: varchar('incident_id', { length: ULID_LENGTH }),
    customerId: varchar('customer_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    numberPerOrg: uniqueIndex('repair_cases_org_number_idx').on(t.orgId, t.caseNumber),
    /* ADR-009 (`drizzle/0188`): a legal target for the decisions and lines
     *  that name a case. */
    orgScopedId: uniqueIndex('repair_cases_org_id_key').on(t.orgId, t.id),
    /** One *open* case per insurer claim reference: a second intake with the
     *  same reference from the same insurer is a duplicate, but two insurers
     *  may legitimately coin the same CLM number, and a closed file does not
     *  block a genuinely new claim that reuses one. */
    openClaimRefPerOrg: uniqueIndex('repair_cases_org_claim_ref_open_idx')
      .on(t.orgId, t.insurerName, t.claimRef)
      .where(sql`${t.closedAt} is null and ${t.deletedAt} is null`),
    byOrg: index('repair_cases_org_idx').on(t.orgId, t.branchId, t.stage),
    /** A settlement document settles one case: without these, one cleared
     *  insurer invoice could satisfy the ZATCA close gate on every open case
     *  at once. The route refuses first; these hold under concurrency. */
    insurerInvoiceOnce: uniqueIndex('repair_cases_insurer_invoice_idx')
      .on(t.insurerInvoiceId)
      .where(sql`${t.insurerInvoiceId} is not null and ${t.deletedAt} is null`),
    customerInvoiceOnce: uniqueIndex('repair_cases_customer_invoice_idx')
      .on(t.customerInvoiceId)
      .where(sql`${t.customerInvoiceId} is not null and ${t.deletedAt} is null`),
  }),
)

export const repairCaseLines = pgTable(
  'repair_case_lines',
  {
    ...tenant,
    /* The reference is the composite `(org_id, case_id)` key in the table
     *  config below. `drizzle/0188` converted it but left this
     *  single-column `.references()` behind, so the schema claimed a key the
     *  database no longer had; `0189` removes the claim. */
    caseId: varchar('case_id', { length: ULID_LENGTH }).notNull(),
    lineNo: integer('line_no').notNull(),
    description: varchar('description', { length: 200 }).notNull(),
    /** `part` · `labour` · `paint`. */
    kind: varchar('kind', { length: 16 }).notNull(),
    qty: quantity('qty').notNull(),
    unitHalalas: money('unit_halalas').notNull().default(0),
    /** Computed on write by the server's integer money rules; stored so the
     *  submitted revision's figures are the figures the insurer decided on. */
    amountHalalas: money('amount_halalas').notNull().default(0),
  },
  (t) => ({
    byCase: index('repair_case_lines_case_idx').on(t.orgId, t.caseId),
    /* ADR-009 Tier 1 (`drizzle/0188`): a case's total is the sum of its lines;
     *  an orphan line is money in no document. A single-column key until
     *  `0188`. */
    case: foreignKey({
      name: 'repair_case_lines_case_fk',
      columns: [t.orgId, t.caseId],
      foreignColumns: [repairCases.orgId, repairCases.id],
    }).onDelete('restrict'),
  }),
)

export const repairCasePhotos = pgTable(
  'repair_case_photos',
  {
    ...tenant,
    /* The reference is the composite key in the table config below: a
     *  single-column `.references()` cannot carry the tenant column, and
     *  declaring both would re-assert the shape `0190` removed. */
    caseId: varchar('case_id', { length: ULID_LENGTH })
      .notNull()
      ,
    /** `damage` (before work) · `after` (completion evidence). */
    phase: varchar('phase', { length: 16 }).notNull(),
    caption: varchar('caption', { length: 200 }),
    /** Bytes live in the A1 media store; served only through
     *  `GET /repair-case-photos/:id/file`. */
    storageKey: varchar('storage_key', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    uploadedBy: varchar('uploaded_by', { length: ULID_LENGTH }),
  },
  (t) => ({
    /** ADR-009 Tier 3 (`drizzle/0190`): a single-column key until `0190`,
     *  so it accepted another organization's `case_id`. */
    case: foreignKey({
      name: 'repair_case_photos_case_fk',
      columns: [t.orgId, t.caseId],
      foreignColumns: [repairCases.orgId, repairCases.id],
    }).onDelete('restrict'), byCase: index('repair_case_photos_case_idx').on(t.orgId, t.caseId, t.phase) }),
)

export const repairCaseDecisions = pgTable(
  'repair_case_decisions',
  {
    ...tenant,
    /* The reference is the composite `(org_id, case_id)` key in the table
     *  config below. `drizzle/0188` converted it but left this
     *  single-column `.references()` behind, so the schema claimed a key the
     *  database no longer had; `0189` removes the claim. */
    caseId: varchar('case_id', { length: ULID_LENGTH }).notNull(),
    /** `approve` · `amend` · `reject` · `supplement`. */
    decisionType: varchar('decision_type', { length: 16 }).notNull(),
    amountHalalas: money('amount_halalas'),
    authorizationNo: varchar('authorization_no', { length: 40 }),
    note: text('note'),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }),
    /** Which estimate revision the decision answered. */
    rev: integer('rev').notNull().default(1),
  },
  (t) => ({
    byCase: index('repair_case_decisions_case_idx').on(t.orgId, t.caseId, t.createdAt),
    /* ADR-009 Tier 1 (`drizzle/0188`): the decided amount belongs to its case.
     *  A single-column key until `0188`. */
    case: foreignKey({
      name: 'repair_case_decisions_case_fk',
      columns: [t.orgId, t.caseId],
      foreignColumns: [repairCases.orgId, repairCases.id],
    }).onDelete('restrict'),
  }),
)
/* ── end repair authorization workspace ── */
