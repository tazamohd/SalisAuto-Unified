/** The repair-authorization workspace — an insurer-funded repair, stage by stage.
 *
 *  Where `insurance.ts` models the adjuster's ledger (a claim is submitted,
 *  approved, paid), this models the *garage's* side of the same job: the eight
 *  stages a bodyshop walks from the first phone call to a closed file —
 *
 *    intake → verify → evidence → review → repair → completion → settlement → closed
 *
 *  with the loops the real process has: the insurer may send the estimate back
 *  for amendment (review → evidence), and hidden damage found mid-repair
 *  reopens the estimate as a supplement (repair → evidence). Each stage's gate
 *  is a fact on the record, never a client-side flag: the holder's identity is
 *  the stored last-4 match plus an OTP the policyholder's phone confirmed;
 *  consent is timestamped and attributable (PDPL) and withdrawable; the
 *  estimate is lines and photos with a revision counter; the decision carries
 *  the insurer's authorization number; closing is blocked until the linked
 *  e-invoices are cleared/reported by ZATCA and both payments are recorded.
 *
 *  Money is an integer count of halalas. Quantities are `lineQuantity`
 *  (three decimals, integer arithmetic — see `rules/money.ts`). No total
 *  crosses the boundary client-computed: the server sums lines itself.
 */
import { z } from 'zod'
import { halalas, isoDate, lineQuantity, nonEmpty, phone, ulid } from '../primitives'
import { appRow } from './common'

export const repairCaseStage = z.enum([
  'intake',
  'verify',
  'evidence',
  'review',
  'repair',
  'completion',
  'settlement',
  'closed',
])
export type RepairCaseStage = z.infer<typeof repairCaseStage>

/** The stage machine (enforced server-side on every transition route).
 *
 *  - review → evidence is the insurer's amendment, bumping the revision;
 *  - repair → evidence is a supplement for hidden damage, likewise;
 *  - review → closed is the insurer rejecting the claim outright
 *    (`outcome: 'rejected'`);
 *  - intake → closed and verify → closed are the audited void
 *    (`outcome: 'void'`): the identity snapshot was typed wrong at intake and
 *    nothing attested yet depends on it, so the file closes and frees its
 *    claim reference for a corrected intake. Every other path to closed runs
 *    through settlement and its blockers. */
export const REPAIR_CASE_STAGE_TRANSITIONS: Readonly<Record<RepairCaseStage, readonly RepairCaseStage[]>> = {
  intake: ['verify', 'closed'],
  verify: ['evidence', 'closed'],
  evidence: ['review'],
  review: ['repair', 'evidence', 'closed'],
  repair: ['completion', 'evidence'],
  completion: ['settlement'],
  settlement: ['closed'],
  closed: [],
}

export const repairCaseOutcome = z.enum(['completed', 'rejected', 'void'])
export type RepairCaseOutcome = z.infer<typeof repairCaseOutcome>

export const repairCaseLineKind = z.enum(['part', 'labour', 'paint'])
export type RepairCaseLineKind = z.infer<typeof repairCaseLineKind>

export const repairCasePhotoPhase = z.enum(['damage', 'after'])
export type RepairCasePhotoPhase = z.infer<typeof repairCasePhotoPhase>

export const repairCaseDecisionType = z.enum(['approve', 'amend', 'reject', 'supplement'])
export type RepairCaseDecisionType = z.infer<typeof repairCaseDecisionType>

export const repairCaseConsentKind = z.enum(['share', 'use'])
export type RepairCaseConsentKind = z.infer<typeof repairCaseConsentKind>

/** How many damage photos an estimate needs before it may go to the insurer,
 *  and how many after-photos a completion needs. The server enforces both; the
 *  screen reads them so the counter and the gate agree. */
export const REPAIR_CASE_MIN_DAMAGE_PHOTOS = 4
export const REPAIR_CASE_MIN_AFTER_PHOTOS = 2

/* ── reference formats, exactly as printed on the documents ──
 *
 *  The policy schedule and the accident report are the source; the forms
 *  refuse a reference that cannot be one rather than storing a typo that
 *  surfaces months later at settlement. Najm's report number is two letters
 *  and eight digits; a claim reference is the insurer's CLM-YYYY-NNNNNN; a
 *  motor policy number is three letters, a hyphen, seven digits. */
export const repairCasePolicyNo = z
  .string()
  .regex(/^[A-Z]{3}-\d{7}$/, 'Format: three letters, hyphen, seven digits (MTR-1048821).')
export const repairCaseClaimRef = z
  .string()
  .regex(/^CLM-\d{4}-\d{6}$/, 'Format: CLM-YYYY-NNNNNN.')
export const repairCaseNajmRef = z
  .string()
  .regex(/^[A-Z]{2}\d{8}$/, 'Format: two letters and eight digits (RD26104455).')

const vin = z.string().length(17).regex(/^[A-HJ-NPR-Z0-9]{17}$/, 'not a VIN (17 chars, no I, O or Q)')
const idLast4 = z.string().regex(/^\d{4}$/, 'the last four digits of the ID / Iqama')

/** The references and the parties, captured at intake. The policy snapshot
 *  (VIN, plate, holder) is what the *policy schedule* says — stored beside what
 *  the vehicle in the bay says, so the verify stage can show a match or a
 *  mismatch instead of silently trusting either. Only the ID's last four
 *  digits are ever accepted or stored (PDPL data minimisation). */
export const repairCaseCreate = z.object({
  insurerName: nonEmpty.max(160),
  insurerNameAr: z.string().max(160).optional(),
  /** A row in the provider register (`insurance_providers`), when one exists. */
  insurerProviderId: ulid.optional(),
  policyNo: repairCasePolicyNo,
  claimRef: repairCaseClaimRef,
  najmRef: repairCaseNajmRef.optional(),
  lossDate: isoDate,
  vehicleMake: nonEmpty.max(80),
  vehicleYear: z.number().int().min(1950).max(2100),
  vehiclePlate: nonEmpty.max(16),
  vehicleVin: vin,
  policyVin: vin,
  policyPlate: nonEmpty.max(16),
  holderName: nonEmpty.max(200),
  holderIdLast4: idLast4,
  /** The consent and sign-off OTPs go to this number, and intake corrections
   *  cannot change it — so a malformed value would strand the case. The shared
   *  phone primitive refuses one at the boundary. */
  holderPhone: phone,
  deductibleHalalas: halalas.default(0),
  /* links into the existing case layer, when the records exist */
  claimId: ulid.optional(),
  policyId: ulid.optional(),
  incidentId: ulid.optional(),
  customerId: ulid.optional(),
})
export type RepairCaseCreate = z.infer<typeof repairCaseCreate>

/** Confirming (or correcting) the references moves intake → verify. The same
 *  format rules as creation; the server additionally refuses a loss date in
 *  the future or more than a year old, and a claim reference already open on
 *  another case. */
export const repairCaseReferencesBody = z.object({
  insurerName: nonEmpty.max(160).optional(),
  insurerNameAr: z.string().max(160).optional(),
  insurerProviderId: ulid.optional(),
  policyNo: repairCasePolicyNo,
  claimRef: repairCaseClaimRef,
  najmRef: repairCaseNajmRef.optional(),
  lossDate: isoDate,
})
export type RepairCaseReferencesBody = z.infer<typeof repairCaseReferencesBody>

export const repairCaseVerifyHolderBody = z.object({ idLast4 })
export type RepairCaseVerifyHolderBody = z.infer<typeof repairCaseVerifyHolderBody>

/** Verifying the consent OTP: the challenge id the request returned, plus the
 *  code the policyholder read back. Bound to this case (`repair_case_consent`),
 *  so a code sent for one case cannot confirm another. */
export const repairCaseConsentOtpVerifyBody = z.object({
  challengeId: ulid,
  code: z.string().min(4).max(12),
})
export type RepairCaseConsentOtpVerifyBody = z.infer<typeof repairCaseConsentOtpVerifyBody>

export const repairCaseConsentBody = z.object({ kind: repairCaseConsentKind })
export type RepairCaseConsentBody = z.infer<typeof repairCaseConsentBody>

export const repairCaseLineInput = z.object({
  description: nonEmpty.max(200),
  kind: repairCaseLineKind,
  quantity: lineQuantity,
  unitHalalas: halalas,
})
export type RepairCaseLineInput = z.infer<typeof repairCaseLineInput>

/** Replaces the estimate's line set wholesale (the estimate is edited as a
 *  document, not patched line by line). Only accepted while the case is in
 *  `evidence`. */
export const repairCaseLinesReplaceBody = z.object({
  lines: z.array(repairCaseLineInput).min(1).max(100),
})
export type RepairCaseLinesReplaceBody = z.infer<typeof repairCaseLinesReplaceBody>

/** The insurer's decision on a submitted estimate. `amend` and `reject` need a
 *  reason of at least ten characters; `approve` needs an amount above the
 *  deductible and at most the submitted subtotal (the server recomputes that
 *  subtotal — it is never taken from the request). */
export const repairCaseDecisionBody = z.object({
  decision: z.enum(['approve', 'amend', 'reject']),
  approvedHalalas: halalas.optional(),
  note: z.string().max(2000).optional(),
})
export type RepairCaseDecisionBody = z.infer<typeof repairCaseDecisionBody>

export const repairCaseSupplementBody = z.object({ note: nonEmpty.max(2000) })
export type RepairCaseSupplementBody = z.infer<typeof repairCaseSupplementBody>

/** Voiding is the way out of a file whose identity snapshot was typed wrong at
 *  intake (a VIN or plate character, the wrong phone): allowed only at intake
 *  and verify — before any evidence, money or attestation exists — and the
 *  note says why, because the void frees the claim reference for a fresh,
 *  corrected intake. */
export const repairCaseVoidBody = z.object({ note: z.string().trim().min(10).max(500) })
export type RepairCaseVoidBody = z.infer<typeof repairCaseVoidBody>

export const repairCasePartsInvoiceBody = z.object({ reference: nonEmpty.max(120) })
export type RepairCasePartsInvoiceBody = z.infer<typeof repairCasePartsInvoiceBody>

/** Settlement links the case to the two live documents the invoicing module
 *  owns: the insurer's tax invoice and the customer's simplified invoice for
 *  the deductible. The case never issues or signs an invoice itself — ZATCA
 *  clearance and reporting stay the invoice module's job — it only reads their
 *  status to decide whether closing is allowed. */
export const repairCaseLinkInvoicesBody = z
  .object({
    insurerInvoiceId: ulid.optional(),
    customerInvoiceId: ulid.optional(),
  })
  .refine((v) => v.insurerInvoiceId !== undefined || v.customerInvoiceId !== undefined, {
    message: 'Name at least one invoice to link.',
  })
export type RepairCaseLinkInvoicesBody = z.infer<typeof repairCaseLinkInvoicesBody>

export const repairCasePaymentBody = z.object({ kind: z.enum(['insurer', 'deductible']) })
export type RepairCasePaymentBody = z.infer<typeof repairCasePaymentBody>

/* ── rows ── */

export const repairCaseRow = appRow({
  /** `RAC-0001` — the human case number. */
  caseNumber: z.string(),
  stage: repairCaseStage,
  outcome: repairCaseOutcome.nullable(),
  insurerName: z.string(),
  insurerNameAr: z.string().nullable(),
  insurerProviderId: ulid.nullable(),
  policyNo: z.string(),
  claimRef: z.string(),
  najmRef: z.string().nullable(),
  lossDate: z.string(),
  vehicleMake: z.string(),
  vehicleYear: z.number().int(),
  vehiclePlate: z.string(),
  vehicleVin: z.string(),
  policyVin: z.string(),
  policyPlate: z.string(),
  holderName: z.string(),
  holderIdLast4: z.string(),
  holderPhone: z.string(),
  deductibleHalalas: z.number().int().min(0),
  estimateRev: z.number().int().min(1),
  amendmentNote: z.string().nullable(),
  holderVerifiedAt: z.string().nullable(),
  otpVerifiedAt: z.string().nullable(),
  consentShareAt: z.string().nullable(),
  consentShareBy: z.string().nullable(),
  consentUseAt: z.string().nullable(),
  consentUseBy: z.string().nullable(),
  submittedAt: z.string().nullable(),
  submittedBy: ulid.nullable(),
  approvedHalalas: z.number().int().min(0).nullable(),
  authorizationNo: z.string().nullable(),
  decidedBy: ulid.nullable(),
  repairStartedAt: z.string().nullable(),
  partsInvoiceRef: z.string().nullable(),
  signoffAt: z.string().nullable(),
  signoffBy: z.string().nullable(),
  insurerInvoiceId: ulid.nullable(),
  customerInvoiceId: ulid.nullable(),
  insurerPaidAt: z.string().nullable(),
  deductiblePaidAt: z.string().nullable(),
  closedAt: z.string().nullable(),
  claimId: ulid.nullable(),
  policyId: ulid.nullable(),
  incidentId: ulid.nullable(),
  customerId: ulid.nullable(),
})
export type RepairCaseRow = z.infer<typeof repairCaseRow>

export const repairCaseLineRow = appRow({
  caseId: ulid,
  lineNo: z.number().int().min(1),
  description: z.string(),
  kind: repairCaseLineKind,
  quantity: z.number(),
  unitHalalas: z.number().int().min(0),
  /** Server-computed (integer thousandths arithmetic), never client-summed. */
  amountHalalas: z.number().int().min(0),
})
export type RepairCaseLineRow = z.infer<typeof repairCaseLineRow>

export const repairCasePhotoRow = appRow({
  caseId: ulid,
  phase: repairCasePhotoPhase,
  caption: z.string().nullable(),
  mimeType: z.string(),
  sizeBytes: z.number().int().min(0),
  uploadedBy: ulid.nullable(),
})
export type RepairCasePhotoRow = z.infer<typeof repairCasePhotoRow>

export const repairCaseDecisionRow = appRow({
  caseId: ulid,
  decisionType: repairCaseDecisionType,
  amountHalalas: z.number().int().min(0).nullable(),
  authorizationNo: z.string().nullable(),
  note: z.string().nullable(),
  decidedBy: ulid.nullable(),
  /** Which estimate revision the decision answered. */
  rev: z.number().int().min(1),
})
export type RepairCaseDecisionRow = z.infer<typeof repairCaseDecisionRow>

/** A linked invoice as the workspace shows it: enough to read the ZATCA state
 *  and the amount, nothing an invoice screen would not show the same roles. */
export const repairCaseInvoiceSummary = z.object({
  id: ulid,
  code: z.string(),
  status: z.string(),
  zatcaStatus: z.string().nullable(),
  zatcaProfile: z.string().nullable(),
  totalHalalas: z.number().int().min(0),
})
export type RepairCaseInvoiceSummary = z.infer<typeof repairCaseInvoiceSummary>

/** One GET answers the whole screen: the case, its children, the recomputed
 *  estimate figures, the linked invoices' live state and — the point — the
 *  blockers, each a stable code the screen translates
 *  (`insurer_invoice_not_cleared` · `customer_invoice_not_reported` ·
 *  `insurer_payment_missing` · `deductible_payment_missing`). An empty
 *  `blockers` list is what makes `close` possible; a blocked close attempt is
 *  itself audited. */
export const repairCaseWorkspace = z.object({
  case: repairCaseRow,
  lines: z.array(repairCaseLineRow),
  photos: z.array(repairCasePhotoRow),
  decisions: z.array(repairCaseDecisionRow),
  estimateSubtotalHalalas: z.number().int().min(0),
  estimateVatHalalas: z.number().int().min(0),
  insurerInvoice: repairCaseInvoiceSummary.nullable(),
  customerInvoice: repairCaseInvoiceSummary.nullable(),
  blockers: z.array(z.string()),
})
export type RepairCaseWorkspace = z.infer<typeof repairCaseWorkspace>
