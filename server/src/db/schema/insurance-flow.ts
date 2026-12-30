import { date, index, pgTable, text, uniqueIndex, varchar } from 'drizzle-orm/pg-core'
import { ULID_LENGTH, money } from './_columns'
import { tenant } from './_tenant'

/* ── Insurance payer flow C6 (`drizzle/0236`). ── */

/** Every insurer decision on a claim (I2): who, which action, the totals it
 *  stood for. Append-only. */
export const insuranceClaimDecisions = pgTable(
  'insurance_claim_decisions',
  {
    ...tenant,
    claimId: varchar('claim_id', { length: ULID_LENGTH }).notNull(),
    versionId: varchar('version_id', { length: ULID_LENGTH }).notNull(),
    /** `approve` · `reject` · `request_surveyor` (CHECKed). */
    action: varchar('action', { length: 24 }).notNull(),
    decidedBy: varchar('decided_by', { length: ULID_LENGTH }).notNull(),
    reason: varchar('reason', { length: 1000 }),
    conditions: text('conditions'),
    approvedTotalHalalas: money('approved_total_halalas').notNull(),
    insurerPaysHalalas: money('insurer_pays_halalas').notNull(),
    deductibleHalalas: money('deductible_halalas').notNull(),
    authorizationId: varchar('authorization_id', { length: ULID_LENGTH }),
  },
  (t) => ({
    byClaim: index('insurance_claim_decisions_claim_idx').on(t.orgId, t.claimId),
  }),
)

/** An insurer remittance advice (I3), RMT-YYYY-NNNN, recorded as one billing
 *  payment and allocated through billing. Append-only. */
export const insuranceRemittances = pgTable(
  'insurance_remittances',
  {
    ...tenant,
    code: varchar('code', { length: 32 }).notNull(),
    insurerPartnerId: varchar('insurer_partner_id', { length: ULID_LENGTH }).notNull(),
    receivedOn: date('received_on').notNull(),
    amountHalalas: money('amount_halalas').notNull(),
    reference: varchar('reference', { length: 60 }).notNull(),
    paymentId: varchar('payment_id', { length: ULID_LENGTH }).notNull(),
  },
  (t) => ({
    codePerOrg: uniqueIndex('insurance_remittances_org_code_idx').on(t.orgId, t.code),
    byInsurer: index('insurance_remittances_insurer_idx').on(t.orgId, t.insurerPartnerId),
  }),
)
