/** Repair-authorization workspace rows (`rows-repair-cases.ts`).
 *
 *  Split from `rows.ts` for the 1000-line ratchet; same conventions. */
import type { EntityMeta } from './types'

/* The garage's side of an insurer-funded repair, stage by stage — the eight
 *  stages from intake to a closed file, as `GET /repair-cases` and
 *  `GET /repair-cases/:id/workspace` present them. Read-only through the
 *  collection; every stage move is a named action on `repairCasesApi`
 *  (server: `routes/repair-cases.ts`). Money is integer halalas; the estimate
 *  figures are server-computed, never summed here. */

export type RepairCaseStage =
  | 'intake'
  | 'verify'
  | 'evidence'
  | 'review'
  | 'repair'
  | 'completion'
  | 'settlement'
  | 'closed'

export interface RepairCaseRow extends EntityMeta {
  caseNumber: string
  stage: RepairCaseStage
  outcome: 'completed' | 'rejected' | 'void' | null
  insurerName: string
  insurerNameAr: string | null
  insurerProviderId: string | null
  policyNo: string
  claimRef: string
  najmRef: string | null
  lossDate: string
  vehicleMake: string
  vehicleYear: number
  vehiclePlate: string
  vehicleVin: string
  policyVin: string
  policyPlate: string
  holderName: string
  /** Only the last four digits ever leave the server (PDPL). */
  holderIdLast4: string
  holderPhone: string
  deductibleHalalas: number
  estimateRev: number
  amendmentNote: string | null
  holderVerifiedAt: string | null
  otpVerifiedAt: string | null
  consentShareAt: string | null
  consentShareBy: string | null
  consentUseAt: string | null
  consentUseBy: string | null
  submittedAt: string | null
  submittedBy: string | null
  approvedHalalas: number | null
  authorizationNo: string | null
  decidedBy: string | null
  repairStartedAt: string | null
  partsInvoiceRef: string | null
  signoffAt: string | null
  signoffBy: string | null
  insurerInvoiceId: string | null
  customerInvoiceId: string | null
  insurerPaidAt: string | null
  deductiblePaidAt: string | null
  closedAt: string | null
  claimId: string | null
  policyId: string | null
  incidentId: string | null
  customerId: string | null
}

export interface RepairCaseLineRow extends EntityMeta {
  caseId: string
  lineNo: number
  description: string
  kind: 'part' | 'labour' | 'paint'
  quantity: number
  unitHalalas: number
  /** Server-computed from qty × unit by the exact integer money rules. */
  amountHalalas: number
}

export interface RepairCasePhotoRow extends EntityMeta {
  caseId: string
  phase: 'damage' | 'after'
  caption: string | null
  mimeType: string
  sizeBytes: number
  uploadedBy: string | null
}

export interface RepairCaseDecisionRow extends EntityMeta {
  caseId: string
  decisionType: 'approve' | 'amend' | 'reject' | 'supplement'
  amountHalalas: number | null
  authorizationNo: string | null
  note: string | null
  decidedBy: string | null
  rev: number
}

/** A linked e-invoice as the workspace shows it — enough to read the ZATCA
 *  state and the amount. The invoice itself lives with the invoicing module. */
export interface RepairCaseInvoiceSummary {
  id: string
  code: string
  status: string
  zatcaStatus: string | null
  zatcaProfile: string | null
  totalHalalas: number
}

/** One GET answers the whole screen. `blockers` are stable codes
 *  (`insurer_invoice_not_cleared` · `customer_invoice_not_reported` ·
 *  `insurer_payment_missing` · `deductible_payment_missing`) the screen
 *  translates; an empty list is what makes closing possible. */
export interface RepairCaseWorkspace {
  case: RepairCaseRow
  lines: RepairCaseLineRow[]
  photos: RepairCasePhotoRow[]
  decisions: RepairCaseDecisionRow[]
  estimateSubtotalHalalas: number
  estimateVatHalalas: number
  insurerInvoice: RepairCaseInvoiceSummary | null
  customerInvoice: RepairCaseInvoiceSummary | null
  blockers: string[]
}
